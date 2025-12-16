// raw-result.schema.ts
import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';


export type LeadSource = 'facebook' | 'indiaMart' | 'myOperator';

@Schema({ timestamps: true })
export class RawResult extends Document {
    @Prop({ type: String, required: true, enum: ['facebook', 'indiaMart', 'myOperator'] })
    leadSource: LeadSource;

    @Prop({ type: Types.ObjectId, ref: 'Lead' })
    leadId: Types.ObjectId;

    @Prop()
    externalId: string;

    @Prop({ type: Object })
    fbPayload: any;

    @Prop({ type: Object })
    indiaMartPayload: any;
}

export const RawResultSchema = SchemaFactory.createForClass(RawResult);
