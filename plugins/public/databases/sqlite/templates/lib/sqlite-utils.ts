import { prisma } from './prisma';
import fs from 'fs';
import path from 'path';

/**
 * SQLite-specific utilities
 */

/**
 * Get database file path from connection string
 */
export function getDatabasePath(): string {
  const url = process.env.DATABASE_URL || '';
  // file:./prisma/dev.db -> ./prisma/dev.db
  return url.replace('file:', '');
}

/**
 * Get database file size in bytes
 */
export function getDatabaseSize(): number {
  const dbPath = getDatabasePath();
  if (fs.existsSync(dbPath)) {
    return fs.statSync(dbPath).size;
  }
  return 0;
}

/**
 * Get database file size formatted
 */
export function getDatabaseSizeFormatted(): string {
  const bytes = getDatabaseSize();
  if (bytes === 0) return '0 B';

  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));

  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

/**
 * Vacuum database to reclaim space
 * Should be called periodically after many deletes
 */
export async function vacuumDatabase(): Promise<void> {
  await prisma.$executeRawUnsafe('VACUUM');
}

/**
 * Analyze database to update query planner statistics
 */
export async function analyzeDatabase(): Promise<void> {
  await prisma.$executeRawUnsafe('ANALYZE');
}

/**
 * Check database integrity
 */
export async function checkIntegrity(): Promise<{ ok: boolean; errors: string[] }> {
  const result =
    await prisma.$queryRawUnsafe<{ integrity_check: string }[]>('PRAGMA integrity_check');

  const errors = result.map(r => r.integrity_check).filter(r => r !== 'ok');

  return {
    ok: errors.length === 0,
    errors
  };
}

/**
 * Get table statistics
 */
export async function getTableStats(): Promise<{ name: string; rowCount: number }[]> {
  const tables = await prisma.$queryRawUnsafe<{ name: string }[]>(
    "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_prisma_%'"
  );

  const stats = [];
  for (const table of tables) {
    const count = await prisma.$queryRawUnsafe<{ count: bigint }[]>(
      `SELECT COUNT(*) as count FROM "${table.name}"`
    );
    stats.push({
      name: table.name,
      rowCount: Number(count[0]?.count || 0)
    });
  }

  return stats;
}

/**
 * Export database to SQL file
 */
export async function exportToSql(outputPath: string): Promise<void> {
  const dbPath = getDatabasePath();

  // Read all tables and their data
  const tables = await prisma.$queryRawUnsafe<{ name: string; sql: string }[]>(
    "SELECT name, sql FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_prisma_%'"
  );

  let sqlDump = '-- SQLite database dump\n';
  sqlDump += `-- Generated at: ${new Date().toISOString()}\n\n`;

  for (const table of tables) {
    sqlDump += `-- Table: ${table.name}\n`;
    sqlDump += `${table.sql};\n\n`;

    const rows = await prisma.$queryRawUnsafe(`SELECT * FROM "${table.name}"`);
    for (const row of rows as any[]) {
      const columns = Object.keys(row).join(', ');
      const values = Object.values(row)
        .map(v => (typeof v === 'string' ? `'${v.replace(/'/g, "''")}'` : v))
        .join(', ');
      sqlDump += `INSERT INTO "${table.name}" (${columns}) VALUES (${values});\n`;
    }
    sqlDump += '\n';
  }

  fs.writeFileSync(outputPath, sqlDump);
}

/**
 * Create database backup
 */
export async function createBackup(backupDir: string = './backups'): Promise<string> {
  const dbPath = getDatabasePath();

  if (!fs.existsSync(backupDir)) {
    fs.mkdirSync(backupDir, { recursive: true });
  }

  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backupPath = path.join(backupDir, `backup-${timestamp}.db`);

  // Copy database file
  fs.copyFileSync(dbPath, backupPath);

  return backupPath;
}

/**
 * Restore from backup
 */
export async function restoreFromBackup(backupPath: string): Promise<void> {
  const dbPath = getDatabasePath();

  if (!fs.existsSync(backupPath)) {
    throw new Error(`Backup file not found: ${backupPath}`);
  }

  // Disconnect prisma before restoring
  await prisma.$disconnect();

  // Copy backup over current database
  fs.copyFileSync(backupPath, dbPath);
}

/**
 * Enable Write-Ahead Logging (WAL) mode for better concurrency
 */
export async function enableWalMode(): Promise<void> {
  await prisma.$executeRawUnsafe('PRAGMA journal_mode=WAL');
}

/**
 * Get current journal mode
 */
export async function getJournalMode(): Promise<string> {
  const result = await prisma.$queryRawUnsafe<{ journal_mode: string }[]>('PRAGMA journal_mode');
  return result[0]?.journal_mode || 'unknown';
}
