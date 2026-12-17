import { expect, type Page } from '@playwright/test';

export { readEvents, watch } from './helpers-l11';

const DAY = 86_400_000;
const WEEK = 7 * DAY;

export interface Raw {
	id: string;
	at: number;
	v: 1;
	type: string;
	payload: unknown;
}

let counter = 0;
export const ev = (type: string, at: number, payload: unknown): Raw => ({
	id: `seed-${++counter}`,
	at,
	v: 1,
	type,
	payload
});

const REST = { eccentricS: 0, pauseS: 0 };
const planned = {
	index: 0,
	mode: 'load_reps',
	load: { kind: 'none' },
	repsMin: 8,
	repsMax: 12,
	plannedReps: 10,
	holdS: null,
	tempo: REST,
	rirTarget: 2,
	source: 'coach',
	suggestionId: null
};

export function session(id: string, at: number, exerciseId: string, results: unknown[]): Raw[] {
	const out = [
		ev('SessionStarted', at, {
			sessionId: id,
			readiness: null,
			plan: {
				sessionId: id,
				name: 'Corps entier A',
				blocks: [
					{
						blockId: 'b1',
						exerciseId,
						sets: results.map((_, i) => ({ ...planned, index: i })),
						restS: 90,
						supersetWith: null,
						rung: 'load'
					}
				],
				estimatedMin: 30,
				checks: []
			}
		})
	];
	results.forEach((result, i) =>
		out.push(
			ev('SetLogged', at + (i + 1) * 120_000, {
				sessionId: id,
				blockId: 'b1',
				exerciseId,
				setIndex: i,
				result,
				channel: 'tap',
				voiceFilled: []
			})
		)
	);
	out.push(ev('SessionEnded', at + 35 * 60_000, { sessionId: id, feeling: null }));
	return out;
}

export const bw = (reps: number) => ({
	mode: 'bodyweight_reps',
	load: { kind: 'none' },
	reps,
	holdS: null,
	rir: 2,
	tempo: REST,
	side: 'both'
});
export const dumbbell = (kg: number, reps: number) => ({
	mode: 'load_reps',
	load: { kind: 'implement', kg, count: 1 },
	reps,
	holdS: null,
	rir: 2,
	tempo: REST,
	side: 'both'
});

/** Profile, equipment, 8 weeks of push-ups and goblet squats (records included), 5 resolved suggestions. */
export function seedEvents(now = Date.now()): Raw[] {
	const out: Raw[] = [
		ev('ProfileSet', now - 60 * DAY, {
			profile: {
				goal: 'hypertrophy',
				experience: 'intermediate',
				sessionsPerWeek: 3,
				sessionMinutes: 45,
				bodyKg: null
			}
		}),
		ev('EquipmentChanged', now - 60 * DAY, {
			equipment: {
				items: [
					{ kind: 'dumbbell_adjustable', minKg: 2, maxKg: 24, stepKg: 2, count: 2 },
					{ kind: 'pullup_bar' }
				]
			}
		})
	];
	const squat = [14, 14, 16, 16, 18, 18, 20, 20];
	const pushups = [8, 9, 9, 10, 11, 11, 12, 13];
	for (let w = 0; w < 8; w++) {
		const at = now - (8 - w) * WEEK + 2 * DAY;
		out.push(
			...session(`sq${w}`, at, 'goblet-squat', [dumbbell(squat[w], 12), dumbbell(squat[w], 11)])
		);
		out.push(
			...session(`pu${w}`, at + DAY, 'push-up', [
				bw(pushups[w]),
				bw(pushups[w] - 1),
				bw(pushups[w] - 2)
			])
		);
	}
	const outcomes = ['accepted', 'accepted', 'modified', 'accepted', 'refused'];
	outcomes.forEach((outcome, i) => {
		out.push(
			ev('SuggestionShown', now - (6 - i) * DAY, {
				suggestion: { id: `sg${i}`, exerciseId: i % 2 ? 'push-up' : 'goblet-squat' }
			}),
			ev('SuggestionResolved', now - (6 - i) * DAY + 1000, {
				suggestionId: `sg${i}`,
				outcome,
				finalValue: null
			})
		);
	});
	return out;
}

/** Opens `path` once so Dexie creates the database, writes the events, then reloads. */
export async function seed(page: Page, events: Raw[], path = '/progres') {
	await page.goto(path);
	await page.waitForTimeout(300);
	await page.evaluate(
		(rows) =>
			new Promise<void>((resolve, reject) => {
				const open = indexedDB.open('helio');
				open.onerror = () => reject(open.error);
				open.onsuccess = () => {
					const db = open.result;
					const tx = db.transaction('events', 'readwrite');
					for (const r of rows) tx.objectStore('events').add(r);
					tx.oncomplete = () => {
						db.close();
						resolve();
					};
					tx.onerror = () => reject(tx.error);
				};
			}),
		events
	);
	await page.goto(path);
}

/** Every visible interactive element is at least 44 × 44 px. */
export async function expectTargets(page: Page) {
	const small = await page.evaluate(() => {
		const out: string[] = [];
		for (const el of document.querySelectorAll<HTMLElement>(
			'a[href], button, input, select, [role="switch"], [role="radio"], [role="checkbox"]'
		)) {
			const r = el.getBoundingClientRect();
			if (r.width === 0 || r.height === 0) continue;
			if (r.width < 44 - 0.5 || r.height < 44 - 0.5)
				out.push(
					`${el.tagName}.${el.className} ${el.textContent?.trim().slice(0, 20)} ${r.width}x${r.height}`
				);
		}
		return out;
	});
	expect(small).toEqual([]);
}

/** No informative text under 13 px. */
export async function expectTextSizes(page: Page) {
	const tiny = await page.evaluate(() => {
		const out: string[] = [];
		const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
		for (let n = walker.nextNode(); n; n = walker.nextNode()) {
			if (!n.textContent?.trim()) continue;
			const el = n.parentElement;
			if (!el || ['SCRIPT', 'STYLE'].includes(el.tagName)) continue;
			const size = parseFloat(getComputedStyle(el).fontSize);
			if (size < 13) out.push(`${el.tagName} ${n.textContent.trim().slice(0, 20)} ${size}`);
		}
		return out;
	});
	expect(tiny).toEqual([]);
}
