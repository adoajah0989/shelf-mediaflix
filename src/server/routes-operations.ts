import express from 'express';
import { and, eq, inArray } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  assets,
  auditItems,
  audits,
  bookingItems,
  bookings,
  categories,
  issues,
  kitItems,
  kits,
  locations,
  reminders,
  stockMovements,
  workspaceMembers,
} from '../db/schema.ts';
import { requireAuth, type AuthRequest } from '../middleware/auth.ts';
import {
  assertPermission,
  getOrCreateUser,
  getWorkspaceContext,
  logActivity,
} from './rbac.ts';

export const operationsRouter = express.Router();
operationsRouter.use(requireAuth);

function generateTag(prefix: string): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return `${prefix}-${code}`;
}

// ---------------- ASSETS ----------------
operationsRouter.post('/workspaces/:wid/assets', async (req: AuthRequest, res) => {
  try {
    const wid = Number(req.params.wid);
    const user = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
    const ctx = await getWorkspaceContext(wid, user.id);
    if (!ctx) return void res.status(403).json({ error: 'Bukan anggota workspace.' });
    const perm = assertPermission(ctx.member.role, 'create_asset', ctx.workspace.allowManagerAssetEdit);
    if (!perm.allowed) return void res.status(403).json({ error: perm.message });

    const b = req.body ?? {};
    const name = String(b.name ?? '').trim();
    if (!name) return void res.status(400).json({ error: 'Nama aset wajib diisi.' });

    const trackingType = b.trackingType === 'quantity' ? 'quantity' : 'individual';
    const qtyTotal = trackingType === 'quantity' ? Math.max(1, Number(b.quantityTotal ?? 1)) : 1;
    const assetTag = String(b.assetTag ?? '').trim().toUpperCase() || generateTag('SHF');

    const [created] = await db
      .insert(assets)
      .values({
        workspaceId: wid,
        name,
        assetTag,
        serialNumber: String(b.serialNumber ?? '').trim(),
        trackingType,
        quantityTotal: qtyTotal,
        quantityAvailable: qtyTotal,
        status: 'available',
        categoryId: b.categoryId ? Number(b.categoryId) : null,
        locationId: b.locationId ? Number(b.locationId) : null,
        assetModelId: b.assetModelId ? Number(b.assetModelId) : null,
        photoUrl: String(b.photoUrl ?? ''),
        description: String(b.description ?? ''),
        purchasePrice: b.purchasePrice ? Number(b.purchasePrice) : null,
        purchaseDate: String(b.purchaseDate ?? ''),
        customFields: typeof b.customFields === 'object' && b.customFields ? b.customFields : {},
        tagIds: Array.isArray(b.tagIds) ? b.tagIds.map(Number) : [],
      })
      .returning();

    if (trackingType === 'quantity') {
      await db.insert(stockMovements).values({
        workspaceId: wid,
        assetId: created.id,
        movementType: 'initial',
        quantityDelta: qtyTotal,
        quantityAfter: qtyTotal,
        note: 'Stok awal saat aset ditambahkan',
        performedByName: ctx.member.displayName,
      });
    }

    await logActivity({
      workspaceId: wid,
      entityType: 'asset',
      entityId: created.id,
      action: 'created',
      summary: `Aset "${created.name}" (${created.assetTag}) ditambahkan.`,
      actorName: ctx.member.displayName,
      actorUserId: user.id,
    });

    res.status(201).json(created);
  } catch (error) {
    console.error('Create asset error:', error);
    res.status(500).json({ error: 'Gagal menambahkan aset.' });
  }
});

operationsRouter.patch('/workspaces/:wid/assets/:id', async (req: AuthRequest, res) => {
  try {
    const wid = Number(req.params.wid);
    const id = Number(req.params.id);
    const user = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
    const ctx = await getWorkspaceContext(wid, user.id);
    if (!ctx) return void res.status(403).json({ error: 'Bukan anggota workspace.' });
    const perm = assertPermission(ctx.member.role, 'edit_asset', ctx.workspace.allowManagerAssetEdit);
    if (!perm.allowed) return void res.status(403).json({ error: perm.message });

    const [existing] = await db
      .select()
      .from(assets)
      .where(and(eq(assets.id, id), eq(assets.workspaceId, wid)))
      .limit(1);
    if (!existing) return void res.status(404).json({ error: 'Aset tidak ditemukan.' });

    const b = req.body ?? {};
    const [updated] = await db
      .update(assets)
      .set({
        name: typeof b.name === 'string' && b.name.trim() ? b.name.trim() : existing.name,
        serialNumber: typeof b.serialNumber === 'string' ? b.serialNumber.trim() : existing.serialNumber,
        status: typeof b.status === 'string' ? b.status : existing.status,
        categoryId: b.categoryId !== undefined ? (b.categoryId ? Number(b.categoryId) : null) : existing.categoryId,
        locationId: b.locationId !== undefined ? (b.locationId ? Number(b.locationId) : null) : existing.locationId,
        assetModelId: b.assetModelId !== undefined ? (b.assetModelId ? Number(b.assetModelId) : null) : existing.assetModelId,
        photoUrl: typeof b.photoUrl === 'string' ? b.photoUrl : existing.photoUrl,
        description: typeof b.description === 'string' ? b.description : existing.description,
        purchasePrice: b.purchasePrice !== undefined ? (b.purchasePrice ? Number(b.purchasePrice) : null) : existing.purchasePrice,
        purchaseDate: typeof b.purchaseDate === 'string' ? b.purchaseDate : existing.purchaseDate,
        customFields: typeof b.customFields === 'object' && b.customFields ? b.customFields : existing.customFields,
        tagIds: Array.isArray(b.tagIds) ? b.tagIds.map(Number) : existing.tagIds,
        updatedAt: new Date(),
      })
      .where(eq(assets.id, id))
      .returning();

    await logActivity({
      workspaceId: wid,
      entityType: 'asset',
      entityId: updated.id,
      action: 'updated',
      summary: `Data aset "${updated.name}" diperbarui.`,
      actorName: ctx.member.displayName,
      actorUserId: user.id,
    });

    res.json(updated);
  } catch (error) {
    console.error('Update asset error:', error);
    res.status(500).json({ error: 'Gagal memperbarui aset.' });
  }
});

operationsRouter.delete('/workspaces/:wid/assets/:id', async (req: AuthRequest, res) => {
  try {
    const wid = Number(req.params.wid);
    const id = Number(req.params.id);
    const user = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
    const ctx = await getWorkspaceContext(wid, user.id);
    if (!ctx) return void res.status(403).json({ error: 'Bukan anggota workspace.' });
    const perm = assertPermission(ctx.member.role, 'delete_asset', ctx.workspace.allowManagerAssetEdit);
    if (!perm.allowed) return void res.status(403).json({ error: perm.message });

    const [existing] = await db
      .select()
      .from(assets)
      .where(and(eq(assets.id, id), eq(assets.workspaceId, wid)))
      .limit(1);
    if (!existing) return void res.status(404).json({ error: 'Aset tidak ditemukan.' });

    await db.delete(assets).where(eq(assets.id, id));
    await logActivity({
      workspaceId: wid,
      entityType: 'asset',
      entityId: id,
      action: 'deleted',
      summary: `Aset "${existing.name}" (${existing.assetTag}) dihapus.`,
      actorName: ctx.member.displayName,
      actorUserId: user.id,
    });
    res.json({ ok: true });
  } catch (error) {
    console.error('Delete asset error:', error);
    res.status(500).json({ error: 'Gagal menghapus aset.' });
  }
});

