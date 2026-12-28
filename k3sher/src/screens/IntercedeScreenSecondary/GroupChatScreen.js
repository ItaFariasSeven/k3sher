import { useFocusEffect } from '@react-navigation/native';
import React, {
  useState,
  useRef,
  useEffect,
  useCallback,
} from 'react';

import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';

import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '../../constants/colors';

import {
  getGroupMessages,
  sendGroupMessage,
} from '../../services/groups';

// --------------------------------------------------
// FUNÇÕES AUXILIARES
// --------------------------------------------------

function extractMessages(response) {
  if (Array.isArray(response)) {
    return {
      messages: response,
      next: null,
    };
  }

  return {
    messages: Array.isArray(response?.results)
      ? response.results
      : [],
    next: response?.next || null,
  };
}

function getMessageTimestamp(message) {
  const value = message?.created_at || message?.time;

  if (!value) return 0;

  const timestamp = new Date(value).getTime();

  return Number.isNaN(timestamp) ? 0 : timestamp;
}

// Ordenação cronológica: mensagens antigas primeiro.
function compareMessages(a, b) {
  // Ordem cronológica: mais antigas primeiro.
  const difference =
    getMessageTimestamp(a) - getMessageTimestamp(b);

  if (difference !== 0) {
    return difference;
  }

  const idA = Number(a.id);
  const idB = Number(b.id);

  if (Number.isFinite(idA) && Number.isFinite(idB)) {
    return idA - idB;
  }

  return String(a.id).localeCompare(String(b.id));
}

// Junta duas listas sem duplicar mensagens.
function mergeMessages(currentMessages, incomingMessages) {
  const messagesMap = new Map();

  currentMessages.forEach(message => {
    if (message.id !== undefined && message.id !== null) {
      messagesMap.set(String(message.id), message);
    }
  });

  incomingMessages.forEach(message => {
    if (message.id !== undefined && message.id !== null) {
      messagesMap.set(String(message.id), {
        ...messagesMap.get(String(message.id)),
        ...message,
      });
    }
  });

  return Array.from(messagesMap.values()).sort(compareMessages);
}

