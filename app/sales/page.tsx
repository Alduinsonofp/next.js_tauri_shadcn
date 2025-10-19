"use client"

import { useState, useEffect } from "react"
import type { Sale } from "@/lib/types"
import { getSales } from "@/lib/db"
import { SaleDetailsDialog } from "@/components/sale-details-dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Search, Eye, TrendingUp, DollarSign, ShoppingBag, Calendar, ArrowLeft } from "lucide-react"
import Link from "next/link"

export default function SalesPage() {
  const [sales, setSales] = useState<Sale[]>([])
  const [filteredSales, setFilteredSales] = useState<Sale[]>([])
  const [searchQuery, setSearchQuery] = useState("")
  const [selectedSale, setSelectedSale] = useState<Sale | null>(null)
  const [showDetails, setShowDetails] = useState(false)

  useEffect(() => {
    loadSales()
  }, [])

  useEffect(() => {
    filterSales()
  }, [sales, searchQuery])

  const loadSales = async () => {
    const salesData = await getSales(100)
    setSales(salesData)
  }

  const filterSales = () => {
    let filtered = sales

    if (searchQuery) {
      filtered = filtered.filter(
        (s) =>
          s.sale_number.toLowerCase().includes(searchQuery.toLowerCase()) ||
          s.customer_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
          s.customer_email?.toLowerCase().includes(searchQuery.toLowerCase()),
      )
    }

    setFilteredSales(filtered)
  }

  const handleViewDetails = (sale: Sale) => {
    setSelectedSale(sale)
    setShowDetails(true)
  }

  // Calculate statistics
  const totalRevenue = sales.reduce((sum, sale) => sum + sale.total, 0)
  const totalSales = sales.length
  const averageSale = totalSales > 0 ? totalRevenue / totalSales : 0

  // Get today's sales
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const todaySales = sales.filter((sale) => new Date(sale.created_at) >= today)
  const todayRevenue = todaySales.reduce((sum, sale) => sum + sale.total, 0)

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <div className="border-b border-border bg-card">
        <div className="container mx-auto px-4 py-6">
          <div className="flex items-center gap-4 mb-6">
            <Link href="/">
              <Button variant="ghost" size="icon">
                <ArrowLeft className="h-5 w-5" />
              </Button>
            </Link>
            <div>
              <h1 className="text-3xl font-bold text-foreground">Sales History</h1>
              <p className="text-muted-foreground mt-1">View and analyze your sales transactions</p>
            </div>
          </div>

          {/* Stats Cards */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Total Revenue</CardTitle>
                <DollarSign className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">${totalRevenue.toFixed(2)}</div>
                <p className="text-xs text-muted-foreground">All time</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Total Sales</CardTitle>
                <ShoppingBag className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{totalSales}</div>
                <p className="text-xs text-muted-foreground">Transactions</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Average Sale</CardTitle>
                <TrendingUp className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">${averageSale.toFixed(2)}</div>
                <p className="text-xs text-muted-foreground">Per transaction</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Today's Revenue</CardTitle>
                <Calendar className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">${todayRevenue.toFixed(2)}</div>
                <p className="text-xs text-muted-foreground">{todaySales.length} sales</p>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>

      {/* Sales List */}
      <div className="container mx-auto px-4 py-6">
        {/* Search */}
        <div className="mb-6">
          <div className="relative max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search by sale number, customer name, or email..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10"
            />
          </div>
        </div>

        {/* Sales Table */}
        {filteredSales.length === 0 ? (
          <Card>
            <CardContent className="text-center py-12">
              <ShoppingBag className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <h3 className="text-lg font-semibold mb-2">No sales found</h3>
              <p className="text-muted-foreground">
                {searchQuery ? "Try adjusting your search" : "Sales will appear here once you complete transactions"}
              </p>
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardHeader>
              <CardTitle>Recent Transactions</CardTitle>
              <CardDescription>A list of all sales transactions</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Sale Number</TableHead>
                      <TableHead>Date</TableHead>
                      <TableHead>Customer</TableHead>
                      <TableHead>Payment</TableHead>
                      <TableHead className="text-right">Total</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredSales.map((sale) => (
                      <TableRow key={sale.id}>
                        <TableCell className="font-mono text-sm">{sale.sale_number}</TableCell>
                        <TableCell className="text-sm">
                          {new Date(sale.created_at).toLocaleDateString()}
                          <br />
                          <span className="text-xs text-muted-foreground">
                            {new Date(sale.created_at).toLocaleTimeString()}
                          </span>
                        </TableCell>
                        <TableCell>
                          {sale.customer_name ? (
                            <div>
                              <p className="text-sm font-medium">{sale.customer_name}</p>
                              {sale.customer_email && (
                                <p className="text-xs text-muted-foreground">{sale.customer_email}</p>
                              )}
                            </div>
                          ) : (
                            <span className="text-sm text-muted-foreground">Walk-in</span>
                          )}
                        </TableCell>
                        <TableCell>
                          <span className="text-sm capitalize">{sale.payment_method}</span>
                        </TableCell>
                        <TableCell className="text-right font-semibold">${sale.total.toFixed(2)}</TableCell>
                        <TableCell>
                          <Badge variant={sale.payment_status === "completed" ? "default" : "secondary"}>
                            {sale.payment_status}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <Button variant="ghost" size="sm" onClick={() => handleViewDetails(sale)}>
                            <Eye className="h-4 w-4 mr-1" />
                            View
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Sale Details Dialog */}
      <SaleDetailsDialog sale={selectedSale} open={showDetails} onOpenChange={setShowDetails} />
    </div>
  )
}
