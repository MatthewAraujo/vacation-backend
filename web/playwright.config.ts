import { defineConfig } from "@playwright/test";
export default defineConfig({
	testDir: "tests",
	workers: 1,
	timeout: 22000,
	outputDir: "test-results",
	use: {
		baseURL: "http://127.0.0.1:" + (process.env.VACATION_PORT || 5261),
		launchOptions: { executablePath: process.env.CHROMIUM_PATH },
	},
	webServer: {
		command: "node_modules/.bin/vite",
		url: "http://127.0.0.1:" + (process.env.VACATION_PORT || 5261),
		reuseExistingServer: !process.env.VACATION_TEST_INBOX,
	},
});
