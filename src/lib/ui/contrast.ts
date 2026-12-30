/** WCAG contrast helpers and the token pairs that must stay readable (AUDIT-UX.md 1.4). Pure TS. */

export interface ContrastPair {
	fg: string;
	bg: string;
	min: number;
	role: string;
}

export const CONTRAST_PAIRS: ContrastPair[] = [
	{ fg: 'bone', bg: 'floor', min: 7, role: 'primary text' },
	{ fg: 'bone', bg: 'posed', min: 7, role: 'numbers in posed posture' },
	{ fg: 'bone', bg: 'slab', min: 7, role: 'primary text on sheet' },
	{ fg: 'bone', bg: 'slab-2', min: 7, role: 'text on rails, tonal buttons, undo band' },
	{ fg: 'dust', bg: 'floor', min: 4.5, role: 'secondary text (v4 §3)' },
	{ fg: 'dust', bg: 'slab-2', min: 4.5, role: 'secondary text on the hourglass fill' },
	{ fg: 'dust-on-slab', bg: 'slab', min: 7, role: 'secondary text on sheet' },
	{ fg: 'coach', bg: 'floor', min: 4.5, role: 'coach values' },
	{ fg: 'floor', bg: 'coach', min: 4.5, role: 'coach pill label, 12 px (CoachBadge)' },
	{ fg: 'coach', bg: 'slab', min: 4.5, role: 'coach values on sheet (>= 24 px)' },
	{ fg: 'caution', bg: 'floor', min: 7, role: 'warning' },
	{ fg: 'pr-text', bg: 'floor', min: 7, role: 'red text < 24 px' },
	{ fg: 'pr', bg: 'floor', min: 3, role: 'record, elements >= 24 px' },
	{ fg: 'ok', bg: 'floor', min: 3, role: 'goal reached (marks, big numbers)' },
	{ fg: 'on-action', bg: 'action', min: 7, role: 'CTA label' },
	{ fg: 'on-current', bg: 'current', min: 7, role: 'current element' },
	{ fg: 'mute', bg: 'floor', min: 1.5, role: 'rules and inactive icons (no text)' },
	{ fg: 'outline', bg: 'floor', min: 3, role: 'edge of buttons, chips, fields' },
	{ fg: 'outline', bg: 'slab', min: 3, role: 'same, inside a card or a sheet' },
	{ fg: 'ghost', bg: 'floor', min: 1.08, role: 'unlit segments: visible, never legible' }
];

export type TokenMap = Record<string, string>;

/** Reads the custom properties of the first `selector { ... }` block of a stylesheet. */
export function parseBlock(css: string, selector: string): TokenMap {
	const re = new RegExp(`(^|\\n)${selector.replace(/[[\]]/g, '\\$&')}\\s*\\{`);
	const m = re.exec(css);
	if (!m) return {};
	const start = m.index + m[0].length;
	const end = css.indexOf('\n}', start);
	const vars: TokenMap = {};
	for (const d of css.slice(start, end).matchAll(/--([\w-]+):\s*([^;]+);/g))
		vars[d[1]] = d[2].trim();
	return vars;
}

export function themesFromCss(css: string): { dark: TokenMap; light: TokenMap } {
	const dark = parseBlock(css, ':root');
	const light = {
		...dark,
		...parseBlock(css, "[data-theme='light']"),
		...parseBlock(css, '[data-theme="light"]')
	};
	return { dark, light };
}

export function resolveToken(vars: TokenMap, value: string, depth = 0): string {
	const m = /^var\(--([\w-]+)\)$/.exec(value);
	return m && depth < 5 ? resolveToken(vars, vars[m[1]], depth + 1) : value;
}

function luminance(color: string): number {
	let hex = color.trim().replace('#', '');
	if (hex.length === 3) hex = [...hex].map((c) => c + c).join('');
	return [0, 2, 4]
		.map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
		.map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
		.reduce((s, c, i) => s + c * [0.2126, 0.7152, 0.0722][i], 0);
}

/** Accepts #rgb, #rrggbb and rgb(r, g, b) / rgb(r g b). */
export function toHex(color: string): string {
	const c = color.trim();
	if (c.startsWith('#')) return c;
	const m = /rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)/.exec(c);
	if (!m) throw new Error(`Unsupported color: ${color}`);
	return '#' + [m[1], m[2], m[3]].map((n) => Number(n).toString(16).padStart(2, '0')).join('');
}

export function contrastRatio(a: string, b: string): number {
	const [x, y] = [luminance(toHex(a)), luminance(toHex(b))].sort((p, q) => q - p);
	return (x + 0.05) / (y + 0.05);
}
