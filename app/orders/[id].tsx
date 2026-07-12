import { useEffect, useState } from 'react'
import { View, Text, ScrollView, ActivityIndicator } from 'react-native'
import { useLocalSearchParams, Stack } from 'expo-router'
import { supabase } from '@/lib/supabase/client'
import { useRegion } from '@/hooks/useRegion'
import { formatPrice } from '@/lib/utils/pricing'
import { isValidRegionCode } from '@/lib/utils/validation'
import { ORDER_STATUS_LABEL, ORDER_STATUS_TONE_BG, ORDER_STATUS_TONE_FG } from '@/lib/constants/orderStatus'
import { OrderTimeline, type OrderEvent } from '@/components/orders/OrderTimeline'
import type { Database } from '@/lib/types/database'
import type { RegionCode } from '@/lib/constants/regions'

type OrderRow = Database['public']['Tables']['orders']['Row']
type AddressRow = Database['public']['Tables']['addresses']['Row']

interface OrderDetailItem {
  drugId: string
  drugName: string
  brand: string | null
  quantity: number
  unitPriceLocal: number
}

export default function OrderDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const { regionCode: fallbackRegionCode } = useRegion()

  const [order, setOrder] = useState<OrderRow | null>(null)
  const [address, setAddress] = useState<AddressRow | null>(null)
  const [items, setItems] = useState<OrderDetailItem[]>([])
  const [events, setEvents] = useState<OrderEvent[]>([])
  const [regionCode, setRegionCode] = useState<RegionCode>('US')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!id) return
    let cancelled = false

    async function load() {
      const { data: orderRow } = await supabase.from('orders').select('*').eq('id', id!).single()
      if (!orderRow) {
        if (!cancelled) setLoading(false)
        return
      }

      const [{ data: orderItems }, { data: addressRow }, { data: regionRow }, { data: eventRows }] = await Promise.all([
        supabase.from('order_items').select('drug_id, quantity, unit_price_local').eq('order_id', orderRow.id),
        orderRow.address_id
          ? supabase.from('addresses').select('*').eq('id', orderRow.address_id).single()
          : Promise.resolve({ data: null as AddressRow | null }),
        orderRow.region_id
          ? supabase.from('regions').select('code').eq('id', orderRow.region_id).single()
          : Promise.resolve({ data: null as { code: string } | null }),
        supabase
          .from('order_events')
          .select('id, status, note, created_at')
          .eq('order_id', orderRow.id)
          .order('created_at', { ascending: true }),
      ])

      const drugIds = [...new Set((orderItems ?? []).map(i => i.drug_id))]
      const { data: drugs } = drugIds.length
        ? await supabase.from('drugs').select('id, name, brand').in('id', drugIds)
        : { data: [] as { id: string; name: string; brand: string | null }[] }
      const drugById = new Map((drugs ?? []).map(d => [d.id, d]))

      const detailItems: OrderDetailItem[] = (orderItems ?? []).flatMap((item): OrderDetailItem[] => {
        const drug = drugById.get(item.drug_id)
        if (!drug) return []
        return [{
          drugId: item.drug_id,
          drugName: drug.name,
          brand: drug.brand,
          quantity: item.quantity,
          unitPriceLocal: item.unit_price_local,
        }]
      })

      if (!cancelled) {
        setOrder(orderRow)
        setAddress(addressRow ?? null)
        setItems(detailItems)
        setEvents(
          (eventRows ?? []).map(e => ({
            id: e.id,
            status: e.status as OrderRow['status'],
            note: e.note,
            createdAt: e.created_at,
          }))
        )
        setRegionCode(
          regionRow?.code && isValidRegionCode(regionRow.code) ? regionRow.code : fallbackRegionCode
        )
        setLoading(false)
      }
    }

    load()
    return () => { cancelled = true }
  }, [id, fallbackRegionCode])

  if (loading) {
    return (
      <View className="flex-1 items-center justify-center bg-gray-50">
        <ActivityIndicator size="large" color="#2563EB" />
      </View>
    )
  }

  if (!order) {
    return (
      <View className="flex-1 items-center justify-center bg-gray-50 px-8">
        <Text className="text-center text-sm text-gray-400">This order could not be found.</Text>
      </View>
    )
  }

  return (
    <ScrollView className="flex-1 bg-gray-50" contentContainerStyle={{ padding: 16 }}>
      <Stack.Screen options={{ title: 'Order details' }} />

      <View className="rounded-2xl border border-gray-200 bg-white p-5">
        <View className="flex-row items-center justify-between">
          <View>
            <Text className="text-lg font-semibold text-gray-900">Order #{order.id.slice(0, 8)}</Text>
            <Text className="text-xs text-gray-500">Placed {new Date(order.placed_at).toLocaleString()}</Text>
          </View>
          <View className={`rounded-full px-2 py-0.5 ${ORDER_STATUS_TONE_BG[order.status]}`}>
            <Text className={`text-[11px] font-medium ${ORDER_STATUS_TONE_FG[order.status]}`}>
              {ORDER_STATUS_LABEL[order.status]}
            </Text>
          </View>
        </View>

        <View className="mt-4 border-t border-gray-100 pt-4">
          <Text className="text-sm font-semibold text-gray-900">Order status</Text>
          <View className="mt-3">
            <OrderTimeline events={events} placedAt={order.placed_at} />
          </View>
        </View>

        <View className="mt-4 gap-2 border-t border-gray-100 pt-4">
          {items.map(item => (
            <View key={item.drugId} className="flex-row items-center justify-between rounded-lg border border-gray-100 p-3">
              <View>
                <Text className="font-medium text-gray-900">{item.drugName}</Text>
                {!!item.brand && <Text className="text-xs text-gray-500">by {item.brand}</Text>}
                <Text className="text-xs text-gray-500">Qty {item.quantity}</Text>
              </View>
              <Text className="text-gray-900">
                {formatPrice(item.unitPriceLocal * item.quantity, regionCode)}
              </Text>
            </View>
          ))}
        </View>

        <View className="mt-4 gap-2 border-t border-gray-100 pt-4">
          <View className="flex-row justify-between">
            <Text className="text-sm text-gray-500">Subtotal</Text>
            <Text className="text-sm text-gray-900">{formatPrice(order.subtotal, regionCode)}</Text>
          </View>
          <View className="flex-row justify-between">
            <Text className="text-sm text-gray-500">Tax</Text>
            <Text className="text-sm text-gray-900">{formatPrice(order.tax_amount, regionCode)}</Text>
          </View>
          <View className="flex-row justify-between">
            <Text className="text-base font-semibold text-gray-900">Total</Text>
            <Text className="text-base font-semibold text-gray-900">{formatPrice(order.total, regionCode)}</Text>
          </View>
        </View>

        <View className="mt-4 border-t border-gray-100 pt-4">
          <Text className="text-sm font-semibold text-gray-900">Delivery address</Text>
          {address ? (
            <Text className="mt-1 text-sm text-gray-600">
              {[address.line1, address.line2, address.city, address.state, address.zip, address.country_code]
                .filter(Boolean)
                .join(', ')}
            </Text>
          ) : (
            <Text className="mt-1 text-sm text-gray-400">No address on file</Text>
          )}
        </View>

        <View className="mt-4 border-t border-gray-100 pt-4">
          <Text className="text-sm font-semibold text-gray-900">Payment</Text>
          <Text className="mt-1 text-sm text-gray-600">Cash on Delivery</Text>
        </View>

        {!!order.notes && (
          <View className="mt-4 border-t border-gray-100 pt-4">
            <Text className="text-sm font-semibold text-gray-900">Notes</Text>
            <Text className="mt-1 text-sm text-gray-600">{order.notes}</Text>
          </View>
        )}
      </View>
    </ScrollView>
  )
}
