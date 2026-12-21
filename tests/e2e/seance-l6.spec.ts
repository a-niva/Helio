import { expect, test } from '@playwright/test';
import { EXERCISES } from '../../src/lib/catalog/exercises';
import { LEXICON_RULES, STR } from '../../src/lib/ui/strings.fr';
import {
	doSet,
	doSets,
	done,
	journal,
	noOverflow,
	skip,
	startCompact,
	watch
} from './seance-helpers';

type Page = import('@playwright/test').Page;
const header = (page: Page) => page.getByTestId('session-header');
/** Header progress (v4 §5.1): exercises finished / total and the "Exo n/N" label. */
async function progress(page: Page, done: number, total: number, current: number) {
	const bar = page.getByTestId('session-progress').getByRole('progressbar');
	await expect(bar).toHaveAttribute('aria-valuenow', String(done));
	await expect(bar).toHaveAttribute('aria-valuemax', String(total));
	await expect(page.getByTestId('session-progress-label')).toHaveText(
		`Exo\u00a0${current}/${total}`
	);
}

test('6-1 barre d’avancement des exercices, S04 sans défilement', async ({ page }) => {
	const { errors } = watch(page);
	await startCompact(page);
	await expect(page.getByTestId('session-progress')).toBeVisible();
	await progress(page, 0, 3, 1);
	// the 56 px header has no hazard band above it any more
	expect((await header(page).boundingBox())!.height).toBe(56);
	await noOverflow(page, 'set-hand');

	// Le nom d'exercice le plus long tient aussi sans défilement.
	const longest = EXERCISES.map((e) => e.name).sort((a, b) => b.length - a.length)[0];
	expect(longest.length).toBeGreaterThan(20);
	await page.locator('h1').evaluate((el, name) => (el.textContent = name), longest);
	await noOverflow(page, 'set-hand');
	expect(errors).toEqual([]);
});

test('6-2 et 6-3 validation puis annulation', async ({ page }) => {
	await startCompact(page);
	await done(page).click();
	await expect(page.getByTestId('rest-hand')).toBeVisible();
	await expect(page.getByTestId('notice-line')).toContainText(/Série 1/);
	expect(await journal(page, 'SetLogged')).toHaveLength(1);
	await progress(page, 0, 3, 1);
	await page.getByTestId('notice-undo').click();
	await expect(page.getByTestId('set-hand')).toBeVisible();
	await progress(page, 0, 3, 1);
	await expect(page.getByTestId('counter')).toContainText('12');
});

test('V0-3 l’avancement compte les exercices terminés, annulation comprise', async ({ page }) => {
	await startCompact(page);
	await doSets(page, 2);
	await progress(page, 0, 3, 1);
	await done(page).click(); // last set of the first exercise
	await expect(
		page.getByTestId('transition-screen').or(page.getByTestId('rest-hand'))
	).toBeVisible();
	await progress(page, 1, 3, 2);
	await page.getByTestId('notice-undo').click();
	await expect(page.getByTestId('set-hand')).toBeVisible();
	await progress(page, 0, 3, 1);
});

test('6-4 corriger depuis le repos pendant 10 s', async ({ page }) => {
	await page.clock.install({ time: new Date('2026-12-15T18:00:00') });
	await startCompact(page);
	await done(page).click();
	// within 5 s the action is « Annuler »; after that « Corriger » opens the correction sheet
	await expect(page.getByTestId('notice-undo')).toBeVisible();
	await page.clock.runFor(6000);
	await expect(page.getByTestId('notice-undo')).toHaveCount(0);
	await page.getByTestId('notice-fix').click();
	await page.getByRole('button', { name: 'Plus une répétition' }).click();
	await page.getByRole('button', { name: 'Plus une répétition' }).click();
	await page.keyboard.press('Escape');
	await expect(page.getByTestId('notice-line')).toContainText('14');
	await page.clock.runFor(6000);
	await expect(page.getByTestId('notice-fix')).toHaveCount(0);
	await expect(page.getByTestId('notice-line')).toContainText(/Série 1/);
	expect(await journal(page, 'SetCorrected')).toHaveLength(2);
});

