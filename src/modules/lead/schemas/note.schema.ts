
import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, SchemaTypes, Types } from 'mongoose';
import { Lead } from './lead.schema';
import { AccountEntity } from '../../schema/account.schema';

@Schema({ timestamps: true })
export class Note extends Document {
    @Prop({ type: SchemaTypes.ObjectId, ref: Lead.name })
    leadId: string;

    @Prop()
    category: string;

    @Prop()
    content: string;

    @Prop()
    isImportant: boolean

    @Prop({ type: SchemaTypes.ObjectId, ref: AccountEntity.name })
    createdBy: string;
}

export const NoteSchema = SchemaFactory.createForClass(Note);
