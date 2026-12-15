import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pkg from 'pg';

const { Pool } = pkg;
const dir = path.dirname(fileURLToPath(import.meta.url));

export const pool = new Pool({ connectionString: process.env.DATABASE_URL });

// Ejecuta fn dentro de una transacción y devuelve su resultado.
export async function tx(fn) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const out = await fn(client);
    await client.query('COMMIT');
    return out;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

export async function migrate() {
  await pool.query(`CREATE TABLE IF NOT EXISTS app_data (id text primary key, data jsonb)`);
  for (const file of ['schema.sql', 'catalogos.sql']) {
    await pool.query(fs.readFileSync(path.join(dir, file), 'utf8'));
  }
}
