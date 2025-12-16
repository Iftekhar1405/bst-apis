import { AccountStatus, AccountType } from "../../schema/account.schema";

export class RegisterDto {
    name: string;
    email: string;
    contact: string;
    status: AccountStatus;
    accountType: AccountType;
    otpContact: string;
    avatar:string;
    isLoginOtp:boolean;
    vendorId?:string;
    clientId?:string;
    ipRestrictions:string[];
    hardwareRestrictions:string[];
    roleId:string;
    notes:string;
    password:string;
    muid?:string;
}
