import { IsNumber, IsString } from "class-validator";

export class WebsiteDto {

    @IsString()
    name: string

    @IsString()
    contact: string

    @IsString()
    address: string

    @IsNumber()
    monthlyBill: number
}