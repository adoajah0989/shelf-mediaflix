import express from 'express';
import { and, desc, eq, inArray } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  activityLogs,
  assetModels,
  assets,
  auditItems,
  audits,
  bookingItems,
  bookings,
  categories,
  customFieldDefinitions,
  issues,
  kitItems,
  kits,
  locations,
  reminders,
  stockMovements,
  tags,
  workspaceMembers,
  workspaces,
} from '../db/schema.ts';
import { requireAuth, type AuthRequest } from '../middleware/auth.ts';
import {
  assertPermission,
  getOrCreateUser,
  getWorkspaceContext,
  logActivity,
  sendRouteError,
} from './rbac.ts';
import { seedStarterWorkspace } from './seed.ts';

export const workspaceRouter = express.Router();

workspaceRouter.use(requireAuth);

// GET /api/me -> user profile & accessible workspaces
workspaceRouter.get('/me', async (req: AuthRequest, res) => {
  try {
    const uid = req.user!.uid;
    const email = (req.user!.email ?? '').toLowerCase();
    const name = typeof req.user!.name === 'string' ? req.user!.name : undefined;
    const picture = typeof req.user!.picture === 'string' ? req.user!.picture : undefined;

    const user = await getOrCreateUser(uid, email, name, picture, true);

    const memberships = await db
      .select({
        workspace: workspaces,
        role: workspaceMembers.role,
        memberId: workspaceMembers.id,
      })
      .from(workspaceMembers)
      .innerJoin(workspaces, eq(workspaceMembers.workspaceId, workspaces.id))
      .where(eq(workspaceMembers.userId, user.id));

    res.json({
      user: {
        id: user.id,
        uid: user.uid,
        email: user.email,
        name: user.name,
        avatarUrl: user.avatarUrl,
      },
      workspaces: memberships.map((m) => ({
        ...m.workspace,
        role: m.role,
        memberId: m.memberId,
      })),
    });
  } catch (error) {
    console.error('Failed to fetch /api/me:', error);
    sendRouteError(res, error, 'Gagal memuat profil pengguna.');
  }
});

// POST /api/workspaces -> create workspace (+ optional starter seed)
workspaceRouter.post('/workspaces', async (req: AuthRequest, res) => {
  try {
    const uid = req.user!.uid;
    const email = (req.user!.email ?? '').toLowerCase();
    const user = await getOrCreateUser(uid, email, req.user!.name as string | undefined);

    const name = String(req.body?.name ?? '').trim();
    const description = String(req.body?.description ?? '').trim();
    const defaultCurrency = String(req.body?.defaultCurrency ?? 'IDR').trim() || 'IDR';
    const withSampleData = Boolean(req.body?.withSampleData ?? true);

    if (!name || name.length > 80) {
      res.status(400).json({ error: 'Nama workspace wajib diisi (maksimal 80 karakter).' });
      return;
    }

    const slugBase = name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'workspace';
    const slug = `${slugBase}-${Math.random().toString(36).slice(2, 6)}`;

    const [createdWorkspace] = await db
      .insert(workspaces)
      .values({
        name,
        slug,
        description,
        defaultCurrency,
        ownerUserId: user.id,
      })
      .returning();

    const [ownerMember] = await db
      .insert(workspaceMembers)
      .values({
        workspaceId: createdWorkspace.id,
        userId: user.id,
        email: user.email,
        displayName: user.name || user.email,
        role: 'owner',
        memberType: 'registered',
        department: 'Manajemen',
      })
      .returning();

    if (withSampleData) {
      await seedStarterWorkspace({
        workspaceId: createdWorkspace.id,
        ownerMemberId: ownerMember.id,
        ownerName: ownerMember.displayName,
        ownerUserId: user.id,
      });
    } else {
      await logActivity({
        workspaceId: createdWorkspace.id,
        entityType: 'workspace',
        entityId: createdWorkspace.id,
        action: 'created',
        summary: `Workspace "${createdWorkspace.name}" dibuat.`,
        actorName: ownerMember.displayName,
        actorUserId: user.id,
      });
    }

    res.status(201).json({
      workspace: {
        ...createdWorkspace,
        role: 'owner',
        memberId: ownerMember.id,
      },
    });
  } catch (error) {
    console.error('Failed to create workspace:', error);
    sendRouteError(res, error, 'Gagal membuat workspace baru.');
  }
});

