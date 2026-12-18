import type { PersonalMapping, VoiceIntent, VoicePhase } from '$lib/domain/voice';
import { createVoiceSession } from '$lib/voice';

export interface FixtureEvent {
	text: string;
	final: boolean;
	t: number;
}

export interface Fixture {
	name: string;
	phase: VoicePhase;
	personal?: PersonalMapping[];
	events: FixtureEvent[];
	intents: VoiceIntent[];
	count: number;
	phaseEnd?: VoicePhase;
	/** Rest only: the « un » start window is open. */
	restStart?: boolean;
}

/** `repeatPartials`: feed every provisional result twice (idempotence check). */
export function runFixture(f: Fixture, repeatPartials = false) {
	const session = createVoiceSession({ personal: f.personal });
	session.setPhase(f.phase, 0);
	session.setRestStart(!!f.restStart);
	const intents: VoiceIntent[] = [];
	for (const e of f.events) {
		intents.push(...session.feed(e.text, e.final, e.t).intents);
		if (repeatPartials && !e.final) intents.push(...session.feed(e.text, e.final, e.t).intents);
	}
	return { intents, count: session.getCount(), phase: session.getPhase() };
}
