import React, { useState, useRef, useEffect, useCallback } from 'react';
import { 
  View, Text, ScrollView, TouchableOpacity, StyleSheet, Modal, FlatList, ActivityIndicator, RefreshControl, Alert
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { Colors } from '../../constants/colors';
import { getPublicPrayers, adoptPrayerRequest } from '../../services/prayers';

const HOURS = Array.from({ length: 12 }, (_, i) => ({ value: i + 1, label: String(i + 1) }));
const MINUTES = Array.from({ length: 60 }, (_, i) => ({ value: i, label: i.toString().padStart(2, '0') }));
const PERIODS = [{ value: 'AM', label: 'am' }, { value: 'PM', label: 'pm' }];
const WHEEL_ITEM_HEIGHT = 48;

function formatTime(timeString) {
  if (!timeString) return '';
  const [hours, minutes] = timeString.split(':');
  const h = parseInt(hours, 10);
  const ampm = h >= 12 ? 'pm' : 'am';
  const displayH = h % 12 || 12;
  return `${displayH}:${minutes} ${ampm}`;
}

function TimeWheel({ data, selectedIndex, onSelect }) {
  const flatListRef = useRef(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (flatListRef.current && selectedIndex >= 0) {
        flatListRef.current.scrollToOffset({ offset: selectedIndex * WHEEL_ITEM_HEIGHT, animated: false });
      }
    }, 100);
    return () => clearTimeout(timer);
  }, []);

  const onScrollEnd = (event) => {
    const index = Math.round(event.nativeEvent.contentOffset.y / WHEEL_ITEM_HEIGHT);
    if (index >= 0 && index < data.length) onSelect(index);
  };

  return (
    <FlatList
      ref={flatListRef}
      data={data}
      keyExtractor={(item) => String(item.value)}
      showsVerticalScrollIndicator={false}
      snapToInterval={WHEEL_ITEM_HEIGHT}
      decelerationRate="fast"
      onMomentumScrollEnd={onScrollEnd}
      getItemLayout={(_, index) => ({ length: WHEEL_ITEM_HEIGHT, offset: WHEEL_ITEM_HEIGHT * index, index })}
      contentContainerStyle={{ paddingVertical: WHEEL_ITEM_HEIGHT * 1.5 }}
      renderItem={({ item, index }) => {
        const isSelected = index === selectedIndex;
        return (
          <TouchableOpacity
            activeOpacity={0.6}
            onPress={() => onSelect(index)}
            style={[styles.wheelItem, { height: WHEEL_ITEM_HEIGHT }]}
          >
            <Text style={[styles.wheelText, isSelected && styles.wheelTextSelected]}>
              {item.label}
            </Text>
          </TouchableOpacity>
        );
      }}
    />
  );
}

