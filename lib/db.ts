import { createClient } from "./supabase/client"
import type { Product, Category, Sale, SaleItem, Customer, Debt, DebtPayment, Settings } from "./types"

// Product operations
export async function getProducts() {
  try {
    const supabase = createClient()
    const { data, error } = await supabase
      .from("products")
      .select("*, categories(name)")
      .order("created_at", { ascending: false })

    if (error) {
      console.log("[v0] Error fetching products:", error.message)
      return []
    }
    return data || []
  } catch (error) {
    console.log("[v0] Exception in getProducts:", error)
    return []
  }
}

export async function getProductById(id: string) {
  const supabase = createClient()
  const { data, error } = await supabase.from("products").select("*, categories(name)").eq("id", id).single()

  if (error) throw error
  return data
}

export async function addProduct(product: Omit<Product, "id" | "created_at" | "updated_at">) {
  const supabase = createClient()
  const { data, error } = await supabase.from("products").insert([product]).select().single()

  if (error) throw error
  return data
}

export async function updateProduct(id: string, product: Partial<Product>) {
  const supabase = createClient()
  const { data, error } = await supabase.from("products").update(product).eq("id", id).select().single()

  if (error) throw error
  return data
}

export async function deleteProduct(id: string) {
  try {
    const supabase = createClient()

    const { data: saleItems, error: checkError } = await supabase
      .from("sale_items")
      .select("id")
      .eq("product_id", id)
      .limit(1)

    if (checkError) throw checkError

    if (saleItems && saleItems.length > 0) {
      throw new Error("Cannot delete product with sales history. Consider marking it as inactive instead.")
    }

    const { error } = await supabase.from("products").delete().eq("id", id)

    if (error) throw error
  } catch (error: any) {
    console.log("[v0] Error deleting product:", error.message || error)
    throw error
  }
}

// Category operations
export async function getCategories() {
  try {
    const supabase = createClient()
    const { data, error } = await supabase.from("categories").select("*").order("name")

    if (error) {
      console.log("[v0] Error fetching categories:", error.message)
      return []
    }
    return data || []
  } catch (error) {
    console.log("[v0] Exception in getCategories:", error)
    return []
  }
}

export async function addCategory(category: Omit<Category, "id" | "created_at" | "updated_at">) {
  const supabase = createClient()
  const { data, error } = await supabase.from("categories").insert([category]).select().single()

  if (error) throw error
  return data
}

export async function deleteCategory(id: string) {
  const supabase = createClient()
  const { error } = await supabase.from("categories").delete().eq("id", id)

  if (error) throw error
}

// Sales operations
export async function addSale(
  sale: Omit<Sale, "id" | "created_at" | "updated_at">,
  items: Omit<SaleItem, "id" | "sale_id" | "created_at">[],
) {
  const supabase = createClient()

  // Start a transaction by inserting the sale first
  const { data: saleData, error: saleError } = await supabase.from("sales").insert([sale]).select().single()

  if (saleError) throw saleError

  // Insert sale items
  const saleItems = items.map((item) => ({
    ...item,
    sale_id: saleData.id,
  }))

  const { error: itemsError } = await supabase.from("sale_items").insert(saleItems)

  if (itemsError) throw itemsError

  // Update product stock quantities
  for (const item of items) {
    const { data: product, error: productError } = await supabase
      .from("products")
      .select("stock_quantity")
      .eq("id", item.product_id)
      .single()

    if (productError) throw productError

    const newStock = (product.stock_quantity || 0) - item.quantity

    const { error: updateError } = await supabase
      .from("products")
      .update({ stock_quantity: newStock })
      .eq("id", item.product_id)

    if (updateError) throw updateError
  }

  return saleData.id
}

export async function getSales(limit = 50) {
  const supabase = createClient()
  const { data, error } = await supabase
    .from("sales")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(limit)

  if (error) throw error
  return data || []
}

export async function getSaleById(id: string) {
  const supabase = createClient()
  const { data, error } = await supabase.from("sales").select("*").eq("id", id).single()

  if (error) throw error
  return data
}

export async function getSaleItems(saleId: string) {
  const supabase = createClient()
  const { data, error } = await supabase.from("sale_items").select("*").eq("sale_id", saleId).order("created_at")

  if (error) throw error
  return data || []
}

