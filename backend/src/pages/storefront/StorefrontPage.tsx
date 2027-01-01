import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { MessageCircle, Search, ShoppingBag, Store as StoreIcon, X } from "lucide-react";

const API_BASE = "http://127.0.0.1:8000/api/v1";

interface PublicStore {
  name: string;
  slug: string;
  description: string;
  whatsapp_number: string;
}

interface PublicCategory {
  id: number;
  name: string;
  slug: string;
}

interface PublicProduct {
  id: number;
  category_id: number | null;
  sku: string;
  name: string;
  description: string;
  selling_price: number;
  discount_price: number | null;
  stock: number;
  variants: string;
  image_url: string;
}

const formatIDR = (val: number) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(val || 0);

export default function StorefrontPage() {
  const { slug } = useParams<{ slug: string }>();
  const [store, setStore] = useState<PublicStore | null>(null);
  const [categories, setCategories] = useState<PublicCategory[]>([]);
  const [products, setProducts] = useState<PublicProduct[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<number | null>(null);
  const [search, setSearch] = useState("");
  const [selectedProduct, setSelectedProduct] = useState<PublicProduct | null>(null);
  const [selectedVariant, setSelectedVariant] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadStore() {
      try {
        setLoading(true);
        const res = await fetch(`${API_BASE}/public/stores/${slug}`);
        if (!res.ok) throw new Error("Toko tidak ditemukan");
        const data = await res.json();
        setStore(data.store);
        setCategories(data.categories);
        setProducts(data.products);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Gagal memuat toko");
      } finally {
        setLoading(false);
      }
    }
    if (slug) loadStore();
  }, [slug]);

  const filteredProducts = products.filter((p) => {
    const matchCat = selectedCategory === null || p.category_id === selectedCategory;
    const matchSearch =
      p.name.toLowerCase().includes(search.toLowerCase()) ||
      p.description.toLowerCase().includes(search.toLowerCase());
    return matchCat && matchSearch;
  });

  function openWhatsApp(product?: PublicProduct) {
    const phone = (store?.whatsapp_number || "6281234567890").replace(/\D/g, "");
    let message = `Halo ${store?.name || "Admin"}, saya tertarik dengan produk di toko Anda.`;
    if (product) {
      const price = product.discount_price || product.selling_price;
      message = `Halo, saya ingin memesan produk:\nNama Produk: ${product.name}\nVariasi: ${
        selectedVariant || "-"
      }\nHarga: ${formatIDR(price)}\nMohon konfirmasi ketersediaan stok. Terima kasih.`;
    }
    window.open(`https://wa.me/${phone}?text=${encodeURIComponent(message)}`, "_blank");
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-slate-400">
        Memuat katalog toko...
      </div>
    );
  }

  if (error || !store) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <div className="glass-panel p-8 text-center max-w-sm">
          <StoreIcon className="w-10 h-10 text-rose-400 mx-auto mb-3" />
          <h1 className="text-lg font-bold">Toko Tidak Ditemukan</h1>
          <p className="text-sm text-slate-400 mt-1">{error || "Periksa kembali link toko Anda."}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen pb-24">
      {/* Header Toko */}
      <header className="glass-panel rounded-none border-x-0 border-t-0 sticky top-0 z-20 px-4 py-4">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-indigo-500/20 border border-indigo-400/30 text-indigo-300">
              <ShoppingBag className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold leading-tight">{store.name}</h1>
              <p className="text-xs text-slate-400">{store.description}</p>
            </div>
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari produk..."
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-950/70 border border-slate-700 text-sm focus:outline-none focus:border-indigo-400"
            />
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 mt-6">
        {/* Filter Kategori */}
        <div className="flex gap-2 overflow-x-auto pb-2 mb-6">
          <button
            onClick={() => setSelectedCategory(null)}
            className={`px-4 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition ${
              selectedCategory === null
                ? "bg-indigo-600 text-white"
                : "bg-slate-800/80 text-slate-300 hover:bg-slate-700"
            }`}
          >
            Semua Produk
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              onClick={() => setSelectedCategory(cat.id)}
              className={`px-4 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition ${
                selectedCategory === cat.id
                  ? "bg-indigo-600 text-white"
                  : "bg-slate-800/80 text-slate-300 hover:bg-slate-700"
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>

        {/* Galeri Produk */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {filteredProducts.map((p) => {
            const hasDiscount = p.discount_price && p.discount_price < p.selling_price;
            return (
              <div
                key={p.id}
                className="glass-panel overflow-hidden flex flex-col hover:border-indigo-500/50 transition"
              >
                <div
                  onClick={() => {
                    setSelectedProduct(p);
                    setSelectedVariant(p.variants ? p.variants.split(",")[0].trim() : "");
                  }}
                  className="aspect-square bg-slate-900 flex items-center justify-center cursor-pointer overflow-hidden"
                >
                  {p.image_url ? (
                    <img
                      src={p.image_url}
                      alt={p.name}
                      className="w-full h-full object-cover hover:scale-105 transition"
                    />
                  ) : (
                    <ShoppingBag className="w-10 h-10 text-slate-700" />
                  )}
                </div>

                <div className="p-3.5 flex-1 flex flex-col">
                  <h3 className="text-sm font-semibold line-clamp-2">{p.name}</h3>
                  <div className="mt-2">
                    {hasDiscount ? (
                      <>
                        <p className="text-xs text-slate-500 line-through">
                          {formatIDR(p.selling_price)}
                        </p>
                        <p className="text-sm font-bold text-emerald-400">
                          {formatIDR(p.discount_price!)}
                        </p>
                      </>
                    ) : (
                      <p className="text-sm font-bold text-indigo-300">
                        {formatIDR(p.selling_price)}
                      </p>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-400 mt-1">
                    {p.stock > 0 ? `Stok: ${p.stock}` : "Stok habis"}
                  </p>

                  <div className="mt-auto pt-3 flex gap-2">
                    <button
                      onClick={() => {
                        setSelectedProduct(p);
                        setSelectedVariant(p.variants ? p.variants.split(",")[0].trim() : "");
                      }}
                      className="flex-1 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium"
                    >
                      Detail
                    </button>
                    <button
                      onClick={() => openWhatsApp(p)}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-medium flex items-center gap-1"
                    >
                      <MessageCircle className="w-3.5 h-3.5" /> Pesan
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {filteredProducts.length === 0 && (
          <div className="glass-panel p-10 text-center text-slate-400 text-sm">
            Belum ada produk yang cocok dengan pencarianmu.
          </div>
        )}
      </main>

      {/* Modal Detail Produk */}
      {selectedProduct && (
        <div className="fixed inset-0 z-30 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="glass-panel w-full max-w-lg p-6 relative max-h-[90vh] overflow-y-auto">
            <button
              onClick={() => setSelectedProduct(null)}
              className="absolute right-4 top-4 p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700"
            >
              <X className="w-4 h-4" />
            </button>

            <h2 className="text-lg font-bold pr-8">{selectedProduct.name}</h2>
            <p className="text-xl font-bold text-indigo-300 mt-2">
              {formatIDR(selectedProduct.discount_price || selectedProduct.selling_price)}
            </p>
            <p className="text-xs text-slate-400 mt-1">Stok tersedia: {selectedProduct.stock}</p>

            {selectedProduct.variants && (
              <div className="mt-4">
                <p className="text-xs text-slate-400 mb-2">Pilih Varian:</p>
                <div className="flex flex-wrap gap-2">
                  {selectedProduct.variants.split(",").map((v) => {
                    const clean = v.trim();
                    return (
                      <button
                        key={clean}
                        onClick={() => setSelectedVariant(clean)}
                        className={`px-3 py-1 rounded-lg text-xs border ${
                          selectedVariant === clean
                            ? "bg-indigo-600 border-indigo-400 text-white"
                            : "bg-slate-900 border-slate-700 text-slate-300"
                        }`}
                      >
                        {clean}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <p className="text-sm text-slate-300 mt-4 whitespace-pre-line">
              {selectedProduct.description || "Tidak ada deskripsi tambahan."}
            </p>

            <button
              onClick={() => openWhatsApp(selectedProduct)}
              className="mt-6 w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 font-semibold text-sm flex items-center justify-center gap-2"
            >
              <MessageCircle className="w-4 h-4" /> Pesan via WhatsApp
            </button>
          </div>
        </div>
      )}

      {/* Tombol Floating WhatsApp */}
      <button
        onClick={() => openWhatsApp()}
        className="fixed bottom-5 right-5 z-20 p-4 rounded-full bg-emerald-600 hover:bg-emerald-500 shadow-lg shadow-emerald-900/50 text-white flex items-center gap-2"
        title="Chat WhatsApp Toko"
      >
        <MessageCircle className="w-5 h-5" />
      </button>
    </div>
  );
}