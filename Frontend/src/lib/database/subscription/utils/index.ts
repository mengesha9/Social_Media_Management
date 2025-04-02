import { Invoice } from "../types"

export const calculateTotalCost = (invoice: Invoice): string => {
  const total = invoice.items.reduce((acc, item) => acc + (item.price * item.quantity), 0)
  return total
    .toLocaleString("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })
    .toString()
}

export const calculateTotalAgents = (invoice: Invoice): number => {
  return invoice.items.reduce((acc, item) => acc + item.quantity, 0)
}

export const calculateWeeklyUsageHours = (invoice: Invoice): number => {
  return invoice.items.reduce((acc, item) => acc + item.quantity, 0)
}

export const formatDate = (date: string): string => {
  return new Date(date).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  })
}

export const formatCurrency = (amount: number): string => {
  return amount.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
  })
}