export async function getSaleWithItems(saleId: string) {
  const supabase = createClient()

  const { data: sale, error: saleError } = await supabase.from("sales").select("*").eq("id", saleId).single()

  if (saleError) throw saleError

  const { data: items, error: itemsError } = await supabase.from("sale_items").select("*").eq("sale_id", saleId)

  if (itemsError) throw itemsError

  return { sale, items: items || [] }
}

// Analytics operations
export async function getSalesStats(startDate?: Date, endDate?: Date) {
  const supabase = createClient()
  let query = supabase.from("sales").select("total, created_at")

  if (startDate) {
    query = query.gte("created_at", startDate.toISOString())
  }
  if (endDate) {
    query = query.lte("created_at", endDate.toISOString())
  }

  const { data, error } = await query

  if (error) throw error

  const sales = data || []
  const totalRevenue = sales.reduce((sum, sale) => sum + (sale.total || 0), 0)
  const salesCount = sales.length
  const averageSale = salesCount > 0 ? totalRevenue / salesCount : 0

  return {
    totalRevenue,
    salesCount,
    averageSale,
  }
}

export async function getLowStockProducts(threshold?: number) {
  const supabase = createClient()
  const { data, error } = await supabase
    .from("products")
    .select("*, categories(name)")
    .lte("stock_quantity", threshold || 10)
    .eq("is_active", true)
    .order("stock_quantity")

  if (error) throw error
  return data || []
}

// Customer operations
const STORAGE_KEYS = {
  CUSTOMERS: "pos_customers",
  DEBTS: "pos_debts",
  SETTINGS: "pos_settings",
}

function getFromLocalStorage<T>(key: string, defaultValue: T): T {
  if (typeof window === "undefined") return defaultValue
  try {
    const item = localStorage.getItem(key)
    return item ? JSON.parse(item) : defaultValue
  } catch {
    return defaultValue
  }
}

function saveToLocalStorage<T>(key: string, value: T): void {
  if (typeof window === "undefined") return
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch (error) {
    console.error("[v0] Error saving to localStorage:", error)
  }
}

export async function getCustomers() {
  try {
    const supabase = createClient()
    const { data, error } = await supabase.from("customers").select("*").order("name")

    if (error) {
      console.log("[v0] Using localStorage for customers")
      return getFromLocalStorage<Customer[]>(STORAGE_KEYS.CUSTOMERS, [])
    }
    return data || []
  } catch (error) {
    console.log("[v0] Exception in getCustomers, using localStorage")
    return getFromLocalStorage<Customer[]>(STORAGE_KEYS.CUSTOMERS, [])
  }
}

export async function addCustomer(customer: Omit<Customer, "id" | "created_at" | "updated_at" | "total_debt">) {
  try {
    const supabase = createClient()
    const { data, error } = await supabase
      .from("customers")
      .insert([{ ...customer, total_debt: 0 }])
      .select()
      .single()

    if (error) throw error
    return data
  } catch (error) {
    console.log("[v0] Using localStorage to add customer")
    const customers = getFromLocalStorage<Customer[]>(STORAGE_KEYS.CUSTOMERS, [])
    const newCustomer: Customer = {
      ...customer,
      id: window.crypto.randomUUID(),
      total_debt: 0,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    }
    customers.push(newCustomer)
    saveToLocalStorage(STORAGE_KEYS.CUSTOMERS, customers)
    return newCustomer
  }
}

export async function updateCustomer(id: string, customer: Partial<Customer>) {
  try {
    const supabase = createClient()
    const { data, error } = await supabase.from("customers").update(customer).eq("id", id).select().single()

    if (error) throw error
    return data
  } catch (error) {
    console.log("[v0] Using localStorage to update customer")
    const customers = getFromLocalStorage<Customer[]>(STORAGE_KEYS.CUSTOMERS, [])
    const index = customers.findIndex((c) => c.id === id)
    if (index !== -1) {
      customers[index] = { ...customers[index], ...customer, updated_at: new Date().toISOString() }
      saveToLocalStorage(STORAGE_KEYS.CUSTOMERS, customers)
      return customers[index]
    }
    throw new Error("Customer not found")
  }
}