test('6-5 et 6-6 ordre du repos et réserve proposée', async ({ page }) => {
	await startCompact(page);
	await doSets(page, 3);
	await expect(page.getByTestId('transition-screen')).toHaveCount(0);
	await done(page).click(); // squat, série 1 : charge, réserve demandée
	const y = async (id: string) => (await page.getByTestId(id).boundingBox())!.y;
	expect(await y('rest-timer')).toBeLessThan(await y('rest-next'));
	expect(await y('rest-next')).toBeLessThan(await y('rir-chips'));
	const chips = page.getByTestId('rir-chips').getByRole('radio');
	await expect(chips.nth(2)).toHaveAttribute('data-state', 'proposed');
	await expect(page.getByTestId('rir-chips').locator('[data-state="selected"]')).toHaveCount(0);
	await chips.nth(2).click();
	await expect(chips.nth(2)).toHaveAttribute('data-state', 'selected');
	const logged = await journal(page, 'SetCorrected');
	expect(logged).toHaveLength(1);
});

test('6-7 transition entre exercices', async ({ page }) => {
	await startCompact(page);
	await doSets(page, 2);
	await doSet(page, { keepRest: true });
	const s = page.getByTestId('transition-screen');
	await expect(s).toBeVisible();
	await expect(s.getByTestId('next-name')).toHaveText('Squat gobelet');
	await expect(s.getByTestId('next-take')).toContainText('1 haltère');
	await expect(s.getByTestId('rest-timer')).toHaveText(/^\d:\d\d$/);
	const total = await s.getByTestId('rest-timer').textContent();
	await expect(page.getByTestId('rest-skip')).toHaveText('Démarrer maintenant');
	expect(total).toMatch(/^\d:\d\d$/);
});

