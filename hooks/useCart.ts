import { useCallback, useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase/client'
import { useSession } from '@/hooks/useSession'
import { useRegion } from '@/hooks/useRegion'
import { cartHasUnresolvedRx, type PrescriptionStatus } from '@/lib/utils/cart'

export interface CartLine {
  cartItemId: string
  drugId: string
  drugName: string
  brand: string | null
  quantity: number
  baseUsd: number
  priceLocal: number | null
  requiresPrescription: boolean
  isAvailable: boolean
  prescriptionId: string | null
  prescriptionStatus: PrescriptionStatus | null
}

interface UseCartResult {
  lines: CartLine[]
  loading: boolean
  hasUnresolvedRx: boolean
  refresh: () => Promise<void>
  addItem: (drugId: string) => Promise<void>
  updateQuantity: (cartItemId: string, quantity: number) => Promise<void>
  removeItem: (cartItemId: string) => Promise<void>
  attachPrescription: (cartItemId: string, prescriptionId: string) => Promise<void>
}

async function getOrCreateCartId(userId: string): Promise<string> {
  const { data: existing } = await supabase.from('carts').select('id').eq('user_id', userId).maybeSingle()
  if (existing) return existing.id

  const { data: created } = await supabase
    .from('carts')
    .insert({ user_id: userId })
    .select('id')
    .single()
  return created!.id
}

async function fetchCartLines(cartId: string, regionId: string): Promise<CartLine[]> {
  const { data: items } = await supabase
    .from('cart_items')
    .select('id, drug_id, quantity, prescription_id')
    .eq('cart_id', cartId)
  if (!items || items.length === 0) return []

  const drugIds = [...new Set(items.map(i => i.drug_id))]
  const prescriptionIds = [...new Set(items.map(i => i.prescription_id).filter((id): id is string => !!id))]

  const [{ data: drugs }, { data: rules }, { data: prescriptions }] = await Promise.all([
    supabase.from('drugs').select('id, name, brand, base_price_usd').in('id', drugIds),
    supabase
      .from('drug_region_rules')
      .select('drug_id, requires_prescription, is_available, price_local')
      .eq('region_id', regionId)
      .in('drug_id', drugIds),
    prescriptionIds.length
      ? supabase.from('prescriptions').select('id, status').in('id', prescriptionIds)
      : Promise.resolve({ data: [] as { id: string; status: PrescriptionStatus }[] }),
  ])

  const drugById = new Map((drugs ?? []).map(d => [d.id, d]))
  const ruleByDrugId = new Map((rules ?? []).map(r => [r.drug_id, r]))
  const prescriptionById = new Map((prescriptions ?? []).map(p => [p.id, p]))

  return items.flatMap((item): CartLine[] => {
    const drug = drugById.get(item.drug_id)
    if (!drug) return []
    const rule = ruleByDrugId.get(item.drug_id)
    const prescription = item.prescription_id ? prescriptionById.get(item.prescription_id) : null
    return [{
      cartItemId: item.id,
      drugId: drug.id,
      drugName: drug.name,
      brand: drug.brand,
      quantity: item.quantity,
      baseUsd: drug.base_price_usd,
      priceLocal: rule?.price_local ?? null,
      requiresPrescription: rule?.requires_prescription ?? false,
      isAvailable: rule?.is_available ?? false,
      prescriptionId: item.prescription_id,
      prescriptionStatus: prescription?.status ?? null,
    }]
  })
}

/** Cart state + mutations for the signed-in user, scoped to their current region. */
export function useCart(): UseCartResult {
  const { session } = useSession()
  const { region, loading: regionLoading } = useRegion()
  const [lines, setLines] = useState<CartLine[]>([])
  const [loading, setLoading] = useState(true)

  const userId = session?.user?.id
  const regionId = region?.id

  const refresh = useCallback(async () => {
    if (!userId || !regionId) return
    const cartId = await getOrCreateCartId(userId)
    const cartLines = await fetchCartLines(cartId, regionId)
    setLines(cartLines)
    setLoading(false)
  }, [userId, regionId])

  useEffect(() => {
    if (regionLoading || !userId || !regionId) return
    let cancelled = false

    async function load() {
      const cartId = await getOrCreateCartId(userId!)
      const cartLines = await fetchCartLines(cartId, regionId!)
      if (!cancelled) {
        setLines(cartLines)
        setLoading(false)
      }
    }

    load()
    return () => { cancelled = true }
  }, [regionLoading, userId, regionId])

  async function addItem(drugId: string) {
    if (!userId) return
    const cartId = await getOrCreateCartId(userId)
    const { data: existingItem } = await supabase
      .from('cart_items')
      .select('id, quantity')
      .eq('cart_id', cartId)
      .eq('drug_id', drugId)
      .maybeSingle()

    if (existingItem) {
      await supabase.from('cart_items').update({ quantity: existingItem.quantity + 1 }).eq('id', existingItem.id)
    } else {
      await supabase.from('cart_items').insert({ cart_id: cartId, drug_id: drugId, quantity: 1, prescription_id: null })
    }
    await refresh()
  }

  async function updateQuantity(cartItemId: string, quantity: number) {
    if (quantity < 1) return
    await supabase.from('cart_items').update({ quantity }).eq('id', cartItemId)
    await refresh()
  }

  async function removeItem(cartItemId: string) {
    await supabase.from('cart_items').delete().eq('id', cartItemId)
    await refresh()
  }

  async function attachPrescription(cartItemId: string, prescriptionId: string) {
    await supabase.from('cart_items').update({ prescription_id: prescriptionId }).eq('id', cartItemId)
    await refresh()
  }

  const hasUnresolvedRx = cartHasUnresolvedRx(lines)

  return { lines, loading: loading || regionLoading, hasUnresolvedRx, refresh, addItem, updateQuantity, removeItem, attachPrescription }
}
