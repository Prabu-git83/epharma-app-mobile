import '@/global.css'
import { Stack } from 'expo-router'
import { SessionContext, useSessionProvider } from '@/hooks/useSession'
import { usePushRegistration } from '@/hooks/usePushRegistration'
import { View, ActivityIndicator } from 'react-native'

export default function RootLayout() {
  const sessionState = useSessionProvider()
  usePushRegistration(sessionState.session)

  if (sessionState.loading) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F9FAFB' }}>
        <ActivityIndicator size="large" color="#2563EB" />
      </View>
    )
  }

  return (
    <SessionContext.Provider value={sessionState}>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(auth)" />
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="drug/[id]" options={{ headerShown: true, title: '' }} />
        <Stack.Screen
          name="prescriptions/upload"
          options={{ headerShown: true, title: 'Upload prescription' }}
        />
        <Stack.Screen name="cart" options={{ headerShown: true, title: 'Cart' }} />
        <Stack.Screen name="checkout" options={{ headerShown: true, title: 'Checkout' }} />
        <Stack.Screen name="orders/[id]" options={{ headerShown: true, title: 'Order details' }} />
      </Stack>
    </SessionContext.Provider>
  )
}
