import base64
import csv
import io
import os
import random
import re
import shutil
import string
import uuid
from datetime import datetime, timezone
from urllib.parse import quote

from dotenv import load_dotenv
from fastapi import Depends, FastAPI, File, HTTPException, UploadFile, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from fastapi.staticfiles import StaticFiles
from sqlalchemy.orm import Session

load_dotenv()

from app.core.database import Base, engine, get_db
from app.core.security import (
    create_access_token,
    get_current_user,
    hash_password,
    verify_password,
)
from app.models.order import Order, OrderItem
from app.models.product import Category, Product
from app.models.store import Store
from app.models.user import User
from app.schemas.ai import (
    CopywriterRequest,
    CopywriterResponse,
    StoreAnalysisResponse,
    StoreChatRequest,
    StoreChatResponse,
)
from app.schemas.auth import TokenResponse, UserLogin, UserRegister, UserResponse
from app.schemas.order import OrderCreate, OrderStatusUpdate
from app.schemas.product import (
    CategoryCreate,
    CategoryResponse,
    ProductCreate,
    ProductResponse,
    ProductUpdate,
)
from app.services.ai_service import (
    analyze_store_performance,
    answer_store_chat,
    generate_product_copy,
)

Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="AI Reseller Agent Pro",
    version="0.2.0",
    description="Free Automated Multi-Agent Reseller Business Platform",
)

