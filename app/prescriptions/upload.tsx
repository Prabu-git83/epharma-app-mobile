import { useState } from 'react'
import { View, Text, Image, TouchableOpacity, ActivityIndicator, ScrollView, Alert } from 'react-native'
import { useRouter } from 'expo-router'
import * as ImagePicker from 'expo-image-picker'
import { supabase } from '@/lib/supabase/client'
import { useSession } from '@/hooks/useSession'
import {
  buildPrescriptionPath,
  isAllowedPrescriptionType,
  isWithinPrescriptionSizeLimit,
} from '@/lib/utils/prescriptions'

interface PickedImage {
  uri: string
  mimeType: string
  fileSize: number | null
}

export default function UploadPrescriptionScreen() {
  const router = useRouter()
  const { session } = useSession()

  const [image, setImage] = useState<PickedImage | null>(null)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState('')

  function acceptAsset(asset: ImagePicker.ImagePickerAsset) {
    const mimeType = asset.mimeType ?? 'image/jpeg'
    if (!isAllowedPrescriptionType(mimeType)) {
      setError('Please choose a JPEG, PNG or WebP image.')
      return
    }
    if (asset.fileSize != null && !isWithinPrescriptionSizeLimit(asset.fileSize)) {
      setError('Image is larger than 10 MB. Please choose a smaller one.')
      return
    }
    setError('')
    setImage({ uri: asset.uri, mimeType, fileSize: asset.fileSize ?? null })
  }

  async function pickFromGallery() {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.8,
    })
    if (!result.canceled && result.assets[0]) acceptAsset(result.assets[0])
  }

  async function takePhoto() {
    const { granted } = await ImagePicker.requestCameraPermissionsAsync()
    if (!granted) {
      Alert.alert('Camera access needed', 'Allow camera access to photograph your prescription.')
      return
    }
    const result = await ImagePicker.launchCameraAsync({ quality: 0.8 })
    if (!result.canceled && result.assets[0]) acceptAsset(result.assets[0])
  }

  async function handleUpload() {
    if (!image || !session?.user) return
    setUploading(true)
    setError('')

    try {
      const response = await fetch(image.uri)
      const body = await response.arrayBuffer()

      if (!isWithinPrescriptionSizeLimit(body.byteLength)) {
        setError('Image is larger than 10 MB. Please choose a smaller one.')
        setUploading(false)
        return
      }

      const path = buildPrescriptionPath(session.user.id, image.mimeType)
      const { error: storageError } = await supabase.storage
        .from('prescriptions')
        .upload(path, body, { contentType: image.mimeType })

      if (storageError) {
        setError(storageError.message)
        setUploading(false)
        return
      }

      const { error: insertError } = await supabase.from('prescriptions').insert({
        user_id: session.user.id,
        image_url: path,
        status: 'pending',
        verified_by: null,
        notes: null,
        verified_at: null,
      })

      if (insertError) {
        setError(insertError.message)
        setUploading(false)
        return
      }

      router.back()
    } catch {
      setError('Upload failed. Check your connection and try again.')
      setUploading(false)
    }
  }

  return (
    <ScrollView className="flex-1 bg-gray-50" contentContainerStyle={{ padding: 16 }}>
      <View className="rounded-2xl border border-gray-200 bg-white p-5">
        <Text className="text-lg font-semibold text-gray-900">Upload a prescription</Text>
        <Text className="mt-1 text-sm text-gray-500">
          Take a clear photo of the full prescription, including the doctor&apos;s
          signature and date.
        </Text>

        {image ? (
          <Image
            source={{ uri: image.uri }}
            className="mt-4 h-72 w-full rounded-xl bg-gray-100"
            resizeMode="contain"
          />
        ) : (
          <View className="mt-4 h-72 w-full items-center justify-center rounded-xl border-2 border-dashed border-gray-300 bg-gray-50">
            <Text className="text-5xl">📋</Text>
            <Text className="mt-2 text-sm text-gray-400">No image selected</Text>
          </View>
        )}

        {!!error && <Text className="mt-3 text-xs text-red-600">{error}</Text>}

        <View className="mt-4 flex-row gap-3">
          <TouchableOpacity
            className="h-12 flex-1 items-center justify-center rounded-lg border border-gray-300 bg-white"
            onPress={takePhoto}
            disabled={uploading}
          >
            <Text className="text-sm font-medium text-gray-700">📷 Camera</Text>
          </TouchableOpacity>
          <TouchableOpacity
            className="h-12 flex-1 items-center justify-center rounded-lg border border-gray-300 bg-white"
            onPress={pickFromGallery}
            disabled={uploading}
          >
            <Text className="text-sm font-medium text-gray-700">🖼 Gallery</Text>
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          className={`mt-3 h-12 items-center justify-center rounded-lg bg-blue-600 ${(!image || uploading) ? 'opacity-50' : ''}`}
          onPress={handleUpload}
          disabled={!image || uploading}
          activeOpacity={0.8}
        >
          {uploading
            ? <ActivityIndicator color="#fff" />
            : <Text className="text-sm font-semibold text-white">Upload prescription</Text>}
        </TouchableOpacity>
      </View>
    </ScrollView>
  )
}
