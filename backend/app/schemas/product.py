from pydantic import BaseModel, Field


class CategoryCreate(BaseModel):
    name: str = Field(min_length=2, max_length=100)


class CategoryResponse(BaseModel):
    id: int
    store_id: int
    name: str
    slug: str

    class Config:
        from_attributes = True


class ProductCreate(BaseModel):
    name: str = Field(min_length=2, max_length=200)
    category_id: int | None = None
    sku: str = ""
    description: str = ""
    supplier_price: float = 0
    selling_price: float = 0
    discount_price: float | None = None
    stock: int = 0
    supplier_name: str = ""
    supplier_url: str = ""
    image_url: str = ""
    variants: str = ""
    is_visible: bool = True


class ProductUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=200)
    category_id: int | None = None
    sku: str | None = None
    description: str | None = None
    supplier_price: float | None = Field(default=None, ge=0)
    selling_price: float | None = Field(default=None, ge=0)
    discount_price: float | None = Field(default=None, ge=0)
    stock: int | None = Field(default=None, ge=0)
    supplier_name: str | None = None
    supplier_url: str | None = None
    image_url: str | None = None
    variants: str | None = None
    is_visible: bool | None = None


class ProductResponse(BaseModel):
    id: int
    store_id: int
    category_id: int | None
    sku: str
    name: str
    description: str
    supplier_price: float
    selling_price: float
    discount_price: float | None
    stock: int
    supplier_name: str
    supplier_url: str
    image_url: str
    variants: str
    status: str
    is_visible: bool

    class Config:
        from_attributes = True