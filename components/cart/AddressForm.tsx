import { useState } from 'react'
import { View, Text, TextInput, TouchableOpacity, ActivityIndicator, Switch } from 'react-native'
import { Picker } from '@react-native-picker/picker'
import { supabase } from '@/lib/supabase/client'
import { useSession } from '@/hooks/useSession'
import { REGION_OPTIONS } from '@/lib/constants/regions'
import type { Database } from '@/lib/types/database'

type AddressRow = Database['public']['Tables']['addresses']['Row']

interface AddressFormProps {
  onCreated: (address: AddressRow) => void
  onCancel: () => void
}

export function AddressForm({ onCreated, onCancel }: AddressFormProps) {
  const { session } = useSession()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [form, setForm] = useState({
    label: 'Home',
    line1: '',
    line2: '',
    city: '',
    state: '',
    zip: '',
    country_code: '',
    is_default: false,
  })

  function set<K extends keyof typeof form>(key: K, value: (typeof form)[K]) {
    setForm(f => ({ ...f, [key]: value }))
  }

  async function handleSubmit() {
    const userId = session?.user?.id
    if (!userId) return
    if (!form.line1.trim() || !form.city.trim() || !form.country_code) {
      setError('Address line, city, and country are required')
      return
    }
    setBusy(true)
    setError('')

    const { data, error: insertError } = await supabase
      .from('addresses')
      .insert({
        user_id: userId,
        label: form.label.trim() || 'Home',
        line1: form.line1.trim(),
        line2: form.line2.trim() || null,
        city: form.city.trim(),
        state: form.state.trim() || null,
        zip: form.zip.trim() || null,
        country_code: form.country_code,
        is_default: form.is_default,
      })
      .select('*')
      .single()

    setBusy(false)
    if (insertError || !data) {
      setError(insertError?.message ?? 'Could not save address')
      return
    }
    onCreated(data)
  }

  return (
    <View className="gap-3 rounded-xl border border-gray-200 bg-white p-4">
      <Field label="Label" value={form.label} onChangeText={v => set('label', v)} />
      <Field label="Address line 1" value={form.line1} onChangeText={v => set('line1', v)} />
      <Field label="Address line 2 (optional)" value={form.line2} onChangeText={v => set('line2', v)} />
      <Field label="City" value={form.city} onChangeText={v => set('city', v)} />
      <Field label="State / province" value={form.state} onChangeText={v => set('state', v)} />
      <Field label="ZIP / postal code" value={form.zip} onChangeText={v => set('zip', v)} />

      <View>
        <Text className="mb-1.5 text-sm font-medium text-gray-700">Country</Text>
        <View className="rounded-lg border border-gray-300">
          <Picker selectedValue={form.country_code} onValueChange={v => set('country_code', v)}>
            <Picker.Item label="Select country" value="" color="#9CA3AF" />
            {REGION_OPTIONS.map(r => (
              <Picker.Item key={r.code} label={r.name} value={r.code} />
            ))}
          </Picker>
        </View>
      </View>

      <View className="flex-row items-center gap-2">
        <Switch value={form.is_default} onValueChange={v => set('is_default', v)} />
        <Text className="text-sm text-gray-700">Set as default address</Text>
      </View>

      {!!error && <Text className="text-xs text-red-600">{error}</Text>}

      <View className="flex-row gap-3">
        <TouchableOpacity
          disabled={busy}
          onPress={handleSubmit}
          className="h-10 flex-1 items-center justify-center rounded-lg bg-blue-600"
        >
          {busy ? <ActivityIndicator color="#fff" /> : <Text className="text-sm font-medium text-white">Save address</Text>}
        </TouchableOpacity>
        <TouchableOpacity disabled={busy} onPress={onCancel} className="h-10 items-center justify-center px-3">
          <Text className="text-sm text-gray-500">Cancel</Text>
        </TouchableOpacity>
      </View>
    </View>
  )
}

function Field({ label, value, onChangeText }: { label: string; value: string; onChangeText: (v: string) => void }) {
  return (
    <View>
      <Text className="mb-1.5 text-sm font-medium text-gray-700">{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        className="h-11 rounded-lg border border-gray-300 px-3 text-sm text-gray-900"
        placeholderTextColor="#9CA3AF"
      />
    </View>
  )
}
