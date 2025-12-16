import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

@Schema({ timestamps: true })
export class FacebookLead extends Document {
    @Prop()
    leadId: string;

    @Prop()
    pageId: string;

    @Prop()
    campaignId: string;

    @Prop()
    campaignName: string;

    @Prop()
    adGroupId: string;

    @Prop()
    adId: string;

    @Prop()
    adName: string;

    @Prop()
    adsetId: string;

    @Prop()
    adsetName: string;

    @Prop()
    formId: string;

    @Prop()
    createdTime: Date;

    @Prop({ type: Object })
    fieldData: Record<string, any>;

    @Prop({ type: Object })
    mappedData: Record<string, any>;
}

export const FacebookLeadSchema = SchemaFactory.createForClass(FacebookLead);
