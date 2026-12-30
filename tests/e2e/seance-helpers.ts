import { expect, type Locator, type Page } from '@playwright/test';

export function watch(page: Page) {
	const errors: string[] = [];
	const dialogs: string[] = [];
	page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
	page.on('pageerror', (e) => errors.push(e.message));
	page.on('dialog', (d) => {
		dialogs.push(d.message());
		void d.dismiss();
	});
	void page.route('**/favicon.ico', (r) => r.fulfill({ status: 204 }));
	return { errors, dialogs };
}

/** L9: answers the micro pre-permission (S24) in advance, so a session starts straight on S04. */
export async function laterMic(page: Page) {
	await page.addInitScript(() => localStorage.setItem('helio.mic', 'later'));
}

/**
 * Press and hold (HoldToConfirm, 300 ms) at the centre of `target`. With a fake clock installed,
 * pass `clock: true` so that the hold timer is advanced by the test.
 */
export async function holdPress(
	page: Page,
	target: Locator,
	opts: { ms?: number; clock?: boolean } = {}
) {
	const ms = opts.ms ?? 350;
	// hover() waits for the target to be stable and to receive events (view transitions)
	await target.hover();
	await page.mouse.down();
	if (opts.clock) await page.clock.runFor(ms);
	else await page.waitForTimeout(ms);
	await page.mouse.up();
}

/** 3 exercises x 3 sets: push-ups, goblet squat, one-arm row (unilateral). */
export async function startCompact(page: Page) {
	await laterMic(page);
	await page.goto('/seance?plan=compact');
	await page.getByTestId('start-demo').click();
	await expect(page.getByTestId('set-hand')).toBeVisible();
}

export const done = (page: Page) => page.getByTestId('set-done');
export const skip = (page: Page) => page.getByTestId('rest-skip');

/** Validates one set (both sides if unilateral) and skips the rest. */
export async function doSet(page: Page, opts: { keepRest?: boolean } = {}) {
	await done(page).click();
	const side = page.getByTestId('side-go');
	if (await side.isVisible().catch(() => false)) {
		await side.click();
		await done(page).click();
	}
	await expect(page.getByTestId('rest-timer')).toBeVisible();
	if (!opts.keepRest) await skip(page).click();
}

export async function doSets(page: Page, n: number) {
	for (let i = 0; i < n; i++) await doSet(page);
}

/** Journal events of a type, read straight from IndexedDB. */
export function journal(page: Page, type: string) {
	return page.evaluate(
		(t) =>
			new Promise<{ payload: Record<string, unknown> }[]>((resolve, reject) => {
				const open = indexedDB.open('helio');
				open.onerror = () => reject(open.error);
				open.onsuccess = () => {
					const req = open.result.transaction('events').objectStore('events').getAll();
					req.onsuccess = () =>
						resolve(
							(req.result as { type: string; payload: Record<string, unknown> }[]).filter(
								(e) => e.type === t
							)
						);
					req.onerror = () => reject(req.error);
				};
			}),
		type
	);
}

export async function noOverflow(page: Page, testid: string) {
	const o = await page
		.getByTestId(testid)
		.evaluate((el) => ({ sh: el.scrollHeight, ch: el.clientHeight }));
	expect(o.sh).toBeLessThanOrEqual(o.ch);
}

/** In the session sheet (open), moves an exercise up until it is the one in progress. */
export async function moveToTop(page: Page, name: string) {
	const rows = page.getByTestId('plan-row');
	const names = () => rows.locator('.lr-title').allInnerTexts();
	const row = rows.filter({ hasText: name }).first();
	await row.getByTestId('sheet-row').click();
	for (let i = 0; i < 20 && !(await names())[0].includes(name); i++) {
		const before = await names();
		// the row stays unfolded from one move to the next
		await row.getByTestId('up').click();
		await expect.poll(names).not.toEqual(before);
	}
	await expect(rows.first()).toContainText(name);
	// the session sheet stays open after a move: close it to get back to the pause sheet
	await page
		.getByRole('dialog', { name: 'La séance' })
		.getByRole('button', { name: 'Fermer' })
		.click();
}
