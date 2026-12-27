import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { Admin, AdminSchema } from '../admin/admin.schema';
import { GroupsModule } from '../groups/groups.module';
import { LessonsModule } from '../lessons/lessons.module';
import { QuizModule } from '../quiz/quiz.module';
import { SeedService } from './seed.service';

@Module({
  imports: [
    GroupsModule,
    LessonsModule,
    QuizModule,
    MongooseModule.forFeature([{ name: Admin.name, schema: AdminSchema }]),
  ],
  providers: [SeedService],
})
export class SeedModule {}
