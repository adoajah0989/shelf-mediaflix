import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema.ts';

declare global {
  var _postgresPool: Pool | undefined;
}

export const createPool = () => {
  if (!global._postgresPool) {
    global._postgresPool = new Pool({
      host: process.env['SQL_HOST'],
      user: process.env['SQL_USER'],
      password: process.env['SQL_PASSWORD'],
      database: process.env['SQL_DB_NAME'],
      max: 10,
      idleTimeoutMillis: 10000,
      connectionTimeoutMillis: 30000,
      keepAlive: true,
      keepAliveInitialDelayMillis: 10000,
    });

    global._postgresPool.on('error', (err) => {
      console.error('Unexpected error on idle SQL pool client:', err);
    });
  }
  return global._postgresPool;
};

const pool = createPool();
export const db = drizzle(pool, { schema });

export function isTransientDbError(error: unknown): boolean {
  let current: unknown = error;
  for (let depth = 0; depth < 6 && current; depth++) {
    if (typeof current === 'object') {
      const errObj = current as { code?: string; message?: string; cause?: unknown };
      const code = errObj.code ?? '';
      const msg = errObj.message ?? '';
      if (
        ['ECONNRESET', 'EPIPE', 'ETIMEDOUT', 'ECONNREFUSED', '57P01', '57P02', '57P03', '08001', '08006'].includes(
          code,
        ) ||
        /Connection terminated unexpectedly|terminating connection|ECONNRESET|socket hang up/i.test(msg)
      ) {
        return true;
      }
      current = errObj.cause;
    } else {
      break;
    }
  }
  return false;
}
