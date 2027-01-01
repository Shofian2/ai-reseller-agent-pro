import React, { useEffect, useState } from "react";
import AiAssistantTab from "../../components/AiAssistantTab";

const API_BASE = (import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000").replace(/\/+$/, "");

interface StoreInfo {
  id: number;
  name: string;
  slug: string;
  whatsapp_number?: string;
}

interface Category {
  id: number;
  name: string;
}

interface Product {
  id: number;
  name: string;
  sku?: string;
  category_id?: number | null;
  supplier_price?: number;
  cost_price?: number;
  selling_price?: number;
  price?: number;
  discount_price?: number | null;
  stock: number;
  variants?: string;
  image_url?: string;
  description?: string;
}

interface OrderItem {
  id?: number;
  product_name?: string;
  variant?: string;
  quantity: number;
  price?: number;
  subtotal?: number;
}

interface Order {
  id: number;
  customer_name: string;
  customer_phone: string;
  shipping_address?: string;
  customer_address?: string;
  total_amount: number;
  status: string;
  created_at?: string;
  items?: OrderItem[];
}

type TabKey = "overview" | "products" | "categories" | "orders" | "ai";

function extractErrorMessage(rawText: string, statusCode: number): string {
  if (!rawText) return `HTTP ${statusCode}`;
  try {
    const parsed = JSON.parse(rawText);
    if (typeof parsed?.detail === "string") return parsed.detail;
    if (Array.isArray(parsed?.detail) && parsed.detail[0]?.msg) {
      return String(parsed.detail[0].msg);
    }
  } catch {
    // Gunakan teks mentah bila respons bukan JSON
  }
  return rawText;
}

export default function DashboardPage() {
  const [activeTab, setActiveTab] = useState<TabKey>("overview");
  const [store, setStore] = useState<StoreInfo | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [exportingCsv, setExportingCsv] = useState(false);
  const [refreshingOrders, setRefreshingOrders] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  // Form Kategori
  const [newCategory, setNewCategory] = useState("");

  // Form Tambah Produk
  const [prodName, setProdName] = useState("");
  const [prodCatId, setProdCatId] = useState("");
  const [prodSku, setProdSku] = useState("");
  const [prodCost, setProdCost] = useState("");
  const [prodPrice, setProdPrice] = useState("");
  const [prodDiscount, setProdDiscount] = useState("");
  const [prodStock, setProdStock] = useState("10");
  const [prodVariants, setProdVariants] = useState("");
  const [prodImage, setProdImage] = useState("");
  const [prodDesc, setProdDesc] = useState("");

  // Modal & Form Edit Produk
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [editName, setEditName] = useState("");
  const [editCatId, setEditCatId] = useState("");
  const [editSku, setEditSku] = useState("");
  const [editSupplierPrice, setEditSupplierPrice] = useState("");
  const [editPrice, setEditPrice] = useState("");
  const [editDiscount, setEditDiscount] = useState("");
  const [editStock, setEditStock] = useState("0");
  const [editVariants, setEditVariants] = useState("");
  const [editImage, setEditImage] = useState("");
  const [editDesc, setEditDesc] = useState("");
  const [editError, setEditError] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);
  const [uploadingEditImage, setUploadingEditImage] = useState(false);

  const getToken = () =>
    localStorage.getItem("owner_token") ||
    localStorage.getItem("token") ||
    localStorage.getItem("access_token") ||
    "";

  const handleLogout = () => {
    localStorage.removeItem("owner_token");
    localStorage.removeItem("token");
    localStorage.removeItem("access_token");
    window.location.href = "/";
  };

  const apiFetch = async (path: string, options: RequestInit = {}) => {
    const token = getToken();
    const res = await fetch(`${API_BASE}/api/v1${path}`, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(options.headers || {}),
      },
    });
    if (res.status === 401) {
      throw new Error("Unauthorized");
    }
    if (!res.ok) {
      const text = await res.text();
      throw new Error(extractErrorMessage(text, res.status));
    }
    return res.json();
  };

  const uploadImageFile = async (file: File): Promise<string> => {
    const formData = new FormData();
    formData.append("file", file);

    const token = getToken();
    const res = await fetch(`${API_BASE}/api/v1/owner/upload-image`, {
      method: "POST",
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body: formData,
    });

    if (!res.ok) {
      const text = await res.text();
      throw new Error(extractErrorMessage(text, res.status));
    }

    const data = await res.json();
    return String(data.image_url || "");
  };

  const loadAll = async () => {
    try {
      setError("");
      setLoading(true);
      const [meData, catData, prodData, orderData] = await Promise.all([
        apiFetch("/store/me").catch(() => null),
        apiFetch("/categories").catch(() => []),
        apiFetch("/products").catch(() => []),
        apiFetch("/owner/orders").catch(() => []),
      ]);
      if (meData) setStore(meData);
      setCategories(Array.isArray(catData) ? catData : []);
      setProducts(Array.isArray(prodData) ? prodData : []);
      setOrders(Array.isArray(orderData) ? orderData : []);
    } catch (err: any) {
      setError(err.message || "Gagal memuat data");
    } finally {
      setLoading(false);
    }
  };

  const showToast = (msg: string) => {
    setMessage(msg);
    setTimeout(() => setMessage(""), 3000);
  };

  const handleRefreshOrders = async (showNotice = true) => {
    try {
      setError("");
      setRefreshingOrders(true);
      const orderData = await apiFetch("/owner/orders");
      setOrders(Array.isArray(orderData) ? orderData : []);
      if (showNotice) {
        showToast("Daftar pesanan berhasil diperbarui!");
      }
    } catch (err: any) {
      setError(err.message || "Gagal memuat ulang pesanan");
    } finally {
      setRefreshingOrders(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  useEffect(() => {
    if (!editingProduct) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !savingEdit && !uploadingEditImage) {
        setEditingProduct(null);
        setEditError("");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [editingProduct, savingEdit, uploadingEditImage]);

  const handleUploadImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setError("");
      setUploadingImage(true);
      const imageUrl = await uploadImageFile(file);
      setProdImage(imageUrl);
      showToast("Foto produk berhasil diupload!");
    } catch (err: any) {
      setError(err.message || "Gagal mengupload gambar");
    } finally {
      setUploadingImage(false);
      e.target.value = "";
    }
  };

  const handleUploadEditImage = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setEditError("");
      setUploadingEditImage(true);
      const imageUrl = await uploadImageFile(file);
      setEditImage(imageUrl);
      showToast("Foto baru berhasil diupload! Klik Simpan Perubahan.");
    } catch (err: any) {
      setEditError(err.message || "Gagal mengupload gambar");
    } finally {
      setUploadingEditImage(false);
      e.target.value = "";
    }
  };

  const handleExportCsv = async () => {
    try {
      setError("");
      setExportingCsv(true);
      const token = getToken();
      const res = await fetch(`${API_BASE}/api/v1/owner/orders/export-csv`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });

      if (!res.ok) {
        throw new Error(`Gagal export CSV (HTTP ${res.status})`);
      }

      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `laporan-pesanan-${store?.slug || "toko"}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      showToast("Laporan pesanan CSV berhasil diunduh!");
    } catch (err: any) {
      setError(err.message || "Gagal mengekspor CSV");
    } finally {
      setExportingCsv(false);
    }
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCategory.trim()) return;
    try {
      setError("");
      await apiFetch("/categories", {
        method: "POST",
        body: JSON.stringify({ name: newCategory.trim() }),
      });
      setNewCategory("");
      showToast("Kategori berhasil ditambahkan");
      loadAll();
    } catch (err: any) {
      setError(err.message || "Gagal menambah kategori");
    }
  };

  const handleDeleteCategory = async (id: number) => {
    try {
      setError("");
      await apiFetch(`/categories/${id}`, { method: "DELETE" });
      showToast("Kategori dihapus");
      loadAll();
    } catch (err: any) {
      setError(err.message || "Gagal menghapus kategori");
    }
  };

  const handleAddProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prodName.trim() || !prodPrice) return;

    const sellingPrice = Number(prodPrice || 0);
    const supplierPrice = Number(prodCost || 0);
    const parsedDiscount =
      prodDiscount.trim() === "" ? null : Number(prodDiscount);
    const finalDiscount =
      parsedDiscount !== null &&
      !Number.isNaN(parsedDiscount) &&
      parsedDiscount > 0
        ? parsedDiscount
        : null;

    if (finalDiscount !== null && finalDiscount >= sellingPrice) {
      setError("Harga diskon harus lebih kecil dari harga jual.");
      return;
    }

    try {
      setError("");
      await apiFetch("/products", {
        method: "POST",
        body: JSON.stringify({
          name: prodName.trim(),
          category_id: prodCatId ? Number(prodCatId) : null,
          sku: prodSku.trim(),
          supplier_price: supplierPrice,
          selling_price: sellingPrice,
          discount_price: finalDiscount,
          stock: Number(prodStock || 0),
          variants: prodVariants.trim(),
          image_url: prodImage.trim(),
          description: prodDesc.trim(),
        }),
      });
      setProdName("");
      setProdCatId("");
      setProdSku("");
      setProdCost("");
      setProdPrice("");
      setProdDiscount("");
      setProdStock("10");
      setProdVariants("");
      setProdImage("");
      setProdDesc("");
      showToast("Produk berhasil disimpan");
      loadAll();
    } catch (err: any) {
      setError(err.message || "Gagal menyimpan produk");
    }
  };

  const openEditModal = (product: Product) => {
    setEditError("");
    setEditingProduct(product);
    setEditName(product.name ?? "");
    setEditCatId(product.category_id ? String(product.category_id) : "");
    setEditSku(product.sku ?? "");
    setEditSupplierPrice(
      product.supplier_price !== undefined && product.supplier_price !== null
        ? String(product.supplier_price)
        : product.cost_price !== undefined && product.cost_price !== null
        ? String(product.cost_price)
        : "0"
    );
    setEditPrice(
      product.selling_price !== undefined && product.selling_price !== null
        ? String(product.selling_price)
        : product.price !== undefined && product.price !== null
        ? String(product.price)
        : "0"
    );
    setEditDiscount(
      product.discount_price !== null &&
        product.discount_price !== undefined &&
        Number(product.discount_price) > 0
        ? String(product.discount_price)
        : ""
    );
    setEditStock(String(product.stock ?? 0));
    setEditVariants(product.variants ?? "");
    setEditImage(product.image_url ?? "");
    setEditDesc(product.description ?? "");
  };

  const closeEditModal = () => {
    if (savingEdit || uploadingEditImage) return;
    setEditingProduct(null);
    setEditError("");
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct) return;

    const trimmedName = editName.trim();
    if (trimmedName.length < 2) {
      setEditError("Nama produk wajib diisi minimal 2 karakter.");
      return;
    }

    if (editPrice.trim() === "") {
      setEditError("Harga jual wajib diisi.");
      return;
    }
    const parsedPrice = Number(editPrice);
    if (Number.isNaN(parsedPrice) || parsedPrice < 0) {
      setEditError("Harga jual harus berupa angka 0 atau lebih.");
      return;
    }

    const parsedSupplierPrice =
      editSupplierPrice.trim() === "" ? 0 : Number(editSupplierPrice);
    if (Number.isNaN(parsedSupplierPrice) || parsedSupplierPrice < 0) {
      setEditError("Harga supplier harus berupa angka 0 atau lebih.");
      return;
    }

    const parsedDiscount =
      editDiscount.trim() === "" ? null : Number(editDiscount);
    if (
      parsedDiscount !== null &&
      (Number.isNaN(parsedDiscount) || parsedDiscount < 0)
    ) {
      setEditError("Harga diskon harus berupa angka 0 atau lebih.");
      return;
    }
    if (
      parsedDiscount !== null &&
      parsedDiscount > 0 &&
      parsedDiscount >= parsedPrice
    ) {
      setEditError("Harga diskon harus lebih kecil dari harga jual.");
      return;
    }
    const finalDiscount =
      parsedDiscount !== null && parsedDiscount > 0 ? parsedDiscount : null;

    const parsedStock = editStock.trim() === "" ? 0 : Number(editStock);
    if (
      Number.isNaN(parsedStock) ||
      parsedStock < 0 ||
      !Number.isInteger(parsedStock)
    ) {
      setEditError("Stok harus berupa bilangan bulat 0 atau lebih.");
      return;
    }

    try {
      setEditError("");
      setError("");
      setSavingEdit(true);

      await apiFetch(`/products/${editingProduct.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          name: trimmedName,
          category_id: editCatId ? Number(editCatId) : null,
          sku: editSku.trim(),
          supplier_price: parsedSupplierPrice,
          selling_price: parsedPrice,
          discount_price: finalDiscount,
          stock: parsedStock,
          variants: editVariants.trim(),
          image_url: editImage.trim(),
          description: editDesc.trim(),
        }),
      });

      setEditingProduct(null);
      showToast(`Produk "${trimmedName}" berhasil diperbarui!`);
      await loadAll();
    } catch (err: any) {
      setEditError(err.message || "Gagal memperbarui produk");
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDeleteProduct = async (id: number) => {
    try {
      setError("");
      await apiFetch(`/products/${id}`, { method: "DELETE" });
      showToast("Produk dihapus");
      loadAll();
    } catch (err: any) {
      setError(err.message || "Gagal menghapus produk");
    }
  };

  const handleUpdateOrderStatus = async (orderId: number, status: string) => {
    try {
      setError("");
      await apiFetch(`/owner/orders/${orderId}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status: status.toLowerCase() }),
      });
      showToast(
        `Status pesanan #${orderId} diubah ke ${status.toUpperCase()}`
      );
      await handleRefreshOrders(false);
    } catch (err: any) {
      setError(err.message || "Gagal memperbarui status pesanan");
    }
  };

  const formatRupiah = (n: number) =>
    "Rp " + Math.round(n || 0).toLocaleString("id-ID");

  const getCategoryName = (categoryId?: number | null) => {
    if (!categoryId) return "";
    return categories.find((c) => c.id === categoryId)?.name || "";
  };

  const totalStock = products.reduce((sum, p) => sum + Number(p.stock || 0), 0);
  const potentialProfit = products.reduce((sum, p) => {
    const sell = Number(p.selling_price ?? p.price ?? 0);
    const cost = Number(p.supplier_price ?? p.cost_price ?? 0);
    return sum + Math.max(0, sell - cost) * Number(p.stock || 0);
  }, 0);

  return (
    <div className="min-h-screen bg-[#070814] p-4 text-slate-100 md:p-8">
      <div className="mx-auto max-w-6xl space-y-6">
        {/* Header Bar */}
        <header className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-white/10 bg-white/5 p-5 backdrop-blur-md">
          <div>
            <h1 className="text-xl font-bold text-white">
              {store?.name || "Owner Dashboard"}
            </h1>
            {store?.slug && (
              <a
                href={`/toko/${store.slug}`}
                target="_blank"
                rel="noreferrer"
                className="text-sm text-indigo-300 hover:text-indigo-200 hover:underline"
              >
                Link Toko: /toko/{store.slug} ↗
              </a>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                ["overview", "Overview"],
                ["products", `Produk (${products.length})`],
                ["categories", `Kategori (${categories.length})`],
                ["orders", `Pesanan (${orders.length})`],
                ["ai", "AI Assistant"],
              ] as [TabKey, string][]
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => {
                  setActiveTab(key);
                  if (key === "orders") {
                    handleRefreshOrders(false);
                  }
                }}
                className={
                  activeTab === key
                    ? "rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white shadow-lg"
                    : "rounded-xl border border-white/10 bg-white/5 px-3.5 py-2 text-xs text-slate-300 transition hover:bg-white/10"
                }
              >
                {label}
              </button>
            ))}
            <button
              type="button"
              onClick={handleLogout}
              className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2 text-xs font-medium text-rose-200 transition hover:bg-rose-500/20"
            >
              Logout
            </button>
          </div>
        </header>

        {/* Notifikasi */}
        {error && (
          <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
            {error}
          </div>
        )}
        {message && (
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200">
            {message}
          </div>
        )}

        {loading ? (
          <div className="rounded-2xl border border-white/10 bg-white/5 p-8 text-center text-sm text-slate-400">
            Memuat data dashboard...
          </div>
        ) : (
          <>
            {/* TAB: OVERVIEW */}
            {activeTab === "overview" && (
              <div className="space-y-6">
                <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                  <div className="rounded-2xl border border-white/10 bg-white/5 p-5 backdrop-blur-md">
                    <p className="text-xs text-slate-400">Total Produk</p>
                    <p className="mt-1 text-3xl font-bold text-white">
                      {products.length}
                    </p>
                    <p className="mt-1 text-xs text-slate-400">
                      Total Stok: {totalStock} pcs
                    </p>
                  </div>
                  <div className="rounded-2xl border border-white/10 bg-white/5 p-5 backdrop-blur-md">
                    <p className="text-xs text-slate-400">Total Kategori</p>
                    <p className="mt-1 text-3xl font-bold text-white">
                      {categories.length}
                    </p>
                    <p className="mt-1 text-xs text-slate-400">
                      Siap untuk etalase toko
                    </p>
                  </div>
                  <div className="rounded-2xl border border-white/10 bg-white/5 p-5 backdrop-blur-md">
                    <p className="text-xs text-slate-400">
                      Potensi Profit (Stok)
                    </p>
                    <p className="mt-1 text-3xl font-bold text-emerald-400">
                      {formatRupiah(potentialProfit)}
                    </p>
                    <p className="mt-1 text-xs text-slate-400">
                      Harga Jual - Harga Supplier
                    </p>
                  </div>
                </div>

                {/* Tambah Produk Cepat + Upload Foto */}
                <form
                  onSubmit={handleAddProduct}
                  className="rounded-2xl border border-white/10 bg-white/5 p-6 backdrop-blur-md"
                >
                  <h2 className="mb-4 text-base font-semibold text-white">
                    + Tambah Produk Baru
                  </h2>
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                    <input
                      value={prodName}
                      onChange={(e) => setProdName(e.target.value)}
                      placeholder="Nama Produk"
                      required
                      className="rounded-xl border border-white/10 bg-slate-900/70 px-3 py-2 text-sm text-white outline-none focus:border-indigo-400"
                    />
                    <select
                      value={prodCatId}
                      onChange={(e) => setProdCatId(e.target.value)}
                      className="rounded-xl border border-white/10 bg-slate-900/70 px-3 py-2 text-sm text-white outline-none focus:border-indigo-400"
                    >
                      <option value="">-- Pilih Kategori --</option>
                      {categories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                    <input
                      value={prodSku}
                      onChange={(e) => setProdSku(e.target.value)}
                      placeholder="SKU (opsional)"
                      className="rounded-xl border border-white/10 bg-slate-900/70 px-3 py-2 text-sm text-white outline-none focus:border-indigo-400"
                    />
                    <input
                      type="number"
                      min="0"
                      value={prodCost}
                      onChange={(e) => setProdCost(e.target.value)}
                      placeholder="Harga Supplier (Rp)"
                      className="rounded-xl border border-white/10 bg-slate-900/70 px-3 py-2 text-sm text-white outline-none focus:border-indigo-400"
                    />
                    <input
                      type="number"
                      min="0"
                      value={prodPrice}
                      onChange={(e) => setProdPrice(e.target.value)}
                      placeholder="Harga Jual (Rp)"
                      required
                      className="rounded-xl border border-white/10 bg-slate-900/70 px-3 py-2 text-sm text-white outline-none focus:border-indigo-400"
                    />
                    <input
                      type="number"
                      min="0"
                      value={prodDiscount}
                      onChange={(e) => setProdDiscount(e.target.value)}
                      placeholder="Harga Diskon (opsional)"
                      className="rounded-xl border border-white/10 bg-slate-900/70 px-3 py-2 text-sm text-white outline-none focus:border-indigo-400"
                    />
                    <input
                      type="number"
                      min="0"
                      step="1"
                      value={prodStock}
                      onChange={(e) => setProdStock(e.target.value)}
                      placeholder="Stok"
                      className="rounded-xl border border-white/10 bg-slate-900/70 px-3 py-2 text-sm text-white outline-none focus:border-indigo-400"
                    />
                    <input
                      value={prodVariants}
                      onChange={(e) => setProdVariants(e.target.value)}
                      placeholder="Varian (mis: Hitam, Sage, Milo)"
                      className="rounded-xl border border-white/10 bg-slate-900/70 px-3 py-2 text-sm text-white outline-none focus:border-indigo-400"
                    />
                    <div className="flex gap-2">
                      <input
                        value={prodImage}
                        onChange={(e) => setProdImage(e.target.value)}
                        placeholder="URL / Upload Foto"
                        className="w-full rounded-xl border border-white/10 bg-slate-900/70 px-3 py-2 text-sm text-white outline-none focus:border-indigo-400"
                      />
                      <label className="flex shrink-0 cursor-pointer items-center rounded-xl border border-indigo-400/40 bg-indigo-500/20 px-3 py-2 text-xs font-medium text-indigo-200 transition hover:bg-indigo-500/30">
                        {uploadingImage ? "Uploading..." : "Upload"}
                        <input
                          type="file"
                          accept=".jpg,.jpeg,.png,.webp"
                          onChange={handleUploadImage}
                          disabled={uploadingImage}
                          className="hidden"
                        />
                      </label>
                    </div>
                  </div>

                  {prodImage && (
                    <div className="mt-3 flex items-center gap-3 rounded-xl border border-white/10 bg-slate-900/50 p-2.5">
                      <img
                        src={prodImage}
                        alt="Preview produk"
                        className="h-14 w-14 rounded-lg object-cover"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-medium text-emerald-300">
                          Preview Foto Siap Disimpan
                        </p>
                        <p className="truncate text-[11px] text-slate-400">
                          {prodImage}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setProdImage("")}
                        className="rounded-lg bg-rose-500/15 px-2.5 py-1 text-xs text-rose-300 hover:bg-rose-500/25"
                      >
                        Hapus
                      </button>
                    </div>
                  )}

                  <div className="mt-3 flex flex-col gap-3 md:flex-row">
                    <textarea
                      value={prodDesc}
                      onChange={(e) => setProdDesc(e.target.value)}
                      placeholder="Deskripsi produk..."
                      rows={2}
                      className="flex-1 rounded-xl border border-white/10 bg-slate-900/70 px-3 py-2 text-sm text-white outline-none focus:border-indigo-400"
                    />
                    <button
                      type="submit"
                      className="rounded-xl bg-indigo-600 px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-500"
                    >
                      Simpan Produk
                    </button>
                  </div>
                </form>
              </div>
            )}

            {/* TAB: PRODUK */}
            {activeTab === "products" && (
              <div className="rounded-2xl border border-white/10 bg-white/5 p-6 backdrop-blur-md">
                <h2 className="mb-4 text-base font-semibold text-white">
                  Daftar Produk
                </h2>
                {products.length === 0 ? (
                  <p className="text-sm text-slate-400">
                    Belum ada produk. Tambahkan dari tab Overview.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b border-white/10 text-xs text-slate-400">
                        <tr>
                          <th className="py-2 pr-4">Produk</th>
                          <th className="py-2 pr-4">Harga Jual</th>
                          <th className="py-2 pr-4">Stok</th>
                          <th className="py-2 text-right">Aksi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/5">
                        {products.map((p) => {
                          const sell = Number(p.selling_price ?? p.price ?? 0);
                          const disc =
                            p.discount_price !== null &&
                            p.discount_price !== undefined
                              ? Number(p.discount_price)
                              : 0;
                          const hasDiscount = disc > 0 && disc < sell;
                          const categoryName = getCategoryName(p.category_id);

                          return (
                            <tr key={p.id}>
                              <td className="py-3 pr-4 font-medium text-white">
                                <div className="flex items-center gap-3">
                                  {p.image_url ? (
                                    <img
                                      src={p.image_url}
                                      alt={p.name}
                                      className="h-10 w-10 shrink-0 rounded-lg object-cover"
                                    />
                                  ) : (
                                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white/10 text-xs text-slate-400">
                                      Img
                                    </div>
                                  )}
                                  <div className="min-w-0">
                                    <p className="truncate font-medium text-white">
                                      {p.name}
                                    </p>
                                    {(categoryName || p.sku) && (
                                      <p className="truncate text-[11px] font-normal text-slate-400">
                                        {categoryName ? categoryName : ""}
                                        {categoryName && p.sku ? " • " : ""}
                                        {p.sku ? `SKU: ${p.sku}` : ""}
                                      </p>
                                    )}
                                  </div>
                                </div>
                              </td>
                              <td className="py-3 pr-4">
                                {hasDiscount ? (
                                  <div>
                                    <span className="font-medium text-emerald-300">
                                      {formatRupiah(disc)}
                                    </span>
                                    <span className="ml-2 text-xs text-slate-400 line-through">
                                      {formatRupiah(sell)}
                                    </span>
                                  </div>
                                ) : (
                                  <span className="text-emerald-300">
                                    {formatRupiah(sell)}
                                  </span>
                                )}
                              </td>
                              <td className="py-3 pr-4">{p.stock} pcs</td>
                              <td className="py-3 text-right">
                                <div className="flex items-center justify-end gap-2">
                                  <button
                                    type="button"
                                    onClick={() => openEditModal(p)}
                                    className="rounded-lg border border-indigo-400/30 bg-indigo-500/20 px-3 py-1 text-xs font-medium text-indigo-200 transition hover:bg-indigo-500/30"
                                  >
                                    Edit
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteProduct(p.id)}
                                    className="rounded-lg bg-rose-500/15 px-3 py-1 text-xs text-rose-300 transition hover:bg-rose-500/25"
                                  >
                                    Hapus
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {/* TAB: KATEGORI */}
            {activeTab === "categories" && (
              <div className="rounded-2xl border border-white/10 bg-white/5 p-6 backdrop-blur-md">
                <h2 className="mb-4 text-base font-semibold text-white">
                  Kelola Kategori
                </h2>
                <form onSubmit={handleAddCategory} className="mb-5 flex gap-3">
                  <input
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value)}
                    placeholder="Nama kategori baru..."
                    className="flex-1 rounded-xl border border-white/10 bg-slate-900/70 px-3 py-2 text-sm text-white outline-none focus:border-indigo-400"
                  />
                  <button
                    type="submit"
                    className="rounded-xl bg-indigo-600 px-5 py-2 text-sm font-medium text-white hover:bg-indigo-500"
                  >
                    Tambah
                  </button>
                </form>

                <div className="space-y-2">
                  {categories.map((c) => (
                    <div
                      key={c.id}
                      className="flex items-center justify-between rounded-xl border border-white/10 bg-slate-900/50 px-4 py-2.5 text-sm"
                    >
                      <span>{c.name}</span>
                      <button
                        type="button"
                        onClick={() => handleDeleteCategory(c.id)}
                        className="rounded-lg bg-rose-500/15 px-3 py-1 text-xs text-rose-300 hover:bg-rose-500/25"
                      >
                        Hapus
                      </button>
                    </div>
                  ))}
                  {categories.length === 0 && (
                    <p className="text-sm text-slate-400">
                      Belum ada kategori.
                    </p>
                  )}
                </div>
              </div>
            )}

            {/* TAB: PESANAN */}
            {activeTab === "orders" && (
              <div className="rounded-2xl border border-white/10 bg-white/5 p-6 backdrop-blur-md">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <h2 className="text-base font-semibold text-white">
                    Daftar Pesanan Masuk
                  </h2>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleRefreshOrders(true)}
                      disabled={refreshingOrders}
                      className="rounded-xl border border-indigo-400/40 bg-indigo-500/15 px-4 py-2 text-xs font-semibold text-indigo-200 transition hover:bg-indigo-500/25 disabled:opacity-50"
                    >
                      {refreshingOrders ? "Memuat..." : "🔄 Refresh"}
                    </button>
                    <button
                      type="button"
                      onClick={handleExportCsv}
                      disabled={exportingCsv}
                      className="rounded-xl border border-emerald-400/40 bg-emerald-500/15 px-4 py-2 text-xs font-semibold text-emerald-200 transition hover:bg-emerald-500/25 disabled:opacity-50"
                    >
                      {exportingCsv ? "Mengunduh..." : "⬇ Export Laporan CSV"}
                    </button>
                  </div>
                </div>

                {orders.length === 0 ? (
                  <p className="text-sm text-slate-400">
                    Belum ada pesanan masuk.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {orders.map((o) => {
                      const address =
                        o.shipping_address || o.customer_address || "";
                      return (
                        <div
                          key={o.id}
                          className="rounded-xl border border-white/10 bg-slate-900/60 p-4"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <div>
                              <p className="font-semibold text-white">
                                #{o.id} — {o.customer_name} ({o.customer_phone})
                              </p>
                              {address && (
                                <p className="text-xs text-slate-400">
                                  {address}
                                </p>
                              )}
                            </div>
                            <div className="flex items-center gap-3">
                              <span className="font-semibold text-emerald-300">
                                {formatRupiah(o.total_amount)}
                              </span>
                              <select
                                value={(o.status || "pending").toLowerCase()}
                                onChange={(e) =>
                                  handleUpdateOrderStatus(o.id, e.target.value)
                                }
                                className="rounded-lg border border-white/15 bg-slate-950 px-2.5 py-1.5 text-xs text-white"
                              >
                                <option value="pending">PENDING</option>
                                <option value="confirmed">CONFIRMED</option>
                                <option value="shipped">SHIPPED</option>
                                <option value="completed">COMPLETED</option>
                                <option value="cancelled">CANCELLED</option>
                              </select>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* TAB: AI ASSISTANT */}
            {activeTab === "ai" && (
              <AiAssistantTab products={products} token={getToken()} />
            )}
          </>
        )}
      </div>

      {/* MODAL EDIT PRODUK */}
      {editingProduct && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              closeEditModal();
            }
          }}
        >
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-white/10 bg-[#0d1025] p-6 shadow-2xl">
            <div className="mb-5 flex items-start justify-between gap-4">
              <div>
                <h3 className="text-lg font-bold text-white">Edit Produk</h3>
                <p className="text-xs text-slate-400">
                  ID #{editingProduct.id} — {editingProduct.name}
                </p>
              </div>
              <button
                type="button"
                onClick={closeEditModal}
                disabled={savingEdit || uploadingEditImage}
                className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-xs text-slate-300 transition hover:bg-white/10 disabled:opacity-50"
              >
                ✕
              </button>
            </div>

            {editError && (
              <div className="mb-4 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-sm text-rose-200">
                {editError}
              </div>
            )}

            <form onSubmit={handleSaveEdit} className="space-y-4">
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <div className="md:col-span-2">
                  <label className="mb-1 block text-xs text-slate-300">
                    Nama Produk *
                  </label>
                  <input
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    placeholder="Nama Produk"
                    required
                    className="w-full rounded-xl border border-white/10 bg-slate-900/80 px-3 py-2 text-sm text-white outline-none focus:border-indigo-400"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs text-slate-300">
                    Kategori
                  </label>
                  <select
                    value={editCatId}
                    onChange={(e) => setEditCatId(e.target.value)}
                    className="w-full rounded-xl border border-white/10 bg-slate-900/80 px-3 py-2 text-sm text-white outline-none focus:border-indigo-400"
                  >
                    <option value="">-- Tanpa Kategori --</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs text-slate-300">
                    SKU (opsional)
                  </label>
                  <input
                    value={editSku}
                    onChange={(e) => setEditSku(e.target.value)}
                    placeholder="Contoh: HJB-001"
                    className="w-full rounded-xl border border-white/10 bg-slate-900/80 px-3 py-2 text-sm text-white outline-none focus:border-indigo-400"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs text-slate-300">
                    Harga Supplier (Rp)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={editSupplierPrice}
                    onChange={(e) => setEditSupplierPrice(e.target.value)}
                    placeholder="0"
                    className="w-full rounded-xl border border-white/10 bg-slate-900/80 px-3 py-2 text-sm text-white outline-none focus:border-indigo-400"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs text-slate-300">
                    Harga Jual (Rp) *
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={editPrice}
                    onChange={(e) => setEditPrice(e.target.value)}
                    placeholder="0"
                    required
                    className="w-full rounded-xl border border-white/10 bg-slate-900/80 px-3 py-2 text-sm text-white outline-none focus:border-indigo-400"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs text-slate-300">
                    Harga Diskon (kosongkan jika tidak ada)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={editDiscount}
                    onChange={(e) => setEditDiscount(e.target.value)}
                    placeholder="Harus lebih kecil dari harga jual"
                    className="w-full rounded-xl border border-white/10 bg-slate-900/80 px-3 py-2 text-sm text-white outline-none focus:border-indigo-400"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs text-slate-300">
                    Stok (pcs)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={editStock}
                    onChange={(e) => setEditStock(e.target.value)}
                    placeholder="0"
                    className="w-full rounded-xl border border-white/10 bg-slate-900/80 px-3 py-2 text-sm text-white outline-none focus:border-indigo-400"
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="mb-1 block text-xs text-slate-300">
                    Varian (pisahkan koma)
                  </label>
                  <input
                    value={editVariants}
                    onChange={(e) => setEditVariants(e.target.value)}
                    placeholder="Mis: Hitam, Sage, Milo"
                    className="w-full rounded-xl border border-white/10 bg-slate-900/80 px-3 py-2 text-sm text-white outline-none focus:border-indigo-400"
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="mb-1 block text-xs text-slate-300">
                    Foto Produk (URL atau Upload Baru)
                  </label>
                  <div className="flex gap-2">
                    <input
                      value={editImage}
                      onChange={(e) => setEditImage(e.target.value)}
                      placeholder="https://... atau upload file lokal"
                      className="w-full rounded-xl border border-white/10 bg-slate-900/80 px-3 py-2 text-sm text-white outline-none focus:border-indigo-400"
                    />
                    <label className="flex shrink-0 cursor-pointer items-center rounded-xl border border-indigo-400/40 bg-indigo-500/20 px-3.5 py-2 text-xs font-medium text-indigo-200 transition hover:bg-indigo-500/30">
                      {uploadingEditImage ? "Uploading..." : "Upload"}
                      <input
                        type="file"
                        accept=".jpg,.jpeg,.png,.webp"
                        onChange={handleUploadEditImage}
                        disabled={uploadingEditImage || savingEdit}
                        className="hidden"
                      />
                    </label>
                  </div>

                  {editImage.trim() ? (
                    <div className="mt-2.5 flex items-center gap-3 rounded-xl border border-white/10 bg-slate-900/60 p-2.5">
                      <img
                        src={editImage}
                        alt="Preview foto edit"
                        className="h-14 w-14 shrink-0 rounded-lg object-cover"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-medium text-emerald-300">
                          Foto Produk Aktif
                        </p>
                        <p className="truncate text-[11px] text-slate-400">
                          {editImage}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setEditImage("")}
                        disabled={savingEdit || uploadingEditImage}
                        className="rounded-lg bg-rose-500/15 px-2.5 py-1 text-xs text-rose-300 transition hover:bg-rose-500/25 disabled:opacity-50"
                      >
                        Hapus Foto
                      </button>
                    </div>
                  ) : (
                    <p className="mt-1.5 text-[11px] text-slate-400">
                      Tidak ada foto produk. Anda bisa menempel URL, klik Upload,
                      atau biarkan kosong.
                    </p>
                  )}
                </div>

                <div className="md:col-span-2">
                  <label className="mb-1 block text-xs text-slate-300">
                    Deskripsi Produk
                  </label>
                  <textarea
                    value={editDesc}
                    onChange={(e) => setEditDesc(e.target.value)}
                    placeholder="Deskripsi lengkap produk..."
                    rows={3}
                    className="w-full rounded-xl border border-white/10 bg-slate-900/80 px-3 py-2 text-sm text-white outline-none focus:border-indigo-400"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 border-t border-white/10 pt-4">
                <button
                  type="button"
                  onClick={closeEditModal}
                  disabled={savingEdit || uploadingEditImage}
                  className="rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-sm text-slate-300 transition hover:bg-white/10 disabled:opacity-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingEdit || uploadingEditImage}
                  className="rounded-xl bg-indigo-600 px-5 py-2 text-sm font-semibold text-white transition hover:bg-indigo-500 disabled:opacity-50"
                >
                  {savingEdit ? "Menyimpan..." : "Simpan Perubahan"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}