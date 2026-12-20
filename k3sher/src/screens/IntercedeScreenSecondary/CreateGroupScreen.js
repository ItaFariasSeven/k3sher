import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, ScrollView, Alert, KeyboardAvoidingView, Platform, StyleSheet, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '../../constants/colors';
import { createGroup } from '../../services/groups';

export default function CreateGroupScreen({ navigation }) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [loading, setLoading] = useState(false);
  
  // Gera um código inicial para a interface. Ele será enviado e salvo no banco de dados real.
  const [inviteCode] = useState(() => Math.random().toString(36).substring(2, 11).toUpperCase());

  const handleCreate = async () => {
    if (!name.trim() || !description.trim()) {
      Alert.alert('Atenção', 'Preencha o nome e a descrição do grupo.');
      return;
    }

    try {
      setLoading(true);
      await createGroup({
        name: name.trim(),
        description: description.trim(),
        code: inviteCode
      });
      
      // Dispara o alerta apenas como aviso e navega imediatamente sem esperar o "OK"
      Alert.alert('Sucesso', 'Grupo criado com sucesso!');
      navigation.navigate('NavBar', { screen: 'Intercede' });
    } catch (error) {
      console.log('Erro ao criar grupo', error);
      const msg = error.response?.data?.detail || 'Não foi possível criar o grupo. O código pode já estar em uso.';
      Alert.alert('Erro', msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.scrollContainer} showsVerticalScrollIndicator={false}>
          <View style={styles.header}>
            <TouchableOpacity onPress={() => navigation.goBack()} style={styles.headerIcon}>
              <Ionicons name="arrow-back" size={24} color={Colors.text} />
            </TouchableOpacity>
            <Text style={styles.headerTitle}>Criar Grupo</Text>
            <View style={styles.headerSpacer} />
          </View>

          <View style={styles.formCard}>
            <Text style={styles.label}>Código de convite</Text>
            <View style={styles.codeContainer}>
              <Text style={styles.codeText}>{inviteCode}</Text>
            </View>

            <Text style={styles.label}>Crie um nome</Text>
            <TextInput 
              style={styles.input} 
              value={name}
              onChangeText={setName}
              placeholder="Ex: Intercessores da Fé"
            />

            <Text style={styles.label}>Crie uma descrição</Text>
            <TextInput 
              style={[styles.input, styles.textArea]} 
              value={description}
              onChangeText={setDescription}
              multiline
              textAlignVertical="top"
              placeholder="Descreva o propósito deste grupo..."
            />

            <TouchableOpacity style={styles.submitBtn} onPress={handleCreate} disabled={loading}>
              {loading ? (
                <ActivityIndicator color={Colors.white} />
              ) : (
                <Text style={styles.submitBtnText}>Criar grupo</Text>
              )}
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F5F3FF' },
  scrollContainer: { paddingHorizontal: 24, paddingBottom: 40 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 20 },
  headerTitle: { fontSize: 16, fontWeight: '700', color: '#1F2937' },
  headerIcon: { padding: 4 },
  headerSpacer: { width: 32 },
  formCard: { backgroundColor: Colors.white, borderRadius: 24, padding: 24, marginTop: 16 },
  label: { fontSize: 14, fontWeight: '500', color: '#000000', marginBottom: 8, marginTop: 16 },
  codeContainer: { height: 48, backgroundColor: '#F5F3FF', borderRadius: 12, justifyContent: 'center', paddingHorizontal: 16 },
  codeText: { fontSize: 20, fontWeight: '600', color: '#1F2937', letterSpacing: 2 },
  input: { backgroundColor: '#F5F3FF', borderRadius: 12, minHeight: 48, paddingHorizontal: 16, color: '#1F2937', fontSize: 14 },
  textArea: { minHeight: 100, paddingTop: 16, paddingBottom: 16 },
  submitBtn: { height: 48, backgroundColor: Colors.primary, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginTop: 32 },
  submitBtnText: { color: Colors.white, fontSize: 14, fontWeight: '600' },
});
