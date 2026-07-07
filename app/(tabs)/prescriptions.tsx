import { useCallback, useState } from 'react'
import { View, Text, FlatList, TouchableOpacity, Image, ActivityIndicator, RefreshControl } from 'react-native'
import { useRouter, useFocusEffect } from 'expo-router'
import { supabase } from '@/lib/supabase/client'
import { useSession } from '@/hooks/useSession'
import { PRESCRIPTION_STATUS_META, type PrescriptionStatus } from '@/lib/utils/prescriptions'

interface PrescriptionItem {
  id: string
  status: PrescriptionStatus
  notes: string | null
  uploaded_at: string
  signedUrl: string | null
}

const TONE_BG: Record<string, string> = {
  amber: 'bg-amber-100',
  blue: 'bg-blue-100',
  green: 'bg-green-100',
  red: 'bg-red-100',
}
const TONE_FG: Record<string, string> = {
  amber: 'text-amber-800',
  blue: 'text-blue-700',
  green: 'text-green-700',
  red: 'text-red-700',
}

export default function PrescriptionsScreen() {
  const router = useRouter()
  const { session } = useSession()
  const userId = session?.user?.id

  const [items, setItems] = useState<PrescriptionItem[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)

  const load = useCallback(async () => {
    if (!userId) return
    const { data: rows } = await supabase
      .from('prescriptions')
      .select('id, status, notes, uploaded_at, image_url')
      .eq('user_id', userId)
      .order('uploaded_at', { ascending: false })

    const paths = (rows ?? []).map(r => r.image_url)
    const { data: signed } = paths.length
      ? await supabase.storage.from('prescriptions').createSignedUrls(paths, 3600)
      : { data: [] }
    const urlByPath = new Map<string, string>(
      (signed ?? []).flatMap(s => (s.path && s.signedUrl ? [[s.path, s.signedUrl] as const] : []))
    )

    setItems(
      (rows ?? []).map(r => ({
        id: r.id,
        status: r.status,
        notes: r.notes,
        uploaded_at: r.uploaded_at,
        signedUrl: urlByPath.get(r.image_url) ?? null,
      }))
    )
    setLoading(false)
  }, [userId])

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
        keyExtractor={p => p.id}
        contentContainerStyle={{ padding: 16, gap: 12 }}
        renderItem={({ item }) => {
          const meta = PRESCRIPTION_STATUS_META[item.status]
          return (
            <View className="flex-row gap-3 rounded-xl border border-gray-200 bg-white p-3">
              {item.signedUrl ? (
                <Image
                  source={{ uri: item.signedUrl }}
                  className="h-16 w-16 rounded-lg bg-gray-100"
                  resizeMode="cover"
                />
              ) : (
                <View className="h-16 w-16 items-center justify-center rounded-lg bg-gray-100">
                  <Text className="text-2xl">📋</Text>
                </View>
              )}
              <View className="flex-1">
                <View className={`self-start rounded-full px-2 py-0.5 ${TONE_BG[meta.tone]}`}>
                  <Text className={`text-[11px] font-medium ${TONE_FG[meta.tone]}`}>
                    {meta.label}
                  </Text>
                </View>
                <Text className="mt-1 text-xs text-gray-500">
                  Uploaded {new Date(item.uploaded_at).toLocaleDateString()}
                </Text>
                {!!item.notes && (
                  <Text className="mt-1 text-xs text-gray-600" numberOfLines={2}>
                    {item.notes}
                  </Text>
                )}
              </View>
            </View>
          )
        }}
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
        ListEmptyComponent={
          <View className="items-center py-20">
            <Text className="text-4xl">📋</Text>
            <Text className="mt-3 text-sm text-gray-400">
              No prescriptions yet. Upload one to order Rx medicines.
            </Text>
          </View>
        }
      />

      <TouchableOpacity
        className="absolute bottom-6 right-6 h-14 flex-row items-center rounded-full bg-blue-600 px-5 shadow-lg"
        activeOpacity={0.8}
        onPress={() => router.push('/prescriptions/upload')}
      >
        <Text className="text-base font-semibold text-white">＋ Upload</Text>
      </TouchableOpacity>
    </View>
  )
}
