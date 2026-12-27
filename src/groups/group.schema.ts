import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type CapacitySection = 'high' | 'low';
export type LearningMode = 'video' | '3d';
export type GroupDocument = HydratedDocument<Group>;

@Schema({ timestamps: true })
export class Group {
  @Prop({ required: true, trim: true })
  name: string;

  @Prop({ required: true, unique: true, uppercase: true, trim: true })
  code: string;

  @Prop({ required: true, enum: ['high', 'low'] })
  capacity: CapacitySection;

  @Prop({ required: true, enum: ['video', '3d'] })
  mode: LearningMode;
}

export const GroupSchema = SchemaFactory.createForClass(Group);
