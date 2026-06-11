#!/usr/bin/env npx ts-node
/**
 * Database backup script for {{PROJECT_NAME}}
 *
 * Usage:
 *   npx ts-node scripts/backup-db.ts
 *   npx ts-node scripts/backup-db.ts --restore backups/backup-2024-01-01.db
 */

import {
  createBackup,
  restoreFromBackup,
  getDatabaseSizeFormatted,
  checkIntegrity
} from '../lib/sqlite-utils';

async function main() {
  const args = process.argv.slice(2);

  if (args[0] === '--restore' && args[1]) {
    console.log(`Restoring from: ${args[1]}`);
    await restoreFromBackup(args[1]);
    console.log('Restore completed!');
    return;
  }

  if (args[0] === '--check') {
    console.log('Checking database integrity...');
    const { ok, errors } = await checkIntegrity();
    if (ok) {
      console.log('Database integrity: OK');
    } else {
      console.error('Database integrity: FAILED');
      errors.forEach(e => console.error(`  - ${e}`));
      process.exit(1);
    }
    return;
  }

  console.log('Creating database backup...');
  console.log(`Database size: ${getDatabaseSizeFormatted()}`);

  const backupPath = await createBackup();
  console.log(`Backup created: ${backupPath}`);
}

main().catch(console.error);
