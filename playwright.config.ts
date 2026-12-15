import { defineConfig } from '@playwright/test';

export default defineConfig({
	testDir: 'tests/e2e',
	webServer: {
		command: 'npm run build && npm run preview -- --port 4173',
		port: 4173,
		// Never reuse: a stale preview from another worktree would serve an old build.
		reuseExistingServer: false,
		timeout: 180_000
	},
	use: {
		channel: 'msedge',
		baseURL: 'http://localhost:4173',
		viewport: { width: 390, height: 844 }
	}
});
