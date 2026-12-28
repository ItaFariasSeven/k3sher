
import React, { useCallback, useState, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  Alert,
  Modal,
  Switch,
  Animated,
  PanResponder,
  Platform
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import * as Notifications from 'expo-notifications';
import PrayerAnsweredModal from '../../components/Modal/PrayerAnsweredModal';
// import Swipeable from 'react-native-gesture-handler/ReanimatedSwipeable';
import { Colors } from '../../constants/colors';

import {
  getPrayerRequests,
  getPrayerIntercessions,
  sharePrayerRequest,
  unsharePrayerRequest,
  thankPrayerRequest,
  completePrayerIntercession,
} from '../../services/prayers';

// --------------------------------------------------
// FUNÇÕES AUXILIARES
// --------------------------------------------------

function normalizeList(data) {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.results)) return data.results;
  return [];
}

function getErrorMessage(error) {
  const data = error?.response?.data;

  if (typeof data?.detail === 'string') {
    return data.detail;
  }

  if (typeof data?.message === 'string') {
    return data.message;
  }

  if (typeof data === 'string') {
    return data;
  }

  return error?.message || 'Não foi possível concluir a operação.';
}

function formatDate(value) {
  if (!value) return '';

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return '';

  return date.toLocaleDateString('pt-BR');
}

function formatTime(value) {
  if (!value) return null;

  return String(value).slice(0, 5);
}

function getCategoryName(category) {
  const categories = {
    health: 'Saúde',
    family: 'Família',
    work: 'Trabalho',
    finance: 'Finanças',
    relationship: 'Relacionamento',
    other: 'Outros',
  };

  return categories[category] || 'Outros';
}

// --------------------------------------------------
// CANCELAMENTO DAS NOTIFICAÇÕES DOS PEDIDOS
// --------------------------------------------------

async function cancelPrayerNotification(prayerId) {
  if (Platform.OS === 'web') return;

  const scheduled =
    await Notifications.getAllScheduledNotificationsAsync();

  const notificationsToCancel = scheduled.filter(notification => {
    const scheduledPrayerId = notification.content?.data?.prayerId;

    return (
      scheduledPrayerId !== undefined &&
      scheduledPrayerId !== null &&
      String(scheduledPrayerId) === String(prayerId)
    );
  });

  await Promise.all(
    notificationsToCancel.map(notification =>
      Notifications.cancelScheduledNotificationAsync(
        notification.identifier
      )
    )
  );
}

// --------------------------------------------------
// SINCRONIZAÇÃO DAS NOTIFICAÇÕES COM OS PEDIDOS
// --------------------------------------------------

async function reconcilePrayerNotifications(requests) {
  if (Platform.OS === 'web') return;

  try {
    // Identifica todos os pedidos conhecidos pelo aplicativo.
    const requestsById = new Map(
      requests.map(item => [String(item.id), item])
    );

    const scheduled =
      await Notifications.getAllScheduledNotificationsAsync();

    const obsoleteNotifications = scheduled.filter(notification => {
      const prayerId = notification.content?.data?.prayerId;

      if (prayerId === undefined || prayerId === null) {
        return false;
      }

      const prayer = requestsById.get(String(prayerId));

      // Não cancela notificações que não conseguimos identificar.
      if (!prayer) return false;

      // Cancela somente pedidos atendidos ou com notificação desativada.
      return prayer.is_answered || !prayer.enable_notification;
    });

    await Promise.all(
      obsoleteNotifications.map(notification =>
        Notifications.cancelScheduledNotificationAsync(
          notification.identifier
        )
      )
    );
  } catch (error) {
    console.warn(
      'Não foi possível sincronizar as notificações:',
      error
    );
  }
}

// --------------------------------------------------
// COMPONENTE DE CARTÃO
// --------------------------------------------------


