/**
 * Builds an app-wide object outside the component that first asks for it: its `$derived` fields
 * would otherwise go inert with that component and keep their last value forever.
 */
export function detached<T>(create: () => T): T {
	let made: T | undefined;
	$effect.root(() => {
		made = create();
	});
	return made as T;
}
