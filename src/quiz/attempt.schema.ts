import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import type { QuestionAttachment } from './attachment';
import { AttachmentSchema } from './question.schema';

export type AttemptDocument = HydratedDocument<Attempt>;

@Schema({ _id: false })
export class AttemptItem {
  @Prop({ default: '' })
  questionId: string;

  @Prop({ required: true })
  prompt: string;

  @Prop({ type: [String], required: true })
  options: string[];

  @Prop({ required: true })
  correctIndex: number;

  @Prop({ required: true })
  chosenIndex: number;

  @Prop({ default: '' })
  imagePath: string;

  @Prop({ type: AttachmentSchema, default: () => ({}) })
  promptAttachment: QuestionAttachment;

  @Prop({ type: [AttachmentSchema], default: [] })
  optionAttachments: QuestionAttachment[];
}

export const AttemptItemSchema = SchemaFactory.createForClass(AttemptItem);

@Schema({ timestamps: true })
export class Attempt {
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

  @Prop({ default: 1 })
  attemptNumber: number;
}

export const AttemptSchema = SchemaFactory.createForClass(Attempt);
AttemptSchema.index({ studentId: 1, lessonId: 1 }, { unique: true });
