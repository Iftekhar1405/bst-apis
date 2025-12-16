import { IsArray, IsNotEmpty, IsString, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';

class FieldMappingDto {
    @IsString()
    @IsNotEmpty()
    facebookFieldName: string;

    @IsString()
    @IsNotEmpty()
    facebookFieldLabel: string;

    @IsString()
    @IsNotEmpty()
    ourFieldKey: string;

    @IsString()
    ourFieldLabel?: string;

    @IsString()
    dataType?: string;
}

export class UpdateFieldMappingDto {
    @IsArray()
    @ValidateNested({ each: true })
    @Type(() => FieldMappingDto)
    mappings: FieldMappingDto[];
}
