import { prisma } from './prisma';
import type { JwtPayload, ModuleKey, PermissionLevel } from './jwt';

/** Build the JWT payload + public user object for a given user id. Dipake login & /me. */
export async function buildAuthUser(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: { role: { include: { permissions: true } } },
  });
  if (!user) return null;

  const permissions = {} as Record<ModuleKey, PermissionLevel>;
  for (const p of user.role.permissions) {
    permissions[p.module as ModuleKey] = p.level as PermissionLevel;
  }

  const jwtPayload: JwtPayload = {
    sub: user.id,
    email: user.email,
    name: user.name,
    roleKey: user.role.key,
    roleLabel: user.role.label,
    isSuperRole: user.role.isSuperRole,
    permissions,
  };

  const publicUser = {
    id: user.id,
    name: user.name,
    email: user.email,
    role: { key: user.role.key, label: user.role.label, isSuperRole: user.role.isSuperRole },
    permissions,
  };

  return { jwtPayload, publicUser };
}
