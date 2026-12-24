export type WorkspaceRole = 'owner' | 'administrator' | 'manager' | 'self_service' | 'base';

export type MemberType = 'registered' | 'invited' | 'non_registered';

export type TrackingType = 'individual' | 'quantity';

export type AssetStatus = 'available' | 'in_custody' | 'maintenance' | 'retired';

export type StockMovementType =
  | 'initial'
  | 'restock'
  | 'checkout'
  | 'return'
  | 'transfer'
  | 'adjustment'
  | 'lost'
  | 'damaged'
  | 'consumable';

export type CustomFieldType =
  | 'text'
  | 'select'
  | 'boolean'
  | 'date'
  | 'long_text'
  | 'currency'
  | 'number';

export type BookingStatus =
  | 'draft'
  | 'reserved'
  | 'ongoing'
  | 'overdue'
  | 'complete'
  | 'archived'
  | 'cancelled';

export type BookingApprovalStatus = 'not_required' | 'pending' | 'approved' | 'rejected';

export type AuditStatus = 'pending' | 'active' | 'completed' | 'cancelled' | 'archived';

export type AuditScanStatus = 'pending' | 'found' | 'missing' | 'unexpected';

export type IssueSeverity = 'low' | 'medium' | 'high' | 'critical';
export type IssueStatus = 'open' | 'in_progress' | 'resolved';
export type ReminderStatus = 'open' | 'completed' | 'dismissed';

export interface UserProfile {
  id: number;
  uid: string;
  email: string;
  name: string;
  avatarUrl: string | null;
}

export interface Workspace {
  id: number;
  name: string;
  slug: string;
  description: string | null;
  allowManagerAssetEdit: boolean;
  requireBookingApproval: boolean;
  defaultCurrency: string;
  ownerUserId: number;
  createdAt: string;
}

export interface WorkspaceSummary extends Workspace {
  role: WorkspaceRole;
  memberId: number;
}

export interface WorkspaceMember {
  id: number;
  workspaceId: number;
  userId: number | null;
  email: string | null;
  displayName: string;
  role: WorkspaceRole;
  memberType: MemberType;
  department: string | null;
  createdAt: string;
}

export interface Category {
  id: number;
  workspaceId: number;
  name: string;
  description: string | null;
  color: string;
}

export interface Tag {
  id: number;
  workspaceId: number;
  name: string;
  color: string;
}

export interface Location {
  id: number;
  workspaceId: number;
  name: string;
  address: string | null;
  notes: string | null;
}

export interface AssetModel {
  id: number;
  workspaceId: number;
  name: string;
  manufacturer: string | null;
  modelNumber: string | null;
  categoryId: number | null;
  notes: string | null;
}

export interface CustomFieldDefinition {
  id: number;
  workspaceId: number;
  name: string;
  fieldType: CustomFieldType;
  options: string[];
  required: boolean;
}

export interface Asset {
  id: number;
  workspaceId: number;
  name: string;
  assetTag: string;
  serialNumber: string | null;
  trackingType: TrackingType;
  quantityTotal: number;
  quantityAvailable: number;
  status: AssetStatus;
  custodyMemberId: number | null;
  custodySince: string | null;
  categoryId: number | null;
  locationId: number | null;
  assetModelId: number | null;
  photoUrl: string | null;
  description: string | null;
  purchasePrice: number | null;
  purchaseDate: string | null;
  customFields: Record<string, string | number | boolean>;
  tagIds: number[];
  createdAt: string;
  updatedAt: string;
}

export interface StockMovement {
  id: number;
  workspaceId: number;
  assetId: number;
  movementType: StockMovementType;
  quantityDelta: number;
  quantityAfter: number;
  note: string | null;
  performedByName: string | null;
  createdAt: string;
}

export interface KitItem {
  id: number;
  kitId: number;
  assetId: number;
  quantity: number;
}

export interface Kit {
  id: number;
  workspaceId: number;
  name: string;
  kitTag: string;
  description: string | null;
  locationId: number | null;
  status: 'available' | 'in_custody';
  custodyMemberId: number | null;
  custodySince: string | null;
  createdAt: string;
  items: KitItem[];
}

export interface BookingItem {
  id: number;
  bookingId: number;
  itemType: 'asset' | 'kit';
  assetId: number | null;
  kitId: number | null;
  quantityRequested: number;
  quantityCheckedOut: number;
  quantityCheckedIn: number;
}

