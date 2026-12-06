import { NextRequest, NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { db } from '@/db';
import { webhookEndpoints, webhookLogs } from '@/db/schema';
import { SlugParamSchema } from '@/types/webhook';

type RouteContext = {
  params: Promise<{ slug: string }>;
};

async function handleIncomingWebhook(req: NextRequest, context: RouteContext) {
  try {
    // 1. Validasi parameter slug di URL (di Next.js 15/16 params berbentuk Promise)
    const { slug } = await context.params;
    const parsedSlug = SlugParamSchema.safeParse(slug);

    if (!parsedSlug.success) {
      return NextResponse.json(
        { error: 'Format endpoint slug tidak valid.' },
        { status: 400 }
      );
    }

    // 2. Cari endpoint di database Neon
    const [endpoint] = await db
      .select()
      .from(webhookEndpoints)
      .where(eq(webhookEndpoints.slug, parsedSlug.data))
      .limit(1);

    if (!endpoint) {
      return NextResponse.json(
        { error: 'Webhook endpoint tidak ditemukan.' },
        { status: 404 }
      );
    }

    // 3. Ekstrak headers, query parameters, dan body mentah
    const headers: Record<string, string> = {};
    req.headers.forEach((value, key) => {
      headers[key] = value;
    });

    const queryParams: Record<string, string> = {};
    req.nextUrl.searchParams.forEach((value, key) => {
      queryParams[key] = value;
    });

    const rawBody = req.method === 'GET' || req.method === 'HEAD' ? '' : await req.text();
    const contentType = req.headers.get('content-type') ?? 'text/plain';
    const forwardedFor = req.headers.get('x-forwarded-for');
    const ipAddress = forwardedFor?.split(',')[0]?.trim() ?? '127.0.0.1';

    // 4. Simpan log request masuk ke tabel webhook_logs
    const [savedLog] = await db
      .insert(webhookLogs)
      .values({
        endpointId: endpoint.id,
        method: req.method,
        headers,
        queryParams,
        body: rawBody,
        contentType,
        ipAddress,
      })
      .returning({
        id: webhookLogs.id,
        receivedAt: webhookLogs.receivedAt,
      });

    return NextResponse.json(
      {
        status: 'received',
        endpoint: endpoint.slug,
        logId: savedLog?.id ?? null,
        receivedAt: savedLog?.receivedAt ?? new Date().toISOString(),
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('Error saat menangkap webhook:', error);
    return NextResponse.json(
      { error: 'Gagal menyimpan payload webhook.' },
      { status: 500 }
    );
  }
}

export const GET = handleIncomingWebhook;
export const POST = handleIncomingWebhook;
export const PUT = handleIncomingWebhook;
export const PATCH = handleIncomingWebhook;
export const DELETE = handleIncomingWebhook;