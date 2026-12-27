import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type AttemptDocument = HydratedDocument<Attempt>;

@Schema({ _id: false })
export class AttemptItem {
  @Prop({ required: true })
  prompt: string;

  @Prop({ type: [String], required: true })
  options: string[];

  @Prop({ required: true })
  correctIndex: number;

  @Prop({ required: true })
  chosenIndex: number;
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
}

export const AttemptSchema = SchemaFactory.createForClass(Attempt);
AttemptSchema.index({ studentId: 1, lessonId: 1 }, { unique: true });
