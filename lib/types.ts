export interface Category {
  id: string
  name: string
  description?: string
  created_at: string
  updated_at: string
}

export interface Product {
  id: string
  name: string
  description?: string
  price: number
  cost: number
  sku?: string
  barcode?: string
  category_id?: string
  image_url?: string
  stock_quantity: number
  low_stock_threshold: number
  production_date?: string
  expiration_date?: string
  is_active: boolean
  created_at: string
  updated_at: string
  category?: Category
}

export interface Sale {
  id: string
  sale_number: string
  subtotal: number
  tax: number
  discount: number
  total: number
  payment_method: string
  payment_status: string
  customer_name?: string
  customer_email?: string
  customer_phone?: string
  notes?: string
  created_at: string
  updated_at: string
  items?: SaleItem[]
}

export interface SaleItem {
  id: string
  sale_id: string
  product_id: string
  product_name: string
  quantity: number
  unit_price: number
  subtotal: number
  created_at: string
}

export interface CartItem {
  product: Product
  quantity: number
}

export interface InventoryTransaction {
  id: string
  product_id: string
  transaction_type: "sale" | "restock" | "adjustment"
  quantity_change: number
  quantity_after: number
  reference_id?: string
  notes?: string
  created_at: string
}

export interface Customer {
  id: string
  name: string
  email?: string
  phone?: string
  address?: string
  notes?: string
  total_debt: number
  created_at: string
  updated_at: string
}

export interface Debt {
  id: string
  customer_id: string
  sale_id?: string
  amount: number
  paid_amount: number
  remaining_amount: number
  status: "pending" | "partial" | "paid"
  due_date?: string
  notes?: string
  created_at: string
  updated_at: string
  customer?: Customer
  sale?: Sale
}

export interface DebtPayment {
  id: string
  debt_id: string
  amount: number
  payment_method: string
  notes?: string
  created_at: string
}

export interface User {
  id: string
  email: string
  name: string
  role: "admin" | "user"
  permissions: UserPermissions
  is_active: boolean
  created_at: string
  updated_at: string
}

export interface UserPermissions {
  can_add_product: boolean
  can_edit_product: boolean
  can_delete_product: boolean
  can_add_category: boolean
  can_delete_category: boolean
  can_view_sales: boolean
  can_manage_debts: boolean
  can_manage_customers: boolean
  can_access_settings: boolean
  can_manage_users: boolean
}

export interface Settings {
  id: string
  theme: "light" | "dark"
  show_product_images: boolean
  use_rectangular_cards: boolean
  tax_rate: number
  currency: string
  low_stock_threshold: number
  updated_at: string
}
