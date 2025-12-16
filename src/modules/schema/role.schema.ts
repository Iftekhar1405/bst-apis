import { Prop, Schema, SchemaFactory } from "@nestjs/mongoose";
import mongoose, { Document } from "mongoose";
import { AbstractMongoEntity } from "../generic/schema/abstract.mongo.entity";


@Schema({timestamps: true})
export class RoleEntity extends AbstractMongoEntity {
    @Prop({
        // unique: true, 
        trim: true
    })
    title: string;

    @Prop()
    desc: string;

    @Prop()
    permissions: [string];

    @Prop()
    isActive: boolean;
}
export const RoleDatabaseName = 'roles';
export const RoleSchema = SchemaFactory.createForClass(RoleEntity);

RoleSchema.index({title: 1}, {unique: true})

export type RoleDocument = RoleEntity & Document;