import { Prop, Schema, SchemaFactory } from "@nestjs/mongoose";
import mongoose, { HydratedDocument } from "mongoose";
import mongoosePaginate from "mongoose-paginate-v2";
import { HashService } from "../../utils/hashService";
import { AbstractMongoEntity } from "../generic/schema/abstract.mongo.entity";
import { RoleEntity } from "./role.schema";

export enum AccountStatus {
    ACTIVE = "active",
    INACTIVE = "inactive",
}

export enum AccountType {
    BST = "bst",
    VENDOR = "vendor",
    CLIENT = "client",
    MU = "mu",
}

export enum MURoles {
    ADMIN = "mu-admin",
    STAFF = "mu-staff"
}

export enum VendorRoles {
    OWNER = "vendor-owner",
    STAFF = "vendor-staff",
    SALESPERSON = 'vendor-salesperson',
    CREDIT_MANAGER = 'vendor-credit-manager',
    ACCOUNTS = 'vendor-accounts'

}

export enum BstRoles {
    ADMIN = 'bst-admin',
    STAFF = 'bst-staff',
    ACCOUNTS = 'bst-accounts',
    VERIFIER = 'bst-verifier',
    PHOTOGRAPHER = 'bst-photographer',
    DESIGNER = 'bst-designer',
    CREDIT_MANAGER = 'bst-credit-manager',
    COMPLAINT_MANAGER = 'bst-complaint-manager',
    DISPATCH_MANAGER = 'bst-dispatch-manager',
    DISPATCHER = 'bst-dispatcher',
    BST_INVENTORY_MANAGER = 'bst-invetory-manager',
    BST_OPS_MANAGER = 'bst-ops-manager',
    BST_SALESPERSON = 'bst-sales-person',

}

@Schema({ timestamps: true })
export class AccountEntity extends AbstractMongoEntity {
    @Prop({ trim: true })
    name: string;

    @Prop({ type: mongoose.SchemaTypes.ObjectId, ref: RoleEntity.name })
    roleId: string;

    @Prop()
    role: string;

    @Prop()
    isLoginOtp: boolean;

    @Prop({
        index: true,
        trim: true,
    })
    contact: string;

    @Prop({
        index: true,
        trim: true,
    })
    otpContact: string;

    @Prop({
        index: true,
    })
    email: string;

    @Prop()
    ipRestrictions: [string];

    @Prop()
    hardwareRestrictions: [string];

    @Prop()
    password: string;

    @Prop()
    avatar: string;

    @Prop()
    activatedOn: Date;

    @Prop()
    notes: string;

    @Prop({
        type: JSON,
    })
    address: {
        pincode: number;
        state: string;
        district: string;
        city: string;
        address: string;
    };

    @Prop({
        type: String,
        enum: Object.values(AccountStatus),
        default: AccountStatus.ACTIVE,
        index: true,
    })
    status: AccountStatus;

    @Prop({
        type: String,
        enum: Object.values(AccountType),
        default: AccountType.BST,
        index: true,
        required: true,
    })
    accountType: AccountType;

    @Prop({ type: String })
    employmentType?: string
}

async function preSaveAccountHook(next: any, a: any) {
    if (!this.isModified("password")) return next();
    const ps = this.password;
    const password = HashService.generateHash(ps);
    this.set("password", password);
    next();
}
export const AccountDbName = "accounts";
export const AccountSchema = SchemaFactory.createForClass(AccountEntity);

AccountSchema.pre<AccountDocument>("save", preSaveAccountHook);

AccountSchema.plugin(mongoosePaginate);

export type AccountDocument = HydratedDocument<AccountEntity>;
