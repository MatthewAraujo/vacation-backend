import { Module } from "@nestjs/common";
import { ExplorationModule } from "./exploration/exploration.module";
import { HealthController } from "./health.controller";
import { IdentityModule } from "./identity/identity.module";
import { ModerationModule } from "./moderation/moderation.module";
import { PlacesModule } from "./places/places.module";
import { PostsModule } from "./posts/posts.module";
import { SavedModule } from "./saved/saved.module";

@Module({
	imports: [
		IdentityModule,
		PlacesModule,
		PostsModule,
		ExplorationModule,
		SavedModule,
		ModerationModule,
	],
	controllers: [HealthController],
})
export class AppModule {}
