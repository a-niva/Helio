import { describe, expect, it } from 'vitest';
import { familyPrefs } from '$lib/catalog';
import { FAMILY_PREFS_KEY } from '$lib/domain/ext-prefs';
import { currentSettings } from '$lib/db';
import type { HelioEvent } from '$lib/domain';
import {
	defaultAnswers,
	draftToEquipment,
	nextStep,
	cycleLike,
	onboardingEvents,
	preferredDays,
	toProfile,
	toggleDay
} from '$lib/settings';

const full = (events: ReturnType<typeof onboardingEvents>): HelioEvent[] =>
	events.map((e, i) => ({ ...e, id: String(i), at: i, v: 1 }) as HelioEvent);

describe('onboarding', () => {
	it('has five steps', () => {
		expect(nextStep(1)).toBe(2);
		expect(nextStep(4)).toBe(5);
		expect(nextStep(5)).toBeNull();
	});

	it('stores liked and avoided families, nothing when all neutral', () => {
		const a = defaultAnswers();
		expect(familyPrefs(full(onboardingEvents(a)))).toEqual({});
		expect(
			onboardingEvents(a).some(
				(e) => e.type === 'SettingChanged' && e.payload.key === FAMILY_PREFS_KEY
			)
		).toBe(false);
		a.likes = cycleLike(cycleLike(a.likes, 'squat'), 'squat');
		a.likes = cycleLike(a.likes, 'pullup');
		expect(a.likes).toEqual({ squat: -1, pullup: 1 });
		expect(familyPrefs(full(onboardingEvents(a)))).toEqual({ squat: -1, pullup: 1 });
		expect(cycleLike({ squat: -1 }, 'squat')).toEqual({});
	});

	it('everything skipped gives a bodyweight full body, 3 days a week', () => {
		const a = defaultAnswers();
		expect(draftToEquipment(a.equipment).items).toEqual([]);
		expect(toProfile(a)).toMatchObject({ sessionsPerWeek: 3, sessionMinutes: 45 });
		const evs = full(onboardingEvents(a));
		expect(preferredDays(evs)).toEqual([0, 2, 4]);
		expect(currentSettings(evs).engagement.weeklyGoal).toBe(3);
	});

	it('days drive sessions per week and the weekly goal', () => {
		const a = defaultAnswers();
		a.days = toggleDay(toggleDay(a.days, 5), 1);
		expect(a.days).toEqual([0, 1, 2, 4, 5]);
		const evs = full(onboardingEvents(a));
		expect(toProfile(a).sessionsPerWeek).toBe(5);
		expect(currentSettings(evs).engagement.weeklyGoal).toBe(5);
	});

	it('writes profile and equipment events', () => {
		const types = onboardingEvents(defaultAnswers()).map((e) => e.type);
		expect(types.slice(0, 2)).toEqual(['ProfileSet', 'EquipmentChanged']);
	});
});
