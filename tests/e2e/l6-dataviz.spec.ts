import { expect, test, type Page } from '@playwright/test';
import { bw, dumbbell, ev, seed, session, watch, type Raw } from './helpers-l12';

test.use({ hasTouch: true });

const DAY = 86_400_000;

function mondayOf(at: number): number {
	const d = new Date(at);
	d.setHours(0, 0, 0, 0);
	d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
	return d.getTime();
}

/** 120 goblet squats over ~17 months with a 4-week pause, a flat push-up spell, a deload and a coach decision. */
function longHistory(now = Date.now()): Raw[] {
	const out: Raw[] = [
		ev('ProfileSet', now - 600 * DAY, {
			profile: {
				goal: 'hypertrophy',
				experience: 'intermediate',
				sessionsPerWeek: 3,
				sessionMinutes: 45,
				bodyKg: null
			}
		}),
		ev('EquipmentChanged', now - 600 * DAY, {
			equipment: {
				items: [
					{ kind: 'dumbbell_adjustable', minKg: 2, maxKg: 24, stepKg: 2, count: 2 },
					{ kind: 'pullup_bar' }
				]
			}
		})
	];
	let lastAt = 0;
	for (let i = 0; i < 120; i++) {
		const at = now - (507 - 4 * i - (i >= 60 ? 28 : 0)) * DAY;
		lastAt = at;
		out.push(
			...session(`sq${i}`, at, 'goblet-squat', [
				dumbbell(10 + Math.floor(i / 12) * 2, 10 + (i % 3))
			])
		);
	}
	for (let w = 0; w < 4; w++)
		out.push(
			...session(`pu${w}`, now - (37 - 9 * w) * DAY + 3_600_000, 'push-up', [bw(10), bw(9)])
		);
	out.push(
		ev('DeloadDecision', now - 21 * DAY, {
			weekStart: mondayOf(now - 21 * DAY),
			decision: 'accepted'
		}),
		ev('SuggestionShown', lastAt - 1000, {
			suggestion: {
				id: 'cd1',
				exerciseId: 'goblet-squat',
				sessionId: null,
				field: 'load',
				value: { kind: 'implement', kg: 28, count: 1 },
				previous: { kind: 'implement', kg: 26, count: 1 },
				reasonKey: 'k',
				reason: 'r',
				data: [],
				confidence: 3,
				rung: null,
				engineVersion: '1'
			}
		}),
		ev('SuggestionResolved', lastAt - 500, {
			suggestionId: 'cd1',
			outcome: 'accepted',
			finalValue: null
		})
	);
	return out;
}

async function open(page: Page, q = 'progression') {
	await seed(page, longHistory(), `/progres/detail?q=${q}`);
}

test('Tout sur 120 séances : mois sans chevauchement, pause qui coupe la ligne, bulle de pause', async ({
	page
}) => {
	const errors = watch(page);
	await open(page);
	await page.getByTestId('period-all').tap();
	const plot = page.getByTestId('progress-chart-plot');
	await expect(plot).toHaveAttribute('aria-valuemax', '120');

	const ticks = page.locator('svg[data-testid="progress-chart"] text.cp-tick');
	const count = await ticks.count();
	expect(count).toBeGreaterThan(1);
	expect(count).toBeLessThanOrEqual(8); // 6 months at most + the 3 Y labels never counted twice
	const boxes: { x: number; r: number }[] = [];
	for (const t of await ticks.all()) {
		const b = (await t.boundingBox())!;
		// Y labels sit at the left edge, month ticks lower: only compare the bottom row
		if (b.y > (await plot.boundingBox())!.y + 180) boxes.push({ x: b.x, r: b.x + b.width });
	}
	boxes.sort((a, b) => a.x - b.x);
	expect(boxes.length).toBeLessThanOrEqual(6);
	for (let i = 1; i < boxes.length; i++) expect(boxes[i].x).toBeGreaterThan(boxes[i - 1].r);

	await expect(page.locator('svg[data-testid="progress-chart"] polyline.cp-line')).toHaveCount(2);

	await plot.focus();
	await page.keyboard.press('Home');
	for (let i = 0; i < 60; i++) await page.keyboard.press('ArrowRight');
	await expect(page.getByTestId('progress-chart-tip')).toContainText(
		/après \d+\u00a0sem\. de pause/
	);
	await page.keyboard.press('ArrowLeft');
	await expect(page.getByTestId('progress-chart-tip')).not.toContainText('pause');
	expect(errors).toEqual([]);
});

