import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type UsageDocument = HydratedDocument<Usage>;

@Schema({ timestamps: true })
export class Usage {
  @Prop({ required: true, type: Types.ObjectId, ref: 'Student', index: true })
  studentId: Types.ObjectId;

  @Prop({ required: true, type: Types.ObjectId, ref: 'Lesson', index: true })
  lessonId: Types.ObjectId;

  @Prop({ required: true })
  openedAt: Date;

  @Prop()
  lastSeenAt?: Date;

  @Prop({ default: 0 })
  durationSec: number;

  @Prop({ default: false })
  completed: boolean;

  @Prop({ default: '' })
  error: string;
}

export const UsageSchema = SchemaFactory.createForClass(Usage);
