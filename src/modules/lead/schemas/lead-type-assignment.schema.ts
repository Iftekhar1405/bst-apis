import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, SchemaTypes, Types } from 'mongoose';
import { LeadType } from './lead.schema';
import { AccountEntity } from '../../schema/account.schema';

@Schema({ timestamps: true })
export class LeadTypeAssignment extends Document {
    @Prop({ type: String, enum: LeadType, required: true, unique: true })
    leadType: LeadType;

    @Prop({ type: [{ type: SchemaTypes.ObjectId, ref: AccountEntity.name }] })
    assignedSalespeople: Types.ObjectId[];

    @Prop({ default: true })
    autoAssign: boolean;

    @Prop({ default: 'round-robin' }) // 'round-robin' or 'random'
    assignmentStrategy: string;

    @Prop({ default: 0 })
    lastAssignedIndex: number;
}

export const LeadTypeAssignmentSchema = SchemaFactory.createForClass(LeadTypeAssignment);
