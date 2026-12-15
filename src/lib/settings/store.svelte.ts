import { liveEvents, currentSettings, currentProfile, currentEquipment } from '$lib/db';
import type { Equipment, HelioEvent, Profile, Settings } from '$lib/domain';

/** Reactive view of the journal for the L11 screens. Call `attach()` on mount; it returns the cleanup. */
export class EventsStore {
	events = $state.raw<HelioEvent[]>([]);
	ready = $state(false);
	settings = $derived<Settings>(currentSettings(this.events));
	profile = $derived<Profile | null>(currentProfile(this.events));
	equipment = $derived<Equipment | null>(currentEquipment(this.events));

	attach(): () => void {
		const sub = liveEvents().subscribe({
			next: (events) => {
				this.events = events;
				this.ready = true;
			},
			error: () => (this.ready = true)
		});
		return () => sub.unsubscribe();
	}
}

export function createEventsStore(): EventsStore {
	return new EventsStore();
}