// Bulk CSV Import (F1)
operationsRouter.post('/workspaces/:wid/assets/import', async (req: AuthRequest, res) => {
  try {
    const wid = Number(req.params.wid);
    const user = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
    const ctx = await getWorkspaceContext(wid, user.id);
    if (!ctx) return void res.status(403).json({ error: 'Bukan anggota workspace.' });
    const perm = assertPermission(ctx.member.role, 'create_asset', ctx.workspace.allowManagerAssetEdit);
    if (!perm.allowed) return void res.status(403).json({ error: perm.message });

    const rows = Array.isArray(req.body?.rows) ? req.body.rows : [];
    if (rows.length === 0) return void res.status(400).json({ error: 'Data CSV kosong.' });

    const existingCats = await db.select().from(categories).where(eq(categories.workspaceId, wid));
    const existingLocs = await db.select().from(locations).where(eq(locations.workspaceId, wid));

    const createdAssets = [];
    for (const row of rows.slice(0, 200)) {
      const name = String(row.name ?? '').trim();
      if (!name) continue;

      let categoryId: number | null = null;
      if (row.category) {
        const catName = String(row.category).trim();
        const found = existingCats.find((c) => c.name.toLowerCase() === catName.toLowerCase());
        if (found) categoryId = found.id;
        else {
          const [newCat] = await db.insert(categories).values({ workspaceId: wid, name: catName }).returning();
          existingCats.push(newCat);
          categoryId = newCat.id;
        }
      }

      let locationId: number | null = null;
      if (row.location) {
        const locName = String(row.location).trim();
        const found = existingLocs.find((l) => l.name.toLowerCase() === locName.toLowerCase());
        if (found) locationId = found.id;
        else {
          const [newLoc] = await db.insert(locations).values({ workspaceId: wid, name: locName }).returning();
          existingLocs.push(newLoc);
          locationId = newLoc.id;
        }
      }

      const trackingType = row.trackingType === 'quantity' ? 'quantity' : 'individual';
      const qtyTotal = trackingType === 'quantity' ? Math.max(1, Number(row.quantityTotal ?? 1)) : 1;

      const [asset] = await db
        .insert(assets)
        .values({
          workspaceId: wid,
          name,
          assetTag: String(row.assetTag ?? '').trim().toUpperCase() || generateTag('SHF'),
          serialNumber: String(row.serialNumber ?? '').trim(),
          trackingType,
          quantityTotal: qtyTotal,
          quantityAvailable: qtyTotal,
          status: 'available',
          categoryId,
          locationId,
          description: String(row.description ?? ''),
        })
        .returning();

      if (trackingType === 'quantity') {
        await db.insert(stockMovements).values({
          workspaceId: wid,
          assetId: asset.id,
          movementType: 'initial',
          quantityDelta: qtyTotal,
          quantityAfter: qtyTotal,
          note: 'Impor massal CSV',
          performedByName: ctx.member.displayName,
        });
      }
      createdAssets.push(asset);
    }

    await logActivity({
      workspaceId: wid,
      entityType: 'asset',
      entityId: wid,
      action: 'imported',
      summary: `${createdAssets.length} aset diimpor dari file CSV.`,
      actorName: ctx.member.displayName,
      actorUserId: user.id,
    });

    res.status(201).json({ importedCount: createdAssets.length, assets: createdAssets });
  } catch (error) {
    console.error('Import CSV error:', error);
    res.status(500).json({ error: 'Gagal mengimpor data CSV.' });
  }
});

// Bulk Actions (F1 / §6.2)
operationsRouter.post('/workspaces/:wid/assets/bulk', async (req: AuthRequest, res) => {
  try {
    const wid = Number(req.params.wid);
    const user = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
    const ctx = await getWorkspaceContext(wid, user.id);
    if (!ctx) return void res.status(403).json({ error: 'Bukan anggota workspace.' });

    const assetIds = Array.isArray(req.body?.assetIds) ? req.body.assetIds.map(Number) : [];
    const action = String(req.body?.action ?? '');
    if (assetIds.length === 0) return void res.status(400).json({ error: 'Pilih minimal satu aset.' });

    if (action === 'delete') {
      const perm = assertPermission(ctx.member.role, 'delete_asset', ctx.workspace.allowManagerAssetEdit);
      if (!perm.allowed) return void res.status(403).json({ error: perm.message });
      await db.delete(assets).where(and(eq(assets.workspaceId, wid), inArray(assets.id, assetIds)));
      await logActivity({
        workspaceId: wid,
        entityType: 'asset',
        entityId: wid,
        action: 'bulk_deleted',
        summary: `${assetIds.length} aset dihapus secara massal.`,
        actorName: ctx.member.displayName,
        actorUserId: user.id,
      });
      res.json({ ok: true });
      return;
    }

    const perm = assertPermission(ctx.member.role, 'edit_asset', ctx.workspace.allowManagerAssetEdit);
    if (!perm.allowed) return void res.status(403).json({ error: perm.message });

    if (action === 'move_location') {
      const locationId = req.body?.locationId ? Number(req.body.locationId) : null;
      await db
        .update(assets)
        .set({ locationId, updatedAt: new Date() })
        .where(and(eq(assets.workspaceId, wid), inArray(assets.id, assetIds)));
      await logActivity({
        workspaceId: wid,
        entityType: 'asset',
        entityId: wid,
        action: 'bulk_moved',
        summary: `${assetIds.length} aset dipindahkan lokasinya.`,
        actorName: ctx.member.displayName,
        actorUserId: user.id,
      });
      res.json({ ok: true });
      return;
    }

    if (action === 'set_status') {
      const status = String(req.body?.status ?? 'available');
      await db
        .update(assets)
        .set({ status, updatedAt: new Date() })
        .where(and(eq(assets.workspaceId, wid), inArray(assets.id, assetIds)));
      res.json({ ok: true });
      return;
    }

    res.status(400).json({ error: 'Aksi massal tidak dikenal.' });
  } catch (error) {
    console.error('Bulk asset action error:', error);
    res.status(500).json({ error: 'Gagal menjalankan aksi massal.' });
  }
});

