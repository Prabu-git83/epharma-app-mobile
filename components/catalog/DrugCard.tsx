import { View, Text, TouchableOpacity } from 'react-native'
import { useRouter } from 'expo-router'
import { displayPrice } from '@/lib/utils/pricing'
import type { RegionCode } from '@/lib/constants/regions'

export interface CatalogDrug {
  id: string
  name: string
  brand: string | null
  base_price_usd: number
  requires_prescription: boolean
  price_local: number | null
}

interface DrugCardProps {
  drug: CatalogDrug
  regionCode: RegionCode
}

export function DrugCard({ drug, regionCode }: DrugCardProps) {
  const router = useRouter()

  return (
    <TouchableOpacity
      className="flex-1 rounded-xl border border-gray-200 bg-white p-3"
      activeOpacity={0.7}
      onPress={() => router.push(`/drug/${drug.id}`)}
    >
      <View className="mb-2 h-20 items-center justify-center rounded-lg bg-blue-50">
        <Text className="text-3xl">💊</Text>
      </View>

      <View className="flex-row items-start justify-between gap-1">
        <View className="flex-1">
          <Text className="text-sm font-semibold text-gray-900" numberOfLines={2}>
            {drug.name}
          </Text>
          {!!drug.brand && (
            <Text className="text-xs text-gray-500" numberOfLines={1}>
              {drug.brand}
            </Text>
          )}
        </View>
        <View
          className={
            drug.requires_prescription
              ? 'rounded-full bg-amber-100 px-2 py-0.5'
              : 'rounded-full bg-green-100 px-2 py-0.5'
          }
        >
          <Text
            className={
              drug.requires_prescription
                ? 'text-[10px] font-medium text-amber-800'
                : 'text-[10px] font-medium text-green-700'
            }
          >
            {drug.requires_prescription ? 'Rx' : 'OTC'}
          </Text>
        </View>
      </View>

      <Text className="mt-2 text-base font-semibold text-gray-900">
        {displayPrice(drug.base_price_usd, regionCode, drug.price_local)}
      </Text>
    </TouchableOpacity>
  )
}
