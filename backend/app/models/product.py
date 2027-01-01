from datetime import datetime, timezone
from sqlalchemy import Boolean, Column, DateTime, Float, ForeignKey, Integer, String, Text
from app.core.database import Base


class Category(Base):
    __tablename__ = "categories"

    id = Column(Integer, primary_key=True, index=True)
    store_id = Column(Integer, ForeignKey("stores.id"), nullable=False)
    name = Column(String(100), nullable=False)
    slug = Column(String(120), index=True, nullable=False)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))


class Product(Base):
    __tablename__ = "products"

    id = Column(Integer, primary_key=True, index=True)
    store_id = Column(Integer, ForeignKey("stores.id"), nullable=False)
    category_id = Column(Integer, ForeignKey("categories.id"), nullable=True)
    sku = Column(String(80), default="")
    name = Column(String(200), nullable=False)
    description = Column(Text, default="")
    supplier_price = Column(Float, default=0)
    selling_price = Column(Float, default=0)
    discount_price = Column(Float, nullable=True)
    stock = Column(Integer, default=0)
    supplier_name = Column(String(150), default="")
    supplier_url = Column(String(500), default="")
    image_url = Column(String(500), default="")
    variants = Column(String(500), default="")
    status = Column(String(30), default="active")
    is_visible = Column(Boolean, default=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))