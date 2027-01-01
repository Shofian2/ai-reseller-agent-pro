from pydantic import BaseModel, Field


class OrderItemCreate(BaseModel):
    product_id: int
    variant: str = ""
    quantity: int = Field(ge=1)


class OrderCreate(BaseModel):
    customer_name: str = Field(min_length=2, max_length=150)
    customer_phone: str = Field(min_length=6, max_length=40)
    shipping_address: str = Field(min_length=5)
    notes: str = ""
    items: list[OrderItemCreate] = Field(min_length=1)


class OrderStatusUpdate(BaseModel):
    status: str