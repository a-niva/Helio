// Generates the 16 kHz mono WAV fixtures with the Windows speech synthesizer (System.Speech).
// Usage: node tests/fixtures/audio/generate.mjs
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const WORDS = [
	'un',
	'deux',
	'trois',
	'quatre',
	'cinq',
	'six',
	'sept',
	'huit',
	'neuf',
	'dix',
	'stop'
];
const RATE = 16000;

function synth(dir, items, rate) {
	const script = join(dir, 'synth.ps1');
	const lines = [
		'Add-Type -AssemblyName System.Speech',
		'$s = New-Object System.Speech.Synthesis.SpeechSynthesizer',
		'$f = New-Object System.Speech.AudioFormat.SpeechAudioFormatInfo(16000, [System.Speech.AudioFormat.AudioBitsPerSample]::Sixteen, [System.Speech.AudioFormat.AudioChannel]::Mono)',
		`$s.Rate = ${rate}`
	];
	for (const { file, text, voice } of items) {
		lines.push(
			`$s.SelectVoice('${voice}')`,
			`$s.SetOutputToWaveFile('${join(dir, file).replace(/\\/g, '\\\\')}', $f)`,
			`$s.Speak('${text}')`,
			'$s.SetOutputToNull()'
		);
	}
	writeFileSync(script, lines.join('\n'));
	const r = spawnSync('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', script], {
		stdio: 'inherit'
	});
	if (r.status !== 0) throw new Error('synthesis failed');
}

function pcm(path) {
	const b = readFileSync(path);
	let p = 12;
	while (p < b.length) {
		const id = b.toString('ascii', p, p + 4);
		const size = b.readUInt32LE(p + 4);
		if (id === 'data') return b.subarray(p + 8, p + 8 + size);
		p += 8 + size;
	}
	throw new Error('no data chunk');
}

/** Drops the synthesizer's leading/trailing silence, keeping a 40 ms margin. */
function trim(buf) {
	const n = buf.length >> 1;
	let a = 0;
	let b = n - 1;
	while (a < n && Math.abs(buf.readInt16LE(a * 2)) < 400) a++;
	while (b > a && Math.abs(buf.readInt16LE(b * 2)) < 400) b--;
	const m = Math.round(RATE * 0.04);
	return buf.subarray(Math.max(0, a - m) * 2, Math.min(n, b + m) * 2);
}

function silence(ms) {
	return Buffer.alloc(Math.round((RATE * ms) / 1000) * 2);
}

function wav(data) {
	const h = Buffer.alloc(44);
	h.write('RIFF', 0);
	h.writeUInt32LE(36 + data.length, 4);
	h.write('WAVEfmt ', 8);
	h.writeUInt32LE(16, 16);
	h.writeUInt16LE(1, 20);
	h.writeUInt16LE(1, 22);
	h.writeUInt32LE(RATE, 24);
	h.writeUInt32LE(RATE * 2, 28);
	h.writeUInt16LE(2, 32);
	h.writeUInt16LE(16, 34);
	h.write('data', 36);
	h.writeUInt32LE(data.length, 40);
	return Buffer.concat([h, data]);
}

const dir = mkdtempSync(join(tmpdir(), 'helio-tts-'));
try {
	const fr = 'Microsoft Hortense Desktop';
	const build = (name, gapMs, rate) => {
		synth(
			dir,
			WORDS.map((w) => ({ file: `${name}-${w}.wav`, text: w, voice: fr })),
			rate
		);
		const parts = [silence(1500)];
		const times = [];
		let t = 1.5;
		WORDS.forEach((w, i) => {
			const d = trim(pcm(join(dir, `${name}-${w}.wav`)));
			times.push({ word: w, startS: +t.toFixed(3) });
			parts.push(d);
			t += d.length / 2 / RATE;
			if (i < WORDS.length - 1) {
				parts.push(silence(gapMs));
				t += gapMs / 1000;
			}
		});
		parts.push(silence(2500));
		writeFileSync(join(here, `${name}.wav`), wav(Buffer.concat(parts)));
		writeFileSync(join(here, `${name}.txt`), times.map((t) => `${t.word} ${t.startS}`).join('\n'));
	};
	build('count-slow', 700, 0);
	build('count-fast', 330, 2);
	// Out-of-grammar speech (English voice) to look for false positives.
	synth(
		dir,
		[
			{
				file: 'noise.wav',
				text: 'The weather is nice today and I would like another coffee please. Come by later, we can walk to the market with two friends and bring some fresh bread.',
				voice: 'Microsoft Zira Desktop'
			}
		],
		0
	);
	writeFileSync(
		join(here, 'noise-en.wav'),
		wav(Buffer.concat([silence(1500), trim(pcm(join(dir, 'noise.wav'))), silence(2500)]))
	);
} finally {
	rmSync(dir, { recursive: true, force: true });
}
