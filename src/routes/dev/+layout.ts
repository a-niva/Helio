import { dev } from '$app/environment';
import { error } from '@sveltejs/kit';

/** Developer-only routes: hidden from users unless `localStorage['helio.dev'] === '1'`. */
export const load = () => {
	let allowed = dev;
	if (!allowed) {
		try {
			allowed = localStorage.getItem('helio.dev') === '1';
		} catch {
			allowed = false;
		}
	}
	if (!allowed) error(404, 'Not found');
};
