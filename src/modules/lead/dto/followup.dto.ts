import { IsString, IsEnum, IsOptional, IsDateString, IsBoolean } from 'class-validator';
import { FollowupType, FollowupPriority } from '../schemas/followup.schema';

export class CreateFollowupDto {
    @IsEnum(FollowupType)
    type: FollowupType;

    @IsDateString()
    dueDate: Date;

    @IsEnum(FollowupPriority)
    priority: FollowupPriority;

    @IsString()
    @IsOptional()
    notes?: string;

    @IsBoolean()
    @IsOptional()
    sendReminder?: boolean;
}

export class UpdateFollowupDto {
    @IsEnum(FollowupType)
    @IsOptional()
    type?: FollowupType;

    @IsDateString()
    @IsOptional()
    dueDate?: Date;

    @IsEnum(FollowupPriority)
    @IsOptional()
    priority?: FollowupPriority;

    @IsString()
    @IsOptional()
    notes?: string;

    @IsBoolean()
    @IsOptional()
    isCompleted?: boolean;

    @IsDateString()
    @IsOptional()
    completedAt?: Date;
}
