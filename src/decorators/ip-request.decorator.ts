import {
    createParamDecorator,
    ExecutionContext,
} from "@nestjs/common";
import { Request } from "express";

export const IpRequest = createParamDecorator(
    (data: unknown, context: ExecutionContext) => {
        const request = context.switchToHttp().getRequest() as Request;
        return request.headers["x-real-ip"] || request.ip;
    }
);

export const ReffererDecorator = createParamDecorator(
    (data: unknown, context: ExecutionContext) => {
        const request = context.switchToHttp().getRequest();
        return request.headers?.referer;
    }
);
