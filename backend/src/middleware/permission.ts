import type { Response, NextFunction } from 'express';
import type { AuthRequest } from './auth';
import type { ModuleKey, PermissionLevel } from '../lib/jwt';
import { ApiError } from './errorHandler';

const LEVEL_RANK: Record<PermissionLevel, number> = { NONE: 0, VIEW: 1, FULL: 2 };

/** Middleware factory: tolak request kalau role user ga punya level akses minimal ke modul ini. */
export function requirePermission(module: ModuleKey, minLevel: PermissionLevel) {
  return (req: AuthRequest, _res: Response, next: NextFunction) => {
    const user = req.user;
    if (!user) throw new ApiError(401, 'Unauthorized');
    if (user.isSuperRole) return next(); // Owner/Developer selalu lolos
    const level = user.permissions[module] ?? 'NONE';
    if (LEVEL_RANK[level] < LEVEL_RANK[minLevel]) {
      throw new ApiError(403, `Role "${user.roleLabel}" tidak punya akses ${minLevel === 'FULL' ? 'edit' : 'lihat'} ke modul ini`);
    }
    next();
  };
}

/** Middleware: cuma role super (Owner/Developer) yang boleh lewat — buat Pengaturan. */
export function requireSuperRole(req: AuthRequest, _res: Response, next: NextFunction) {
  if (!req.user) throw new ApiError(401, 'Unauthorized');
  if (!req.user.isSuperRole) throw new ApiError(403, 'Cuma Owner/Developer yang bisa akses Pengaturan');
  next();
}
