
import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  FlatList,
  Modal,
} from 'react-native';

import { Ionicons } from '@expo/vector-icons';
import * as Notifications from 'expo-notifications';
import { SafeAreaView } from 'react-native-safe-area-context';

import CheckOption from '../../components/CheckOption';
import { Colors } from '../../constants/colors';
import {
  createPrayerRequest,
  updatePrayerRequest,
} from '../../services/prayers';

// --------------------------------------------------
// CONFIGURAÇÃO DAS NOTIFICAÇÕES
// --------------------------------------------------

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

// --------------------------------------------------
// CATEGORIAS DOS PEDIDOS
// Os valores correspondem aos códigos do Django.
// --------------------------------------------------

const CATEGORIES = [
  { value: 'health', label: 'Saúde', icon: 'heart-outline' },
  { value: 'family', label: 'Família', icon: 'people-outline' },
  { value: 'work', label: 'Trabalho', icon: 'briefcase-outline' },
  { value: 'finance', label: 'Finanças', icon: 'wallet-outline' },
  {
    value: 'relationship',
    label: 'Relacionamento',
    icon: 'people-circle-outline',
  },
  { value: 'other', label: 'Outros', icon: 'ellipsis-horizontal-circle-outline' },
];

// --------------------------------------------------
// CONFIGURAÇÃO DO SELETOR DE HORÁRIO
// --------------------------------------------------

const HOURS = Array.from(
  { length: 12 },
  (_, i) => ({ value: i + 1, label: String(i + 1) })
);

const MINUTES = Array.from(
  { length: 60 },
  (_, i) => ({
    value: i,
    label: i.toString().padStart(2, '0'),
  })
);

const PERIODS = [
  { value: 'AM', label: 'am' },
  { value: 'PM', label: 'pm' },
];

const WHEEL_ITEM_HEIGHT = 48;

// --------------------------------------------------
// SELETOR DE HORÁRIO
// --------------------------------------------------

function TimeWheel({ data, selectedIndex, onSelect }) {
  const flatListRef = useRef(null);

  const scrollToIndex = (index, animated = false) => {
    if (
      flatListRef.current &&
      index >= 0 &&
      index < data.length
    ) {
      flatListRef.current.scrollToOffset({
        offset: index * WHEEL_ITEM_HEIGHT,
        animated,
      });
    }
  };

  useEffect(() => {
    const timer = setTimeout(
      () => scrollToIndex(selectedIndex, false),
      100
    );

    return () => clearTimeout(timer);
  }, []);

  const onScrollEnd = (event) => {
    const y = event.nativeEvent.contentOffset.y;
    const index = Math.round(y / WHEEL_ITEM_HEIGHT);

    if (index >= 0 && index < data.length) {
      onSelect(index);
      scrollToIndex(index, true);
    }
  };

  const renderItem = ({ item, index }) => {
    const distance = Math.abs(index - selectedIndex);
    const isSelected = distance === 0;
    const isAdjacent = distance === 1;

    return (
      <TouchableOpacity
        activeOpacity={0.6}
        onPress={() => {
          onSelect(index);
          scrollToIndex(index, true);
        }}
        style={[
          styles.wheelItem,
          { height: WHEEL_ITEM_HEIGHT },
        ]}
      >
        <Text
          style={[
            styles.wheelText,
            isAdjacent && styles.wheelTextAdjacent,
            isSelected && styles.wheelTextSelected,
          ]}
        >
          {item.label}
        </Text>
      </TouchableOpacity>
    );
  };

  return (
    <FlatList
      ref={flatListRef}
      data={data}
      nestedScrollEnabled={true}
      keyExtractor={(item) => String(item.value)}
      showsVerticalScrollIndicator={false}
      snapToInterval={WHEEL_ITEM_HEIGHT}
      decelerationRate="fast"
      onMomentumScrollEnd={onScrollEnd}
      getItemLayout={(_, index) => ({
        length: WHEEL_ITEM_HEIGHT,
        offset: WHEEL_ITEM_HEIGHT * index,
        index,
      })}
      contentContainerStyle={{
        paddingVertical: WHEEL_ITEM_HEIGHT * 2,
      }}
      renderItem={renderItem}
    />
  );
}

