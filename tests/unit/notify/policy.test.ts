import { describe, expect, it } from 'vitest';
import {
	DEFAULT_HOUR,
	dayKey,
	hourLabel,
	ignoredStreak,
	pausedText,
	planDecision,
	reminderDecision,
	reminderSub,
	reminderText,
	restText,
	usualHour,
	type ReminderInput
} from '../../../src/lib/notify/policy';
import { NOTIFY_STR, LEXICON_RULES } from '../../../src/lib/ui/strings.fr';
import type { ReminderPlan } from '../../../src/lib/domain/ext-l8';

const at = (h: number, m = 0, day = 15) => new Date(2026, 11, day, h, m).getTime();

const base = (over: Partial<ReminderInput> = {}): ReminderInput => ({
	now: at(18, 30),
	typicalHour: 18.5,
	plannedToday: true,
	sessionToday: false,
	lastShownDay: null,
	ignoredStreak: 0,
	paused: false,
	daysSinceLastSession: 2,
	...over
});

describe('reminderDecision', () => {
	it('shows inside the window', () => {
		expect(reminderDecision(base()).show).toBe(true);
		expect(reminderDecision(base({ now: at(18, 0) })).show).toBe(true);
		expect(reminderDecision(base({ now: at(20, 30) })).show).toBe(true);
	});
	it('stays silent outside the window [usual - 30 min, usual + 2 h]', () => {
		expect(reminderDecision(base({ now: at(17, 59) }))).toEqual({
			show: false,
			reason: 'too_early'
		});
		expect(reminderDecision(base({ now: at(20, 31) }))).toEqual({
			show: false,
			reason: 'too_late'
		});
	});
	it('uses 18 h 30 without a learned hour', () => {
		expect(DEFAULT_HOUR).toBe(18.5);
		expect(reminderDecision(base({ typicalHour: null, now: at(18, 40) })).show).toBe(true);
		expect(reminderDecision(base({ typicalHour: null, now: at(12, 0) })).show).toBe(false);
	});
	it('never between 22:00 and 07:00', () => {
		const late = base({ typicalHour: 21.5 });
		expect(reminderDecision({ ...late, now: at(21, 59) }).show).toBe(true);
		expect(reminderDecision({ ...late, now: at(22, 0) })).toEqual({ show: false, reason: 'night' });
		expect(reminderDecision({ ...late, now: at(23, 30) }).reason).toBe('night');
		const early = base({ typicalHour: 7 });
		expect(reminderDecision({ ...early, now: at(6, 59) }).reason).toBe('night');
		expect(reminderDecision({ ...early, now: at(7, 0) }).show).toBe(true);
		expect(reminderDecision({ ...early, now: at(3, 0) }).reason).toBe('night');
	});
	it('at most one per day', () => {
		expect(reminderDecision(base({ lastShownDay: '2026-12-15' }))).toEqual({
			show: false,
			reason: 'already_shown'
		});
		expect(reminderDecision(base({ lastShownDay: '2026-12-14' })).show).toBe(true);
	});
	it('not on an unplanned day nor after a session today', () => {
		expect(reminderDecision(base({ plannedToday: false })).reason).toBe('not_planned');
		expect(reminderDecision(base({ sessionToday: true })).reason).toBe('session_today');
	});
	it('pauses after 3 ignored in a row', () => {
		expect(reminderDecision(base({ ignoredStreak: 2 })).show).toBe(true);
		expect(reminderDecision(base({ ignoredStreak: 3 })).reason).toBe('streak');
	});
	it('nothing beyond 10 days without a session, nor during a declared pause', () => {
		expect(reminderDecision(base({ daysSinceLastSession: 10 })).show).toBe(true);
		expect(reminderDecision(base({ daysSinceLastSession: 11 })).reason).toBe('absence');
		expect(reminderDecision(base({ paused: true })).reason).toBe('paused');
	});
});

describe('ignoredStreak', () => {
	const shown = (...days: string[]) => days.map((day) => ({ day, at: 0 }));
	it('counts the trailing reminders without a session that day', () => {
		expect(ignoredStreak(shown('2026-12-10', '2026-12-12', '2026-12-14'), [])).toBe(3);
		expect(ignoredStreak(shown('2026-12-10', '2026-12-12', '2026-12-14'), ['2026-12-12'])).toBe(1);
		expect(ignoredStreak(shown('2026-12-10', '2026-12-12'), ['2026-12-12'])).toBe(0);
	});
	it('a session after the last reminder resets the streak', () => {
		expect(ignoredStreak(shown('2026-12-10', '2026-12-12', '2026-12-14'), ['2026-12-15'])).toBe(0);
	});
	it('is 0 without reminders', () => {
		expect(ignoredStreak([], ['2026-12-15'])).toBe(0);
	});
});

