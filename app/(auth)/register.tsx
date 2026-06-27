import { useState } from 'react'
import { View, Text, TextInput, TouchableOpacity, ActivityIndicator, ScrollView, StyleSheet } from 'react-native'
import { useRouter } from 'expo-router'
import { Picker } from '@react-native-picker/picker'
import { supabase } from '@/lib/supabase/client'
import { REGION_OPTIONS } from '@/lib/constants/regions'
import { validateRegisterForm, hasErrors, type RegisterErrors } from '@/lib/utils/validation'

export default function RegisterScreen() {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [errors, setErrors] = useState<RegisterErrors>({})
  const [form, setForm] = useState({ full_name: '', phone: '', region_code: '' })

  function set(field: string, value: string) {
    setForm(f => ({ ...f, [field]: value }))
    setErrors(e => ({ ...e, [field]: '' }))
  }

  async function handleSubmit() {
    const errs = validateRegisterForm(form)
    if (hasErrors(errs)) { setErrors(errs); return }

    setLoading(true)

    const { data: { user } } = await supabase.auth.getUser()
    if (!user) { router.replace('/(auth)/login'); return }

    const { data: region } = await supabase
      .from('regions')
      .select('id, currency_code')
      .eq('code', form.region_code)
      .single()

    if (!region) {
      setErrors({ region_code: 'Could not resolve region. Please try again.' })
      setLoading(false)
      return
    }

    // upsert (not update) guards against a missing profile row trapping the user
    const { error } = await supabase
      .from('profiles')
      .upsert({
        id: user.id,
        full_name: form.full_name.trim(),
        phone: form.phone.trim() || null,
        region_id: region.id,
        preferred_currency: region.currency_code,
      })

    setLoading(false)
    if (error) { setErrors({ full_name: error.message }); return }

    router.replace('/(tabs)/')
  }

  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <View style={styles.card}>
        <Text style={styles.title}>Complete your profile</Text>
        <Text style={styles.subtitle}>Just a few details to get started.</Text>

        {/* Full name */}
        <View style={styles.fieldGroup}>
          <Text style={styles.label}>Full name</Text>
          <TextInput
            style={[styles.input, errors.full_name ? styles.inputError : null]}
            placeholder="Jane Smith"
            placeholderTextColor="#9CA3AF"
            value={form.full_name}
            onChangeText={v => set('full_name', v)}
            autoFocus
          />
          {!!errors.full_name && <Text style={styles.errorText}>{errors.full_name}</Text>}
        </View>

        {/* Phone */}
        <View style={styles.fieldGroup}>
          <Text style={styles.label}>Phone number (optional)</Text>
          <TextInput
            style={[styles.input, errors.phone ? styles.inputError : null]}
            placeholder="+1 555 000 0000"
            placeholderTextColor="#9CA3AF"
            value={form.phone}
            onChangeText={v => set('phone', v)}
            keyboardType="phone-pad"
          />
          {errors.phone
            ? <Text style={styles.errorText}>{errors.phone}</Text>
            : <Text style={styles.hint}>Used for order SMS updates</Text>}
        </View>

        {/* Region */}
        <View style={styles.fieldGroup}>
          <Text style={styles.label}>Your region</Text>
          <View style={[styles.pickerWrapper, errors.region_code ? styles.inputError : null]}>
            <Picker
              selectedValue={form.region_code}
              onValueChange={v => set('region_code', v)}
            >
              <Picker.Item label="Select your country / region" value="" color="#9CA3AF" />
              {REGION_OPTIONS.map((r: { code: string; name: string; currency: string }) => (
                <Picker.Item key={r.code} label={`${r.name} (${r.currency})`} value={r.code} />
              ))}
            </Picker>
          </View>
          {!!errors.region_code && <Text style={styles.errorText}>{errors.region_code}</Text>}
        </View>

        <TouchableOpacity
          style={[styles.button, loading && styles.buttonDisabled]}
          onPress={handleSubmit}
          disabled={loading}
          activeOpacity={0.8}
        >
          {loading
            ? <ActivityIndicator color="#fff" />
            : <Text style={styles.buttonText}>Get started</Text>}
        </TouchableOpacity>
      </View>
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: '#F9FAFB' },
  container: { flexGrow: 1, justifyContent: 'center', padding: 24 },
  card: { backgroundColor: '#fff', borderRadius: 20, padding: 24, shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 10, elevation: 3 },
  title: { fontSize: 20, fontWeight: '600', color: '#111827', marginBottom: 6 },
  subtitle: { fontSize: 13, color: '#6B7280', marginBottom: 20 },
  fieldGroup: { marginBottom: 16 },
  label: { fontSize: 13, fontWeight: '500', color: '#374151', marginBottom: 6 },
  input: { height: 48, borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 10, paddingHorizontal: 14, fontSize: 15, color: '#111827', backgroundColor: '#fff' },
  inputError: { borderColor: '#EF4444' },
  errorText: { color: '#EF4444', fontSize: 12, marginTop: 4 },
  hint: { fontSize: 12, color: '#9CA3AF', marginTop: 4 },
  pickerWrapper: { borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 10, overflow: 'hidden', backgroundColor: '#fff' },
  button: { height: 48, backgroundColor: '#2563EB', borderRadius: 10, alignItems: 'center', justifyContent: 'center', marginTop: 8 },
  buttonDisabled: { opacity: 0.6 },
  buttonText: { color: '#fff', fontSize: 15, fontWeight: '600' },
})
