import { defineConfig } from 'drizzle-kit';

// Muat .env.local agar drizzle-kit bisa membaca DATABASE_URL milik Next.js
try {
  process.loadEnvFile('.env.local');
} catch {
  // Abaikan jika menggunakan .env atau environment variable sistem
}

export default defineConfig({
  schema: './src/db/schema.ts',
  out: './drizzle',
  dialect: 'postgresql',
  dbCredentials: {
    url: process.env.DATABASE_URL ?? '',
  },
});