// Custody Handover (F3)
operationsRouter.post('/workspaces/:wid/assets/:id/custody', async (req: AuthRequest, res) => {
  try {
    const wid = Number(req.params.wid);
    const id = Number(req.params.id);
    const user = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
    const ctx = await getWorkspaceContext(wid, user.id);
    if (!ctx) return void res.status(403).json({ error: 'Bukan anggota workspace.' });

    const [asset] = await db
      .select()
      .from(assets)
      .where(and(eq(assets.id, id), eq(assets.workspaceId, wid)))
      .limit(1);
    if (!asset) return void res.status(404).json({ error: 'Aset tidak ditemukan.' });

    const action = req.body?.action === 'release' ? 'release' : 'assign';
    const canManageAll = assertPermission(ctx.member.role, 'manage_all_custody', ctx.workspace.allowManagerAssetEdit).allowed;
    const canSelf = assertPermission(ctx.member.role, 'self_custody', ctx.workspace.allowManagerAssetEdit).allowed;

    if (!canManageAll && !canSelf) {
      return void res.status(403).json({ error: 'Peran Base tidak diizinkan memegang atau menyerahkan custody.' });
    }

    if (action === 'assign') {
      const targetMemberId = Number(req.body?.memberId ?? ctx.member.id);
      if (!canManageAll && targetMemberId !== ctx.member.id) {
        return void res.status(403).json({ error: 'Peran Self service hanya dapat mengambil custody untuk dirinya sendiri.' });
      }
      if (asset.status === 'in_custody') {
        return void res.status(409).json({ error: 'Aset sedang berada dalam custody anggota lain.' });
      }

      const [targetMember] = await db
        .select()
        .from(workspaceMembers)
        .where(and(eq(workspaceMembers.id, targetMemberId), eq(workspaceMembers.workspaceId, wid)))
        .limit(1);
      if (!targetMember) return void res.status(404).json({ error: 'Pemegang tidak ditemukan.' });

      const [updated] = await db
        .update(assets)
        .set({
          status: 'in_custody',
          custodyMemberId: targetMember.id,
          custodySince: new Date(),
          quantityAvailable: asset.trackingType === 'individual' ? 0 : asset.quantityAvailable,
          updatedAt: new Date(),
        })
        .where(eq(assets.id, id))
        .returning();

      await logActivity({
        workspaceId: wid,
        entityType: 'custody',
        entityId: asset.id,
        action: 'assigned',
        summary: `Serah terima "${asset.name}" kepada ${targetMember.displayName}.`,
        actorName: ctx.member.displayName,
        actorUserId: user.id,
      });
      res.json(updated);
      return;
    }

    // release custody
    if (!canManageAll && asset.custodyMemberId !== ctx.member.id) {
      return void res.status(403).json({ error: 'Anda hanya dapat melepaskan custody barang yang Anda pegang.' });
    }

    const [updated] = await db
      .update(assets)
      .set({
        status: 'available',
        custodyMemberId: null,
        custodySince: null,
        quantityAvailable: asset.trackingType === 'individual' ? 1 : asset.quantityAvailable,
        updatedAt: new Date(),
      })
      .where(eq(assets.id, id))
      .returning();

    await logActivity({
      workspaceId: wid,
      entityType: 'custody',
      entityId: asset.id,
      action: 'released',
      summary: `Custody "${asset.name}" dilepaskan; status kembali Available.`,
      actorName: ctx.member.displayName,
      actorUserId: user.id,
    });
    res.json(updated);
  } catch (error) {
    console.error('Custody error:', error);
    res.status(500).json({ error: 'Gagal memproses serah terima.' });
  }
});

// Stock Movement for Quantity-Tracked Assets (§3)
operationsRouter.post('/workspaces/:wid/assets/:id/stock', async (req: AuthRequest, res) => {
  try {
    const wid = Number(req.params.wid);
    const id = Number(req.params.id);
    const user = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
    const ctx = await getWorkspaceContext(wid, user.id);
    if (!ctx) return void res.status(403).json({ error: 'Bukan anggota workspace.' });

    const perm = assertPermission(ctx.member.role, 'edit_asset', ctx.workspace.allowManagerAssetEdit);
    const canCustody = assertPermission(ctx.member.role, 'manage_all_custody', ctx.workspace.allowManagerAssetEdit).allowed;
    if (!perm.allowed && !canCustody) {
      return void res.status(403).json({ error: 'Anda tidak memiliki izin mengubah pergerakan stok.' });
    }

    const [asset] = await db
      .select()
      .from(assets)
      .where(and(eq(assets.id, id), eq(assets.workspaceId, wid)))
      .limit(1);
    if (!asset) return void res.status(404).json({ error: 'Aset tidak ditemukan.' });
    if (asset.trackingType !== 'quantity') {
      return void res.status(400).json({ error: 'Pergerakan stok hanya berlaku untuk aset bertipe kuantitas.' });
    }

    const movementType = String(req.body?.movementType ?? 'adjustment');
    const qty = Math.abs(Number(req.body?.quantity ?? 0));
    const note = String(req.body?.note ?? '').trim();

    let nextTotal = asset.quantityTotal;
    let nextAvailable = asset.quantityAvailable;
    let delta = 0;

    switch (movementType) {
      case 'initial':
      case 'restock':
        delta = qty;
        nextTotal += qty;
        nextAvailable += qty;
        break;
      case 'checkout':
        if (qty > nextAvailable) return void res.status(400).json({ error: 'Jumlah keluar melebihi stok tersedia.' });
        delta = -qty;
        nextAvailable -= qty;
        break;
      case 'return':
        delta = qty;
        nextAvailable = Math.min(nextTotal, nextAvailable + qty);
        break;
      case 'lost':
      case 'damaged':
      case 'consumable':
        delta = -qty;
        nextTotal = Math.max(0, nextTotal - qty);
        nextAvailable = Math.max(0, Math.min(nextTotal, nextAvailable - qty));
        break;
      case 'transfer':
        delta = 0;
        break;
      case 'adjustment': {
        const signed = Number(req.body?.signedDelta ?? qty);
        delta = signed;
        nextTotal = Math.max(0, nextTotal + signed);
        nextAvailable = Math.max(0, Math.min(nextTotal, nextAvailable + signed));
        break;
      }
      default:
        return void res.status(400).json({ error: 'Jenis pergerakan stok tidak valid.' });
    }

    const [updatedAsset] = await db
      .update(assets)
      .set({
        quantityTotal: nextTotal,
        quantityAvailable: nextAvailable,
        locationId: movementType === 'transfer' && req.body?.newLocationId ? Number(req.body.newLocationId) : asset.locationId,
        updatedAt: new Date(),
      })
      .where(eq(assets.id, id))
      .returning();

    const [movement] = await db
      .insert(stockMovements)
      .values({
        workspaceId: wid,
        assetId: id,
        movementType,
        quantityDelta: delta,
        quantityAfter: nextAvailable,
        note,
        performedByName: ctx.member.displayName,
      })
      .returning();

    await logActivity({
      workspaceId: wid,
      entityType: 'asset',
      entityId: id,
      action: `stock_${movementType}`,
      summary: `Stok "${asset.name}" (${movementType}): ${delta >= 0 ? `+${delta}` : delta}, tersedia ${nextAvailable}/${nextTotal}.`,
      actorName: ctx.member.displayName,
      actorUserId: user.id,
    });

    res.json({ asset: updatedAsset, movement });
  } catch (error) {
    console.error('Stock movement error:', error);
    res.status(500).json({ error: 'Gagal mencatat pergerakan stok.' });
  }
});

// ---------------- KITS ----------------
operationsRouter.post('/workspaces/:wid/kits', async (req: AuthRequest, res) => {
  try {
    const wid = Number(req.params.wid);
    const user = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
    const ctx = await getWorkspaceContext(wid, user.id);
    if (!ctx) return void res.status(403).json({ error: 'Bukan anggota workspace.' });
    const perm = assertPermission(ctx.member.role, 'create_asset', ctx.workspace.allowManagerAssetEdit);
    if (!perm.allowed) return void res.status(403).json({ error: perm.message });

    const name = String(req.body?.name ?? '').trim();
    if (!name) return void res.status(400).json({ error: 'Nama kit wajib diisi.' });
    const itemsInput = Array.isArray(req.body?.items) ? req.body.items : [];

    const [kit] = await db
      .insert(kits)
      .values({
        workspaceId: wid,
        name,
        kitTag: String(req.body?.kitTag ?? '').trim().toUpperCase() || generateTag('KIT'),
        description: String(req.body?.description ?? ''),
        locationId: req.body?.locationId ? Number(req.body.locationId) : null,
      })
      .returning();

    const insertedItems = [];
    for (const item of itemsInput) {
      if (!item.assetId) continue;
      const [ki] = await db
        .insert(kitItems)
        .values({
          kitId: kit.id,
          assetId: Number(item.assetId),
          quantity: Math.max(1, Number(item.quantity ?? 1)),
        })
        .returning();
      insertedItems.push(ki);
    }

    await logActivity({
      workspaceId: wid,
      entityType: 'kit',
      entityId: kit.id,
      action: 'created',
      summary: `Kit "${kit.name}" (${kit.kitTag}) dibuat dengan ${insertedItems.length} item.`,
      actorName: ctx.member.displayName,
      actorUserId: user.id,
    });

    res.status(201).json({ ...kit, items: insertedItems });
  } catch (error) {
    console.error('Create kit error:', error);
    res.status(500).json({ error: 'Gagal membuat kit.' });
  }
});

