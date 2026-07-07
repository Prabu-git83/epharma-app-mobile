import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase/client'
import { useSession } from '@/hooks/useSession'
import { isValidRegionCode } from '@/lib/utils/validation'
import type { RegionCode } from '@/lib/constants/regions'
import type { Database } from '@/lib/types/database'

type RegionRow = Database['public']['Tables']['regions']['Row']

interface RegionState {
  region: RegionRow | null
  regionCode: RegionCode
  loading: boolean
}

/** Resolves the signed-in user's region row; falls back to US. */
export function useRegion(): RegionState {
  const { session } = useSession()
  const [state, setState] = useState<RegionState>({
    region: null,
    regionCode: 'US',
    loading: true,
  })

  const userId = session?.user?.id

  useEffect(() => {
    let cancelled = false

    async function load() {
      let region: RegionRow | null = null

      if (userId) {
        const { data: profile } = await supabase
          .from('profiles')
          .select('region_id')
          .eq('id', userId)
          .single()

        if (profile?.region_id) {
          const { data } = await supabase
            .from('regions')
            .select('*')
            .eq('id', profile.region_id)
            .single()
          region = data
        }
      }

      if (!region) {
        const { data } = await supabase.from('regions').select('*').eq('code', 'US').single()
        region = data
      }

      if (!cancelled) {
        setState({
          region,
          regionCode: region && isValidRegionCode(region.code) ? region.code : 'US',
          loading: false,
        })
      }
    }

    load()
    return () => { cancelled = true }
  }, [userId])

  return state
}
