import pg from 'pg';
import 'dotenv/config';

// Create a connection pool to communicate with the PostgreSQL database
export const pool = new pg.Pool({
    // Get the database connection details from the environment variables
    connectionString: process.env.DATABASE_URL
});