import { View, Text } from 'react-native'
import { ORDER_STATUS_LABEL, ORDER_STATUS_TONE_BG, ORDER_STATUS_TONE_FG, type OrderStatus } from '@/lib/constants/orderStatus'

export interface OrderEvent {
  id: string
  status: OrderStatus
  note: string | null
  createdAt: string
}

interface OrderTimelineProps {
  events: OrderEvent[]
  placedAt: string
}

export function OrderTimeline({ events, placedAt }: OrderTimelineProps) {
  const rows: OrderEvent[] =
    events.length > 0 ? events : [{ id: 'placed-fallback', status: 'placed', note: null, createdAt: placedAt }]

  return (
    <View className="gap-3">
      {rows.map(row => (
        <View key={row.id} className="flex-row items-start justify-between gap-3">
          <View>
            <View className={`self-start rounded-full px-2 py-0.5 ${ORDER_STATUS_TONE_BG[row.status]}`}>
              <Text className={`text-[11px] font-medium ${ORDER_STATUS_TONE_FG[row.status]}`}>
                {ORDER_STATUS_LABEL[row.status]}
              </Text>
            </View>
            {!!row.note && <Text className="mt-1 text-xs text-gray-600">{row.note}</Text>}
          </View>
          <Text className="text-xs text-gray-500">{new Date(row.createdAt).toLocaleString()}</Text>
        </View>
      ))}
    </View>
  )
}
