import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, Alert, StyleSheet, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '../../constants/colors';
import { joinGroup } from '../../services/groups';

export default function JoinGroupScreen({ navigation }) {
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);

  const handleJoin = async () => {
    if (!code.trim()) {
      Alert.alert('Atenção', 'Digite o código de convite.');
      return;
    }

    try {
      setLoading(true);
      await joinGroup(code.trim().toUpperCase());
      
      // Dispara o alerta apenas como aviso e navega imediatamente sem esperar o "OK"
      Alert.alert('Sucesso', 'Você entrou no grupo!');
      navigation.navigate('NavBar', { screen: 'Intercede' });
    } catch (error) {
      console.log('Erro ao entrar no grupo:', error);
      const msg = error.response?.data?.detail || 'Código inválido ou você já está neste grupo.';
      Alert.alert('Erro', msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.headerIcon}>
          <Ionicons name="arrow-back" size={24} color={Colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Entrar em Grupo</Text>
        <View style={styles.headerSpacer} />
      </View>

      <View style={styles.scrollContainer}>
        <View style={styles.formCard}>
          <Text style={styles.label}>Código de convite</Text>
          <TextInput 
            style={styles.input} 
            value={code}
            onChangeText={setCode}
            placeholder="Ex: 45RFKFF3TUV"
            autoCapitalize="characters"
          />

          <TouchableOpacity 
            style={[styles.submitBtn, { marginTop: 24 }]} 
            onPress={handleJoin}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color={Colors.white} />
            ) : (
              <Text style={styles.submitBtnText}>Entrar em grupo</Text>
            )}
          </TouchableOpacity>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F5F3FF' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 24, paddingVertical: 20 },
  headerTitle: { fontSize: 16, fontWeight: '700', color: '#1F2937' },
  headerIcon: { padding: 4 },
  headerSpacer: { width: 32 },
  scrollContainer: { paddingHorizontal: 24 },
  formCard: { backgroundColor: Colors.white, borderRadius: 24, padding: 24, marginTop: 16 },
  label: { fontSize: 14, fontWeight: '500', color: '#000000', marginBottom: 8, marginTop: 8 },
  input: { backgroundColor: '#F5F3FF', borderRadius: 12, minHeight: 48, paddingHorizontal: 16, color: '#1F2937', fontSize: 14 },
  submitBtn: { height: 48, backgroundColor: Colors.primary, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  submitBtnText: { color: Colors.white, fontSize: 14, fontWeight: '600' },
});
