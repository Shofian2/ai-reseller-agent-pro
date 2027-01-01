import AiChatWidget from "../../components/AiChatWidget";
import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import {
  MessageCircle,
  Minus,
  Plus,
  Search,
  ShoppingBag,
  ShoppingCart,
  Store as StoreIcon,
  Trash2,
  X,
} from "lucide-react";

const API_BASE = `${(import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000").replace(/\/+$/, "")}/api/v1`;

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

interface CartItem {
  product: PublicProduct;
  variant: string;
  quantity: number;
}

const formatIDR = (val: number) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(val || 0);

const getUnitPrice = (p: PublicProduct) =>
  p.discount_price && p.discount_price < p.selling_price ? p.discount_price : p.selling_price;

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

  // State Keranjang & Checkout
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [shippingAddress, setShippingAddress] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [checkoutError, setCheckoutError] = useState("");
  const [lastOrder, setLastOrder] = useState<{
    order_code: string;
    total_amount: number;
    whatsapp_url: string;
  } | null>(null);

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

  useEffect(() => {
    if (slug) loadStore();
  }, [slug]);

  const filteredProducts = products.filter((p) => {
    const matchCat = selectedCategory === null || p.category_id === selectedCategory;
    const matchSearch =
      p.name.toLowerCase().includes(search.toLowerCase()) ||
      p.description.toLowerCase().includes(search.toLowerCase());
    return matchCat && matchSearch;
  });

  function addToCart(product: PublicProduct, variant: string) {
    if (product.stock <= 0) return;
    setCart((prev) => {
      const idx = prev.findIndex((i) => i.product.id === product.id && i.variant === variant);
      if (idx >= 0) {
        const next = [...prev];
        if (next[idx].quantity < product.stock) {
          next[idx] = { ...next[idx], quantity: next[idx].quantity + 1 };
        }
        return next;
      }
      return [...prev, { product, variant, quantity: 1 }];
    });
    setSelectedProduct(null);
    setCartOpen(true);
  }

  function updateQty(index: number, delta: number) {
    setCart((prev) => {
      const next = [...prev];
      const item = next[index];
      const newQty = item.quantity + delta;
      if (newQty <= 0) {
        next.splice(index, 1);
      } else if (newQty <= item.product.stock) {
        next[index] = { ...item, quantity: newQty };
      }
      return next;
    });
  }

  function removeItem(index: number) {
    setCart((prev) => prev.filter((_, i) => i !== index));
  }

  const cartCount = cart.reduce((sum, i) => sum + i.quantity, 0);
  const cartTotal = cart.reduce((sum, i) => sum + getUnitPrice(i.product) * i.quantity, 0);

  async function handleCheckout(e: React.FormEvent) {
    e.preventDefault();
    if (cart.length === 0) return;
    setCheckoutError("");
    setSubmitting(true);
    try {
      const res = await fetch(`${API_BASE}/public/stores/${slug}/orders`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customer_name: customerName,
          customer_phone: customerPhone,
          shipping_address: shippingAddress,
          notes,
          items: cart.map((i) => ({
            product_id: i.product.id,
            variant: i.variant,
            quantity: i.quantity,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || "Gagal memproses pesanan");

      setLastOrder(data);
      setCart([]);
      setCustomerName("");
      setCustomerPhone("");
      setShippingAddress("");
      setNotes("");
      await loadStore(); // refresh stok terbaru dari server
      window.open(data.whatsapp_url, "_blank");
    } catch (err) {
      setCheckoutError(err instanceof Error ? err.message : "Terjadi kesalahan checkout");
    } finally {
      setSubmitting(false);
    }
  }

  function openWhatsAppChat() {
    const phone = (store?.whatsapp_number || "6281234567890").replace(/\D/g, "");
    const message = `Halo ${store?.name || "Admin"}, saya tertarik dengan produk di toko Anda.`;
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

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <div className="relative flex-1 sm:w-64">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari produk..."
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-950/70 border border-slate-700 text-sm focus:outline-none focus:border-indigo-400"
              />
            </div>
            <button
              onClick={() => setCartOpen(true)}
              className="relative px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium flex items-center gap-2"
            >
              <ShoppingCart className="w-4 h-4" />
              <span className="hidden sm:inline">Keranjang</span>
              {cartCount > 0 && (
                <span className="absolute -top-2 -right-2 min-w-[20px] h-5 px-1 rounded-full bg-emerald-500 text-[11px] font-bold flex items-center justify-center">
                  {cartCount}
                </span>
              )}
            </button>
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
            const defaultVariant = p.variants ? p.variants.split(",")[0].trim() : "";
            return (
              <div
                key={p.id}
                className="glass-panel overflow-hidden flex flex-col hover:border-indigo-500/50 transition"
              >
                <div
                  onClick={() => {
                    setSelectedProduct(p);
                    setSelectedVariant(defaultVariant);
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
                        setSelectedVariant(defaultVariant);
                      }}
                      className="flex-1 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium"
                    >
                      Detail
                    </button>
                    <button
                      disabled={p.stock <= 0}
                      onClick={() => addToCart(p, defaultVariant)}
                      className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-xs font-medium flex items-center gap-1"
                    >
                      <ShoppingCart className="w-3.5 h-3.5" /> +Keranjang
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
              {formatIDR(getUnitPrice(selectedProduct))}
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
              disabled={selectedProduct.stock <= 0}
              onClick={() => addToCart(selectedProduct, selectedVariant)}
              className="mt-6 w-full py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 font-semibold text-sm flex items-center justify-center gap-2"
            >
              <ShoppingCart className="w-4 h-4" /> Tambah ke Keranjang
            </button>
          </div>
        </div>
      )}

      {/* Drawer Keranjang & Checkout */}
      {cartOpen && (
        <div className="fixed inset-0 z-40 bg-black/70 backdrop-blur-sm flex justify-end">
          <div className="w-full max-w-md bg-slate-950 border-l border-slate-800 h-full flex flex-col">
            <div className="p-4 border-b border-slate-800 flex items-center justify-between">
              <h2 className="text-base font-bold flex items-center gap-2">
                <ShoppingCart className="w-4 h-4 text-indigo-400" /> Keranjang Belanja ({cartCount})
              </h2>
              <button
                onClick={() => setCartOpen(false)}
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {lastOrder && cart.length === 0 && (
                <div className="p-4 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-sm">
                  <p className="font-bold text-emerald-400">Pesanan Berhasil Dicatat!</p>
                  <p className="text-slate-300 mt-1">
                    Kode Order: <span className="font-mono font-bold">{lastOrder.order_code}</span>
                  </p>
                  <p className="text-slate-300">
                    Total: <span className="font-bold">{formatIDR(lastOrder.total_amount)}</span>
                  </p>
                  <a
                    href={lastOrder.whatsapp_url}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-3 inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold"
                  >
                    <MessageCircle className="w-4 h-4" /> Kirim Konfirmasi via WhatsApp
                  </a>
                </div>
              )}

              {cart.length === 0 && !lastOrder && (
                <p className="text-sm text-slate-400 text-center py-10">
                  Keranjang masih kosong. Yuk pilih produk dulu!
                </p>
              )}

              {cart.map((item, idx) => (
                <div
                  key={`${item.product.id}-${item.variant}`}
                  className="p-3 rounded-xl bg-slate-900 border border-slate-800 flex gap-3"
                >
                  <div className="flex-1">
                    <p className="text-sm font-semibold">{item.product.name}</p>
                    {item.variant && (
                      <p className="text-xs text-slate-400">Varian: {item.variant}</p>
                    )}
                    <p className="text-xs font-bold text-indigo-300 mt-1">
                      {formatIDR(getUnitPrice(item.product))}
                    </p>
                    <div className="flex items-center gap-2 mt-2">
                      <button
                        onClick={() => updateQty(idx, -1)}
                        className="p-1 rounded bg-slate-800 hover:bg-slate-700"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="text-xs font-semibold w-6 text-center">{item.quantity}</span>
                      <button
                        onClick={() => updateQty(idx, 1)}
                        className="p-1 rounded bg-slate-800 hover:bg-slate-700"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                  <div className="flex flex-col items-end justify-between">
                    <button
                      onClick={() => removeItem(idx)}
                      className="text-rose-400 hover:text-rose-300 p-1"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                    <p className="text-xs font-bold">
                      {formatIDR(getUnitPrice(item.product) * item.quantity)}
                    </p>
                  </div>
                </div>
              ))}

              {cart.length > 0 && (
                <form onSubmit={handleCheckout} className="space-y-3 pt-2 border-t border-slate-800">
                  <div className="flex items-center justify-between text-sm font-bold">
                    <span>Total Belanja</span>
                    <span className="text-emerald-400">{formatIDR(cartTotal)}</span>
                  </div>

                  {checkoutError && (
                    <p className="text-xs text-rose-400 bg-rose-500/10 border border-rose-500/30 rounded-lg p-2">
                      {checkoutError}
                    </p>
                  )}

                  <input
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Nama Lengkap"
                    className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-sm focus:outline-none focus:border-indigo-400"
                  />
                  <input
                    required
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="Nomor WhatsApp (mis: 08123456789)"
                    className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-sm focus:outline-none focus:border-indigo-400"
                  />
                  <textarea
                    required
                    rows={2}
                    value={shippingAddress}
                    onChange={(e) => setShippingAddress(e.target.value)}
                    placeholder="Alamat Pengiriman Lengkap"
                    className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-sm focus:outline-none focus:border-indigo-400"
                  />
                  <input
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Catatan (opsional)"
                    className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-sm focus:outline-none focus:border-indigo-400"
                  />

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 font-semibold text-sm flex items-center justify-center gap-2"
                  >
                    <MessageCircle className="w-4 h-4" />
                    {submitting ? "Memproses Pesanan..." : "Checkout & Pesan via WhatsApp"}
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Tombol Floating WhatsApp */}
      <button
        onClick={openWhatsAppChat}
        className="fixed bottom-5 right-5 z-20 p-4 rounded-full bg-emerald-600 hover:bg-emerald-500 shadow-lg shadow-emerald-900/50 text-white flex items-center gap-2"
        title="Chat WhatsApp Toko"
      >
        <MessageCircle className="w-5 h-5" />
      </button>
<AiChatWidget slug={slug || ""} storeName={store?.name} />
    </div>
  );
}