export async function deleteCustomer(id: string) {
  try {
    const supabase = createClient()
    const { error } = await supabase.from("customers").delete().eq("id", id)

    if (error) throw error
  } catch (error) {
    console.log("[v0] Using localStorage to delete customer")
    const customers = getFromLocalStorage<Customer[]>(STORAGE_KEYS.CUSTOMERS, [])
    const filtered = customers.filter((c) => c.id !== id)
    saveToLocalStorage(STORAGE_KEYS.CUSTOMERS, filtered)
  }
}

// Debt operations
export async function getDebts() {
  try {
    const supabase = createClient()
    const { data, error } = await supabase
      .from("debts")
      .select("*, customers(name, email, phone)")
      .order("created_at", { ascending: false })

    if (error) {
      console.log("[v0] Using localStorage for debts")
      return getFromLocalStorage<Debt[]>(STORAGE_KEYS.DEBTS, [])
    }
    return data || []
  } catch (error) {
    console.log("[v0] Exception in getDebts, using localStorage")
    return getFromLocalStorage<Debt[]>(STORAGE_KEYS.DEBTS, [])
  }
}

export async function getDebtsByStatus(status: "pending" | "partial" | "paid") {
  try {
    const supabase = createClient()
    const { data, error } = await supabase
      .from("debts")
      .select("*, customers(name, email, phone)")
      .eq("status", status)
      .order("created_at", { ascending: false })

    if (error) {
      console.log("[v0] Using localStorage for debts by status")
      const debts = getFromLocalStorage<Debt[]>(STORAGE_KEYS.DEBTS, [])
      return debts.filter((d) => d.status === status)
    }
    return data || []
  } catch (error) {
    console.log("[v0] Exception in getDebtsByStatus, using localStorage")
    const debts = getFromLocalStorage<Debt[]>(STORAGE_KEYS.DEBTS, [])
    return debts.filter((d) => d.status === status)
  }
}

export async function addDebt(debt: Omit<Debt, "id" | "created_at" | "updated_at" | "remaining_amount" | "status">) {
  try {
    const supabase = createClient()
    const remaining_amount = debt.amount - debt.paid_amount
    const status = debt.paid_amount === 0 ? "pending" : debt.paid_amount < debt.amount ? "partial" : "paid"

    const { data, error } = await supabase
      .from("debts")
      .insert([{ ...debt, remaining_amount, status }])
      .select()
      .single()

    if (error) throw error

    // Update customer total debt
    await updateCustomerDebt(debt.customer_id)

    return data
  } catch (error) {
    console.log("[v0] Using localStorage to add debt")
    const debts = getFromLocalStorage<Debt[]>(STORAGE_KEYS.DEBTS, [])
    const remaining_amount = debt.amount - debt.paid_amount
    const status = debt.paid_amount === 0 ? "pending" : debt.paid_amount < debt.amount ? "partial" : "paid"

    const newDebt: Debt = {
      ...debt,
      id: window.crypto.randomUUID(),
      remaining_amount,
      status,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    }
    debts.push(newDebt)
    saveToLocalStorage(STORAGE_KEYS.DEBTS, debts)

    // Update customer total debt in localStorage
    await updateCustomerDebtLocal(debt.customer_id)

    return newDebt
  }
}

async function updateCustomerDebtLocal(customerId: string) {
  const debts = getFromLocalStorage<Debt[]>(STORAGE_KEYS.DEBTS, [])
  const customers = getFromLocalStorage<Customer[]>(STORAGE_KEYS.CUSTOMERS, [])

  const customerDebts = debts.filter((d) => d.customer_id === customerId)
  const totalDebt = customerDebts.reduce((sum, debt) => sum + debt.remaining_amount, 0)

  const customerIndex = customers.findIndex((c) => c.id === customerId)
  if (customerIndex !== -1) {
    customers[customerIndex].total_debt = totalDebt
    saveToLocalStorage(STORAGE_KEYS.CUSTOMERS, customers)
  }
}

