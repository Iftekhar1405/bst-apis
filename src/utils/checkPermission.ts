import { intersectionBy } from "lodash";

export function checkAuthPermission(currentUser: any, permissions: string | string[]) {
    const userPermissions = currentUser?.roleId?.permissions || [];

    if (userPermissions.length > 0) {
        const requiredPermissions = Array.isArray(permissions) ? permissions : [permissions];
        const checkPermission = intersectionBy(userPermissions, requiredPermissions);
        if (checkPermission.length > 0) {
            return true;
        }
        return false;
    }
    return false;
}