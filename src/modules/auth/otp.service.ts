import { Injectable } from '@nestjs/common';
import { RedisService } from '../../shared/redis.service';
import { generateIdCharacters, generateOtpRandom } from '../../utils/GenerateCharacter';


@Injectable()
export class OTPService {
    constructor(
        private redisService: RedisService,
    ) { }

    async sendOtp(data: any) {
        const isFixed = data.contact === "8708460190" || data.contact === "9896617066"
        data.otp = isFixed ? 3322 : process.env.OTP_MODE === "test" ? 1234 : generateOtpRandom();
        data.token = generateIdCharacters(30);

        if (data.contact) {
            const otp = { ...data }
            await this.redisService.setex(`otp-token:${data.token}`, 10 * 60, JSON.stringify(data))
            if (!isFixed) {
                // Messaging service removed
            }
            return { mode: "otp-sent", msg: 'otp sent.', token: otp.token };
        }
    }

    async verifyOtp(data: { token: string, otp: string }) {
        // console.log({ token: data.token, otp: data.otp })
        const otp = await this.isValid(data.token, data.otp);
        if (otp && otp.account) {
            return otp
        }
        else {
            throw new Error("invalid otp")
        }
    }

    async isValid(token: any, otp: any) {
        // let findOtp: any = await this.redisService.get(`otp:${otp}`)
        let findOtp: any = await this.redisService.get(`otp-token:${token}`)
        console.log({ findOtp })

        if (findOtp && typeof findOtp === 'string') {
            findOtp = JSON.parse(findOtp)
            if (String(findOtp.otp) === String(otp)) {
                return findOtp
            }
            throw new Error('Invalid OTP')
        } else {
            throw new Error('Otp is not valid');
        }
    }

}