operationsRouter.delete('/workspaces/:wid/kits/:id', async (req: AuthRequest, res) => {
  try {
    const wid = Number(req.params.wid);
    const id = Number(req.params.id);
    const user = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
    const ctx = await getWorkspaceContext(wid, user.id);
    if (!ctx) return void res.status(403).json({ error: 'Bukan anggota workspace.' });
    const perm = assertPermission(ctx.member.role, 'delete_asset', ctx.workspace.allowManagerAssetEdit);
    if (!perm.allowed) return void res.status(403).json({ error: perm.message });

    await db.delete(kits).where(and(eq(kits.id, id), eq(kits.workspaceId, wid)));
    res.json({ ok: true });
  } catch (error) {
    console.error('Delete kit error:', error);
    res.status(500).json({ error: 'Gagal menghapus kit.' });
  }
});

operationsRouter.post('/workspaces/:wid/kits/:id/custody', async (req: AuthRequest, res) => {
  try {
    const wid = Number(req.params.wid);
    const id = Number(req.params.id);
    const user = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
    const ctx = await getWorkspaceContext(wid, user.id);
    if (!ctx) return void res.status(403).json({ error: 'Bukan anggota workspace.' });

    const [kit] = await db.select().from(kits).where(and(eq(kits.id, id), eq(kits.workspaceId, wid))).limit(1);
    if (!kit) return void res.status(404).json({ error: 'Kit tidak ditemukan.' });

    const action = req.body?.action === 'release' ? 'release' : 'assign';
    const canManageAll = assertPermission(ctx.member.role, 'manage_all_custody', ctx.workspace.allowManagerAssetEdit).allowed;
    const canSelf = assertPermission(ctx.member.role, 'self_custody', ctx.workspace.allowManagerAssetEdit).allowed;
    if (!canManageAll && !canSelf) {
      return void res.status(403).json({ error: 'Peran Base tidak diizinkan memegang custody kit.' });
    }

    if (action === 'assign') {
      const targetMemberId = Number(req.body?.memberId ?? ctx.member.id);
      if (!canManageAll && targetMemberId !== ctx.member.id) {
        return void res.status(403).json({ error: 'Peran Self service hanya dapat mengambil kit untuk diri sendiri.' });
      }
      const [targetMember] = await db
        .select()
        .from(workspaceMembers)
        .where(and(eq(workspaceMembers.id, targetMemberId), eq(workspaceMembers.workspaceId, wid)))
        .limit(1);
      if (!targetMember) return void res.status(404).json({ error: 'Pemegang tidak ditemukan.' });

      const [updated] = await db
        .update(kits)
        .set({ status: 'in_custody', custodyMemberId: targetMember.id, custodySince: new Date() })
        .where(eq(kits.id, id))
        .returning();

      await logActivity({
        workspaceId: wid,
        entityType: 'kit',
        entityId: id,
        action: 'custody_assigned',
        summary: `Serah terima kit "${kit.name}" kepada ${targetMember.displayName}.`,
        actorName: ctx.member.displayName,
        actorUserId: user.id,
      });
      res.json(updated);
      return;
    }

    const [updated] = await db
      .update(kits)
      .set({ status: 'available', custodyMemberId: null, custodySince: null })
      .where(eq(kits.id, id))
      .returning();

    await logActivity({
      workspaceId: wid,
      entityType: 'kit',
      entityId: id,
      action: 'custody_released',
      summary: `Custody kit "${kit.name}" dilepaskan; status kembali Available.`,
      actorName: ctx.member.displayName,
      actorUserId: user.id,
    });
    res.json(updated);
  } catch (error) {
    console.error('Kit custody error:', error);
    res.status(500).json({ error: 'Gagal memproses serah terima kit.' });
  }
});

// ---------------- BOOKINGS (F4 & F5) ----------------
async function checkBookingConflicts(params: {
  workspaceId: number;
  bookingId: number;
  startDate: Date;
  endDate: Date;
}): Promise<string | null> {
  const targetItems = await db
    .select()
    .from(bookingItems)
    .where(eq(bookingItems.bookingId, params.bookingId));

  if (targetItems.length === 0) return 'Booking harus memiliki minimal 1 aset atau kit sebelum di-reserve.';

  const activeBookings = await db
    .select()
    .from(bookings)
    .where(
      and(
        eq(bookings.workspaceId, params.workspaceId),
        inArray(bookings.status, ['reserved', 'ongoing', 'overdue']),
      ),
    );

  const overlapping = activeBookings.filter(
    (b) =>
      b.id !== params.bookingId &&
      new Date(b.startDate) < params.endDate &&
      new Date(b.endDate) > params.startDate,
  );

  if (overlapping.length === 0) return null;

  const overlapIds = overlapping.map((b) => b.id);
  const overlapItems = await db
    .select()
    .from(bookingItems)
    .where(inArray(bookingItems.bookingId, overlapIds));

  const workspaceAssets = await db.select().from(assets).where(eq(assets.workspaceId, params.workspaceId));
  const workspaceKits = await db.select().from(kits).where(eq(kits.workspaceId, params.workspaceId));

  for (const item of targetItems) {
    if (item.itemType === 'kit' && item.kitId) {
      const conflictItem = overlapItems.find((oi) => oi.itemType === 'kit' && oi.kitId === item.kitId);
      if (conflictItem) {
        const bookingTitle = overlapping.find((b) => b.id === conflictItem.bookingId)?.title ?? 'Booking lain';
        const kitName = workspaceKits.find((k) => k.id === item.kitId)?.name ?? 'Kit';
        return `Bentrok jadwal: "${kitName}" sudah dipesan pada "${bookingTitle}".`;
      }
    }

    if (item.itemType === 'asset' && item.assetId) {
      const asset = workspaceAssets.find((a) => a.id === item.assetId);
      if (!asset) continue;

      if (asset.trackingType === 'individual') {
        const conflictItem = overlapItems.find((oi) => oi.itemType === 'asset' && oi.assetId === asset.id);
        if (conflictItem) {
          const bookingTitle = overlapping.find((b) => b.id === conflictItem.bookingId)?.title ?? 'Booking lain';
          return `Bentrok jadwal (F4): Aset satuan "${asset.name}" sudah terpakai pada "${bookingTitle}".`;
        }
      } else {
        const reservedQty = overlapItems
          .filter((oi) => oi.itemType === 'asset' && oi.assetId === asset.id)
          .reduce((sum, oi) => sum + oi.quantityRequested, 0);
        if (reservedQty + item.quantityRequested > asset.quantityTotal) {
          return `Stok tidak mencukupi pada rentang tanggal tersebut untuk "${asset.name}" (tersisa ${Math.max(0, asset.quantityTotal - reservedQty)}).`;
        }
      }
    }
  }

  return null;
}