test('bande d’allègement, légende, losanges de records et décision du coach dans la bulle', async ({
	page
}) => {
	await open(page);
	await expect(page.getByTestId('chart-deload').first()).toBeVisible();
	await expect(page.getByTestId('progress-chart-root')).toContainText('allègement');
	const plot = page.getByTestId('progress-chart-plot');
	await plot.focus();
	await page.keyboard.press('End');
	const tip = page.getByTestId('progress-chart-tip');
	await expect(tip).toContainText('Coach');
	await expect(page.getByTestId('progress-chart-tip-coach')).toContainText('(accepté)');
	await expect(page.getByTestId('chart-record').first()).toBeVisible();
});

test('« Ça progresse, ça stagne » : badge stable et tap qui change le graphique', async ({
	page
}) => {
	await open(page);
	const list = page.getByTestId('stall-list');
	await expect(list).toBeVisible();
	const row = page.getByTestId('stall-push-up');
	await expect(row.getByTestId('stall-badge')).toContainText(/STABLE DEPUIS \d+\u00a0SEM\./);
	await row.tap();
	await expect(page.getByTestId('q-progress-answer')).toContainText('Pompes');
	await expect(row).toHaveAttribute('aria-pressed', 'true');
});

test('régularité sur 26 semaines et tableau', async ({ page }) => {
	await open(page, 'regularite');
	await expect(page.getByTestId('weeks-detail')).toBeVisible();
	await page.getByTestId('weeks-toggle').tap();
	await expect(page.locator('[data-testid="weeks-table"] tbody tr')).toHaveCount(26);
	await expect(page.getByTestId('weeks-table')).toContainText('allègement');
	await page.getByTestId('weeks-toggle').tap();
	await expect(page.getByTestId('weeks-detail')).toBeVisible();
});

test('équilibre : un tap déplie les semaines avec la zone cible, un second replie', async ({
	page
}) => {
	await open(page, 'equilibre');
	await page.getByTestId('balance-chest').tap();
	await expect(page.getByTestId('muscle-weeks')).toBeVisible();
	await expect(page.getByTestId('muscle-weeks')).toContainText('séries / sem.');
	await expect(page.getByTestId('muscle-zone')).toHaveCount(1);
	expect(await page.getByTestId('muscle-week').count()).toBeGreaterThan(3);
	await page.getByTestId('balance-chest').tap();
	await expect(page.getByTestId('muscle-weeks')).toHaveCount(0);
});

test('coach : courbe de confiance, légende lisible et tableau', async ({ page }) => {
	await open(page, 'coach');
	await expect(page.getByTestId('coach-bars')).toBeVisible();
	await page.getByTestId('coach-toggle').tap();
	await expect(page.locator('[data-testid="coach-table"] tbody tr')).toHaveCount(3);
});

test('tableau sur la progression et état clairsemé à 3 points', async ({ page }) => {
	await open(page);
	await page.getByTestId('period-4w').tap();
	await expect(page.getByTestId('progress-chart-toggle')).toBeVisible();
	await page.getByTestId('pill-push-up').tap();
	await page.getByTestId('period-4w').tap();
	await expect(page.getByTestId('progress-chart-sparse')).toContainText(
		'Trop tôt pour une tendance.'
	);
	await expect(page.getByTestId('chart-trend')).toHaveCount(0);
	await expect(page.getByTestId('chart-band')).toHaveCount(0);
});
