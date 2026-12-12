import {
  CanActivate,
  ExecutionContext,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { createHash, timingSafeEqual } from 'node:crypto';
import type { Request } from 'express';
import { loadEnv } from '../../config/env.js';

const digest = (value: string) => createHash('sha256').update(value).digest();

/** Lets in only a caller that presents the admin key. With no key configured the routes do not exist. */
@Injectable()
export class AdminKeyGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const key = loadEnv().ADMIN_API_KEY;
    if (!key) throw new NotFoundException();
    const header = context.switchToHttp().getRequest<Request>().headers.authorization ?? '';
    const given = header.startsWith('Bearer ') ? header.slice(7) : '';
    if (!timingSafeEqual(digest(given), digest(key))) throw new UnauthorizedException();
    return true;
  }
}
