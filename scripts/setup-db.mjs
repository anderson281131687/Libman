import pg from 'pg';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const { Client } = pg;
// Schema/seed work should use Neon's direct (unpooled) connection when available.
const connectionString = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
if (!connectionString) {
  console.error('DATABASE_URL is missing. Add your Neon connection string to .env.local.');
  process.exit(1);
}

const client = new Client({
  connectionString,
  ssl: { rejectUnauthorized: true },
  connectionTimeoutMillis: 15000
});

try {
  await client.connect();
  console.log('Connected to the configured PostgreSQL database.');

  const schema = await readFile(resolve('db/schema.postgres.sql'), 'utf8');
  await client.query('BEGIN');
  try {
    await client.query(schema);
    await client.query('COMMIT');
    console.log('Database tables and indexes are ready.');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  }

  await client.query(`CREATE TABLE IF NOT EXISTS \"_HavenSetup\" (\"Setup_Key\" TEXT PRIMARY KEY, \"Completed_At\" TIMESTAMPTZ NOT NULL DEFAULT NOW())`);
  const marker = await client.query('SELECT 1 FROM \"_HavenSetup\" WHERE \"Setup_Key\" = $1', ['initial-seed-v1']);
  if (marker.rowCount) {
    console.log('Sample data was already imported; skipping it to avoid duplicates.');
  } else {
    const seed = await readFile(resolve('db/seed.postgres.sql'), 'utf8');
    await client.query('BEGIN');
    try {
      await client.query(seed);
      await client.query('INSERT INTO \"_HavenSetup\" (\"Setup_Key\") VALUES ($1)', ['initial-seed-v1']);
      await client.query('COMMIT');
      console.log('Sample library data imported successfully.');
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    }
  }

  const counts = await client.query(`SELECT 'Members' AS label, COUNT(*)::int AS total FROM \"Member\" UNION ALL SELECT 'Books', COUNT(*)::int FROM \"Book\" UNION ALL SELECT 'Copies', COUNT(*)::int FROM \"BookCopy\" ORDER BY label`);
  for (const row of counts.rows) console.log(`${row.label}: ${row.total}`);
} catch (error) {
  console.error('Database setup failed:', error.message);
  process.exitCode = 1;
} finally {
  await client.end().catch(() => {});
}
