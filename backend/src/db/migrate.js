import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { pool } from './pool.js';

// Find the folder where the SQL migration files are stored
const dir = path.join(
    path.dirname(fileURLToPath(import.meta.url)),
    '../../migrations'
);

// Create a table to keep track of migrations that have already been applied
await pool.query(`CREATE TABLE IF NOT EXISTS schema_migrations (
  name TEXT PRIMARY KEY, applied_at TIMESTAMPTZ NOT NULL DEFAULT now())`);

// Get the names of all migrations that have already been applied
const done = new Set(
    (await pool.query('SELECT name FROM schema_migrations')).rows.map(r => r.name)
);

// Read all SQL files from the migrations folder and sort them by filename
for (const file of fs.readdirSync(dir).filter(f => f.endsWith('.sql')).sort()) {

    // Skip this file if it has already been applied
    if (done.has(file)) continue;

    // Get a database connection to run this migration
    const client = await pool.connect();

    try {
        // Start a database transaction
        await client.query('BEGIN');

        // Read and execute the SQL commands inside this migration file
        await client.query(
            fs.readFileSync(path.join(dir, file), 'utf8')
        );

        // Record the migration name so it won't run again
        await client.query(
            'INSERT INTO schema_migrations(name) VALUES ($1)',
            [file]
        );

        // Save the migration changes
        await client.query('COMMIT');

        console.log('applied', file);

    } catch (e) {
        // Undo the changes if the migration fails
        await client.query('ROLLBACK');

        // Display the error and mark the process as failed
        console.error('failed', file, e.message);
        process.exitCode = 1;

        // Stop running the remaining migration files
        break;

    } finally {
        // Release the database connection
        client.release();
    }
}

// Close all database connections when migration processing is finished
await pool.end();