operationsRouter.post('/workspaces/:wid/bookings', async (req: AuthRequest, res) => {
  try {
    const wid = Number(req.params.wid);
    const user = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
    const ctx = await getWorkspaceContext(wid, user.id);
    if (!ctx) return void res.status(403).json({ error: 'Bukan anggota workspace.' });
    const perm = assertPermission(ctx.member.role, 'create_booking', ctx.workspace.allowManagerAssetEdit);
    if (!perm.allowed) return void res.status(403).json({ error: perm.message });

    const b = req.body ?? {};
    const title = String(b.title ?? '').trim();
    const startDate = new Date(b.startDate);
    const endDate = new Date(b.endDate);
    if (!title || Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime()) || endDate <= startDate) {
      return void res.status(400).json({ error: 'Judul dan rentang tanggal booking harus valid.' });
    }

    const canManageAll = assertPermission(ctx.member.role, 'manage_all_bookings', ctx.workspace.allowManagerAssetEdit).allowed;
    const responsibleMemberId = canManageAll && b.responsibleMemberId ? Number(b.responsibleMemberId) : ctx.member.id;

    const [created] = await db
      .insert(bookings)
      .values({
        workspaceId: wid,
        title,
        status: 'draft',
        approvalStatus: 'not_required',
        responsibleMemberId,
        createdByUserId: user.id,
        startDate,
        endDate,
        notes: String(b.notes ?? ''),
      })
      .returning();

    const itemsInput = Array.isArray(b.items) ? b.items : [];
    const createdItems = [];
    for (const item of itemsInput) {
      const itemType = item.itemType === 'kit' ? 'kit' : 'asset';
      const [bi] = await db
        .insert(bookingItems)
        .values({
          bookingId: created.id,
          itemType,
          assetId: itemType === 'asset' ? Number(item.assetId) : null,
          kitId: itemType === 'kit' ? Number(item.kitId) : null,
          quantityRequested: Math.max(1, Number(item.quantityRequested ?? 1)),
        })
        .returning();
      createdItems.push(bi);
    }

    if (b.reserveNow) {
      const conflict = await checkBookingConflicts({ workspaceId: wid, bookingId: created.id, startDate, endDate });
      if (conflict) {
        await db.delete(bookings).where(eq(bookings.id, created.id));
        return void res.status(409).json({ error: conflict });
      }
      const needsApproval = ctx.workspace.requireBookingApproval || ctx.member.role === 'base';
      const [reserved] = await db
        .update(bookings)
        .set({
          status: 'reserved',
          approvalStatus: needsApproval ? 'pending' : 'not_required',
          updatedAt: new Date(),
        })
        .where(eq(bookings.id, created.id))
        .returning();

      await logActivity({
        workspaceId: wid,
        entityType: 'booking',
        entityId: created.id,
        action: 'reserved',
        summary: `Booking "${created.title}" dikunci (Reserved).`,
        actorName: ctx.member.displayName,
        actorUserId: user.id,
      });
      res.status(201).json({ ...reserved, items: createdItems });
      return;
    }

    await logActivity({
      workspaceId: wid,
      entityType: 'booking',
      entityId: created.id,
      action: 'created',
      summary: `Draft booking "${created.title}" dibuat.`,
      actorName: ctx.member.displayName,
      actorUserId: user.id,
    });

    res.status(201).json({ ...created, items: createdItems });
  } catch (error) {
    console.error('Create booking error:', error);
    res.status(500).json({ error: 'Gagal membuat booking.' });
  }
});

operationsRouter.post('/workspaces/:wid/bookings/:id/reserve', async (req: AuthRequest, res) => {
  try {
    const wid = Number(req.params.wid);
    const id = Number(req.params.id);
    const user = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
    const ctx = await getWorkspaceContext(wid, user.id);
    if (!ctx) return void res.status(403).json({ error: 'Bukan anggota workspace.' });

    const [booking] = await db
      .select()
      .from(bookings)
      .where(and(eq(bookings.id, id), eq(bookings.workspaceId, wid)))
      .limit(1);
    if (!booking) return void res.status(404).json({ error: 'Booking tidak ditemukan.' });

    const conflict = await checkBookingConflicts({
      workspaceId: wid,
      bookingId: booking.id,
      startDate: new Date(booking.startDate),
      endDate: new Date(booking.endDate),
    });
    if (conflict) return void res.status(409).json({ error: conflict });

    const needsApproval = ctx.workspace.requireBookingApproval || ctx.member.role === 'base';
    const [updated] = await db
      .update(bookings)
      .set({
        status: 'reserved',
        approvalStatus: needsApproval ? 'pending' : 'not_required',
        updatedAt: new Date(),
      })
      .where(eq(bookings.id, id))
      .returning();

    await logActivity({
      workspaceId: wid,
      entityType: 'booking',
      entityId: id,
      action: 'reserved',
      summary: `Booking "${booking.title}" berhasil di-reserve.`,
      actorName: ctx.member.displayName,
      actorUserId: user.id,
    });
    res.json(updated);
  } catch (error) {
    console.error('Reserve booking error:', error);
    res.status(500).json({ error: 'Gagal melakukan reserve booking.' });
  }
});

operationsRouter.post('/workspaces/:wid/bookings/:id/approve', async (req: AuthRequest, res) => {
  try {
    const wid = Number(req.params.wid);
    const id = Number(req.params.id);
    const user = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
    const ctx = await getWorkspaceContext(wid, user.id);
    if (!ctx) return void res.status(403).json({ error: 'Bukan anggota workspace.' });
    const perm = assertPermission(ctx.member.role, 'manage_all_bookings', ctx.workspace.allowManagerAssetEdit);
    if (!perm.allowed) return void res.status(403).json({ error: perm.message });

    const decision = req.body?.decision === 'rejected' ? 'rejected' : 'approved';
    const [updated] = await db
      .update(bookings)
      .set({
        approvalStatus: decision,
        status: decision === 'rejected' ? 'cancelled' : 'reserved',
        updatedAt: new Date(),
      })
      .where(and(eq(bookings.id, id), eq(bookings.workspaceId, wid)))
      .returning();

    await logActivity({
      workspaceId: wid,
      entityType: 'booking',
      entityId: id,
      action: decision,
      summary: `Permintaan booking "${updated.title}" ${decision === 'approved' ? 'disetujui' : 'ditolak'}.`,
      actorName: ctx.member.displayName,
      actorUserId: user.id,
    });
    res.json(updated);
  } catch (error) {
    console.error('Approve booking error:', error);
    res.status(500).json({ error: 'Gagal memproses persetujuan booking.' });
  }
});