function PrayerCard({
  item,
  type,
  onPress,
  onSwipeAction,
  onAnswer,
}) {
  const isIntercession = type === 'intercession';
  const ACTION_WIDTH = 105;

  const actionLabel = isIntercession
    ? 'Já orei'
    : item.is_public
      ? 'Retirar'
      : 'Compartilhar';

  const actionIcon = isIntercession
    ? 'checkmark-circle-outline'
    : item.is_public
      ? 'eye-off-outline'
      : 'share-social-outline';

  const actionColor = isIntercession
    ? '#16A34A'
    : item.is_public
      ? '#DC2626'
      : Colors.primary;

  const translateX = useRef(new Animated.Value(0)).current;
  const swipeOpened = useRef(false);

  const animateCard = (value, callback) => {
    Animated.spring(translateX, {
      toValue: value,
      useNativeDriver: false,
      friction: 8,
      tension: 80,
    }).start(callback);
  };

  const panResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, gesture) => (
        Math.abs(gesture.dx) > 10 &&
        Math.abs(gesture.dx) > Math.abs(gesture.dy) * 1.2
      ),

      onPanResponderMove: (_, gesture) => {
        const startPosition = swipeOpened.current
          ? -ACTION_WIDTH
          : 0;

        const nextPosition = Math.max(
          -ACTION_WIDTH,
          Math.min(0, startPosition + gesture.dx)
        );

        translateX.setValue(nextPosition);
      },

      onPanResponderRelease: (_, gesture) => {
        const shouldOpen = swipeOpened.current
          ? gesture.dx < 35
          : gesture.dx < -45;

        swipeOpened.current = shouldOpen;

        animateCard(shouldOpen ? -ACTION_WIDTH : 0);
      },

      onPanResponderTerminate: () => {
        swipeOpened.current = false;
        animateCard(0);
      },

      onPanResponderTerminationRequest: () => false,
    })
  ).current;

  function executeAction() {
    animateCard(0, () => {
      swipeOpened.current = false;
      onSwipeAction(item);
    });
  }

  return (
    <View style={styles.swipeContainer}>
      <TouchableOpacity
        style={[
          styles.swipeAction,
          { backgroundColor: actionColor },
        ]}
        onPress={executeAction}
        activeOpacity={0.85}
      >
        <Ionicons
          name={actionIcon}
          size={25}
          color={Colors.white}
        />

        <Text style={styles.swipeActionText}>
          {actionLabel}
        </Text>
      </TouchableOpacity>

      <Animated.View
        style={[
          styles.swipeableCard,
          {
            transform: [{ translateX }],
          },
        ]}
        {...panResponder.panHandlers}
      >
        <TouchableOpacity
          style={styles.prayerCard}
          activeOpacity={isIntercession ? 1 : 0.85}
          onPress={isIntercession ? undefined : onPress}
        >
          <View style={styles.cardHeader}>
            <View style={styles.cardTitleContainer}>
              <Text style={styles.cardTitle}>
                {item.title}
              </Text>

              <Text style={styles.categoryText}>
                {getCategoryName(item.category)}
              </Text>
            </View>

            {isIntercession ? (
              <View style={styles.intercessionBadge}>
                <Ionicons
                  name="heart-outline"
                  size={13}
                  color="#15803D"
                />
                <Text style={styles.intercessionBadgeText}>
                  Intercessão
                </Text>
              </View>
            ) : item.is_public ? (
              <View style={styles.publicBadge}>
                <Ionicons
                  name="globe-outline"
                  size={13}
                  color={Colors.primary}
                />
                <Text style={styles.publicBadgeText}>
                  Compartilhado
                </Text>
              </View>
            ) : (
              <View style={styles.privateBadge}>
                <Ionicons
                  name="lock-closed-outline"
                  size={13}
                  color="#6B7280"
                />
                <Text style={styles.privateBadgeText}>
                  Privado
                </Text>
              </View>
            )}
          </View>

          <Text style={styles.cardDescription} numberOfLines={4}>
            {item.description}
          </Text>

          <View style={styles.cardFooter}>
            <View style={styles.cardFooterDetails}>
              <View style={styles.cardInfo}>
                <Ionicons
                  name="calendar-outline"
                  size={14}
                  color={Colors.textMuted}
                />
                <Text style={styles.cardInfoText}>
                  {formatDate(item.created_at)}
                </Text>
              </View>
                    
              {item.prayer_time && (
                <View style={styles.cardInfo}>
                  <Ionicons
                    name="time-outline"
                    size={14}
                    color={Colors.textMuted}
                  />
                  <Text style={styles.cardInfoText}>
                    {formatTime(item.prayer_time)}
                  </Text>
                </View>
              )}
            </View>
            
            {!isIntercession && (
              <TouchableOpacity
                activeOpacity={0.7}
                onPress={(event) => {
                  event?.stopPropagation?.();
                  onAnswer?.(item);
                }}
                style={[
                  styles.answerCheckbox,
                  item.is_answered && styles.answerCheckboxActive,
                ]}
                accessibilityRole="checkbox"
                accessibilityLabel="Registrar pedido como atendido"
              >
                {item.is_answered && (
                  <Ionicons
                    name="checkmark"
                    size={18}
                    color={Colors.white}
                  />
                )}
              </TouchableOpacity>
            )}
          </View>

          {isIntercession && item.author_display && (
            <View style={styles.authorContainer}>
              <Ionicons
                name="person-outline"
                size={14}
                color={Colors.textSecondary}
              />
              <Text style={styles.authorText}>
                Pedido de: {item.author_display}
              </Text>
            </View>
          )}

          <View style={styles.cardHint}>
            <Ionicons
              name="chevron-back"
              size={15}
              color={Colors.textMuted}
            />
            <Text style={styles.cardHintText}>
              Deslize para a esquerda para ver ações
            </Text>
          </View>
        </TouchableOpacity>
      </Animated.View>
    </View>
  );
}


