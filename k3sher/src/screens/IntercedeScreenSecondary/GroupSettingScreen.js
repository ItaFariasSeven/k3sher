import React, { useState, useEffect } from 'react';
import { View, Text, TextInput, TouchableOpacity, FlatList, StyleSheet, Alert, ActivityIndicator, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { Colors } from '../../constants/colors';
import { getGroupDetails, updateGroupInfo, deleteGroup, leaveGroup, removeGroupMember } from '../../services/groups';

export default function GroupSettingsScreen({ route, navigation }) {
  const { groupId } = route.params;
  const [group, setGroup] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Estados para edição (só usados se for o dono)
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');

  useEffect(() => {
    loadGroupDetails();
  }, []);

  const loadGroupDetails = async () => {
    try {
      setLoading(true);
      const data = await getGroupDetails(groupId);
      setGroup(data);
      setName(data.name);
      setDescription(data.description);
    } catch (error) {
      Alert.alert('Erro', 'Não foi possível carregar os detalhes do grupo.');
      navigation.goBack();
    } finally {
      setLoading(false);
    }
  };

  const handleCopyCode = async () => {
    if (group?.code) {
      await Clipboard.setStringAsync(group.code);
      Alert.alert('Copiado', `Código ${group.code} copiado!`);
    }
  };

  const handleSave = async () => {
    if (!name.trim()) return Alert.alert('Erro', 'O nome não pode ser vazio.');
    try {
      setSaving(true);
      await updateGroupInfo(groupId, { name, description });
      
      // Atualiza o estado local para garantir
      setGroup(prev => ({ ...prev, name, description }));
      
      // Alerta rápido e volta para o chat imediatamente
      Alert.alert('Sucesso', 'Informações do grupo atualizadas!');
      navigation.goBack(); 
    } catch (error) {
      const msg = error.response?.data?.detail || 'Não foi possível atualizar o grupo.';
      Alert.alert('Erro', msg);
    } finally {
      setSaving(false);
    }
  };

  const handleRemoveMember = (user) => {
    Alert.alert('Remover Membro', `Deseja remover ${user.full_name || 'este usuário'} do grupo?`, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Remover', style: 'destructive', onPress: async () => {
          try {
            await removeGroupMember(groupId, user.id);
            setGroup(prev => ({
              ...prev,
              participants_list: prev.participants_list.filter(m => m.id !== user.id)
            }));
          } catch (error) {
            Alert.alert('Erro', 'Não foi possível remover o usuário.');
          }
      }}
    ]);
  };

    const handleLeaveGroup = () => {
        const message = 'Tem certeza que deseja sair deste grupo?';
        
        const executeLeave = async () => {
          try {
            setLoading(true);
            await leaveGroup(groupId);
            navigation.navigate('IntercedeScreen'); 
          } catch (error) {
            setLoading(false);
            Alert.alert('Erro', error.response?.data?.detail || 'Não foi possível sair do grupo.');
          }
        };

        if (Platform.OS === 'web') {
          if (window.confirm(message)) executeLeave();
        } else {
          Alert.alert('Sair do Grupo', message, [
            { text: 'Cancelar', style: 'cancel' },
            { text: 'Sair', style: 'destructive', onPress: executeLeave }
          ]);
        }
    };

  const handleDeleteGroup = () => {
    const message = 'Esta ação não pode ser desfeita. Excluir grupo?';
    
    const executeDelete = async () => {
      try {
        setLoading(true);
        await deleteGroup(groupId);
        navigation.navigate('IntercedeScreen'); 
      } catch (error) {
        setLoading(false);
        Alert.alert('Erro', error.response?.data?.detail || 'Não foi possível excluir o grupo.');
      }
    };

    if (Platform.OS === 'web') {
      if (window.confirm(message)) executeDelete();
    } else {
      Alert.alert('Excluir Grupo', message, [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Excluir', style: 'destructive', onPress: executeDelete }
      ]);
    }
  };


  if (loading || !group) {
    return (
      <SafeAreaView style={[styles.safe, styles.center]}>
        <ActivityIndicator size="large" color={Colors.primary} />
      </SafeAreaView>
    );
  }

  const isOwner = group.is_owner;

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.headerIcon}>
          <Ionicons name="arrow-back" size={24} color={Colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Dados do Grupo</Text>
        <View style={styles.headerSpacer} />
      </View>

      <FlatList
        data={group.participants_list || []}
        keyExtractor={item => String(item.id)}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.listContent}
        ListHeaderComponent={
          <View style={styles.formContainer}>
            <View style={styles.codeBanner}>
              <Text style={styles.codeLabel}>Código de Convite</Text>
              <View style={styles.codeRow}>
                <Text style={styles.codeText}>{group.code}</Text>
                <TouchableOpacity onPress={handleCopyCode} style={styles.copyBtn}>
                  <Ionicons name="copy-outline" size={20} color={Colors.primary} />
                </TouchableOpacity>
              </View>
            </View>

            <Text style={styles.label}>Nome do Grupo</Text>
            <TextInput 
              style={[styles.input, !isOwner && styles.inputDisabled]}
              value={name}
              onChangeText={setName}
              editable={isOwner}
            />

            <Text style={styles.label}>Descrição</Text>
            <TextInput 
              style={[styles.input, styles.textArea, !isOwner && styles.inputDisabled]}
              value={description}
              onChangeText={setDescription}
              editable={isOwner}
              multiline
            />

            {isOwner && (
              <TouchableOpacity style={styles.saveBtn} onPress={handleSave} disabled={saving}>
                {saving ? <ActivityIndicator color={Colors.white} /> : <Text style={styles.saveBtnText}>Salvar Alterações</Text>}
              </TouchableOpacity>
            )}

            <View style={styles.membersHeader}>
              <Text style={styles.membersTitle}>Participantes</Text>
              <Text style={styles.membersCount}>{group.participants_list?.length || 0}</Text>
            </View>
          </View>
        }
        renderItem={({ item }) => (
          <View style={styles.memberCard}>
            <View style={styles.memberAvatar}>
              <Ionicons name="person" size={20} color={Colors.white} />
            </View>
            <View style={styles.memberInfo}>
              <Text style={styles.memberName}>{item.full_name || 'Usuário'}</Text>
              {group.owner === item.id && <Text style={styles.memberBadge}>Dono</Text>}
            </View>
            {isOwner && group.owner !== item.id && (
              <TouchableOpacity onPress={() => handleRemoveMember(item)} style={styles.removeBtn}>
                <Text style={styles.removeText}>Remover</Text>
              </TouchableOpacity>
            )}
          </View>
        )}
        ListFooterComponent={
          <View style={styles.footerActions}>
            {isOwner ? (
              <TouchableOpacity style={styles.dangerBtn} onPress={handleDeleteGroup}>
                <Ionicons name="trash-outline" size={20} color="#EF4444" />
                <Text style={styles.dangerBtnText}>Excluir Grupo</Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity style={styles.dangerBtn} onPress={handleLeaveGroup}>
                <Ionicons name="exit-outline" size={20} color="#EF4444" />
                <Text style={styles.dangerBtnText}>Sair do Grupo</Text>
              </TouchableOpacity>
            )}
          </View>
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F5F3FF' },
  center: { justifyContent: 'center', alignItems: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 24, paddingVertical: 20 },
  headerTitle: { fontSize: 16, fontWeight: '700', color: '#1F2937' },
  headerIcon: { padding: 4 },
  headerSpacer: { width: 32 },
  listContent: { paddingHorizontal: 24, paddingBottom: 40 },
  formContainer: { backgroundColor: Colors.white, borderRadius: 24, padding: 24, marginBottom: 16 },
  codeBanner: { backgroundColor: '#EFF6FF', borderRadius: 12, padding: 16, marginBottom: 20 },
  codeLabel: { fontSize: 12, color: Colors.primary, fontWeight: '600', marginBottom: 4 },
  codeRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  codeText: { fontSize: 24, fontWeight: '700', color: '#1F2937', letterSpacing: 2 },
  copyBtn: { padding: 4 },
  label: { fontSize: 14, fontWeight: '500', color: '#000', marginBottom: 8, marginTop: 8 },
  input: { backgroundColor: '#F5F3FF', borderRadius: 12, minHeight: 48, paddingHorizontal: 16, color: '#1F2937', fontSize: 14 },
  inputDisabled: { color: '#9CA3AF', backgroundColor: '#F9FAFB' },
  textArea: { minHeight: 80, paddingTop: 16, paddingBottom: 16 },
  saveBtn: { height: 48, backgroundColor: Colors.primary, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginTop: 24 },
  saveBtnText: { color: Colors.white, fontSize: 14, fontWeight: '600' },
  membersHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 32, marginBottom: 16 },
  membersTitle: { fontSize: 16, fontWeight: '700', color: '#1F2937' },
  membersCount: { fontSize: 14, fontWeight: '600', color: Colors.primary, backgroundColor: '#EFF6FF', paddingHorizontal: 12, paddingVertical: 4, borderRadius: 12 },
  memberCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: Colors.white, padding: 16, borderRadius: 16, marginBottom: 8 },
  memberAvatar: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#9CA3AF', alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  memberInfo: { flex: 1 },
  memberName: { fontSize: 14, fontWeight: '600', color: '#1F2937' },
  memberBadge: { fontSize: 10, color: Colors.primary, fontWeight: '600', marginTop: 2 },
  removeBtn: { paddingHorizontal: 12, paddingVertical: 6, backgroundColor: '#FEE2E2', borderRadius: 8 },
  removeText: { fontSize: 12, color: '#EF4444', fontWeight: '600' },
  footerActions: { marginTop: 24, marginBottom: 20 },
  dangerBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, height: 56, backgroundColor: Colors.white, borderRadius: 16, borderWidth: 1, borderColor: '#FEE2E2' },
  dangerBtnText: { color: '#EF4444', fontSize: 14, fontWeight: '600' },
});
