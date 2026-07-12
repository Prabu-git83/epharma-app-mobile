import { supabase } from '@/lib/supabase/client'

export interface CreateOrderInput {
  addressId: string
  notes?: string | null
}

export interface CreateOrderResult {
  orderId: string
}

/** Places a COD order for the signed-in user's current cart via the shared Next.js API route. */
export async function createOrder(input: CreateOrderInput): Promise<CreateOrderResult> {
  const { data: { session } } = await supabase.auth.getSession()
  if (!session) throw new Error('Not signed in')

  const res = await fetch(`${process.env.EXPO_PUBLIC_API_URL}/api/orders`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${session.access_token}`,
    },
    body: JSON.stringify({ addressId: input.addressId, notes: input.notes ?? null }),
  })

  const body = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw new Error(body.error ?? 'Could not place order')
  }
  return body.data as CreateOrderResult
}