// --------------------------------------------------
// TELA PRINCIPAL
// --------------------------------------------------

export default function RequestsScreen({ navigation }) {
  const [myRequests, setMyRequests] = useState([]);
  const [intercessions, setIntercessions] = useState([]);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [requestError, setRequestError] = useState('');
  const [intercessionError, setIntercessionError] = useState('');

  const [shareModalVisible, setShareModalVisible] = useState(false);
  const [shareAnonymous, setShareAnonymous] = useState(false);
  const [selectedPrayer, setSelectedPrayer] = useState(null);

  const [answerModalVisible, setAnswerModalVisible] = useState(false);
  const [prayerToAnswer, setPrayerToAnswer] = useState(null);

  const [actionLoading, setActionLoading] = useState(false);

  const hasLoaded = useRef(false);

  // ------------------------------------------------
  // CARREGAMENTO INDEPENDENTE DAS DUAS LISTAS
  // ------------------------------------------------

  const loadData = useCallback(async (isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true);
    } else if (!hasLoaded.current) {
      setLoading(true);
    }

    const results = await Promise.allSettled([
      getPrayerRequests(),
      getPrayerIntercessions(),
    ]);

    // Pedidos pessoais
    if (results[0].status === 'fulfilled') {
      const data = normalizeList(results[0].value);

      const activeRequests = data.filter(
        item => !item.is_answered
      );
    
      setMyRequests(activeRequests);
      setRequestError('');
    
      // Remove lembretes de pedidos atendidos ou desativados.
      void reconcilePrayerNotifications(data);
    } else {
      setRequestError(
        getErrorMessage(results[0].reason)
      );
    }

    // Intercessões
    if (results[1].status === 'fulfilled') {
      const data = normalizeList(results[1].value);

      setIntercessions(data);
      setIntercessionError('');
    } else {
      setIntercessionError(
        getErrorMessage(results[1].reason)
      );
    }

    hasLoaded.current = true;
    setLoading(false);
    setRefreshing(false);
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  // ------------------------------------------------
  // ABRIR COMPARTILHAMENTO
  // ------------------------------------------------

  function handleOpenShare(prayer) {
    if (prayer.is_private) {
      Alert.alert(
        'Pedido privado',
        'Este pedido está marcado como privado e não pode ser compartilhado.'
      );
      return;
    }

    setSelectedPrayer(prayer);
    setShareAnonymous(false);
    setShareModalVisible(true);
  }

  // ------------------------------------------------
  // COMPARTILHAR PEDIDO
  // ------------------------------------------------

  async function handleConfirmShare() {
    if (!selectedPrayer || actionLoading) return;

    try {
      setActionLoading(true);

      await sharePrayerRequest(
        selectedPrayer.id,
        shareAnonymous
      );

      setMyRequests(previous =>
        previous.map(item =>
          item.id === selectedPrayer.id
            ? {
                ...item,
                is_public: true,
                is_anonymous: shareAnonymous,
              }
            : item
        )
      );

      setShareModalVisible(false);
      setSelectedPrayer(null);

      Alert.alert(
        'Pedido compartilhado',
        shareAnonymous
          ? 'Seu pedido foi compartilhado anonimamente.'
          : 'Seu pedido foi compartilhado com sua identificação.'
      );
    } catch (error) {
      Alert.alert(
        'Não foi possível compartilhar',
        getErrorMessage(error)
      );
    } finally {
      setActionLoading(false);
    }
  }

  // ------------------------------------------------
  // RETIRAR PEDIDO DO COMPARTILHAMENTO
  // ------------------------------------------------

  function handleUnshare(prayer) {
    Alert.alert(
      'Retirar compartilhamento',
      'Esse pedido deixará de aparecer na área de compartilhamento. Deseja continuar?',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Retirar',
          style: 'destructive',
          onPress: async () => {
            try {
              setActionLoading(true);

              await unsharePrayerRequest(prayer.id);

              setMyRequests(previous =>
                previous.map(item =>
                  item.id === prayer.id
                    ? {
                        ...item,
                        is_public: false,
                        is_anonymous: false,
                      }
                    : item
                )
              );

              Alert.alert(
                'Compartilhamento retirado',
                'Seu pedido voltou a ficar disponível apenas na sua lista pessoal.'
              );
            } catch (error) {
              Alert.alert(
                'Erro',
                getErrorMessage(error)
              );
            } finally {
              setActionLoading(false);
            }
          },
        },
      ]
    );
  }

  // ------------------------------------------------
  // AÇÕES DOS PEDIDOS PESSOAIS
  // ------------------------------------------------

  function handleMyRequestSwipe(prayer) {
    if (prayer.is_public) {
      handleUnshare(prayer);
    } else {
      handleOpenShare(prayer);
    }
  }

  function handleEditPrayer(prayer) {
    navigation.navigate('AddPrayerRequest', {
      prayer,
    });
  }

  function handleAddPrayer() {
    navigation.navigate('AddPrayerRequest');
  }

  // --------------------------------------------------