// PATCH /api/workspaces/:wid -> update workspace settings / transfer ownership
workspaceRouter.patch('/workspaces/:wid', async (req: AuthRequest, res) => {
  try {
    const wid = Number(req.params.wid);
    const user = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
    const ctx = await getWorkspaceContext(wid, user.id);
    if (!ctx) {
      res.status(403).json({ error: 'Anda bukan anggota workspace ini.' });
      return;
    }

    const perm = assertPermission(ctx.member.role, 'manage_workspace', ctx.workspace.allowManagerAssetEdit);
    if (!perm.allowed) {
      res.status(403).json({ error: perm.message });
      return;
    }

    const { name, description, allowManagerAssetEdit, requireBookingApproval, defaultCurrency, transferOwnerToMemberId } =
      req.body ?? {};

    // Strict Owner-only checks for manager edit toggle & ownership transfer
    if (typeof allowManagerAssetEdit === 'boolean' && ctx.member.role !== 'owner') {
      res.status(403).json({ error: 'Hanya Owner yang dapat mengubah izin edit aset untuk Manager.' });
      return;
    }

    if (transferOwnerToMemberId) {
      if (ctx.member.role !== 'owner') {
        res.status(403).json({ error: 'Hanya Owner yang dapat memindahkan kepemilikan workspace.' });
        return;
      }
      const targetId = Number(transferOwnerToMemberId);
      const [targetMember] = await db
        .select()
        .from(workspaceMembers)
        .where(
          and(
            eq(workspaceMembers.id, targetId),
            eq(workspaceMembers.workspaceId, wid),
          ),
        )
        .limit(1);

      if (!targetMember || !targetMember.userId || targetMember.memberType !== 'registered') {
        res.status(400).json({ error: 'Penerima kepemilikan harus merupakan anggota terdaftar.' });
        return;
      }

      await db.update(workspaceMembers).set({ role: 'administrator' }).where(eq(workspaceMembers.id, ctx.member.id));
      await db.update(workspaceMembers).set({ role: 'owner' }).where(eq(workspaceMembers.id, targetMember.id));
      await db
        .update(workspaces)
        .set({ ownerUserId: targetMember.userId })
        .where(eq(workspaces.id, wid));

      await logActivity({
        workspaceId: wid,
        entityType: 'workspace',
        entityId: wid,
        action: 'ownership_transferred',
        summary: `Kepemilikan workspace dipindahkan kepada ${targetMember.displayName}.`,
        actorName: ctx.member.displayName,
        actorUserId: user.id,
      });
    }

    const updatePayload: Partial<typeof workspaces.$inferInsert> = {};
    if (typeof name === 'string' && name.trim()) updatePayload.name = name.trim();
    if (typeof description === 'string') updatePayload.description = description.trim();
    if (typeof allowManagerAssetEdit === 'boolean') updatePayload.allowManagerAssetEdit = allowManagerAssetEdit;
    if (typeof requireBookingApproval === 'boolean') updatePayload.requireBookingApproval = requireBookingApproval;
    if (typeof defaultCurrency === 'string' && defaultCurrency.trim()) updatePayload.defaultCurrency = defaultCurrency.trim();

    let updated = ctx.workspace;
    if (Object.keys(updatePayload).length > 0) {
      const [row] = await db.update(workspaces).set(updatePayload).where(eq(workspaces.id, wid)).returning();
      updated = row;
      await logActivity({
        workspaceId: wid,
        entityType: 'workspace',
        entityId: wid,
        action: 'updated',
        summary: `Pengaturan workspace diperbarui.`,
        actorName: ctx.member.displayName,
        actorUserId: user.id,
      });
    }

    res.json({ workspace: updated });
  } catch (error) {
    console.error('Failed to update workspace:', error);
    sendRouteError(res, error, 'Gagal memperbarui pengaturan workspace.');
  }
});

