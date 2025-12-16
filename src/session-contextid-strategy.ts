import { BadRequestException } from '@nestjs/common';
import {
    HostComponentInfo,
    ContextId,
    ContextIdFactory,
    ContextIdStrategy,
} from '@nestjs/core';
import { Request } from 'express';

export const tenants = new Map<string, ContextId>();

export class SessionContextIdStrategy implements ContextIdStrategy {
    attach(contextId: ContextId, request: Request): { resolve: (info: HostComponentInfo) => any; payload: { referer: string; accountId: string; h: import("http").IncomingHttpHeaders; }; } {
        const referer = request.headers.referer as string;
        const accountId = request.headers['x-acc'] as string;
        const requestAccountId = request.query['x-acc'] as string;
        const requestAccountIdB = request.body['x-acc'] as string;

        // const userId = request.headers['x-user-id'] as string;        
        const key = accountId || requestAccountId || requestAccountIdB //|| referer

        let tenantSubTreeId: ContextId | any;

        if (tenants.has(key)) {
            tenantSubTreeId = tenants.get(key);
        } else {
            tenantSubTreeId = ContextIdFactory.create();
            tenants.set(key, tenantSubTreeId);
        }
        console.log({ tenantSubTreeId, accountId: key })////
        // If tree is not durable, return the original "contextId" object
        return {
            resolve: (info: HostComponentInfo) =>
                info.isTreeDurable ? tenantSubTreeId : contextId,
            payload: { referer, accountId: key, h: request.headers }
        }
    }
}