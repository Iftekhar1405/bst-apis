import { ApiProperty } from "@nestjs/swagger";

export class LoginInput {
    @ApiProperty({
        description: "either email, username, or contact"
    })
    username: string;
    password: string;
    otp?: number;
    otpToken?: string;
    rtoken?: string;
    activeAccount?:string;
    contact?: string;
    loginToken?: string;
    userToken?: string;
    rollNumber?: string

}