// GET /api/workspaces/:wid/bootstrap -> full workspace snapshot
workspaceRouter.get('/workspaces/:wid/bootstrap', async (req: AuthRequest, res) => {
  try {
    const wid = Number(req.params.wid);
    const user = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
    const ctx = await getWorkspaceContext(wid, user.id);
    if (!ctx) {
      res.status(403).json({ error: 'Akses ditolak ke workspace ini.' });
      return;
    }

    // Auto-flag overdue bookings
    const now = new Date();
    const allBookingsRaw = await db
      .select()
      .from(bookings)
      .where(eq(bookings.workspaceId, wid))
      .orderBy(desc(bookings.createdAt));

    for (const b of allBookingsRaw) {
      if (b.status === 'ongoing' && new Date(b.endDate) < now) {
        await db.update(bookings).set({ status: 'overdue', updatedAt: now }).where(eq(bookings.id, b.id));
        b.status = 'overdue';
      }
    }

    const [
      membersList,
      categoriesList,
      tagsList,
      locationsList,
      assetModelsList,
      customFieldsList,
      assetsList,
      stockMovementsList,
      kitsList,
      auditsList,
      remindersList,
      issuesList,
      activityList,
    ] = await Promise.all([
      db.select().from(workspaceMembers).where(eq(workspaceMembers.workspaceId, wid)),
      db.select().from(categories).where(eq(categories.workspaceId, wid)),
      db.select().from(tags).where(eq(tags.workspaceId, wid)),
      db.select().from(locations).where(eq(locations.workspaceId, wid)),
      db.select().from(assetModels).where(eq(assetModels.workspaceId, wid)),
      db.select().from(customFieldDefinitions).where(eq(customFieldDefinitions.workspaceId, wid)),
      db.select().from(assets).where(eq(assets.workspaceId, wid)).orderBy(desc(assets.createdAt)),
      db.select().from(stockMovements).where(eq(stockMovements.workspaceId, wid)).orderBy(desc(stockMovements.createdAt)),
      db.select().from(kits).where(eq(kits.workspaceId, wid)).orderBy(desc(kits.createdAt)),
      db.select().from(audits).where(eq(audits.workspaceId, wid)).orderBy(desc(audits.createdAt)),
      db.select().from(reminders).where(eq(reminders.workspaceId, wid)).orderBy(desc(reminders.createdAt)),
      db.select().from(issues).where(eq(issues.workspaceId, wid)).orderBy(desc(issues.createdAt)),
      db.select().from(activityLogs).where(eq(activityLogs.workspaceId, wid)).orderBy(desc(activityLogs.createdAt)).limit(200),
    ]);

    const kitIds = kitsList.map((k) => k.id);
    const allKitItems =
      kitIds.length > 0 ? await db.select().from(kitItems).where(inArray(kitItems.kitId, kitIds)) : [];
    const kitsWithItems = kitsList.map((k) => ({
      ...k,
      items: allKitItems.filter((ki) => ki.kitId === k.id),
    }));

    const bookingIds = allBookingsRaw.map((b) => b.id);
    const allBookingItems =
      bookingIds.length > 0
        ? await db.select().from(bookingItems).where(inArray(bookingItems.bookingId, bookingIds))
        : [];
    const bookingsWithItems = allBookingsRaw.map((b) => ({
      ...b,
      items: allBookingItems.filter((bi) => bi.bookingId === b.id),
    }));

    const auditIds = auditsList.map((a) => a.id);
    const allAuditItems =
      auditIds.length > 0
        ? await db.select().from(auditItems).where(inArray(auditItems.auditId, auditIds))
        : [];
    const auditsWithItems = auditsList.map((a) => ({
      ...a,
      items: allAuditItems.filter((ai) => ai.auditId === a.id),
    }));

    res.json({
      workspace: ctx.workspace,
      currentMember: ctx.member,
      members: membersList,
      categories: categoriesList,
      tags: tagsList,
      locations: locationsList,
      assetModels: assetModelsList,
      customFields: customFieldsList,
      assets: assetsList,
      stockMovements: stockMovementsList,
      kits: kitsWithItems,
      bookings: bookingsWithItems,
      audits: auditsWithItems,
      reminders: remindersList,
      issues: issuesList,
      activityLogs: activityList,
    });
  } catch (error) {
    console.error('Bootstrap failed:', error);
    sendRouteError(res, error, 'Gagal memuat data workspace.');
  }
});

