"use client"

import { useState, useEffect } from "react"
import type { Product, Category, Settings } from "@/lib/types"
import { getProducts, getCategories, addProduct, updateProduct, deleteProduct, getSettings } from "@/lib/db"
import { ProductCard } from "@/components/product-card"
import { ProductForm } from "@/components/product-form"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Badge } from "@/components/ui/badge"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Plus, Search, Package, AlertTriangle, Grid3x3, List } from "lucide-react"
import { useToast } from "@/hooks/use-toast"

export default function InventoryPage() {
  const [products, setProducts] = useState<Product[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [filteredProducts, setFilteredProducts] = useState<Product[]>([])
  const [searchQuery, setSearchQuery] = useState("")
  const [selectedCategory, setSelectedCategory] = useState<string>("all")
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid")
  const [showForm, setShowForm] = useState(false)
  const [editingProduct, setEditingProduct] = useState<Product | undefined>()
  const [filterTab, setFilterTab] = useState<"all" | "low-stock" | "out-of-stock">("all")
  const [settings, setSettings] = useState<Settings | null>(null)
  const [deleteConfirm, setDeleteConfirm] = useState<{ open: boolean; product: Product | null }>({
    open: false,
    product: null,
  })
  const { toast } = useToast()

  const handleAddNew = () => {
    setEditingProduct(undefined)
    setShowForm(true)
  }

  useEffect(() => {
    loadData()
  }, [])

  useEffect(() => {
    filterProducts()
  }, [products, searchQuery, selectedCategory, filterTab])

  const loadData = async () => {
    const [productsData, categoriesData, settingsData] = await Promise.all([
      getProducts(),
      getCategories(),
      getSettings(),
    ])
    setProducts(productsData)
    setCategories(categoriesData)
    setSettings(settingsData)
  }

  const filterProducts = () => {
    let filtered = products

    // Filter by search query
    if (searchQuery) {
      filtered = filtered.filter(
        (p) =>
          p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
          p.sku?.toLowerCase().includes(searchQuery.toLowerCase()) ||
          p.barcode?.toLowerCase().includes(searchQuery.toLowerCase()),
      )
    }

    // Filter by category
    if (selectedCategory !== "all") {
      filtered = filtered.filter((p) => p.category_id?.toString() === selectedCategory)
    }

    // Filter by stock status
    if (filterTab === "low-stock") {
      filtered = filtered.filter((p) => p.stock_quantity <= p.low_stock_threshold && p.stock_quantity > 0)
    } else if (filterTab === "out-of-stock") {
      filtered = filtered.filter((p) => p.stock_quantity === 0)
    }

    setFilteredProducts(filtered)
  }

  const handleSaveProduct = async (productData: Partial<Product>) => {
    if (editingProduct) {
      await updateProduct(editingProduct.id, productData)
      toast({
        title: "Product Updated",
        description: "Product has been updated successfully.",
      })
    } else {
      await addProduct(productData as Omit<Product, "id" | "created_at" | "updated_at">)
      toast({
        title: "Product Added",
        description: "New product has been added to inventory.",
      })
    }
    await loadData()
    setEditingProduct(undefined)
    setShowForm(false)
  }

  const handleEditProduct = (product: Product) => {
    setEditingProduct(product)
    setShowForm(true)
  }

  const handleDeleteProduct = (product: Product) => {
    setDeleteConfirm({ open: true, product })
  }

  const confirmDelete = async () => {
    if (deleteConfirm.product) {
      try {
        await deleteProduct(deleteConfirm.product.id)
        toast({
          title: "Product Deleted",
          description: `${deleteConfirm.product.name} has been removed from inventory.`,
        })
        await loadData()
      } catch (error: any) {
        toast({
          title: "Cannot Delete Product",
          description: error.message || "This product has sales history and cannot be deleted.",
          variant: "destructive",
        })
      }
    }
    setDeleteConfirm({ open: false, product: null })
  }

  const lowStockCount = products.filter((p) => p.stock_quantity <= p.low_stock_threshold && p.stock_quantity > 0).length
  const outOfStockCount = products.filter((p) => p.stock_quantity === 0).length

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <div className="border-b border-border bg-card">
        <div className="container mx-auto px-4 py-6">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h1 className="text-3xl font-bold text-foreground">Inventory Management</h1>
              <p className="text-muted-foreground mt-1">Manage your products and stock levels</p>
            </div>
            <Button onClick={handleAddNew} size="lg">
              <Plus className="h-5 w-5 mr-2" />
              Add Product
            </Button>
          </div>

          {/* Stats */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="bg-background rounded-lg border border-border p-4">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-primary/10 rounded-lg">
                  <Package className="h-5 w-5 text-primary" />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Total Products</p>
                  <p className="text-2xl font-bold">{products.length}</p>
                </div>
              </div>
            </div>

            <div className="bg-background rounded-lg border border-border p-4">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-success/10 rounded-lg">
                  <Package className="h-5 w-5 text-success" />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">In Stock</p>
                  <p className="text-2xl font-bold">
                    {products.filter((p) => p.stock_quantity > p.low_stock_threshold).length}
                  </p>
                </div>
              </div>
            </div>

            <div className="bg-background rounded-lg border border-border p-4">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-warning/10 rounded-lg">
                  <AlertTriangle className="h-5 w-5 text-warning" />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Low Stock</p>
                  <p className="text-2xl font-bold">{lowStockCount}</p>
                </div>
              </div>
            </div>

            <div className="bg-background rounded-lg border border-border p-4">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-destructive/10 rounded-lg">
                  <AlertTriangle className="h-5 w-5 text-destructive" />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Out of Stock</p>
                  <p className="text-2xl font-bold">{outOfStockCount}</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Filters and Search */}
      <div className="container mx-auto px-4 py-6">
        <div className="flex flex-col md:flex-row gap-4 mb-6">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search products by name, SKU, or barcode..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10"
            />
          </div>

          <Select value={selectedCategory} onValueChange={setSelectedCategory}>
            <SelectTrigger className="w-full md:w-[200px]">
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

          <div className="flex gap-2">
            <Button
              variant={viewMode === "grid" ? "default" : "outline"}
              size="icon"
              onClick={() => setViewMode("grid")}
            >
              <Grid3x3 className="h-4 w-4" />
            </Button>
            <Button
              variant={viewMode === "list" ? "default" : "outline"}
              size="icon"
              onClick={() => setViewMode("list")}
            >
              <List className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* Tabs */}
        <Tabs value={filterTab} onValueChange={(v) => setFilterTab(v as any)} className="mb-6">
          <TabsList>
            <TabsTrigger value="all">
              All Products
              <Badge variant="secondary" className="ml-2">
                {products.length}
              </Badge>
            </TabsTrigger>
            <TabsTrigger value="low-stock">
              Low Stock
              {lowStockCount > 0 && (
                <Badge variant="secondary" className="ml-2 bg-warning/20 text-warning">
                  {lowStockCount}
                </Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="out-of-stock">
              Out of Stock
              {outOfStockCount > 0 && (
                <Badge variant="secondary" className="ml-2 bg-destructive/20 text-destructive">
                  {outOfStockCount}
                </Badge>
              )}
            </TabsTrigger>
          </TabsList>
        </Tabs>

        {/* Products Grid/List */}
        {filteredProducts.length === 0 ? (
          <div className="text-center py-12">
            <Package className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
            <h3 className="text-lg font-semibold mb-2">No products found</h3>
            <p className="text-muted-foreground mb-4">
              {searchQuery || selectedCategory !== "all"
                ? "Try adjusting your filters"
                : "Get started by adding your first product"}
            </p>
            {!searchQuery && selectedCategory === "all" && (
              <Button onClick={handleAddNew}>
                <Plus className="h-4 w-4 mr-2" />
                Add Product
              </Button>
            )}
          </div>
        ) : (
          <div
            className={
              viewMode === "grid"
                ? settings?.use_rectangular_cards
                  ? "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4"
                  : "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4"
                : "space-y-4"
            }
          >
            {filteredProducts.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                onEdit={handleEditProduct}
                onDelete={handleDeleteProduct}
                showImage={settings?.show_product_images ?? true}
                useRectangular={settings?.use_rectangular_cards ?? false}
                showActions={true}
              />
            ))}
          </div>
        )}
      </div>

      {/* Product Form Dialog */}
      <ProductForm
        product={editingProduct}
        categories={categories}
        open={showForm}
        onOpenChange={setShowForm}
        onSave={handleSaveProduct}
      />

      <AlertDialog open={deleteConfirm.open} onOpenChange={(open) => setDeleteConfirm({ open, product: null })}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Product?</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete <strong>{deleteConfirm.product?.name}</strong>?
              <br />
              <br />
              <span className="text-destructive font-semibold">Warning:</span> This action cannot be undone. Products
              with sales history cannot be deleted.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDelete} className="bg-destructive text-destructive-foreground">
              Delete Product
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
