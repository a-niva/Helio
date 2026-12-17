import { describe, expect, it } from 'vitest';
import { classifyNav, routeTransitionAllowed } from '$lib/ui/nav-transition';

const c = (from: string | null, to: string, type = 'link', replace = false) =>
	classifyNav({ from, to, type, replace });

describe('classifyNav', () => {
	it('tab to tab cross-fades', () => {
		expect(c('/aujourdhui', '/progres')).toBe('tab');
		expect(c('/plan', '/aujourdhui', 'popstate')).toBe('tab');
	});
	it('push into a detail page, back on popstate', () => {
		expect(c('/progres', '/progres/exercice/x')).toBe('push');
		expect(c('/plan', '/reglages', 'goto')).toBe('push');
		expect(c('/progres/exercice/x', '/progres', 'popstate')).toBe('back');
	});
	it('entering the session and its summary', () => {
		expect(c('/aujourdhui', '/seance', 'goto')).toBe('enter');
		expect(c('/seance', '/seance/bilan', 'goto')).toBe('enter');
	});
	it('no animation for same path, replace, first load, session internals', () => {
		expect(c('/plan', '/plan')).toBeNull();
		expect(c('/plan/', '/plan')).toBeNull();
		expect(c('/aujourdhui', '/progres', 'goto', true)).toBeNull();
		expect(c(null, '/plan')).toBeNull();
		expect(c('/plan', '/plan', 'enter')).toBeNull();
		expect(c('/seance', '/seance/posee', 'goto')).toBeNull();
	});
});

describe('routeTransitionAllowed', () => {
	it('skips under automation unless forced', () => {
		expect(routeTransitionAllowed({ webdriver: false, forced: false })).toBe(true);
		expect(routeTransitionAllowed({ webdriver: true, forced: false })).toBe(false);
		expect(routeTransitionAllowed({ webdriver: true, forced: true })).toBe(true);
	});
});
