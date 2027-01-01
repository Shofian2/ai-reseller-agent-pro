import { useState } from "react";

interface ProductItem {
  id: number;
  name: string;
  selling_price?: number;
  price?: number;
  stock: number;
}

interface CopyResponse {
  product_name: string;
  content_type: string;
  tone: string;
  result: string;
  hashtags: string[];
  source: string;
}

interface AnalysisResponse {
  summary: string;
  highlights: string[];
  recommendations: string[];
  metrics: {
    total_products: number;
    low_stock_count: number;
    total_orders: number;
    pending_orders: number;
    total_revenue: number;
    potential_profit: number;
  };
  source: string;
}

interface Props {
  products: ProductItem[];
  token: string;
  apiBase?: string;
}

export default function AiAssistantTab({
  products,
  token,
  apiBase = (import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000").replace(/\/+$/, ""),
}: Props) {
  const [selectedProductId, setSelectedProductId] = useState<number>(
    products[0]?.id ?? 0
  );
  const [contentType, setContentType] = useState("instagram");
  const [tone, setTone] = useState("elegan");
  const [copyLoading, setCopyLoading] = useState(false);
  const [copyResult, setCopyResult] = useState<CopyResponse | null>(null);
  const [copied, setCopied] = useState(false);

  const [analysisLoading, setAnalysisLoading] = useState(false);
  const [analysis, setAnalysis] = useState<AnalysisResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const formatRupiah = (val: number) =>
    "Rp " + Math.round(val || 0).toLocaleString("id-ID");

  const handleGenerateCopy = async () => {
    const pid = selectedProductId || products[0]?.id;
    if (!pid) {
      setError("Belum ada produk. Tambahkan produk terlebih dahulu.");
      return;
    }
    setError(null);
    setCopyLoading(true);
    setCopied(false);
    try {
      const res = await fetch(`${apiBase}/api/v1/owner/ai/generate-copy`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          product_id: Number(pid),
          content_type: contentType,
          tone,
        }),
      });
      if (!res.ok) throw new Error("Gagal generate copywriting.");
      const data: CopyResponse = await res.json();
      setCopyResult(data);
    } catch (e: any) {
      setError(e.message || "Terjadi kesalahan saat menghubungi AI Copywriter.");
    } finally {
      setCopyLoading(false);
    }
  };

  const handleAnalyzeStore = async () => {
    setError(null);
    setAnalysisLoading(true);
    try {
      const res = await fetch(`${apiBase}/api/v1/owner/ai/analyze-store`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      if (!res.ok) throw new Error("Gagal menganalisis performa toko.");
      const data: AnalysisResponse = await res.json();
      setAnalysis(data);
    } catch (e: any) {
      setError(e.message || "Terjadi kesalahan saat analisis toko.");
    } finally {
      setAnalysisLoading(false);
    }
  };

  const handleCopyText = () => {
    if (!copyResult) return;
    const fullText = `${copyResult.result}\n\n${copyResult.hashtags.join(" ")}`;
    navigator.clipboard.writeText(fullText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="space-y-6">
      {error && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
          {error}
        </div>
      )}

      {/* AI Copywriter Card */}
      <div className="rounded-2xl border border-white/10 bg-white/5 p-6 backdrop-blur-md">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h3 className="text-lg font-semibold text-white">
              AI Copywriter & Caption Generator
            </h3>
            <p className="text-sm text-slate-400">
              Buat deskripsi produk, caption Instagram, TikTok, atau broadcast
              WhatsApp otomatis.
            </p>
          </div>
          {copyResult && (
            <span className="rounded-full border border-emerald-400/30 bg-emerald-500/10 px-3 py-1 text-xs text-emerald-300">
              {copyResult.source}
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
          <div className="md:col-span-2">
            <label className="mb-1 block text-xs text-slate-300">
              Pilih Produk
            </label>
            <select
              value={selectedProductId || products[0]?.id || ""}
              onChange={(e) => setSelectedProductId(Number(e.target.value))}
              className="w-full rounded-xl border border-white/10 bg-slate-900/70 px-3 py-2.5 text-sm text-white outline-none focus:border-violet-400"
            >
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} (Stok: {p.stock})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs text-slate-300">
              Format Konten
            </label>
            <select
              value={contentType}
              onChange={(e) => setContentType(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-slate-900/70 px-3 py-2.5 text-sm text-white outline-none focus:border-violet-400"
            >
              <option value="instagram">Instagram Caption</option>
              <option value="tiktok">TikTok Script/Caption</option>
              <option value="whatsapp">Broadcast WhatsApp</option>
              <option value="description">Deskripsi Produk</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs text-slate-300">
              Gaya Bahasa
            </label>
            <select
              value={tone}
              onChange={(e) => setTone(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-slate-900/70 px-3 py-2.5 text-sm text-white outline-none focus:border-violet-400"
            >
              <option value="elegan">Elegan</option>
              <option value="santai">Santai & Ramah</option>
              <option value="persuasif">Persuasif</option>
              <option value="promo">Promo / Flash Sale</option>
            </select>
          </div>
        </div>

        <button
          onClick={handleGenerateCopy}
          disabled={copyLoading || products.length === 0}
          className="mt-4 rounded-xl bg-gradient-to-r from-violet-500 to-fuchsia-500 px-5 py-2.5 text-sm font-medium text-white shadow-lg transition hover:opacity-90 disabled:opacity-50"
        >
          {copyLoading ? "Sedang membuat..." : "Generate Copywriting"}
        </button>

        {copyResult && (
          <div className="mt-5 rounded-xl border border-white/10 bg-slate-950/60 p-4">
            <p className="whitespace-pre-line text-sm leading-relaxed text-slate-100">
              {copyResult.result}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {copyResult.hashtags.map((tag) => (
                <span
                  key={tag}
                  className="rounded-lg bg-violet-500/15 px-2 py-1 text-xs text-violet-300"
                >
                  {tag}
                </span>
              ))}
            </div>
            <button
              onClick={handleCopyText}
              className="mt-4 rounded-lg border border-white/15 bg-white/10 px-3 py-1.5 text-xs text-white transition hover:bg-white/20"
            >
              {copied ? "Tersalin!" : "Salin Teks + Hashtag"}
            </button>
          </div>
        )}
      </div>

      {/* AI Business Analyst Card */}
      <div className="rounded-2xl border border-white/10 bg-white/5 p-6 backdrop-blur-md">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-lg font-semibold text-white">
              AI Business Analyst
            </h3>
            <p className="text-sm text-slate-400">
              Ringkasan performa toko, peringatan stok menipis, dan rekomendasi
              tindakan.
            </p>
          </div>
          <button
            onClick={handleAnalyzeStore}
            disabled={analysisLoading}
            className="rounded-xl bg-gradient-to-r from-cyan-500 to-blue-500 px-4 py-2 text-sm font-medium text-white shadow-lg transition hover:opacity-90 disabled:opacity-50"
          >
            {analysisLoading ? "Menganalisis..." : "Analisis Toko Sekarang"}
          </button>
        </div>

        {analysis && (
          <div className="space-y-4">
            <div className="rounded-xl border border-cyan-500/20 bg-cyan-500/10 p-4 text-sm text-cyan-100">
              {analysis.summary}
            </div>

            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              <div className="rounded-xl border border-white/10 bg-slate-900/60 p-3">
                <p className="text-xs text-slate-400">Total Pesanan</p>
                <p className="text-lg font-semibold text-white">
                  {analysis.metrics.total_orders}
                </p>
              </div>
              <div className="rounded-xl border border-white/10 bg-slate-900/60 p-3">
                <p className="text-xs text-slate-400">Pending</p>
                <p className="text-lg font-semibold text-amber-300">
                  {analysis.metrics.pending_orders}
                </p>
              </div>
              <div className="rounded-xl border border-white/10 bg-slate-900/60 p-3">
                <p className="text-xs text-slate-400">Omzet</p>
                <p className="text-lg font-semibold text-emerald-300">
                  {formatRupiah(analysis.metrics.total_revenue)}
                </p>
              </div>
              <div className="rounded-xl border border-white/10 bg-slate-900/60 p-3">
                <p className="text-xs text-slate-400">Potensi Profit</p>
                <p className="text-lg font-semibold text-violet-300">
                  {formatRupiah(analysis.metrics.potential_profit)}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="rounded-xl border border-white/10 bg-slate-950/50 p-4">
                <h4 className="mb-2 text-sm font-medium text-white">
                  Highlight
                </h4>
                <ul className="list-disc space-y-1.5 pl-4 text-sm text-slate-300">
                  {analysis.highlights.map((h, i) => (
                    <li key={i}>{h}</li>
                  ))}
                </ul>
              </div>
              <div className="rounded-xl border border-white/10 bg-slate-950/50 p-4">
                <h4 className="mb-2 text-sm font-medium text-white">
                  Rekomendasi Aksi
                </h4>
                <ul className="list-disc space-y-1.5 pl-4 text-sm text-slate-300">
                  {analysis.recommendations.map((r, i) => (
                    <li key={i}>{r}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}