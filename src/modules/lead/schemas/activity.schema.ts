import { Prop, Schema, SchemaFactory } from "@nestjs/mongoose";
import { Document, SchemaTypes, Types } from "mongoose";
import { Lead } from "./lead.schema";
import { AccountEntity } from "../../schema/account.schema";


export enum ActivityType {
    CALL_MADE = 'call_made',
    CALL_RECEIVED = 'call_received',
    WHATSAPP_MESSAGE = 'whatsapp_message',
    EMAIL_SENT = 'email_sent',
    MEETING_SCHEDULED = 'meeting_scheduled',
    MEETING_DONE = 'meeting_done',
    PROPOSAL_SENT = 'proposal_sent',
    FEEDBACK_RECEIVED = 'feedback_received',
    NEGOTIATION_DISCUSSION = 'negotiation_discussion',
    SAMPLE_SHARED = 'sample_shared',
    FOLLOW_UP_CREATED = 'follow_up_created',
    FOLLOW_UP_COMPLETED = 'follow_up_completed',
    FOLLOW_UP_MISSED = 'follow_up_missed',
    LEAD_CAPTURE = 'lead_capture',
    AUTO_LEAD_CAPTURE = 'auto_lead_capture',
    LEAD_REOPENED = 'lead_reopened',
    STAGE_CHANGED = 'stage_changed',
    LEAD_CONVERTED = 'lead_converted',
    LEAD_LOST = 'lead_lost',
    DOCUMENT_UPLOADED = 'document_uploaded',
    QUOTATION_APPROVED = 'quotation_approved',
    INVOICE_SENT = 'invoice_sent',
    FACEBOOK_LEAD_IMPORTED = 'facebook_lead_imported',
    INDIAMART_LEAD_IMPORTED = 'indiamart_lead_imported',
    GOOGLE_AD_LEAD_IMPORTED = 'google_ad_lead_imported',
    IVR_CALL_LOG = 'ivr_call_log',
    REFERRAL_LEAD_CREATED = 'referral_lead_created'
}


export enum CallDirection {
    incoming = 'incoming',
    outgoing = 'outgoing'
}

@Schema({ timestamps: true })
export class Activity extends Document {
    @Prop({ type: SchemaTypes.ObjectId, ref: Lead.name })
    leadId: string;

    @Prop({ enum: ActivityType })
    activityType: ActivityType;

    @Prop()
    subject: string;

    @Prop()
    description: string;

    @Prop()
    prevStage: string;

    @Prop()
    newStage: string;

    @Prop({ type: { direction: String, duration: Number, url: String } })
    callDetails: { direction: CallDirection; duration: number; url: string };

    @Prop({ type: { subject: String, body: String, replied: Boolean } })
    emailDetails: { subject: string; body: string; replied: boolean };

    @Prop({ type: { location: String, attendees: [Types.ObjectId] }, ref: AccountEntity.name })
    meetingDetails: { location: string; attendees: Types.ObjectId[] };

    @Prop({ type: SchemaTypes.ObjectId, ref: AccountEntity.name })
    performedBy: string;
}

export const ActivitySchema = SchemaFactory.createForClass(Activity);

