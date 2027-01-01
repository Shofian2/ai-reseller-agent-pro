import React, { useState, useRef, useEffect } from "react";

const API_BASE = (import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000").replace(/\/+$/, "");

interface Message {
  role: "user" | "assistant";
  content: string;
}

interface AiChatWidgetProps {
  slug: string;
  storeName?: string;
}

export default function AiChatWidget({ slug, storeName }: AiChatWidgetProps) {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<Message[]>([
    {
      role: "assistant",
      content: `Halo! Selamat datang di ${
        storeName || "toko kami"
      }. Ada yang bisa saya bantu tentang produk, harga, varian, atau stok?`,
    },
  ]);

  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (open) {
      bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, open]);

  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = input.trim();
    if (!text || loading) return;

    const userMsg: Message = { role: "user", content: text };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setLoading(true);

    try {
      const res = await fetch(`${API_BASE}/api/v1/public/stores/${slug}/ai-chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: text,
          history: messages,
        }),
      });

      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }

      const data = await res.json();
      const reply =
        data.reply ||
        data.response ||
        data.answer ||
        "Maaf, saya belum bisa menjawab saat ini.";

      setMessages((prev) => [...prev, { role: "assistant", content: reply }]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content:
            "Maaf, asisten AI sedang gangguan sementara. Silakan coba lagi atau hubungi kami via WhatsApp.",
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed bottom-20 right-20 z-30 flex flex-col items-end">
      {/* Jendela Chat */}
      {open && (
        <div className="mb-3 flex h-[430px] w-[330px] flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#0b0d1f]/95 shadow-2xl backdrop-blur-xl sm:w-[360px]">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-white/10 bg-indigo-600/20 px-4 py-3">
            <div>
              <p className="text-sm font-semibold text-white">
                AI CS — {storeName || slug}
              </p>
              <p className="text-[11px] text-emerald-300">
                ● Online • Siap membantu
              </p>
            </div>
            <button
              onClick={() => setOpen(false)}
              className="rounded-lg px-2 py-1 text-xs text-slate-300 hover:bg-white/10 hover:text-white"
            >
              Tutup ✕
            </button>
          </div>

          {/* Area Pesan */}
          <div className="flex-1 space-y-3 overflow-y-auto p-4 text-sm">
            {messages.map((m, idx) => (
              <div
                key={idx}
                className={
                  m.role === "user" ? "flex justify-end" : "flex justify-start"
                }
              >
                <div
                  className={
                    m.role === "user"
                      ? "max-w-[82%] rounded-2xl rounded-br-sm bg-indigo-600 px-3.5 py-2 text-white"
                      : "max-w-[82%] whitespace-pre-line rounded-2xl rounded-bl-sm border border-white/10 bg-white/10 px-3.5 py-2 text-slate-100"
                  }
                >
                  {m.content}
                </div>
              </div>
            ))}
            {loading && (
              <div className="flex justify-start">
                <div className="rounded-2xl border border-white/10 bg-white/10 px-3.5 py-2 text-xs text-slate-300">
                  Mengetik...
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          {/* Input */}
          <form
            onSubmit={sendMessage}
            className="flex gap-2 border-t border-white/10 bg-slate-950/60 p-3"
          >
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Tanya produk, harga, stok..."
              className="flex-1 rounded-xl border border-white/10 bg-slate-900 px-3 py-2 text-xs text-white outline-none focus:border-indigo-400"
            />
            <button
              type="submit"
              disabled={loading}
              className="rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-indigo-500 disabled:opacity-50"
            >
              Kirim
            </button>
          </form>
        </div>
      )}

      {/* Tombol Floating */}
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-2 rounded-full bg-indigo-600 px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-600/30 transition hover:bg-indigo-500"
      >
        <span>{open ? "✕ Tutup Chat" : "💬 Tanya AI"}</span>
      </button>
    </div>
  );
}