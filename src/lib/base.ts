/** Deployment base ("" at the root, "/helio" on gonzokraft.com), injected by Vite from BASE_PATH.
 * Same source as `paths.base` in svelte.config.js; usable in pure modules and tests, unlike `$app/paths`. */
export const BASE_PATH: string = __BASE_PATH__;
