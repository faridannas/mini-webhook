import { z } from 'zod';

// Validasi input saat membuat endpoint webhook baru
export const CreateEndpointSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Nama endpoint minimal 2 karakter')
    .max(60, 'Nama endpoint maksimal 60 karakter')
    .default('Webhook Test'),
});

// Validasi parameter slug di URL
export const SlugParamSchema = z
  .string()
  .trim()
  .min(4)
  .max(32)
  .regex(/^[a-zA-Z0-9_-]+$/, 'Format slug tidak valid');

// Definisi field untuk fitur Zod Payload Tester di UI
export const PayloadFieldRuleSchema = z.object({
  key: z.string().trim().min(1, 'Nama field wajib diisi'),
  expectedType: z.enum(['string', 'number', 'boolean', 'object', 'array']),
  required: z.boolean().default(true),
});

export type CreateEndpointInput = z.infer<typeof CreateEndpointSchema>;
export type PayloadFieldRule = z.infer<typeof PayloadFieldRuleSchema>;