operationsRouter.post('/workspaces/:wid/bookings/:id/checkout', async (req: AuthRequest, res) => {
  try {
    const wid = Number(req.params.wid);
    const id = Number(req.params.id);
    const user = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
    const ctx = await getWorkspaceContext(wid, user.id);
    if (!ctx) return void res.status(403).json({ error: 'Bukan anggota workspace.' });

    const [booking] = await db
      .select()
      .from(bookings)
      .where(and(eq(bookings.id, id), eq(bookings.workspaceId, wid)))
      .limit(1);
    if (!booking) return void res.status(404).json({ error: 'Booking tidak ditemukan.' });

    const canManageAll = assertPermission(ctx.member.role, 'manage_all_bookings', ctx.workspace.allowManagerAssetEdit).allowed;
    const canSelfCheckout = assertPermission(ctx.member.role, 'checkout_self_booking', ctx.workspace.allowManagerAssetEdit).allowed;
    if (!canManageAll && (!canSelfCheckout || booking.responsibleMemberId !== ctx.member.id)) {
      return void res.status(403).json({ error: 'Anda tidak memiliki izin check out untuk booking ini.' });
    }
    if (booking.approvalStatus === 'pending' || booking.approvalStatus === 'rejected') {
      return void res.status(400).json({ error: 'Booking belum mendapat persetujuan Manager/Admin.' });
    }

    const items = await db.select().from(bookingItems).where(eq(bookingItems.bookingId, id));
    for (const item of items) {
      await db
        .update(bookingItems)
        .set({ quantityCheckedOut: item.quantityRequested })
        .where(eq(bookingItems.id, item.id));
    }

    const [updated] = await db
      .update(bookings)
      .set({ status: 'ongoing', updatedAt: new Date() })
      .where(eq(bookings.id, id))
      .returning();

    await logActivity({
      workspaceId: wid,
      entityType: 'booking',
      entityId: id,
      action: 'checkout',
      summary: `Check out dilakukan untuk booking "${booking.title}".`,
      actorName: ctx.member.displayName,
      actorUserId: user.id,
    });
    res.json(updated);
  } catch (error) {
    console.error('Checkout error:', error);
    res.status(500).json({ error: 'Gagal melakukan check out.' });
  }
});

// Partial or Full Check-in (F5)
operationsRouter.post('/workspaces/:wid/bookings/:id/checkin', async (req: AuthRequest, res) => {
  try {
    const wid = Number(req.params.wid);
    const id = Number(req.params.id);
    const user = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
    const ctx = await getWorkspaceContext(wid, user.id);
    if (!ctx) return void res.status(403).json({ error: 'Bukan anggota workspace.' });

    const [booking] = await db
      .select()
      .from(bookings)
      .where(and(eq(bookings.id, id), eq(bookings.workspaceId, wid)))
      .limit(1);
    if (!booking) return void res.status(404).json({ error: 'Booking tidak ditemukan.' });

    const canManageAll = assertPermission(ctx.member.role, 'manage_all_bookings', ctx.workspace.allowManagerAssetEdit).allowed;
    const canSelfCheckout = assertPermission(ctx.member.role, 'checkout_self_booking', ctx.workspace.allowManagerAssetEdit).allowed;
    if (!canManageAll && (!canSelfCheckout || booking.responsibleMemberId !== ctx.member.id)) {
      return void res.status(403).json({ error: 'Anda tidak memiliki izin check in untuk booking ini.' });
    }

    const currentItems = await db.select().from(bookingItems).where(eq(bookingItems.bookingId, id));
    const returnsInput: Array<{ bookingItemId: number; returnQty: number }> = Array.isArray(req.body?.items)
      ? req.body.items
      : currentItems.map((ci) => ({
          bookingItemId: ci.id,
          returnQty: ci.quantityCheckedOut - ci.quantityCheckedIn,
        }));

    let returnedNowTotal = 0;
    for (const r of returnsInput) {
      const target = currentItems.find((ci) => ci.id === Number(r.bookingItemId));
      if (!target) continue;
      const addQty = Math.max(0, Number(r.returnQty ?? 0));
      if (addQty === 0) continue;
      const nextCheckedIn = Math.min(target.quantityCheckedOut, target.quantityCheckedIn + addQty);
      returnedNowTotal += nextCheckedIn - target.quantityCheckedIn;
      await db
        .update(bookingItems)
        .set({ quantityCheckedIn: nextCheckedIn })
        .where(eq(bookingItems.id, target.id));
    }

    const refreshedItems = await db.select().from(bookingItems).where(eq(bookingItems.bookingId, id));
    const allReturned = refreshedItems.every((it) => it.quantityCheckedIn >= it.quantityCheckedOut);

    const nextStatus = allReturned
      ? 'complete'
      : new Date(booking.endDate) < new Date()
        ? 'overdue'
        : 'ongoing';

    const [updated] = await db
      .update(bookings)
      .set({ status: nextStatus, updatedAt: new Date() })
      .where(eq(bookings.id, id))
      .returning();

    await logActivity({
      workspaceId: wid,
      entityType: 'booking',
      entityId: id,
      action: allReturned ? 'checkin_complete' : 'checkin_partial',
      summary: allReturned
        ? `Semua barang booking "${booking.title}" telah kembali (Complete).`
        : `Check in sebagian (${returnedNowTotal} unit) pada booking "${booking.title}". Sisa barang masih dipinjam.`,
      actorName: ctx.member.displayName,
      actorUserId: user.id,
    });

    res.json({ ...updated, items: refreshedItems });
  } catch (error) {
    console.error('Checkin error:', error);
    res.status(500).json({ error: 'Gagal melakukan check in.' });
  }
});

operationsRouter.post('/workspaces/:wid/bookings/:id/extend', async (req: AuthRequest, res) => {
  try {
    const wid = Number(req.params.wid);
    const id = Number(req.params.id);
    const user = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
    const ctx = await getWorkspaceContext(wid, user.id);
    if (!ctx) return void res.status(403).json({ error: 'Bukan anggota workspace.' });

    const [booking] = await db.select().from(bookings).where(and(eq(bookings.id, id), eq(bookings.workspaceId, wid))).limit(1);
    if (!booking) return void res.status(404).json({ error: 'Booking tidak ditemukan.' });

    const newEnd = new Date(req.body?.endDate);
    if (Number.isNaN(newEnd.getTime()) || newEnd <= new Date(booking.startDate)) {
      return void res.status(400).json({ error: 'Tanggal selesai baru tidak valid.' });
    }

    const conflict = await checkBookingConflicts({
      workspaceId: wid,
      bookingId: booking.id,
      startDate: new Date(booking.startDate),
      endDate: newEnd,
    });
    if (conflict) return void res.status(409).json({ error: conflict });

    const nextStatus = booking.status === 'overdue' && newEnd > new Date() ? 'ongoing' : booking.status;
    const [updated] = await db
      .update(bookings)
      .set({ endDate: newEnd, status: nextStatus, updatedAt: new Date() })
      .where(eq(bookings.id, id))
      .returning();

    await logActivity({
      workspaceId: wid,
      entityType: 'booking',
      entityId: id,
      action: 'extended',
      summary: `Booking "${booking.title}" diperpanjang hingga ${newEnd.toLocaleDateString('id-ID')}.`,
      actorName: ctx.member.displayName,
      actorUserId: user.id,
    });
    res.json(updated);
  } catch (error) {
    console.error('Extend booking error:', error);
    res.status(500).json({ error: 'Gagal memperpanjang booking.' });
  }
});

