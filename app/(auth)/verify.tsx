import { useState, useEffect } from 'react'
import { View, Text, TextInput, TouchableOpacity, ActivityIndicator, KeyboardAvoidingView, Platform, StyleSheet } from 'react-native'
import { useRouter, useLocalSearchParams } from 'expo-router'
import { supabase } from '@/lib/supabase/client'
import { sanitizeOtp, isOtpComplete } from '@/lib/utils/validation'

export default function VerifyScreen() {
  const router = useRouter()
  const { email } = useLocalSearchParams<{ email: string }>()

  const [token, setToken] = useState('')
  const [loading, setLoading] = useState(false)
  const [resending, setResending] = useState(false)
  const [resent, setResent] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!email) router.replace('/(auth)/login')
  }, [email, router])

  async function handleVerify() {
    if (!isOtpComplete(token)) { setError('Enter the 6-digit code'); return }
    setError('')
    setLoading(true)

    const { data, error } = await supabase.auth.verifyOtp({
      email: email!,
      token,
      type: 'email',
    })

    if (error) { setError(error.message); setLoading(false); return }

    const { data: profile } = await supabase
      .from('profiles')
      .select('full_name')
      .eq('id', data.user!.id)
      .single()

    if (!profile?.full_name) {
      router.replace('/(auth)/register')
    } else {
      router.replace('/(tabs)/')
    }
  }

  async function handleResend() {
    setResending(true)
    setResent(false)
    await supabase.auth.signInWithOtp({ email: email!, options: { shouldCreateUser: true } })
    setResending(false)
    setResent(true)
  }

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={styles.card}>
        <Text style={styles.title}>Check your email</Text>
        <Text style={styles.subtitle}>
          We sent a 6-digit code to{'\n'}
          <Text style={styles.email}>{email}</Text>
        </Text>

        <TextInput
          style={[styles.input, error ? styles.inputError : null]}
          placeholder="000000"
          placeholderTextColor="#9CA3AF"
          value={token}
          onChangeText={v => { setToken(sanitizeOtp(v)); setError('') }}
          keyboardType="number-pad"
          maxLength={6}
          autoFocus
          textAlign="center"
        />
        {!!error && <Text style={styles.errorText}>{error}</Text>}

        <TouchableOpacity
          style={[styles.button, loading && styles.buttonDisabled]}
          onPress={handleVerify}
          disabled={loading}
          activeOpacity={0.8}
        >
          {loading
            ? <ActivityIndicator color="#fff" />
            : <Text style={styles.buttonText}>Verify code</Text>}
        </TouchableOpacity>

        <TouchableOpacity onPress={handleResend} disabled={resending} style={styles.resend}>
          <Text style={styles.resendText}>
            {resending ? 'Resending…' : resent ? '✓ Code resent' : "Didn't get a code? Resend"}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity onPress={() => router.back()} style={styles.back}>
          <Text style={styles.backText}>← Use a different email</Text>
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F9FAFB', justifyContent: 'center', padding: 24 },
  card: { backgroundColor: '#fff', borderRadius: 20, padding: 24, shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 10, elevation: 3 },
  title: { fontSize: 20, fontWeight: '600', color: '#111827', marginBottom: 6 },
  subtitle: { fontSize: 13, color: '#6B7280', marginBottom: 20, lineHeight: 18 },
  email: { fontWeight: '600', color: '#111827' },
  input: { height: 56, borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 10, fontSize: 28, fontWeight: '600', letterSpacing: 12, color: '#111827', backgroundColor: '#fff' },
  inputError: { borderColor: '#EF4444' },
  errorText: { color: '#EF4444', fontSize: 12, marginTop: 6 },
  button: { height: 48, backgroundColor: '#2563EB', borderRadius: 10, alignItems: 'center', justifyContent: 'center', marginTop: 16 },
  buttonDisabled: { opacity: 0.6 },
  buttonText: { color: '#fff', fontSize: 15, fontWeight: '600' },
  resend: { marginTop: 16, alignItems: 'center' },
  resendText: { fontSize: 13, color: '#2563EB' },
  back: { marginTop: 10, alignItems: 'center' },
  backText: { fontSize: 13, color: '#9CA3AF' },
})
