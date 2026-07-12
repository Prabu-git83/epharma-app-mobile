import { useState } from 'react'
import { View, Text, TouchableOpacity } from 'react-native'
import { AddressForm } from '@/components/cart/AddressForm'
import type { Database } from '@/lib/types/database'

type AddressRow = Database['public']['Tables']['addresses']['Row']

interface AddressPickerProps {
  addresses: AddressRow[]
  selectedId: string | null
  onSelect: (id: string) => void
  onAddressCreated: (address: AddressRow) => void
}

export function AddressPicker({ addresses, selectedId, onSelect, onAddressCreated }: AddressPickerProps) {
  const [adding, setAdding] = useState(addresses.length === 0)

  return (
    <View className="gap-3">
      {addresses.map(address => (
        <TouchableOpacity
          key={address.id}
          onPress={() => onSelect(address.id)}
          className={`rounded-xl border p-4 ${
            selectedId === address.id ? 'border-blue-500' : 'border-gray-200'
          }`}
        >
          <Text className="font-medium text-gray-900">{address.label}</Text>
          <Text className="text-sm text-gray-600">
            {[address.line1, address.line2, address.city, address.state, address.zip, address.country_code]
              .filter(Boolean)
              .join(', ')}
          </Text>
        </TouchableOpacity>
      ))}

      {adding ? (
        <AddressForm
          onCreated={address => {
            onAddressCreated(address)
            setAdding(false)
          }}
          onCancel={() => setAdding(false)}
        />
      ) : (
        <TouchableOpacity
          onPress={() => setAdding(true)}
          className="rounded-xl border border-dashed border-gray-300 p-4"
        >
          <Text className="text-sm text-gray-500">+ Add new address</Text>
        </TouchableOpacity>
      )}
    </View>
  )
}
