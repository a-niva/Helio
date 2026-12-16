import { createBuilder, baseEvents } from './common.mjs';

/** J1: profile and equipment only, no session. */
export function j1(now = Date.now()) {
	return baseEvents(createBuilder('j1'), now, 0);
}