function formatTime(value) {
  if (!value) return '';

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return '';

  return date.toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

// --------------------------------------------------
// TELA DO CHAT
// --------------------------------------------------

export default function GroupChatScreen({ route, navigation }) {
  const group = route.params?.group || {
    id: null,
    name: 'Grupo',
    participants: 0,
  };

  const groupId = group?.id;

  // ------------------------------------------------
  // ESTADOS
  // ------------------------------------------------

  const [message, setMessage] = useState('');
  const [messages, setMessages] = useState([]);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [sending, setSending] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);

  const [loadError, setLoadError] = useState('');

  // ------------------------------------------------
  // REFERÊNCIAS
  // ------------------------------------------------

  const flatListRef = useRef(null);

  const focusedRef = useRef(false);
  const sendingRef = useRef(false);

  const fetchingRef = useRef(false);
  const loadingOlderRef = useRef(false);

  const refreshRequestedRef = useRef(false);
  const fetchVersionRef = useRef(0);

  const hasMoreRef = useRef(false);
  const nextPageRef = useRef(2);

  const temporaryIdRef = useRef(0);

  // Controle da posição da conversa
  const isAtBottomRef = useRef(true);
  const isDraggingRef = useRef(false);
  const topLoadTriggeredRef = useRef(false);

  // ------------------------------------------------
  // CARREGAR MENSAGENS RECENTES
  // ------------------------------------------------

  const loadMessages = useCallback(
    async ({ silent = true } = {}) => {
      if (!groupId || !focusedRef.current) return;

      // Impede consultas simultâneas.
      // Quando necessário, uma nova consulta será agendada.
      if (fetchingRef.current) {
        refreshRequestedRef.current = true;
        return;
      }

      fetchingRef.current = true;

      const requestVersion = fetchVersionRef.current;

      if (!silent) {
        setLoading(true);
      }

      try {
        const response = await getGroupMessages(groupId, 1);

        // Ignora respostas antigas ou recebidas depois de sair do chat.
        if (
          !focusedRef.current ||
          requestVersion !== fetchVersionRef.current
        ) {
          return;
        }

        const page = extractMessages(response);

        setMessages(previous =>
          mergeMessages(previous, page.messages)
        );

        hasMoreRef.current = Boolean(page.next);

        if (page.next && nextPageRef.current < 2) {
          nextPageRef.current = 2;
        }

        setLoadError('');
      } catch (error) {
        console.log('Erro ao carregar mensagens:', error);

        if (
          focusedRef.current &&
          requestVersion === fetchVersionRef.current
        ) {
          setLoadError(
            error.response?.data?.detail ||
            'Não foi possível carregar as mensagens.'
          );
        }
      } finally {
        fetchingRef.current = false;

        if (focusedRef.current) {
          setLoading(false);
          setRefreshing(false);
        }

        // Se uma consulta foi solicitada durante outra,
        // executa uma nova após o término da anterior.
        if (
          refreshRequestedRef.current &&
          !sendingRef.current &&
          focusedRef.current
        ) {
          refreshRequestedRef.current = false;

          loadMessages({ silent: true });
        }
      }
    },
    [groupId]
  );

  // ------------------------------------------------
  // ATUALIZAÇÃO AUTOMÁTICA
  // ------------------------------------------------

  useFocusEffect(
    useCallback(() => {
      focusedRef.current = true;

      setLoading(true);
      loadMessages({ silent: false });

      // Atualiza silenciosamente a cada três segundos.
      const intervalId = setInterval(() => {
        if (!sendingRef.current) {
          loadMessages({ silent: true });
        }
      }, 3000);

      return () => {
        focusedRef.current = false;

        clearInterval(intervalId);

        // Invalida respostas de consultas que ainda estejam pendentes.
        fetchVersionRef.current += 1;
      };
    }, [loadMessages])
  );

  // ------------------------------------------------
  // ATUALIZAR MANUALMENTE
  // ------------------------------------------------

  const handleRefresh = useCallback(() => {
    setRefreshing(true);
    loadMessages({ silent: true });
  }, [loadMessages]);

  // ------------------------------------------------
  // CARREGAR MENSAGENS ANTIGAS
  // ------------------------------------------------

  const loadOlderMessages = async () => {
    if (
      !groupId ||
      !hasMoreRef.current ||
      loadingOlderRef.current ||
      !focusedRef.current
    ) {
      return;
    }

    const page = nextPageRef.current;

    loadingOlderRef.current = true;
    setLoadingOlder(true);

    try {
      const response = await getGroupMessages(groupId, page);

      if (!focusedRef.current) return;

      const result = extractMessages(response);

      setMessages(previous =>
        mergeMessages(previous, result.messages)
      );

      hasMoreRef.current = Boolean(result.next);
      nextPageRef.current = page + 1;
    } catch (error) {
      console.log(
        'Erro ao carregar mensagens anteriores:',
        error
      );
    } finally {
      loadingOlderRef.current = false;

      if (focusedRef.current) {
        setLoadingOlder(false);
      }
    }
  };

  // --------------------------------------------------
    // CONTROLE DA ROLAGEM DO CHAT
    // --------------------------------------------------

    const handleListScroll = (event) => {
      const {
        contentOffset,
        contentSize,
        layoutMeasurement,
      } = event.nativeEvent;

      const distanceFromBottom =
        contentSize.height -
        layoutMeasurement.height -
        contentOffset.y;

      isAtBottomRef.current = distanceFromBottom <= 100;

      // Permite carregar outra página quando o usuário
      // se afasta do topo e volta a subir a conversa.
      if (contentOffset.y > 100) {
        topLoadTriggeredRef.current = false;
      }

      // Carrega mensagens antigas ao chegar ao topo.
      if (
        isDraggingRef.current &&
        contentOffset.y <= 60 &&
        !topLoadTriggeredRef.current
      ) {
        topLoadTriggeredRef.current = true;
        loadOlderMessages();
      }
    };

    // Ao receber mensagens novas, permanece no final
    // somente quando o usuário já estava acompanhando o final.
    useEffect(() => {
      if (!messages.length || !isAtBottomRef.current) return;

      const timer = setTimeout(() => {
        flatListRef.current?.scrollToEnd({
          animated: false,
        });
      }, 50);

      return () => clearTimeout(timer);
    }, [messages.length]);

  // ------------------------------------------------
  // ENVIAR MENSAGEM
  // ------------------------------------------------

  const handleSendMessage = async () => {
    const textToSend = message.trim();

    if (!textToSend || sendingRef.current || !groupId) {
      return;
    }

    sendingRef.current = true;

    setSending(true);
    setMessage('');

    // Invalida uma consulta iniciada antes do envio.
    // Ela não poderá sobrescrever a mensagem temporária.
    fetchVersionRef.current += 1;

    refreshRequestedRef.current = true;

    temporaryIdRef.current += 1;

    const temporaryId =
      `temp-${Date.now()}-${temporaryIdRef.current}`;

    const temporaryMessage = {
      id: temporaryId,
      text: textToSend,
      is_me: true,
      created_at: new Date().toISOString(),
      pending: true,
    };

    // A mensagem aparece imediatamente na conversa.
    // mergeMessages posiciona a nova mensagem no final da conversa.
    setMessages(previous =>
      mergeMessages(previous, [temporaryMessage])
    );

    try {
      const savedMessage = await sendGroupMessage(
        groupId,
        textToSend
      );

      // Normaliza a resposta recebida do backend.
      const confirmedMessage = {
        ...savedMessage,
        is_me: savedMessage.is_me ?? true,
        pending: false,
      };

      if (focusedRef.current) {
        setMessages(previous => {
          const withoutTemporary = previous.filter(
            item => String(item.id) !== String(temporaryId)
          );

          return mergeMessages(
            withoutTemporary,
            [confirmedMessage]
          );
        });
      }
    } catch (error) {
      console.log('Erro ao enviar mensagem:', error);

      if (focusedRef.current) {
        // Remove somente a mensagem temporária que falhou.
        setMessages(previous =>
          previous.filter(
            item => String(item.id) !== String(temporaryId)
          )
        );

        // Preserva um texto que o usuário possa ter começado a digitar.
        setMessage(current =>
          current ? current : textToSend
        );
      }
    } finally {
      sendingRef.current = false;

      setSending(false);

      // Recarrega os dados confirmados pelo servidor.
      // Se uma consulta antiga ainda estiver terminando,
      // ela própria executará a atualização pendente.
      if (focusedRef.current) {
        if (fetchingRef.current) {
          refreshRequestedRef.current = true;
        } else {
          refreshRequestedRef.current = false;
          loadMessages({ silent: true });
        }
      }
    }
  };

  // ------------------------------------------------
  // RENDERIZAÇÃO DAS MENSAGENS
  // ------------------------------------------------

  function renderMessage({ item }) {
    const isMe = item.is_me === true;

    const messageDate = item.created_at || item.time;

    return (
      <View
        style={[
          styles.messageWrapper,
          isMe
            ? styles.messageWrapperRight
            : styles.messageWrapperLeft,
        ]}
      >
        <View
          style={[
            styles.messageBubble,
            isMe
              ? styles.messageBubbleMe
              : styles.messageBubbleOther,
          ]}
        >
          {!isMe && (
            <Text style={styles.messageAuthor}>
              {item.author_name || item.author || 'Participante'}
            </Text>
          )}

          <Text
            style={[
              styles.messageText,
              isMe
                ? styles.messageTextMe
                : styles.messageTextOther,
            ]}
          >
            {item.text}
          </Text>

          <View style={styles.timeAndStatusRow}>
            <Text
              style={[
                styles.messageTime,
                isMe
                  ? styles.messageTimeMe
                  : styles.messageTimeOther,
              ]}
            >
              {formatTime(messageDate)}
            </Text>

            {isMe && (
              <Ionicons
                name={
                  item.pending
                    ? 'time-outline'
                    : 'checkmark'
                }
                size={14}
                color={
                  item.pending
                    ? 'rgba(255,255,255,0.65)'
                    : 'rgba(255,255,255,0.85)'
                }
                style={styles.messageStatus}
              />
            )}
          </View>
        </View>
      </View>
    );
  }

  // ------------------------------------------------
  // INTERFACE
  // ------------------------------------------------

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.flex}
      >

        {/* CABEÇALHO */}

        <View style={styles.chatHeader}>
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            style={styles.headerIcon}
          >
            <Ionicons
              name="arrow-back"
              size={24}
              color={Colors.text}
            />
          </TouchableOpacity>

          <View style={styles.chatHeaderInfo}>
            <Text style={styles.chatTitle}>
              {group.name}
            </Text>

            <Text style={styles.chatSubtitle}>
              {group.participants_count ||
                group.participants ||
                1} participantes
            </Text>
          </View>

          <TouchableOpacity
            style={styles.headerIcon}
            onPress={() =>
              navigation.navigate('GroupSettingsScreen', {
                groupId: group.id,
              })
            }
          >
            <Ionicons
              name="information-circle-outline"
              size={24}
              color={Colors.text}
            />
          </TouchableOpacity>
        </View>

        {/* ERRO DE CARREGAMENTO */}

        {!!loadError && !loading && (
          <View style={styles.errorContainer}>
            <Text style={styles.errorText}>
              {loadError}
            </Text>

            <TouchableOpacity
              onPress={() => loadMessages({ silent: false })}
            >
              <Text style={styles.retryText}>
                Tentar novamente
              </Text>
            </TouchableOpacity>
          </View>
        )}

        {/* LISTA DE MENSAGENS */}

        {loading && messages.length === 0 ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator
              size="large"
              color={Colors.primary}
            />

            <Text style={styles.loadingText}>
              Carregando conversa...
            </Text>
          </View>
        ) : (
          <FlatList
              ref={flatListRef}
              data={messages}
              keyExtractor={item => String(item.id)}
              renderItem={renderMessage}
              contentContainerStyle={styles.chatList}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode={
                Platform.OS === 'ios'
                  ? 'interactive'
                  : 'on-drag'
              }
          
              onScroll={handleListScroll}
              scrollEventThrottle={16}
          
              onScrollBeginDrag={() => {
                isDraggingRef.current = true;
              }}
          
              onScrollEndDrag={() => {
                isDraggingRef.current = false;
              }}
          
              ListHeaderComponent={
                loadingOlder ? (
                  <View style={styles.loadingOlder}>
                    <ActivityIndicator
                      size="small"
                      color={Colors.primary}
                    />
                    <Text style={styles.loadingOlderText}>
                      Carregando mensagens anteriores...
                    </Text>
                  </View>
                ) : null
              }
          
              ListEmptyComponent={
                <View style={styles.emptyContainer}>
                  <Ionicons
                    name="chatbubbles-outline"
                    size={38}
                    color={Colors.textMuted}
                  />
                  <Text style={styles.emptyText}>
                    Nenhuma mensagem ainda.
                  </Text>
                  <Text style={styles.emptyDescription}>
                    Envie a primeira mensagem para o grupo.
                  </Text>
                </View>
              }
            />
        )}

        {/* ÁREA DE DIGITAÇÃO */}

        <View style={styles.inputArea}>
          <TextInput
            style={styles.chatInput}
            placeholder="Digite uma mensagem..."
            placeholderTextColor="#9CA3AF"
            value={message}
            onChangeText={setMessage}
            multiline
            maxLength={4000}
          />

          <TouchableOpacity
            style={[
              styles.sendButton,
              (!message.trim() || sending) &&
                styles.sendButtonDisabled,
            ]}
            onPress={handleSendMessage}
            disabled={!message.trim() || sending}
            activeOpacity={0.8}
          >
            {sending ? (
              <ActivityIndicator
                size="small"
                color={Colors.white}
              />
            ) : (
              <Ionicons
                name="send"
                size={18}
                color={Colors.white}
                style={{ marginLeft: 2 }}
              />
            )}
          </TouchableOpacity>
        </View>

      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

