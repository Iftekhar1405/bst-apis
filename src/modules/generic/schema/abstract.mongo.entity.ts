import { Prop, Schema } from '@nestjs/mongoose';
import { Types } from 'mongoose';
@Schema({ timestamps: true, versionKey: false })
export abstract class AbstractMongoEntity {
    _id : Types.ObjectId;
    createdAt: Date;
    updatedAt: Date;        
}
