// Next reads .env.local automatically; the Prisma CLI does not.
import { config } from "dotenv";
config({ path: ".env.local" });
config();
import { defineConfig } from "prisma/config";

// Migrate needs a DIRECT Postgres connection (port 5432); the app runs on the
// Supabase pooler (6543), which breaks Migrate. quickshop shares quickpay's
// database and schema, so migrations are normally run from the quickpay repo -
// this DIRECT_URL support is here only for parity.
export default defineConfig({
  schema: "prisma/schema.prisma",
  datasource: {
    url: process.env.DIRECT_URL || process.env.DATABASE_URL,
  },
});
