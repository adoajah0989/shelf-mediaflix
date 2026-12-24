import type { Response } from 'express';
import { and, eq, sql } from 'drizzle-orm';
import { db, isTransientDbError } from '../db/index.ts';
import { activityLogs, users, workspaceMembers, workspaces } from '../db/schema.ts';
import { canPerform, type PermissionAction, type WorkspaceRole } from '../shared/types.ts';

export async function getOrCreateUser(
  uid: string,
  email: string,
  name?: string,
  avatarUrl?: string,
  syncInvites = false,
) {
  try {
    const normalizedEmail = email.trim().toLowerCase();
    const cleanName = name?.trim() || normalizedEmail.split('@')[0] || 'Pengguna';
    const cleanAvatar = avatarUrl?.trim() || '';

    const [userRow] = await db
      .insert(users)
      .values({
        uid,
        email: normalizedEmail,
        name: cleanName,
        avatarUrl: cleanAvatar,
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email: normalizedEmail || sql`${users.email}`,
          name: sql`COALESCE(NULLIF(${users.name}, ''), ${cleanName})`,
          avatarUrl: cleanAvatar ? cleanAvatar : sql`${users.avatarUrl}`,
        },
      })
      .returning();

    if (syncInvites && normalizedEmail) {
      await db
        .update(workspaceMembers)
        .set({
          userId: userRow.id,
          memberType: 'registered',
          displayName: userRow.name || cleanName,
        })
        .where(
          and(
            eq(workspaceMembers.email, normalizedEmail),
            eq(workspaceMembers.memberType, 'invited'),
          ),
        );
    }

    return userRow;
  } catch (error) {
    console.error('Database user upsert failed:', error);
    throw new Error('Gagal memproses akun pengguna.', { cause: error });
  }
}

export async function getWorkspaceContext(workspaceId: number, userId: number) {
  try {
    const [workspace] = await db
      .select()
      .from(workspaces)
      .where(eq(workspaces.id, workspaceId))
      .limit(1);

    if (!workspace) {
      return null;
    }

    const [member] = await db
      .select()
      .from(workspaceMembers)
      .where(
        and(
          eq(workspaceMembers.workspaceId, workspaceId),
          eq(workspaceMembers.userId, userId),
        ),
      )
      .limit(1);

    if (!member) {
      return null;
    }

    return { workspace, member };
  } catch (error) {
    console.error('Database workspace context lookup failed:', error);
    throw new Error('Gagal memuat konteks workspace.', { cause: error });
  }
}

export function sendRouteError(res: Response, error: unknown, fallbackMessage: string): void {
  if (isTransientDbError(error)) {
    res.status(503).json({ error: 'Koneksi database sedang disiapkan, silakan coba beberapa saat lagi.' });
    return;
  }
  res.status(500).json({ error: fallbackMessage });
}

export function assertPermission(
  role: string,
  action: PermissionAction,
  allowManagerAssetEdit: boolean,
): { allowed: boolean; message?: string } {
  const validRole = role as WorkspaceRole;
  if (!canPerform(validRole, action, allowManagerAssetEdit)) {
    return {
      allowed: false,
      message: `Akses ditolak: Peran "${role}" tidak memiliki izin untuk aksi ini.`,
    };
  }
  return { allowed: true };
}

export async function logActivity(params: {
  workspaceId: number;
  entityType: string;
  entityId: number;
  action: string;
  summary: string;
  actorName: string;
  actorUserId?: number | null;
}) {
  try {
    await db.insert(activityLogs).values({
      workspaceId: params.workspaceId,
      entityType: params.entityType,
      entityId: params.entityId,
      action: params.action,
      summary: params.summary,
      actorName: params.actorName,
      actorUserId: params.actorUserId ?? null,
    });
  } catch (error) {
    console.error('Activity log insert failed:', error);
  }
}
