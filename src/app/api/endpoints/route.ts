import { NextRequest, NextResponse } from 'next/server';
import { randomBytes } from 'crypto';
import { desc } from 'drizzle-orm';
import { db } from '@/db';
import { webhookEndpoints } from '@/db/schema';
import { CreateEndpointSchema } from '@/types/webhook';

// GET: Ambil semua endpoint yang pernah dibuat (terbaru di atas)
export async function GET() {
  try {
    const endpoints = await db
      .select()
      .from(webhookEndpoints)
      .orderBy(desc(webhookEndpoints.createdAt))
      .limit(20);

    return NextResponse.json({ data: endpoints }, { status: 200 });
  } catch (error) {
    console.error('Error GET /api/endpoints:', error);
    return NextResponse.json(
      { error: 'Gagal memuat daftar endpoint.' },
      { status: 500 }
    );
  }
}

// POST: Buat URL webhook endpoint baru dengan slug acak
export async function POST(req: NextRequest) {
  try {
    const body: unknown = await req.json().catch(() => ({}));
    const parsed = CreateEndpointSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: 'Nama endpoint tidak valid.',
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const slug = randomBytes(5).toString('hex'); // Contoh: "a1b2c3d4e5"

    const [created] = await db
      .insert(webhookEndpoints)
      .values({
        slug,
        name: parsed.data.name,
      })
      .returning();

    return NextResponse.json({ data: created }, { status: 201 });
  } catch (error) {
    console.error('Error POST /api/endpoints:', error);
    return NextResponse.json(
      { error: 'Gagal membuat endpoint webhook baru.' },
      { status: 500 }
    );
  }
}