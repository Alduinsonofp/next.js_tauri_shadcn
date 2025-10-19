"use client"

import { useState, useEffect } from "react"
import type { Product, Category, CartItem, Settings } from "@/lib/types"
import { getProducts, getCategories, addSale, addDebt, getSettings } from "@/lib/db"
import { ProductCard } from "@/components/product-card"
import { CartItemComponent } from "@/components/cart-item"
import { CheckoutDialog } from "@/components/checkout-dialog"
import { SyncStatusWidget } from "@/components/sync-status"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import {
  Search,
  ShoppingCart,
  Trash2,
  Package,
  BarChart3,
  FolderTree,
  Users,
  CreditCard,
  SettingsIcon,
  Shield,
} from "lucide-react"
import Link from "next/link"
import { useToast } from "@/hooks/use-toast"
import { isTauri } from "@/lib/tauri-auth"

function isProductExpired(expirationDate: string | undefined): boolean {
  if (!expirationDate) return false
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const expDate = new Date(expirationDate)
  expDate.setHours(0, 0, 0, 0)
  return expDate < today
}

export default function POSPage() {
  const [products, setProducts] = useState<Product[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [filteredProducts, setFilteredProducts] = useState<Product[]>([])
  const [cart, setCart] = useState<CartItem[]>([])
  const [searchQuery, setSearchQuery] = useState("")
  const [selectedCategory, setSelectedCategory] = useState<string>("all")
  const [showCheckout, setShowCheckout] = useState(false)
  const [settings, setSettings] = useState<Settings | null>(null)
  const [isAdmin, setIsAdmin] = useState(false)
  const { toast } = useToast()

  useEffect(() => {
    loadData()
    checkUserRole()
  }, [])

  const loadData = async () => {
    try {
      console.log("[v0] Loading POS data...")
      const [productsData, categoriesData, settingsData] = await Promise.all([
        getProducts(),
        getCategories(),
        getSettings(),
      ])
      console.log("[v0] Products loaded:", productsData.length)
      console.log("[v0] Categories loaded:", categoriesData.length)
      console.log("[v0] Settings loaded:", settingsData)
      setProducts(productsData.filter((p) => p.is_active))
      setCategories(categoriesData)
      setSettings(settingsData)
    } catch (error) {
      console.log("[v0] Error loading data:", error)
      toast({
        title: "Error Loading Data",
        description: "Some data could not be loaded. Please check your database connection.",
        variant: "destructive",
      })
    }
  }

  const checkUserRole = () => {
    // Check if user is admin from localStorage
    const currentUser = localStorage.getItem("current_user")
    if (currentUser) {
      try {
        const user = JSON.parse(currentUser)
        setIsAdmin(user.role === "admin")
      } catch (e) {
        console.error("[v0] Failed to parse user data:", e)
      }
    }
  }

  const filterProducts = () => {
    let filtered = products

    if (searchQuery) {
      filtered = filtered.filter(
        (p) =>
          p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
          p.sku?.toLowerCase().includes(searchQuery.toLowerCase()) ||
          p.barcode?.toLowerCase().includes(searchQuery.toLowerCase()),
      )
    }

    if (selectedCategory !== "all") {
      filtered = filtered.filter((p) => p.category_id?.toString() === selectedCategory)
    }

    setFilteredProducts(filtered)
  }

  const addToCart = (product: Product) => {
    if (isProductExpired(product.expiration_date)) {
      toast({
        title: "Product Expired",
        description: `${product.name} has expired and cannot be sold.`,
        variant: "destructive",
      })
      return
    }

    if (product.stock_quantity === 0) {
      toast({
        title: "Out of Stock",
        description: `${product.name} is currently out of stock.`,
        variant: "destructive",
      })
      return
    }

    const existingItem = cart.find((item) => item.product.id === product.id)

    if (existingItem) {
      if (existingItem.quantity >= product.stock_quantity) {
        toast({
          title: "Stock Limit Reached",
          description: `Only ${product.stock_quantity} units available.`,
          variant: "destructive",
        })
        return
      }
      updateQuantity(product.id.toString(), existingItem.quantity + 1)
    } else {
      setCart([...cart, { product, quantity: 1 }])
      toast({
        title: "Added to Cart",
        description: `${product.name} has been added to your cart.`,
      })
    }
  }

  const updateQuantity = (productId: string, quantity: number) => {
    if (quantity < 1) return
    setCart(cart.map((item) => (item.product.id === productId ? { ...item, quantity } : item)))
  }

  const removeFromCart = (productId: string) => {
    setCart(cart.filter((item) => item.product.id !== productId))
  }

  const clearCart = () => {
    setCart([])
  }

  const calculateTotals = () => {
    const subtotal = cart.reduce((sum, item) => sum + item.product.price * item.quantity, 0)
    const tax = subtotal * 0.1 // 10% tax
    const total = subtotal + tax
    return { subtotal, tax, total }
  }

  const handleCheckout = async (checkoutData: {
    paymentMethod: string
    paymentType: "full" | "debt"
    customerId?: string
    customerName?: string
    customerEmail?: string
    notes?: string
  }) => {
    const { subtotal, tax, total } = calculateTotals()
    const saleNumber = `SALE-${Date.now()}`

    const saleItems = cart.map((item) => ({
      product_id: item.product.id,
      product_name: item.product.name,
      quantity: item.quantity,
      unit_price: item.product.price,
      subtotal: item.product.price * item.quantity,
    }))

    try {
      console.log("[v0] Processing checkout:", checkoutData)
      if (checkoutData.paymentType === "debt" && checkoutData.customerId) {
        // Create sale first
        const saleId = await addSale(
          {
            sale_number: saleNumber,
            subtotal,
            tax,
            discount: 0,
            total,
            payment_method: "debt",
            payment_status: "pending",
            customer_name: checkoutData.customerName,
            customer_email: checkoutData.customerEmail,
            notes: checkoutData.notes,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          },
          saleItems,
        )

        // Create debt record
        await addDebt({
          customer_id: checkoutData.customerId,
          sale_id: saleId,
          amount: total,
          paid_amount: 0,
        })

        toast({
          title: "Debt Added",
          description: `Sale ${saleNumber} has been added to customer's debt.`,
        })
      } else {
        // Full payment
        await addSale(
          {
            sale_number: saleNumber,
            subtotal,
            tax,
            discount: 0,
            total,
            payment_method: checkoutData.paymentMethod,
            payment_status: "completed",
            customer_name: checkoutData.customerName,
            customer_email: checkoutData.customerEmail,
            notes: checkoutData.notes,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          },
          saleItems,
        )

        toast({
          title: "Sale Completed",
          description: `Sale ${saleNumber} has been processed successfully.`,
        })
      }

      clearCart()
      setShowCheckout(false)
      await loadData() // Reload to update stock quantities
    } catch (error) {
      console.log("[v0] Error during checkout:", error)
      toast({
        title: "Error",
        description: "Failed to complete sale. Please try again.",
        variant: "destructive",
      })
    }
  }

  const { subtotal, tax, total } = calculateTotals()

  return (
    <div className="h-screen bg-background flex flex-col">
      {/* Header */}
      <header className="border-b border-border bg-card sticky top-0 z-10">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <h1 className="text-2xl font-bold text-foreground">POS System</h1>
              <Badge variant="secondary" className="hidden sm:inline-flex">
                v1.0
              </Badge>
              {isTauri() && <SyncStatusWidget />}
            </div>
            <div className="flex items-center gap-2">
              {isAdmin && isTauri() && (
                <Link href="/admin/users">
                  <Button variant="outline" size="sm">
                    <Shield className="h-4 w-4 mr-2" />
                    <span className="hidden sm:inline">Users</span>
                  </Button>
                </Link>
              )}
              <Link href="/customers">
                <Button variant="outline" size="sm">
                  <Users className="h-4 w-4 mr-2" />
                  <span className="hidden sm:inline">Customers</span>
                </Button>
              </Link>
              <Link href="/debts">
                <Button variant="outline" size="sm">
                  <CreditCard className="h-4 w-4 mr-2" />
                  <span className="hidden sm:inline">Debts</span>
                </Button>
              </Link>
              <Link href="/categories">
                <Button variant="outline" size="sm">
                  <FolderTree className="h-4 w-4 mr-2" />
                  <span className="hidden sm:inline">Categories</span>
                </Button>
              </Link>
              <Link href="/sales">
                <Button variant="outline" size="sm">
                  <BarChart3 className="h-4 w-4 mr-2" />
                  <span className="hidden sm:inline">Sales</span>
                </Button>
              </Link>
              <Link href="/inventory">
                <Button variant="outline" size="sm">
                  <Package className="h-4 w-4 mr-2" />
                  <span className="hidden sm:inline">Inventory</span>
                </Button>
              </Link>
              <Link href="/settings">
                <Button variant="outline" size="sm">
                  <SettingsIcon className="h-4 w-4 mr-2" />
                  <span className="hidden sm:inline">Settings</span>
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <div className="flex-1 flex overflow-hidden h-0">
        {/* Products Section */}
        <div className="flex-1 overflow-y-auto custom-scrollbar">
          <div className="container mx-auto px-4 py-6">
            {/* Search and Filters */}
            <div className="flex flex-col sm:flex-row gap-4 mb-6">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search products..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10"
                />
              </div>

              <Select value={selectedCategory} onValueChange={setSelectedCategory}>
                <SelectTrigger className="w-full sm:w-[200px]">
                  <SelectValue placeholder="All Categories" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Categories</SelectItem>
                  {categories.map((category) => (
                    <SelectItem key={category.id} value={category.id.toString()}>
                      {category.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Products Grid */}
            {filteredProducts.length === 0 ? (
              <div className="text-center py-12">
                <Package className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                <h3 className="text-lg font-semibold mb-2">No products found</h3>
                <p className="text-muted-foreground">Try adjusting your search or filters</p>
              </div>
            ) : (
              <div
                className={`grid gap-4 ${
                  settings?.use_rectangular_cards
                    ? "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3"
                    : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
                }`}
              >
                {filteredProducts.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    onAddToCart={addToCart}
                    showImage={settings?.show_product_images ?? true}
                    useRectangular={settings?.use_rectangular_cards ?? false}
                  />
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Cart Section */}
        <div className="w-full lg:w-[400px] border-l border-border bg-card flex flex-col">
          <div className="p-4 border-b border-border">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShoppingCart className="h-5 w-5" />
                <h2 className="text-lg font-semibold">Cart</h2>
                {cart.length > 0 && (
                  <Badge variant="secondary" className="ml-1">
                    {cart.length}
                  </Badge>
                )}
              </div>
              {cart.length > 0 && (
                <Button variant="ghost" size="sm" onClick={clearCart}>
                  <Trash2 className="h-4 w-4" />
                </Button>
              )}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-4 custom-scrollbar">
            {cart.length === 0 ? (
              <div className="text-center py-12">
                <ShoppingCart className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                <p className="text-muted-foreground text-sm">Your cart is empty</p>
                <p className="text-muted-foreground text-xs mt-1">Add products to get started</p>
              </div>
            ) : (
              <div className="space-y-3">
                {cart.map((item) => (
                  <CartItemComponent
                    key={item.product.id}
                    item={item}
                    onUpdateQuantity={(id, quantity) => updateQuantity(id.toString(), quantity)}
                    onRemove={(id) => removeFromCart(id.toString())}
                  />
                ))}
              </div>
            )}
          </div>

          {cart.length > 0 && (
            <div className="border-t border-border p-4 space-y-4">
              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Subtotal</span>
                  <span className="font-medium">${subtotal.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Tax (10%)</span>
                  <span className="font-medium">${tax.toFixed(2)}</span>
                </div>
                <Separator />
                <div className="flex justify-between text-lg font-bold">
                  <span>Total</span>
                  <span className="text-primary">${total.toFixed(2)}</span>
                </div>
              </div>

              <Button size="lg" className="w-full" onClick={() => setShowCheckout(true)}>
                Checkout
              </Button>
            </div>
          )}
        </div>
      </div>

      {/* Checkout Dialog */}
      <CheckoutDialog
        open={showCheckout}
        onOpenChange={setShowCheckout}
        cart={cart}
        subtotal={subtotal}
        tax={tax}
        total={total}
        onComplete={handleCheckout}
      />
    </div>
  )
}
