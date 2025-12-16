import { IsString, IsOptional, IsBoolean, IsMongoId } from 'class-validator';
import { Types } from 'mongoose';

export class CreateNoteDto {
    @IsString()
    category: string;

    @IsString()
    content: string;

    @IsBoolean()
    @IsOptional()
    isImportant?: boolean;

    @IsMongoId()
    @IsOptional()
    createdBy?: Types.ObjectId;
}

export class UpdateNoteDto {
    @IsString()
    @IsOptional()
    category?: string;

    @IsString()
    @IsOptional()
    content?: string;

    @IsBoolean()
    @IsOptional()
    isImportant?: boolean;
}
