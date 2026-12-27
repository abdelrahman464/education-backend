import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type ProgressDocument = HydratedDocument<Progress>;
export type ProgressStatus = 'in_progress' | 'quiz_done';

@Schema({ timestamps: true })
export class Progress {
  @Prop({ required: true, type: Types.ObjectId, ref: 'Student', index: true })
  studentId: Types.ObjectId;

  @Prop({ required: true, type: Types.ObjectId, ref: 'Lesson', index: true })
  lessonId: Types.ObjectId;

  @Prop({
    required: true,
    enum: ['in_progress', 'quiz_done'],
    default: 'in_progress',
  })
  status: ProgressStatus;

  @Prop()
  score?: number;

  @Prop()
  quizTotal?: number;
}

export const ProgressSchema = SchemaFactory.createForClass(Progress);
ProgressSchema.index({ studentId: 1, lessonId: 1 }, { unique: true });
