import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type QuestionSetDocument = HydratedDocument<QuestionSet>;

@Schema({ timestamps: true })
export class QuestionSet {
  @Prop({ required: true, trim: true })
  name: string;
}

export const QuestionSetSchema = SchemaFactory.createForClass(QuestionSet);