// ABRIR MODAL DE AGRADECIMENTO
// --------------------------------------------------

function handleAnswerPrayer(prayer) {
  setPrayerToAnswer(prayer);
  setAnswerModalVisible(true);
}

// --------------------------------------------------
// CONFIRMAR PEDIDO ATENDIDO E CANCELAR NOTIFICAÇÃO
// --------------------------------------------------

async function handleThank() {
  if (!prayerToAnswer || actionLoading) return;

  const prayer = prayerToAnswer;

  try {
    setActionLoading(true);

    // Primeiro registra o agradecimento no backend.
    await thankPrayerRequest(prayer.id);

    // O backend confirmou. Agora cancelamos o lembrete local.
    try {
      await cancelPrayerNotification(prayer.id);
    } catch (notificationError) {
      console.warn(
        'O agradecimento foi registrado, mas não foi possível cancelar a notificação:',
        notificationError
      );
    }

    // Remove o pedido da lista de pendentes.
    setMyRequests(previous =>
      previous.filter(item => item.id !== prayer.id)
    );

    // Fecha e limpa o modal.
    setAnswerModalVisible(false);
    setPrayerToAnswer(null);

    // Abre a tela de agradecimentos.
    setTimeout(() => {
      navigation.navigate('Thanks');
    }, 200);

  } catch (error) {
    Alert.alert(
      'Não foi possível concluir',
      getErrorMessage(error)
    );
  } finally {
    setActionLoading(false);
  }
}

  // ------------------------------------------------
  // CONCLUIR INTERCESSÃO
  // ------------------------------------------------

  function handleIntercessionSwipe(intercession) {
    Alert.alert(
      'Concluir intercessão',
      'Você já orou por este pedido e deseja registrar essa conclusão?',
      [
        { text: 'Ainda não', style: 'cancel' },
        {
          text: 'Sim, já orei',
          onPress: async () => {
            try {
              setActionLoading(true);

              // IMPORTANTE:
              // Aqui usamos o ID da intercessão,
              // e não o ID do pedido original.

              await completePrayerIntercession(intercession.id);

              setIntercessions(previous =>
                previous.filter(item => item.id !== intercession.id)
              );

              Alert.alert(
                'Intercessão concluída',
                'Obrigado por dedicar suas orações a esse pedido. O registro foi enviado ao seu histórico.'
              );
            } catch (error) {
              Alert.alert(
                'Não foi possível concluir',
                getErrorMessage(error)
              );
            } finally {
              setActionLoading(false);
            }
          },
        },
      ]
    );
  }

  // ------------------------------------------------
  // MODAL DE COMPARTILHAMENTO
  // ------------------------------------------------

  function renderShareModal() {
    return (
      <Modal
        visible={shareModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!actionLoading) {
            setShareModalVisible(false);
          }
        }}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <View style={styles.modalIcon}>
              <Ionicons
                name="share-social-outline"
                size={30}
                color={Colors.primary}
              />
            </View>

            <Text style={styles.modalTitle}>
              Compartilhar pedido
            </Text>

            <Text style={styles.modalDescription}>
              Seu pedido ficará disponível para que outras pessoas possam interceder por você.
            </Text>

            <View style={styles.anonymousOption}>
              <View style={styles.anonymousTextContainer}>
                <Text style={styles.anonymousTitle}>
                  Compartilhar anonimamente
                </Text>

                <Text style={styles.anonymousDescription}>
                  Seu nome não será exibido para outras pessoas.
                </Text>
              </View>

              <Switch
                value={shareAnonymous}
                onValueChange={setShareAnonymous}
                trackColor={{
                  false: '#D1D5DB',
                  true: Colors.primary,
                }}
                thumbColor={Colors.white}
                disabled={actionLoading}
              />
            </View>

            <TouchableOpacity
              style={[
                styles.primaryButton,
                actionLoading && styles.disabledButton,
              ]}
              onPress={handleConfirmShare}
              disabled={actionLoading}
            >
              {actionLoading ? (
                <ActivityIndicator color={Colors.white} />
              ) : (
                <Text style={styles.primaryButtonText}>
                  Confirmar compartilhamento
                </Text>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.cancelButton}
              onPress={() => {
                setShareModalVisible(false);
                setSelectedPrayer(null);
              }}
              disabled={actionLoading}
            >
              <Text style={styles.cancelButtonText}>
                Cancelar
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    );
  }

  // ------------------------------------------------
  // RENDERIZAÇÃO
  // ------------------------------------------------

  if (loading) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator
            size="large"
            color={Colors.primary}
          />
          <Text style={styles.loadingText}>
            Carregando seus pedidos...
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>
            Pedidos
          </Text>
        </View>

        <TouchableOpacity
          style={styles.addButton}
          onPress={handleAddPrayer}
          activeOpacity={0.8}
        >
          <Ionicons
            name="add"
            size={25}
            color={Colors.white}
          />
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadData(true)}
            colors={[Colors.primary]}
            tintColor={Colors.primary}
          />
        }
      >
        {/* MEUS PEDIDOS */}

        {/* <View style={styles.sectionHeader}>
          <View style={styles.sectionTitleContainer}>
            <Ionicons
              name="person-outline"
              size={20}
              color={Colors.primary}
            />
            <Text style={styles.sectionTitle}>
              Meus pedidos
            </Text>
          </View>

          <Text style={styles.countBadge}>
            {myRequests.length}
          </Text>
        </View> */}

        {requestError ? (
          <View style={styles.errorContainer}>
            <Ionicons
              name="alert-circle-outline"
              size={20}
              color="#DC2626"
            />
            <Text style={styles.errorText}>
              Não foi possível carregar seus pedidos: {requestError}
            </Text>

            <TouchableOpacity onPress={() => loadData()}>
              <Text style={styles.retryText}>Tentar novamente</Text>
            </TouchableOpacity>
          </View>
        ) : myRequests.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Ionicons
              name="chatbubble-ellipses-outline"
              size={38}
              color={Colors.textMuted}
            />

            <Text style={styles.emptyTitle}>
              Nenhum pedido registrado
            </Text>

            <Text style={styles.emptyDescription}>
              Quando você criar um pedido de oração, ele aparecerá aqui.
            </Text>

            <TouchableOpacity
              style={styles.emptyButton}
              onPress={handleAddPrayer}
            >
              <Text style={styles.emptyButtonText}>
                Criar meu primeiro pedido
              </Text>
            </TouchableOpacity>
          </View>
        ) : (
          myRequests.map(prayer => (
            <PrayerCard
              key={`request-${prayer.id}`}
              item={prayer}
              type="request"
              onPress={() => handleEditPrayer(prayer)}
              onSwipeAction={handleMyRequestSwipe}
              onAnswer={handleAnswerPrayer}
            />
          ))
        )}

        {/* INTERCESSÕES */}

        {/* <View style={[styles.sectionHeader, styles.secondSection]}>
          <View style={styles.sectionTitleContainer}>
            <Ionicons
              name="heart-outline"
              size={20}
              color="#16A34A"
            />
            <Text style={styles.sectionTitle}>
              Intercessões
            </Text>
          </View>

          <Text style={styles.countBadge}>
            {intercessions.length}
          </Text>
        </View> */}

        <Text style={styles.sectionDescription}>
          Pedidos de outras pessoas pelos quais você decidiu orar.
        </Text>

        {intercessionError ? (
          <View style={styles.errorContainer}>
            <Ionicons
              name="alert-circle-outline"
              size={20}
              color="#DC2626"
            />
            <Text style={styles.errorText}>
              Não foi possível carregar as intercessões: {intercessionError}
            </Text>

            <TouchableOpacity onPress={() => loadData()}>
              <Text style={styles.retryText}>Tentar novamente</Text>
            </TouchableOpacity>
          </View>
        ) : intercessions.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Ionicons
              name="heart-outline"
              size={38}
              color={Colors.textMuted}
            />

            <Text style={styles.emptyTitle}>
              Nenhuma intercessão pendente
            </Text>

            <Text style={styles.emptyDescription}>
              Quando você assumir um pedido na área de compartilhamento, ele aparecerá aqui.
            </Text>
          </View>
        ) : (
          intercessions.map(intercession => (
            <PrayerCard
              key={`intercession-${intercession.id}`}
              item={intercession}
              type="intercession"
              onSwipeAction={handleIntercessionSwipe}
            />
          ))
        )}

        <View style={styles.bottomSpacing} />
      </ScrollView>

      {/* Modal original de confirmação do agradecimento */}
      <PrayerAnsweredModal
        visible={answerModalVisible}
        prayer={prayerToAnswer}
        onClose={() => {
          if (actionLoading) return;
        
          setAnswerModalVisible(false);
          setPrayerToAnswer(null);
        }}
        onThank={handleThank}
      />

      {/* Modal de compartilhamento */}
      {renderShareModal()}

      {actionLoading && (
        <View style={styles.actionLoadingOverlay}>
          <ActivityIndicator
            size="large"
            color={Colors.primary}
          />
        </View>
      )}
    </SafeAreaView>
  );
}

