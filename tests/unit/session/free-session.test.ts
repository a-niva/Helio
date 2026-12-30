import 'fake-indexeddb/auto';
import { vi, afterEach, beforeEach, describe, expect, it } from 'vitest';
import { EXERCISES } from '$lib/catalog';
import { pickRow } from '$lib/coach-view';
import { createJournal, HelioDB, type Journal } from '$lib/db';
import { DEFAULT_SETTINGS } from '$lib/domain';
import { createSessionController, type SessionController } from '$lib/session/controller.svelte';

let n = 0;
let t = 1_000_000;
let journal: Journal;
const controllers: SessionController[] = [];

beforeEach(async () => {
	t = 1_000_000;
	const database = new HelioDB(`free-${n++}`);
	await database.open();
	journal = createJournal(database, { now: () => t });
});

afterEach(() => {
	for (const c of controllers.splice(0)) c.detach();
});

async function mk(): Promise<SessionController> {
	const c = createSessionController({ journal, now: () => t, tickMs: 1_000_000 });
	controllers.push(c);
	await c.attach();
	return c;
}

function row(c: SessionController, id: string, sets = 2) {
	const r = pickRow(
		{
			ctx: {
				now: t,
				events: c.events,
				catalog: EXERCISES,
				equipment: c.equipment,
				settings: DEFAULT_SETTINGS
			},
			equipment: c.equipment,
			sessionId: c.session?.sessionId ?? null
		},
		id
	)!;
	return { ...r, sets: r.sets.slice(0, sets) };
}

async function doSets(c: SessionController, k: number) {
	for (let i = 0; i < k; i++) {
		if (c.phase === 'rest') await c.startFromRest();
		expect(c.phase).toBe('set');
		await c.validate();
		t += 1000;
	}
}

describe('séance libre : contrôleur', () => {
	it('démarre vide sur la phase « choisir »', async () => {
		const c = await mk();
		await c.startFree();
		expect(c.session?.free).toBe(true);
		expect(c.session?.plan.name).toBe('Séance libre');
		expect(c.phase).toBe('pick');
	});

	it('un exercice libre enchaîne les séries, sans total', async () => {
		const c = await mk();
		await c.startFree(row(c, 'push-up'));
		expect(c.phase).toBe('set');
		expect(c.current).toMatchObject({ open: true, number: 1 });
		await c.validate({ reps: 7 });
		expect(c.phase).toBe('rest');
		expect(c.inTransition).toBe(false);
		await c.startFromRest();
		expect(c.phase).toBe('set');
		expect(c.current?.number).toBe(2);
		expect(c.draft.reps).toBe(7);
	});

	it('remplacer un exercice sans total le laisse sans total', async () => {
		const c = await mk();
		await c.startFree(row(c, 'push-up'));
		const [a] = c.pending;
		const other = row(c, 'goblet-squat', 2);
		await c.rewritePending([{ ...a, exerciseId: other.exerciseId, sets: other.sets }]);
		expect(c.current).toMatchObject({ open: true, setCount: 1 });
		expect(c.current?.block.exerciseId).toBe('goblet-squat');
	});

	it('écrit un changement de liste d’un seul bloc : aucun état intermédiaire', async () => {
		const c = await mk();
		await c.startFree(row(c, 'push-up'));
		const append = vi.spyOn(journal, 'append');
		const many = vi.spyOn(journal, 'appendMany');
		const [a] = c.pending;
		await c.rewritePending([{ ...a, sets: [{ ...a.sets[0], plannedReps: 4 }] }]);
		await c.addExercise(row(c, 'goblet-squat'));
		expect(append).not.toHaveBeenCalled();
		expect(many).toHaveBeenCalledTimes(2);
	});

	it('annuler puis refaire une série n’empile pas de série en attente', async () => {
		const c = await mk();
		await c.startFree(row(c, 'push-up'));
		await c.validate();
		await c.undo();
		await c.validate();
		expect(c.session!.blocks).toHaveLength(2);
	});

	it('un exercice choisi pendant le repos devient la suite, le repos continue', async () => {
		const c = await mk();
		await c.startFree(row(c, 'push-up'));
		await c.validate();
		expect(await c.addExercise(row(c, 'goblet-squat'))).toBe(true);
		expect(c.phase).toBe('rest');
		expect(c.inTransition).toBe(true);
		expect(c.current?.block.exerciseId).toBe('goblet-squat');
		expect(c.current?.block.blockId).toBe('x2o');
		await c.startFromRest();
		expect(c.phase).toBe('set');
	});

	it('terminer sans aucune série ne montre pas de bilan et ne laisse rien', async () => {
		const c = await mk();
		await c.startFree(row(c, 'push-up'));
		c.requestSummary();
		await vi.waitFor(() => expect(c.session).toBeNull());
		expect(c.phase).toBe('idle');
	});

	it('séance proposée : « + Exercice » s’insère après l’exercice en cours', async () => {
		const c = await mk();
		await c.startDemo();
		const cur = c.current!.block.blockId;
		await c.addExercise(row(c, 'goblet-squat'));
		const ids = c.session!.blocks.map((b) => b.block.blockId);
		expect(ids[ids.indexOf(cur) + 1]).toBe('x1');
		expect(c.session?.free).toBe(false);
	});

	it('« Terminer la séance » mène au bilan', async () => {
		const c = await mk();
		await c.startFree(row(c, 'push-up', 1));
		await doSets(c, 1);
		await c.startFromRest();
		c.requestSummary();
		expect(c.phase).toBe('summary');
		c.leaveSummary();
		expect(c.phase).toBe('set');
	});

	it('annuler une séance libre vide ne laisse aucune trace ; impossible après une série', async () => {
		const c = await mk();
		await c.startFree();
		expect(await c.discardEmpty()).toBe(true);
		expect(c.session).toBeNull();
		expect(c.phase).toBe('idle');

		await c.startFree(row(c, 'push-up', 1));
		await doSets(c, 1);
		expect(await c.discardEmpty()).toBe(false);
		expect(c.session).not.toBeNull();
	});

	it('restauration : la séance libre est reconstruite depuis le journal', async () => {
		const a = await mk();
		await a.startFree(row(a, 'push-up', 1));
		await doSets(a, 1);
		await a.startFromRest();
		a.detach();
		const b = await mk();
		expect(b.session?.free).toBe(true);
		expect(b.phase).toBe('set');
		expect(b.current?.number).toBe(2);
	});
});