// Master Data: Categories, Tags, Locations, Asset Models, Custom Fields
workspaceRouter.post('/workspaces/:wid/categories', async (req: AuthRequest, res) => {
  try {
    const wid = Number(req.params.wid);
    const user = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
    const ctx = await getWorkspaceContext(wid, user.id);
    if (!ctx) return void res.status(403).json({ error: 'Bukan anggota workspace.' });
    const perm = assertPermission(ctx.member.role, 'manage_catalog', ctx.workspace.allowManagerAssetEdit);
    if (!perm.allowed) return void res.status(403).json({ error: perm.message });

    const name = String(req.body?.name ?? '').trim();
    if (!name) return void res.status(400).json({ error: 'Nama kategori wajib diisi.' });
    const [row] = await db
      .insert(categories)
      .values({
        workspaceId: wid,
        name,
        description: String(req.body?.description ?? ''),
        color: String(req.body?.color ?? '#EF6820'),
      })
      .returning();
    res.status(201).json(row);
  } catch (error) {
    console.error('Category create error:', error);
    res.status(500).json({ error: 'Gagal membuat kategori.' });
  }
});

workspaceRouter.delete('/workspaces/:wid/categories/:id', async (req: AuthRequest, res) => {
  try {
    const wid = Number(req.params.wid);
    const id = Number(req.params.id);
    const user = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
    const ctx = await getWorkspaceContext(wid, user.id);
    if (!ctx) return void res.status(403).json({ error: 'Bukan anggota workspace.' });
    const perm = assertPermission(ctx.member.role, 'manage_catalog', ctx.workspace.allowManagerAssetEdit);
    if (!perm.allowed) return void res.status(403).json({ error: perm.message });

    await db.delete(categories).where(and(eq(categories.id, id), eq(categories.workspaceId, wid)));
    res.json({ ok: true });
  } catch (error) {
    console.error('Category delete error:', error);
    res.status(500).json({ error: 'Gagal menghapus kategori.' });
  }
});

workspaceRouter.post('/workspaces/:wid/tags', async (req: AuthRequest, res) => {
  try {
    const wid = Number(req.params.wid);
    const user = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
    const ctx = await getWorkspaceContext(wid, user.id);
    if (!ctx) return void res.status(403).json({ error: 'Bukan anggota workspace.' });
    const perm = assertPermission(ctx.member.role, 'manage_catalog', ctx.workspace.allowManagerAssetEdit);
    if (!perm.allowed) return void res.status(403).json({ error: perm.message });

    const name = String(req.body?.name ?? '').trim();
    if (!name) return void res.status(400).json({ error: 'Nama tag wajib diisi.' });
    const [row] = await db
      .insert(tags)
      .values({
        workspaceId: wid,
        name,
        color: String(req.body?.color ?? '#64748B'),
      })
      .returning();
    res.status(201).json(row);
  } catch (error) {
    console.error('Tag create error:', error);
    res.status(500).json({ error: 'Gagal membuat tag.' });
  }
});

workspaceRouter.delete('/workspaces/:wid/tags/:id', async (req: AuthRequest, res) => {
  try {
    const wid = Number(req.params.wid);
    const id = Number(req.params.id);
    const user = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
    const ctx = await getWorkspaceContext(wid, user.id);
    if (!ctx) return void res.status(403).json({ error: 'Bukan anggota workspace.' });
    const perm = assertPermission(ctx.member.role, 'manage_catalog', ctx.workspace.allowManagerAssetEdit);
    if (!perm.allowed) return void res.status(403).json({ error: perm.message });

    await db.delete(tags).where(and(eq(tags.id, id), eq(tags.workspaceId, wid)));
    res.json({ ok: true });
  } catch (error) {
    console.error('Tag delete error:', error);
    res.status(500).json({ error: 'Gagal menghapus tag.' });
  }
});

workspaceRouter.post('/workspaces/:wid/locations', async (req: AuthRequest, res) => {
  try {
    const wid = Number(req.params.wid);
    const user = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
    const ctx = await getWorkspaceContext(wid, user.id);
    if (!ctx) return void res.status(403).json({ error: 'Bukan anggota workspace.' });
    const perm = assertPermission(ctx.member.role, 'manage_catalog', ctx.workspace.allowManagerAssetEdit);
    if (!perm.allowed) return void res.status(403).json({ error: perm.message });

    const name = String(req.body?.name ?? '').trim();
    if (!name) return void res.status(400).json({ error: 'Nama lokasi wajib diisi.' });
    const [row] = await db
      .insert(locations)
      .values({
        workspaceId: wid,
        name,
        address: String(req.body?.address ?? ''),
        notes: String(req.body?.notes ?? ''),
      })
      .returning();
    res.status(201).json(row);
  } catch (error) {
    console.error('Location create error:', error);
    res.status(500).json({ error: 'Gagal membuat lokasi.' });
  }
});

