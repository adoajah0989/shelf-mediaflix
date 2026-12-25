import type { ActivityLog } from './types';

export type ActivityCategoryKey =
  | 'asset'
  | 'stock'
  | 'custody'
  | 'kit'
  | 'booking'
  | 'audit'
  | 'reminder'
  | 'issue'
  | 'team'
  | 'workspace'
  | 'other';

export const ACTIVITY_CATEGORY_ORDER: ActivityCategoryKey[] = [
  'asset',
  'stock',
  'custody',
  'kit',
  'booking',
  'audit',
  'reminder',
  'issue',
  'team',
  'workspace',
  'other',
];

/**
 * Maps a raw activity log (entityType + action) to a stable UI category so
 * different kinds of events never get mixed in the same group.
 */
export function getActivityCategory(
  log: Pick<ActivityLog, 'entityType' | 'action'>,
): ActivityCategoryKey {
  const entityType = (log.entityType ?? '').toLowerCase();
  const action = (log.action ?? '').toLowerCase();

  switch (entityType) {
    case 'asset':
      // Stock movements are logged against the asset entity with a stock_* action.
      if (action.startsWith('stock_')) return 'stock';
      return 'asset';
    case 'stock':
    case 'stock_movement':
    case 'stockmovement':
      return 'stock';
    case 'custody':
      return 'custody';
    case 'kit':
      return 'kit';
    case 'booking':
      return 'booking';
    case 'audit':
      return 'audit';
    case 'reminder':
      return 'reminder';
    case 'issue':
      return 'issue';
    case 'member':
    case 'team':
    case 'user':
      return 'team';
    case 'workspace':
    case 'category':
    case 'tag':
    case 'location':
    case 'assetmodel':
    case 'asset_model':
    case 'customfield':
    case 'custom_field':
      return 'workspace';
    default:
      return 'other';
  }
}
