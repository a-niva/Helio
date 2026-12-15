import { defineConfig } from '@playwright/test';

// Parallel worktrees each need their own preview port: PW_PORT=4175 npm run test:e2e
const port = Number(process.env.PW_PORT ?? 4173);

export default defineConfig({
	testDir: 'tests/e2e',
	webServer: {
		command: `npm run build && npm run preview -- --port ${port} --strictPort`,
		port,
		// Never reuse: a stale preview from another worktree would serve an old build.
		reuseExistingServer: false,
		timeout: 180_000
	},
	use: {
		channel: 'msedge',
		baseURL: `http://localhost:${port}`,
		viewport: { width: 390, height: 844 }
	}
});
