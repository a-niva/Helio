import { defineConfig } from '@playwright/test';

export default defineConfig({
	testDir: 'tests/e2e',
	webServer: {
		command: 'npm run build && npm run preview -- --port 4191',
		port: 4191,
		reuseExistingServer: !process.env.CI,
		timeout: 180_000
	},
	use: {
		channel: 'msedge',
		baseURL: 'http://localhost:4191',
		viewport: { width: 390, height: 844 }
	}
});
