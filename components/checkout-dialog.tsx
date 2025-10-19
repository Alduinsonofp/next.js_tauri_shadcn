"use client"

import type React from "react"
import { useState, useEffect } from "react"
import type { CartItem, Customer } from "@/lib/types"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { CreditCard, Banknote, Smartphone, UserPlus, Plus } from "lucide-react"
import { getCustomers, addCustomer } from "@/lib/db"

interface CheckoutDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  cart: CartItem[]
  subtotal: number
  tax: number
  total: number
  onComplete: (data: {
    paymentMethod: string
    paymentType: "full" | "debt"
    customerId?: string
    customerName?: string
    customerEmail?: string
    notes?: string
  }) => void
}

export function CheckoutDialog({ open, onOpenChange, cart, subtotal, tax, total, onComplete }: CheckoutDialogProps) {
  const [paymentMethod, setPaymentMethod] = useState("cash")
  const [paymentType, setPaymentType] = useState<"full" | "debt">("full")
  const [customers, setCustomers] = useState<Customer[]>([])
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>("")
  const [customerName, setCustomerName] = useState("")
  const [customerEmail, setCustomerEmail] = useState("")
  const [customerPhone, setCustomerPhone] = useState("")
  const [notes, setNotes] = useState("")
  const [showNewCustomerForm, setShowNewCustomerForm] = useState(false)
  const [newCustomerName, setNewCustomerName] = useState("")
  const [newCustomerEmail, setNewCustomerEmail] = useState("")
  const [newCustomerPhone, setNewCustomerPhone] = useState("")

  useEffect(() => {
    if (open) {
      loadCustomers()
    }
  }, [open])

  const loadCustomers = async () => {
    try {
      const data = await getCustomers()
      setCustomers(data)
    } catch (error) {
      console.error("Error loading customers:", error)
    }
  }

  const handleAddNewCustomer = async () => {
    if (!newCustomerName.trim()) {
      alert("Please enter customer name")
      return
    }

    try {
      const newCustomer = await addCustomer({
        name: newCustomerName,
        email: newCustomerEmail || undefined,
        phone: newCustomerPhone || undefined,
      })

      setCustomers([...customers, newCustomer])
      setSelectedCustomerId(newCustomer.id)
      setShowNewCustomerForm(false)
      setNewCustomerName("")
      setNewCustomerEmail("")
      setNewCustomerPhone("")
    } catch (error) {
      console.error("Error adding customer:", error)
      alert("Failed to add customer")
    }
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    onComplete({
      paymentMethod,
      paymentType,
      customerId: paymentType === "debt" ? selectedCustomerId : undefined,
      customerName: customerName || undefined,
      customerEmail: customerEmail || undefined,
      notes: notes || undefined,
    })
    // Reset form
    setCustomerName("")
    setCustomerEmail("")
    setNotes("")
    setPaymentMethod("cash")
    setPaymentType("full")
    setSelectedCustomerId("")
    setShowNewCustomerForm(false)
    setNewCustomerName("")
    setNewCustomerEmail("")
    setNewCustomerPhone("")
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[85vh] flex flex-col">
        <DialogHeader>
          <DialogTitle>Complete Sale</DialogTitle>
          <DialogDescription>Review the order and select payment method to complete the transaction.</DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 overflow-hidden">
          <div className="flex-1 overflow-y-auto custom-scrollbar space-y-6 pr-2">
            {/* Order Summary */}
            <div className="space-y-3">
              <h3 className="font-semibold text-sm">Order Summary</h3>
              <div className="bg-muted rounded-lg p-4 space-y-2 max-h-[150px] overflow-y-auto custom-scrollbar">
                {cart.map((item) => (
                  <div key={item.product.id} className="flex justify-between text-sm">
                    <span className="text-muted-foreground">
                      {item.quantity}x {item.product.name}
                    </span>
                    <span className="font-medium">${(item.product.price * item.quantity).toFixed(2)}</span>
                  </div>
                ))}
              </div>

              <div className="space-y-2 pt-2 border-t border-border">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Subtotal</span>
                  <span className="font-medium">${subtotal.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Tax (10%)</span>
                  <span className="font-medium">${tax.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-lg font-bold pt-2 border-t border-border">
                  <span>Total</span>
                  <span className="text-primary">${total.toFixed(2)}</span>
                </div>
              </div>
            </div>

            {/* Payment Type */}
            <div className="space-y-3">
              <Label>Payment Type</Label>
              <RadioGroup value={paymentType} onValueChange={(v) => setPaymentType(v as "full" | "debt")}>
                <div className="grid grid-cols-2 gap-3">
                  <label
                    htmlFor="full"
                    className={`flex flex-col items-center gap-2 p-4 rounded-lg border-2 cursor-pointer transition-all ${
                      paymentType === "full" ? "border-primary bg-primary/5" : "border-border hover:border-primary/50"
                    }`}
                  >
                    <RadioGroupItem value="full" id="full" className="sr-only" />
                    <CreditCard className="h-6 w-6" />
                    <span className="text-sm font-medium">Full Payment</span>
                  </label>

                  <label
                    htmlFor="debt"
                    className={`flex flex-col items-center gap-2 p-4 rounded-lg border-2 cursor-pointer transition-all ${
                      paymentType === "debt" ? "border-primary bg-primary/5" : "border-border hover:border-primary/50"
                    }`}
                  >
                    <RadioGroupItem value="debt" id="debt" className="sr-only" />
                    <UserPlus className="h-6 w-6" />
                    <span className="text-sm font-medium">Add to Debt</span>
                  </label>
                </div>
              </RadioGroup>
            </div>

            {/* Customer Selection for Debt */}
            {paymentType === "debt" && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <Label>Select Customer</Label>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setShowNewCustomerForm(!showNewCustomerForm)}
                  >
                    <Plus className="h-4 w-4 mr-2" />
                    New Customer
                  </Button>
                </div>

                {showNewCustomerForm ? (
                  <div className="space-y-3 p-4 border border-border rounded-lg bg-muted/50">
                    <div>
                      <Label htmlFor="newCustomerName">Name *</Label>
                      <Input
                        id="newCustomerName"
                        value={newCustomerName}
                        onChange={(e) => setNewCustomerName(e.target.value)}
                        placeholder="Customer name"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <Label htmlFor="newCustomerEmail">Email</Label>
                        <Input
                          id="newCustomerEmail"
                          type="email"
                          value={newCustomerEmail}
                          onChange={(e) => setNewCustomerEmail(e.target.value)}
                          placeholder="email@example.com"
                        />
                      </div>
                      <div>
                        <Label htmlFor="newCustomerPhone">Phone</Label>
                        <Input
                          id="newCustomerPhone"
                          value={newCustomerPhone}
                          onChange={(e) => setNewCustomerPhone(e.target.value)}
                          placeholder="+1234567890"
                        />
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <Button type="button" onClick={handleAddNewCustomer} size="sm">
                        Add Customer
                      </Button>
                      <Button type="button" variant="outline" size="sm" onClick={() => setShowNewCustomerForm(false)}>
                        Cancel
                      </Button>
                    </div>
                  </div>
                ) : (
                  <Select value={selectedCustomerId} onValueChange={setSelectedCustomerId}>
                    <SelectTrigger>
                      <SelectValue placeholder="Choose a customer" />
                    </SelectTrigger>
                    <SelectContent>
                      {customers.map((customer) => (
                        <SelectItem key={customer.id} value={customer.id}>
                          {customer.name}
                          {customer.total_debt > 0 && " (Debt: $" + customer.total_debt.toFixed(2) + ")"}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              </div>
            )}

            {/* Payment Method (only for full payment) */}
            {paymentType === "full" && (
              <div className="space-y-3">
                <Label>Payment Method</Label>
                <RadioGroup value={paymentMethod} onValueChange={setPaymentMethod}>
                  <div className="grid grid-cols-3 gap-3">
                    <label
                      htmlFor="cash"
                      className={`flex flex-col items-center gap-2 p-4 rounded-lg border-2 cursor-pointer transition-all ${
                        paymentMethod === "cash"
                          ? "border-primary bg-primary/5"
                          : "border-border hover:border-primary/50"
                      }`}
                    >
                      <RadioGroupItem value="cash" id="cash" className="sr-only" />
                      <Banknote className="h-6 w-6" />
                      <span className="text-sm font-medium">Cash</span>
                    </label>

                    <label
                      htmlFor="card"
                      className={`flex flex-col items-center gap-2 p-4 rounded-lg border-2 cursor-pointer transition-all ${
                        paymentMethod === "card"
                          ? "border-primary bg-primary/5"
                          : "border-border hover:border-primary/50"
                      }`}
                    >
                      <RadioGroupItem value="card" id="card" className="sr-only" />
                      <CreditCard className="h-6 w-6" />
                      <span className="text-sm font-medium">Card</span>
                    </label>

                    <label
                      htmlFor="digital"
                      className={`flex flex-col items-center gap-2 p-4 rounded-lg border-2 cursor-pointer transition-all ${
                        paymentMethod === "digital"
                          ? "border-primary bg-primary/5"
                          : "border-border hover:border-primary/50"
                      }`}
                    >
                      <RadioGroupItem value="digital" id="digital" className="sr-only" />
                      <Smartphone className="h-6 w-6" />
                      <span className="text-sm font-medium">Digital</span>
                    </label>
                  </div>
                </RadioGroup>
              </div>
            )}

            {/* Customer Information (Optional) */}
            <div className="space-y-3">
              <h3 className="font-semibold text-sm">Customer Information (Optional)</h3>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label htmlFor="customerName">Name</Label>
                  <Input
                    id="customerName"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="John Doe"
                  />
                </div>
                <div>
                  <Label htmlFor="customerEmail">Email</Label>
                  <Input
                    id="customerEmail"
                    type="email"
                    value={customerEmail}
                    onChange={(e) => setCustomerEmail(e.target.value)}
                    placeholder="john@example.com"
                  />
                </div>
              </div>
            </div>

            {/* Notes */}
            <div className="space-y-2">
              <Label htmlFor="notes">Notes (Optional)</Label>
              <Textarea
                id="notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Add any notes about this sale..."
                rows={2}
              />
            </div>
          </div>

          <DialogFooter className="mt-4">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              size="lg"
              className="min-w-[150px]"
              disabled={paymentType === "debt" && !selectedCustomerId}
            >
              {paymentType === "debt" ? "Add to Debt" : `Complete Sale - $${total.toFixed(2)}`}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