export default function ShareScreen({ navigation }) {
  const [prayers, setPrayers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [adopting, setAdopting] = useState(false);

  const [modalVisible, setModalVisible] = useState(false);
  const [selectedPrayer, setSelectedPrayer] = useState(null);

  // Estados do TimePicker
  const [hourIndex, setHourIndex] = useState(5);
  const [minuteIndex, setMinuteIndex] = useState(0);
  const [periodIndex, setPeriodIndex] = useState(0);

  async function loadData() {
    try {
      const data = await getPublicPrayers();
      setPrayers(data.results || data);
    } catch (error) {
      console.log("Erro ao carregar pedidos públicos", error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  useFocusEffect(useCallback(() => { loadData(); }, []));

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    loadData();
  }, []);

  const openAdoptModal = (prayer) => {
    setSelectedPrayer(prayer);
    setModalVisible(true);
  };

  const handleAdopt = async () => {
    if (!selectedPrayer) return;

    try {
      setAdopting(true);
      
      // Formata a hora escolhida no modal para enviar à API
      const hour = HOURS[hourIndex].value;
      const minute = MINUTES[minuteIndex].value;
      const period = PERIODS[periodIndex].value;

      let h = hour;
      if (period === 'PM' && h !== 12) h += 12;
      if (period === 'AM' && h === 12) h = 0;
      
      const formattedTime = `${String(h).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;

      // Envia para o backend para vincular esse pedido a você
      await adoptPrayerRequest(selectedPrayer.id, { prayer_time: formattedTime });

      // Remove o pedido adotado da lista atual de públicos
      setPrayers((prev) => prev.filter((p) => p.id !== selectedPrayer.id));
      
      setModalVisible(false);
      setSelectedPrayer(null);
      
      Alert.alert(
        'Sucesso!', 
        'Pedido adotado. Ele agora aparecerá na sua lista pessoal de orações.',
        [{ text: 'Ver meus pedidos', onPress: () => navigation.navigate('Requests') }, { text: 'OK' }]
      );

    } catch (error) {
      console.log("Erro ao adotar", error);
      Alert.alert('Erro', 'Não foi possível adotar este pedido agora.');
    } finally {
      setAdopting(false);
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={[styles.safe, styles.center]}>
        <ActivityIndicator size="large" color={Colors.primary} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      {/* Header idêntico ao layout oficial */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.giftButton} activeOpacity={0.8}>
          <Ionicons name="gift" size={22} color={Colors.text} />
        </TouchableOpacity>

        <View style={styles.headerTitleContainer}>
          <Text style={styles.headerTitle}>Compartilhar</Text>
        </View>

        <TouchableOpacity 
          style={styles.avatarContainer} 
          onPress={() => navigation.navigate('UserScreen')}
        >
          <View style={styles.avatarPlaceholder}>
            <Ionicons name="person" size={24} color="#A5C8FF" />
          </View>
          <View style={styles.editBadge}>
            <Ionicons name="pencil" size={10} color={Colors.white} />
          </View>
        </TouchableOpacity>
      </View>

      <ScrollView 
        contentContainerStyle={styles.listContent} 
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        {prayers.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyText}>Nenhum pedido público no momento.</Text>
          </View>
        ) : (
          prayers.map((item) => (
            <View key={item.id} style={styles.item}>
              <View style={styles.avatar}>
                <Ionicons name="person" size={18} color={Colors.white} />
              </View>

              <View style={styles.content}>
                <Text style={styles.name}>{item.title || item.name}</Text>
                <Text style={styles.description} numberOfLines={2}>
                  {item.description}
                </Text>
              </View>

              <View style={styles.meta}>
                <Text style={styles.time}>{formatTime(item.prayer_time)}</Text>
                <TouchableOpacity
                  activeOpacity={0.7}
                  onPress={() => openAdoptModal(item)}
                  style={styles.checkbox}
                >
                  {/* Checkbox vazio simulando que não foi adotado ainda */}
                </TouchableOpacity>
              </View>
            </View>
          ))
        )}
      </ScrollView>

      {/* Modal de Adoção */}
      <Modal visible={modalVisible} transparent animationType="fade" onRequestClose={() => setModalVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            {selectedPrayer && (
              <>
                <Text style={styles.modalTitle}>
                  Gostaria de orar pelo pedido de {selectedPrayer.title || selectedPrayer.name}?
                </Text>
                <Text style={styles.modalDesc} numberOfLines={3}>
                  {selectedPrayer.description}
                </Text>

                <Text style={styles.modalSubtitle}>Selecione o horário para orar pelo pedido</Text>

                <View style={styles.pickerContainer}>
                  <View style={styles.pickerOverlay} pointerEvents="none" />
                  <View style={styles.wheel}><TimeWheel data={HOURS} selectedIndex={hourIndex} onSelect={setHourIndex} /></View>
                  <Text style={styles.separator}>:</Text>
                  <View style={styles.wheel}><TimeWheel data={MINUTES} selectedIndex={minuteIndex} onSelect={setMinuteIndex} /></View>
                  <View style={[styles.wheel, styles.periodWheel]}><TimeWheel data={PERIODS} selectedIndex={periodIndex} onSelect={setPeriodIndex} /></View>
                </View>

                <View style={styles.modalButtons}>
                  <TouchableOpacity style={styles.cancelBtn} onPress={() => setModalVisible(false)} disabled={adopting}>
                    <Text style={styles.cancelBtnText}>Cancelar</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.adoptBtn} onPress={handleAdopt} disabled={adopting}>
                    {adopting ? (
                      <ActivityIndicator size="small" color={Colors.white} />
                    ) : (
                      <Text style={styles.adoptBtnText}>Adotar pedido</Text>
                    )}
                  </TouchableOpacity>
                </View>
              </>
            )}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.background }, 
  center: { justifyContent: 'center', alignItems: 'center' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    paddingTop: 30,
    paddingBottom: 16,
  },
  headerTitleContainer: { flex: 1, alignItems: 'center' },
  headerTitle: { fontSize: 18, fontWeight: '700', color: Colors.text },
  giftButton: { 
    display: 'none',
    width: 44, 
    height: 44, 
    borderRadius: 22, 
    backgroundColor: Colors.white, 
    alignItems: 'center', 
    justifyContent: 'center', 
    shadowColor: '#000', 
    shadowOffset: { width: 0, height: 4 }, 
    shadowOpacity: 0.1, 
    shadowRadius: 6, 
    elevation: 1
  },
  avatarContainer: { 
    position: 'relative', 
    width: 44, 
    alignItems: 'flex-end', 
    justifyContent: 'center' 
  },
  avatarPlaceholder: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#EEF2FF', alignItems: 'center', justifyContent: 'center' },
  editBadge: { position: 'absolute', bottom: -2, right: -2, width: 18, height: 18, borderRadius: 9, backgroundColor: Colors.primary, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: '#F5F3FF' },
  
  listContent: { paddingHorizontal: 16, paddingBottom: 24 },
  emptyContainer: { alignItems: 'center', marginTop: 80 },
  emptyText: { color: Colors.textSecondary, fontSize: 14 },
  
  /* Layout idêntico ao RequestsScreen */
  item: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    paddingVertical: 14, 
    paddingHorizontal: 16, 
    backgroundColor: Colors.white, 
    borderBottomWidth: 1, 
    borderBottomColor: Colors.border 
  },
  avatar: { 
    width: 40, 
    height: 40, 
    borderRadius: 20, 
    backgroundColor: Colors.textMuted, 
    alignItems: 'center', 
    justifyContent: 'center', 
    marginRight: 12 
  },
  content: { flex: 1, paddingRight: 12 },
  name: { fontSize: 12, fontWeight: '700', color: Colors.text, marginBottom: 4 },
  description: { fontSize: 12, color: Colors.textSecondary, lineHeight: 16 },
  meta: { alignItems: 'flex-end', justifyContent: 'center', gap: 8 },
  time: { fontSize: 12, color: Colors.text },
  checkbox: { width: 24, height: 24, borderRadius: 6, borderWidth: 1.5, borderColor: '#D6D3D1', backgroundColor: Colors.white },
  
  /* Modal Styles */
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'center', alignItems: 'center', paddingHorizontal: 24 },
  modalContent: { width: '100%', backgroundColor: Colors.white, borderRadius: 24, padding: 24, alignItems: 'center' },
  modalTitle: { fontSize: 16, fontWeight: '600', color: Colors.text, textAlign: 'center', marginBottom: 12 },
  modalDesc: { fontSize: 12, color: Colors.textSecondary, textAlign: 'center', marginBottom: 24, lineHeight: 18 },
  modalSubtitle: { fontSize: 14, fontWeight: '500', color: Colors.text, textAlign: 'center', marginBottom: 16 },
  
  pickerContainer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', height: WHEEL_ITEM_HEIGHT * 4, width: '100%', position: 'relative', marginBottom: 24 },
  pickerOverlay: { position: 'absolute', top: WHEEL_ITEM_HEIGHT * 1.5, left: 20, right: 20, height: WHEEL_ITEM_HEIGHT, backgroundColor: 'rgba(0, 111, 253, 0.12)', borderRadius: 12, zIndex: 0 },
  wheel: { width: 70, height: WHEEL_ITEM_HEIGHT * 4, zIndex: 1 },
  periodWheel: { width: 60 },
  wheelItem: { alignItems: 'center', justifyContent: 'center' },
  wheelText: { fontSize: 24, color: Colors.textMuted, fontWeight: '400', opacity: 0.45 },
  wheelTextSelected: { color: Colors.text, fontWeight: '700', fontSize: 30, opacity: 1 },
  separator: { fontSize: 32, fontWeight: '600', color: Colors.text, marginHorizontal: 4, marginBottom: 4 },
  
  modalButtons: { flexDirection: 'row', gap: 12, width: '100%' },
  cancelBtn: { flex: 1, height: 44, borderRadius: 12, backgroundColor: Colors.surface, alignItems: 'center', justifyContent: 'center' },
  cancelBtnText: { fontSize: 14, fontWeight: '600', color: Colors.textSecondary },
  adoptBtn: { flex: 1, height: 44, borderRadius: 12, backgroundColor: Colors.primary, alignItems: 'center', justifyContent: 'center' },
  adoptBtnText: { fontSize: 14, fontWeight: '600', color: Colors.white },
});
