import { IsString, IsEnum, IsOptional, IsMongoId, IsNumber, IsBoolean, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';
import { Types } from 'mongoose';
import { ActivityType, CallDirection } from '../schemas/activity.schema';

export class CallDetailsDto {
    @IsEnum(CallDirection)
    direction: CallDirection;

    @IsNumber()
    duration: number;

    @IsString()
    @IsOptional()
    url?: string;
}

export class EmailDetailsDto {
    @IsString()
    subject: string;

    @IsString()
    body: string;

    @IsBoolean()
    @IsOptional()
    replied?: boolean;
}

export class MeetingDetailsDto {
    @IsString()
    location: string;

    @IsMongoId({ each: true })
    @IsOptional()
    attendees?: Types.ObjectId[];
}

export class CreateActivityDto {
    @IsEnum(ActivityType)
    activityType: ActivityType;

    @IsString()
    subject: string;

    @IsString()
    @IsOptional()
    description?: string;

    @IsString()
    @IsOptional()
    prevStage?: string;

    @IsString()
    @IsOptional()
    newStage?: string;

    @ValidateNested()
    @Type(() => CallDetailsDto)
    @IsOptional()
    callDetails?: CallDetailsDto;

    @ValidateNested()
    @Type(() => EmailDetailsDto)
    @IsOptional()
    emailDetails?: EmailDetailsDto;

    @ValidateNested()
    @Type(() => MeetingDetailsDto)
    @IsOptional()
    meetingDetails?: MeetingDetailsDto;

    @IsMongoId()
    @IsOptional()
    performedBy?: Types.ObjectId;
}

export class UpdateActivityDto {
    @IsEnum(ActivityType)
    @IsOptional()
    activityType?: ActivityType;

    @IsString()
    @IsOptional()
    subject?: string;

    @IsString()
    @IsOptional()
    description?: string;

    @ValidateNested()
    @Type(() => CallDetailsDto)
    @IsOptional()
    callDetails?: CallDetailsDto;

    @ValidateNested()
    @Type(() => EmailDetailsDto)
    @IsOptional()
    emailDetails?: EmailDetailsDto;

    @ValidateNested()
    @Type(() => MeetingDetailsDto)
    @IsOptional()
    meetingDetails?: MeetingDetailsDto;
}
