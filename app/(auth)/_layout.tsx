import { Redirect, Stack, useSegments } from 'expo-router'
import { useSession } from '@/hooks/useSession'

export default function AuthLayout() {
  const { session } = useSession()
  const segments = useSegments()
  const screen = segments[segments.length - 1]

  // Already logged in — go to tabs. Only from the login screen: verify owns its
  // own post-OTP navigation, and register is the post-OTP profile-completion
  // step, so both must stay reachable while a session exists.
  if (session && screen === 'login') return <Redirect href="/(tabs)/" />

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="login" />
      <Stack.Screen name="verify" />
      <Stack.Screen name="register" />
    </Stack>
  )
}
