import type { Alternative, Exercise, Load, SwapReason } from '../../domain';
import { affinities } from '../estimators/habits';
import { type Env, preferencePriors } from '../env';
import { fmtLoad } from '../explain';
import { clamp } from '../util';
import { MUSCLE_LABEL, ZONE_LABEL, zonesOf } from '../zones';
import { seedFrom, targetFor } from './progression';
import { applyGuards } from './guards';
import { makeSuggestion } from './suggest';

const FAMILY: Record<string, string> = {
	push_horizontal: 'push',
	push_vertical: 'push',
	pull_horizontal: 'pull',
	pull_vertical: 'pull',
	squat: 'knee',
	lunge: 'knee',
	hinge: 'hip',
	core_anti_extension: 'core',
	core_rotation: 'core',
	core_flexion: 'core',
	isolation: 'iso',
	carry: 'carry'
};

const PATTERN_LABEL: Record<string, string> = {
	push: 'poussée',
	pull: 'tirage',
	knee: 'flexion de genou',
	hip: 'charnière de hanche',
	core: 'gainage',
	iso: 'isolation',
	carry: 'portée'
};

const isCompoundEx = (ex: Exercise) => ex.pattern !== 'isolation' && !ex.pattern.startsWith('core');

/** Ranked replacements: main muscle, movement pattern, feasibility, affinity. */
export function alternatives(
	env: Env,
	exerciseId: string,
	reason: SwapReason | null
): Alternative[] {
	const orig = env.port.byId(exerciseId);
	if (!orig) return [];
	const aff = affinities(env.j, preferencePriors(env));
	let painZone = null as ReturnType<typeof zonesOf>[number] | null;
	if (reason === 'pain') {
		const recent = [...env.j.cautions]
			.filter((c) => c.at <= env.now)
			.sort((a, b) => b.at - a.at)[0];
		painZone = recent ? recent.zone : null;
	}
	const scored: { ex: Exercise; score: number; why: string }[] = [];
	for (const ex of env.port.all()) {
		if (ex.id === orig.id || !env.port.feasible(ex)) continue;
		const loadsZone = !!painZone && painZone !== 'other' && zonesOf(ex).includes(painZone);
		const sharedPrimary = ex.primary.filter((m) => orig.primary.includes(m)).length;
		const mainMatch = ex.primary[0] === orig.primary[0];
		if (!sharedPrimary) continue;
		let score = (mainMatch ? 4 : 2) * (sharedPrimary / orig.primary.length + 0.5);
		const samePattern = ex.pattern === orig.pattern;
		const sameFamily = FAMILY[ex.pattern] === FAMILY[orig.pattern];
		score += samePattern ? 3 : sameFamily ? 2 : 0;
		score += (aff.get(ex.id) ?? 0) * 1.5;
		if (reason === 'too_hard' && (orig.easier === ex.id || ex.harder === orig.id)) score += 2;
		if (
			reason === 'no_equipment' &&
			ex.requires.every((k) => !orig.requires.includes(k) || k === 'mat')
		)
			score += 1;
		if (loadsZone && isCompoundEx(ex)) score -= 2.5;
		const seen = env.j.exSessions(ex.id).length > 0;
		if (seen) score += 0.5;
		const bits = [`${MUSCLE_LABEL[ex.primary[0]]}`];
		bits.push(
			samePattern
				? 'même mouvement'
				: sameFamily
					? `même schéma (${PATTERN_LABEL[FAMILY[ex.pattern]]})`
					: 'schéma voisin'
		);
		if (loadsZone && painZone) bits.push(`prudence : ${ZONE_LABEL[painZone]} signalé`);
		else bits.push('faisable avec ton matériel');
		scored.push({ ex, score, why: bits.join(', ') + '.' });
	}
	scored.sort((a, b) => b.score - a.score || a.ex.id.localeCompare(b.ex.id));
	const origSeed = seedFrom(env, orig, 1);
	return scored.slice(0, 5).map((c, i) => {
		const own = env.j.exSessions(c.ex.id).length > 0;
		const t = applyGuards(env, targetFor(env, c.ex, null, own ? null : origSeed));
		const key = own
			? 'swap.start.history'
			: t.reasonKey === 'load.cold.seed'
				? 'swap.start'
				: 'swap.start.cold';
		const value =
			t.holdS !== null
				? `${t.holdS} s`
				: t.load.kind !== 'none'
					? `${fmtLoad(t.load as Load)} × ${t.plannedReps}`
					: `${t.plannedReps} reps`;
		const suggestion = makeSuggestion({
			exerciseId: c.ex.id,
			sessionId: null,
			field: t.field === 'variant' ? 'reps' : t.field,
			value: t.field === 'variant' ? t.plannedReps : t.value,
			previous: orig.id,
			reasonKey: key,
			params: { from: orig.name, value },
			data: t.data.length
				? t.data
				: [{ label: orig.name, value: 'Exercice d’origine', note: null }],
			confidence: clamp(t.confidence - (own ? 0 : 1), 1, 5) as 1 | 2 | 3 | 4 | 5,
			rung: t.rung
		});
		return { exerciseId: c.ex.id, rank: i + 1, why: c.why, startingSuggestion: suggestion };
	});
}
