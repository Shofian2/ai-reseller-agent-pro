import json
import os
import urllib.error
import urllib.request
from typing import Any, Dict, List, Tuple


def _get_gemini_config() -> Tuple[str, str]:
    api_key = (os.getenv("GEMINI_API_KEY") or "").strip().strip('"').strip("'")
    model = (
        (os.getenv("GEMINI_MODEL") or "gemini-3.5-flash-lite")
        .strip()
        .strip('"')
        .strip("'")
    )
    if model.startswith("models/"):
        model = model.split("/", 1)[1]
    return api_key, model or "gemini-3.5-flash-lite"


def _call_gemini(prompt: str) -> Tuple[str | None, str | None]:
    """Panggil Gemini REST API menggunakan GEMINI_API_KEY & GEMINI_MODEL dari environment."""
    api_key, model = _get_gemini_config()
    if not api_key:
        return None, "GEMINI_API_KEY belum diatur"

    url = (
        f"https://generativelanguage.googleapis.com/v1beta/models/"
        f"{model}:generateContent?key={api_key}"
    )
    payload = {
        "contents": [{"parts": [{"text": prompt}]}],
        "generationConfig": {"temperature": 0.7, "maxOutputTokens": 600},
    }
    req = urllib.request.Request(
        url,
        data=json.dumps(payload).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=20) as resp:
            data = json.loads(resp.read().decode("utf-8"))
            candidates = data.get("candidates") or []
            if not candidates:
                return None, "Respons Gemini kosong (tanpa candidates)"
            parts = ((candidates[0].get("content") or {}).get("parts")) or []
            text = "".join(
                str(part.get("text", "")) for part in parts if isinstance(part, dict)
            ).strip()
            if not text:
                return None, "Respons Gemini tidak berisi teks"
            return text, None
    except urllib.error.HTTPError as exc:
        body = ""
        try:
            body = exc.read().decode("utf-8", errors="ignore")
            parsed = json.loads(body)
            detail = (parsed.get("error") or {}).get("message") or body
        except Exception:
            detail = body or exc.reason
        return None, f"HTTP {exc.code}: {str(detail)[:240]}"
    except Exception as exc:
        return None, f"{type(exc).__name__}: {str(exc)[:240]}"


def generate_product_copy(
    store_name: str,
    product_name: str,
    price: float,
    stock: int,
    description: str,
    content_type: str,
    tone: str,
) -> Tuple[str, List[str], str]:
    harga_str = f"Rp {int(price):,}".replace(",", ".")
    base_hashtags = [
        f"#{store_name.replace(' ', '')}",
        "#HijabStyle",
        "#OOTDHijab",
        "#HijabIndonesia",
        "#RekomendasiHijab",
    ]

    prompt = (
        f"Kamu adalah copywriter profesional untuk toko '{store_name}'.\n"
        f"Buat konten tipe '{content_type}' dengan gaya bahasa '{tone}' dalam Bahasa Indonesia.\n"
        f"Produk: {product_name}\n"
        f"Harga: {harga_str}\n"
        f"Stok: {stock}\n"
        f"Info awal: {description or '-'}\n"
        f"Berikan hasil yang siap posting (singkat, menarik, ada CTA ke WhatsApp/Storefront). Tanpa markdown berlebih."
    )

    ai_text, err = _call_gemini(prompt)
    if ai_text:
        return ai_text, base_hashtags, "gemini"
    if err:
        print(f"[AI_SERVICE] generate_product_copy fallback: {err}")

    if content_type == "description":
        text = (
            f"{product_name} dari {store_name} hadir dengan kualitas terbaik untuk melengkapi penampilan harian maupun acara spesial Anda. "
            f"Dibanderol hanya {harga_str}, stok saat ini tersedia {stock} pcs. "
            f"{description or 'Nyaman dipakai seharian, bahan jatuh dan mudah dibentuk.'}"
        )
    elif content_type == "tiktok":
        text = (
            f"POV: Akhirnya nemu {product_name} yang {tone} banget dan ramah di kantong! ✨\n"
            f"Cuma {harga_str} udah bisa tampil makin percaya diri.\n"
            f"Stok terbatas tinggal {stock} pcs — langsung checkout lewat link di bio {store_name} sebelum kehabisan! 🔥"
        )
    elif content_type == "whatsapp":
        text = (
            f"Halo Kak! Ready stok terbaru dari *{store_name}* ✨\n\n"
            f"*{product_name}*\n"
            f"Harga: *{harga_str}*\n"
            f"Sisa stok: {stock} pcs\n\n"
            f"Mau kami sisihkan sekarang? Balas pesan ini dengan jumlah & varian yang Kakak mau ya!"
        )
    else:
        text = (
            f"Tampil {tone} tanpa ribet bersama {product_name} dari {store_name}. ✨\n\n"
            f"Harga spesial: {harga_str}\n"
            f"Stok tersedia: {stock} pcs\n\n"
            f"{description or 'Desain timeless, nyaman dipakai dari pagi sampai malam.'}\n\n"
            f"Yuk amankan sekarang lewat link storefront kami di bio!"
        )

    return text, base_hashtags, "local-fallback"


