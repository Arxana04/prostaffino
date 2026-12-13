import type pg from 'pg';
import { expect, it, vi } from 'vitest';
import { withTransaction } from '../src/db/transaction.js';

it.each([false, true])('rolls back incomplete work and discards a connection when rollback fails (%s)', async rollbackFails => {
  const failure = new Error('Synthetic database failure');
  const transaction = {
    query: vi.fn(async (sql: string) => {
      if (sql === 'ROLLBACK' && rollbackFails) throw new Error('Connection lost');
    }),
    release: vi.fn(),
  };
  const pool = { connect: async () => transaction } as unknown as pg.Pool;
  await expect(withTransaction(pool, async db => {
    await db.query('synthetic write');
    throw failure;
  })).rejects.toBe(failure);
  expect(transaction.query.mock.calls).toEqual([['BEGIN'], ['synthetic write'], ['ROLLBACK']]);
  expect(transaction.release).toHaveBeenCalledWith(rollbackFails);
});
