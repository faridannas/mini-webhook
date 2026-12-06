import {
  pgTable,
  serial,
  varchar,
  text,
  jsonb,
  timestamp,
  integer,
} from 'drizzle-orm/pg-core';

// Tabel 1: Menyimpan URL endpoint unik yang dibuat user
export const webhookEndpoints = pgTable('webhook_endpoints', {
  id: serial('id').primaryKey(),
  slug: varchar('slug', { length: 32 }).notNull().unique(),
  name: varchar('name', { length: 100 }).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

// Tabel 2: Menyimpan setiap request masuk (headers, body, method, query)
export const webhookLogs = pgTable('webhook_logs', {
  id: serial('id').primaryKey(),
  endpointId: integer('endpoint_id')
    .notNull()
    .references(() => webhookEndpoints.id, { onDelete: 'cascade' }),
  method: varchar('method', { length: 16 }).notNull(),
  headers: jsonb('headers').$type<Record<string, string>>().notNull(),
  queryParams: jsonb('query_params').$type<Record<string, string>>().notNull(),
  body: text('body').notNull(),
  contentType: varchar('content_type', { length: 100 }).notNull(),
  ipAddress: varchar('ip_address', { length: 64 }).notNull(),
  receivedAt: timestamp('received_at', { withTimezone: true }).defaultNow().notNull(),
});

// Ekstrak tipe TypeScript langsung dari tabel Drizzle
export type WebhookEndpoint = typeof webhookEndpoints.$inferSelect;
export type NewWebhookEndpoint = typeof webhookEndpoints.$inferInsert;
export type WebhookLog = typeof webhookLogs.$inferSelect;
export type NewWebhookLog = typeof webhookLogs.$inferInsert;