export interface Booking {
  id: number;
  workspaceId: number;
  title: string;
  status: BookingStatus;
  approvalStatus: BookingApprovalStatus;
  responsibleMemberId: number;
  createdByUserId: number;
  startDate: string;
  endDate: string;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
  items: BookingItem[];
}

export interface AuditItem {
  id: number;
  auditId: number;
  assetId: number;
  scanStatus: AuditScanStatus;
  note: string | null;
  scannedAt: string | null;
}

export interface Audit {
  id: number;
  workspaceId: number;
  title: string;
  status: AuditStatus;
  assigneeMemberId: number | null;
  locationId: number | null;
  categoryId: number | null;
  notes: string | null;
  startedAt: string | null;
  completedAt: string | null;
  createdAt: string;
  items: AuditItem[];
}

export interface Reminder {
  id: number;
  workspaceId: number;
  assetId: number | null;
  title: string;
  dueDate: string;
  status: ReminderStatus;
  assignedMemberId: number | null;
  notes: string | null;
  createdAt: string;
}

export interface Issue {
  id: number;
  workspaceId: number;
  assetId: number;
  reportedByMemberId: number | null;
  title: string;
  description: string | null;
  severity: IssueSeverity;
  status: IssueStatus;
  createdAt: string;
  resolvedAt: string | null;
}

export interface ActivityLog {
  id: number;
  workspaceId: number;
  entityType: string;
  entityId: number;
  action: string;
  summary: string;
  actorName: string;
  actorUserId: number | null;
  createdAt: string;
}

export interface WorkspaceBootstrap {
  workspace: Workspace;
  currentMember: WorkspaceMember;
  members: WorkspaceMember[];
  categories: Category[];
  tags: Tag[];
  locations: Location[];
  assetModels: AssetModel[];
  customFields: CustomFieldDefinition[];
  assets: Asset[];
  stockMovements: StockMovement[];
  kits: Kit[];
  bookings: Booking[];
  audits: Audit[];
  reminders: Reminder[];
  issues: Issue[];
  activityLogs: ActivityLog[];
}

export type PermissionAction =
  | 'manage_workspace'
  | 'transfer_ownership'
  | 'manage_team'
  | 'manage_catalog'
  | 'create_asset'
  | 'edit_asset'
  | 'delete_asset'
  | 'manage_all_custody'
  | 'self_custody'
  | 'manage_all_bookings'
  | 'create_booking'
  | 'checkout_self_booking'
  | 'manage_audits'
  | 'manage_reminders_issues'
  | 'report_issue';

export function canPerform(
  role: WorkspaceRole,
  action: PermissionAction,
  allowManagerAssetEdit = true,
): boolean {
  if (role === 'owner') return true;

  if (role === 'administrator') {
    return action !== 'transfer_ownership';
  }

  if (role === 'manager') {
    switch (action) {
      case 'manage_all_custody':
      case 'self_custody':
      case 'manage_all_bookings':
      case 'create_booking':
      case 'checkout_self_booking':
      case 'manage_audits':
      case 'manage_reminders_issues':
      case 'report_issue':
        return true;
      case 'edit_asset':
        return allowManagerAssetEdit;
      default:
        return false;
    }
  }

  if (role === 'self_service') {
    switch (action) {
      case 'self_custody':
      case 'create_booking':
      case 'checkout_self_booking':
      case 'report_issue':
        return true;
      default:
        return false;
    }
  }

  // base role
  switch (action) {
    case 'create_booking':
    case 'report_issue':
      return true;
    default:
      return false;
  }
}

export const ROLE_LABELS: Record<WorkspaceRole, string> = {
  owner: 'Owner',
  administrator: 'Administrator',
  manager: 'Manager',
  self_service: 'Self service',
  base: 'Base',
};

export const ROLE_DESCRIPTIONS: Record<WorkspaceRole, string> = {
  owner: 'Kontrol penuh atas workspace, pengaturan, tim, aset, dan pemindahan kepemilikan.',
  administrator: 'Mengelola katalog, pengaturan umum, tim, semua booking, dan serah terima.',
  manager: 'Mengurus booking, serah terima, dan audit semua anggota; edit aset sesuai izin Owner.',
  self_service: 'Membuat booking dan mengambil/mengembalikan barang untuk dirinya sendiri.',
  base: 'Mengajukan permintaan booking untuk dirinya dan melaporkan kendala; tidak bisa serah terima.',
};
