import { BASE_PATH } from '$lib/base';

/** Pathname without the deployment base ("/helio/seance" -> "/seance"), for route logic written against route ids. */
export function routePath(pathname: string, prefix: string = BASE_PATH): string {
	if (!prefix || !pathname.startsWith(prefix)) return pathname;
	return pathname.slice(prefix.length) || '/';
}
