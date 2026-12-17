import { Module } from "@nestjs/common";
import { PublicReader } from "./infra/public-reader";
import { PublicController } from "./public.controller";

@Module({ controllers: [PublicController], providers: [PublicReader] })
export class ExplorationModule {}
