import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type StudentDocument = HydratedDocument<Student>;

@Schema({ timestamps: true })
export class Student {
  @Prop({ required: true, unique: true, uppercase: true, trim: true })
  code: string;

  @Prop({ required: true, type: Types.ObjectId, ref: 'Group', index: true })
  groupId: Types.ObjectId;

  @Prop()
  lastLoginAt?: Date;
}

export const StudentSchema = SchemaFactory.createForClass(Student);
