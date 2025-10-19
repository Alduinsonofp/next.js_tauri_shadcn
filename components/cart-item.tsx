"use client"

import type { CartItem } from "@/lib/types"
import { Button } from "@/components/ui/button"
import { Minus, Plus, X } from "lucide-react"

interface CartItemProps {
  item: CartItem
  onUpdateQuantity: (productId: number, quantity: number) => void
  onRemove: (productId: number) => void
}

export function CartItemComponent({ item, onUpdateQuantity, onRemove }: CartItemProps) {
  const subtotal = item.product.price * item.quantity

  return (
    <div className="flex items-center gap-3 p-3 bg-card rounded-lg border border-border">
      <div className="flex-1 min-w-0">
        <h4 className="font-medium text-sm leading-tight line-clamp-1">{item.product.name}</h4>
        <p className="text-xs text-muted-foreground mt-0.5">${item.product.price.toFixed(2)} each</p>
      </div>

      <div className="flex items-center gap-2">
        <Button
          variant="outline"
          size="icon"
          className="h-8 w-8 bg-transparent"
          onClick={() => onUpdateQuantity(item.product.id, item.quantity - 1)}
          disabled={item.quantity <= 1}
        >
          <Minus className="h-3 w-3" />
        </Button>
        <span className="text-sm font-medium w-8 text-center">{item.quantity}</span>
        <Button
          variant="outline"
          size="icon"
          className="h-8 w-8 bg-transparent"
          onClick={() => onUpdateQuantity(item.product.id, item.quantity + 1)}
          disabled={item.quantity >= item.product.stock_quantity}
        >
          <Plus className="h-3 w-3" />
        </Button>
      </div>

      <div className="text-right min-w-[80px]">
        <p className="font-semibold text-sm">${subtotal.toFixed(2)}</p>
      </div>

      <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => onRemove(item.product.id)}>
        <X className="h-4 w-4" />
      </Button>
    </div>
  )
}
