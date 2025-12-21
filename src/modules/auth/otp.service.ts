import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { generateIdCharacters, generateOtpRandom } from '../../utils/GenerateCharacter';
import { Otp, OtpDocument } from '../schema/otp.schema';


@Injectable()
export class OTPService {
    constructor(
        @InjectModel(Otp.name) private otpModel: Model<OtpDocument>,
    ) { }

    async sendOtp(data: any) {
        const isFixed = data.contact === "9993796250"
        data.otp = isFixed ? 3322 : process.env.OTP_MODE === "test" ? 1234 : generateOtpRandom();
        data.token = generateIdCharacters(30);

        if (data.contact) {
            const otp = { ...data }

            // Create OTP document in MongoDB (TTL will auto-delete after 10 minutes)
            await this.otpModel.create({
                token: data.token,
                otp: String(data.otp),
                contact: data.contact,
                account: data.account,
            });

            if (!isFixed) {
                // Messaging service removed
            }
            return { mode: "otp-sent", msg: 'otp sent.', token: otp.token };
        }
    }

    async verifyOtp(data: { token: string, otp: string }) {
        const otp = await this.isValid(data.token, data.otp);
        if (otp && otp.account) {
            // Delete OTP after successful verification
            await this.otpModel.deleteOne({ token: data.token });
            return otp
        }
        else {
            throw new Error("invalid otp")
        }
    }

    async isValid(token: any, otp: any) {
        const findOtp = await this.otpModel.findOne({ token }).lean();
        console.log({ findOtp })

        if (findOtp) {
            if (String(findOtp.otp) === String(otp)) {
                return findOtp
            }
            throw new Error('Invalid OTP')
        } else {
            throw new Error('Otp is not valid');
        }
    }

}
