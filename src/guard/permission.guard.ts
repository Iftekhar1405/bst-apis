import {
    CallHandler,
    CanActivate,
    ExecutionContext,
    Injectable,
    NestInterceptor,
    UnauthorizedException,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import _ from "lodash";
import { IPermission, PERMISSIONS } from "../modules/common/permissions";

@Injectable()
export class PermissionGuard implements CanActivate {
    constructor(private readonly _reflector: Reflector) { }

    async canActivate(context: ExecutionContext): Promise<boolean> {
        const permissions = this._reflector.get<IPermission[]>(
            "permissions",
            context.getHandler()
        );
        if (!permissions || !permissions.length) {
            return true;
        }

        const request = context.switchToHttp().getRequest();

        const user = request.user;
        const isSuper = request.user?.super;

        return true;
    }
}

@Injectable()
export class ApiKeyGuard implements CanActivate {
    constructor(private readonly _reflector: Reflector) { }

    async canActivate(context: ExecutionContext): Promise<boolean> {

        const request = context.switchToHttp().getRequest();
        const headers = request.headers
        console.log(headers)
        const apiKey = headers.accesskey
        if (apiKey === "MTSAPIKEY") {
            return true;
        } else {
            throw new UnauthorizedException("Not valid api key")
        }
    }
}

@Injectable()
export class UserPermissionInterceptor implements NestInterceptor {
    constructor() { }
    async intercept(
        context: ExecutionContext,
        next: CallHandler
    ): Promise<any> {
        const now = Date.now();

        console.log("Before permission interceptor...", now);
        const request = context.switchToHttp().getRequest();
        const user = request.user;

        // request.permissions = rup?.permissions

        return next.handle();
    }
}
