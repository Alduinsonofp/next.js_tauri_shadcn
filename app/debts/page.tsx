"use client"

import { useState, useEffect } from "react"
import { DollarSign, Clock, CheckCircle2, Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { getDebts, getDebtsByStatus, getCustomers, addDebtPayment } from "@/lib/db"
import type { Debt, Customer } from "@/lib/types"

export default function DebtsPage() {
  const [debts, setDebts] = useState<Debt[]>([])
  const [customers, setCustomers] = useState<Customer[]>([])
  const [activeTab, setActiveTab] = useState<"all" | "pending" | "partial" | "paid">("all")
  const [paymentDialogOpen, setPaymentDialogOpen] = useState(false)
  const [selectedDebt, setSelectedDebt] = useState<Debt | null>(null)
  const [paymentAmount, setPaymentAmount] = useState("")

  useEffect(() => {
    loadDebts()
    loadCustomers()
  }, [activeTab])

  const loadDebts = async () => {
    try {
      if (activeTab === "all") {
        const data = await getDebts()
        setDebts(data)
      } else {
        const data = await getDebtsByStatus(activeTab)
        setDebts(data)
      }
    } catch (error) {
      console.error("Error loading debts:", error)
    }
  }

  const loadCustomers = async () => {
    try {
      const data = await getCustomers()
      setCustomers(data)
    } catch (error) {
      console.error("Error loading customers:", error)
    }
  }

  const getCustomerName = (customerId: string) => {
    const customer = customers.find((c) => c.id === customerId)
    return customer?.name || "Unknown Customer"
  }

  const handleAddPayment = async () => {
    if (!selectedDebt || !paymentAmount) return

    const amount = Number.parseFloat(paymentAmount)
    if (isNaN(amount) || amount <= 0) {
      alert("Please enter a valid payment amount")
      return
    }

    if (amount > selectedDebt.remaining_amount) {
      alert("Payment amount cannot exceed remaining debt")
      return
    }

    try {
      await addDebtPayment(selectedDebt.id, {
        amount,
        payment_method: "cash",
        notes: `Payment of $${amount.toFixed(2)}`,
      })

      setPaymentDialogOpen(false)
      setSelectedDebt(null)
      setPaymentAmount("")
      loadDebts()
      loadCustomers()
    } catch (error) {
      console.error("Error adding payment:", error)
      alert("Failed to add payment")
    }
  }

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "pending":
        return <Badge variant="destructive">Pending</Badge>
      case "partial":
        return <Badge variant="secondary">Partial</Badge>
      case "paid":
        return (
          <Badge variant="default" className="bg-green-500">
            Paid
          </Badge>
        )
      default:
        return null
    }
  }

  const totalPending = debts.filter((d) => d.status === "pending").reduce((sum, d) => sum + d.remaining_amount, 0)
  const totalPartial = debts.filter((d) => d.status === "partial").reduce((sum, d) => sum + d.remaining_amount, 0)
  const totalPaid = debts.filter((d) => d.status === "paid").reduce((sum, d) => sum + d.amount, 0)

  return (
    <div className="h-screen flex flex-col bg-background">
      {/* Header */}
      <header className="border-b border-border bg-card">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold">Debts Management</h1>
              <p className="text-sm text-muted-foreground">Track and manage customer debts</p>
            </div>
          </div>
        </div>
      </header>

      {/* Stats */}
      <div className="border-b border-border bg-card">
        <div className="container mx-auto px-4 py-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Pending Debts</CardTitle>
                <Clock className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-destructive">${totalPending.toFixed(2)}</div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Partial Payments</CardTitle>
                <DollarSign className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-yellow-500">${totalPartial.toFixed(2)}</div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Paid Debts</CardTitle>
                <CheckCircle2 className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-green-500">${totalPaid.toFixed(2)}</div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>

      {/* Debts List */}
      <div className="flex-1 overflow-y-auto custom-scrollbar">
        <div className="container mx-auto px-4 py-6">
          <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as any)}>
            <TabsList>
              <TabsTrigger value="all">All</TabsTrigger>
              <TabsTrigger value="pending">Pending</TabsTrigger>
              <TabsTrigger value="partial">Partial</TabsTrigger>
              <TabsTrigger value="paid">Paid</TabsTrigger>
            </TabsList>

            <TabsContent value={activeTab} className="mt-6">
              <div className="space-y-4">
                {debts.map((debt) => (
                  <Card key={debt.id}>
                    <CardHeader>
                      <div className="flex items-start justify-between">
                        <div>
                          <CardTitle>{getCustomerName(debt.customer_id)}</CardTitle>
                          <CardDescription>{new Date(debt.created_at).toLocaleDateString()}</CardDescription>
                        </div>
                        {getStatusBadge(debt.status)}
                      </div>
                    </CardHeader>
                    <CardContent>
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                        <div>
                          <p className="text-sm text-muted-foreground">Total Amount</p>
                          <p className="text-lg font-semibold">${debt.amount.toFixed(2)}</p>
                        </div>
                        <div>
                          <p className="text-sm text-muted-foreground">Paid Amount</p>
                          <p className="text-lg font-semibold text-green-500">${debt.paid_amount.toFixed(2)}</p>
                        </div>
                        <div>
                          <p className="text-sm text-muted-foreground">Remaining</p>
                          <p className="text-lg font-semibold text-destructive">${debt.remaining_amount.toFixed(2)}</p>
                        </div>
                        <div>
                          <Button
                            size="sm"
                            disabled={debt.status === "paid"}
                            onClick={() => {
                              setSelectedDebt(debt)
                              setPaymentDialogOpen(true)
                            }}
                          >
                            <Plus className="h-4 w-4 mr-2" />
                            Add Payment
                          </Button>
                        </div>
                      </div>
                      {debt.notes && <p className="mt-4 text-sm text-muted-foreground">{debt.notes}</p>}
                    </CardContent>
                  </Card>
                ))}
              </div>
            </TabsContent>
          </Tabs>
        </div>
      </div>

      {/* Payment Dialog */}
      <Dialog open={paymentDialogOpen} onOpenChange={setPaymentDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Payment</DialogTitle>
            <DialogDescription>
              Add a payment for {selectedDebt && getCustomerName(selectedDebt.customer_id)}
            </DialogDescription>
          </DialogHeader>

          {selectedDebt && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4 p-4 bg-muted rounded-lg">
                <div>
                  <p className="text-sm text-muted-foreground">Total Debt</p>
                  <p className="text-lg font-semibold">${selectedDebt.amount.toFixed(2)}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Remaining</p>
                  <p className="text-lg font-semibold text-destructive">${selectedDebt.remaining_amount.toFixed(2)}</p>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="paymentAmount">Payment Amount</Label>
                <Input
                  id="paymentAmount"
                  type="number"
                  step="0.01"
                  min="0"
                  max={selectedDebt.remaining_amount}
                  value={paymentAmount}
                  onChange={(e) => setPaymentAmount(e.target.value)}
                  placeholder="0.00"
                />
              </div>
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => setPaymentDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleAddPayment}>Add Payment</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
