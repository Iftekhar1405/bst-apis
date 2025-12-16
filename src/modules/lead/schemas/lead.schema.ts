// lead.schema.ts
import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, SchemaTypes, Types } from 'mongoose';
import { RawResult } from './raw-results.schema';
import { AccountEntity } from '../../schema/account.schema';

export enum LeadStatus {
    OPEN = 'Open',
    CLOSED_WON = 'Closed Won',
    CLOSED_LOST = 'Closed Lost',
    REOPENED = 'Reopened',
    DORMANT = 'Dormant',
    // Legacy support
    NEW = 'new',
    CONTACTED = 'contacted',
    CONVERTED = 'converted',
    LOST = 'lost'
}

export enum LeadType {
    Normal = 'normal',
    Vendor = "vendor",
    Vendor_Client = "vendor_client"
}

export enum LeadSource {
    websit = 'website',
    facebook = "facebook",
    indiaMart = "indiaMart",
    myOperator = "myOperator"
}

export enum LeadQuality {
    veryWeak = 'veryWeak',
    weak = 'weak',
    medium = 'medium',
    strong = 'strong',
    veryStrong = 'veryStrong'
}

export enum LeadPriority {
    verLow = 'verLow',
    low = 'low',
    medium = 'medium',
    high = 'high',
    verHigh = 'verHigh'
}

export enum ConvertedTo {
    client = 'client',
    vendor = 'vendor'
}

export enum LeadStage {
    NEW = "New",
    CONTACTED = "Contacted",
    QUALIFIED = "Qualified",
    PROPOSAL_SENT = "Proposal Sent",
    NEGOTIATION = "Negotiation",
    CONVERTED = "Converted",
    LOST = "Lost",
    NOT_QUALIFIED = "Not Qualified",
    UNREACHABLE = "Unreachable",
    REOPENED = "Reopened",
    DORMANT = "Dormant"
}

@Schema({ timestamps: true })
export class Lead extends Document {

    @Prop({ type: SchemaTypes.ObjectId, ref: RawResult.name })
    rawResultId: string

    @Prop()
    name: string;

    @Prop()
    phoneNumber: string;

    @Prop()
    alternateNo: string;

    @Prop()
    whatsappNo: string;

    @Prop()
    email: string;

    @Prop()
    monthlyBill: number;

    @Prop({ enum: LeadStatus, default: LeadStatus.NEW })
    status: LeadStatus;

    @Prop({ enum: LeadType, default: LeadType.Normal })
    leadType: LeadType;

    @Prop({ type: Object })
    address: Record<string, any>;

    @Prop()
    description: string;

    @Prop({ enum: LeadSource })
    firstSource: LeadSource;

    @Prop({ type: [String], enum: LeadSource })
    latestSources: LeadSource[];

    @Prop({ type: Object })
    sourceDetails: Record<string, any>;

    @Prop({ type: Object })
    facebookMetadata: {
        campaignId?: string;
        campaignName?: string;
        adsetId?: string;
        adsetName?: string;
        adId?: string;
        adGroupId?: string;
        adName?: string;
        formId?: string;
        formName?: string;
        utmSource?: string;
        utmMedium?: string;
        utmCampaign?: string;
        utmTerm?: string;
        utmContent?: string;
        leadgenId?: string;
        pageId?: string;
    };

    @Prop({ type: String, enum: LeadStage, default: LeadStage.NEW })
    currentStage: LeadStage;

    @Prop({ enum: LeadQuality, default: LeadQuality.medium })
    leadQuality: LeadQuality;

    @Prop({ enum: LeadPriority, default: LeadPriority.medium })
    priority: LeadPriority;

    @Prop({ type: SchemaTypes.ObjectId, ref: AccountEntity.name })
    assignedTo: Types.ObjectId;

    @Prop({ type: Number, default: 50 })
    leadScore: number;

    @Prop({ type: { min: Number, max: Number } })
    estimatedSale: { min: number; max: number };

    @Prop({ type: [{ product: String, quantity: Number }] })
    productInterest: { product: string; quantity: number }[];

    @Prop()
    firstContactDate: Date;

    @Prop()
    lastContactDate: Date;

    @Prop()
    nextFollowUpDate: Date;

    @Prop()
    isConverted: boolean;

    @Prop({ type: String, enum: ConvertedTo, })
    convertedTo: ConvertedTo;

    @Prop()
    conversionDate: Date;

    @Prop()
    deletedAt: Date;

    @Prop()
    isLost: boolean;

    @Prop()
    lostReason: string;

    @Prop()
    lostDate: Date;

    @Prop({ type: SchemaTypes.ObjectId, ref: Lead.name })
    linkedLeadId: Types.ObjectId;

    @Prop({ default: false })
    isRepeatLead: boolean;

    @Prop({ default: false })
    isAutoUpdate: boolean;
}

export const LeadSchema = SchemaFactory.createForClass(Lead);
