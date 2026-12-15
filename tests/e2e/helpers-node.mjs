/* eslint-disable @typescript-eslint/ban-ts-comment */
// @ts-nocheck
import { readFileSync } from 'node:fs';

export const fileOf = (name, text) => ({
	name,
	mimeType: 'application/json',
	buffer: Buffer.from(text)
});

export async function readDownload(download) {
	return readFileSync(await download.path(), 'utf8');
}
