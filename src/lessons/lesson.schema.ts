import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type LessonDocument = HydratedDocument<Lesson>;
export type LessonStatus = 'draft' | 'published';

@Schema({ _id: false, minimize: false })
export class LessonSolid {
  @Prop({ required: true })
  shapeId: string;

  @Prop({ required: true, trim: true })
  caption: string;

  @Prop({ type: Object, required: true, default: {} })
  params: Record<string, number>;

  @Prop({ default: '' })
  glbPath: string;
}

export const LessonSolidSchema = SchemaFactory.createForClass(LessonSolid);

@Schema({ timestamps: true })
export class Lesson {
  @Prop({ required: true, unique: true, uppercase: true, trim: true })
  code: string;

  @Prop({ required: true, trim: true })
  title: string;

  @Prop({ required: true, trim: true })
  explanation: string;

  @Prop({ required: true, trim: true })
  formulas: string;

  @Prop({ default: '', trim: true })
  examples: string;

  @Prop({ default: '', trim: true })
  youtubeUrl: string;

  @Prop({ type: [LessonSolidSchema], default: [] })
  solids: LessonSolid[];

  @Prop({ type: [{ type: Types.ObjectId, ref: 'Group' }], default: [] })
  groupIds: Types.ObjectId[];

  @Prop({ required: true, default: 1 })
  order: number;

  @Prop({ required: true, enum: ['draft', 'published'], default: 'draft' })
  status: LessonStatus;

  @Prop({ type: [{ type: Types.ObjectId, ref: 'QuestionSet' }], default: [] })
  setIds: Types.ObjectId[];
}

export const LessonSchema = SchemaFactory.createForClass(Lesson);
