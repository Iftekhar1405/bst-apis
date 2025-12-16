import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, SchemaTypes, Types } from 'mongoose';
import { LeadSource } from './lead.schema';
import { AccountEntity } from '../../schema/account.schema';

@Schema({ timestamps: true })
export class LeadAssignment extends Document {
    @Prop({ type: String, enum: LeadSource, required: true, unique: true })
    source: LeadSource;

    @Prop({ type: [{ type: SchemaTypes.ObjectId, ref: AccountEntity.name }] })
    assignedSalespeople: Types.ObjectId[];

    @Prop({ default: true })
    autoAssign: boolean;

    @Prop({ default: 'round-robin' }) // 'round-robin' or 'random'
    assignmentStrategy: string;

    @Prop({ default: 0 })
    lastAssignedIndex: number;
}

export const LeadAssignmentSchema = SchemaFactory.createForClass(LeadAssignment);
