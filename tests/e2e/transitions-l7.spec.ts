import { expect, test, type Page } from '@playwright/test';
import { doSet, doSets, holdPress, laterMic, startCompact, watch } from './seance-helpers';

declare global {
	interface Window {
		__navSeen?: string[];
		__shifts?: number;
		__helioFakePosture?: { set(p: 'hand' | 'posed'): void };
	}
}

async function onboard(page: Page) {
	await laterMic(page);
	await page.goto('/onboarding');
	await page.getByTestId('goal-hypertrophy').click();
	await page.getByTestId('exp-intermediate').click();
	await page.getByTestId('eq-dumbbells-toggle').click();
	await page.getByTestId('continue').click();
	await page.getByTestId('continue').click();
	for (const d of [1, 3, 5, 6]) await page.getByTestId(`day-${d}`).click();
	await page.getByTestId('min-45').click();
	await page.getByTestId('continue').click();
	await page.getByTestId('start').click();
	await expect(page).toHaveURL(/\/aujourdhui$/);
}

/** Records every value `<html data-nav>` takes, and layout shifts, from now on. */
async function observe(page: Page) {
	await page.evaluate(() => {
		window.__navSeen = [];
		window.__shifts = 0;
		const root = document.documentElement;
		new MutationObserver(() => {
			const v = root.dataset.nav;
			if (v) window.__navSeen!.push(v);
		}).observe(root, { attributes: true, attributeFilter: ['data-nav'] });
		new PerformanceObserver((l) => {
			for (const e of l.getEntries()) window.__shifts! += (e as unknown as { value: number }).value;
		}).observe({ type: 'layout-shift', buffered: false });
	});
}

const seen = (page: Page) => page.evaluate(() => window.__navSeen!);
const settled = (page: Page) =>
	page.waitForFunction(() => !document.documentElement.dataset.nav, undefined, { timeout: 3000 });

test.describe('L7 route transitions', () => {
	test.beforeEach(async ({ page }) => {
		await page.addInitScript(() => localStorage.setItem('helio.vt', '1'));
	});

	test('data-nav: tab, push, back, then cleared; no layout shift', async ({ page }) => {
		const { errors } = watch(page);
		await onboard(page);
		await observe(page);

		await page.getByTestId('tab-plan').click();
		await expect(page).toHaveURL(/\/plan$/);
		await settled(page);
		expect(await seen(page)).toEqual(['tab']);
		const tabsBox = await page.getByTestId('tabs').boundingBox();

		await page.getByTestId('to-library').click();
		await expect(page).toHaveURL(/\/bibliotheque$/);
		await settled(page);
		expect(await seen(page)).toEqual(['tab', 'push']);

		await page.goBack();
		await expect(page).toHaveURL(/\/plan$/);
		await settled(page);
		expect(await seen(page)).toEqual(['tab', 'push', 'back']);

		expect(await page.getByTestId('tabs').boundingBox()).toEqual(tabsBox);
		expect(await page.evaluate(() => window.__shifts)).toBeLessThan(0.01);
		expect(await page.evaluate(() => document.documentElement.dataset.nav)).toBeUndefined();
		expect(errors).toEqual([]);
	});

	test('reduced motion: route changes still tagged, animations <= 120 ms', async ({ page }) => {
		await page.emulateMedia({ reducedMotion: 'reduce' });
		await onboard(page);
		await observe(page);
		await page.evaluate(() => {
			(window as unknown as { __anims: number[] }).__anims = [];
			const orig = document.startViewTransition.bind(document);
			document.startViewTransition = (cb) => {
				const t = orig(cb);
				void t.ready.then(() => {
					for (const a of document.getAnimations()) {
						if ((a.effect as KeyframeEffect)?.pseudoElement?.includes('view-transition')) {
							(window as unknown as { __anims: number[] }).__anims.push(
								Number(a.effect!.getComputedTiming().duration)
							);
						}
					}
				});
				return t;
			};
		});
		await page.getByTestId('tab-progres').click();
		await expect(page).toHaveURL(/\/progres$/);
		await settled(page);
		const anims = await page.evaluate(() => (window as unknown as { __anims: number[] }).__anims);
		expect(anims.length).toBeGreaterThan(0);
		for (const d of anims) expect(d).toBeLessThanOrEqual(120);
	});
});

