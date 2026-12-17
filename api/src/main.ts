import { startApplication } from "./application";

const port = Number(process.env.PORT ?? 3000);
if (!Number.isInteger(port) || port < 1 || port > 65535)
	throw new Error("Invalid PORT");
void startApplication(port);