describe('réécrire la suite de la séance (éditeur)', () => {
	async function demo() {
		const c = await mk();
		await c.startDemo({ compact: true });
		return c;
	}
	const ex = (c: SessionController) => c.pending.map((b) => b.exerciseId);

	it('change l’ordre sans toucher aux séries faites', async () => {
		const c = await demo();
		await c.validate();
		await c.skipRest();
		const [a, b, d] = c.pending;
		await c.rewritePending([b, a, d]);
		expect(ex(c)).toEqual([b.exerciseId, a.exerciseId, d.exerciseId]);
		expect(c.pending[1].sets).toHaveLength(a.sets.length);
		expect(c.setsDone).toHaveLength(1);
		expect(c.current?.block.exerciseId).toBe(b.exerciseId);
	});

	it('retire, ajoute une série et un exercice', async () => {
		const c = await demo();
		const [a, b] = c.pending;
		const longer = { ...b, sets: [...b.sets, { ...b.sets[0], index: b.sets.length }] };
		await c.rewritePending([a, longer, { ...a, blockId: '', exerciseId: 'goblet-squat' }]);
		expect(ex(c)).toEqual([a.exerciseId, b.exerciseId, 'goblet-squat']);
		expect(c.pending[1].sets).toHaveLength(b.sets.length + 1);
		expect(new Set(c.session!.blocks.map((x) => x.block.blockId)).size).toBe(
			c.session!.blocks.length
		);
	});

	it('ne réécrit rien quand rien ne change', async () => {
		const c = await demo();
		const before = c.events.length;
		await c.rewritePending(c.pending);
		expect(c.events).toHaveLength(before);
	});
});

describe('retour sur l’écran de séance', () => {
	it('n’est pas « prêt » tant que le journal n’a pas été relu', async () => {
		const c = await mk();
		c.detach();
		expect(c.ready).toBe(false);
		await journal.append({
			type: 'SessionStarted',
			payload: {
				sessionId: 'ailleurs',
				readiness: null,
				plan: { sessionId: 'ailleurs', name: 'X', blocks: [], estimatedMin: 0, checks: [] }
			}
		});
		await c.attach();
		expect(c.session?.sessionId).toBe('ailleurs');
	});
});
