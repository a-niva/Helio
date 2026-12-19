// See https://svelte.dev/docs/kit/types#app.d.ts
declare global {
	/** Deployment base path, injected by Vite (see src/lib/base.ts). */
	const __BASE_PATH__: string;
	namespace App {
		// interface Error {}
		// interface Locals {}
		// interface PageData {}
		// interface PageState {}
		// interface Platform {}
	}
}

export {};
