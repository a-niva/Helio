import { describe, expect, it } from 'vitest';
import { routePath } from './route-path';

describe('routePath', () => {
	it('strips the base', () => {
		expect(routePath('/helio/seance', '/helio')).toBe('/seance');
		expect(routePath('/helio/progres/detail', '/helio')).toBe('/progres/detail');
	});
	it('maps the bare base to the root', () => {
		expect(routePath('/helio', '/helio')).toBe('/');
		expect(routePath('/helio/', '/helio')).toBe('/');
	});
	it('leaves paths alone without a base', () => {
		expect(routePath('/seance', '')).toBe('/seance');
	});
});
