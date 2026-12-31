import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { AttemptItem, AttemptItemSchema } from './attempt.schema';

export type AttemptHistoryDocument = HydratedDocument<AttemptHistory>;

@Schema({ timestamps: true })
export class AttemptHistory {
  @Prop({ required: true, type: Types.ObjectId, ref: 'Student', index: true })
  studentId: Types.ObjectId;

  @Prop({ required: true, type: Types.ObjectId, ref: 'Lesson', index: true })
  lessonId: Types.ObjectId;

  @Prop({ type: [AttemptItemSchema], required: true })
  items: AttemptItem[];

  @Prop({ required: true })
  score: number;

  @Prop({ required: true })
  total: number;

  @Prop({ required: true })
  attemptNumber: number;
}

export const AttemptHistorySchema =
  SchemaFactory.createForClass(AttemptHistory);
AttemptHistorySchema.index(
  { studentId: 1, lessonId: 1, attemptNumber: 1 },
  { unique: true },
);
