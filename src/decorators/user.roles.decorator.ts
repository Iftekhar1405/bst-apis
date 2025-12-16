import { createParamDecorator, ExecutionContext } from "@nestjs/common";

export const UserPermissions = createParamDecorator(
    (data: unknown, context: ExecutionContext) => {
        const request = context.switchToHttp().getRequest();
        return request.permissions;
    }
);
