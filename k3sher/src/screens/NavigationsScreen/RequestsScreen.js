
import React, { useState, useCallback, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  RefreshControl,
  ActivityIndicator,
  Alert,
  Modal,
} from 'react-native';

import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { Swipeable } from 'react-native-gesture-handler';

import PrayerAnsweredModal from '../../components/Modal/PrayerAnsweredModal';
import { Colors } from '../../constants/colors';

import {
  getPrayerRequests,
  getPrayerIntercessions,
  thankPrayerRequest,
  sharePrayerRequest,
  unsharePrayerRequest,
  completePrayerIntercession,
} from '../../services/prayers';


function extractList(data) {
  if (Array.isArray(data)) return data;
  return data?.results || [];
}


function formatTime(timeString) {
  if (!timeString) return '';

  const [hours, minutes] = timeString.split(':');
  const h = parseInt(hours, 10);

  if (Number.isNaN(h)) return '';

  const ampm = h >= 12 ? 'pm' : 'am';
  const displayH = h % 12 || 12;

  return `${displayH}:${minutes || '00'} ${ampm}`;
}


// ======================================================
// CARD DE PEDIDO
// ======================================================

function PedidoItem({
  item,
  onAnswer,
  onEdit,
  onShare,
  onCompleteIntercession,
}) {
  const swipeRef = useRef(null);

  const isIntercession = item.is_intercession === true;

  const handleSwipeOpen = () => {
    swipeRef.current?.close();

    if (item.is_private) {
      Alert.alert(
        'Pedido privado',
        'Este pedido está marcado como privado e não pode ser compartilhado.'
      );
      return;
    }

    onShare(item);
  };

  const renderRightActions = () => (
    <View
      style={[
        styles.swipeAction,
        item.is_public && styles.swipeActionRemove,
      ]}
    >
      <Ionicons
        name={item.is_public ? 'eye-off-outline' : 'share-social'}
        size={24}
        color="#FFF"
      />

      <Text style={styles.swipeText}>
        {item.is_public ? 'Retirar do público' : 'Compartilhar'}
      </Text>
    </View>
  );

  const handleCheck = (event) => {
    event?.stopPropagation?.();

    if (isIntercession) {
      onCompleteIntercession(item);
    } else {
      onAnswer(item);
    }
  };

  const card = (
    <TouchableOpacity
      style={styles.item}
      activeOpacity={isIntercession ? 1 : 0.7}
      disabled={isIntercession}
      onPress={() => onEdit(item)}
    >
      <View style={styles.avatar}>
        <Ionicons name="person" size={18} color={Colors.white} />
      </View>

      <View style={styles.content}>
        <Text style={styles.name}>
          {item.title}
        </Text>

        <Text style={styles.description} numberOfLines={2}>
          {item.description}
        </Text>

        {isIntercession && (
          <Text style={styles.intercessionAuthor}>
            Pedido compartilhado por {item.author_display || 'Anônimo'}
          </Text>
        )}

        {!isIntercession && item.is_public && (
          <Text style={styles.publicLabel}>
            <Ionicons name="globe-outline" size={11} color="#2563EB" />
            {' '}Compartilhado publicamente
          </Text>
        )}
      </View>

      <View style={styles.meta}>
        <Text style={styles.time}>
          {formatTime(item.prayer_time)}
        </Text>

        <TouchableOpacity
          activeOpacity={0.7}
          onPress={handleCheck}
          style={[
            styles.checkbox,
            isIntercession && styles.intercessionCheckbox,
          ]}
        >
          <Ionicons
            name={
              isIntercession
                ? 'hand-left-outline'
                : 'checkmark'
            }
            size={isIntercession ? 15 : 18}
            color={
              isIntercession
                ? Colors.primary
                : Colors.white
            }
          />
        </TouchableOpacity>
      </View>
    </TouchableOpacity>
  );

  // Pedidos adotados não podem ser editados nem compartilhados novamente.
  if (isIntercession || item.is_private) {
    return card;
  }

  return (
    <Swipeable
      ref={swipeRef}
      renderRightActions={renderRightActions}
      onSwipeableOpen={handleSwipeOpen}
      friction={2}
      rightThreshold={40}
      overshootRight={false}
    >
      {card}
    </Swipeable>
  );
}