// --------------------------------------------------
// ESTILOS
// --------------------------------------------------

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: '#F5F3FF',
  },

  flex: {
    flex: 1,
  },

  chatHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: Colors.white,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },

  headerIcon: {
    padding: 4,
  },

  chatHeaderInfo: {
    flex: 1,
    marginLeft: 12,
  },

  chatTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1F2937',
  },

  chatSubtitle: {
    fontSize: 12,
    color: '#6B7280',
  },

  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },

  loadingText: {
    fontSize: 13,
    color: Colors.textSecondary,
    marginTop: 10,
  },

  chatList: {
    padding: 16,
    gap: 12,
    flexGrow: 1,
  },

  messageWrapper: {
    flexDirection: 'row',
    width: '100%',
  },

  messageWrapperRight: {
    justifyContent: 'flex-end',
  },

  messageWrapperLeft: {
    justifyContent: 'flex-start',
  },

  messageBubble: {
    maxWidth: '80%',
    padding: 12,
    borderRadius: 16,
  },

  messageBubbleMe: {
    backgroundColor: Colors.primary,
    borderBottomRightRadius: 4,
  },

  messageBubbleOther: {
    backgroundColor: Colors.white,
    borderBottomLeftRadius: 4,
  },

  messageAuthor: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.primary,
    marginBottom: 4,
  },

  messageText: {
    fontSize: 14,
    lineHeight: 20,
  },

  messageTextMe: {
    color: Colors.white,
  },

  messageTextOther: {
    color: '#1F2937',
  },

  timeAndStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-end',
  },

  messageTime: {
    fontSize: 10,
    marginTop: 4,
  },

  messageTimeMe: {
    color: 'rgba(255,255,255,0.7)',
  },

  messageTimeOther: {
    color: '#9CA3AF',
  },

  messageStatus: {
    marginLeft: 4,
    marginTop: 4,
  },

  loadingOlder: {
    paddingVertical: 15,
    alignItems: 'center',
    gap: 7,
  },

  loadingOlderText: {
    fontSize: 11,
    color: Colors.textSecondary,
  },

  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 25,
    minHeight: 180,
  },

  emptyText: {
    fontSize: 15,
    fontWeight: '600',
    color: Colors.textSecondary,
    marginTop: 12,
  },

  emptyDescription: {
    fontSize: 12,
    color: Colors.textMuted,
    marginTop: 5,
    textAlign: 'center',
  },

  errorContainer: {
    padding: 12,
    backgroundColor: '#FEF2F2',
    borderBottomWidth: 1,
    borderBottomColor: '#FECACA',
  },

  errorText: {
    fontSize: 12,
    color: '#991B1B',
  },

  retryText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.primary,
    marginTop: 6,
  },

  inputArea: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    padding: 12,
    backgroundColor: Colors.white,
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
    gap: 8,
  },

  chatInput: {
    flex: 1,
    backgroundColor: '#F5F3FF',
    borderRadius: 20,
    minHeight: 40,
    maxHeight: 100,
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 10,
    color: '#1F2937',
    fontSize: 14,
  },

  sendButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },

  sendButtonDisabled: {
    opacity: 0.5,
  },
});
