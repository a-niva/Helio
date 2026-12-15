import { db, replaceAll, type HelioDB } from '$lib/db';
import type { HelioEvent } from '$lib/domain';

/** Replace the whole journal, atomically: on failure nothing changes. */
export async function importBackup(
	events: readonly HelioEvent[],
	database: HelioDB = db
): Promise<void> {
	await replaceAll(events, database);
}
