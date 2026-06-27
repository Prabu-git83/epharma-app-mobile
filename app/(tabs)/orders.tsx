import { View, Text, StyleSheet } from 'react-native'

export default function OrdersScreen() {
  return (
    <View style={styles.container}>
      <Text style={styles.placeholder}>Orders coming in Stage 4</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F9FAFB' },
  placeholder: { fontSize: 14, color: '#9CA3AF' },
})
