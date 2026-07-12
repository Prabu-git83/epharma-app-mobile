import type { Database } from '@/lib/types/database'

export type OrderStatus = Database['public']['Tables']['orders']['Row']['status']

export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  placed: 'Placed',
  confirmed: 'Confirmed',
  dispensed: 'Dispensed',
  shipped: 'Shipped',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
}

export const ORDER_STATUS_TONE_BG: Record<OrderStatus, string> = {
  placed: 'bg-blue-100',
  confirmed: 'bg-blue-100',
  dispensed: 'bg-amber-100',
  shipped: 'bg-amber-100',
  delivered: 'bg-green-100',
  cancelled: 'bg-red-100',
}

export const ORDER_STATUS_TONE_FG: Record<OrderStatus, string> = {
  placed: 'text-blue-700',
  confirmed: 'text-blue-700',
  dispensed: 'text-amber-800',
  shipped: 'text-amber-800',
  delivered: 'text-green-700',
  cancelled: 'text-red-700',
}
