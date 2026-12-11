import jwt, { type SignOptions } from 'jsonwebtoken';
import { env } from '../config/env';

export type ModuleKey = 'PEKERJAAN' | 'KEUANGAN' | 'SDM' | 'INVENTARIS' | 'DOKUMEN' | 'KLIEN';
export type PermissionLevel = 'NONE' | 'VIEW' | 'FULL';

export interface JwtPayload {
  sub: string;
  email: string;
  name: string;
  roleKey: string;
  roleLabel: string;
  isSuperRole: boolean;
  permissions: Record<ModuleKey, PermissionLevel>;
}

export function signToken(payload: JwtPayload): string {
  const options: SignOptions = { expiresIn: env.JWT_EXPIRES_IN as SignOptions['expiresIn'] };
  return jwt.sign(payload, env.JWT_SECRET, options);
}

export function verifyToken(token: string): JwtPayload {
  return jwt.verify(token, env.JWT_SECRET) as unknown as JwtPayload;
}
