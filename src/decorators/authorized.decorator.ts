import { applyDecorators, UseGuards, SetMetadata, UseInterceptors } from '@nestjs/common';
import { AuthGuard } from '../guard/auth.guard';
import { ApiKeyGuard, PermissionGuard, UserPermissionInterceptor } from '../guard/permission.guard';
import { IPermission } from '../modules/common/permissions';

export function Authorized(...roles: IPermission[]) {
    return applyDecorators(
    SetMetadata('permissions', roles),
    UseGuards(AuthGuard, PermissionGuard),
    );
}

export function AuthorizedApiKey(...roles: IPermission[]) {
    return applyDecorators(    
    UseGuards(ApiKeyGuard),
    );
}


export function AuthorizedPermissions() {
    return applyDecorators(
        UseGuards(AuthGuard),
        UseInterceptors(
            UserPermissionInterceptor
        )
    )
}

