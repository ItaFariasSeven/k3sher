import React, { useState, useCallback } from 'react';
import { 
  View, Text, TextInput, ScrollView, TouchableOpacity, 
  StyleSheet, RefreshControl, ActivityIndicator, Alert, Modal
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { Swipeable as RNGHSwipeable } from 'react-native-gesture-handler';
import PrayerAnsweredModal from '../../components/Modal/PrayerAnsweredModal';
import { Colors } from '../../constants/colors';
import { getPrayerRequests, thankPrayerRequest } from '../../services/prayers';
import * as Notifications from 'expo-notifications';

const Swipeable = RNGHSwipeable || View;

function formatTime(timeString) {
  if (!timeString) return '';
  const [hours, minutes] = timeString.split(':');
  const h = parseInt(hours, 10);
  const ampm = h >= 12 ? 'pm' : 'am';
  const displayH = h % 12 || 12;
  return `${displayH}:${minutes} ${ampm}`;
}

function PedidoItem({ item, onAnswer, onEdit, onShare }) {
  // O que vai aparecer quando o usuário arrastar para o lado
  const renderRightActions = () => {
    return (
      <TouchableOpacity 
        style={styles.swipeAction} 
        onPress={() => onShare(item)}
      >
        <Ionicons name="share-social" size={24} color="#FFF" />
        <Text style={styles.swipeText}>Tornar Público</Text>
      </TouchableOpacity>
    );
  };

  return (
    <Swipeable renderRightActions={renderRightActions}>
      <TouchableOpacity style={styles.item} activeOpacity={0.7} onPress={() => onEdit(item)}>
        <View style={styles.avatar}>
          <Ionicons name="person" size={18} color={Colors.white} />
        </View>

        <View style={styles.content}>
          <Text style={styles.name}>{item.title}</Text>
          <Text style={styles.description} numberOfLines={2}>
            {item.description}
          </Text>
        </View>

        <View style={styles.meta}>
          <Text style={styles.time}>{formatTime(item.prayer_time)}</Text>
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={(e) => {
              e.stopPropagation(); 
              onAnswer(item);
            }}
            style={[styles.checkbox, item.is_answered && styles.checkboxActive]}
          >
            {item.is_answered && (
              <Ionicons name="checkmark" size={18} color={Colors.white} />
            )}
          </TouchableOpacity>
        </View>
      </TouchableOpacity>
    </Swipeable>
  );
}

export default function RequestsScreen({ navigation }) {
  const [pedidos, setPedidos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  
  const [selected, setSelected] = useState(null);
  const [modalVisible, setModalVisible] = useState(false);

  // Estados para o Modal de Compartilhar
  const [shareModalVisible, setShareModalVisible] = useState(false);
  const [prayerToShare, setPrayerToShare] = useState(null);
  const [shareAnonymous, setShareAnonymous] = useState(false);

  async function loadData() {
    try {
      const data = await getPrayerRequests();
      const results = data.results || data;
      setPedidos(results.filter((p) => !p.is_answered));
    } catch (error) {
      console.log("Erro ao carregar pedidos");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  useFocusEffect(useCallback(() => { loadData(); }, []));
  const onRefresh = useCallback(() => { setRefreshing(true); loadData(); }, []);

  function handleOpenAnswer(prayer) {
    setSelected(prayer);
    setModalVisible(true);
  }

  function handleOpenShare(prayer) {
    setPrayerToShare(prayer);
    setShareAnonymous(false);
    setShareModalVisible(true);
  }

  async function handleConfirmShare() {
    // API Call para tornar público aqui (passando a flag is_public: true e is_anonymous: shareAnonymous)
    setShareModalVisible(false);
    setPrayerToShare(null);
    Alert.alert('Sucesso', 'Pedido tornado público com sucesso. Outras pessoas poderão interceder por ele na aba Compartilhar!');
  }

  async function handleThank() {
    if (!selected) return;
    try {
      await thankPrayerRequest(selected.id);
      setPedidos((prev) => prev.filter((p) => p.id !== selected.id));
      setModalVisible(false);
      setSelected(null);
      setTimeout(() => navigation.navigate('Thanks'), 200);
    } catch (error) {
      Alert.alert('Erro', 'Erro ao registrar agradecimento.');
    }
  }

  if (loading) {
    return (
      <SafeAreaView style={[styles.safe, styles.center]}>
        <ActivityIndicator size="large" color={Colors.primary} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Pedidos</Text>
        <TouchableOpacity style={styles.addButton} onPress={() => navigation.navigate('AddPrayerRequest')}>
          <Ionicons name="add-circle" size={28} color={Colors.primary} />
        </TouchableOpacity>
      </View>

      <View style={styles.searchWrapper}>
        <Ionicons name="search" size={18} color={Colors.textMuted} />
        <TextInput style={styles.searchInput} placeholder="Search" placeholderTextColor={Colors.textMuted} />
      </View>

      <ScrollView style={styles.list} contentContainerStyle={styles.listContent} showsVerticalScrollIndicator={false} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}>
        {pedidos.map((item) => (
          <PedidoItem 
            key={item.id} 
            item={item} 
            onAnswer={handleOpenAnswer}
            onEdit={(prayer) => navigation.navigate('AddPrayerRequest', { prayer })}
            onShare={handleOpenShare}
          />
        ))}
      </ScrollView>

      {/* Modal de Agradecimento Existente */}
      <PrayerAnsweredModal visible={modalVisible} prayer={selected} onClose={() => { setModalVisible(false); setSelected(null); }} onThank={handleThank} />

      {/* Novo Modal de Compartilhamento (Público) */}
      <Modal visible={shareModalVisible} transparent animationType="fade" onRequestClose={() => setShareModalVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.shareTitle}>Quer tornar esse pedido público?</Text>
            
            <TouchableOpacity 
              activeOpacity={0.8} 
              style={styles.anonymousOption} 
              onPress={() => setShareAnonymous(!shareAnonymous)}
            >
              <View style={[styles.checkSquare, shareAnonymous && styles.checkSquareActive]}>
                {shareAnonymous && <Ionicons name="checkmark" size={16} color={Colors.white} />}
              </View>
              <Text style={styles.anonymousText}>Compartilhar como anônimo</Text>
            </TouchableOpacity>

            <View style={styles.shareButtonsRow}>
              <TouchableOpacity style={styles.cancelShareBtn} onPress={() => setShareModalVisible(false)}>
                <Text style={styles.cancelBtnText}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.confirmShareBtn} onPress={handleConfirmShare}>
                <Text style={styles.confirmBtnText}>Compartilhar</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.background },
  center: { justifyContent: 'center', alignItems: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24, paddingTop: 40, paddingBottom: 8 },
  headerTitle: { fontSize: 18, fontWeight: '700', color: Colors.text },
  addButton: { position: 'absolute', right: 24, paddingTop: 5 },
  searchWrapper: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#F1F5F9', marginHorizontal: 24, marginVertical: 12, paddingHorizontal: 16, height: 44, borderRadius: 24 },
  searchInput: { flex: 1, marginLeft: 12, fontSize: 14, color: Colors.text },
  list: { flex: 1 },
  listContent: { paddingHorizontal: 16, paddingBottom: 16 },
  
  item: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14, paddingHorizontal: 16, backgroundColor: Colors.white, borderBottomWidth: 1, borderBottomColor: Colors.border },
  avatar: { width: 40, height: 40, borderRadius: 20, backgroundColor: Colors.textMuted, alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  content: { flex: 1, paddingRight: 12 },
  name: { fontSize: 12, fontWeight: '700', color: Colors.text, marginBottom: 4 },
  description: { fontSize: 12, color: Colors.textSecondary, lineHeight: 16 },
  meta: { alignItems: 'flex-end', justifyContent: 'center', gap: 8 },
  time: { fontSize: 12, color: Colors.text },
  checkbox: { width: 24, height: 24, borderRadius: 6, borderWidth: 1.5, borderColor: '#D6D3D1', alignItems: 'center', justifyContent: 'center' },
  checkboxActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  
  /* Swipe Action Styles */
  swipeAction: { backgroundColor: '#2563EB', justifyContent: 'center', alignItems: 'center', width: 90, borderBottomWidth: 1, borderBottomColor: Colors.border },
  swipeText: { color: '#FFF', fontSize: 11, fontWeight: '600', marginTop: 4, textAlign: 'center', paddingHorizontal: 4 },

  /* Share Modal Styles */
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'center', alignItems: 'center', paddingHorizontal: 24 },
  modalContent: { width: '100%', backgroundColor: Colors.white, borderRadius: 24, padding: 24, gap: 24 },
  shareTitle: { fontSize: 16, fontWeight: '600', color: Colors.text },
  anonymousOption: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  checkSquare: { width: 22, height: 22, borderRadius: 6, borderWidth: 1.5, borderColor: '#D6D3D1', alignItems: 'center', justifyContent: 'center' },
  checkSquareActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  anonymousText: { fontSize: 12, color: Colors.textSecondary },
  shareButtonsRow: { flexDirection: 'row', gap: 12, marginTop: 8 },
  cancelShareBtn: { flex: 1, height: 44, borderRadius: 12, backgroundColor: Colors.surface, alignItems: 'center', justifyContent: 'center' },
  cancelBtnText: { fontSize: 14, fontWeight: '600', color: Colors.textSecondary },
  confirmShareBtn: { flex: 1, height: 44, borderRadius: 12, backgroundColor: Colors.primary, alignItems: 'center', justifyContent: 'center' },
  confirmBtnText: { fontSize: 14, fontWeight: '600', color: Colors.white },
});