def analyze_store_performance(
    store_name: str,
    total_products: int,
    low_stock_names: List[str],
    total_orders: int,
    pending_orders: int,
    total_revenue: float,
    potential_profit: float,
) -> Dict[str, Any]:
    rev_str = f"Rp {int(total_revenue):,}".replace(",", ".")
    profit_str = f"Rp {int(potential_profit):,}".replace(",", ".")

    metrics = {
        "total_products": total_products,
        "low_stock_count": len(low_stock_names),
        "total_orders": total_orders,
        "pending_orders": pending_orders,
        "total_revenue": total_revenue,
        "potential_profit": potential_profit,
    }

    highlights = [
        f"Toko {store_name} memiliki {total_products} produk aktif dengan potensi profit stok sebesar {profit_str}.",
        f"Total {total_orders} pesanan tercatat (omzet {rev_str}), dengan {pending_orders} pesanan masih menunggu konfirmasi/proses.",
    ]
    if low_stock_names:
        highlights.append(
            f"{len(low_stock_names)} produk stok menipis: {', '.join(low_stock_names[:5])}."
        )

    recommendations = []
    if pending_orders > 0:
        recommendations.append(
            f"Segera follow up {pending_orders} pesanan yang masih pending di tab Pesanan agar konversi tidak turun."
        )
    if low_stock_names:
        recommendations.append(
            f"Prioritaskan restock untuk {', '.join(low_stock_names[:3])} sebelum promo berikutnya dijalankan."
        )
    if total_products < 5:
        recommendations.append(
            "Tambahkan minimal 3–5 variasi produk baru agar tampilan storefront makin menarik."
        )
    if not recommendations:
        recommendations.append(
            "Stok dan pesanan dalam kondisi sehat. Fokus jalankan promo bundling di Instagram & WhatsApp."
        )

    summary = (
        f"Performa {store_name}: {total_orders} pesanan ({rev_str}) dan {total_products} produk aktif. "
        + (
            "Ada stok yang perlu segera di-restock."
            if low_stock_names
            else "Kondisi stok relatif aman."
        )
    )

    prompt = (
        f"Buat ringkasan analisis bisnis singkat (maksimal 3 kalimat Bahasa Indonesia) untuk toko '{store_name}'.\n"
        f"Data: {total_products} produk, {len(low_stock_names)} stok menipis ({', '.join(low_stock_names[:5])}), "
        f"{total_orders} total pesanan, {pending_orders} pending, omzet {rev_str}, potensi profit {profit_str}."
    )
    ai_summary, err = _call_gemini(prompt)
    if err and not ai_summary:
        print(f"[AI_SERVICE] analyze_store_performance fallback: {err}")

    return {
        "summary": ai_summary or summary,
        "highlights": highlights,
        "recommendations": recommendations,
        "metrics": metrics,
        "source": "gemini" if ai_summary else "local-fallback",
    }


def answer_store_chat(
    store_name: str,
    user_message: str,
    products: List[Dict[str, Any]],
) -> Tuple[str, List[Dict[str, Any]], str]:
    q = user_message.lower().strip()
    matched = [
        p
        for p in products
        if any(word in p["name"].lower() for word in q.split() if len(word) > 2)
    ]
    if not matched:
        matched = sorted(products, key=lambda x: x.get("stock", 0), reverse=True)[:3]
    else:
        matched = matched[:3]

    product_lines = "\n".join(
        f"- {p['name']} | Harga: Rp {int(p['price']):,} | Stok: {p['stock']}".replace(
            ",", "."
        )
        for p in products[:10]
    )

    prompt = (
        f"Kamu adalah CS ramah untuk toko '{store_name}'. Jawab singkat dalam Bahasa Indonesia (maksimal 3 kalimat).\n"
        f"Katalog:\n{product_lines}\n\n"
        f"Pertanyaan pembeli: {user_message}\n"
        f"Arahkan pembeli untuk menambahkan produk ke keranjang atau checkout via WhatsApp."
    )
    ai_reply, err = _call_gemini(prompt)
    if ai_reply:
        return ai_reply, matched, "gemini"
    if err:
        print(f"[AI_SERVICE] answer_store_chat fallback: {err}")

    if any(
        k in q
        for k in [
            "halo",
            "hai",
            "hi",
            "assalamualaikum",
            "pagi",
            "siang",
            "sore",
            "malam",
        ]
    ):
        reply = f"Halo Kak! Selamat datang di {store_name}. Ada yang bisa kami bantu—lagi cari model hijab, cek harga, atau cek stok?"
    elif matched:
        names = ", ".join(p["name"] for p in matched)
        reply = f"Untuk pertanyaan Kakak, kami rekomendasikan: {names}. Semua produk di atas bisa langsung Kakak klik, pilih varian, lalu checkout via WhatsApp ya!"
    else:
        reply = f"Terima kasih sudah menghubungi {store_name}! Silakan ketik nama produk yang dicari atau langsung pilih dari katalog di halaman ini."

    return reply, matched, "local-fallback"