describe('texts', () => {
	it('formats hours as « 18 h 30 »', () => {
		expect(hourLabel(18.5)).toBe('18 h 30');
		expect(hourLabel(7)).toBe('7 h');
		expect(hourLabel(18.4999)).toBe('18 h 30');
	});
	it('N3a: change of the day', () => {
		const t = reminderText({
			name: 'Corps entier A',
			durationMin: 44,
			change: 'Plus lourd : Squat gobelet, +2 kg',
			deload: false
		});
		expect(t.title).toBe('Corps entier A · 44 min');
		expect(t.body).toBe('Plus lourd : Squat gobelet, +2 kg.');
	});
	it('N3b: no change', () => {
		const t = reminderText({ name: 'Haut A', durationMin: 30, change: null, deload: false });
		expect(t.body).toBe('La séance est prête quand tu veux.');
	});
	it('N3c: deload proposed', () => {
		const t = reminderText({ name: 'Haut A', durationMin: 30, change: 'x', deload: true });
		expect(t.body).toBe('Semaine plus légère proposée : moins de séries.');
	});
	it('keeps titles within 40 and bodies within 80 characters', () => {
		const long = 'Séance extraordinairement longue et bavarde du jeudi soir';
		const t = reminderText({
			name: long,
			durationMin: 120,
			change: 'Plus lourd : ' + long + ', +2 kg',
			deload: false
		});
		expect(t.title.length).toBeLessThanOrEqual(40);
		expect(t.title.endsWith('120 min')).toBe(true);
		expect(t.body.length).toBeLessThanOrEqual(80);
		const r = restText({ set: 2, total: 3, exercise: long, value: '2 × 12,5 kg × 10' });
		expect(r.title).toBe('Repos terminé');
		expect(r.body.length).toBeLessThanOrEqual(80);
		expect(r.body.endsWith('2 × 12,5 kg × 10')).toBe(true);
		const p = pausedText(long + long);
		expect(p.body.length).toBeLessThanOrEqual(80);
		expect(p.body.endsWith('tout est gardé, reprends quand tu veux.')).toBe(true);
	});
	it('N1 and N2 wording', () => {
		expect(
			restText({ set: 2, total: 3, exercise: 'Développé couché', value: '16 kg × 10' })
		).toEqual({
			title: 'Repos terminé',
			body: 'Série 2 sur 3 · Développé couché · 16 kg × 10'
		});
		expect(pausedText('Corps entier A')).toEqual({
			title: 'Séance en pause',
			body: 'Corps entier A · tout est gardé, reprends quand tu veux.'
		});
	});
	it('uses typographic apostrophes, no exclamation mark and no forbidden word', () => {
		const all = JSON.stringify(NOTIFY_STR);
		expect(all.includes("'")).toBe(false);
		for (const w of LEXICON_RULES.forbidden)
			expect(all.toLowerCase().includes(w.toLowerCase())).toBe(false);
	});
	it('settings sub-lines', () => {
		const h = '18 h 30';
		expect(reminderSub({ hour: 18.5, learned: true, paused: false, supported: true })).toBe(
			`Vers ${h} les jours prévus · au plus 1 par jour`
		);
		expect(reminderSub({ hour: 18.5, learned: false, paused: false, supported: true })).toBe(
			`Vers ${h} (ajusté après quelques séances) · au plus 1 par jour`
		);
		expect(reminderSub({ hour: 18.5, learned: true, paused: true, supported: true })).toBe(
			'En pause jusqu’à ta prochaine séance.'
		);
		expect(reminderSub({ hour: 18.5, learned: true, paused: false, supported: false })).toBe(
			'Les rappels demandent Helio installé sur l’écran d’accueil.'
		);
	});
});

describe('usualHour', () => {
	it('is the local median of the start times, null without session', () => {
		expect(usualHour([])).toBeNull();
		expect(usualHour([at(18, 0), at(19, 0, 16)])).toBeNull();
		expect(usualHour([at(18, 0), at(19, 0, 16), at(18, 30, 17)])).toBe(18.5);
	});
});

describe('planDecision (service worker side)', () => {
	const plan = (over: Partial<ReminderPlan> = {}): ReminderPlan => ({
		writtenAt: at(10, 0),
		enabled: true,
		paused: false,
		lastSessionDay: '2026-12-13',
		ignoredStreak: 0,
		days: [{ day: '2026-12-15', minutes: 18 * 60 + 30, title: 'T', body: 'B' }],
		...over
	});
	const now = at(18, 40);
	it('returns the entry of today inside the window', () => {
		expect(planDecision(plan(), [], now)).toEqual({ show: true, title: 'T', body: 'B' });
	});
	it('is silent when disabled, unplanned, or already shown today', () => {
		expect(planDecision(plan({ enabled: false }), [], now).show).toBe(false);
		expect(planDecision(plan({ days: [] }), [], now).show).toBe(false);
		expect(planDecision(plan(), [{ day: '2026-12-15', at: at(18, 35) }], now).show).toBe(false);
	});
	it('counts reminders shown since the plan was written towards the pause', () => {
		const shown = [
			{ day: '2026-12-12', at: at(18, 30, 12) },
			{ day: '2026-12-13', at: at(18, 30, 13) }
		];
		expect(planDecision(plan({ ignoredStreak: 1 }), shown, now).show).toBe(true);
		const more = [
			...shown.map((s) => ({ ...s, at: at(11, 0) })),
			{ day: '2026-12-14', at: at(12) }
		];
		expect(planDecision(plan({ ignoredStreak: 1 }), more, now).show).toBe(false);
	});
	it('stays silent after a session today or beyond 10 days', () => {
		expect(planDecision(plan({ lastSessionDay: '2026-12-15' }), [], now).show).toBe(false);
		expect(planDecision(plan({ lastSessionDay: '2026-12-01' }), [], now).show).toBe(false);
	});
});

describe('dayKey', () => {
	it('is the local day', () => {
		expect(dayKey(at(23, 59))).toBe('2026-12-15');
	});
});
