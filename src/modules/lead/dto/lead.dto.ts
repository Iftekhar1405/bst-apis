import { Type } from 'class-transformer';
import {
    IsString,
    IsEmail,
    IsOptional,
    IsEnum,
    IsMongoId,
    IsNumber,
    IsBoolean,
    IsArray,
    ValidateNested,
    IsDateString,
} from 'class-validator';
import { SchemaType, Types } from 'mongoose';
import { LeadSource, LeadStatus, LeadQuality, LeadPriority, LeadStage } from '../schemas/lead.schema';

export class CreateLeadDto {
    @IsString()
    name: string;

    @IsString()
    phoneNumber: string;

    @IsString()
    @IsOptional()
    alternateNo?: string;

    @IsString()
    @IsOptional()
    whatsappNo?: string;

    @IsEmail()
    @IsOptional()
    email?: string;

    @IsEnum(LeadSource)
    firstSource: LeadSource;

    @IsString()
    @IsOptional()
    description?: string;

    @IsMongoId()
    @IsOptional()
    assignedTo?: Types.ObjectId;

    @IsString()
    @IsOptional()
    companyName?: string;

    @IsOptional()
    address?: Record<string, any>;

    @IsEnum(LeadQuality)
    @IsOptional()
    leadQuality?: LeadQuality;

    @IsEnum(LeadPriority)
    @IsOptional()
    priority?: LeadPriority;

    @IsOptional()
    sourceDetails?: Record<string, any>;

    @IsMongoId()
    @IsOptional()
    linkedLeadId?: Types.ObjectId;

    @IsBoolean()
    @IsOptional()
    isRepeatLead?: boolean;

    @IsBoolean()
    @IsOptional()
    isAutoUpdate?: boolean;
}

export class UpdateLeadDto {
    @IsString()
    @IsOptional()
    name?: string;

    @IsString()
    @IsOptional()
    phoneNumber?: string;

    @IsString()
    @IsOptional()
    alternateNo?: string;

    @IsString()
    @IsOptional()
    whatsappNo?: string;

    @IsEmail()
    @IsOptional()
    email?: string;

    @IsString()
    @IsOptional()
    description?: string;

    @IsMongoId()
    @IsOptional()
    assignedTo?: Types.ObjectId;

    @IsString()
    @IsEnum(LeadStage)
    @IsOptional()
    currentStage?: string;

    @IsEnum(LeadQuality)
    @IsOptional()
    leadQuality?: LeadQuality;

    @IsEnum(LeadPriority)
    @IsOptional()
    priority?: LeadPriority;

    @IsOptional()
    address?: Record<string, any>;
}

export class GetLeadsQueryDto {
    @IsString()
    @IsOptional()
    search?: string;

    @IsEnum(LeadStatus)
    @IsOptional()
    status?: LeadStatus;

    @IsEnum(LeadSource)
    @IsOptional()
    source?: LeadSource;

    @IsString()
    @IsOptional()
    assignedTo?: string;

    @IsString()
    @IsOptional()
    stage?: string;

    @IsString()
    @IsOptional()
    leadType?: string;

    @IsDateString()
    @IsOptional()
    createdAtFrom?: string;

    @IsDateString()
    @IsOptional()
    createdAtTo?: string;

    @IsDateString()
    @IsOptional()
    lastUpdatedFrom?: string;

    @IsDateString()
    @IsOptional()
    lastUpdatedTo?: string;

    @IsBoolean()
    @IsOptional()
    @Type(() => Boolean)
    pendingFollowup?: boolean;

    @IsNumber()
    @IsOptional()
    @Type(() => Number)
    page?: number = 1;

    @IsNumber()
    @IsOptional()
    @Type(() => Number)
    limit?: number = 20;

    @IsString()
    @IsOptional()
    sortBy?: string = 'createdAt';

    @IsString()
    @IsOptional()
    sortOrder?: 'asc' | 'desc' = 'desc';
}

export class BulkImportLeadDto {
    @IsEnum(LeadSource)
    defaultSource: LeadSource;

    @IsMongoId()
    @IsOptional()
    defaultAssignedTo?: Types.ObjectId;

    @IsArray()
    leads: Array<{
        name: string;
        phoneNumber: string;
        email?: string;
        companyName?: string;
        description?: string;
    }>;
}

export class CheckDuplicateDto {
    @IsString()
    @IsOptional()
    phoneNumber?: string;

    @IsEmail()
    @IsOptional()
    email?: string;
}

export class UpdateLeadStageDto {
    @IsString()
    @IsEnum(LeadStage)
    stage: LeadStage;

    @IsString()
    @IsOptional()
    notes?: string;
}

export class ConvertLeadDto {
    @IsEnum(['client', 'vendor'])
    convertTo: 'client' | 'vendor';

    @IsBoolean()
    @IsOptional()
    createOrder?: boolean;

    @IsString()
    @IsOptional()
    orderType?: string;

    @IsNumber()
    @IsOptional()
    orderValue?: number;

    @IsString()
    @IsOptional()
    conversionNotes?: string;
}
