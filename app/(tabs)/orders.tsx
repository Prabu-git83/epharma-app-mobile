import { useCallback, useState } from 'react'
import { View, Text, FlatList, TouchableOpacity, ActivityIndicator, RefreshControl } from 'react-native'
import { useRouter, useFocusEffect } from 'expo-router'
import { supabase } from '@/lib/supabase/client'
import { useSession } from '@/hooks/useSession'
import { useRegion } from '@/hooks/useRegion'
import { formatPrice } from '@/lib/utils/pricing'
import { isValidRegionCode } from '@/lib/utils/validation'
import type { Database } from '@/lib/types/database'
import type { RegionCode } from '@/lib/constants/regions'

type OrderStatus = Database['public']['Tables']['orders']['Row']['status']

interface OrderItem {
  id: string
  status: OrderStatus
  total: number
  regionCode: RegionCode
  placedAt: string
  itemCount: number
}

const STATUS_LABEL: Record<OrderStatus, string> = {
  placed: 'Placed',
  confirmed: 'Confirmed',
  dispensed: 'Dispensed',
  shipped: 'Shipped',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
}
const TONE_BG: Record<OrderStatus, string> = {
  placed: 'bg-blue-100',
  confirmed: 'bg-blue-100',
  dispensed: 'bg-amber-100',
  shipped: 'bg-amber-100',
  delivered: 'bg-green-100',
  cancelled: 'bg-red-100',
}
const TONE_FG: Record<OrderStatus, string> = {
  placed: 'text-blue-700',
  confirmed: 'text-blue-700',
  dispensed: 'text-amber-800',
  shipped: 'text-amber-800',
  delivered: 'text-green-700',
  cancelled: 'text-red-700',
}

export default function OrdersScreen() {
  const router = useRouter()
  const { session } = useSession()
  const { regionCode: fallbackRegionCode } = useRegion()
  const userId = session?.user?.id

  const [items, setItems] = useState<OrderItem[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)

  const load = useCallback(async () => {
    if (!userId) return
    const { data: orders } = await supabase
      .from('orders')
      .select('id, status, total, region_id, placed_at')
      .eq('user_id', userId)
      .order('placed_at', { ascending: false })

    if (!orders || orders.length === 0) {
      setItems([])
      setLoading(false)
      return
    }

    const regionIds = [...new Set(orders.map(o => o.region_id).filter((id): id is string => !!id))]
    const orderIds = orders.map(o => o.id)

    const [{ data: regions }, { data: orderItems }] = await Promise.all([
      regionIds.length
        ? supabase.from('regions').select('id, code').in('id', regionIds)
        : Promise.resolve({ data: [] as { id: string; code: string }[] }),
      supabase.from('order_items').select('order_id').in('order_id', orderIds),
    ])

    const codeByRegionId = new Map((regions ?? []).map(r => [r.id, r.code]))
    const countByOrderId = new Map<string, number>()
    for (const item of orderItems ?? []) {
      countByOrderId.set(item.order_id, (countByOrderId.get(item.order_id) ?? 0) + 1)
    }

    setItems(
      orders.map(order => {
        const code = order.region_id ? codeByRegionId.get(order.region_id) : null
        return {
          id: order.id,
          status: order.status,
          total: order.total,
          regionCode: code && isValidRegionCode(code) ? code : fallbackRegionCode,
          placedAt: order.placed_at,
          itemCount: countByOrderId.get(order.id) ?? 0,
        }
      })
    )
    setLoading(false)
  }, [userId, fallbackRegionCode])

  useFocusEffect(
    useCallback(() => {
      load()
    }, [load])
  )

  if (loading) {
    return (
      <View className="flex-1 items-center justify-center bg-gray-50">
        <ActivityIndicator size="large" color="#2563EB" />
      </View>
    )
  }

  return (
    <View className="flex-1 bg-gray-50">
      <FlatList
        data={items}
        keyExtractor={o => o.id}
        contentContainerStyle={{ padding: 16, gap: 12 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={async () => {
              setRefreshing(true)
              await load()
              setRefreshing(false)
            }}
          />
        }
        renderItem={({ item }) => (
          <TouchableOpacity
            onPress={() => router.push(`/orders/${item.id}`)}
            className="flex-row items-center justify-between rounded-xl border border-gray-200 bg-white p-4"
          >
            <View>
              <View className={`self-start rounded-full px-2 py-0.5 ${TONE_BG[item.status]}`}>
                <Text className={`text-[11px] font-medium ${TONE_FG[item.status]}`}>
                  {STATUS_LABEL[item.status]}
                </Text>
              </View>
              <Text className="mt-1 text-xs text-gray-500">
                {item.itemCount} item{item.itemCount === 1 ? '' : 's'} · {new Date(item.placedAt).toLocaleDateString()}
              </Text>
            </View>
            <Text className="font-semibold text-gray-900">{formatPrice(item.total, item.regionCode)}</Text>
          </TouchableOpacity>
        )}
        ListEmptyComponent={
          <View className="items-center py-20">
            <Text className="text-4xl">📦</Text>
            <Text className="mt-3 text-sm text-gray-400">No orders yet.</Text>
          </View>
        }
      />
    </View>
  )
}
