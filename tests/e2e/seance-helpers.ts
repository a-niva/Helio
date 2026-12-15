import { expect, type Page } from '@playwright/test';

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

/** 3 exercises x 3 sets: push-ups, goblet squat, one-arm row (unilateral). */
export async function startCompact(page: Page) {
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
