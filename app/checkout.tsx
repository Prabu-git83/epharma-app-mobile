import { useCallback, useRef, useState } from 'react'
import { View, Text, TextInput, TouchableOpacity, ActivityIndicator, ScrollView } from 'react-native'
import { useRouter, useFocusEffect, Stack } from 'expo-router'
import { supabase } from '@/lib/supabase/client'
import { useSession } from '@/hooks/useSession'
import { useRegion } from '@/hooks/useRegion'
import { useCart } from '@/hooks/useCart'
import { AddressPicker } from '@/components/cart/AddressPicker'
import { createOrder } from '@/lib/api/orders'
import { computeCartTotals } from '@/lib/utils/cart'
import { formatPrice } from '@/lib/utils/pricing'
import type { Database } from '@/lib/types/database'

type AddressRow = Database['public']['Tables']['addresses']['Row']

export default function CheckoutScreen() {
  const router = useRouter()
  const { session } = useSession()
  const { region, regionCode } = useRegion()
  const { lines, hasUnresolvedRx } = useCart()

  const [addresses, setAddresses] = useState<AddressRow[]>([])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [addressesLoading, setAddressesLoading] = useState(true)
  const [notes, setNotes] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const submittingRef = useRef(false)

  const loadAddresses = useCallback(async () => {
    const userId = session?.user?.id
    if (!userId) return
    const { data } = await supabase
      .from('addresses')
      .select('*')
      .eq('user_id', userId)
      .order('is_default', { ascending: false })
      .order('created_at', { ascending: false })
    setAddresses(data ?? [])
    setSelectedId(prev => prev ?? data?.[0]?.id ?? null)
    setAddressesLoading(false)
  }, [session?.user?.id])

  useFocusEffect(
    useCallback(() => {
      loadAddresses()
    }, [loadAddresses])
  )

  function handleAddressCreated(address: AddressRow) {
    setAddresses(prev => [address, ...prev])
    setSelectedId(address.id)
  }

  async function placeOrder() {
    if (hasUnresolvedRx || !selectedId || submittingRef.current) return
    submittingRef.current = true
    setBusy(true)
    setError('')
    try {
      const { orderId } = await createOrder({ addressId: selectedId, notes: notes.trim() || null })
      router.replace(`/orders/${orderId}`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not place order')
      submittingRef.current = false
    } finally {
      setBusy(false)
    }
  }

  if (addressesLoading || !region) {
    return (
      <View className="flex-1 items-center justify-center bg-gray-50">
        <ActivityIndicator size="large" color="#2563EB" />
      </View>
    )
  }

  const totals = computeCartTotals(lines, regionCode, region.tax_rate)

  return (
    <ScrollView className="flex-1 bg-gray-50" contentContainerStyle={{ padding: 16, gap: 16 }}>
      <Stack.Screen options={{ title: 'Checkout' }} />

      {hasUnresolvedRx && (
        <Text className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">
          Attach a verified prescription to every Rx item in your cart before checking out.
        </Text>
      )}

      <View>
        <Text className="mb-3 text-sm font-semibold text-gray-900">Delivery address</Text>
        <AddressPicker
          addresses={addresses}
          selectedId={selectedId}
          onSelect={setSelectedId}
          onAddressCreated={handleAddressCreated}
        />
      </View>

      <View>
        <Text className="mb-2 text-sm font-semibold text-gray-900">Order notes (optional)</Text>
        <TextInput
          value={notes}
          onChangeText={setNotes}
          multiline
          numberOfLines={2}
          placeholder="Delivery instructions, allergies, etc."
          placeholderTextColor="#9CA3AF"
          className="rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900"
        />
      </View>

      <View className="gap-2 rounded-xl border border-gray-200 bg-white p-4">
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
      </View>

      {!!error && <Text className="text-sm text-red-600">{error}</Text>}

      <TouchableOpacity
        disabled={hasUnresolvedRx || !selectedId || busy}
        onPress={placeOrder}
        className={`h-12 items-center justify-center rounded-lg bg-blue-600 ${
          hasUnresolvedRx || !selectedId || busy ? 'opacity-50' : ''
        }`}
      >
        {busy ? <ActivityIndicator color="#fff" /> : (
          <Text className="text-sm font-semibold text-white">Place order (Cash on Delivery)</Text>
        )}
      </TouchableOpacity>
    </ScrollView>
  )
}