operationsRouter.post('/workspaces/:wid/bookings/:id/duplicate', async (req: AuthRequest, res) => {
  try {
    const wid = Number(req.params.wid);
    const id = Number(req.params.id);
    const user = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
    const ctx = await getWorkspaceContext(wid, user.id);
    if (!ctx) return void res.status(403).json({ error: 'Bukan anggota workspace.' });

    const [booking] = await db.select().from(bookings).where(and(eq(bookings.id, id), eq(bookings.workspaceId, wid))).limit(1);
    if (!booking) return void res.status(404).json({ error: 'Booking tidak ditemukan.' });

    const items = await db.select().from(bookingItems).where(eq(bookingItems.bookingId, id));
    const [copy] = await db
      .insert(bookings)
      .values({
        workspaceId: wid,
        title: `${booking.title} (Salinan)`,
        status: 'draft',
        approvalStatus: 'not_required',
        responsibleMemberId: booking.responsibleMemberId,
        createdByUserId: user.id,
        startDate: booking.startDate,
        endDate: booking.endDate,
        notes: booking.notes,
      })
      .returning();

    const copiedItems = [];
    for (const it of items) {
      const [ci] = await db
        .insert(bookingItems)
        .values({
          bookingId: copy.id,
          itemType: it.itemType,
          assetId: it.assetId,
          kitId: it.kitId,
          quantityRequested: it.quantityRequested,
        })
        .returning();
      copiedItems.push(ci);
    }

    res.status(201).json({ ...copy, items: copiedItems });
  } catch (error) {
    console.error('Duplicate booking error:', error);
    res.status(500).json({ error: 'Gagal menduplikasi booking.' });
  }
});

operationsRouter.post('/workspaces/:wid/bookings/:id/status', async (req: AuthRequest, res) => {
  try {
    const wid = Number(req.params.wid);
    const id = Number(req.params.id);
    const user = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
    const ctx = await getWorkspaceContext(wid, user.id);
    if (!ctx) return void res.status(403).json({ error: 'Bukan anggota workspace.' });

    const status = String(req.body?.status ?? '');
    if (!['archived', 'cancelled'].includes(status)) {
      return void res.status(400).json({ error: 'Status tujuan tidak valid.' });
    }

    const [updated] = await db
      .update(bookings)
      .set({ status, updatedAt: new Date() })
      .where(and(eq(bookings.id, id), eq(bookings.workspaceId, wid)))
      .returning();

    await logActivity({
      workspaceId: wid,
      entityType: 'booking',
      entityId: id,
      action: status,
      summary: `Booking "${updated.title}" diubah statusnya menjadi ${status}.`,
      actorName: ctx.member.displayName,
      actorUserId: user.id,
    });
    res.json(updated);
  } catch (error) {
    console.error('Update booking status error:', error);
    res.status(500).json({ error: 'Gagal memperbarui status booking.' });
  }
});

// ---------------- AUDITS (F6) ----------------
operationsRouter.post('/workspaces/:wid/audits', async (req: AuthRequest, res) => {
  try {
    const wid = Number(req.params.wid);
    const user = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
    const ctx = await getWorkspaceContext(wid, user.id);
    if (!ctx) return void res.status(403).json({ error: 'Bukan anggota workspace.' });
    const perm = assertPermission(ctx.member.role, 'manage_audits', ctx.workspace.allowManagerAssetEdit);
    if (!perm.allowed) return void res.status(403).json({ error: perm.message });

    const b = req.body ?? {};
    const title = String(b.title ?? '').trim();
    if (!title) return void res.status(400).json({ error: 'Judul audit wajib diisi.' });

    const locationId = b.locationId ? Number(b.locationId) : null;
    const categoryId = b.categoryId ? Number(b.categoryId) : null;

    const [audit] = await db
      .insert(audits)
      .values({
        workspaceId: wid,
        title,
        status: b.startImmediately ? 'active' : 'pending',
        assigneeMemberId: b.assigneeMemberId ? Number(b.assigneeMemberId) : ctx.member.id,
        locationId,
        categoryId,
        notes: String(b.notes ?? ''),
        startedAt: b.startImmediately ? new Date() : null,
      })
      .returning();

    const allAssets = await db.select().from(assets).where(eq(assets.workspaceId, wid));
    const scopedAssets = allAssets.filter((a) => {
      if (locationId && a.locationId !== locationId) return false;
      if (categoryId && a.categoryId !== categoryId) return false;
      return true;
    });

    const createdItems = [];
    for (const a of scopedAssets) {
      const [ai] = await db
        .insert(auditItems)
        .values({ auditId: audit.id, assetId: a.id, scanStatus: 'pending' })
        .returning();
      createdItems.push(ai);
    }

    await logActivity({
      workspaceId: wid,
      entityType: 'audit',
      entityId: audit.id,
      action: 'created',
      summary: `Audit "${audit.title}" dibuat (${createdItems.length} aset dalam cakupan).`,
      actorName: ctx.member.displayName,
      actorUserId: user.id,
    });
    res.status(201).json({ ...audit, items: createdItems });
  } catch (error) {
    console.error('Create audit error:', error);
    res.status(500).json({ error: 'Gagal membuat audit.' });
  }
});

operationsRouter.post('/workspaces/:wid/audits/:id/scan', async (req: AuthRequest, res) => {
  try {
    const wid = Number(req.params.wid);
    const id = Number(req.params.id);
    const user = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
    const ctx = await getWorkspaceContext(wid, user.id);
    if (!ctx) return void res.status(403).json({ error: 'Bukan anggota workspace.' });
    const perm = assertPermission(ctx.member.role, 'manage_audits', ctx.workspace.allowManagerAssetEdit);
    if (!perm.allowed) return void res.status(403).json({ error: perm.message });

    const [audit] = await db.select().from(audits).where(and(eq(audits.id, id), eq(audits.workspaceId, wid))).limit(1);
    if (!audit) return void res.status(404).json({ error: 'Audit tidak ditemukan.' });

    if (audit.status === 'pending') {
      await db.update(audits).set({ status: 'active', startedAt: new Date() }).where(eq(audits.id, id));
    }

    let assetId = req.body?.assetId ? Number(req.body.assetId) : null;
    if (!assetId && req.body?.code) {
      const code = String(req.body.code).split('/').pop()?.trim().toUpperCase() || '';
      const wsAssets = await db.select().from(assets).where(eq(assets.workspaceId, wid));
      const matched = wsAssets.find((a) => a.assetTag.toUpperCase() === code || (a.serialNumber && a.serialNumber.toUpperCase() === code));
      if (!matched) return void res.status(404).json({ error: `Aset dengan kode "${code}" tidak ditemukan.` });
      assetId = matched.id;
    }

    if (!assetId) return void res.status(400).json({ error: 'Aset atau kode QR wajib diisi.' });

    const items = await db.select().from(auditItems).where(eq(auditItems.auditId, id));
    const existingItem = items.find((it) => it.assetId === assetId);
    const requestedStatus = String(req.body?.scanStatus ?? 'found');
    const note = String(req.body?.note ?? '');

    if (existingItem) {
      const [updated] = await db
        .update(auditItems)
        .set({ scanStatus: requestedStatus, note, scannedAt: new Date() })
        .where(eq(auditItems.id, existingItem.id))
        .returning();
      res.json(updated);
      return;
    }

    // Out-of-scope asset scanned -> mark Unexpected (F6)!
    const [unexpected] = await db
      .insert(auditItems)
      .values({
        auditId: id,
        assetId,
        scanStatus: 'unexpected',
        note: note || 'Ditemukan di luar cakupan audit',
        scannedAt: new Date(),
      })
      .returning();
    res.json(unexpected);
  } catch (error) {
    console.error('Audit scan error:', error);
    res.status(500).json({ error: 'Gagal mencatat pemindaian audit.' });
  }
});

