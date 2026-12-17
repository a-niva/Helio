/* Keeps the reminder plan (read by the service worker) and the Periodic Background Sync
   registration aligned with the journal. Loaded lazily, outside the initial bundle. */
import { currentProfile, currentEquipment, currentSettings, liveEvents } from '$lib/db';
import type { HelioEvent } from '$lib/domain';
import { preferredDays } from '$lib/settings/change';
import { buildToday } from '$lib/today/today';
import { buildReminderPlan } from './plan';
import { permission, periodicSyncSupported, setPeriodicSync } from './show';
import { readPlan, readShown, writePlan } from './store';

const DEBOUNCE_MS = 1500;

export async function syncReminderPlan(events: readonly HelioEvent[], now = Date.now()) {
	const settings = currentSettings(events);
	const enabled =
		settings.engagement.reminders && permission() === 'granted' && periodicSyncSupported();
	const previous = await readPlan().catch(() => null);
	if (!enabled && !previous?.enabled) return;
	const profile = currentProfile(events);
	const equipment = currentEquipment(events);
	let view = null;
	if (enabled && profile && equipment) {
		const today = buildToday({ now, events, equipment, settings, profile, readiness: null });
		view = {
			name: today.plan.name,
			durationMin: today.plan.estimatedMin,
			change: today.change?.text ?? null,
			deload: today.deloadProposal !== null
		};
	}
	await writePlan(
		buildReminderPlan({
			now,
			events,
			enabled,
			days: preferredDays(events),
			shown: await readShown(),
			view
		})
	);
	await setPeriodicSync(enabled);
}

/** Subscribes to the journal; returns the cleanup. */
export function startReminderSync(): () => void {
	let timer: ReturnType<typeof setTimeout> | undefined;
	const sub = liveEvents().subscribe({
		next: (events) => {
			clearTimeout(timer);
			timer = setTimeout(() => void syncReminderPlan(events).catch(() => {}), DEBOUNCE_MS);
		},
		error: () => {}
	});
	return () => {
		clearTimeout(timer);
		sub.unsubscribe();
	};
}
