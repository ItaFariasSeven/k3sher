import React, { useState, useCallback } from 'react';
import { View, Text, TouchableOpacity, FlatList, StyleSheet, Alert, ActivityIndicator, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import * as Clipboard from 'expo-clipboard';
import { Colors } from '../../constants/colors';
import { getGroups } from '../../services/groups';

export default function IntercedeScreen({ navigation }) {
  const [groups, setGroups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadData = async () => {
    try {
      const data = await getGroups();
      setGroups(data.results || data);
    } catch (error) {
      console.log('Erro ao carregar grupos', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  // Recarrega a lista toda vez que a tela ganha foco
  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [])
  );

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    loadData();
  }, []);

  const copyCode = async (code) => {
    await Clipboard.setStringAsync(code);
    Alert.alert('Código copiado!', `O código ${code} foi copiado para a área de transferência.`);
  };

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <View style={styles.headerSpacer} />
        <Text style={styles.headerTitle}>Interceder</Text>
        <TouchableOpacity onPress={() => navigation.navigate('MessagesScreen')} style={styles.headerIcon}>
          <Ionicons name="paper-plane" size={24} color={Colors.text} />
        </TouchableOpacity>
      </View>

      <View style={styles.actionButtonsRow}>
        <TouchableOpacity 
          style={styles.btnSecondary}
          onPress={() => navigation.navigate('CreateGroupScreen')}
        >
          <Text style={styles.btnSecondaryText}>Criar grupo</Text>
        </TouchableOpacity>

        <TouchableOpacity 
          style={styles.btnPrimary}
          onPress={() => navigation.navigate('JoinGroupScreen')}
        >
          <Text style={styles.btnPrimaryText}>Entrar em grupo</Text>
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={Colors.primary} />
        </View>
      ) : (
        <FlatList
          data={groups}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          renderItem={({ item }) => (
            <TouchableOpacity 
              activeOpacity={0.8}
              style={styles.groupCard}
              onPress={() => navigation.navigate('GroupChatScreen', { group: item })}
            >
              <View style={styles.groupCardContent}>
                <View style={styles.groupInfo}>
                  <Text style={styles.groupName}>{item.name}</Text>
                  <Text style={styles.groupDesc} numberOfLines={2}>{item.description}</Text>
                </View>
                
                <View style={styles.participantsBadge}>
                  <Text style={styles.participantsLabel}>Participantes</Text>
                  <Text style={styles.participantsCount}>{item.participants_count || item.participants || 1}</Text>
                </View>
              </View>

              <TouchableOpacity 
                style={styles.copyButton} 
                onPress={(e) => {
                  e.stopPropagation(); 
                  copyCode(item.code);
                }}
              >
                <Ionicons name="copy-outline" size={16} color={Colors.primary} />
                <Text style={styles.copyText}>Copiar convite</Text>
              </TouchableOpacity>
            </TouchableOpacity>
          )}
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <Text style={styles.emptyText}>Você ainda não faz parte de nenhum grupo.</Text>
            </View>
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.background },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 24, paddingVertical: 35 },
  headerTitle: { fontSize: 18, fontWeight: '700', color: '#1F2937' },
  headerIcon: { padding: 4 },
  headerSpacer: { width: 32 },
  actionButtonsRow: { flexDirection: 'row', justifyContent: 'center', gap: 12, paddingHorizontal: 24, marginBottom: 24 },
  btnPrimary: { flex: 1, height: 48, backgroundColor: Colors.primary, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  btnPrimaryText: { color: '#F5F3FF', fontSize: 14, fontWeight: '600' },
  btnSecondary: { flex: 1, height: 48, backgroundColor: '#9CA3AF', borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  btnSecondaryText: { color: '#000000', fontSize: 14, fontWeight: '600' },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  listContent: { paddingHorizontal: 24, paddingBottom: 40, gap: 16 },
  groupCard: { backgroundColor: Colors.white, borderRadius: 24, padding: 20, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 8, elevation: 2 },
  groupCardContent: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  groupInfo: { flex: 1, paddingRight: 16 },
  groupName: { fontSize: 20, fontWeight: '700', color: '#1F2937', marginBottom: 4 },
  groupDesc: { fontSize: 12, color: '#71717A', lineHeight: 18 },
  participantsBadge: { alignItems: 'center' },
  participantsLabel: { fontSize: 10, color: '#71717A', marginBottom: 2 },
  participantsCount: { fontSize: 24, fontWeight: '700', color: '#1F2937' },
  copyButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: '#EFF6FF', paddingVertical: 10, borderRadius: 12 },
  copyText: { color: Colors.primary, fontSize: 13, fontWeight: '600' },
  emptyState: { alignItems: 'center', marginTop: 40 },
  emptyText: { color: '#9CA3AF', fontSize: 14 },
});
