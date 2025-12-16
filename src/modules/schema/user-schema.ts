import { Prop, raw, Schema, SchemaFactory } from "@nestjs/mongoose";
import mongoose, { Document } from "mongoose";
import { HashService } from "../../utils/hashService";
import { AbstractMongoEntity } from "../generic/schema/abstract.mongo.entity";
import mongoosePaginate from 'mongoose-paginate-v2';
import { toUpper } from "lodash";
import { Gender } from "../../common/constants/gender";



@Schema({ timestamps: true })
export class UserEntity extends AbstractMongoEntity {
    @Prop({ trim: true })
    name: string;

    @Prop({
        type: JSON
    })
    address: {
        pincode: number;
        state: string;
        district: string;
        city: string;
        streetAddress: string;
        town: string;
        tehsil: string;
        villageAddress: string;
    };

    @Prop({
        default: true
    })
    isActive: boolean;

    @Prop({ trim: true })
    contact: string;

    @Prop({ trim: true })
    secondaryContact: string;

    @Prop({ trim: true })
    altContact: string;

    @Prop()
    whatsappNumber: string;


    @Prop()
    email: string;

    @Prop({ enum: Object.values(Gender) })
    gender: string;

    @Prop()
    avatar: string;

    @Prop()
    father: string;

    @Prop()
    mother: string;


    @Prop()
    dob: string;


    @Prop({
        unique: true
    })
    username: string;

    @Prop()
    password: string;


    @Prop({
        length: 12,
        unique: true,
        sparse: true,
    })
    aadhar: string;

    @Prop({
        length: 12,
        unique: true,
        sparse: true,
    })
    fatherAadhar: string;

    @Prop({
        length: 12,
        unique: true,
        sparse: true,
    })
    motherAadhar: string;


    @Prop({
        default: false
    })
    passwordUpdated: boolean;

    @Prop()
    passwordUpdatedAt: Date;
   
}

async function preSaveAccountHook(next: any) {

    if (!this.isModified('password')) {

    } else {
        const password = await HashService.generateHash(this.password)
        this.set('password', password);
    }

    if (this.isModified("name")) {
        this.set("name", toUpper(this.name))
    }

    if (this.isModified("father")) {
        this.set("father", toUpper(this.father))
    }
    next();
}

export const UserDatabaseName = 'users';
export const UserSchema = SchemaFactory.createForClass(UserEntity);
export type UserDocument = UserEntity & Document;

UserSchema.pre<UserDocument>('save', preSaveAccountHook);
UserSchema.pre<UserDocument>("updateOne", preSaveAccountHook);

UserSchema.index({ contact: 1, name: 1 })

UserSchema.plugin(mongoosePaginate)

