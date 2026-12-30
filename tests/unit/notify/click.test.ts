import { describe, expect, it } from 'vitest';
import { clickTarget, pickClient, SHORT_ACTION } from '../../../src/lib/notify/click';

const c = (url: string) => ({ url: `https://h.test${url}` });

describe('pickClient', () => {
	it('only focuses a client already on the target page', () => {
		const client = c('/helio/seance');
		expect(pickClient([client], '/helio/seance')).toEqual({ client, navigate: false });
	});
	it('ignores trailing slashes, hashes and the client query', () => {
		const client = c('/seance/?libre#x');
		expect(pickClient([client], '/seance')?.navigate).toBe(false);
	});
	it('keeps a sub-screen of the target as it is', () => {
		expect(pickClient([c('/helio/seance/bilan')], '/helio/seance')?.navigate).toBe(false);
		expect(pickClient([c('/helio/seances')], '/helio/seance')?.navigate).toBe(true);
	});
	it('prefers the client already on the target among several', () => {
		const onIt = c('/aujourdhui');
		expect(pickClient([c('/reglages'), onIt], '/aujourdhui')).toEqual({
			client: onIt,
			navigate: false
		});
	});
	it('navigates the first client when none is on the target', () => {
		const first = c('/reglages');
		expect(pickClient([first, c('/plan')], '/aujourdhui')).toEqual({
			client: first,
			navigate: true
		});
	});
	it('navigates when the target asks for a query the client does not have', () => {
		expect(pickClient([c('/aujourdhui')], '/aujourdhui?court=1')?.navigate).toBe(true);
		expect(pickClient([c('/aujourdhui?court=1')], '/aujourdhui?court=1')?.navigate).toBe(false);
	});
	it('returns null without client', () => {
		expect(pickClient([], '/seance')).toBeNull();
	});
});

describe('clickTarget', () => {
	it('opens the short version from its action', () => {
		expect(clickTarget(SHORT_ACTION, '/helio/aujourdhui', '/helio/')).toBe(
			'/helio/aujourdhui?court=1'
		);
	});
	it('follows the notification url, else Aujourd’hui', () => {
		expect(clickTarget('', '/seance', '/')).toBe('/seance');
		expect(clickTarget(undefined, undefined, '/helio/')).toBe('/helio/aujourdhui');
	});
});
