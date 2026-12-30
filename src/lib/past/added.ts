/* Hand-off to the history screen, which offers to undo the session just added. */
let added: string | null = null;

export function markAdded(sessionId: string): void {
	added = sessionId;
}

export function takeAdded(): string | null {
	const id = added;
	added = null;
	return id;
}
