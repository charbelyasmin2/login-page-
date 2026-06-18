import pg from "pg";
import dotenv from "dotenv";

dotenv.config();

const { Pool } = pg;

// Return DATE columns (type OID 1082) as a plain "YYYY-MM-DD" string instead of
// a JS Date. This avoids timezone shifts that could move a birth date by a day.
pg.types.setTypeParser(1082, (value) => value);

// Connection pool — reads PGHOST, PGPORT, PGDATABASE, PGUSER, PGPASSWORD from .env
export const pool = new Pool({
  host: process.env.PGHOST,
  port: Number(process.env.PGPORT),
  database: process.env.PGDATABASE,
  user: process.env.PGUSER,
  password: process.env.PGPASSWORD,
});

// Creates the users table if it doesn't exist yet, so you don't have to
// run schema.sql manually. Called once on server startup.
export async function initDb() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id          SERIAL PRIMARY KEY,
      name        VARCHAR(100) NOT NULL,
      email       VARCHAR(255) NOT NULL UNIQUE,
      password    VARCHAR(255) NOT NULL,
      created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  // Extra columns for email confirmation and "log out everywhere".
  // ADD COLUMN IF NOT EXISTS keeps this safe to run on an existing table.
  await pool.query(`
    ALTER TABLE users
      ADD COLUMN IF NOT EXISTS is_verified         BOOLEAN NOT NULL DEFAULT FALSE,
      ADD COLUMN IF NOT EXISTS verification_token   VARCHAR(255),
      ADD COLUMN IF NOT EXISTS verification_expires TIMESTAMPTZ,
      ADD COLUMN IF NOT EXISTS token_version        INTEGER NOT NULL DEFAULT 0,
      ADD COLUMN IF NOT EXISTS reset_token          VARCHAR(255),
      ADD COLUMN IF NOT EXISTS reset_expires        TIMESTAMPTZ,
      ADD COLUMN IF NOT EXISTS login_code           VARCHAR(255),
      ADD COLUMN IF NOT EXISTS login_code_expires   TIMESTAMPTZ,
      ADD COLUMN IF NOT EXISTS phone                VARCHAR(20),
      ADD COLUMN IF NOT EXISTS date_of_birth        DATE,
      ADD COLUMN IF NOT EXISTS gender               VARCHAR(10);
  `);

  console.log("✅ Database ready (users table verified)");
}
