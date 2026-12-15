/** Routes of other lots are unknown to the generated route types: cast them for `resolve()`. */
export const asRoute = (path: string): '/' => path as '/';
