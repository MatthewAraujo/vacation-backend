import { expect, it } from "vitest";
import { startApplication } from "../../src/application";

it("serves the health endpoint on loopback", async () => {
	const app = await startApplication(0);
	try {
		const url = await app.getUrl();
		expect(new URL(url).hostname).toBe("127.0.0.1");
		const response = await fetch(new URL("/health", url));
		expect(response.status).toBe(200);
		expect(await response.json()).toEqual({ status: "ok" });
	} finally {
		await app.close();
	}
});