test('S23 tient en 360 × 780 : la réserve reste sous la ligne de confirmation', async ({
	page
}) => {
	await page.setViewportSize({ width: 360, height: 780 });
	await startCompact(page);
	// squat (loaded, so the reserve is asked) → rowing: the fullest S23
	await doSets(page, 5);
	await doSet(page, { keepRest: true });
	const s = page.getByTestId('transition-screen');
	await expect(s).toBeVisible();
	await expect(page.getByTestId('notice-line')).toContainText(/Série 3/);
	const { chipsTop, lineBottom } = await page.evaluate(() => {
		const q = (id: string) =>
			document.querySelector(`[data-testid="${id}"]`)!.getBoundingClientRect();
		return { chipsTop: q('rir-chips').top, lineBottom: q('notice-line').bottom };
	});
	expect(lineBottom).toBeLessThanOrEqual(chipsTop);
	// nothing scrolls inside the grid at this size, and the take line is still there
	expect(await s.evaluate((el) => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(1);
	await expect(s.getByTestId('next-take')).toContainText('Prends');
});

test('6-8 et 6-9 pause, chrono gelé, abandon annulé', async ({ page }) => {
	await page.clock.install({ time: new Date('2026-12-15T18:00:00') });
	await startCompact(page);
	await page.clock.runFor(3000);
	await page.getByTestId('pause').click();
	const sheet = page.getByRole('dialog');
	await expect(sheet).toContainText(STR['L-16'].title);
	await expect(sheet).toContainText(STR['L-16'].resume);
	await expect(sheet).toContainText(STR['L-16'].plan);
	await expect(sheet).toContainText(STR['L-16'].finish);
	await expect(sheet).toContainText('Maintenir pour abandonner');
	const before = await header(page).getAttribute('data-elapsed');
	expect(Number(before)).toBeGreaterThanOrEqual(3);
	await page.clock.runFor(5000);
	await expect(header(page)).toHaveAttribute('data-elapsed', before ?? '');

	// A quick tap does not abandon: the button must be held.
	await page.getByTestId('pause-abandon').click();
	await expect(page.getByTestId('notice-line')).not.toContainText(STR['L-17'].text);
	await page.getByTestId('pause-abandon').press('Enter');
	await expect(page.getByTestId('notice-line')).toContainText(STR['L-17'].text);
	await page.getByTestId('notice-undo').click();
	await expect(page.getByTestId('set-hand')).toBeVisible();
	await progress(page, 0, 3, 1);
	await page.clock.runFor(8000);
	await expect(page.getByTestId('set-hand')).toBeVisible();
});

test('6-8b reprendre depuis la pause relance le chrono', async ({ page }) => {
	await page.clock.install({ time: new Date('2026-12-15T18:00:00') });
	await startCompact(page);
	await page.getByTestId('pause').click();
	await page.getByTestId('pause-resume').click();
	await expect(page.getByTestId('pause-sheet')).toHaveCount(0);
	await page.clock.runFor(4000);
	await expect(header(page)).not.toHaveAttribute('data-elapsed', '0');
});

test('6-10 retour après plus de 30 min', async ({ page }) => {
	await page.clock.install({ time: new Date('2026-12-15T18:00:00') });
	await startCompact(page);
	await done(page).click();
	await expect(page.getByTestId('rest-hand')).toBeVisible();
	const label = await page.getByTestId('rest-timer').getAttribute('aria-label');

	await page.evaluate(() => {
		Object.defineProperty(document, 'hidden', { value: true, configurable: true });
		document.dispatchEvent(new Event('visibilitychange'));
	});
	await page.clock.fastForward('45:00');
	await page.evaluate(() => {
		Object.defineProperty(document, 'hidden', { value: false, configurable: true });
		document.dispatchEvent(new Event('visibilitychange'));
	});
	const prompt = page.getByTestId('resume-prompt');
	await expect(prompt).toContainText(STR['L-18'].text);
	await page.getByTestId('resume-continue').click();
	await expect(page.getByTestId('rest-hand')).toBeVisible();
	await expect(page.getByTestId('rest-timer')).toHaveAttribute('aria-label', label ?? '');
});

test('6-10b rechargement puis retour après plus de 30 min', async ({ page }) => {
	await page.clock.install({ time: new Date('2026-12-15T18:00:00') });
	await startCompact(page);
	await done(page).click();
	await expect(page.getByTestId('rest-hand')).toBeVisible();
	await page.clock.setSystemTime(new Date('2026-12-15T18:50:00'));
	await page.reload();
	await expect(page.getByTestId('resume-prompt')).toContainText(STR['L-18'].text);
	await page.getByTestId('resume-finish').click();
	await expect(page).toHaveURL(/\/seance\/bilan$/);
});

test('6-11 série unilatérale : deux valeurs, une seule série', async ({ page }) => {
	await page.clock.install({ time: new Date('2026-12-15T18:00:00') });
	await startCompact(page);
	await doSets(page, 6);
	await expect(page.getByTestId('side-label')).toHaveText(STR['L-20'].left);
	await expect(page.getByTestId('cue')).toContainText('Descente en 3');
	await done(page).click();
	await expect(page.getByTestId('side-switch')).toContainText(STR['L-20'].switch);
	await expect(page.getByTestId('rest-hand')).toHaveCount(0);
	await page.clock.runFor(5100);
	await expect(page.getByTestId('side-label')).toHaveText(STR['L-20'].right);
	await page.getByRole('button', { name: 'Moins une répétition' }).click();
	await done(page).click();
	await expect(page.getByTestId('rest-hand')).toBeVisible();
	const sets = await journal(page, 'SetLogged');
	expect(sets).toHaveLength(7);
	const last = sets.at(-1)!.payload.result as {
		reps: number;
		sides: { left: { reps: number }; right: { reps: number } };
	};
	expect(last.sides.left.reps).toBe(12);
	expect(last.sides.right.reps).toBe(11);
	expect(last.reps).toBe(11);
});

test('6-12 bilan : Terminer enregistre le ressenti, annulable 5 s', async ({ page }) => {
	await page.clock.install({ time: new Date('2026-12-15T18:00:00') });
	await startCompact(page);
	for (let i = 0; i < 9; i++) {
		await done(page).click();
		const side = page.getByTestId('side-go');
		if (await side.isVisible().catch(() => false)) {
			await side.click();
			await done(page).click();
		}
		if (i < 8) await skip(page).click();
	}
	await expect(page).toHaveURL(/\/seance\/bilan$/);
	await expect(page.getByTestId('kpi')).toContainText('9');
	await page.getByTestId('feel-ok').click();
	await page.getByTestId('bilan-finish').click();
	await expect(page.getByTestId('toast')).toBeVisible();
	await page.getByTestId('toast-undo').click();
	await expect(page.getByTestId('feel-ok')).toBeVisible();
	await page.getByTestId('bilan-finish').click();
	await page.clock.runFor(5200);
	// The end of a session goes back to / : onboarding without a profile, Aujourd'hui otherwise.
	await expect(page).toHaveURL(/\/(onboarding|aujourdhui)$/);
	const ended = await journal(page, 'SessionEnded');
	expect(ended).toHaveLength(1);
	expect(ended[0].payload.feeling).toBe('ok');
});

test('6-13 charge au maximum', async ({ page }) => {
	await startCompact(page);
	await doSets(page, 3);
	const plus = page.getByRole('button', { name: 'Plus de charge' });
	await plus.click();
	await plus.click();
	await expect(plus).toHaveAttribute('aria-disabled', 'true');
	await plus.click({ force: true });
	await expect(page.getByTestId('stepper-hint')).toContainText('c’est ton max');
	await expect(page.getByTestId('stepper-hint')).toContainText(
		'Modifiable dans Réglages › Mon matériel.'
	);
	await expect(page.getByTestId('stepper-hint').locator('button, a')).toHaveCount(0);
});

test('6-14 chaque changement de phase passe par une transition', async ({ page }) => {
	await page.addInitScript(() => {
		const w = window as unknown as { __vt: number };
		w.__vt = 0;
		const orig = document.startViewTransition?.bind(document);
		(document as unknown as { startViewTransition: unknown }).startViewTransition = (
			cb: () => unknown
		) => {
			w.__vt++;
			if (orig) return orig(cb as () => void);
			const p = Promise.resolve(cb());
			return { updateCallbackDone: p, finished: p, ready: p, skipTransition() {} };
		};
	});
	await startCompact(page);
	const count = () => page.evaluate(() => (window as unknown as { __vt: number }).__vt);
	const c0 = await count();
	await done(page).click();
	await expect(page.getByTestId('rest-hand')).toBeVisible();
	await skip(page).click();
	await expect(page.getByTestId('set-hand')).toBeVisible();
	expect((await count()) - c0).toBeGreaterThanOrEqual(2);
});

test('textes : aucun mot interdit dans les écrans de séance', async ({ page }) => {
	await page.clock.install({ time: new Date('2026-12-15T18:00:00') });
	await startCompact(page);
	const scan = async () => {
		const text = (await page.locator('body').innerText()).toLowerCase();
		for (const w of LEXICON_RULES.forbidden) {
			if (w === '!') expect(text).not.toContain('!');
			else
				expect(text).not.toMatch(new RegExp(`(^|[^\\p{L}])${w.toLowerCase()}($|[^\\p{L}])`, 'u'));
		}
	};
	await scan();
	await done(page).click();
	await scan();
	await page.getByTestId('pause').click();
	await scan();
});

test('13 px : aucun texte sous 13 px dans les écrans de séance', async ({ page }) => {
	await startCompact(page);
	const small = async () =>
		page.evaluate(() => {
			const out: string[] = [];
			const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
			for (let n = w.nextNode(); n; n = w.nextNode()) {
				const t = n.textContent?.trim();
				const el = n.parentElement;
				if (!t || !el || el.closest('svg, style, script')) continue;
				if (parseFloat(getComputedStyle(el).fontSize) < 13) out.push(t);
			}
			return out;
		});
	expect(await small()).toEqual([]);
	await done(page).click();
	expect(await small()).toEqual([]);
});

test('R2-4 le toast de série ne reste pas affiché sur le bilan', async ({ page }) => {
	await page.clock.install({ time: new Date('2026-12-15T18:00:00') });
	await startCompact(page);
	for (let i = 0; i < 9; i++) {
		await done(page).click();
		const side = page.getByTestId('side-go');
		if (await side.isVisible().catch(() => false)) {
			await side.click();
			await done(page).click();
		}
		if (i < 8) await skip(page).click();
	}
	await expect(page).toHaveURL(/\/seance\/bilan$/);
	await expect(page.getByTestId('kpi')).toBeVisible();
	await expect(page.getByTestId('toast')).toHaveCount(0);
});

test('R2-9 cibles tactiles de 56 px en séance (Pause, Pourquoi ?, Annuler)', async ({ page }) => {
	await startCompact(page);
	const size = async (id: string) =>
		page
			.getByTestId(id)
			.first()
			.evaluate((el) => {
				const b = el.getBoundingClientRect();
				return Math.min(b.width, b.height);
			});
	expect(await size('pause')).toBeGreaterThanOrEqual(56);
	expect(await size('coach-why')).toBeGreaterThanOrEqual(56);
	await done(page).click();
	await expect(page.getByTestId('rest-hand')).toBeVisible();
	expect(await size('notice-undo')).toBeGreaterThanOrEqual(56);
});

test('pendant la séance, la feuille « pourquoi » n’a pas de lien vers le journal', async ({
	page
}) => {
	await startCompact(page);
	await page.getByTestId('coach-why').first().click();
	await expect(page.getByTestId('why-sheet')).toBeVisible();
	await expect(page.getByTestId('why-lock')).toBeVisible();
	await expect(page.getByTestId('why-journal')).toHaveCount(0);
});