workspaceRouter.delete('/workspaces/:wid/locations/:id', async (req: AuthRequest, res) => {
  try {
    const wid = Number(req.params.wid);
    const id = Number(req.params.id);
    const user = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
    const ctx = await getWorkspaceContext(wid, user.id);
    if (!ctx) return void res.status(403).json({ error: 'Bukan anggota workspace.' });
    const perm = assertPermission(ctx.member.role, 'manage_catalog', ctx.workspace.allowManagerAssetEdit);
    if (!perm.allowed) return void res.status(403).json({ error: perm.message });

    await db.delete(locations).where(and(eq(locations.id, id), eq(locations.workspaceId, wid)));
    res.json({ ok: true });
  } catch (error) {
    console.error('Location delete error:', error);
    res.status(500).json({ error: 'Gagal menghapus lokasi.' });
  }
});

workspaceRouter.post('/workspaces/:wid/asset-models', async (req: AuthRequest, res) => {
  try {
    const wid = Number(req.params.wid);
    const user = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
    const ctx = await getWorkspaceContext(wid, user.id);
    if (!ctx) return void res.status(403).json({ error: 'Bukan anggota workspace.' });
    const perm = assertPermission(ctx.member.role, 'manage_catalog', ctx.workspace.allowManagerAssetEdit);
    if (!perm.allowed) return void res.status(403).json({ error: perm.message });

    const name = String(req.body?.name ?? '').trim();
    if (!name) return void res.status(400).json({ error: 'Nama model aset wajib diisi.' });
    const [row] = await db
      .insert(assetModels)
      .values({
        workspaceId: wid,
        name,
        manufacturer: String(req.body?.manufacturer ?? ''),
        modelNumber: String(req.body?.modelNumber ?? ''),
        categoryId: req.body?.categoryId ? Number(req.body.categoryId) : null,
        notes: String(req.body?.notes ?? ''),
      })
      .returning();
    res.status(201).json(row);
  } catch (error) {
    console.error('Asset model create error:', error);
    res.status(500).json({ error: 'Gagal membuat model aset.' });
  }
});

workspaceRouter.delete('/workspaces/:wid/asset-models/:id', async (req: AuthRequest, res) => {
  try {
    const wid = Number(req.params.wid);
    const id = Number(req.params.id);
    const user = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
    const ctx = await getWorkspaceContext(wid, user.id);
    if (!ctx) return void res.status(403).json({ error: 'Bukan anggota workspace.' });
    const perm = assertPermission(ctx.member.role, 'manage_catalog', ctx.workspace.allowManagerAssetEdit);
    if (!perm.allowed) return void res.status(403).json({ error: perm.message });

    await db.delete(assetModels).where(and(eq(assetModels.id, id), eq(assetModels.workspaceId, wid)));
    res.json({ ok: true });
  } catch (error) {
    console.error('Asset model delete error:', error);
    res.status(500).json({ error: 'Gagal menghapus model aset.' });
  }
});

workspaceRouter.post('/workspaces/:wid/custom-fields', async (req: AuthRequest, res) => {
  try {
    const wid = Number(req.params.wid);
    const user = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
    const ctx = await getWorkspaceContext(wid, user.id);
    if (!ctx) return void res.status(403).json({ error: 'Bukan anggota workspace.' });
    const perm = assertPermission(ctx.member.role, 'manage_workspace', ctx.workspace.allowManagerAssetEdit);
    if (!perm.allowed) return void res.status(403).json({ error: perm.message });

    const name = String(req.body?.name ?? '').trim();
    const fieldType = String(req.body?.fieldType ?? 'text');
    const options = Array.isArray(req.body?.options) ? req.body.options.map(String) : [];
    const required = Boolean(req.body?.required ?? false);

    if (!name) return void res.status(400).json({ error: 'Nama kolom tambahan wajib diisi.' });
    const [row] = await db
      .insert(customFieldDefinitions)
      .values({ workspaceId: wid, name, fieldType, options, required })
      .returning();
    res.status(201).json(row);
  } catch (error) {
    console.error('Custom field create error:', error);
    res.status(500).json({ error: 'Gagal membuat custom field.' });
  }
});

