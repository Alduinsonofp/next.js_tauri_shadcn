"use client"

import type { Product } from "@/lib/types"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Package, Edit, AlertTriangle, ImageIcon, Trash2, Clock } from "lucide-react"

interface ProductCardProps {
  product: Product
  onEdit?: (product: Product) => void
  onDelete?: (product: Product) => void
  onAddToCart?: (product: Product) => void
  showImage?: boolean
  useRectangular?: boolean
}

function getDaysUntilExpiration(expirationDate: string | undefined): number | null {
  if (!expirationDate) return null
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const expDate = new Date(expirationDate)
  expDate.setHours(0, 0, 0, 0)
  const diffTime = expDate.getTime() - today.getTime()
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24))
  return diffDays
}

export function ProductCard({
  product,
  onEdit,
  onDelete,
  onAddToCart,
  showImage = true,
  useRectangular = false,
}: ProductCardProps) {
  const isLowStock = product.stock_quantity <= product.low_stock_threshold
  const isOutOfStock = product.stock_quantity === 0

  const daysUntilExpiration = getDaysUntilExpiration(product.expiration_date)
  const isExpiringSoon = daysUntilExpiration !== null && daysUntilExpiration <= 10 && daysUntilExpiration > 0
  const isExpired = daysUntilExpiration !== null && daysUntilExpiration <= 0

  if (useRectangular) {
    return (
      <Card className="group relative overflow-hidden transition-all hover:shadow-lg hover:border-primary/50">
        <CardContent className="p-4">
          <div className="flex gap-4">
            {/* Product Image - smaller for rectangular layout */}
            {showImage && (
              <div className="relative w-24 h-24 flex-shrink-0 overflow-hidden rounded-md bg-muted flex items-center justify-center">
                {product.image_url ? (
                  <img
                    src={product.image_url || "/placeholder.svg"}
                    alt={product.name}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <ImageIcon className="h-8 w-8 text-muted-foreground" />
                )}
              </div>
            )}

            {/* Product Info - takes remaining space */}
            <div className="flex-1 flex flex-col justify-between min-w-0">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-semibold text-base leading-tight line-clamp-2">{product.name}</h3>
                  <div className="flex gap-1 flex-shrink-0">
                    {isExpired && <Badge variant="destructive">Expired</Badge>}
                    {isExpiringSoon && !isExpired && (
                      <Badge variant="secondary" className="bg-warning/20 text-warning">
                        <Clock className="h-3 w-3 mr-1" />
                        {daysUntilExpiration}d
                      </Badge>
                    )}
                    {isLowStock && !isExpired && (
                      <Badge variant={isOutOfStock ? "destructive" : "secondary"}>{isOutOfStock ? "Out" : "Low"}</Badge>
                    )}
                  </div>
                </div>
                {product.sku && <p className="text-xs text-muted-foreground mt-1">SKU: {product.sku}</p>}
              </div>

              <div className="flex items-center justify-between mt-2">
                <div>
                  <p className="text-xl font-bold text-primary">${product.price.toFixed(2)}</p>
                  <div className="flex items-center gap-1 text-xs text-muted-foreground">
                    <Package className="h-3 w-3" />
                    <span>{product.stock_quantity} in stock</span>
                  </div>
                </div>

                <div className="flex gap-2">
                  {onEdit && (
                    <Button variant="outline" size="sm" onClick={() => onEdit(product)}>
                      <Edit className="h-4 w-4" />
                    </Button>
                  )}
                  {onDelete && (
                    <Button variant="outline" size="sm" onClick={() => onDelete(product)} className="text-destructive">
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  )}
                  {onAddToCart && (
                    <Button size="sm" onClick={() => onAddToCart(product)} disabled={isOutOfStock || isExpired}>
                      {isExpired ? "Expired" : "Add"}
                    </Button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card className="group relative overflow-hidden transition-all hover:shadow-lg hover:border-primary/50">
      <CardContent className="p-4">
        <div className="flex flex-col gap-3">
          {/* Product Image */}
          {showImage && (
            <div className="relative aspect-square w-full overflow-hidden rounded-md bg-muted flex items-center justify-center">
              {product.image_url ? (
                <img
                  src={product.image_url || "/placeholder.svg"}
                  alt={product.name}
                  className="h-full w-full object-cover"
                />
              ) : (
                <ImageIcon className="h-12 w-12 text-muted-foreground" />
              )}
              {isExpired && (
                <Badge variant="destructive" className="absolute top-2 right-2">
                  Expired
                </Badge>
              )}
              {isExpiringSoon && !isExpired && (
                <Badge variant="secondary" className="absolute top-2 right-2 bg-warning/20 text-warning">
                  <Clock className="h-3 w-3 mr-1" />
                  {daysUntilExpiration} days left
                </Badge>
              )}
              {isLowStock && !isExpired && !isExpiringSoon && (
                <Badge variant={isOutOfStock ? "destructive" : "secondary"} className="absolute top-2 right-2">
                  {isOutOfStock ? "Out of Stock" : "Low Stock"}
                </Badge>
              )}
            </div>
          )}

          {/* Product Info */}
          <div className="flex-1 space-y-2">
            <div>
              <div className="flex items-start justify-between gap-2">
                <h3 className="font-semibold text-base leading-tight line-clamp-2">{product.name}</h3>
                {!showImage && (
                  <div className="flex gap-1 flex-shrink-0">
                    {isExpired && <Badge variant="destructive">Expired</Badge>}
                    {isExpiringSoon && !isExpired && (
                      <Badge variant="secondary" className="bg-warning/20 text-warning">
                        {daysUntilExpiration}d
                      </Badge>
                    )}
                    {isLowStock && !isExpired && (
                      <Badge variant={isOutOfStock ? "destructive" : "secondary"}>{isOutOfStock ? "Out" : "Low"}</Badge>
                    )}
                  </div>
                )}
              </div>
              {product.sku && <p className="text-xs text-muted-foreground mt-1">SKU: {product.sku}</p>}
            </div>

            <div className="flex items-center justify-between">
              <div>
                <p className="text-2xl font-bold text-primary">${product.price.toFixed(2)}</p>
                <div className="flex items-center gap-1 text-xs text-muted-foreground mt-1">
                  <Package className="h-3 w-3" />
                  <span>{product.stock_quantity} in stock</span>
                  {isLowStock && !isOutOfStock && <AlertTriangle className="h-3 w-3 text-warning ml-1" />}
                </div>
              </div>
            </div>
          </div>

          {/* Actions */}
          <div className="flex gap-2">
            {onEdit && (
              <Button variant="outline" size="sm" onClick={() => onEdit(product)} className="flex-1">
                <Edit className="h-4 w-4 mr-1" />
                Edit
              </Button>
            )}
            {onDelete && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => onDelete(product)}
                className="flex-1 text-destructive hover:bg-destructive/10"
              >
                <Trash2 className="h-4 w-4 mr-1" />
                Delete
              </Button>
            )}
            {onAddToCart && (
              <Button
                size="sm"
                onClick={() => onAddToCart(product)}
                disabled={isOutOfStock || isExpired}
                className="flex-1"
              >
                {isExpired ? "Expired" : "Add to Cart"}
              </Button>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
