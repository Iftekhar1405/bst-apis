
import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, SchemaTypes, Types } from 'mongoose';
import { Lead } from './lead.schema';
import { AccountEntity } from '../../schema/account.schema';

export enum FollowupType {
    call = 'call',
    email = 'email',
    whatsapp = 'whatsapp',
    meeting = 'meeting',
}

export enum FollowupPriority {
    low = 'low',
    medium = 'medium',
    high = 'high',
}

@Schema({ timestamps: true })
export class Followup extends Document {
    @Prop({ type: SchemaTypes.ObjectId, ref: Lead.name })
    leadId: string;

    @Prop({ enum: FollowupType })
    type: FollowupType;

    @Prop()
    dueDate: Date;

    @Prop({ enum: FollowupPriority })
    priority: FollowupPriority;

    @Prop()
    notes: string;

    @Prop({ default: false })
    isCompleted: boolean;

    @Prop()
    completedAt: Date;

    @Prop({ type: SchemaTypes.ObjectId, ref: AccountEntity.name })
    createdBy: string;

    @Prop({ type: SchemaTypes.ObjectId, ref: AccountEntity.name })
    assignedTo: Types.ObjectId;
}

export const FollowupSchema = SchemaFactory.createForClass(Followup);
