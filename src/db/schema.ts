import {
  boolean,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  name: text('name').notNull().default(''),
  avatarUrl: text('avatar_url').default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const workspaces = pgTable('workspaces', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  slug: text('slug').notNull(),
  description: text('description').default(''),
  allowManagerAssetEdit: boolean('allow_manager_asset_edit').default(true).notNull(),
  requireBookingApproval: boolean('require_booking_approval').default(false).notNull(),
  defaultCurrency: text('default_currency').default('IDR').notNull(),
  ownerUserId: integer('owner_user_id')
    .references(() => users.id)
    .notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const workspaceMembers = pgTable('workspace_members', {
  id: serial('id').primaryKey(),
  workspaceId: integer('workspace_id')
    .references(() => workspaces.id, { onDelete: 'cascade' })
    .notNull(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'set null' }),
  email: text('email').default(''),
  displayName: text('display_name').notNull(),
  role: text('role').notNull().default('base'), // owner | administrator | manager | self_service | base
  memberType: text('member_type').notNull().default('registered'), // registered | invited | non_registered
  department: text('department').default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const categories = pgTable('categories', {
  id: serial('id').primaryKey(),
  workspaceId: integer('workspace_id')
    .references(() => workspaces.id, { onDelete: 'cascade' })
    .notNull(),
  name: text('name').notNull(),
  description: text('description').default(''),
  color: text('color').default('#64748B').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const tags = pgTable('tags', {
  id: serial('id').primaryKey(),
  workspaceId: integer('workspace_id')
    .references(() => workspaces.id, { onDelete: 'cascade' })
    .notNull(),
  name: text('name').notNull(),
  color: text('color').default('#64748B').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const locations = pgTable('locations', {
  id: serial('id').primaryKey(),
  workspaceId: integer('workspace_id')
    .references(() => workspaces.id, { onDelete: 'cascade' })
    .notNull(),
  name: text('name').notNull(),
  address: text('address').default(''),
  notes: text('notes').default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const assetModels = pgTable('asset_models', {
  id: serial('id').primaryKey(),
  workspaceId: integer('workspace_id')
    .references(() => workspaces.id, { onDelete: 'cascade' })
    .notNull(),
  name: text('name').notNull(),
  manufacturer: text('manufacturer').default(''),
  modelNumber: text('model_number').default(''),
  categoryId: integer('category_id').references(() => categories.id, {
    onDelete: 'set null',
  }),
  notes: text('notes').default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const customFieldDefinitions = pgTable('custom_field_definitions', {
  id: serial('id').primaryKey(),
  workspaceId: integer('workspace_id')
    .references(() => workspaces.id, { onDelete: 'cascade' })
    .notNull(),
  name: text('name').notNull(),
  fieldType: text('field_type').notNull().default('text'), // text | select | boolean | date | long_text | currency | number
  options: jsonb('options').$type<string[]>().default([]).notNull(),
  required: boolean('required').default(false).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const assets = pgTable('assets', {
  id: serial('id').primaryKey(),
  workspaceId: integer('workspace_id')
    .references(() => workspaces.id, { onDelete: 'cascade' })
    .notNull(),
  name: text('name').notNull(),
  assetTag: text('asset_tag').notNull(),
  serialNumber: text('serial_number').default(''),
  trackingType: text('tracking_type').notNull().default('individual'), // individual | quantity
  quantityTotal: integer('quantity_total').default(1).notNull(),
  quantityAvailable: integer('quantity_available').default(1).notNull(),
  status: text('status').notNull().default('available'), // available | in_custody | maintenance | retired
  custodyMemberId: integer('custody_member_id').references(
    () => workspaceMembers.id,
    { onDelete: 'set null' },
  ),
  custodySince: timestamp('custody_since'),
  categoryId: integer('category_id').references(() => categories.id, {
    onDelete: 'set null',
  }),
  locationId: integer('location_id').references(() => locations.id, {
    onDelete: 'set null',
  }),
  assetModelId: integer('asset_model_id').references(() => assetModels.id, {
    onDelete: 'set null',
  }),
  photoUrl: text('photo_url').default(''),
  description: text('description').default(''),
  purchasePrice: integer('purchase_price'),
  purchaseDate: text('purchase_date').default(''),
  customFields: jsonb('custom_fields')
    .$type<Record<string, string | number | boolean>>()
    .default({})
    .notNull(),
  tagIds: jsonb('tag_ids').$type<number[]>().default([]).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const stockMovements = pgTable('stock_movements', {
  id: serial('id').primaryKey(),
  workspaceId: integer('workspace_id')
    .references(() => workspaces.id, { onDelete: 'cascade' })
    .notNull(),
  assetId: integer('asset_id')
    .references(() => assets.id, { onDelete: 'cascade' })
    .notNull(),
  movementType: text('movement_type').notNull(), // initial | restock | checkout | return | transfer | adjustment | lost | damaged | consumable
  quantityDelta: integer('quantity_delta').notNull(),
  quantityAfter: integer('quantity_after').notNull(),
  note: text('note').default(''),
  performedByName: text('performed_by_name').default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const kits = pgTable('kits', {
  id: serial('id').primaryKey(),
  workspaceId: integer('workspace_id')
    .references(() => workspaces.id, { onDelete: 'cascade' })
    .notNull(),
  name: text('name').notNull(),
  kitTag: text('kit_tag').notNull(),
  description: text('description').default(''),
  locationId: integer('location_id').references(() => locations.id, {
    onDelete: 'set null',
  }),
  status: text('status').notNull().default('available'), // available | in_custody
  custodyMemberId: integer('custody_member_id').references(
    () => workspaceMembers.id,
    { onDelete: 'set null' },
  ),
  custodySince: timestamp('custody_since'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const kitItems = pgTable('kit_items', {
  id: serial('id').primaryKey(),
  kitId: integer('kit_id')
    .references(() => kits.id, { onDelete: 'cascade' })
    .notNull(),
  assetId: integer('asset_id')
    .references(() => assets.id, { onDelete: 'cascade' })
    .notNull(),
  quantity: integer('quantity').default(1).notNull(),
});

export const bookings = pgTable('bookings', {
  id: serial('id').primaryKey(),
  workspaceId: integer('workspace_id')
    .references(() => workspaces.id, { onDelete: 'cascade' })
    .notNull(),
  title: text('title').notNull(),
  status: text('status').notNull().default('draft'), // draft | reserved | ongoing | overdue | complete | archived | cancelled
  approvalStatus: text('approval_status').notNull().default('not_required'), // not_required | pending | approved | rejected
  responsibleMemberId: integer('responsible_member_id')
    .references(() => workspaceMembers.id, { onDelete: 'cascade' })
    .notNull(),
  createdByUserId: integer('created_by_user_id')
    .references(() => users.id)
    .notNull(),
  startDate: timestamp('start_date').notNull(),
  endDate: timestamp('end_date').notNull(),
  notes: text('notes').default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const bookingItems = pgTable('booking_items', {
  id: serial('id').primaryKey(),
  bookingId: integer('booking_id')
    .references(() => bookings.id, { onDelete: 'cascade' })
    .notNull(),
  itemType: text('item_type').notNull().default('asset'), // asset | kit
  assetId: integer('asset_id').references(() => assets.id, {
    onDelete: 'cascade',
  }),
  kitId: integer('kit_id').references(() => kits.id, {
    onDelete: 'cascade',
  }),
  quantityRequested: integer('quantity_requested').default(1).notNull(),
  quantityCheckedOut: integer('quantity_checked_out').default(0).notNull(),
  quantityCheckedIn: integer('quantity_checked_in').default(0).notNull(),
});

export const audits = pgTable('audits', {
  id: serial('id').primaryKey(),
  workspaceId: integer('workspace_id')
    .references(() => workspaces.id, { onDelete: 'cascade' })
    .notNull(),
  title: text('title').notNull(),
  status: text('status').notNull().default('pending'), // pending | active | completed | cancelled | archived
  assigneeMemberId: integer('assignee_member_id').references(
    () => workspaceMembers.id,
    { onDelete: 'set null' },
  ),
  locationId: integer('location_id').references(() => locations.id, {
    onDelete: 'set null',
  }),
  categoryId: integer('category_id').references(() => categories.id, {
    onDelete: 'set null',
  }),
  notes: text('notes').default(''),
  startedAt: timestamp('started_at'),
  completedAt: timestamp('completed_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const auditItems = pgTable('audit_items', {
  id: serial('id').primaryKey(),
  auditId: integer('audit_id')
    .references(() => audits.id, { onDelete: 'cascade' })
    .notNull(),
  assetId: integer('asset_id')
    .references(() => assets.id, { onDelete: 'cascade' })
    .notNull(),
  scanStatus: text('scan_status').notNull().default('pending'), // pending | found | missing | unexpected
  note: text('note').default(''),
  scannedAt: timestamp('scanned_at'),
});

export const reminders = pgTable('reminders', {
  id: serial('id').primaryKey(),
  workspaceId: integer('workspace_id')
    .references(() => workspaces.id, { onDelete: 'cascade' })
    .notNull(),
  assetId: integer('asset_id').references(() => assets.id, {
    onDelete: 'cascade',
  }),
  title: text('title').notNull(),
  dueDate: text('due_date').notNull(),
  status: text('status').notNull().default('open'), // open | completed | dismissed
  assignedMemberId: integer('assigned_member_id').references(
    () => workspaceMembers.id,
    { onDelete: 'set null' },
  ),
  notes: text('notes').default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const issues = pgTable('issues', {
  id: serial('id').primaryKey(),
  workspaceId: integer('workspace_id')
    .references(() => workspaces.id, { onDelete: 'cascade' })
    .notNull(),
  assetId: integer('asset_id')
    .references(() => assets.id, { onDelete: 'cascade' })
    .notNull(),
  reportedByMemberId: integer('reported_by_member_id').references(
    () => workspaceMembers.id,
    { onDelete: 'set null' },
  ),
  title: text('title').notNull(),
  description: text('description').default(''),
  severity: text('severity').notNull().default('medium'), // low | medium | high | critical
  status: text('status').notNull().default('open'), // open | in_progress | resolved
  createdAt: timestamp('created_at').defaultNow().notNull(),
  resolvedAt: timestamp('resolved_at'),
});

export const activityLogs = pgTable('activity_logs', {
  id: serial('id').primaryKey(),
  workspaceId: integer('workspace_id')
    .references(() => workspaces.id, { onDelete: 'cascade' })
    .notNull(),
  entityType: text('entity_type').notNull(), // asset | kit | booking | audit | custody | member | workspace | issue | reminder
  entityId: integer('entity_id').notNull(),
  action: text('action').notNull(),
  summary: text('summary').notNull(),
  actorName: text('actor_name').notNull(),
  actorUserId: integer('actor_user_id').references(() => users.id, {
    onDelete: 'set null',
  }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const workspacesRelations = relations(workspaces, ({ many }) => ({
  members: many(workspaceMembers),
  assets: many(assets),
  kits: many(kits),
  bookings: many(bookings),
  audits: many(audits),
}));
