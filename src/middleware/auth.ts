import type { RequestHandler } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { HttpError } from '../utils/httpError.js';
import { findActiveAuthUserById } from '../modules/users/users.repository.js';
import { findModuleByCode } from '../modules/tickets/tickets.repository.js';

interface TokenPayload {
  sub: string;
}

/**
 * Verifies the Bearer token and reloads the user so suspensions and
 * module re-assignments take effect immediately, not only at next login.
 */
export const authenticate: RequestHandler = async (req, _res, next) => {
  const header = req.headers.authorization ?? '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) throw HttpError.unauthorized('Missing bearer token');

  let payload: TokenPayload;
  try {
    payload = jwt.verify(token, env.JWT_SECRET) as TokenPayload;
  } catch {
    throw HttpError.unauthorized('Invalid or expired token');
  }

  const user = await findActiveAuthUserById(Number(payload.sub));
  if (!user) throw HttpError.unauthorized('User is no longer active');

  req.user = user;
  next();
};

export const requireAdmin: RequestHandler = (req, _res, next) => {
  if (req.user?.role !== 'Admin') throw HttpError.forbidden('Administrator role required');
  next();
};

export const hasAppAccess = (user: Express.Request['user'], applicationCode: string) =>
  !!user && (user.role === 'Admin' || user.assignedApps.some((a) => a.toLowerCase() === applicationCode.toLowerCase()));

/** Resolves :moduleId (a module code such as "DAT") and checks the user has been granted that module. */
export const requireModuleAccess: RequestHandler = async (req, res, next) => {
  const code = String(req.params.moduleId ?? '');
  const ticketModule = await findModuleByCode(code);
  if (!ticketModule) throw HttpError.notFound(`Module '${code}' not found`);
  if (!hasAppAccess(req.user, ticketModule.code)) {
    throw HttpError.forbidden(`No access to module '${ticketModule.name}'`);
  }
  res.locals.ticketModule = ticketModule;
  next();
};
