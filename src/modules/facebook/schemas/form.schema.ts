import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

@Schema({ _id: false })
export class FieldMapping {
    @Prop()
    facebookFieldName: string;

    @Prop()
    facebookFieldLabel: string;

    @Prop()
    ourFieldKey: string;

    @Prop()
    ourFieldLabel?: string;

    @Prop()
    dataType?: string;
}

const FieldMappingSchema = SchemaFactory.createForClass(FieldMapping);

@Schema({ timestamps: true })
export class FacebookForm extends Document {
    @Prop({ required: true })
    formId: string;

    @Prop({ required: true })
    pageId: string;

    @Prop()
    name: string;

    @Prop()
    status: string;

    @Prop({ type: [FieldMappingSchema], default: [] })
    fieldMappings: FieldMapping[];
}

export const FacebookFormSchema = SchemaFactory.createForClass(FacebookForm);
