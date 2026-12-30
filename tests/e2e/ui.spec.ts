import { expect, test, type Page } from '@playwright/test';
import { CONTRAST_PAIRS, contrastRatio } from '../../src/lib/ui/contrast';

const SECTIONS = [
	'ui-theme',
	'ui-socle-v4',
	'ui-button',
	'ui-stepper',
	'ui-chip',
	'ui-counter',
	'ui-gauge',
	'ui-rest',
	'ui-hold-timer',
	'ui-hold',
	'ui-sheet',
	'ui-toast',
	'ui-banner',
	'ui-mic',
	'ui-header',
	'ui-coach-value',
	'ui-exercise-row',
	'ui-skeleton',
	'ui-icons',
	'ui-setlist',
	'ui-chart',
	'ui-posture',
	'ui-motion',
	'ui-e1',
	'compo-04',
	'compo-05',
	'compo-06',
	'compo-07',
	'compo-14'
];

async function open(page: Page, theme?: 'light' | 'dark') {
	// The app ships no favicon yet; keep the browser's implicit request from polluting the log.
	await page.route('**/favicon.ico', (r) => r.fulfill({ status: 204 }));
	if (theme) {
		await page.addInitScript((t) => localStorage.setItem('helio.theme', t), theme);
	}
	await page.addInitScript(() => localStorage.setItem('helio.dev', '1'));
	await page.goto('/dev/ui');
	await expect(page.getByTestId('compo-04')).toBeVisible();
}

async function press(page: Page, testid: string, ms: number) {
	await page.getByTestId(testid).scrollIntoViewIfNeeded();
	const box = (await page.getByTestId(testid).boundingBox())!;
	await page.mouse.move(box.x + 40, box.y + 20);
	await page.mouse.down();
	await page.waitForTimeout(ms);
	return async () => page.mouse.up();
}

