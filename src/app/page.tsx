'use client';

import { useState, useEffect, useCallback } from 'react';
import { z } from 'zod';
import {
  Activity,
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  Plus,
  RefreshCw,
  Send,
  ShieldCheck,
  Terminal,
  Trash2,
} from 'lucide-react';
import type { PayloadFieldRule } from '@/types/webhook';

interface EndpointItem {
  id: number;
  slug: string;
  name: string;
  createdAt: string;
}

interface LogItem {
  id: number;
  endpointId: number;
  method: string;
  headers: Record<string, string>;
  queryParams: Record<string, string>;
  body: string;
  contentType: string;
  ipAddress: string;
  receivedAt: string;
}

interface ValidationOutcome {
  valid: boolean;
  errors: string[];
}

const DEFAULT_RULES: PayloadFieldRule[] = [
  { key: 'event', expectedType: 'string', required: true },
  { key: 'amount', expectedType: 'number', required: true },
  { key: 'paid', expectedType: 'boolean', required: false },
];

export default function WebhookInspectorPage() {
  const [origin, setOrigin] = useState<string>('');
  const [endpoints, setEndpoints] = useState<EndpointItem[]>([]);
  const [selectedSlug, setSelectedSlug] = useState<string>('');
  const [newEndpointName, setNewEndpointName] = useState<string>('');
  const [isCreating, setIsCreating] = useState<boolean>(false);

  const [logs, setLogs] = useState<LogItem[]>([]);
  const [selectedLogId, setSelectedLogId] = useState<number | null>(null);
  const [isPolling, setIsPolling] = useState<boolean>(true);
  const [isLoadingLogs, setIsLoadingLogs] = useState<boolean>(false);
  const [isSendingTest, setIsSendingTest] = useState<boolean>(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // State untuk Zod Payload Tester
  const [rules, setRules] = useState<PayloadFieldRule[]>(DEFAULT_RULES);
  const [newRuleKey, setNewRuleKey] = useState<string>('');
  const [newRuleType, setNewRuleType] =
    useState<PayloadFieldRule['expectedType']>('string');
  const [newRuleRequired, setNewRuleRequired] = useState<boolean>(true);

  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  const copyText = async (text: string, key: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1800);
  };

  // Ambil daftar endpoint
  const fetchEndpoints = useCallback(async () => {
    try {
      const res = await fetch('/api/endpoints');
      if (!res.ok) return;
      const json: { data?: EndpointItem[] } = await res.json();
      const list = json.data ?? [];
      setEndpoints(list);

      if (list.length > 0 && !selectedSlug && list[0]) {
        setSelectedSlug(list[0].slug);
      }
    } catch (err) {
      console.error('Gagal memuat endpoints:', err);
    }
  }, [selectedSlug]);

  // Ambil log untuk endpoint yang sedang aktif
  const fetchLogs = useCallback(
    async (slug: string, showSpinner = false) => {
      if (!slug) return;
      if (showSpinner) setIsLoadingLogs(true);
      try {
        const res = await fetch(`/api/endpoints/${slug}/logs`);
        if (!res.ok) return;
        const json: { data?: LogItem[] } = await res.json();
        const incomingLogs = json.data ?? [];
        setLogs(incomingLogs);

        if (incomingLogs.length > 0 && incomingLogs[0]) {
          setSelectedLogId((prev) =>
            prev && incomingLogs.some((item) => item.id === prev)
              ? prev
              : incomingLogs[0]!.id
          );
        } else {
          setSelectedLogId(null);
        }
      } catch (err) {
        console.error('Gagal memuat logs:', err);
      } finally {
        if (showSpinner) setIsLoadingLogs(false);
      }
    },
    []
  );

  useEffect(() => {
    void fetchEndpoints();
  }, [fetchEndpoints]);

  useEffect(() => {
    if (!selectedSlug) return;
    void fetchLogs(selectedSlug, true);

    if (!isPolling) return;
    const interval = setInterval(() => {
      void fetchLogs(selectedSlug, false);
    }, 3000);

    return () => clearInterval(interval);
  }, [selectedSlug, isPolling, fetchLogs]);

  // Buat endpoint baru
  const handleCreateEndpoint = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsCreating(true);
    try {
      const res = await fetch('/api/endpoints', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newEndpointName.trim() || `Webhook #${endpoints.length + 1}`,
        }),
      });
      if (!res.ok) return;
      const json: { data?: EndpointItem } = await res.json();
      if (json.data) {
        setEndpoints((prev) => [json.data!, ...prev]);
        setSelectedSlug(json.data.slug);
        setNewEndpointName('');
        setLogs([]);
        setSelectedLogId(null);
      }
    } finally {
      setIsCreating(false);
    }
  };

  // Kirim simulasi request webhook ke endpoint aktif
  const handleSendTestWebhook = async () => {
    if (!selectedSlug) return;
    setIsSendingTest(true);
    try {
      await fetch(`/api/hook/${selectedSlug}?source=simulator`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Webhook-Signature': 'sha256=demo_signature_98a7f6',
        },
        body: JSON.stringify({
          event: 'payment.succeeded',
          transactionId: `TRX-${Math.floor(100000 + Math.random() * 900000)}`,
          amount: 150000,
          currency: 'IDR',
          paid: true,
          customer: {
            name: 'Farid Annas',
            channel: 'QRIS',
          },
        }),
      });
      await fetchLogs(selectedSlug, false);
    } finally {
      setIsSendingTest(false);
    }
  };

  // Hapus semua log endpoint aktif
  const handleClearLogs = async () => {
    if (!selectedSlug) return;
    await fetch(`/api/endpoints/${selectedSlug}/logs`, { method: 'DELETE' });
    setLogs([]);
    setSelectedLogId(null);
  };

  // Tambah aturan Zod baru
  const handleAddRule = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanKey = newRuleKey.trim();
    if (!cleanKey) return;
    setRules((prev) => [
      ...prev.filter((r) => r.key !== cleanKey),
      { key: cleanKey, expectedType: newRuleType, required: newRuleRequired },
    ]);
    setNewRuleKey('');
  };

  const activeLog = logs.find((item) => item.id === selectedLogId) ?? null;
  const fullWebhookUrl = selectedSlug
    ? `${origin}/api/hook/${selectedSlug}`
    : '';

  // Format body jika JSON valid
  const formattedBody = (() => {
    if (!activeLog?.body) return '';
    try {
      return JSON.stringify(JSON.parse(activeLog.body), null, 2);
    } catch {
      return activeLog.body;
    }
  })();

  // Jalankan validasi Zod dinamis terhadap body log terpilih
  const validationResult: ValidationOutcome | null = (() => {
    if (!activeLog) return null;
    if (!activeLog.body.trim()) {
      return {
        valid: false,
        errors: ['Request body kosong (tidak ada JSON untuk divalidasi).'],
      };
    }

    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(activeLog.body);
    } catch {
      return {
        valid: false,
        errors: ['Body bukan format JSON yang valid.'],
      };
    }

    const shape: Record<string, z.ZodTypeAny> = {};
    for (const rule of rules) {
      let fieldSchema: z.ZodTypeAny;
      switch (rule.expectedType) {
        case 'string':
          fieldSchema = z.string({
            error: `Field "${rule.key}" harus bertipe string`,
          });
          break;
        case 'number':
          fieldSchema = z.number({
            error: `Field "${rule.key}" harus bertipe number`,
          });
          break;
        case 'boolean':
          fieldSchema = z.boolean({
            error: `Field "${rule.key}" harus bertipe boolean`,
          });
          break;
        case 'array':
          fieldSchema = z.array(z.unknown(), {
            error: `Field "${rule.key}" harus bertipe array`,
          });
          break;
        case 'object':
          fieldSchema = z.record(z.string(), z.unknown(), {
            error: `Field "${rule.key}" harus bertipe object`,
          });
          break;
      }

      shape[rule.key] = rule.required ? fieldSchema : fieldSchema.optional();
    }

    const dynamicSchema = z.object(shape);
    const check = dynamicSchema.safeParse(parsedJson);

    if (check.success) {
      return { valid: true, errors: [] };
    }

    return {
      valid: false,
      errors: check.error.issues.map((issue) => {
        const path = issue.path.join('.');
        return path ? `${path}: ${issue.message}` : issue.message;
      }),
    };
  })();

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100">
      {/* Header */}
      <header className="border-b border-slate-800 bg-slate-900/70 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-400">
              <Activity className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-semibold tracking-tight text-white">
                Mini Webhook Inspector
              </h1>
              <p className="text-xs text-slate-400">
                Real-time HTTP Debugger &amp; Zod Schema Validator
              </p>
            </div>
          </div>

          <form
            onSubmit={handleCreateEndpoint}
            className="flex items-center gap-2"
          >
            <input
              type="text"
              value={newEndpointName}
              onChange={(e) => setNewEndpointName(e.target.value)}
              placeholder="Nama endpoint (mis. Fonnte Bot)"
              className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-100 placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
            />
            <button
              type="submit"
              disabled={isCreating}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3.5 py-2 text-sm font-medium text-slate-950 transition hover:bg-emerald-400 disabled:opacity-50"
            >
              <Plus className="h-4 w-4" />
              {isCreating ? 'Membuat...' : 'Endpoint Baru'}
            </button>
          </form>
        </div>
      </header>

      <div className="mx-auto max-w-7xl space-y-6 px-6 py-6">
        {/* Bar URL Endpoint Aktif */}
        <section className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-1 flex-col gap-2 sm:flex-row sm:items-center">
              <select
                value={selectedSlug}
                onChange={(e) => setSelectedSlug(e.target.value)}
                className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm font-medium text-slate-200 focus:border-emerald-500 focus:outline-none"
              >
                {endpoints.length === 0 && (
                  <option value="">Belum ada endpoint</option>
                )}
                {endpoints.map((ep) => (
                  <option key={ep.id} value={ep.slug}>
                    {ep.name} (/{ep.slug})
                  </option>
                ))}
              </select>

              {fullWebhookUrl && (
                <div className="flex flex-1 items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-950 px-3 py-2 font-mono text-xs text-emerald-400">
                  <span className="truncate">{fullWebhookUrl}</span>
                  <button
                    type="button"
                    onClick={() => void copyText(fullWebhookUrl, 'url')}
                    className="inline-flex shrink-0 items-center gap-1 rounded bg-slate-800 px-2 py-1 text-slate-200 hover:bg-slate-700"
                  >
                    {copiedKey === 'url' ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-400" />
                        Tersalin
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        Copy URL
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={!selectedSlug || isSendingTest}
                onClick={() => void handleSendTestWebhook()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500 px-3 py-2 text-xs font-semibold text-slate-950 transition hover:bg-sky-400 disabled:opacity-40"
              >
                <Send className="h-3.5 w-3.5" />
                {isSendingTest ? 'Mengirim...' : 'Kirim Test Webhook'}
              </button>

              <button
                type="button"
                onClick={() => setIsPolling((prev) => !prev)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition ${
                  isPolling
                    ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                    : 'border-slate-700 bg-slate-800 text-slate-400'
                }`}
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${isPolling ? 'animate-spin' : ''}`}
                />
                {isPolling ? 'Live Auto-Refresh' : 'Auto-Refresh Off'}
              </button>

              <button
                type="button"
                disabled={!selectedSlug || logs.length === 0}
                onClick={() => void handleClearLogs()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs font-medium text-rose-300 transition hover:bg-rose-500/20 disabled:opacity-40"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Clear Logs
              </button>
            </div>
          </div>

          {fullWebhookUrl && (
            <div className="mt-3 flex items-center justify-between gap-2 rounded-lg bg-slate-950/80 px-3 py-2 text-xs text-slate-400">
              <div className="flex items-center gap-2 truncate font-mono">
                <Terminal className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                <span className="truncate">
                  curl -X POST {fullWebhookUrl} -H &quot;Content-Type:
                  application/json&quot; -d
                  &apos;&#123;&quot;event&quot;:&quot;order.paid&quot;,&quot;amount&quot;:50000&#125;&apos;
                </span>
              </div>
              <button
                type="button"
                onClick={() =>
                  void copyText(
                    `curl -X POST ${fullWebhookUrl} -H "Content-Type: application/json" -d '{"event":"order.paid","amount":50000}'`,
                    'curl'
                  )
                }
                className="shrink-0 text-slate-300 hover:text-white"
              >
                {copiedKey === 'curl' ? 'Copied!' : 'Copy cURL'}
              </button>
            </div>
          )}
        </section>

        {/* Grid Utama: Daftar Request (Kiri) + Detail & Zod Tester (Kanan) */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Kolom Kiri: Daftar Incoming Logs */}
          <aside className="rounded-xl border border-slate-800 bg-slate-900/50 p-4 lg:col-span-4">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-200">
                Incoming Requests ({logs.length})
              </h2>
              {isLoadingLogs && (
                <span className="text-xs text-slate-500">Memuat...</span>
              )}
            </div>

            {logs.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-800 p-6 text-center text-xs text-slate-400">
                Belum ada webhook masuk. Klik{' '}
                <strong className="text-slate-200">Endpoint Baru</strong> lalu{' '}
                <strong className="text-sky-400">Kirim Test Webhook</strong>{' '}
                untuk mencoba.
              </div>
            ) : (
              <div className="max-h-[540px] space-y-2 overflow-y-auto pr-1">
                {logs.map((log) => {
                  const isSelected = log.id === selectedLogId;
                  return (
                    <button
                      key={log.id}
                      type="button"
                      onClick={() => setSelectedLogId(log.id)}
                      className={`w-full rounded-lg border p-3 text-left transition ${
                        isSelected
                          ? 'border-emerald-500/60 bg-emerald-500/10'
                          : 'border-slate-800 bg-slate-950/60 hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="rounded bg-sky-500/20 px-2 py-0.5 font-mono text-xs font-bold text-sky-300">
                          {log.method}
                        </span>
                        <span className="font-mono text-[11px] text-slate-400">
                          {new Date(log.receivedAt).toLocaleTimeString('id-ID')}
                        </span>
                      </div>
                      <p className="mt-1.5 truncate font-mono text-xs text-slate-300">
                        {log.body || '(Empty Body)'}
                      </p>
                      <p className="mt-1 text-[11px] text-slate-500">
                        IP: {log.ipAddress}
                      </p>
                    </button>
                  );
                })}
              </div>
            )}
          </aside>

          {/* Kolom Kanan: Detail Payload & Zod Validator */}
          <section className="space-y-6 lg:col-span-8">
            {/* Inspector Payload */}
            <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-5">
              {!activeLog ? (
                <div className="py-16 text-center text-sm text-slate-500">
                  Pilih salah satu request di panel kiri untuk melihat detail
                  Headers &amp; Body.
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
                    <div className="flex items-center gap-2">
                      <span className="rounded bg-emerald-500/20 px-2.5 py-1 font-mono text-xs font-bold text-emerald-300">
                        {activeLog.method}
                      </span>
                      <span className="text-xs text-slate-400">
                        Diterima:{' '}
                        {new Date(activeLog.receivedAt).toLocaleString('id-ID')}
                      </span>
                    </div>
                    <span className="font-mono text-xs text-slate-400">
                      {activeLog.contentType}
                    </span>
                  </div>

                  {/* Query Params */}
                  {Object.keys(activeLog.queryParams).length > 0 && (
                    <div>
                      <h3 className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-slate-400">
                        Query Parameters
                      </h3>
                      <pre className="overflow-x-auto rounded-lg border border-slate-800 bg-slate-950 p-3 font-mono text-xs text-amber-300">
                        {JSON.stringify(activeLog.queryParams, null, 2)}
                      </pre>
                    </div>
                  )}

                  {/* Body */}
                  <div>
                    <div className="mb-1.5 flex items-center justify-between">
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                        Payload Body
                      </h3>
                      {formattedBody && (
                        <button
                          type="button"
                          onClick={() => void copyText(formattedBody, 'body')}
                          className="text-xs text-slate-400 hover:text-white"
                        >
                          {copiedKey === 'body' ? 'Copied!' : 'Copy Body'}
                        </button>
                      )}
                    </div>
                    <pre className="max-h-64 overflow-auto rounded-lg border border-slate-800 bg-slate-950 p-3 font-mono text-xs text-emerald-300">
                      {formattedBody || '(Tidak ada body)'}
                    </pre>
                  </div>

                  {/* Headers */}
                  <div>
                    <h3 className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-slate-400">
                      Request Headers ({Object.keys(activeLog.headers).length})
                    </h3>
                    <div className="max-h-44 overflow-y-auto rounded-lg border border-slate-800 bg-slate-950 p-3 font-mono text-xs">
                      {Object.entries(activeLog.headers).map(([k, v]) => (
                        <div
                          key={k}
                          className="border-b border-slate-900 py-1 last:border-none"
                        >
                          <span className="text-sky-400">{k}:</span>{' '}
                          <span className="break-all text-slate-300">{v}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Zod Schema Payload Tester */}
            <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-5">
              <div className="mb-4 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="h-5 w-5 text-emerald-400" />
                  <div>
                    <h2 className="text-sm font-semibold text-white">
                      Zod Payload Contract Tester
                    </h2>
                    <p className="text-xs text-slate-400">
                      Uji apakah JSON webhook yang masuk sesuai skema field yang
                      kamu tentukan
                    </p>
                  </div>
                </div>
              </div>

              {/* Form Tambah Rule */}
              <form
                onSubmit={handleAddRule}
                className="mb-4 flex flex-wrap items-center gap-2"
              >
                <input
                  type="text"
                  value={newRuleKey}
                  onChange={(e) => setNewRuleKey(e.target.value)}
                  placeholder="Nama field JSON (mis. transactionId)"
                  className="flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-slate-100 placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
                />
                <select
                  value={newRuleType}
                  onChange={(e) =>
                    setNewRuleType(
                      e.target.value as PayloadFieldRule['expectedType']
                    )
                  }
                  className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-200"
                >
                  <option value="string">string</option>
                  <option value="number">number</option>
                  <option value="boolean">boolean</option>
                  <option value="object">object</option>
                  <option value="array">array</option>
                </select>
                <label className="flex items-center gap-1.5 text-xs text-slate-300">
                  <input
                    type="checkbox"
                    checked={newRuleRequired}
                    onChange={(e) => setNewRuleRequired(e.target.checked)}
                    className="rounded border-slate-700"
                  />
                  Required
                </label>
                <button
                  type="submit"
                  className="rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700"
                >
                  + Tambah Field
                </button>
              </form>

              {/* Daftar Rules Aktif */}
              <div className="mb-4 flex flex-wrap gap-2">
                {rules.map((rule) => (
                  <span
                    key={rule.key}
                    className="inline-flex items-center gap-1.5 rounded-full border border-slate-700 bg-slate-950 px-3 py-1 font-mono text-xs text-slate-300"
                  >
                    <span className="text-emerald-400">{rule.key}</span>:
                    <span className="text-sky-300">{rule.expectedType}</span>
                    {!rule.required && (
                      <span className="text-slate-500">(opt)</span>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        setRules((prev) =>
                          prev.filter((r) => r.key !== rule.key)
                        )
                      }
                      className="ml-1 text-slate-500 hover:text-rose-400"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>

              {/* Hasil Validasi Zod */}
              {validationResult && (
                <div
                  className={`rounded-lg border p-3 text-xs ${
                    validationResult.valid
                      ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                      : 'border-rose-500/40 bg-rose-500/10 text-rose-300'
                  }`}
                >
                  {validationResult.valid ? (
                    <div className="flex items-center gap-2 font-medium">
                      <CheckCircle2 className="h-4 w-4 shrink-0" />
                      Payload lolos validasi skema Zod! Semua tipe data sesuai.
                    </div>
                  ) : (
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 font-medium">
                        <AlertCircle className="h-4 w-4 shrink-0" />
                        Validasi Zod Gagal:
                      </div>
                      <ul className="list-inside list-disc pl-1 font-mono">
                        {validationResult.errors.map((err, idx) => (
                          <li key={idx}>{err}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}