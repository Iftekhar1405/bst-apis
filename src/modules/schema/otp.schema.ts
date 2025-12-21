import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

export type OtpDocument = Otp & Document;

@Schema({ timestamps: true })
export class Otp {
    @Prop({ required: true, unique: true, index: true })
    token: string;

    @Prop({ required: true })
    otp: string;

    @Prop({ required: true })
    contact: string;

    @Prop({ required: true })
    account: string;

    @Prop({ type: Date, default: Date.now, expires: 600 }) // TTL: 10 minutes (600 seconds)
    createdAt: Date;
}

export const OtpSchema = SchemaFactory.createForClass(Otp);

// Create index on token for fast lookups
OtpSchema.index({ token: 1 });
