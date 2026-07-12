import { useEffect, useState } from 'react'
import { View, Text, ScrollView, ActivityIndicator, TouchableOpacity } from 'react-native'
import { useLocalSearchParams, useRouter, Stack } from 'expo-router'
import { supabase } from '@/lib/supabase/client'
import { useRegion } from '@/hooks/useRegion'
import { useCart } from '@/hooks/useCart'
import { displayPrice } from '@/lib/utils/pricing'
import type { Database } from '@/lib/types/database'

type DrugRow = Database['public']['Tables']['drugs']['Row']
type RuleRow = Database['public']['Tables']['drug_region_rules']['Row']

export default function DrugDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const router = useRouter()
  const { region, regionCode, loading: regionLoading } = useRegion()
  const { addItem } = useCart()

  const [drug, setDrug] = useState<DrugRow | null>(null)
  const [rule, setRule] = useState<RuleRow | null>(null)
  const [categoryName, setCategoryName] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [adding, setAdding] = useState(false)
  const [added, setAdded] = useState(false)

  useEffect(() => {
    if (regionLoading || !region || !id) return
    let cancelled = false

    async function load() {
      const { data: drugRow } = await supabase
        .from('drugs')
        .select('*')
        .eq('id', id!)
        .eq('is_active', true)
        .single()

      let ruleRow: RuleRow | null = null
      let category: string | null = null

      if (drugRow) {
        const [ruleRes, categoryRes] = await Promise.all([
          supabase
            .from('drug_region_rules')
            .select('*')
            .eq('drug_id', drugRow.id)
            .eq('region_id', region!.id)
            .single(),
          drugRow.category_id
            ? supabase.from('categories').select('name').eq('id', drugRow.category_id).single()
            : Promise.resolve({ data: null }),
        ])
        ruleRow = ruleRes.data
        category = categoryRes.data?.name ?? null
      }

      if (!cancelled) {
        setDrug(drugRow)
        setRule(ruleRow)
        setCategoryName(category)
        setLoading(false)
      }
    }

    load()
    return () => { cancelled = true }
  }, [id, regionLoading, region])

  if (loading || regionLoading) {
    return (
      <View className="flex-1 items-center justify-center bg-gray-50">
        <ActivityIndicator size="large" color="#2563EB" />
      </View>
    )
  }

  if (!drug) {
    return (
      <View className="flex-1 items-center justify-center bg-gray-50 px-8">
        <Text className="text-center text-sm text-gray-400">
          This medicine could not be found.
        </Text>
      </View>
    )
  }

  const available = !!rule?.is_available

  async function handleAddToCart() {
    setAdding(true)
    await addItem(drug!.id)
    setAdding(false)
    setAdded(true)
  }

  return (
    <ScrollView className="flex-1 bg-gray-50" contentContainerStyle={{ padding: 16 }}>
      <Stack.Screen options={{ title: drug.name }} />

      <View className="rounded-2xl border border-gray-200 bg-white p-5">
        <View className="mb-4 h-40 items-center justify-center rounded-xl bg-blue-50">
          <Text className="text-6xl">💊</Text>
        </View>

        <View className="flex-row flex-wrap gap-2">
          <Pill
            text={rule?.requires_prescription ? 'Prescription required' : 'Over the counter'}
            tone={rule?.requires_prescription ? 'amber' : 'green'}
          />
          {!!categoryName && <Pill text={categoryName} tone="gray" />}
          {!available && !!region && <Pill text={`Unavailable in ${region.name}`} tone="red" />}
        </View>

        <Text className="mt-3 text-xl font-semibold text-gray-900">{drug.name}</Text>
        {!!drug.brand && <Text className="text-sm text-gray-500">by {drug.brand}</Text>}

        <Text className="mt-4 text-2xl font-semibold text-gray-900">
          {displayPrice(drug.base_price_usd, regionCode, rule?.price_local ?? null)}
        </Text>
        {!!region && (
          <Text className="text-xs text-gray-400">
            {region.tax_label} calculated at checkout
          </Text>
        )}

        {!!drug.description && (
          <Text className="mt-4 text-sm leading-5 text-gray-600">{drug.description}</Text>
        )}

        {!!rule?.regulatory_label && (
          <View className="mt-4 rounded-lg bg-amber-50 px-3 py-2">
            <Text className="text-xs text-amber-800">{rule.regulatory_label}</Text>
          </View>
        )}

        {added ? (
          <View className="mt-6 flex-row items-center gap-3">
            <View className="h-12 flex-1 items-center justify-center rounded-lg bg-gray-100">
              <Text className="text-sm font-semibold text-gray-500">Added to cart</Text>
            </View>
            <TouchableOpacity onPress={() => router.push('/cart')}>
              <Text className="text-sm font-medium text-blue-600">View cart →</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <TouchableOpacity
            disabled={!available || adding}
            onPress={handleAddToCart}
            className={`mt-6 h-12 items-center justify-center rounded-lg bg-blue-600 ${!available || adding ? 'opacity-50' : ''}`}
          >
            <Text className="text-sm font-semibold text-white">
              {adding ? 'Adding…' : available ? 'Add to cart' : 'Not available in your region'}
            </Text>
          </TouchableOpacity>
        )}
      </View>
    </ScrollView>
  )
}

interface PillProps {
  text: string
  tone: 'amber' | 'green' | 'gray' | 'red'
}

function Pill({ text, tone }: PillProps) {
  const bg = {
    amber: 'bg-amber-100',
    green: 'bg-green-100',
    gray: 'bg-gray-100',
    red: 'bg-red-100',
  }[tone]
  const fg = {
    amber: 'text-amber-800',
    green: 'text-green-700',
    gray: 'text-gray-600',
    red: 'text-red-700',
  }[tone]

  return (
    <View className={`rounded-full px-2 py-0.5 ${bg}`}>
      <Text className={`text-[11px] font-medium ${fg}`}>{text}</Text>
    </View>
  )
}
