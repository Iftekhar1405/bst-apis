import { ExecutionContext, HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { AuthGuard as PassportJwtGuard } from '@nestjs/passport';
import { ROLES } from '../modules/common/permissions';

@Injectable()
export class AuthGuard extends PassportJwtGuard('bearer') { }

