import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

@Schema({ timestamps: true })
export class FacebookPage extends Document {
    @Prop({ required: true })
    pageId: string;

    @Prop({ required: true })
    name: string;

    @Prop({ required: true })
    accessToken: string;
}

export const FacebookPageSchema = SchemaFactory.createForClass(FacebookPage);