_raw_origins = (os.getenv("ALLOWED_ORIGINS") or "http://localhost:5173,http://127.0.0.1:5173")
_allow_origins = [o.strip().rstrip("/") for o in _raw_origins.split(",") if o.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=_allow_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

IS_VERCEL = bool(os.getenv("VERCEL") or os.getenv("VERCEL_ENV"))
UPLOAD_DIR = "/tmp/uploads" if IS_VERCEL else os.path.join(os.path.dirname(os.path.dirname(__file__)), "uploads")
os.makedirs(UPLOAD_DIR, exist_ok=True)
app.mount("/uploads", StaticFiles(directory=UPLOAD_DIR), name="uploads")

ALLOWED_IMAGE_EXT = {".jpg", ".jpeg", ".png", ".webp"}
ALLOWED_ORDER_STATUSES = {
    "pending",
    "contacted",
    "confirmed",
    "processing",
    "shipped",
    "completed",
    "cancelled",
}


def slugify(text: str) -> str:
    slug = re.sub(r"[^a-zA-Z0-9]+", "-", text.lower()).strip("-")
    return slug or "item"


def get_owner_store(user: User, db: Session) -> Store:
    store = db.query(Store).filter(Store.owner_id == user.id).first()
    if not store:
        raise HTTPException(status_code=404, detail="Toko owner tidak ditemukan")
    return store


def generate_order_code() -> str:
    date_part = datetime.now(timezone.utc).strftime("%Y%m%d")
    rand_part = "".join(random.choices(string.ascii_uppercase + string.digits, k=4))
    return f"ORD-{date_part}-{rand_part}"


def format_idr_text(amount: float) -> str:
    return f"Rp {int(round(amount)):,}".replace(",", ".")


@app.get("/")
def root():
    return {"message": "AI Reseller Agent Pro Backend is running"}


@app.get("/api/v1/health")
def health_check():
    return {"status": "ok", "app": "AI Reseller Agent Pro", "phase": 2}


# ---------------- AUTH ----------------
@app.post(
    "/api/v1/auth/register",
    response_model=UserResponse,
    status_code=status.HTTP_201_CREATED,
)
def register_owner(payload: UserRegister, db: Session = Depends(get_db)):
    if db.query(User).filter(User.email == payload.email.lower()).first():
        raise HTTPException(status_code=409, detail="Email sudah terdaftar")

    user = User(
        email=payload.email.lower(),
        full_name=payload.full_name.strip(),
        hashed_password=hash_password(payload.password),
        role="owner",
        is_active=True,
    )
    db.add(user)
    db.flush()

    base_slug = slugify(payload.store_name)
    slug = base_slug
    counter = 1
    while db.query(Store).filter(Store.slug == slug).first():
        counter += 1
        slug = f"{base_slug}-{counter}"

    store = Store(
        owner_id=user.id,
        name=payload.store_name.strip(),
        slug=slug,
        description="Selamat datang di toko kami.",
    )
    db.add(store)
    db.commit()
    db.refresh(user)
    return user


@app.post("/api/v1/auth/login", response_model=TokenResponse)
def login(payload: UserLogin, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == payload.email.lower()).first()
    if not user or not verify_password(payload.password, user.hashed_password):
        raise HTTPException(status_code=401, detail="Email atau password salah")
    return TokenResponse(access_token=create_access_token(subject=user.id))


@app.get("/api/v1/auth/me", response_model=UserResponse)
def read_me(current_user: User = Depends(get_current_user)):
    return current_user


# ---------------- STORE INFO ----------------
@app.get("/api/v1/store/me")
def read_my_store(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    store = get_owner_store(current_user, db)
    total_products = db.query(Product).filter(Product.store_id == store.id).count()
    total_categories = db.query(Category).filter(Category.store_id == store.id).count()
    return {
        "id": store.id,
        "name": store.name,
        "slug": store.slug,
        "description": store.description,
        "whatsapp_number": store.whatsapp_number,
        "total_products": total_products,
        "total_categories": total_categories,
    }


# ---------------- CATEGORIES ----------------
@app.get("/api/v1/categories", response_model=list[CategoryResponse])
def list_categories(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    store = get_owner_store(current_user, db)
    return (
        db.query(Category)
        .filter(Category.store_id == store.id)
        .order_by(Category.name)
        .all()
    )


@app.post(
    "/api/v1/categories",
    response_model=CategoryResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_category(
    payload: CategoryCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    store = get_owner_store(current_user, db)
    slug = slugify(payload.name)
    category = Category(store_id=store.id, name=payload.name.strip(), slug=slug)
    db.add(category)
    db.commit()
    db.refresh(category)
    return category


@app.delete("/api/v1/categories/{category_id}")
def delete_category(
    category_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    store = get_owner_store(current_user, db)
    category = (
        db.query(Category)
        .filter(Category.id == category_id, Category.store_id == store.id)
        .first()
    )
    if not category:
        raise HTTPException(status_code=404, detail="Kategori tidak ditemukan")
    db.delete(category)
    db.commit()
    return {"message": "Kategori berhasil dihapus"}


# ---------------- PRODUCTS ----------------
@app.get("/api/v1/products", response_model=list[ProductResponse])
def list_products(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    store = get_owner_store(current_user, db)
    return (
        db.query(Product)
        .filter(Product.store_id == store.id)
        .order_by(Product.id.desc())
        .all()
    )


@app.post(
    "/api/v1/products",
    response_model=ProductResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_product(
    payload: ProductCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    store = get_owner_store(current_user, db)
    product = Product(
        store_id=store.id,
        category_id=payload.category_id,
        sku=payload.sku.strip(),
        name=payload.name.strip(),
        description=payload.description.strip(),
        supplier_price=payload.supplier_price,
        selling_price=payload.selling_price,
        discount_price=payload.discount_price,
        stock=payload.stock,
        supplier_name=payload.supplier_name.strip(),
        supplier_url=payload.supplier_url.strip(),
        image_url=payload.image_url.strip(),
        variants=payload.variants.strip(),
        is_visible=payload.is_visible,
    )
    db.add(product)
    db.commit()
    db.refresh(product)
    return product


@app.put("/api/v1/products/{product_id}", response_model=ProductResponse)
@app.patch("/api/v1/products/{product_id}", response_model=ProductResponse)
def update_product(
    product_id: int,
    payload: ProductUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    store = get_owner_store(current_user, db)
    product = (
        db.query(Product)
        .filter(Product.id == product_id, Product.store_id == store.id)
        .first()
    )
    if not product:
        raise HTTPException(status_code=404, detail="Produk tidak ditemukan")

    updates = payload.model_dump(exclude_unset=True)

    if "category_id" in updates:
        new_category_id = updates["category_id"]
        if new_category_id is not None:
            category = (
                db.query(Category)
                .filter(Category.id == new_category_id, Category.store_id == store.id)
                .first()
            )
            if not category:
                raise HTTPException(status_code=404, detail="Kategori tidak ditemukan")
        product.category_id = new_category_id

    if "name" in updates:
        new_name = (updates["name"] or "").strip()
        if len(new_name) < 2:
            raise HTTPException(
                status_code=400,
                detail="Nama produk wajib diisi minimal 2 karakter",
            )
        product.name = new_name

    for str_field in (
        "sku",
        "description",
        "supplier_name",
        "supplier_url",
        "image_url",
        "variants",
    ):
        if str_field in updates:
            setattr(product, str_field, (updates[str_field] or "").strip())

    if "supplier_price" in updates:
        if updates["supplier_price"] is None:
            raise HTTPException(
                status_code=400,
                detail="Harga supplier tidak boleh kosong",
            )
        product.supplier_price = float(updates["supplier_price"])

    if "selling_price" in updates:
        if updates["selling_price"] is None:
            raise HTTPException(
                status_code=400,
                detail="Harga jual tidak boleh kosong",
            )
        product.selling_price = float(updates["selling_price"])

    if "discount_price" in updates:
        new_discount = updates["discount_price"]
        if new_discount is None:
            product.discount_price = None
        else:
            new_discount = float(new_discount)
            product.discount_price = new_discount if new_discount > 0 else None

    if (
        ("discount_price" in updates or "selling_price" in updates)
        and product.discount_price is not None
        and product.discount_price > 0
        and product.discount_price >= product.selling_price
    ):
        raise HTTPException(
            status_code=400,
            detail="Harga diskon harus lebih kecil dari harga jual",
        )

    if "stock" in updates:
        if updates["stock"] is None:
            raise HTTPException(
                status_code=400,
                detail="Stok tidak boleh kosong",
            )
        product.stock = int(updates["stock"])

    if "is_visible" in updates and updates["is_visible"] is not None:
        product.is_visible = bool(updates["is_visible"])

    db.commit()
    db.refresh(product)
    return product


@app.delete("/api/v1/products/{product_id}")
def delete_product(
    product_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    store = get_owner_store(current_user, db)
    product = (
        db.query(Product)
        .filter(Product.id == product_id, Product.store_id == store.id)
        .first()
    )
    if not product:
        raise HTTPException(status_code=404, detail="Produk tidak ditemukan")
    db.delete(product)
    db.commit()
    return {"message": "Produk berhasil dihapus"}


# ---------------- PUBLIC STOREFRONT (NO LOGIN) ----------------
@app.get("/api/v1/public/stores/{slug}")
def public_get_store(slug: str, db: Session = Depends(get_db)):
    store = db.query(Store).filter(Store.slug == slug, Store.is_active == True).first()
    if not store:
        raise HTTPException(status_code=404, detail="Toko tidak ditemukan")

    categories = (
        db.query(Category)
        .filter(Category.store_id == store.id)
        .order_by(Category.name)
        .all()
    )
    products = (
        db.query(Product)
        .filter(Product.store_id == store.id, Product.is_visible == True)
        .order_by(Product.id.desc())
        .all()
    )

    return {
        "store": {
            "name": store.name,
            "slug": store.slug,
            "description": store.description,
            "whatsapp_number": store.whatsapp_number,
        },
        "categories": [
            {"id": c.id, "name": c.name, "slug": c.slug} for c in categories
        ],
        "products": [
            {
                "id": p.id,
                "category_id": p.category_id,
                "sku": p.sku,
                "name": p.name,
                "description": p.description,
                # Penting: supplier_price TIDAK dikirim ke publik!
                "selling_price": p.selling_price,
                "discount_price": p.discount_price,
                "stock": p.stock,
                "variants": p.variants,
                "image_url": p.image_url,
            }
            for p in products
        ],
    }


# ---------------- ORDERS (PUBLIC CHECKOUT & OWNER MANAGEMENT) ----------------
@app.post("/api/v1/public/stores/{slug}/orders")
def public_create_order(slug: str, payload: OrderCreate, db: Session = Depends(get_db)):
    store = db.query(Store).filter(Store.slug == slug, Store.is_active == True).first()
    if not store:
        raise HTTPException(status_code=404, detail="Toko tidak ditemukan")

    total_amount = 0.0
    prepared_items = []

    for req_item in payload.items:
        product = (
            db.query(Product)
            .filter(
                Product.id == req_item.product_id,
                Product.store_id == store.id,
                Product.is_visible == True,
            )
            .first()
        )
        if not product:
            raise HTTPException(
                status_code=404,
                detail=f"Produk ID {req_item.product_id} tidak ditemukan atau tidak tersedia",
            )
        if product.stock < req_item.quantity:
            raise HTTPException(
                status_code=400,
                detail=f"Stok '{product.name}' tidak cukup (tersisa {product.stock})",
            )

        # Harga selalu diambil dari database (bukan dari frontend)
        unit_price = (
            product.discount_price
            if product.discount_price and product.discount_price < product.selling_price
            else product.selling_price
        )
        subtotal = float(unit_price) * req_item.quantity
        total_amount += subtotal

        prepared_items.append(
            {
                "product": product,
                "variant": req_item.variant.strip(),
                "quantity": req_item.quantity,
                "unit_price": float(unit_price),
                "subtotal": subtotal,
            }
        )

    order_code = generate_order_code()
    new_order = Order(
        order_code=order_code,
        store_id=store.id,
        customer_name=payload.customer_name.strip(),
        customer_phone=payload.customer_phone.strip(),
        shipping_address=payload.shipping_address.strip(),
        notes=payload.notes.strip(),
        total_amount=total_amount,
        status="pending",
    )
    db.add(new_order)
    db.flush()

    item_lines = []
    for entry in prepared_items:
        prod = entry["product"]
        prod.stock -= entry["quantity"]  # Kurangi stok otomatis
        order_item = OrderItem(
            order_id=new_order.id,
            product_id=prod.id,
            product_name=prod.name,
            variant=entry["variant"],
            quantity=entry["quantity"],
            unit_price=entry["unit_price"],
            subtotal=entry["subtotal"],
        )
        db.add(order_item)
        variant_txt = f" ({entry['variant']})" if entry["variant"] else ""
        item_lines.append(
            f"- {prod.name}{variant_txt} x{entry['quantity']} = {format_idr_text(entry['subtotal'])}"
        )

    db.commit()
    db.refresh(new_order)

    # Susun pesan WhatsApp Click-to-Chat
    wa_phone = "".join(
        ch for ch in (store.whatsapp_number or "6281234567890") if ch.isdigit()
    )
    items_block = "\n".join(item_lines)
    wa_message = (
        f"Halo {store.name}, saya ingin konfirmasi pesanan:\n"
        f"Kode Order: {order_code}\n\n"
        f"Pesanan:\n{items_block}\n"
        f"Total: {format_idr_text(total_amount)}\n\n"
        f"Nama: {new_order.customer_name}\n"
        f"No. HP: {new_order.customer_phone}\n"
        f"Alamat: {new_order.shipping_address}\n"
        f"Catatan: {new_order.notes or '-'}\n\n"
        f"Mohon info ongkir & pembayaran. Terima kasih!"
    )
    whatsapp_url = f"https://wa.me/{wa_phone}?text={quote(wa_message)}"

    return {
        "order_code": new_order.order_code,
        "status": new_order.status,
        "total_amount": new_order.total_amount,
        "whatsapp_url": whatsapp_url,
    }


@app.get("/api/v1/owner/orders")
def owner_list_orders(
    current_owner: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    store = db.query(Store).filter(Store.owner_id == current_owner.id).first()
    if not store:
        return []

    orders = (
        db.query(Order)
        .filter(Order.store_id == store.id)
        .order_by(Order.id.desc())
        .all()
    )
    result = []
    for o in orders:
        items = db.query(OrderItem).filter(OrderItem.order_id == o.id).all()
        result.append(
            {
                "id": o.id,
                "order_code": o.order_code,
                "customer_name": o.customer_name,
                "customer_phone": o.customer_phone,
                "shipping_address": o.shipping_address,
                "notes": o.notes,
                "total_amount": o.total_amount,
                "status": o.status,
                "created_at": o.created_at.isoformat() if o.created_at else "",
                "items": [
                    {
                        "id": i.id,
                        "product_name": i.product_name,
                        "variant": i.variant,
                        "quantity": i.quantity,
                        "unit_price": i.unit_price,
                        "subtotal": i.subtotal,
                    }
                    for i in items
                ],
            }
        )
    return result


@app.patch("/api/v1/owner/orders/{order_id}/status")
def owner_update_order_status(
    order_id: int,
    payload: OrderStatusUpdate,
    current_owner: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if payload.status not in ALLOWED_ORDER_STATUSES:
        raise HTTPException(
            status_code=400,
            detail=f"Status tidak valid. Pilih salah satu: {', '.join(sorted(ALLOWED_ORDER_STATUSES))}",
        )

    store = db.query(Store).filter(Store.owner_id == current_owner.id).first()
    if not store:
        raise HTTPException(status_code=404, detail="Toko tidak ditemukan")

    order = (
        db.query(Order)
        .filter(Order.id == order_id, Order.store_id == store.id)
        .first()
    )
    if not order:
        raise HTTPException(status_code=404, detail="Pesanan tidak ditemukan")

    order.status = payload.status
    db.commit()
    db.refresh(order)
    return {"id": order.id, "order_code": order.order_code, "status": order.status}


# ---------------- AI ASSISTANT ----------------
@app.post("/api/v1/owner/ai/generate-copy", response_model=CopywriterResponse)
def api_generate_copy(
    payload: CopywriterRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    store = db.query(Store).filter(Store.owner_id == current_user.id).first()
    if not store:
        raise HTTPException(status_code=404, detail="Toko tidak ditemukan")

    product = (
        db.query(Product)
        .filter(Product.id == payload.product_id, Product.store_id == store.id)
        .first()
    )
    if not product:
        raise HTTPException(status_code=404, detail="Produk tidak ditemukan")

    result, hashtags, source = generate_product_copy(
        store_name=store.name,
        product_name=product.name,
        price=float(getattr(product, "selling_price", None) or getattr(product, "price", 0)),
        stock=int(getattr(product, "stock", 0)),
        description=getattr(product, "description", "") or "",
        content_type=payload.content_type,
        tone=payload.tone,
    )
    return CopywriterResponse(
        product_name=product.name,
        content_type=payload.content_type,
        tone=payload.tone,
        result=result,
        hashtags=hashtags,
        source=source,
    )


@app.get("/api/v1/owner/ai/analyze-store", response_model=StoreAnalysisResponse)
def api_analyze_store(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    store = db.query(Store).filter(Store.owner_id == current_user.id).first()
    if not store:
        raise HTTPException(status_code=404, detail="Toko tidak ditemukan")

    products = db.query(Product).filter(Product.store_id == store.id).all()
    orders = db.query(Order).filter(Order.store_id == store.id).all()

    low_stock_names = [p.name for p in products if int(getattr(p, "stock", 0)) <= 5]
    pending_orders = sum(
        1 for o in orders if str(getattr(o, "status", "")).lower() == "pending"
    )
    total_revenue = sum(float(getattr(o, "total_amount", 0) or 0) for o in orders)
    potential_profit = sum(
        (
            float(getattr(p, "selling_price", 0) or getattr(p, "price", 0))
            - float(
                getattr(p, "supplier_price", None)
                if getattr(p, "supplier_price", None) is not None
                else (getattr(p, "cost_price", 0) or 0)
            )
        )
        * int(getattr(p, "stock", 0))
        for p in products
    )

    data = analyze_store_performance(
        store_name=store.name,
        total_products=len(products),
        low_stock_names=low_stock_names,
        total_orders=len(orders),
        pending_orders=pending_orders,
        total_revenue=total_revenue,
        potential_profit=potential_profit,
    )
    return StoreAnalysisResponse(**data)


@app.post("/api/v1/public/stores/{slug}/ai-chat", response_model=StoreChatResponse)
def api_public_store_chat(
    slug: str,
    payload: StoreChatRequest,
    db: Session = Depends(get_db),
):
    store = db.query(Store).filter(Store.slug == slug).first()
    if not store:
        raise HTTPException(status_code=404, detail="Toko tidak ditemukan")

    products = db.query(Product).filter(Product.store_id == store.id).all()
    product_dicts = [
        {
            "id": p.id,
            "name": p.name,
            "price": float(getattr(p, "selling_price", None) or getattr(p, "price", 0)),
            "stock": int(getattr(p, "stock", 0)),
        }
        for p in products
    ]
    reply, suggested, source = answer_store_chat(store.name, payload.message, product_dicts)
    return StoreChatResponse(
        reply=reply,
        suggested_products=suggested,
        source=source,
    )


# ---------------- IMAGE UPLOAD & CSV EXPORT ----------------
@app.post("/api/v1/owner/upload-image")
async def upload_product_image(
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
):
    ext = os.path.splitext(file.filename or "")[1].lower()
    if ext not in ALLOWED_IMAGE_EXT:
        raise HTTPException(
            status_code=400,
            detail="Format file harus .jpg, .jpeg, .png, atau .webp",
        )

    content = await file.read()
    if not content:
        raise HTTPException(status_code=400, detail="File gambar kosong")
    if len(content) > 2 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="Ukuran gambar maksimal 2 MB")

    if IS_VERCEL:
        mime_map = {
            ".jpg": "image/jpeg",
            ".jpeg": "image/jpeg",
            ".png": "image/png",
            ".webp": "image/webp",
        }
        mime = mime_map.get(ext, "image/jpeg")
        encoded = base64.b64encode(content).decode("ascii")
        return {"image_url": f"data:{mime};base64,{encoded}"}

    filename = f"{uuid.uuid4().hex}{ext}"
    file_path = os.path.join(UPLOAD_DIR, filename)

    with open(file_path, "wb") as buffer:
        buffer.write(content)

    return {"image_url": f"http://127.0.0.1:8000/uploads/{filename}"}


@app.get("/api/v1/owner/orders/export-csv")
def export_orders_csv(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    store = db.query(Store).filter(Store.owner_id == current_user.id).first()
    if not store:
        raise HTTPException(status_code=404, detail="Toko tidak ditemukan")

    orders = (
        db.query(Order)
        .filter(Order.store_id == store.id)
        .order_by(Order.id.desc())
        .all()
    )

    output = io.StringIO()
    writer = csv.writer(output, delimiter=";")
    writer.writerow(
        [
            "ID Pesanan",
            "Nama Pembeli",
            "No. WhatsApp",
            "Alamat",
            "Total (Rp)",
            "Status",
        ]
    )

    for o in orders:
        writer.writerow(
            [
                o.id,
                o.customer_name,
                o.customer_phone,
                getattr(o, "shipping_address", None)
                or getattr(o, "customer_address", "")
                or "",
                int(round(float(o.total_amount or 0))),
                str(o.status or "").upper(),
            ]
        )

    csv_bytes = ("\ufeff" + output.getvalue()).encode("utf-8")
    filename = f"laporan-pesanan-{store.slug}.csv"
    return StreamingResponse(
        iter([csv_bytes]),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )

# --- AUTO CREATE TABLES (NEON POSTGRESQL / SQLITE) ---
import app.models.order  # noqa: F401
import app.models.product  # noqa: F401
import app.models.store  # noqa: F401
import app.models.user  # noqa: F401
from app.core.database import Base as _DbBase, engine as _db_engine
_DbBase.metadata.create_all(bind=_db_engine)
