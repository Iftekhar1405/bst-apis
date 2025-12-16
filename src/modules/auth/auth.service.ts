import { BadRequestException, Injectable, NotAcceptableException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { AccountDocument, AccountEntity, AccountStatus } from '../schema/account.schema';
import { LoginInput } from './dto/login-request.dto';
import { OTPService } from './otp.service';
import { AccountService } from './accounts.service';

@Injectable()
export class AuthService {
    constructor(
        private jwtService: JwtService,
        private otpService: OTPService,
        private accountService: AccountService
    ) { }

    async verifyTokenReturnStaff(token: string) {
        try {
            let tokenDetails = await this.jwtService.verifyAsync(token)
            const user = tokenDetails?.id ? await this.accountService.getAccountByUserId(tokenDetails.id) : null
            return user
        } catch (e) {
            throw new UnauthorizedException(e)
        }
    }


    async returnLoggedInUserTokens({ account, allAccounts, activeAccount, isForWeb }: { account: any, allAccounts: any[], activeAccount?: string, isForWeb?: boolean }) {
        let loginAccount = activeAccount ? allAccounts.find(a => a._id.toString() === activeAccount) : account

        if (!loginAccount) {
            // throw new BadRequestException("Not valid login")
            loginAccount = account
        }

        const accessToken = isForWeb ? this.jwtService.sign({ id: loginAccount._id }, { expiresIn: '24h' }) : this.jwtService.sign({ id: loginAccount._id }, { expiresIn: '7d' })
        // const refreshToken = this.jwtService.sign({ id: accountId, type: 'refresh' }, { expiresIn: '30d' })
        return { accessToken, account: loginAccount, allAccounts }
    }

    async login(loginInput: LoginInput, refferer: string, ip: string, isForWeb?: boolean) {

        const activeAccount = loginInput.activeAccount

        if (loginInput.contact) {
            const account = await this.accountService.getAccountByContact(loginInput.contact)
            if (account?.status == AccountStatus.INACTIVE) {
                throw new Error('Your account is Inactive, please contact us to re-activate it.')
            }
            if (account) {
                console.log('account', account)
                return this.otpService.sendOtp({
                    contact: loginInput.contact,
                    account: account._id
                })
            }
            throw new BadRequestException('Account not found')

        }
        else if (loginInput.otpToken && loginInput.otp) {
            const otp = await this.otpService.verifyOtp({ token: loginInput.otpToken, otp: loginInput.otp + '' })
            if (otp.account) {
                const account = await this.accountService.getAccountForLogin(otp.account)
                const allAccounts = account?.contact ? await this.accountService.getAllAccountsForLogin(account.contact) : []
                return this.returnLoggedInUserTokens({ account, allAccounts, activeAccount, isForWeb })
            }
        }
        else if (loginInput.rtoken) {
            const tokenDetails = await this.jwtService.verifyAsync(loginInput.rtoken)
            if (tokenDetails.id) {
                // if (tokenDetails?.type === 'refresh') {
                const account = await this.accountService.getAccountForLogin(tokenDetails.id)
                const allAccounts = account?.contact ? await this.accountService.getAllAccountsForLogin(account.contact) : []
                return this.returnLoggedInUserTokens({ account, allAccounts, activeAccount, isForWeb })
                // }
            }
            throw new BadRequestException("Not valid login")
        }

        throw new NotAcceptableException("Not valid login")
    }

}
