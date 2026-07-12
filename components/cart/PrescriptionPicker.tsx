import { View, Text, TouchableOpacity } from 'react-native'
import { useRouter } from 'expo-router'

interface PrescriptionPickerProps {
  cartItemId: string
  currentPrescriptionId: string | null
  verifiedPrescriptions: { id: string; uploaded_at: string }[]
  onAttach: (cartItemId: string, prescriptionId: string) => void
}

export function PrescriptionPicker({
  cartItemId,
  currentPrescriptionId,
  verifiedPrescriptions,
  onAttach,
}: PrescriptionPickerProps) {
  const router = useRouter()

  if (verifiedPrescriptions.length === 0) {
    return (
      <TouchableOpacity onPress={() => router.push('/prescriptions/upload')} className="mt-2">
        <Text className="text-xs text-amber-800">
          No verified prescriptions yet — <Text className="font-medium underline">upload one first</Text>
        </Text>
      </TouchableOpacity>
    )
  }

  return (
    <View className="mt-2 flex-row flex-wrap gap-2">
      {verifiedPrescriptions.map(p => (
        <TouchableOpacity
          key={p.id}
          onPress={() => onAttach(cartItemId, p.id)}
          className={`rounded-full border px-3 py-1 ${
            currentPrescriptionId === p.id ? 'border-blue-500 bg-blue-50' : 'border-gray-300'
          }`}
        >
          <Text className="text-xs text-gray-700">
            Uploaded {new Date(p.uploaded_at).toLocaleDateString()}
          </Text>
        </TouchableOpacity>
      ))}
    </View>
  )
}