workspaceRouter.delete('/workspaces/:wid/custom-fields/:id', async (req: AuthRequest, res) => {
  try {
    const wid = Number(req.params.wid);
    const id = Number(req.params.id);
    const user = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
    const ctx = await getWorkspaceContext(wid, user.id);
    if (!ctx) return void res.status(403).json({ error: 'Bukan anggota workspace.' });
    const perm = assertPermission(ctx.member.role, 'manage_workspace', ctx.workspace.allowManagerAssetEdit);
    if (!perm.allowed) return void res.status(403).json({ error: perm.message });

    await db
      .delete(customFieldDefinitions)
      .where(and(eq(customFieldDefinitions.id, id), eq(customFieldDefinitions.workspaceId, wid)));
    res.json({ ok: true });
  } catch (error) {
    console.error('Custom field delete error:', error);
    res.status(500).json({ error: 'Gagal menghapus custom field.' });
  }
});

// Team members (invite registered email OR add non-registered member)
workspaceRouter.post('/workspaces/:wid/members', async (req: AuthRequest, res) => {
  try {
    const wid = Number(req.params.wid);
    const user = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
    const ctx = await getWorkspaceContext(wid, user.id);
    if (!ctx) return void res.status(403).json({ error: 'Bukan anggota workspace.' });
    const perm = assertPermission(ctx.member.role, 'manage_team', ctx.workspace.allowManagerAssetEdit);
    if (!perm.allowed) return void res.status(403).json({ error: perm.message });

    const displayName = String(req.body?.displayName ?? '').trim();
    const email = String(req.body?.email ?? '').trim().toLowerCase();
    const role = String(req.body?.role ?? 'base');
    const memberType = req.body?.memberType === 'non_registered' ? 'non_registered' : 'invited';
    const department = String(req.body?.department ?? '').trim();

    if (!displayName) return void res.status(400).json({ error: 'Nama anggota wajib diisi.' });
    if (role === 'owner') return void res.status(400).json({ error: 'Hanya ada satu Owner per workspace.' });
    if (memberType === 'invited' && !email) {
      return void res.status(400).json({ error: 'Email wajib diisi untuk undangan anggota.' });
    }

    const [created] = await db
      .insert(workspaceMembers)
      .values({
        workspaceId: wid,
        displayName,
        email: memberType === 'non_registered' ? '' : email,
        role: memberType === 'non_registered' ? 'base' : role,
        memberType,
        department,
      })
      .returning();

    await logActivity({
      workspaceId: wid,
      entityType: 'member',
      entityId: created.id,
      action: 'added',
      summary:
        memberType === 'non_registered'
          ? `Anggota tanpa akun "${displayName}" ditambahkan.`
          : `Undangan dikirim ke ${displayName} (${email}) sebagai ${role}.`,
      actorName: ctx.member.displayName,
      actorUserId: user.id,
    });

    res.status(201).json(created);
  } catch (error) {
    console.error('Member create error:', error);
    res.status(500).json({ error: 'Gagal menambahkan anggota tim.' });
  }
});

