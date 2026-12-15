// Generates the PWA icons (static/icons/*.png): an "H" in --action yellow on --floor. No dependency.
import { mkdirSync, writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const FLOOR = [0x11, 0x11, 0x0f];
const ACTION = [0xff, 0xc2, 0x1a];
const out = join(resolve(fileURLToPath(import.meta.url), '..', '..'), 'static', 'icons');
mkdirSync(out, { recursive: true });

function crc32(buf) {
	let c;
	let crc = ~0;
	for (const b of buf) {
		c = (crc ^ b) & 0xff;
		for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
		crc = (crc >>> 8) ^ c;
	}
	return ~crc >>> 0;
}
function chunk(type, data) {
	const len = Buffer.alloc(4);
	len.writeUInt32BE(data.length);
	const body = Buffer.concat([Buffer.from(type), data]);
	const crc = Buffer.alloc(4);
	crc.writeUInt32BE(crc32(body));
	return Buffer.concat([len, body, crc]);
}

/** `scale` is the glyph height as a fraction of the canvas (maskable icons need the glyph inside the central 80 %). */
function png(size, scale) {
	const h = Math.round(size * scale);
	const w = Math.round(h * 0.82);
	const x0 = Math.round((size - w) / 2);
	const y0 = Math.round((size - h) / 2);
	const bar = Math.round(w * 0.28);
	const cross = Math.round(h * 0.2);
	const raw = Buffer.alloc(size * (size * 3 + 1));
	for (let y = 0; y < size; y++) {
		raw[y * (size * 3 + 1)] = 0;
		for (let x = 0; x < size; x++) {
			const inBox = x >= x0 && x < x0 + w && y >= y0 && y < y0 + h;
			const on =
				inBox &&
				(x < x0 + bar ||
					x >= x0 + w - bar ||
					(y >= y0 + (h - cross) / 2 && y < y0 + (h + cross) / 2));
			const c = on ? ACTION : FLOOR;
			raw.set(c, y * (size * 3 + 1) + 1 + x * 3);
		}
	}
	const ihdr = Buffer.alloc(13);
	ihdr.writeUInt32BE(size, 0);
	ihdr.writeUInt32BE(size, 4);
	ihdr[8] = 8;
	ihdr[9] = 2;
	return Buffer.concat([
		Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
		chunk('IHDR', ihdr),
		chunk('IDAT', deflateSync(raw, { level: 9 })),
		chunk('IEND', Buffer.alloc(0))
	]);
}

writeFileSync(join(out, 'icon-192.png'), png(192, 0.56));
writeFileSync(join(out, 'icon-512.png'), png(512, 0.56));
writeFileSync(join(out, 'icon-maskable-512.png'), png(512, 0.42));
writeFileSync(join(out, 'apple-touch-icon.png'), png(180, 0.5));
