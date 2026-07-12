import { useEffect, useRef } from 'react'
import { Platform } from 'react-native'
import Constants from 'expo-constants'
import type { Session } from '@supabase/supabase-js'
import { supabase } from '@/lib/supabase/client'

/**
 * Best-effort push-token registration on sign-in. Never throws — a missing
 * EAS projectId, denied permission, or any other failure just logs a warning
 * and leaves profiles.expo_push_token unset.
 */
export function usePushRegistration(session: Session | null) {
  const attemptedForUserId = useRef<string | null>(null)

  useEffect(() => {
    const userId = session?.user?.id
    if (!userId || attemptedForUserId.current === userId) return
    attemptedForUserId.current = userId

    if (Platform.OS === 'web') return

    async function register(forUserId: string) {
      try {
        // Dynamic import, not a static one — expo-notifications throws at module
        // evaluation time on Android Expo Go (SDK 53+ removed remote push there),
        // so a top-level `import` would crash the whole app before this try/catch
        // ever runs. Deferring the import into the try body lets us catch it.
        const Notifications = await import('expo-notifications')

        const { status: existingStatus } = await Notifications.getPermissionsAsync()
        let finalStatus = existingStatus
        if (existingStatus !== 'granted') {
          const { status } = await Notifications.requestPermissionsAsync()
          finalStatus = status
        }
        if (finalStatus !== 'granted') {
          console.warn('Push notification permission not granted — skipping registration')
          return
        }

        const projectId = Constants.expoConfig?.extra?.eas?.projectId
        if (!projectId) {
          console.warn('No EAS projectId configured — skipping push token registration')
          return
        }

        const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId })

        await supabase.from('profiles').update({ expo_push_token: token }).eq('id', forUserId)
      } catch (err) {
        console.warn('Push token registration failed:', err)
      }
    }

    register(userId)
  }, [session?.user?.id])
}
