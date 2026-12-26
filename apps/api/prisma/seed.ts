import { config as loadEnv } from 'dotenv';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';

import { seedAuthAndRbac } from './seeds/01_auth_rbac.seed';
import { seedCrmMasters } from './seeds/02_crm_masters.seed';
import { seedRealEstateInventory } from './seeds/03_real_estate.seed';
import { seedAccountsAndCustomers } from './seeds/04_accounts_customers.seed';
import { seedPipelineAndDeals } from './seeds/05_pipeline_deals.seed';
import { seedFinanceAndContracts } from './seeds/06_finance_contracts.seed';
import { seedSupportAndDocuments } from './seeds/07_support_documents.seed';
import { seedSaasAndSettings } from './seeds/08_saas_settings.seed';

// `npm run seed` invokes ts-node directly, so Prisma's config (which loads
// apps/api/.env for the CLI) never runs. Load the same files main.ts does, in
// the same precedence order, so the seed and the API provably agree on the
// target. DATABASE_URL itself comes from apps/api/.env; the later entries cover
// the other keys the seeds read. These paths are anchored to __dirname rather
// than the working directory, so the target does not change with where the seed
// is invoked from. dotenv keeps the first value set for a key, and silently
// skips files that do not exist.
loadEnv({
  path: [
    `${__dirname}/../.env.local`,
    `${__dirname}/../.env`,
    `${__dirname}/../../../.env`,
  ],
});

if (!process.env.DATABASE_URL) {
  process.env.DATABASE_URL =
    'postgresql://betflow:betflowpassword@localhost:5432/betflow_db?schema=public';
}

// Production safety guard
if (process.env.NODE_ENV === 'production' && !process.env.ALLOW_PROD_SEED) {
  console.error('⛔ FATAL: Database seeding is prohibited in production mode. Aborting to protect tenant data.');
  process.exit(1);
}

// Remote database guard. NODE_ENV is unset in apps/api/.env, so the check above
// never fires even though DATABASE_URL points at hosted Neon. Seeding wipes the
// rolePermission table and resets the demo users' passwords, so refuse any
// non-loopback host unless the operator opts in explicitly.
const LOOPBACK_HOSTS = ['localhost', '127.0.0.1', '::1', ''];

function seedTargetHost(url: string) {
  try {
    return new URL(url).hostname.replace(/^\[|\]$/g, '');
  } catch {
    return null;
  }
}

const targetHost = seedTargetHost(process.env.DATABASE_URL);

if (targetHost === null) {
  console.error(
    `⛔ FATAL: DATABASE_URL could not be parsed, so the seed target could not be verified. Aborting.`,
  );
  process.exit(1);
}

if (!LOOPBACK_HOSTS.includes(targetHost) && !process.env.ALLOW_REMOTE_SEED) {
  console.error(
    `⛔ FATAL: Refusing to seed the remote database at "${targetHost}".\n` +
      `   Seeding deletes every rolePermission row and resets the six demo users' passwords to admin123.\n` +
      `   If you are certain this is the right database, re-run with ALLOW_REMOTE_SEED=1:\n` +
      `     $env:ALLOW_REMOTE_SEED = '1'; npm run seed`,
  );
  process.exit(1);
}

if (process.env.ALLOW_REMOTE_SEED && !LOOPBACK_HOSTS.includes(targetHost)) {
  console.warn(
    `⚠️  ALLOW_REMOTE_SEED is set — seeding the remote database at "${targetHost}".\n`,
  );
}

const prisma = new PrismaClient({
  // Cast matches src/database/prisma.service.ts: @prisma/adapter-pg v7 ships
  // driver-adapter types that v6 of @prisma/client does not accept.
  adapter: new PrismaPg({
    connectionString: process.env.DATABASE_URL,
    ...(process.env.DATABASE_URL.includes('sslmode=require')
      ? { ssl: { rejectUnauthorized: false } }
      : {}),
  }) as any,
});

async function main() {
  console.log('🚀 Starting BetFlow CRM Database Seeding Sequence...\n');

  console.log(' 1/8 Seeding Roles, Permissions & User Accounts...');
  const users = await seedAuthAndRbac(prisma);

  console.log(' 2/8 Seeding CRM Master Entities (Lead Sources, Deal Stages)...');
  await seedCrmMasters(prisma);

  console.log(' 3/8 Seeding Real Estate Inventory (Projects, Buildings, Floors, Units)...');
  await seedRealEstateInventory(prisma);

  console.log(' 4/8 Seeding Enterprise Accounts & Customers...');
  const customers = await seedAccountsAndCustomers(prisma, users);

  console.log(' 5/8 Seeding Sales Pipeline, Leads & Deals...');
  const deals = await seedPipelineAndDeals(prisma, users, customers);

  console.log(' 6/8 Seeding Financial Reservations, Contracts & Milestone Schedules...');
  const financeData = await seedFinanceAndContracts(prisma, customers, deals);

  console.log(' 7/8 Seeding Support Systems (Documents, Tasks, Activities, Campaigns)...');
  await seedSupportAndDocuments(prisma, users, deals, financeData);

  console.log(' 8/8 Seeding SaaS Tenant & System Settings...');
  await seedSaasAndSettings(prisma);

  console.log('\n✅ BetFlow CRM Database Seeding Completed Successfully!');
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (e) => {
    console.error('❌ Seeding error:', e);
    await prisma.$disconnect();
    process.exit(1);
  });
