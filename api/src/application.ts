import type { IncomingMessage, ServerResponse } from "node:http";
import { IdentityService } from "./identity/identity.service";
import type { Delivery } from "./identity/mail";
import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import { AppModule } from "./app.module";

export async function startApplication(port: number, delivery?: Delivery) {
	const app = await NestFactory.create(AppModule, {
		logger: process.env.NODE_ENV === "test" ? false : undefined,
		abortOnError: false,
	});
	const service = app.get(IdentityService);
	service.delivery = delivery;
	const identity = await service.middleware();
	// Antes de tudo: todo pedido (menos /health) entra no registro de acesso.
	app.use(service.access.middleware());
	app.use((req: IncomingMessage, res: ServerResponse, next: () => void) => {
		if (req.url && /^\/(auth\/|conta\/|@|termos\/|privacidade\/)/.test(req.url))
			return identity(req, res);
		next();
	});
	app.enableShutdownHooks();
	// Fora de contêiner, só loopback. A imagem define 0.0.0.0 e o host publica a porta em 127.0.0.1.
	await app.listen(port, process.env.VACATION_HOST ?? "127.0.0.1");
	return app;
}
