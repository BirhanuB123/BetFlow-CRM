import { config as loadEnv } from 'dotenv';
import { defineConfig } from '@prisma/config';

// Declaring a Prisma config disables Prisma's own .env loading, so the CLI saw
// no DATABASE_URL and every `prisma migrate` / `db push` invocation failed with
// P1012 unless the variable was already exported in the shell. Load apps/api/.env
// ourselves so the CLI and the running API agree on the same database.
loadEnv({ path: `${__dirname}/.env` });

export default defineConfig({
  datasource: {
    url:
      process.env.DATABASE_URL ||
      'postgresql://betflow:betflowpassword@localhost:5432/betflow_db?schema=public',
  },
});
