import { Body, Controller, Get, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { IpRequest, ReffererDecorator } from '../../decorators/ip-request.decorator';
import { AuthService } from './auth.service';
import { LoginInput } from './dto/login-request.dto';

@Controller('auth')
@ApiTags("auth")
export class AuthController {
    constructor(private authService: AuthService) { }   

    @Post("login")
    async loginAccount(@Body() loginInput: LoginInput, @ReffererDecorator() refferer: string, @IpRequest() ip: string) {
        return this.authService.login(loginInput, refferer, ip);
    }

    @Post("login-web")
    async loginAccountWeb(@Body() loginInput: LoginInput, @ReffererDecorator() refferer: string, @IpRequest() ip: string) {
        return this.authService.login(loginInput, refferer, ip, true);
    }
}
