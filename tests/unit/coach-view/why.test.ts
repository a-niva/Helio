import { describe, expect, it } from 'vitest';
import {
	buildWhy,
	clampWords,
	coachJournal,
	findShown,
	ladderCells,
	overrideEvent,
	resolveEvents
} from '$lib/coach-view';
import type { HelioEvent, Suggestion } from '$lib/domain';
import { coachEngine } from '$lib/coach';
import { baseContext, stamp } from './helpers';

const sug = (over: Partial<Suggestion> = {}): Suggestion => ({
	id: 's1',
	exerciseId: 'goblet-squat',
	sessionId: null,
	field: 'reps',
	value: 12,
	previous: 10,
	reasonKey: 'x',
	reason: 'Tu as tenu le haut de la fourchette deux fois de suite.',
	data: [{ label: '12 déc.', value: '24 kg × 12', note: null }],
	confidence: 3,
	rung: 'tempo',
	engineVersion: 't',
	...over
});

const equipment = baseContext().equipment;

describe('échelle de progression (E11-01)', () => {
	it('marque le barreau courant, dans l’ordre de l’échelle', () => {
		const cells = ladderCells('tempo')!;
		expect(cells.map((c) => c.rung)).toEqual(['reps', 'tempo', 'pause', 'variant', 'unilateral']);
		expect(cells.filter((c) => c.current).map((c) => c.rung)).toEqual(['tempo']);
		for (const c of cells) expect(c.label.length).toBeGreaterThan(0);
	});
	it('pas d’échelle quand la charge monte ou sans barreau', () => {
		expect(ladderCells('load')).toBeNull();
		expect(ladderCells(null)).toBeNull();
	});
	it('chaque suggestion du moteur donne une vue S14 lisible', () => {
		const ctx = baseContext();
		const plan = coachEngine.planSessionDetailed(ctx, { availableMin: 45, readiness: null });
		expect(plan.suggestions.length).toBeGreaterThan(0);
		for (const s of plan.suggestions)
			expect(buildWhy(s, ctx.equipment).reason.length).toBeGreaterThan(0);
	});
});

describe('S14 : contenu', () => {
	it('valeur, ancienne valeur, raison ≤ 25 mots, données, confiance', () => {
		const v = buildWhy(sug(), equipment);
		expect(v.value).toBe('×\u00a012');
		expect(v.previous).toBe('×\u00a010');
		expect(v.reason.split(/\s+/).length).toBeLessThanOrEqual(25);
		expect(v.data).toHaveLength(1);
		expect(v.confidence).toBe(3);
	});
	it('coupe une raison trop longue', () => {
		const long = Array.from({ length: 40 }, (_, i) => `mot${i}`).join(' ');
		expect(clampWords(long).split(/\s+/).length).toBeLessThanOrEqual(25);
		expect(clampWords('court')).toBe('court');
	});
	it('les raisons du moteur tiennent en 25 mots', () => {
		const ctx = baseContext();
		const { suggestions } = coachEngine.planSessionDetailed(ctx, {
			availableMin: 45,
			readiness: null
		});
		for (const s of suggestions)
			expect(s.reason.trim().split(/\s+/).length).toBeLessThanOrEqual(25);
	});
});

describe('résolution', () => {
	it('écrit SuggestionShown d’abord si elle n’est pas au journal', () => {
		const s = sug();
		expect(resolveEvents(s, 'accepted', 12, false).map((e) => e.type)).toEqual([
			'SuggestionShown',
			'SuggestionResolved'
		]);
		expect(resolveEvents(s, 'refused', 10, true)).toEqual([
			{
				type: 'SuggestionResolved',
				payload: { suggestionId: 's1', outcome: 'refused', finalValue: 10 }
			}
		]);
	});
	it('« Ne plus ajuster »', () => {
		expect(overrideEvent('goblet-squat', true)).toEqual({
			type: 'CoachOverride',
			payload: { exerciseId: 'goblet-squat', locked: true }
		});
	});
	it('retrouve la suggestion écrite', () => {
		const ev = [stamp({ type: 'SuggestionShown', payload: { suggestion: sug() } }, 1, 10)];
		expect(findShown(ev, 's1')?.id).toBe('s1');
		expect(findShown(ev, 'zz')).toBeNull();
	});
});

describe('Journal du coach', () => {
	const nameOf = (id: string) => id;
	const ev = (list: object[]): HelioEvent[] => list.map((e, i) => stamp(e, i, 1000 + i * 10));

	it('liste horodatée, la plus récente d’abord, avec l’issue', () => {
		const entries = coachJournal(
			ev([
				{ type: 'SuggestionShown', payload: { suggestion: sug() } },
				{
					type: 'SuggestionShown',
					payload: { suggestion: sug({ id: 's2', value: 14, previous: 12 }) }
				},
				{
					type: 'SuggestionResolved',
					payload: { suggestionId: 's1', outcome: 'refused', finalValue: 10 }
				}
			]),
			equipment,
			nameOf
		);
		expect(entries.map((e) => e.key)).toEqual(['s-s2', 's-s1']);
		expect(entries[1].status).toBe('refused');
		expect(entries[0].status).toBe('shown');
		expect(entries[0].undo).toBeNull();
	});
	it('chaque issue est réversible', () => {
		const [accepted] = coachJournal(
			ev([
				{ type: 'SuggestionShown', payload: { suggestion: sug() } },
				{
					type: 'SuggestionResolved',
					payload: { suggestionId: 's1', outcome: 'accepted', finalValue: 12 }
				}
			]),
			equipment,
			nameOf
		);
		expect(accepted.undo?.event).toMatchObject({
			type: 'SuggestionResolved',
			payload: { outcome: 'refused', finalValue: 10 }
		});
		const [refused] = coachJournal(
			ev([
				{ type: 'SuggestionShown', payload: { suggestion: sug() } },
				{
					type: 'SuggestionResolved',
					payload: { suggestionId: 's1', outcome: 'refused', finalValue: 10 }
				}
			]),
			equipment,
			nameOf
		);
		expect(refused.undo?.event).toMatchObject({ payload: { outcome: 'accepted', finalValue: 12 } });
		expect(accepted.undo?.label).toMatch(/^Remettre /);
		expect(accepted.sub).toContain('acceptée');
		expect(refused.undo?.label).toMatch(/^Appliquer /);
		expect(refused.sub).toContain('ancienne valeur gardée');
	});
	it('« Ne plus ajuster » se défait, une seule fois', () => {
		const entries = coachJournal(
			ev([
				{ type: 'CoachOverride', payload: { exerciseId: 'a', locked: true } },
				{ type: 'CoachOverride', payload: { exerciseId: 'a', locked: false } },
				{ type: 'CoachOverride', payload: { exerciseId: 'b', locked: true } }
			]),
			equipment,
			nameOf
		);
		expect(entries).toHaveLength(3);
		expect(entries.filter((e) => e.undo).map((e) => e.key.length)).toHaveLength(2);
		const b = entries.find((e) => e.exerciseId === 'b')!;
		expect(b.undo?.event).toEqual({
			type: 'CoachOverride',
			payload: { exerciseId: 'b', locked: false }
		});
		const aLatest = entries.find((e) => e.exerciseId === 'a' && e.status === 'unlocked')!;
		expect(aLatest.undo?.event).toMatchObject({ payload: { locked: true } });
		expect(entries.find((e) => e.exerciseId === 'a' && e.status === 'locked')!.undo).toBeNull();
	});
});
