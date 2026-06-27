import { Redirect, Stack } from 'expo-router'
import { useSession } from '@/hooks/useSession'

export default function AuthLayout() {
  const { session } = useSession()

  // Already logged in — go to tabs
  if (session) return <Redirect href="/(tabs)/" />

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="login" />
      <Stack.Screen name="verify" />
      <Stack.Screen name="register" />
    </Stack>
  )
}
