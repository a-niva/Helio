/** Theme application (DS-00): Dark (default), Light, System. Persisted locally, applied via data-theme. */

export type ThemeMode = 'dark' | 'light' | 'system';
export type ResolvedTheme = 'dark' | 'light';

export const THEME_STORAGE_KEY = 'helio.theme';
/** Browser chrome color per theme; keep in sync with --floor in tokens.css. */
export const THEME_COLOR: Record<ResolvedTheme, string> = { dark: '#11110F', light: '#F4F1EA' };

type Listener = (mode: ThemeMode, resolved: ResolvedTheme) => void;

let mode: ThemeMode = 'dark';
let media: MediaQueryList | undefined;
const listeners = new Set<Listener>();

export function isThemeMode(v: unknown): v is ThemeMode {
	return v === 'dark' || v === 'light' || v === 'system';
}

export function resolveTheme(m: ThemeMode, prefersLight: boolean): ResolvedTheme {
	return m === 'system' ? (prefersLight ? 'light' : 'dark') : m;
}

function prefersLight(): boolean {
	return typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: light)').matches;
}

function apply(): ResolvedTheme {
	const resolved = resolveTheme(mode, prefersLight());
	if (typeof document !== 'undefined') {
		const root = document.documentElement;
		root.dataset.theme = resolved;
		root.dataset.themeMode = mode;
		const meta = document.querySelector('meta[name="theme-color"]');
		meta?.setAttribute('content', THEME_COLOR[resolved]);
	}
	for (const l of listeners) l(mode, resolved);
	return resolved;
}

function onSystemChange() {
	if (mode === 'system') apply();
}

function listenSystem() {
	if (media || typeof matchMedia !== 'function') return;
	media = matchMedia('(prefers-color-scheme: light)');
	media.addEventListener('change', onSystemChange);
}

export function getTheme(): ThemeMode {
	return mode;
}

export function getResolvedTheme(): ResolvedTheme {
	return resolveTheme(mode, prefersLight());
}

/** Applies and persists the choice. Immediate, no reload. */
export function setTheme(next: ThemeMode): void {
	mode = next;
	try {
		localStorage.setItem(THEME_STORAGE_KEY, next);
	} catch {
		/* storage unavailable: the choice lasts for this session only */
	}
	listenSystem();
	apply();
}

/** Reads the stored choice and starts following the system setting. Call once at startup. */
export function initTheme(): void {
	let stored: string | null = null;
	try {
		stored = localStorage.getItem(THEME_STORAGE_KEY);
	} catch {
		/* ignore */
	}
	mode = isThemeMode(stored) ? stored : 'dark';
	listenSystem();
	apply();
}

export function subscribeTheme(l: Listener): () => void {
	listeners.add(l);
	return () => listeners.delete(l);
}