operationsRouter.post('/workspaces/:wid/audits/:id/status', async (req: AuthRequest, res) => {
  try {
    const wid = Number(req.params.wid);
    const id = Number(req.params.id);
    const user = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
    const ctx = await getWorkspaceContext(wid, user.id);
    if (!ctx) return void res.status(403).json({ error: 'Bukan anggota workspace.' });
    const perm = assertPermission(ctx.member.role, 'manage_audits', ctx.workspace.allowManagerAssetEdit);
    if (!perm.allowed) return void res.status(403).json({ error: perm.message });

    const status = String(req.body?.status ?? '');
    if (!['active', 'completed', 'cancelled', 'archived'].includes(status)) {
      return void res.status(400).json({ error: 'Status audit tidak valid.' });
    }

    const updateData: Partial<typeof audits.$inferInsert> = { status };
    if (status === 'active') updateData.startedAt = new Date();
    if (status === 'completed') updateData.completedAt = new Date();
    if (typeof req.body?.notes === 'string') updateData.notes = req.body.notes;

    const [updated] = await db
      .update(audits)
      .set(updateData)
      .where(and(eq(audits.id, id), eq(audits.workspaceId, wid)))
      .returning();

    await logActivity({
      workspaceId: wid,
      entityType: 'audit',
      entityId: id,
      action: status,
      summary: `Audit "${updated.title}" berstatus ${status}.`,
      actorName: ctx.member.displayName,
      actorUserId: user.id,
    });
    res.json(updated);
  } catch (error) {
    console.error('Audit status error:', error);
    res.status(500).json({ error: 'Gagal memperbarui status audit.' });
  }
});

// ---------------- REMINDERS & ISSUES ----------------
operationsRouter.post('/workspaces/:wid/reminders', async (req: AuthRequest, res) => {
  try {
    const wid = Number(req.params.wid);
    const user = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
    const ctx = await getWorkspaceContext(wid, user.id);
    if (!ctx) return void res.status(403).json({ error: 'Bukan anggota workspace.' });
    const perm = assertPermission(ctx.member.role, 'manage_reminders_issues', ctx.workspace.allowManagerAssetEdit);
    if (!perm.allowed) return void res.status(403).json({ error: perm.message });

    const title = String(req.body?.title ?? '').trim();
    const dueDate = String(req.body?.dueDate ?? '').trim();
    if (!title || !dueDate) return void res.status(400).json({ error: 'Judul dan tanggal jatuh tempo wajib diisi.' });

    const [created] = await db
      .insert(reminders)
      .values({
        workspaceId: wid,
        assetId: req.body?.assetId ? Number(req.body.assetId) : null,
        title,
        dueDate,
        assignedMemberId: req.body?.assignedMemberId ? Number(req.body.assignedMemberId) : ctx.member.id,
        notes: String(req.body?.notes ?? ''),
      })
      .returning();

    await logActivity({
      workspaceId: wid,
      entityType: 'reminder',
      entityId: created.id,
      action: 'created',
      summary: `Pengingat "${created.title}" dijadwalkan untuk ${created.dueDate}.`,
      actorName: ctx.member.displayName,
      actorUserId: user.id,
    });
    res.status(201).json(created);
  } catch (error) {
    console.error('Create reminder error:', error);
    res.status(500).json({ error: 'Gagal membuat pengingat.' });
  }
});

operationsRouter.patch('/workspaces/:wid/reminders/:id', async (req: AuthRequest, res) => {
  try {
    const wid = Number(req.params.wid);
    const id = Number(req.params.id);
    const user = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
    const ctx = await getWorkspaceContext(wid, user.id);
    if (!ctx) return void res.status(403).json({ error: 'Bukan anggota workspace.' });
    const perm = assertPermission(ctx.member.role, 'manage_reminders_issues', ctx.workspace.allowManagerAssetEdit);
    if (!perm.allowed) return void res.status(403).json({ error: perm.message });

    const [updated] = await db
      .update(reminders)
      .set({ status: String(req.body?.status ?? 'completed') })
      .where(and(eq(reminders.id, id), eq(reminders.workspaceId, wid)))
      .returning();
    res.json(updated);
  } catch (error) {
    console.error('Update reminder error:', error);
    res.status(500).json({ error: 'Gagal memperbarui pengingat.' });
  }
});

operationsRouter.delete('/workspaces/:wid/reminders/:id', async (req: AuthRequest, res) => {
  try {
    const wid = Number(req.params.wid);
    const id = Number(req.params.id);
    const user = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
    const ctx = await getWorkspaceContext(wid, user.id);
    if (!ctx) return void res.status(403).json({ error: 'Bukan anggota workspace.' });
    const perm = assertPermission(ctx.member.role, 'manage_reminders_issues', ctx.workspace.allowManagerAssetEdit);
    if (!perm.allowed) return void res.status(403).json({ error: perm.message });

    await db.delete(reminders).where(and(eq(reminders.id, id), eq(reminders.workspaceId, wid)));
    res.json({ ok: true });
  } catch (error) {
    console.error('Delete reminder error:', error);
    res.status(500).json({ error: 'Gagal menghapus pengingat.' });
  }
});

operationsRouter.post('/workspaces/:wid/issues', async (req: AuthRequest, res) => {
  try {
    const wid = Number(req.params.wid);
    const user = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
    const ctx = await getWorkspaceContext(wid, user.id);
    if (!ctx) return void res.status(403).json({ error: 'Bukan anggota workspace.' });
    const perm = assertPermission(ctx.member.role, 'report_issue', ctx.workspace.allowManagerAssetEdit);
    if (!perm.allowed) return void res.status(403).json({ error: perm.message });

    const assetId = Number(req.body?.assetId);
    const title = String(req.body?.title ?? '').trim();
    if (!assetId || !title) return void res.status(400).json({ error: 'Aset dan judul masalah wajib diisi.' });

    const [created] = await db
      .insert(issues)
      .values({
        workspaceId: wid,
        assetId,
        reportedByMemberId: ctx.member.id,
        title,
        description: String(req.body?.description ?? ''),
        severity: String(req.body?.severity ?? 'medium'),
        status: 'open',
      })
      .returning();

    await logActivity({
      workspaceId: wid,
      entityType: 'issue',
      entityId: created.id,
      action: 'reported',
      summary: `Kendala "${created.title}" dilaporkan (${created.severity}).`,
      actorName: ctx.member.displayName,
      actorUserId: user.id,
    });
    res.status(201).json(created);
  } catch (error) {
    console.error('Create issue error:', error);
    res.status(500).json({ error: 'Gagal melaporkan kendala.' });
  }
});

operationsRouter.patch('/workspaces/:wid/issues/:id', async (req: AuthRequest, res) => {
  try {
    const wid = Number(req.params.wid);
    const id = Number(req.params.id);
    const user = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
    const ctx = await getWorkspaceContext(wid, user.id);
    if (!ctx) return void res.status(403).json({ error: 'Bukan anggota workspace.' });
    const perm = assertPermission(ctx.member.role, 'manage_reminders_issues', ctx.workspace.allowManagerAssetEdit);
    if (!perm.allowed) return void res.status(403).json({ error: perm.message });

    const status = String(req.body?.status ?? 'resolved');
    const [updated] = await db
      .update(issues)
      .set({
        status,
        resolvedAt: status === 'resolved' ? new Date() : null,
      })
      .where(and(eq(issues.id, id), eq(issues.workspaceId, wid)))
      .returning();

    await logActivity({
      workspaceId: wid,
      entityType: 'issue',
      entityId: id,
      action: status,
      summary: `Status kendala "${updated.title}" diubah menjadi ${status}.`,
      actorName: ctx.member.displayName,
      actorUserId: user.id,
    });
    res.json(updated);
  } catch (error) {
    console.error('Update issue error:', error);
    res.status(500).json({ error: 'Gagal memperbarui kendala.' });
  }
});
