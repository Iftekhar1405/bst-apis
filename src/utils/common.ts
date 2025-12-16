
export const SubCertificateType = {
    ID_CARD_56_88: 1,
    ID_CARD_13_19: 2,

    // lanyard
    LANYARD_815_19: 3,
    LANYARD_865_19: 4,
    LANYARD_915_19: 5,
    LANYARD_965_19: 6,

    LANYARD_815_20: 7,
    LANYARD_865_20: 8,
    LANYARD_915_20: 9,
    LANYARD_965_20: 10,

    KEYCHAIN_815_19: 11,
    KEYCHAIN_1000_19: 12,
} as const;

export type SubCertificateType =
    (typeof SubCertificateType)[keyof typeof SubCertificateType];


export const MinimumQuantityPerPage: Record<number, {
    count: number
} > = {

    // [SubCertificateType.ID_CARD_56_88]: { count : 27},
    // [SubCertificateType.ID_CARD_13_19]: { count : 27},


    // lanyard 16 mm 
    [SubCertificateType.LANYARD_815_19]: { count : 27},
    [SubCertificateType.LANYARD_865_19]: { count : 27},
    [SubCertificateType.LANYARD_915_19]: { count : 27},
    [SubCertificateType.LANYARD_965_19]: { count : 27},

    // lanyard 20 mm
    [SubCertificateType.LANYARD_815_20]: { count : 22},
    [SubCertificateType.LANYARD_865_20]: { count : 22},
    [SubCertificateType.LANYARD_915_20]: { count : 22},
    [SubCertificateType.LANYARD_965_20]: { count : 22},

    // key chain 
    [SubCertificateType.KEYCHAIN_815_19]: { count : 66},
    [SubCertificateType.KEYCHAIN_1000_19]: { count : 66},

}