export async function addDebtPayment(debtId: string, payment: Omit<DebtPayment, "id" | "debt_id" | "created_at">) {
  const supabase = createClient()

  // Get current debt
  const { data: debt, error: debtError } = await supabase.from("debts").select("*").eq("id", debtId).single()

  if (debtError) throw debtError

  // Add payment
  const { data: paymentData, error: paymentError } = await supabase
    .from("debt_payments")
    .insert([{ ...payment, debt_id: debtId }])
    .select()
    .single()

  if (paymentError) throw paymentError

  // Update debt
  const newPaidAmount = debt.paid_amount + payment.amount
  const newRemainingAmount = debt.amount - newPaidAmount
  const newStatus = newPaidAmount === 0 ? "pending" : newPaidAmount < debt.amount ? "partial" : "paid"

  const { error: updateError } = await supabase
    .from("debts")
    .update({
      paid_amount: newPaidAmount,
      remaining_amount: newRemainingAmount,
      status: newStatus,
    })
    .eq("id", debtId)

  if (updateError) throw updateError

  // Update customer total debt
  await updateCustomerDebt(debt.customer_id)

  return paymentData
}

async function updateCustomerDebt(customerId: string) {
  const supabase = createClient()

  const { data: debts, error } = await supabase.from("debts").select("remaining_amount").eq("customer_id", customerId)

  if (error) throw error

  const totalDebt = debts?.reduce((sum, debt) => sum + debt.remaining_amount, 0) || 0

  await supabase.from("customers").update({ total_debt: totalDebt }).eq("id", customerId)
}

// Settings operations
export async function getSettings() {
  try {
    const supabase = createClient()
    const { data, error } = await supabase.from("settings").select("*").single()

    if (error) {
      console.log("[v0] Using localStorage for settings")
      return getFromLocalStorage<Settings>(STORAGE_KEYS.SETTINGS, {
        id: "default",
        theme: "dark",
        show_product_images: true,
        use_rectangular_cards: false,
        tax_rate: 10,
        currency: "USD",
        low_stock_threshold: 10,
      })
    }
    return data
  } catch (error) {
    console.log("[v0] Exception in getSettings, using localStorage")
    return getFromLocalStorage<Settings>(STORAGE_KEYS.SETTINGS, {
      id: "default",
      theme: "dark",
      show_product_images: true,
      use_rectangular_cards: false,
      tax_rate: 10,
      currency: "USD",
      low_stock_threshold: 10,
    })
  }
}

export async function updateSettings(settings: Partial<Settings>) {
  try {
    const supabase = createClient()
    const { data, error } = await supabase.from("settings").update(settings).eq("id", "default").select().single()

    if (error) throw error
    return data
  } catch (error) {
    console.log("[v0] Using localStorage to update settings")
    const currentSettings = getFromLocalStorage<Settings>(STORAGE_KEYS.SETTINGS, {
      id: "default",
      theme: "dark",
      show_product_images: true,
      use_rectangular_cards: false,
      tax_rate: 10,
      currency: "USD",
      low_stock_threshold: 10,
    })
    const updatedSettings = { ...currentSettings, ...settings }
    saveToLocalStorage(STORAGE_KEYS.SETTINGS, updatedSettings)
    return updatedSettings
  }
}

async function createDefaultSettings() {
  const supabase = createClient()
  const defaultSettings = {
    id: "default",
    theme: "dark",
    show_product_images: true,
    use_rectangular_cards: false,
    tax_rate: 10,
    currency: "USD",
    low_stock_threshold: 10,
  }

  const { data, error } = await supabase.from("settings").insert([defaultSettings]).select().single()

  if (error) throw error
  return data
}

// User operations
export async function getCurrentUser() {
  const supabase = createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) return null

  const { data, error } = await supabase.from("users").select("*").eq("email", user.email).single()

  if (error) {
    // Create default admin user if doesn't exist
    return createDefaultUser(user.email!)
  }
  return data
}

async function createDefaultUser(email: string) {
  const supabase = createClient()
  const defaultUser = {
    email,
    name: "Admin",
    role: "admin",
    permissions: {
      can_add_product: true,
      can_edit_product: true,
      can_delete_product: true,
      can_add_category: true,
      can_delete_category: true,
      can_view_sales: true,
      can_manage_debts: true,
      can_manage_customers: true,
      can_access_settings: true,
      can_manage_users: true,
    },
    is_active: true,
  }

  const { data, error } = await supabase.from("users").insert([defaultUser]).select().single()

  if (error) throw error
  return data
}