/** Every non-"none" view-transition-name in the DOM must be carried by exactly one element. */
async function expectUniqueNames(page: Page, need: string[]) {
	const names = await page.evaluate(() => {
		const out: string[] = [];
		for (const el of document.querySelectorAll('*')) {
			const n = getComputedStyle(el).viewTransitionName;
			if (n && n !== 'none') out.push(n);
		}
		return out;
	});
	expect(new Set(names).size, `duplicates in ${names.join(',')}`).toBe(names.length);
	for (const n of need) expect(names).toContain(n);
}

test.describe('L7 view-transition-name uniqueness', () => {
	test.beforeEach(async ({ page }) => {
		await page.addInitScript(
			() => ((window as unknown as Record<string, unknown>).__HELIO_E2E__ = true)
		);
	});

	test('set, rest, transition S23, posed set and posed rest', async ({ page }) => {
		await startCompact(page);
		await expectUniqueNames(page, ['hero-number', 'exercise-title', 'session-header']);
		await page.getByTestId('set-done').click();
		await expect(page.getByTestId('rest-hand')).toBeVisible();
		await expectUniqueNames(page, ['hero-number', 'session-header']);
		await page.getByTestId('rest-skip').click();
		await doSet(page);
		await doSet(page, { keepRest: true });
		await expect(page.getByTestId('transition-screen')).toBeVisible();
		await expectUniqueNames(page, ['hero-number', 'exercise-title']);
		await page.getByTestId('rest-skip').click();
		await expect(page.getByTestId('set-hand')).toBeVisible();

		await page.waitForFunction(() => !!window.__helioFakePosture);
		await page.evaluate(() => window.__helioFakePosture!.set('posed'));
		await expect(page.getByTestId('set-posed')).toBeVisible();
		await expectUniqueNames(page, ['hero-number', 'exercise-title']);
		await page.waitForTimeout(1500); // posture lock-out
		await holdPress(page, page.getByTestId('set-posed'), { ms: 700 });
		await expect(page.getByTestId('rest-posed')).toBeVisible();
		await expectUniqueNames(page, ['hero-number', 'exercise-title']);
	});

	test('isometric', async ({ page }) => {
		await laterMic(page);
		await page.goto('/seance?plan=full');
		await page.getByTestId('start-demo').click();
		await page.getByTestId('pause').click();
		await page.getByTestId('pause-plan').click();
		await page.getByTestId('plan-bonus').click();
		await page.getByRole('button', { name: 'Y aller' }).last().click();
		await page
			.getByTestId('pause-resume')
			.click()
			.catch(() => undefined);
		await expect(page.getByTestId('hold-screen')).toBeVisible();
		await expectUniqueNames(page, ['hero-number', 'exercise-title']);
	});
});

test('reduced motion: no animation or transition longer than 120 ms across a set and its rest', async ({
	page
}) => {
	await page.emulateMedia({ reducedMotion: 'reduce' });
	await startCompact(page);
	await page.evaluate(() => {
		const w = window as unknown as { __maxMs: number };
		w.__maxMs = 0;
		setInterval(() => {
			for (const a of document.getAnimations()) {
				const t = a.effect?.getComputedTiming();
				// the endless rest ring / hold fill are not motion of a transition
				if (!t || t.iterations === Infinity) continue;
				w.__maxMs = Math.max(w.__maxMs, Number(t.duration));
			}
		}, 8);
	});
	await doSets(page, 3);
	await expect(page.getByTestId('set-hand')).toBeVisible();
	const max = await page.evaluate(() => (window as unknown as { __maxMs: number }).__maxMs);
	expect(max).toBeLessThanOrEqual(120);
});
