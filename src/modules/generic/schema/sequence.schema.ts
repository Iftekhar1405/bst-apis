import { Prop, Schema, SchemaFactory } from "@nestjs/mongoose";
import { Document } from "mongoose";
import { AbstractMongoEntity } from "../../generic/schema/abstract.mongo.entity";


@Schema({ timestamps: true })
export class SequenceEntity extends AbstractMongoEntity {
    @Prop()
    counter: number;

    @Prop({
        unique: true,
        trim: true
    })
    type: string

    @Prop()
    context: string
}

export const SequenceDatabaseName = 'sequences';
export const SequenceSchema = SchemaFactory.createForClass(SequenceEntity);

export type SequenceDocument = SequenceEntity & Document;