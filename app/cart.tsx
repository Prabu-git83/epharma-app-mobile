import { useCallback, useState } from 'react'
import { View, Text, FlatList, TouchableOpacity, ActivityIndicator, RefreshControl } from 'react-native'
import { useRouter, useFocusEffect, Stack } from 'expo-router'
import { supabase } from '@/lib/supabase/client'
import { useSession } from '@/hooks/useSession'
import { useRegion } from '@/hooks/useRegion'
import { useCart, type CartLine } from '@/hooks/useCart'
import { PrescriptionPicker } from '@/components/cart/PrescriptionPicker'
import { computeCartTotals, lineNeedsPrescription } from '@/lib/utils/cart'
import { displayPrice, formatPrice } from '@/lib/utils/pricing'

export default function CartScreen() {
  const router = useRouter()
  const { session } = useSession()
  const { region, regionCode } = useRegion()
  const { lines, loading, hasUnresolvedRx, refresh, updateQuantity, removeItem, attachPrescription } = useCart()
  const [refreshing, setRefreshing] = useState(false)
  const [verifiedPrescriptions, setVerifiedPrescriptions] = useState<{ id: string; uploaded_at: string }[]>([])

  const loadPrescriptions = useCallback(async () => {
    const userId = session?.user?.id
    if (!userId) return
    const { data } = await supabase
      .from('prescriptions')
      .select('id, uploaded_at')
      .eq('user_id', userId)
      .eq('status', 'verified')
      .order('uploaded_at', { ascending: false })
    setVerifiedPrescriptions(data ?? [])
  }, [session?.user?.id])

  useFocusEffect(
    useCallback(() => {
      refresh()
      loadPrescriptions()
    }, [refresh, loadPrescriptions])
  )

  if (loading) {
    return (
      <View className="flex-1 items-center justify-center bg-gray-50">
        <ActivityIndicator size="large" color="#2563EB" />
      </View>
    )
  }

  const totals = region ? computeCartTotals(lines, regionCode, region.tax_rate) : { subtotal: 0, taxAmount: 0, total: 0 }

  return (
    <View className="flex-1 bg-gray-50">
      <Stack.Screen options={{ title: 'Cart' }} />

      <FlatList
        data={lines}
        keyExtractor={l => l.cartItemId}
        contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: lines.length ? 180 : 16 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={async () => {
              setRefreshing(true)
              await Promise.all([refresh(), loadPrescriptions()])
              setRefreshing(false)
            }}
          />
        }
        renderItem={({ item }) => (
          <CartLineRow
            line={item}
            regionCode={regionCode}
            verifiedPrescriptions={verifiedPrescriptions}
            onUpdateQuantity={updateQuantity}
            onRemove={removeItem}
            onAttachPrescription={attachPrescription}
          />
        )}
        ListEmptyComponent={
          <View className="items-center py-20">
            <Text className="text-4xl">🛒</Text>
            <Text className="mt-3 text-sm text-gray-400">Your cart is empty.</Text>
          </View>
        }
      />

      {lines.length > 0 && region && (
        <View className="absolute bottom-0 left-0 right-0 gap-2 rounded-t-2xl border-t border-gray-200 bg-white p-4">
          <View className="flex-row justify-between">
            <Text className="text-sm text-gray-500">Subtotal</Text>
            <Text className="text-sm text-gray-900">{formatPrice(totals.subtotal, regionCode)}</Text>
          </View>
          <View className="flex-row justify-between">
            <Text className="text-sm text-gray-500">{region.tax_label}</Text>
            <Text className="text-sm text-gray-900">{formatPrice(totals.taxAmount, regionCode)}</Text>
          </View>
          <View className="flex-row justify-between">
            <Text className="text-base font-semibold text-gray-900">Total</Text>
            <Text className="text-base font-semibold text-gray-900">{formatPrice(totals.total, regionCode)}</Text>
          </View>

          <TouchableOpacity
            disabled={hasUnresolvedRx}
            onPress={() => router.push('/checkout')}
            className={`mt-2 h-12 items-center justify-center rounded-lg bg-blue-600 ${hasUnresolvedRx ? 'opacity-50' : ''}`}
          >
            <Text className="text-sm font-semibold text-white">Checkout</Text>
          </TouchableOpacity>
          {hasUnresolvedRx && (
            <Text className="text-xs text-amber-800">
              Attach a verified prescription to every Rx item before checking out.
            </Text>
          )}
        </View>
      )}
    </View>
  )
}

interface CartLineRowProps {
  line: CartLine
  regionCode: ReturnType<typeof useRegion>['regionCode']
  verifiedPrescriptions: { id: string; uploaded_at: string }[]
  onUpdateQuantity: (cartItemId: string, quantity: number) => void
  onRemove: (cartItemId: string) => void
  onAttachPrescription: (cartItemId: string, prescriptionId: string) => void
}

function CartLineRow({ line, regionCode, verifiedPrescriptions, onUpdateQuantity, onRemove, onAttachPrescription }: CartLineRowProps) {
  const needsPrescription = lineNeedsPrescription({
    quantity: line.quantity,
    baseUsd: line.baseUsd,
    priceLocal: line.priceLocal,
    requiresPrescription: line.requiresPrescription,
    prescriptionStatus: line.prescriptionStatus,
  })

  return (
    <View className="rounded-xl border border-gray-200 bg-white p-3">
      <View className="flex-row items-start justify-between gap-3">
        <View className="flex-1">
          <View className="flex-row flex-wrap items-center gap-2">
            <Text className="font-medium text-gray-900">{line.drugName}</Text>
            {line.requiresPrescription && (
              <View className="rounded-full bg-amber-100 px-2 py-0.5">
                <Text className="text-[11px] font-medium text-amber-800">Rx</Text>
              </View>
            )}
          </View>
          {!!line.brand && <Text className="text-xs text-gray-500">by {line.brand}</Text>}
          <Text className="mt-1 text-sm text-gray-700">
            {displayPrice(line.baseUsd, regionCode, line.priceLocal)} each
          </Text>
        </View>

        <View className="items-end gap-2">
          <View className="flex-row items-center rounded-lg border border-gray-300">
            <TouchableOpacity
              disabled={line.quantity <= 1}
              onPress={() => onUpdateQuantity(line.cartItemId, line.quantity - 1)}
              className="h-8 w-8 items-center justify-center"
            >
              <Text className="text-gray-600">−</Text>
            </TouchableOpacity>
            <Text className="w-8 text-center text-sm">{line.quantity}</Text>
            <TouchableOpacity
              onPress={() => onUpdateQuantity(line.cartItemId, line.quantity + 1)}
              className="h-8 w-8 items-center justify-center"
            >
              <Text className="text-gray-600">+</Text>
            </TouchableOpacity>
          </View>
          <TouchableOpacity onPress={() => onRemove(line.cartItemId)}>
            <Text className="text-xs text-gray-400">Remove</Text>
          </TouchableOpacity>
        </View>
      </View>

      {needsPrescription && (
        <PrescriptionPicker
          cartItemId={line.cartItemId}
          currentPrescriptionId={line.prescriptionId}
          verifiedPrescriptions={verifiedPrescriptions}
          onAttach={onAttachPrescription}
        />
      )}
    </View>
  )
}
