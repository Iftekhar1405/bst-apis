import _ from 'lodash';
import { findIndex, intersectionWith, join, map, size } from 'lodash';
import { IPermission } from '../modules/common/permissions';
import { Readable } from "stream";

export class UtilsService {
  /**
   * convert entity to dto class instance
   * @param {{new(entity: E): T}} model
   * @param {E[] | E} user
   * @returns {T[] | T}
   */
  public static toDto<T, E>(model: new (entity: E) => T, user: E): T;
  public static toDto<T, E>(model: new (entity: E) => T, user: E[]): T[];
  public static toDto<T, E>(
    model: new (entity: E) => T,
    user: E | E[] | any,
  ): T | T[] {
    if (_.isArray(user)) {
      return user.map(u => new model(u));
    }

    return new model(user);
  }

  static isEmpty(object: any): boolean {
    return (
      object &&
      Object.keys(object).length === 0 &&
      object.constructor === Object
    );
  }

  static keyBy(array: any[] = [], key: any): any {
    return array.reduce((r, x) => {
      r[x[key]] = x;
      return r;
    }, {});
  }

  static maskContact(contactn: string): string {
    if (!contactn) {
      return contactn
    }
    const contact = String(contactn)
    const last = String(contact).substring(contact.length - 2, contact.length)
    return "********" + last
  }

  static maskAadhar(aadhar: string) {
    if (!aadhar) {
      return aadhar
    }
    const last = String(aadhar).substring(aadhar.length - 4, aadhar.length)
    return "********" + last
  }

  static maskEmail(email: string): string {
    if (!email) {
      return email
    }
    const splitted = _.split(email, "@")
    const last = splitted[1]

    const prefix = splitted[0]
    const elen = prefix.length

    if (elen < 3) {
      return email
    }

    const pren = elen < 6 ? 1 : 2
    const postn = elen < 6 ? 1 : 2

    const prefixLast = prefix.substring(prefix.length - postn, prefix.length)
    const prepre = prefix.substring(0, pren)

    const numstars = elen - pren - postn
    let stars = ""
    for (let i = 0; i < numstars; i++) {
      stars += "*"
    }
    return prepre + stars + prefixLast + "@" + last
  }

  static userHasPermission(userPermissions: string[], ...permissions: IPermission[]): boolean {
    const isAuthorized = intersectionWith(
      userPermissions,
      permissions,
      (up: string, p: IPermission) => up === p?.value,
    );

    if (size(isAuthorized)) {
      return true;
    } else {
      return false;
    }
  }

  static maskKeys = (key: string) => {
    const vars = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789"
    const replacedVars = "Za0b1E3FcDdAeBfC2gGhiHj4I5klJKm6On7YL8M9NopqPrsQtRuSvWXTwUxVyz"

    const varsA = [...vars]
    const replacedVarsA = [...replacedVars]
    const mapped = [...key].map(k => {
      const index = _.findIndex(varsA, a => a === k)
      const value = replacedVarsA[index]
      return value
    })
    return _.join(mapped).replace(/,/g, "")

  }

  static unmaskKeys = (key: string) => {
    const vars = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789"
    const replacedVars = "Za0b1E3FcDdAeBfC2gGhiHj4I5klJKm6On7YL8M9NopqPrsQtRuSvWXTwUxVyz"

    const varsA = [...vars]
    const replacedVarsA = [...replacedVars]
    const mapped = [...key].map(k => {
      const index = _.findIndex(replacedVarsA, a => a === k)
      const value = varsA[index]
      return value
    })
    return _.join(mapped).replace(/,/g, "")

  }

  static GSTAMount = (amount: number, gst: string) => {
    let GST = parseFloat(gst);
    const amountwithoutgst = (amount * 100) / (100 + GST);
    let gstV = amount - amountwithoutgst;
    gstV = _.round(gstV, 2);
    return _.round(gstV / 2, 2);
  };

  static makeid = (length: number) => {
    var result = '';
    var characters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    var charactersLength = characters.length;
    for (var i = 0; i < length; i++) {
      result += characters.charAt(
        Math.floor(Math.random() * charactersLength),
      );
    }

    return result;
  }

  static timeBrackets = [
    {
      examId: 'JEE_MAIN_EXAM_ID',
      brackets: [
        {
          name: '<1 Min',
          lowerLimit: '0',
          upperLimit: '60',
          count: 0,
        },
        {
          name: '1-3 Min',
          lowerLimit: '60',
          upperLimit: '180',
          count: 0,
        },
        {
          name: '3-5 Min',
          lowerLimit: '180',
          upperLimit: '300',
          count: 0,
        },
        {
          name: '>5 Min',
          lowerLimit: '300',
          upperLimit: null,
          count: 0,
        },
      ],
    },
  ]

  static getTimeBrackets(examId = 'JEE_MAIN_EXAM_ID') {
    let brackets = UtilsService.keyBy(this.timeBrackets, 'examId');
    return (brackets[examId]
      ? brackets[examId].brackets
      : brackets['JEE_MAIN_EXAM_ID'].brackets).map((bracket: any) => ({ ...bracket, count: 0 }))
  }

  static isNumeric(n: string) {
    return !isNaN(parseFloat(n)) && isFinite(Number(n));
  }

  static bufferToStream(buffer: any) {
    var stream = new Readable();
    stream.push(buffer);
    stream.push(null);

    return stream;
  }
  
  static parseJsonData(data: any, jsonColumns: string[] = []) {
      for (let prop in data) {
          if(jsonColumns.includes(prop) || prop.toLowerCase().endsWith('json')) {
              if (typeof data[prop] === 'string') data[prop] = JSON.parse(data[prop])
          }
      }
      return data
  }

  static removeColumns(data: any, showColumns: string[] = []) {
      const rmColumns = ['secretKey', 'secretCode', 'password', 'hash', 'clientKey', 'subClientKey']
      for (let prop in data) {
          if(rmColumns.includes(prop) && !showColumns.includes(prop)) {
              delete data[prop]
          }
      }
      return data
  }


}