workspaceRouter.patch('/workspaces/:wid/members/:id', async (req: AuthRequest, res) => {
  try {
    const wid = Number(req.params.wid);
    const id = Number(req.params.id);
    const user = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
    const ctx = await getWorkspaceContext(wid, user.id);
    if (!ctx) return void res.status(403).json({ error: 'Bukan anggota workspace.' });
    const perm = assertPermission(ctx.member.role, 'manage_team', ctx.workspace.allowManagerAssetEdit);
    if (!perm.allowed) return void res.status(403).json({ error: perm.message });

    const [target] = await db
      .select()
      .from(workspaceMembers)
      .where(and(eq(workspaceMembers.id, id), eq(workspaceMembers.workspaceId, wid)))
      .limit(1);

    if (!target) return void res.status(404).json({ error: 'Anggota tidak ditemukan.' });
    if (target.role === 'owner') {
      return void res.status(400).json({ error: 'Peran Owner hanya dapat diubah melalui transfer kepemilikan.' });
    }

    const nextRole = String(req.body?.role ?? target.role);
    if (nextRole === 'owner') {
      return void res.status(400).json({ error: 'Gunakan fitur transfer kepemilikan untuk menetapkan Owner.' });
    }

    const [updated] = await db
      .update(workspaceMembers)
      .set({
        role: nextRole,
        displayName: req.body?.displayName ? String(req.body.displayName).trim() : target.displayName,
        department: typeof req.body?.department === 'string' ? req.body.department.trim() : target.department,
      })
      .where(eq(workspaceMembers.id, id))
      .returning();

    await logActivity({
      workspaceId: wid,
      entityType: 'member',
      entityId: id,
      action: 'role_updated',
      summary: `Peran ${updated.displayName} diperbarui menjadi ${updated.role}.`,
      actorName: ctx.member.displayName,
      actorUserId: user.id,
    });

    res.json(updated);
  } catch (error) {
    console.error('Member update error:', error);
    res.status(500).json({ error: 'Gagal memperbarui anggota.' });
  }
});

workspaceRouter.delete('/workspaces/:wid/members/:id', async (req: AuthRequest, res) => {
  try {
    const wid = Number(req.params.wid);
    const id = Number(req.params.id);
    const user = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
    const ctx = await getWorkspaceContext(wid, user.id);
    if (!ctx) return void res.status(403).json({ error: 'Bukan anggota workspace.' });
    const perm = assertPermission(ctx.member.role, 'manage_team', ctx.workspace.allowManagerAssetEdit);
    if (!perm.allowed) return void res.status(403).json({ error: perm.message });

    const [target] = await db
      .select()
      .from(workspaceMembers)
      .where(and(eq(workspaceMembers.id, id), eq(workspaceMembers.workspaceId, wid)))
      .limit(1);

    if (!target) return void res.status(404).json({ error: 'Anggota tidak ditemukan.' });
    if (target.role === 'owner') {
      return void res.status(400).json({ error: 'Owner workspace tidak dapat dihapus.' });
    }

    await db.delete(workspaceMembers).where(eq(workspaceMembers.id, id));
    await logActivity({
      workspaceId: wid,
      entityType: 'member',
      entityId: id,
      action: 'removed',
      summary: `Anggota "${target.displayName}" dihapus dari workspace.`,
      actorName: ctx.member.displayName,
      actorUserId: user.id,
    });
    res.json({ ok: true });
  } catch (error) {
    console.error('Member delete error:', error);
    res.status(500).json({ error: 'Gagal menghapus anggota.' });
  }
});

// QR Lookup endpoint (F2)
workspaceRouter.get('/workspaces/:wid/scan/:code', async (req: AuthRequest, res) => {
  try {
    const wid = Number(req.params.wid);
    const user = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
    const ctx = await getWorkspaceContext(wid, user.id);
    if (!ctx) return void res.status(403).json({ error: 'Bukan anggota workspace.' });

    const raw = decodeURIComponent(String(req.params.code ?? '')).trim();
    const cleanCode = raw.split('/').pop()?.trim().toUpperCase() || raw.toUpperCase();

    const workspaceAssets = await db.select().from(assets).where(eq(assets.workspaceId, wid));
    const matchedAsset = workspaceAssets.find(
      (a) => a.assetTag.toUpperCase() === cleanCode || (a.serialNumber && a.serialNumber.toUpperCase() === cleanCode),
    );
    if (matchedAsset) {
      res.json({ type: 'asset', item: matchedAsset });
      return;
    }

    const workspaceKits = await db.select().from(kits).where(eq(kits.workspaceId, wid));
    const matchedKit = workspaceKits.find((k) => k.kitTag.toUpperCase() === cleanCode);
    if (matchedKit) {
      res.json({ type: 'kit', item: matchedKit });
      return;
    }

    res.status(404).json({ error: `Kode QR "${cleanCode}" tidak ditemukan di workspace ini.` });
  } catch (error) {
    console.error('QR lookup error:', error);
    res.status(500).json({ error: 'Gagal mencari kode QR.' });
  }
});
