import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import type { QuestionAttachment } from './attachment';

export type QuestionDocument = HydratedDocument<Question>;

@Schema({ _id: false })
export class AttachmentDoc {
  @Prop({ default: 'none' })
  kind: string;

  @Prop({ default: '' })
  imagePath: string;

  @Prop({ default: '' })
  snapshotPath: string;

  @Prop({ default: '' })
  shapeId: string;

  @Prop({ type: Object, default: {} })
  params: Record<string, number>;

  @Prop({ default: 'static' })
  display: string;

  @Prop({ type: [String], default: [] })
  visibleLabels: string[];
}

export const AttachmentSchema = SchemaFactory.createForClass(AttachmentDoc);

@Schema({ timestamps: true })
export class Question {
  @Prop({ required: true, trim: true })
  prompt: string;

  @Prop({ type: [String], required: true })
  options: string[];

  @Prop({ required: true })
  correctIndex: number;

  @Prop({ type: Types.ObjectId, ref: 'Lesson', index: true })
  lessonId?: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'QuestionSet', index: true })
  setId?: Types.ObjectId;

  @Prop({ default: 1 })
  order: number;

  @Prop({ default: '' })
  imagePath: string;

  @Prop({ type: AttachmentSchema, default: () => ({}) })
  promptAttachment: QuestionAttachment;

  @Prop({ type: [AttachmentSchema], default: [] })
  optionAttachments: QuestionAttachment[];
}

export const QuestionSchema = SchemaFactory.createForClass(Question);
