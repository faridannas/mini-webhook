import { NextRequest, NextResponse } from 'next/server';
import { desc, eq } from 'drizzle-orm';
import { db } from '@/db';
import { webhookEndpoints, webhookLogs } from '@/db/schema';
import { SlugParamSchema } from '@/types/webhook';

type RouteContext = {
  params: Promise<{ slug: string }>;
};

// GET: Ambil riwayat request masuk untuk slug tertentu
export async function GET(_req: NextRequest, context: RouteContext) {
  try {
    const { slug } = await context.params;
    const parsedSlug = SlugParamSchema.safeParse(slug);

    if (!parsedSlug.success) {
      return NextResponse.json({ error: 'Slug tidak valid.' }, { status: 400 });
    }

    const [endpoint] = await db
      .select()
      .from(webhookEndpoints)
      .where(eq(webhookEndpoints.slug, parsedSlug.data))
      .limit(1);

    if (!endpoint) {
      return NextResponse.json(
        { error: 'Endpoint tidak ditemukan.' },
        { status: 404 }
      );
    }

    const logs = await db
      .select()
      .from(webhookLogs)
      .where(eq(webhookLogs.endpointId, endpoint.id))
      .orderBy(desc(webhookLogs.receivedAt))
      .limit(50);

    return NextResponse.json({ endpoint, data: logs }, { status: 200 });
  } catch (error) {
    console.error('Error GET /api/endpoints/[slug]/logs:', error);
    return NextResponse.json(
      { error: 'Gagal memuat riwayat webhook.' },
      { status: 500 }
    );
  }
}

// DELETE: Bersihkan semua log pada endpoint tertentu
export async function DELETE(_req: NextRequest, context: RouteContext) {
  try {
    const { slug } = await context.params;
    const parsedSlug = SlugParamSchema.safeParse(slug);

    if (!parsedSlug.success) {
      return NextResponse.json({ error: 'Slug tidak valid.' }, { status: 400 });
    }

    const [endpoint] = await db
      .select()
      .from(webhookEndpoints)
      .where(eq(webhookEndpoints.slug, parsedSlug.data))
      .limit(1);

    if (!endpoint) {
      return NextResponse.json(
        { error: 'Endpoint tidak ditemukan.' },
        { status: 404 }
      );
    }

    await db
      .delete(webhookLogs)
      .where(eq(webhookLogs.endpointId, endpoint.id));

    return NextResponse.json(
      { message: 'Semua log berhasil dibersihkan.' },
      { status: 200 }
    );
  } catch (error) {
    console.error('Error DELETE /api/endpoints/[slug]/logs:', error);
    return NextResponse.json(
      { error: 'Gagal menghapus log.' },
      { status: 500 }
    );
  }
}