// --------------------------------------------------
// TELA DE CRIAÇÃO E EDIÇÃO
// --------------------------------------------------

export default function AddPrayerRequestScreen({
  route,
  navigation,
}) {
  // Identifica se estamos criando ou editando.
  const prayer = route?.params?.prayer;
  const isEditing = !!prayer;

  // ------------------------------------------------
  // HORÁRIO INICIAL
  // ------------------------------------------------

  let initialHourIndex = 5;
  let initialMinIndex = 0;
  let initialPeriodIndex = 0;

  if (isEditing && prayer.prayer_time) {
    const [hStr, mStr] = prayer.prayer_time.split(':');

    const h = parseInt(hStr, 10);
    const m = parseInt(mStr, 10);

    initialPeriodIndex = h >= 12 ? 1 : 0;

    let displayHour = h % 12;

    if (displayHour === 0) {
      displayHour = 12;
    }

    initialHourIndex = displayHour - 1;
    initialMinIndex = m;
  }

  // ------------------------------------------------
  // ESTADOS DOS CAMPOS
  // ------------------------------------------------

  const [name, setName] = useState(
    prayer ? prayer.title : ''
  );

  const [description, setDescription] = useState(
    prayer ? prayer.description : ''
  );

  // Em edição, recupera a categoria existente.
  // Em novos pedidos, exige uma escolha.
  const [category, setCategory] = useState(
    prayer ? (prayer.category || 'other') : ''
  );

  const [categoryModalVisible, setCategoryModalVisible] =
    useState(false);

  const [hourIndex, setHourIndex] = useState(initialHourIndex);
  const [minuteIndex, setMinuteIndex] = useState(initialMinIndex);
  const [periodIndex, setPeriodIndex] = useState(initialPeriodIndex);

  const [notifyEnabled, setNotifyEnabled] = useState(
    prayer ? prayer.enable_notification : true
  );

  const [committed, setCommitted] = useState(
    isEditing ? true : false
  );

  const [loading, setLoading] = useState(false);

  const selectedCategory = CATEGORIES.find(
    (item) => item.value === category
  );

  // ------------------------------------------------
  // FORMATAÇÃO DO HORÁRIO
  // ------------------------------------------------

  const hour = HOURS[hourIndex].value;
  const minute = MINUTES[minuteIndex].value;
  const period = PERIODS[periodIndex].value;

  function to24Hour() {
    let h = hour;

    if (period === 'PM' && h !== 12) {
      h += 12;
    }

    if (period === 'AM' && h === 12) {
      h = 0;
    }

    return h;
  }

  function formatBackendTime() {
    const h = to24Hour();

    return `${String(h).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
  }

  function formatDisplayTime() {
    return `${hour}:${MINUTES[minuteIndex].label} ${period.toLowerCase()}`;
  }

  // ------------------------------------------------
  // PERMISSÃO DE NOTIFICAÇÃO
  // ------------------------------------------------

  async function ensureNotificationPermission() {
    const { status: existing } =
      await Notifications.getPermissionsAsync();

    if (existing !== 'granted') {
      const { status } =
        await Notifications.requestPermissionsAsync();

      return status === 'granted';
    }

    return true;
  }

  // ------------------------------------------------
  // CANCELAMENTO DA NOTIFICAÇÃO ANTIGA
  // ------------------------------------------------

  async function cancelPrayerNotification(prayerId) {
    if (Platform.OS === 'web') return;

    try {
      const scheduled =
        await Notifications.getAllScheduledNotificationsAsync();

      for (const notification of scheduled) {
        const data = notification.content?.data;

        if (
          data &&
          String(data.prayerId) === String(prayerId)
        ) {
          await Notifications.cancelScheduledNotificationAsync(
            notification.identifier
          );
        }
      }
    } catch (error) {
      console.log(
        'Erro ao cancelar a notificação antiga:',
        error
      );
    }
  }

  // ------------------------------------------------
  // AGENDAMENTO DA NOTIFICAÇÃO
  // ------------------------------------------------

  async function schedulePrayerNotification(
    requestId,
    personName
  ) {
    if (Platform.OS === 'web' || !notifyEnabled) return;

    const granted = await ensureNotificationPermission();

    if (!granted) return;

    const h = to24Hour();

    await Notifications.scheduleNotificationAsync({
      content: {
        title: 'Hora de orar 🙏',
        body: `Não esqueça de orar por ${personName || 'este pedido'}.`,
        data: {
          prayerId: requestId,
        },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour: h,
        minute,
      },
    });
  }

  // ------------------------------------------------
  // SELEÇÃO DE CATEGORIA
  // ------------------------------------------------

  function handleSelectCategory(selectedValue) {
    setCategory(selectedValue);
    setCategoryModalVisible(false);
  }

  // ------------------------------------------------
  // SALVAR PEDIDO
  // ------------------------------------------------

  async function handleSubmit() {
    if (!name.trim() || !description.trim()) {
      Alert.alert(
        'Erro',
        'Preencha o nome e o pedido de oração.'
      );
      return;
    }

    if (!category) {
      Alert.alert(
        'Categoria obrigatória',
        'Selecione uma categoria para o seu pedido de oração.'
      );
      return;
    }

    if (!committed) {
      Alert.alert(
        'Erro',
        'Confirme seu compromisso de oração para continuar.'
      );
      return;
    }

    try {
      setLoading(true);

      const prayerTime = formatBackendTime();

      // A categoria é enviada junto com os demais dados.
      const payload = {
        title: name.trim(),
        description: description.trim(),
        category: category,
        prayer_time: prayerTime,
        enable_notification: notifyEnabled,
      };

      let notificationError = false;

      if (isEditing) {
        // ------------------------------------------
        // MODO EDIÇÃO
        // ------------------------------------------

        await updatePrayerRequest(prayer.id, payload);

        await cancelPrayerNotification(prayer.id);

        if (notifyEnabled) {
          try {
            await schedulePrayerNotification(
              prayer.id,
              name.trim()
            );
          } catch (error) {
            notificationError = true;
          }
        }

        if (Platform.OS === 'web') {
          window.alert(
            notificationError
              ? 'Pedido atualizado, mas houve uma falha no alarme.'
              : 'Pedido atualizado com sucesso!'
          );

          navigation.navigate('NavBar', {
            screen: 'Requests',
          });
        } else {
          Alert.alert(
            'Sucesso',
            notificationError
              ? 'Pedido atualizado, mas houve uma falha no alarme.'
              : 'Pedido atualizado com sucesso!',
            [
              {
                text: 'OK',
                onPress: () =>
                  navigation.navigate('NavBar', {
                    screen: 'Requests',
                  }),
              },
            ]
          );
        }
      } else {
        // ------------------------------------------
        // MODO CRIAÇÃO
        // ------------------------------------------

        const newPrayer = await createPrayerRequest(payload);

        if (notifyEnabled) {
          try {
            await schedulePrayerNotification(
              newPrayer.id,
              name.trim()
            );
          } catch (error) {
            notificationError = true;
          }
        }

        if (Platform.OS === 'web') {
          window.alert(
            notificationError
              ? 'Pedido adicionado, mas houve uma falha no alarme.'
              : 'Pedido adicionado com sucesso!'
          );

          navigation.navigate('NavBar', {
            screen: 'Requests',
          });
        } else {
          Alert.alert(
            'Sucesso',
            notificationError
              ? 'Pedido adicionado, mas houve uma falha no alarme.'
              : 'Pedido adicionado com sucesso!',
            [
              {
                text: 'OK',
                onPress: () =>
                  navigation.navigate('NavBar', {
                    screen: 'Requests',
                  }),
              },
            ]
          );
        }
      }
    } catch (error) {
      const msg =
        error.response?.data?.detail ||
        'Erro ao salvar pedido.';

      Alert.alert('Erro', msg);
    } finally {
      setLoading(false);
    }
  }

  // ------------------------------------------------
  // VALIDAÇÃO DO BOTÃO
  // ------------------------------------------------

  const canSubmit =
    committed &&
    !!category &&
    name.trim() &&
    description.trim() &&
    !loading;

  // ------------------------------------------------
  // INTERFACE
  // ------------------------------------------------

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.flex}
      >
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={true}
          nestedScrollEnabled={true}
        >

          {/* CABEÇALHO */}

          <View style={styles.header}>
            <TouchableOpacity
              onPress={() => navigation.goBack()}
              style={styles.back}
            >
              <Ionicons
                name="arrow-back"
                size={24}
                color={Colors.text}
              />
            </TouchableOpacity>

            <Text style={styles.headerTitle}>
              {isEditing ? 'Editar pedido' : 'Adicionar pedido'}
            </Text>

            <Ionicons
              name="chatbubble-ellipses-outline"
              size={24}
              color={Colors.primary}
            />
          </View>

          <View style={styles.form}>

            {/* NOME */}

            <View style={styles.field}>
              <Text style={styles.label}>Nome</Text>

              <TextInput
                style={styles.input}
                placeholder="Digite o nome"
                placeholderTextColor={Colors.textMuted}
                value={name}
                onChangeText={setName}
              />
            </View>

            {/* DESCRIÇÃO */}

            <View style={styles.field}>
              <Text style={styles.label}>
                Pedido de oração
              </Text>

              <View style={styles.bubble}>
                <TextInput
                  style={styles.bubbleInput}
                  placeholder="Escreva o pedido de oração..."
                  placeholderTextColor={Colors.textMuted}
                  value={description}
                  onChangeText={setDescription}
                  multiline
                  numberOfLines={4}
                  textAlignVertical="top"
                />
              </View>
            </View>

            {/* CATEGORIA */}

            <View style={styles.field}>
              <Text style={styles.label}>
                Categoria do pedido
              </Text>

              <TouchableOpacity
                style={styles.categorySelector}
                onPress={() => setCategoryModalVisible(true)}
                activeOpacity={0.75}
              >
                <View style={styles.categorySelectorContent}>
                  <Ionicons
                    name={selectedCategory?.icon || 'list-outline'}
                    size={20}
                    color={selectedCategory ? Colors.primary : Colors.textMuted}
                  />

                  <Text
                    style={[
                      styles.categorySelectorText,
                      !selectedCategory && styles.categoryPlaceholder,
                    ]}
                  >
                    {selectedCategory
                      ? selectedCategory.label
                      : 'Selecione uma categoria'}
                  </Text>
                </View>

                <Ionicons
                  name="chevron-down"
                  size={20}
                  color={Colors.textSecondary}
                />
              </TouchableOpacity>
            </View>

            {/* HORÁRIO */}

            <View style={styles.timeSection}>
              <Text style={styles.label}>
                Adicionar Horário de oração por esse pedido
              </Text>

              <View style={styles.pickerContainer}>
                <View
                  style={styles.pickerOverlay}
                  pointerEvents="none"
                />

                <View style={styles.wheel}>
                  <TimeWheel
                    data={HOURS}
                    selectedIndex={hourIndex}
                    onSelect={setHourIndex}
                  />
                </View>

                <Text style={styles.separator}>:</Text>

                <View style={styles.wheel}>
                  <TimeWheel
                    data={MINUTES}
                    selectedIndex={minuteIndex}
                    onSelect={setMinuteIndex}
                  />
                </View>

                <View style={[styles.wheel, styles.periodWheel]}>
                  <TimeWheel
                    data={PERIODS}
                    selectedIndex={periodIndex}
                    onSelect={setPeriodIndex}
                  />
                </View>
              </View>

              <Text style={styles.displayTime}>
                {formatDisplayTime()}
              </Text>
            </View>

            {/* OPÇÕES */}

            <View style={styles.options}>
              <CheckOption
                label="Ativar Notificação"
                checked={notifyEnabled}
                onToggle={() =>
                  setNotifyEnabled(!notifyEnabled)
                }
              />

              <CheckOption
                label="Confirmo que vou me comprometer a orar por esse pedido"
                checked={committed}
                onToggle={() =>
                  setCommitted(!committed)
                }
              />
            </View>
          </View>

          {/* BOTÃO DE SALVAR */}

          <TouchableOpacity
            activeOpacity={canSubmit ? 0.85 : 1}
            onPress={handleSubmit}
            disabled={!canSubmit}
            style={[
              styles.button,
              canSubmit && styles.buttonActive,
            ]}
          >
            <Text
              style={[
                styles.buttonText,
                canSubmit && styles.buttonTextActive,
              ]}
            >
              {loading
                ? 'Salvando...'
                : isEditing
                  ? 'Salvar alterações'
                  : 'Orar'}
            </Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* ------------------------------------------------
          MODAL DE SELEÇÃO DE CATEGORIA
      -------------------------------------------------- */}

      <Modal
        visible={categoryModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setCategoryModalVisible(false)}
      >
        <View style={styles.categoryModalOverlay}>
          <TouchableOpacity
            style={StyleSheet.absoluteFillObject}
            activeOpacity={1}
            onPress={() => setCategoryModalVisible(false)}
          />

          <View style={styles.categoryModalContent}>
            <View style={styles.categoryModalHeader}>
              <View>
                <Text style={styles.categoryModalTitle}>
                  Categoria do pedido
                </Text>

                <Text style={styles.categoryModalSubtitle}>
                  Selecione o assunto principal.
                </Text>
              </View>

              <TouchableOpacity
                onPress={() => setCategoryModalVisible(false)}
                style={styles.categoryCloseButton}
              >
                <Ionicons
                  name="close"
                  size={22}
                  color={Colors.textSecondary}
                />
              </TouchableOpacity>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              style={styles.categoryOptionsList}
            >
              {CATEGORIES.map((item) => {
                const isSelected = category === item.value;

                return (
                  <TouchableOpacity
                    key={item.value}
                    style={[
                      styles.categoryOption,
                      isSelected && styles.categoryOptionSelected,
                    ]}
                    onPress={() =>
                      handleSelectCategory(item.value)
                    }
                    activeOpacity={0.75}
                  >
                    <View style={styles.categoryOptionContent}>
                      <Ionicons
                        name={item.icon}
                        size={21}
                        color={
                          isSelected
                            ? Colors.primary
                            : Colors.textSecondary
                        }
                      />

                      <Text
                        style={[
                          styles.categoryOptionLabel,
                          isSelected && styles.categoryOptionLabelSelected,
                        ]}
                      >
                        {item.label}
                      </Text>
                    </View>

                    {isSelected && (
                      <Ionicons
                        name="checkmark-circle"
                        size={21}
                        color={Colors.primary}
                      />
                    )}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

// --------------------------------------------------
// ESTILOS
// --------------------------------------------------

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: Colors.background,
    ...Platform.select({
      web: { maxHeight: '100vh' },
    }),
  },

  flex: {
    flex: 1,
  },

  scroll: {
    flexGrow: 1,
    paddingHorizontal: 24,
    paddingTop: 40,
    paddingBottom: 20,
  },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 32,
  },

  back: {
    padding: 4,
  },

  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: Colors.text,
  },

  form: {
    flexGrow: 0,
  },

  field: {
    marginBottom: 20,
  },

  label: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.text,
    marginBottom: 8,
  },

  input: {
    height: 48,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: Colors.primary,
    paddingHorizontal: 16,
    fontSize: 14,
    color: Colors.text,
    backgroundColor: Colors.background,
  },

  bubble: {
    backgroundColor: '#F1F5F9',
    borderRadius: 20,
    borderTopLeftRadius: 4,
    padding: 16,
    minHeight: 80,
  },

  bubbleInput: {
    fontSize: 14,
    color: Colors.text,
    lineHeight: 20,
  },

  // Campo de categoria

  categorySelector: {
    height: 48,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: Colors.primary,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.background,
  },

  categorySelectorContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },

  categorySelectorText: {
    fontSize: 14,
    color: Colors.text,
    fontWeight: '500',
  },

  categoryPlaceholder: {
    color: Colors.textMuted,
    fontWeight: '400',
  },

  // Modal de categoria

  categoryModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },

  categoryModalContent: {
    width: '100%',
    maxWidth: 420,
    maxHeight: '80%',
    backgroundColor: Colors.white,
    borderRadius: 22,
    padding: 20,
  },

  categoryModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },

  categoryModalTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: Colors.text,
  },

  categoryModalSubtitle: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: 5,
  },

  categoryCloseButton: {
    width: 35,
    height: 35,
    borderRadius: 18,
    backgroundColor: Colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },

  categoryOptionsList: {
    flexGrow: 0,
  },

  categoryOption: {
    minHeight: 51,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    marginBottom: 9,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.white,
  },

  categoryOptionSelected: {
    borderColor: Colors.primary,
    backgroundColor: '#EFF6FF',
  },

  categoryOptionContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
  },

  categoryOptionLabel: {
    fontSize: 14,
    fontWeight: '500',
    color: Colors.text,
  },

  categoryOptionLabelSelected: {
    color: Colors.primary,
    fontWeight: '700',
  },

  // Seletor de horário

  timeSection: {
    marginBottom: 24,
    alignItems: 'center',
  },

  pickerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: WHEEL_ITEM_HEIGHT * 5,
    width: '100%',
    marginTop: 8,
    position: 'relative',
  },

  pickerOverlay: {
    position: 'absolute',
    top: WHEEL_ITEM_HEIGHT * 2,
    left: 12,
    right: 12,
    height: WHEEL_ITEM_HEIGHT,
    backgroundColor: 'rgba(0, 111, 253, 0.12)',
    borderRadius: 12,
    zIndex: 0,
  },

  wheel: {
    width: 70,
    height: WHEEL_ITEM_HEIGHT * 5,
    zIndex: 1,
  },

  periodWheel: {
    width: 60,
  },

  wheelItem: {
    alignItems: 'center',
    justifyContent: 'center',
  },

  wheelText: {
    fontSize: 26,
    color: Colors.textMuted,
    fontWeight: '400',
    opacity: 0.45,
  },

  wheelTextAdjacent: {
    opacity: 0.7,
    fontSize: 28,
  },

  wheelTextSelected: {
    color: Colors.text,
    fontWeight: '700',
    fontSize: 34,
    opacity: 1,
    textShadowColor: 'rgba(0, 0, 0, 0.15)',
    textShadowOffset: {
      width: 0,
      height: 2,
    },
    textShadowRadius: 4,
  },

  separator: {
    fontSize: 32,
    fontWeight: '600',
    color: Colors.text,
    marginHorizontal: 4,
    marginBottom: 4,
  },

  displayTime: {
    marginTop: 12,
    fontSize: 14,
    color: Colors.textSecondary,
  },

  // Opções

  options: {
    marginTop: 8,
    marginBottom: 24,
  },

  // Botão

  button: {
    height: 48,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: 20,
  },

  buttonActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },

  buttonText: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.text,
  },

  buttonTextActive: {
    color: Colors.white,
  },
});
