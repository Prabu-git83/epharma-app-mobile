import { useCallback, useEffect, useMemo, useState } from 'react'
import { View, Text, TextInput, FlatList, ScrollView, TouchableOpacity, ActivityIndicator, RefreshControl } from 'react-native'
import { supabase } from '@/lib/supabase/client'
import { useRegion } from '@/hooks/useRegion'
import { DrugCard, type CatalogDrug } from '@/components/catalog/DrugCard'
import type { Database } from '@/lib/types/database'

type CategoryRow = Pick<Database['public']['Tables']['categories']['Row'], 'id' | 'name' | 'slug'>
type DrugRow = Pick<
  Database['public']['Tables']['drugs']['Row'],
  'id' | 'name' | 'brand' | 'base_price_usd' | 'category_id'
>
type RuleRow = Pick<
  Database['public']['Tables']['drug_region_rules']['Row'],
  'drug_id' | 'requires_prescription' | 'price_local'
>

export default function CatalogScreen() {
  const { region, regionCode, loading: regionLoading } = useRegion()

  const [categories, setCategories] = useState<CategoryRow[]>([])
  const [drugs, setDrugs] = useState<DrugRow[]>([])
  const [rules, setRules] = useState<RuleRow[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [search, setSearch] = useState('')
  const [categoryId, setCategoryId] = useState<string | null>(null)

  const fetchCatalog = useCallback(async () => {
    if (!region) return null
    const [categoriesRes, drugsRes, rulesRes] = await Promise.all([
      supabase.from('categories').select('id, name, slug').order('name'),
      supabase
        .from('drugs')
        .select('id, name, brand, base_price_usd, category_id')
        .eq('is_active', true)
        .order('name'),
      supabase
        .from('drug_region_rules')
        .select('drug_id, requires_prescription, price_local')
        .eq('region_id', region.id)
        .eq('is_available', true),
    ])
    return {
      categories: categoriesRes.data ?? [],
      drugs: drugsRes.data ?? [],
      rules: rulesRes.data ?? [],
    }
  }, [region])

  useEffect(() => {
    if (regionLoading) return
    let cancelled = false

    fetchCatalog().then(result => {
      if (cancelled) return
      if (result) {
        setCategories(result.categories)
        setDrugs(result.drugs)
        setRules(result.rules)
      }
      setLoading(false)
    })

    return () => { cancelled = true }
  }, [regionLoading, fetchCatalog])

  const catalog: CatalogDrug[] = useMemo(() => {
    const ruleByDrug = new Map(rules.map(r => [r.drug_id, r]))
    const q = search.trim().toLowerCase()
    return drugs
      .filter(d => ruleByDrug.has(d.id))
      .filter(d => !categoryId || d.category_id === categoryId)
      .filter(
        d =>
          !q ||
          d.name.toLowerCase().includes(q) ||
          (d.brand ?? '').toLowerCase().includes(q)
      )
      .map(d => {
        const rule = ruleByDrug.get(d.id)!
        return {
          id: d.id,
          name: d.name,
          brand: d.brand,
          base_price_usd: d.base_price_usd,
          requires_prescription: rule.requires_prescription,
          price_local: rule.price_local,
        }
      })
  }, [drugs, rules, search, categoryId])

  if (regionLoading || loading) {
    return (
      <View className="flex-1 items-center justify-center bg-gray-50">
        <ActivityIndicator size="large" color="#2563EB" />
      </View>
    )
  }

  return (
    <View className="flex-1 bg-gray-50">
      <View className="px-4 pt-3">
        <TextInput
          className="h-11 rounded-lg border border-gray-300 bg-white px-4 text-sm text-gray-900"
          placeholder="Search medicines or brands…"
          placeholderTextColor="#9CA3AF"
          value={search}
          onChangeText={setSearch}
          autoCorrect={false}
        />

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          className="mt-3"
          contentContainerStyle={{ gap: 8, paddingBottom: 4 }}
        >
          <CategoryChip
            label="All"
            active={categoryId === null}
            onPress={() => setCategoryId(null)}
          />
          {categories.map(c => (
            <CategoryChip
              key={c.id}
              label={c.name}
              active={categoryId === c.id}
              onPress={() => setCategoryId(categoryId === c.id ? null : c.id)}
            />
          ))}
        </ScrollView>
      </View>

      {region && (
        <Text className="px-4 pb-2 pt-1 text-xs text-gray-400">
          Prices in {region.currency_code} for {region.name}
        </Text>
      )}

      <FlatList
        data={catalog}
        keyExtractor={d => d.id}
        numColumns={2}
        columnWrapperStyle={{ gap: 12 }}
        contentContainerStyle={{ padding: 16, paddingTop: 4, gap: 12 }}
        renderItem={({ item }) => <DrugCard drug={item} regionCode={regionCode} />}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={async () => {
              setRefreshing(true)
              const result = await fetchCatalog()
              if (result) {
                setCategories(result.categories)
                setDrugs(result.drugs)
                setRules(result.rules)
              }
              setRefreshing(false)
            }}
          />
        }
        ListEmptyComponent={
          <View className="items-center py-20">
            <Text className="text-sm text-gray-400">
              {search || categoryId
                ? 'No medicines match your search.'
                : 'No medicines available in your region yet.'}
            </Text>
          </View>
        }
      />
    </View>
  )
}

interface CategoryChipProps {
  label: string
  active: boolean
  onPress: () => void
}

function CategoryChip({ label, active, onPress }: CategoryChipProps) {
  return (
    <TouchableOpacity
      onPress={onPress}
      className={
        active
          ? 'rounded-full bg-blue-600 px-3 py-1.5'
          : 'rounded-full border border-gray-300 bg-white px-3 py-1.5'
      }
    >
      <Text className={active ? 'text-xs font-medium text-white' : 'text-xs font-medium text-gray-600'}>
        {label}
      </Text>
    </TouchableOpacity>
  )
}
