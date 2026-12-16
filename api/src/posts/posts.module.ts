import { Module } from "@nestjs/common";
import { IdentityModule } from "../identity/identity.module";
import { CommunityController, MemberGuard } from "./community.controller";
@Module({
	imports: [IdentityModule],
	controllers: [CommunityController],
	providers: [MemberGuard],
})
export class PostsModule {}