// ======================================================
// TELA PRINCIPAL
// ======================================================

export default function RequestsScreen({ navigation }) {
  const [pedidos, setPedidos] = useState([]);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [selected, setSelected] = useState(null);
  const [modalVisible, setModalVisible] = useState(false);

  // Modal de compartilhamento
  const [shareModalVisible, setShareModalVisible] = useState(false);
  const [prayerToShare, setPrayerToShare] = useState(null);
  const [shareAnonymous, setShareAnonymous] = useState(false);
  const [sharing, setSharing] = useState(false);

  // Modal de conclusão da intercessão
  const [intercessionModalVisible, setIntercessionModalVisible] =
    useState(false);

  const [intercessionToComplete, setIntercessionToComplete] =
    useState(null);

  const [completingIntercession, setCompletingIntercession] =
    useState(false);


  // ====================================================
  // CARREGAMENTO DOS PEDIDOS
  // ====================================================

  const loadData = useCallback(async () => {
    try {
      const [personalData, intercessionData] = await Promise.all([
        getPrayerRequests(),
        getPrayerIntercessions(),
      ]);

      const personalRequests = extractList(personalData)
        .filter(item => !item.is_answered)
        .map(item => ({
          ...item,
          is_intercession: false,
          item_key: `prayer-${item.id}`,
        }));

      const adoptedRequests = extractList(intercessionData)
        .map(item => ({
          ...item,

          // O id é o identificador da intercessão.
          // O pedido original possui outro identificador.
          is_intercession: true,
          intercession_id: item.id,
          prayer_id: item.prayer_request_id,
          item_key: `intercession-${item.id}`,
        }));

      const combined = [
        ...personalRequests,
        ...adoptedRequests,
      ].sort((a, b) => {
        return new Date(b.created_at || 0) -
          new Date(a.created_at || 0);
      });

      setPedidos(combined);

    } catch (error) {
      console.error(
        'Erro ao carregar pedidos e intercessões:',
        error.response?.data || error.message
      );

      Alert.alert(
        'Erro',
        'Não foi possível carregar seus pedidos de oração.'
      );

    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    loadData();
  }, [loadData]);


  // ====================================================
  // AGRADECIMENTO DO PEDIDO ORIGINAL
  // ====================================================

  function handleOpenAnswer(prayer) {
    setSelected(prayer);
    setModalVisible(true);
  }

  async function handleThank() {
    if (!selected) return;

    try {
      await thankPrayerRequest(selected.id);

      setPedidos(prev =>
        prev.filter(item =>
          !(
            !item.is_intercession &&
            item.id === selected.id
          )
        )
      );

      setModalVisible(false);
      setSelected(null);

      Alert.alert(
        'Agradecimento registrado!',
        'Que alegria saber que Deus respondeu sua oração.',
        [
          {
            text: 'Ver agradecimentos',
            onPress: () => navigation.navigate('Thanks'),
          },
          { text: 'OK' },
        ]
      );

    } catch (error) {
      console.error(
        'Erro ao registrar agradecimento:',
        error.response?.data || error.message
      );

      Alert.alert(
        'Erro',
        error.response?.data?.detail ||
          'Não foi possível registrar o agradecimento.'
      );
    }
  }


  // ====================================================
  // COMPARTILHAMENTO
  // ====================================================

  function handleOpenShare(prayer) {
    if (prayer.is_private) {
      Alert.alert(
        'Pedido privado',
        'Altere a privacidade do pedido antes de compartilhá-lo.'
      );
      return;
    }

    setPrayerToShare(prayer);
    setShareAnonymous(Boolean(prayer.is_anonymous));
    setShareModalVisible(true);
  }

  async function handleConfirmShare() {
    if (!prayerToShare || sharing) return;

    try {
      setSharing(true);

      const isRemoving = prayerToShare.is_public;

      if (isRemoving) {
        await unsharePrayerRequest(prayerToShare.id);
      } else {
        await sharePrayerRequest(
          prayerToShare.id,
          shareAnonymous
        );
      }

      setPedidos(prev =>
        prev.map(item => {
          if (
            item.is_intercession ||
            item.id !== prayerToShare.id
          ) {
            return item;
          }

          return {
            ...item,
            is_public: !isRemoving,
            is_anonymous: isRemoving
              ? false
              : shareAnonymous,
          };
        })
      );

      setShareModalVisible(false);
      setPrayerToShare(null);

      Alert.alert(
        'Sucesso!',
        isRemoving
          ? 'Seu pedido deixou de ser público.'
          : 'Seu pedido agora está disponível na aba Compartilhar para que outras pessoas possam interceder por ele.'
      );

    } catch (error) {
      console.error(
        'Erro ao compartilhar pedido:',
        error.response?.data || error.message
      );

      Alert.alert(
        'Erro',
        error.response?.data?.detail ||
          'Não foi possível atualizar o compartilhamento do pedido.'
      );

    } finally {
      setSharing(false);
    }
  }


  // ====================================================
  // CONCLUSÃO DA INTERCESSÃO
  // ====================================================

  function handleOpenIntercession(item) {
    setIntercessionToComplete(item);
    setIntercessionModalVisible(true);
  }

  async function handleCompleteIntercession() {
    if (!intercessionToComplete || completingIntercession) return;

    try {
      setCompletingIntercession(true);

      await completePrayerIntercession(
        intercessionToComplete.intercession_id
      );

      setPedidos(prev =>
        prev.filter(item =>
          item.item_key !== intercessionToComplete.item_key
        )
      );

      setIntercessionModalVisible(false);
      setIntercessionToComplete(null);

      Alert.alert(
        'Intercessão registrada!',
        'Sua oração foi registrada. Você pode consultar esse momento na aba Agradecimentos.',
        [
          {
            text: 'Ver agradecimentos',
            onPress: () => navigation.navigate('Thanks'),
          },
          { text: 'OK' },
        ]
      );

    } catch (error) {
      console.error(
        'Erro ao concluir intercessão:',
        error.response?.data || error.message
      );

      Alert.alert(
        'Erro',
        error.response?.data?.detail ||
          'Não foi possível registrar sua intercessão.'
      );

    } finally {
      setCompletingIntercession(false);
    }
  }


  // ====================================================
  // CARREGAMENTO
  // ====================================================

  if (loading) {
    return (
      <SafeAreaView style={[styles.safe, styles.center]}>
        <ActivityIndicator
          size="large"
          color={Colors.primary}
        />
      </SafeAreaView>
    );
  }


  // ====================================================
  // INTERFACE
  // ====================================================

  return (
    <SafeAreaView style={styles.safe}>

      <View style={styles.header}>
        <Text style={styles.headerTitle}>
          Pedidos
        </Text>

        <TouchableOpacity
          style={styles.addButton}
          onPress={() =>
            navigation.navigate('AddPrayerRequest')
          }
        >
          <Ionicons
            name="add-circle"
            size={28}
            color={Colors.primary}
          />
        </TouchableOpacity>
      </View>

      <View style={styles.searchWrapper}>
        <Ionicons
          name="search"
          size={18}
          color={Colors.textMuted}
        />

        <TextInput
          style={styles.searchInput}
          placeholder="Buscar pedidos"
          placeholderTextColor={Colors.textMuted}
        />
      </View>

      <ScrollView
        style={styles.list}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
          />
        }
      >
        {pedidos.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Ionicons
              name="heart-outline"
              size={42}
              color={Colors.textMuted}
            />

            <Text style={styles.emptyText}>
              Você ainda não possui pedidos ou intercessões.
            </Text>
          </View>
        ) : (
          pedidos.map(item => (
            <PedidoItem
              key={item.item_key}
              item={item}
              onAnswer={handleOpenAnswer}
              onEdit={prayer =>
                navigation.navigate(
                  'AddPrayerRequest',
                  { prayer }
                )
              }
              onShare={handleOpenShare}
              onCompleteIntercession={handleOpenIntercession}
            />
          ))
        )}
      </ScrollView>


      {/* ================================================
          MODAL DE AGRADECIMENTO DO PROPRIETÁRIO
      ================================================= */}

      <PrayerAnsweredModal
        visible={modalVisible}
        prayer={selected}
        onClose={() => {
          setModalVisible(false);
          setSelected(null);
        }}
        onThank={handleThank}
      />


      {/* ================================================
          MODAL DE COMPARTILHAMENTO
      ================================================= */}

      <Modal
        visible={shareModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!sharing) {
            setShareModalVisible(false);
            setPrayerToShare(null);
          }
        }}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>

            <Text style={styles.shareTitle}>
              {prayerToShare?.is_public
                ? 'Deseja retirar este pedido do compartilhamento?'
                : 'Quer tornar esse pedido público?'}
            </Text>

            {prayerToShare?.is_public ? (
              <Text style={styles.modalDescription}>
                Outras pessoas deixarão de encontrar este pedido na aba Compartilhar.
              </Text>
            ) : (
              <>
                <Text style={styles.modalDescription}>
                  Seu pedido ficará disponível para que outras pessoas possam adotá-lo e orar por ele.
                </Text>

                <TouchableOpacity
                  activeOpacity={0.8}
                  style={styles.anonymousOption}
                  onPress={() =>
                    setShareAnonymous(prev => !prev)
                  }
                >
                  <View
                    style={[
                      styles.checkSquare,
                      shareAnonymous && styles.checkSquareActive,
                    ]}
                  >
                    {shareAnonymous && (
                      <Ionicons
                        name="checkmark"
                        size={16}
                        color={Colors.white}
                      />
                    )}
                  </View>

                  <Text style={styles.anonymousText}>
                    Compartilhar como anônimo
                  </Text>
                </TouchableOpacity>
              </>
            )}

            <View style={styles.shareButtonsRow}>
              <TouchableOpacity
                style={styles.cancelShareBtn}
                disabled={sharing}
                onPress={() => {
                  setShareModalVisible(false);
                  setPrayerToShare(null);
                }}
              >
                <Text style={styles.cancelBtnText}>
                  Cancelar
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.confirmShareBtn}
                disabled={sharing}
                onPress={handleConfirmShare}
              >
                {sharing ? (
                  <ActivityIndicator color={Colors.white} />
                ) : (
                  <Text style={styles.confirmBtnText}>
                    {prayerToShare?.is_public
                      ? 'Retirar'
                      : 'Compartilhar'}
                  </Text>
                )}
              </TouchableOpacity>
            </View>

          </View>
        </View>
      </Modal>


      {/* ================================================
          MODAL DE CONCLUSÃO DA INTERCESSÃO
      ================================================= */}

      <Modal
        visible={intercessionModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!completingIntercession) {
            setIntercessionModalVisible(false);
            setIntercessionToComplete(null);
          }
        }}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>

            <View style={styles.completionIcon}>
              <Ionicons
                name="hand-left"
                size={28}
                color={Colors.primary}
              />
            </View>

            <Text style={styles.shareTitle}>
              Você já orou por este pedido?
            </Text>

            <Text style={styles.modalDescription}>
              Ao confirmar, registraremos sua intercessão no seu histórico de agradecimentos. O pedido original continuará pertencendo ao seu autor.
            </Text>

            <View style={styles.shareButtonsRow}>
              <TouchableOpacity
                style={styles.cancelShareBtn}
                disabled={completingIntercession}
                onPress={() => {
                  setIntercessionModalVisible(false);
                  setIntercessionToComplete(null);
                }}
              >
                <Text style={styles.cancelBtnText}>
                  Ainda não
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.confirmShareBtn}
                disabled={completingIntercession}
                onPress={handleCompleteIntercession}
              >
                {completingIntercession ? (
                  <ActivityIndicator color={Colors.white} />
                ) : (
                  <Text style={styles.confirmBtnText}>
                    Sim, orei
                  </Text>
                )}
              </TouchableOpacity>
            </View>

          </View>
        </View>
      </Modal>

    </SafeAreaView>
  );
}