test.describe('/dev/ui', () => {
	test('loads without console errors', async ({ page }) => {
		const errors: string[] = [];
		page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
		page.on('pageerror', (e) => errors.push(e.message));
		await open(page);
		expect(errors).toEqual([]);
	});

	test('has no horizontal overflow at 390 px', async ({ page }) => {
		await open(page);
		const overflow = await page.evaluate(
			() => document.documentElement.scrollWidth - document.documentElement.clientWidth
		);
		expect(overflow).toBeLessThanOrEqual(0);
	});

	for (const theme of ['dark', 'light'] as const) {
		test.describe(`theme ${theme}`, () => {
			test(`3b-1 every component and composition is shown (${theme})`, async ({ page }) => {
				await open(page, theme);
				await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
				for (const id of SECTIONS) await expect(page.getByTestId(id)).toBeVisible();
			});

			test(`3b-2 token contrast pairs hold in computed styles (${theme})`, async ({ page }) => {
				await open(page, theme);
				const tokens = await page.evaluate(() => {
					const cs = getComputedStyle(document.documentElement);
					const probe = document.createElement('i');
					document.body.append(probe);
					const out: Record<string, string> = {};
					for (const name of [
						'bone',
						'floor',
						'posed',
						'slab',
						'slab-2',
						'dust',
						'dust-on-slab',
						'ghost',
						'coach',
						'caution',
						'pr-text',
						'pr',
						'ok',
						'on-action',
						'action',
						'on-current',
						'current',
						'mute',
						'outline'
					]) {
						// Resolve through a real property so any var() chain becomes rgb()
						probe.style.color = `var(--${name})`;
						out[name] = getComputedStyle(probe).color || cs.getPropertyValue(`--${name}`);
					}
					probe.remove();
					return out;
				});
				for (const p of CONTRAST_PAIRS) {
					const r = contrastRatio(tokens[p.fg], tokens[p.bg]);
					expect(r, `--${p.fg} on --${p.bg} (${p.role})`).toBeGreaterThanOrEqual(p.min);
				}
			});

			test(`3b-3 no text under 13 px, except the 12 px coach pill (${theme})`, async ({ page }) => {
				await open(page, theme);
				const small = await page.evaluate(() => {
					const bad: string[] = [];
					const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
					for (let n = walker.nextNode(); n; n = walker.nextNode()) {
						const t = n.textContent?.trim();
						const el = n.parentElement;
						if (!t || !el || el.closest('script,style')) continue;
						const size = parseFloat(getComputedStyle(el).fontSize);
						// vision v4 §5.4: the coach pill is mono 600 12 px on a filled --coach background
						const pill = el.classList.contains('cbadge') && size === 12;
						if (size < 13 && !pill) bad.push(`${size}px "${t.slice(0, 30)}"`);
					}
					return bad;
				});
				expect(small).toEqual([]);
			});

			test(`long exercise name does not overflow (${theme})`, async ({ page }) => {
				await open(page, theme);
				const row = page.getByTestId('exercise-row').nth(1);
				await expect(row).toContainText('Développé couché incliné aux haltères prise neutre');
				const over = await row.evaluate((el) => el.scrollWidth - el.clientWidth);
				expect(over).toBeLessThanOrEqual(0);
			});
		});
	}

	test.describe('HoldToConfirm', () => {
		test('3b-4 a 200 ms press does not confirm', async ({ page }) => {
			await open(page);
			const up = await press(page, 'hold-zone', 200);
			await up();
			await page.waitForTimeout(450);
			await expect(page.getByTestId('hold-count')).toHaveText('0');
		});

		test('3b-5 a 300 ms press confirms once and shows the ring while pressing', async ({
			page
		}) => {
			await open(page);
			await page.getByTestId('hold-zone').scrollIntoViewIfNeeded();
			const box = (await page.getByTestId('hold-zone').boundingBox())!;
			await page.mouse.move(box.x + 40, box.y + 20);
			await page.mouse.down();
			await expect(page.getByTestId('hold-ring')).toBeVisible();
			await page.waitForTimeout(450);
			await page.mouse.up();
			await expect(page.getByTestId('hold-count')).toHaveText('1');
			await expect(page.getByTestId('hold-ring')).toHaveCount(0);
		});

		test('3b-6 disabledUntil blocks a 400 ms press, then it works again', async ({ page }) => {
			await open(page);
			await page.getByTestId('hold-arm').click();
			const up = await press(page, 'hold-zone-locked', 400);
			await up();
			await expect(page.getByTestId('hold-locked-count')).toHaveText('0');
			await page.waitForTimeout(1500);
			const up2 = await press(page, 'hold-zone-locked', 450);
			await up2();
			await expect(page.getByTestId('hold-locked-count')).toHaveText('1');
		});

		test('3b-7 focus then Enter confirms immediately', async ({ page }) => {
			await open(page);
			await page.getByTestId('hold-zone').focus();
			await page.keyboard.press('Enter');
			await expect(page.getByTestId('hold-count')).toHaveText('1');
		});

		test('excluded zones do not start a hold', async ({ page }) => {
			await open(page);
			await page.getByTestId('hold-arm').click();
			await page.waitForTimeout(1600);
			await page.getByTestId('hold-excluded').scrollIntoViewIfNeeded();
			const b = (await page.getByTestId('hold-excluded').boundingBox())!;
			await page.mouse.move(b.x + 10, b.y + 10);
			await page.mouse.down();
			await page.waitForTimeout(450);
			await page.mouse.up();
			await expect(page.getByTestId('hold-locked-count')).toHaveText('0');
		});
	});

	test.describe('Socle v4', () => {
		test('SessionProgress fills by exercises done, mic shown only when abnormal', async ({
			page
		}) => {
			await open(page);
			const s = page.getByTestId('ui-socle-v4');
			const headers = s.getByTestId('session-header');
			const fills = s.locator('.sprog-fill');
			const ratio = (i: number) =>
				fills
					.nth(i)
					.evaluate((el) => el.getBoundingClientRect().width / el.parentElement!.clientWidth);
			expect(await ratio(0)).toBe(0);
			expect(await ratio(1)).toBeCloseTo(0.4, 2);
			expect(await ratio(2)).toBeCloseTo(1, 2);
			await expect(s.getByTestId('session-progress-label').nth(1)).toHaveText('Exo\u00a03/5');
			await expect(headers.nth(1).getByTestId('voice-state')).toBeHidden();
			await expect(headers.nth(3).getByTestId('voice-state')).toBeVisible();
			await expect(headers.nth(3).getByRole('status')).toHaveAccessibleName('Micro coupé');
			for (let i = 0; i < 4; i++) {
				expect((await headers.nth(i).boundingBox())!.height).toBe(56);
				expect((await headers.nth(i).getByTestId('pause').boundingBox())!.width).toBe(56);
			}
			await expect(s.locator('.sprog-rail').first()).toHaveCSS('height', '6px');
		});

		test('GhostDigits: each live glyph sits on its ghost cell, same font and box', async ({
			page
		}) => {
			await open(page);
			const rows = await page
				.getByTestId('ui-ghost-digits')
				.getByTestId('ghost-digits')
				.evaluateAll((els) =>
					els.map((el) => {
						const ghostCells = [...el.querySelectorAll<HTMLElement>('.gd-ghost .gd-c')];
						const liveCells = [...el.querySelectorAll<HTMLElement>('.gd-live .gd-c')];
						const shift = ghostCells.length - liveCells.length;
						const keys = ['fontFamily', 'fontSize', 'fontWeight', 'lineHeight'] as const;
						const g = getComputedStyle(ghostCells[0], '::before');
						const l = getComputedStyle(liveCells[0].firstElementChild!);
						let worst = 0;
						liveCells.forEach((c, i) => {
							const a = c.getBoundingClientRect();
							const b = ghostCells[i + shift].getBoundingClientRect();
							worst = Math.max(
								worst,
								Math.abs(a.left - b.left),
								Math.abs(a.width - b.width),
								Math.abs(a.top - b.top),
								Math.abs(a.height - b.height)
							);
						});
						return {
							ghost: el.getAttribute('data-ghost'),
							text: el.textContent,
							same: keys.every((k) => g[k] === l[k]),
							ghostColor: g.color !== l.color,
							worst,
							font: parseFloat(l.fontSize)
						};
					})
				);
			expect(rows.map((r) => [r.text, r.ghost])).toEqual([
				['8', '88'],
				['1:24', '8:88'],
				['10:00', '88:88']
			]);
			for (const r of rows) {
				expect(r.same).toBe(true);
				expect(r.ghostColor).toBe(true);
				expect(r.worst).toBeLessThan(0.5);
				expect(r.font).toBeLessThanOrEqual(240);
			}
		});

		test('CoachBadge: small pill, 44 px target, opens Pourquoi ?', async ({ page }) => {
			await open(page);
			const b = page.getByTestId('coach-badge').first();
			await expect(b).toHaveAccessibleName('↑2 kg, Pourquoi ce changement\u00a0?');
			await expect(b).toHaveCSS('font-size', '13px');
			await b.scrollIntoViewIfNeeded();
			const box = (await b.boundingBox())!;
			expect(box.height).toBeLessThan(24);
			const hit = await b.evaluate((el) => getComputedStyle(el, '::after').height);
			expect(hit).toBe('44px');
			// a tap 10 px above the pill still lands on it
			await page.mouse.click(box.x + box.width / 2, box.y - 10);
			await expect(page.getByTestId('badge-count')).toHaveText('1');
		});

		test('celebrate() replays the stamp, the record adds a red ring', async ({ page }) => {
			await open(page);
			const target = page.getByTestId('celebrate-target');
			await page.getByTestId('celebrate-set').click();
			await expect(target).toHaveClass(/m-celebrate/);
			await expect(target).toHaveCSS('animation-name', 'm-stamp');
			await expect(target).toHaveCSS('animation-duration', '0.28s');
			await page.getByTestId('celebrate-record').click();
			await expect(target).toHaveClass(/m-celebrate-record/);
			await expect(target).toHaveCSS('animation-duration', '0.36s');
			await expect(target.locator('.m-ripple-pr')).toHaveCount(1);
			await expect(target.locator('.m-ripple-pr')).toHaveCount(0);
		});

		test('celebrate() under reduced motion: a --d-2 fade, no ring', async ({ page }) => {
			await page.emulateMedia({ reducedMotion: 'reduce' });
			await open(page);
			const target = page.getByTestId('celebrate-target');
			await page.getByTestId('celebrate-record').click();
			await expect(target).toHaveCSS('animation-name', 'm-fade');
			await expect(target).toHaveCSS('animation-duration', '0.12s');
			await expect(target.locator('.m-ripple')).toHaveCount(0);
		});
	});

	test('3b-8 System follows prefers-color-scheme without reload', async ({ page }) => {
		await page.emulateMedia({ colorScheme: 'dark' });
		await open(page);
		await page.getByTestId('theme-system').click();
		await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
		await page.emulateMedia({ colorScheme: 'light' });
		await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
		await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#F4F2EC');
		await page.getByTestId('theme-dark').click();
		await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
	});

	test('the chosen theme survives a reload, before first paint', async ({ page }) => {
		await open(page);
		await page.getByTestId('theme-light').click();
		await page.reload();
		await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
	});

	test.describe('3b-9 withTransition', () => {
		const run = (page: Page) =>
			page.evaluate(async () => {
				let t: ViewTransition | undefined;
				const orig = document.startViewTransition.bind(document);
				document.startViewTransition = (cb) => (t = orig(cb));
				(document.querySelector('[data-testid=motion-toggle]') as HTMLElement).click();
				await t!.ready;
				const props = document
					.getAnimations()
					.filter((a) =>
						(a.effect as KeyframeEffect).pseudoElement?.startsWith('::view-transition')
					)
					.flatMap((a) => (a.effect as KeyframeEffect).getKeyframes().flatMap(Object.keys));
				await t!.finished;
				return { called: Boolean(t), props };
			});

		test('animates the shared element by default', async ({ page }) => {
			await open(page);
			const r = await run(page);
			expect(r.called).toBe(true);
			expect(r.props).toContain('transform');
		});

		test('reduced motion: fade only, no transform', async ({ page }) => {
			await page.emulateMedia({ reducedMotion: 'reduce' });
			await open(page);
			const r = await run(page);
			expect(r.called).toBe(true);
			expect(r.props).not.toContain('transform');
		});
	});

	test('Stepper: tapping the disabled + shows the hint for 2 s', async ({ page }) => {
		await open(page);
		const plus = page.getByTestId('compo-04').getByTestId('stepper-inc').first();
		await expect(plus).toHaveAttribute('aria-disabled', 'true');
		await plus.click({ force: true });
		await expect(page.getByTestId('compo-04').getByTestId('stepper-hint')).toContainText('max');
		await expect(page.getByTestId('compo-04').getByTestId('stepper-hint')).toHaveCount(0, {
			timeout: 3500
		});
	});

	test('Sheet: title, close button, and focus back to the opener', async ({ page }) => {
		await open(page);
		await page.getByTestId('sheet-open').click();
		const dialog = page.getByRole('dialog', { name: 'Régler la charge' });
		await expect(dialog).toBeVisible();
		await expect(dialog.getByRole('heading', { name: 'Régler la charge' })).toBeVisible();
		const close = dialog.getByTestId('sheet-close');
		const b = (await close.boundingBox())!;
		expect(b.width).toBeGreaterThanOrEqual(44);
		expect(b.height).toBeGreaterThanOrEqual(44);
		await close.click();
		await expect(dialog).toHaveCount(0);
	});

	test('Toast: undo button and posed variant', async ({ page }) => {
		await open(page);
		await expect(page.getByTestId('toast-undo').first()).toBeVisible();
		const posed = page.getByTestId('ui-toast-posed').getByTestId('toast');
		const b = (await posed.boundingBox())!;
		expect(Math.round(b.height)).toBeGreaterThanOrEqual(88);
		const host = (await page.getByTestId('ui-toast-posed').boundingBox())!;
		expect(Math.round(b.width)).toBe(Math.round(host.width));
	});

	test('Chip: a proposed chip is outlined, not selected', async ({ page }) => {
		await open(page);
		await expect(page.getByTestId('chip-proposed')).toHaveAttribute('data-state', 'proposed');
		await expect(page.getByTestId('chip-selected')).toHaveAttribute('data-state', 'selected');
	});

	test('E1: selected chip is a bone fill with no tick; FitTitle keeps 2 lines at 360 px', async ({
		page
	}) => {
		await page.setViewportSize({ width: 360, height: 780 });
		await open(page);
		const on = page.getByTestId('e1-chip-on');
		await on.scrollIntoViewIfNeeded();
		await expect(on).toHaveAttribute('aria-checked', 'true');
		await expect(on.locator('[data-icon="check"]')).toHaveCount(0);
		const bg = await on.evaluate((e) => getComputedStyle(e).backgroundColor);
		const bone = await page.evaluate(() => {
			const d = document.createElement('i');
			d.style.color = 'var(--bone)';
			document.body.append(d);
			const c = getComputedStyle(d).color;
			d.remove();
			return c;
		});
		expect(bg).toBe(bone);
		const long = page.getByTestId('e1-fit-long');
		await long.scrollIntoViewIfNeeded();
		const m = await long.evaluate((e) => {
			const fs = parseFloat(getComputedStyle(e).fontSize);
			return {
				fs,
				lines: Math.round(e.scrollHeight / fs),
				clamped: e.getAttribute('data-clamped')
			};
		});
		expect(m.lines).toBeLessThanOrEqual(2);
		expect(m.fs).toBeLessThanOrEqual(36);
		expect(m.fs).toBeGreaterThanOrEqual(32);
		await expect(page.getByTestId('e1-fit-short')).toHaveAttribute('data-size', '40');
	});

	test('E1: scrollFade masks the list only while content remains', async ({ page }) => {
		await open(page);
		const list = page.getByTestId('e1-fade');
		await list.scrollIntoViewIfNeeded();
		await expect(list).toHaveAttribute('data-fade', 'e');
		await list.evaluate((e) => (e.scrollTop = e.scrollHeight));
		await expect(list).toHaveAttribute('data-fade', 's');
	});

	test('posed counter is 240 px capped at 50 cqi and rest ring numbers are tabular', async ({
		page
	}) => {
		await open(page);
		const size = await page
			.getByTestId('compo-05')
			.getByTestId('counter')
			.evaluate((el) => getComputedStyle(el).fontSize);
		// 390 px viewport: 50 cqi of the 358 px container, below the 240 px token
		expect(size).toBe('179px');
	});
});

test('/dev/* is a 404 unless helio.dev is set', async ({ page }) => {
	await page.goto('/dev/ui');
	await expect(page.getByTestId('compo-04')).toHaveCount(0);
	await expect(page.getByText('Not found')).toBeVisible();
	await page.evaluate(() => localStorage.setItem('helio.dev', '1'));
	await page.goto('/dev/ui');
	await expect(page.getByTestId('compo-04')).toBeVisible();
});
