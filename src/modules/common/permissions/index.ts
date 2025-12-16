export interface IPermission {
    type: string;
    label?: string;
    value: string;
    desc?: string;
}

export const ROLES = {
    USER_TYPE_ADMIN: {
        type: "ROLE",
        label: "Admin",
        value: "A",
    },
    USER_TYPE_SUPERADMIN: {
        type: "ROLE",
        label: "Super Admin",
        value: "SA",
    },
  
    USER_TYPE_RECEPTIONIST: {
        type: "ROLE",
        label: "Receptionist",
        value: "R",
    },
  
    USER_TYPE_ACCOUNTANT: {
        type: "ROLE",
        label: "Accountant",
        value: "ACC",
    },  
};

const otherPermissions = {   
    USER_TYPE_CALLER: {
        type: "OTHER",
        label: "Caller",
        value: "CL",
    }
};


export const PERMISSIONS = {
    ...ROLES,
    ...otherPermissions,
};