// ======================================================
// ESTILOS
// ======================================================

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: Colors.background,
  },

  center: {
    justifyContent: 'center',
    alignItems: 'center',
  },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    paddingTop: 40,
    paddingBottom: 8,
  },

  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: Colors.text,
  },

  addButton: {
    position: 'absolute',
    right: 24,
    paddingTop: 5,
  },

  searchWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F1F5F9',
    marginHorizontal: 24,
    marginVertical: 12,
    paddingHorizontal: 16,
    height: 44,
    borderRadius: 24,
  },

  searchInput: {
    flex: 1,
    marginLeft: 12,
    fontSize: 14,
    color: Colors.text,
  },

  list: {
    flex: 1,
  },

  listContent: {
    paddingHorizontal: 16,
    paddingBottom: 16,
  },

  item: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 16,
    backgroundColor: Colors.white,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },

  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.textMuted,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },

  content: {
    flex: 1,
    paddingRight: 12,
  },

  name: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.text,
    marginBottom: 4,
  },

  description: {
    fontSize: 12,
    color: Colors.textSecondary,
    lineHeight: 16,
  },

  intercessionAuthor: {
    fontSize: 10,
    color: Colors.primary,
    marginTop: 5,
  },

  publicLabel: {
    fontSize: 10,
    color: '#2563EB',
    marginTop: 5,
  },

  meta: {
    alignItems: 'flex-end',
    justifyContent: 'center',
    gap: 8,
  },

  time: {
    fontSize: 12,
    color: Colors.text,
  },

  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: '#D6D3D1',
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },

  intercessionCheckbox: {
    backgroundColor: '#EFF6FF',
    borderColor: Colors.primary,
  },

  swipeAction: {
    backgroundColor: '#2563EB',
    justifyContent: 'center',
    alignItems: 'center',
    width: 100,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },

  swipeActionRemove: {
    backgroundColor: '#DC2626',
  },

  swipeText: {
    color: '#FFF',
    fontSize: 11,
    fontWeight: '600',
    marginTop: 4,
    textAlign: 'center',
    paddingHorizontal: 4,
  },

  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    marginTop: 100,
    gap: 12,
  },

  emptyText: {
    fontSize: 13,
    color: Colors.textSecondary,
    textAlign: 'center',
  },

  // Modais

  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },

  modalContent: {
    width: '100%',
    backgroundColor: Colors.white,
    borderRadius: 24,
    padding: 24,
    gap: 20,
  },

  shareTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.text,
    textAlign: 'center',
  },

  modalDescription: {
    fontSize: 13,
    lineHeight: 19,
    color: Colors.textSecondary,
    textAlign: 'center',
  },

  anonymousOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },

  checkSquare: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: '#D6D3D1',
    alignItems: 'center',
    justifyContent: 'center',
  },

  checkSquareActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },

  anonymousText: {
    fontSize: 12,
    color: Colors.textSecondary,
  },

  shareButtonsRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 8,
  },

  cancelShareBtn: {
    flex: 1,
    height: 44,
    borderRadius: 12,
    backgroundColor: Colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },

  cancelBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.textSecondary,
  },

  confirmShareBtn: {
    flex: 1,
    height: 44,
    borderRadius: 12,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },

  confirmBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.white,
  },

  completionIcon: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
  },
});
