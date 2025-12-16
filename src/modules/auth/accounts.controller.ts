import { BadRequestException, Body, Controller, Get, Param, Post, Put, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AccountService } from './accounts.service';
import { RegisterDto } from './dto/account.dto';

@Controller('accounts')
@ApiTags("accounts")
export class AccountController {
    constructor(private accountService: AccountService) { }

    @Post('')
    async register(@Body() registerDto: RegisterDto) {
        return this.accountService.register(registerDto);
    }

    @Get('')
    async getAccounts() {
        return this.accountService.getAccounts();
    }



    @Get('bst-staff')
    async getAccountsOfBstStaff(@Query() data: { role?: string }) {
        return await this.accountService.getAccountsOfBstStaff(data.role)
    }

    @Get('bst-only-staff')
    async getBstStaff() {
        return await this.accountService.getBstStaff()
    }



    @Put('change-status')
    async changeAccountStatus(@Body() data: { _id: string, otp?: string, token?: string, status: string }) {

        return await this.accountService.changeAccountStatus(data)

    }

    @Put(':id')
    async update(@Param('id') id: string, @Body() data: any): Promise<any> {
        return this.accountService.update(id, data);
    }

    @Get(':id')
    async findById(@Param('id') id: string): Promise<any> {
        return this.accountService.getAccountByUserId(id);
    }





}