// --------------------------------------------------
// ESTILOS
// --------------------------------------------------

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.background,
  },

  header: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingTop: 24,
    paddingBottom: 20,
  },

  headerTitle: {
    textAlign: 'center',
    fontSize: 24,
    fontWeight: '700',
    color: Colors.text,
    justifyContent: 'center'
  },

  addButton: {
    position: 'absolute',
    right: 20,
    width: 45,
    height: 45,
    borderRadius: 14,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },

  scrollView: {
    flex: 1,
  },

  scrollContent: {
    paddingHorizontal: 18,
    paddingTop: 5,
  },

  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
    marginBottom: 14,
  },

  sectionTitleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },

  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: Colors.text,
    display: 'none'
  },

  countBadge: {
    position: 'absolute',
    right: 10,
    minWidth: 27,
    height: 27,
    paddingHorizontal: 8,
    borderRadius: 14,
    backgroundColor: '#EFF6FF',
    color: Colors.primary,
    textAlign: 'center',
    textAlignVertical: 'center',
    fontSize: 13,
    fontWeight: '700',
    overflow: 'hidden',
  },

  secondSection: {
    marginTop: 30,
  },

  sectionDescription: {
    fontSize: 13,
    color: Colors.textSecondary,
    marginTop: -7,
    marginBottom: 14,
  },

  prayerCard: {
    backgroundColor: Colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 16,
    marginBottom: 13,
  },

  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 8,
  },

  cardTitleContainer: {
    flex: 1,
  },

  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.text,
  },

  categoryText: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: 5,
  },

  privateBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#F3F4F6',
    borderRadius: 20,
    paddingHorizontal: 9,
    paddingVertical: 6,
  },

  privateBadgeText: {
    fontSize: 10,
    fontWeight: '600',
    color: '#6B7280',
  },

  publicBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#DBEAFE',
    borderRadius: 20,
    paddingHorizontal: 9,
    paddingVertical: 6,
  },

  publicBadgeText: {
    fontSize: 10,
    fontWeight: '600',
    color: Colors.primary,
  },

  intercessionBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#DCFCE7',
    borderRadius: 20,
    paddingHorizontal: 9,
    paddingVertical: 6,
  },

  intercessionBadgeText: {
    fontSize: 10,
    fontWeight: '600',
    color: '#15803D',
  },

  cardDescription: {
    fontSize: 14,
    lineHeight: 21,
    color: Colors.textSecondary,
    marginTop: 13,
  },

  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 15,
  },

  cardFooterDetails: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 18,
    flex: 1,
  },

  answerCheckbox: {
    width: 26,
    height: 26,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: '#D6D3D1',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.white,
  },

  answerCheckboxActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },

  cardInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },

  cardInfoText: {
    fontSize: 12,
    color: Colors.textMuted,
  },

  authorContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 13,
    paddingTop: 11,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },

  authorText: {
    fontSize: 12,
    color: Colors.textSecondary,
  },

  cardHint: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    marginTop: 12,
  },

  cardHintText: {
    fontSize: 10,
    color: Colors.textMuted,
  },

  swipeAction: {
    position: 'absolute',
    right: 0,
    top: 0,
    bottom: 0,
    width: 105,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 7,
  },

  swipeActionText: {
    color: Colors.white,
    fontSize: 12,
    fontWeight: '700',
  },

  swipeContainer: {
  position: 'relative',
  overflow: 'hidden',
  borderRadius: 16,
  marginBottom: 13,
  },

  swipeableCard: {
    width: '100%',
    zIndex: 1,
  },

  emptyContainer: {
    backgroundColor: Colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 25,
    alignItems: 'center',
    marginBottom: 12,
  },

  emptyTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.text,
    marginTop: 12,
    textAlign: 'center',
  },

  emptyDescription: {
    fontSize: 13,
    lineHeight: 20,
    color: Colors.textSecondary,
    textAlign: 'center',
    marginTop: 7,
  },

  emptyButton: {
    backgroundColor: Colors.primary,
    borderRadius: 10,
    paddingHorizontal: 18,
    paddingVertical: 11,
    marginTop: 17,
  },

  emptyButtonText: {
    color: Colors.white,
    fontSize: 13,
    fontWeight: '600',
  },

  errorContainer: {
    backgroundColor: '#FEF2F2',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#FECACA',
    padding: 15,
    marginBottom: 15,
  },

  errorText: {
    color: '#991B1B',
    fontSize: 13,
    lineHeight: 19,
    marginTop: 7,
  },

  retryText: {
    color: Colors.primary,
    fontWeight: '700',
    fontSize: 13,
    marginTop: 10,
  },

  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },

  loadingText: {
    color: Colors.textSecondary,
    marginTop: 12,
    fontSize: 14,
  },

  bottomSpacing: {
    height: 35,
  },

  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.50)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 22,
  },

  modalContainer: {
    width: '100%',
    maxWidth: 400,
    backgroundColor: Colors.white,
    borderRadius: 20,
    padding: 23,
    alignItems: 'center',
  },

  modalIcon: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: '#EFF6FF',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 14,
  },

  modalTitle: {
    fontSize: 19,
    fontWeight: '700',
    color: Colors.text,
  },

  modalDescription: {
    fontSize: 13,
    lineHeight: 20,
    textAlign: 'center',
    color: Colors.textSecondary,
    marginTop: 9,
  },

  anonymousOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    backgroundColor: Colors.surface,
    borderRadius: 13,
    padding: 14,
    marginTop: 22,
    marginBottom: 20,
  },

  anonymousTextContainer: {
    flex: 1,
    paddingRight: 10,
  },

  anonymousTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.text,
  },

  anonymousDescription: {
    fontSize: 11,
    lineHeight: 16,
    color: Colors.textSecondary,
    marginTop: 5,
  },

  primaryButton: {
    width: '100%',
    backgroundColor: Colors.primary,
    borderRadius: 12,
    paddingVertical: 15,
    alignItems: 'center',
  },

  primaryButtonText: {
    color: Colors.white,
    fontSize: 14,
    fontWeight: '700',
  },

  disabledButton: {
    opacity: 0.6,
  },

  cancelButton: {
    paddingVertical: 13,
    marginTop: 5,
  },

  cancelButtonText: {
    color: Colors.textSecondary,
    fontSize: 14,
    fontWeight: '600',
  },

  actionLoadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(255,255,255,0.35)',
    justifyContent: 'center',
    alignItems: 'center',
  },
});
