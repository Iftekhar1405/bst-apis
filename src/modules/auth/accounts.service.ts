import { InjectModel } from "@nestjs/mongoose";
import { ClientSession, Model, Types } from "mongoose";
import { generateIdCharacters } from "../../utils/GenerateCharacter";
import { AccountDocument, AccountEntity, AccountStatus, AccountType, BstRoles } from "../schema/account.schema";
import { UserDocument, UserEntity } from "../schema/user-schema";
import { RegisterDto } from "./dto/account.dto";
import { BadRequestException } from "@nestjs/common";
import { OTPService } from "./otp.service";



export class AccountService {
    constructor(
        @InjectModel(AccountEntity.name) private readonly accountModel: Model<AccountDocument>,
        @InjectModel(UserEntity.name) private readonly userModel: Model<UserDocument>,
        private readonly otpService: OTPService,
    ) { }

    async getAccountByUserId(id: string) {
        const account = await this.accountModel.findOne({ _id: id })
        return account
    }

    async getAccountForLogin(id: string) {
        const account = await this.accountModel.findOne({ _id: id }).select({ password: 0 })
        return account
    }

    async getAccountByContact(id: string, session?: ClientSession) {
        const account = await this.accountModel.findOne({ contact: id }).session(session || null)
        return account
    }

    async getAllAccountsForLogin(contact: string) {
        const accounts = await this.accountModel.find({ contact }).select({ password: 0 }).lean(true)
        return accounts
    }


    async getAccountsByQueryAndSelect(query: any, select: string[], returnType: 'keyed' | 'array' = 'array') {
        const accounts = await this.accountModel.find(query).select(select)
        return returnType === 'keyed' ? accounts.reduce((acc: any, account: any) => {
            acc[String(account._id)] = account
            return acc
        }, {}) : accounts
    }


    async register(registerDto: RegisterDto) {
        const password = generateIdCharacters(10)
        registerDto.password = password
        const existing = await this.accountModel.findOne({ contact: registerDto.contact })
        if (existing) {
            if (existing.name !== registerDto.name) {
                throw new BadRequestException('Contact already exists with different name')
            }
        }
        const account = await this.accountModel.create(registerDto)
        return account
    }

    async getAccounts() {
        const accounts = await this.accountModel.find({ accountType: AccountType.BST }).sort({ createdAt: -1 })
        return accounts
    }

    async update(id: string, data: any): Promise<any> {
        const account = await this.accountModel
            .findByIdAndUpdate(id, data, { new: true })
            .exec();

        return account;
    }

    async getAccountsOfBstStaff(role?: string) {
        return await this.accountModel.find({
            role: {
                $in: role ? [role] : [BstRoles.STAFF, BstRoles.ACCOUNTS,
                BstRoles.DESIGNER, BstRoles.PHOTOGRAPHER, BstRoles.VERIFIER, BstRoles.CREDIT_MANAGER,
                BstRoles.COMPLAINT_MANAGER, BstRoles.DISPATCH_MANAGER, BstRoles.DISPATCHER, BstRoles.BST_OPS_MANAGER, BstRoles.BST_SALESPERSON]
            }
        })
    }

    async getBstStaff() {
        return await this.accountModel.find({
            role: BstRoles.STAFF
        }).select('name')
    }

    async changeAccountStatus(data: { _id: string, otp?: string, token?: string, status: string }) {

        const { _id, otp, token, status } = data

        if (!_id) {
            throw new Error('Invalid account')
        }

        if (!otp) {
            const account = await this.accountModel.findOne({ contact: '9509231621' }).select('_id').lean(true)
            return await this.otpService.sendOtp({
                contact: '9509231621',
                account: account?._id
            })
        } else if (otp && token) {
            const verified = await this.otpService.verifyOtp({ token, otp })
            if (verified.account) {
                return await this.accountModel.findByIdAndUpdate(_id, { status }, { new: true })
            }
        }

        throw new Error('Something went wrong... please try againg later')

    }
}
