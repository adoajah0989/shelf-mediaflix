import { and, eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { activityLogs, users, workspaceMembers, workspaces } from '../db/schema.ts';
import { canPerform, type PermissionAction, type WorkspaceRole } from '../shared/types.ts';

export async function getOrCreateUser(uid: string, email: string, name?: string, avatarUrl?: string) {
  try {
    const cleanName = name?.trim() || email.split('@')[0] || 'Pengguna';
    const [existing] = await db.select().from(users).where(eq(users.uid, uid)).limit(1);

    if (existing) {
      const [updated] = await db
        .update(users)
        .set({
          email,
          name: existing.name || cleanName,
          avatarUrl: avatarUrl || existing.avatarUrl,
        })
        .where(eq(users.id, existing.id))
        .returning();

      // Link any pending email invitations in workspace_members
      if (email) {
        await db
          .update(workspaceMembers)
          .set({
            userId: updated.id,
            memberType: 'registered',
            displayName: updated.name || cleanName,
          })
          .where(
            and(
              eq(workspaceMembers.email, email.toLowerCase()),
              eq(workspaceMembers.memberType, 'invited'),
            ),
          );
      }

      return updated;
    }

    const [created] = await db
      .insert(users)
      .values({
        uid,
        email: email.toLowerCase(),
        name: cleanName,
        avatarUrl: avatarUrl || '',
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: { email: email.toLowerCase() },
      })
      .returning();

    if (email) {
      await db
        .update(workspaceMembers)
        .set({
          userId: created.id,
          memberType: 'registered',
          displayName: created.name || cleanName,
        })
        .where(
          and(
            eq(workspaceMembers.email, email.toLowerCase()),
            eq(workspaceMembers.memberType, 'invited'),
          ),
        );
    }

    return created;
  } catch (error) {
    console.error('Database user upsert failed:', error);
    throw new Error('Gagal memproses akun pengguna.', { cause: error });
  }
}

export async function getWorkspaceContext(workspaceId: number, userId: number) {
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
