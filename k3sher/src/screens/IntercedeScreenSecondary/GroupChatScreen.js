import React, { useState, useRef, useEffect } from 'react';
import { View, Text, TextInput, TouchableOpacity, FlatList, KeyboardAvoidingView, Platform, StyleSheet, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import io from 'socket.io-client';
import { Colors } from '../../constants/colors';
import { getGroupMessages, sendGroupMessage } from '../../services/groups';

const BACKEND_URL = 'https://k3sher.onrender.com'; 

export default function GroupChatScreen({ route, navigation }) {
  const { group } = route.params || { group: { id: null, name: 'Grupo', participants: 0 } };
  const [message, setMessage] = useState('');
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);

  const flatListRef = useRef(null);

  useEffect(() => {
    if (group?.id) {
      loadMessages();
      
      // Conexão Socket.IO específica para a sala do Chat
      const socket = io(BACKEND_URL, { transports: ['websocket'] });
      
      // Entra na "sala" do grupo para não receber mensagens de outros grupos
      socket.emit('join_group', { group_id: group.id });
      
      // Escuta mensagens novas em tempo real
      socket.on('nova_mensagem_grupo', (novaMensagem) => {
        // Só adiciona se a mensagem for de outra pessoa (as suas já entram na hora do envio)
        if (!novaMensagem.is_me) {
          setMessages((prev) => [novaMensagem, ...prev]);
        }
      });

      return () => {
        socket.emit('leave_group', { group_id: group.id });
        socket.disconnect();
      };
    }
  }, [group?.id]);

  const loadMessages = async () => {
    try {
      const data = await getGroupMessages(group.id);
      let list = data.results || data;
      
      // Estilo WhatsApp: Com inverted={true}, a mensagem mais nova precisa ficar no topo do array (index 0).
      // Se a sua API retorna em ordem decrescente (-created_at), não precisa fazer nada.
      // Se retorna crescente, use: list = list.reverse();
      setMessages(list);
    } catch (error) {
      console.log('Erro ao carregar mensagens:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSendMessage = async () => {
    if (!message.trim() || sending) return;
    
    const textToSend = message.trim();
    setMessage(''); // Limpa o input instantaneamente para UX rápida
    setSending(true);

    try {
      // UX do WhatsApp: Cria a mensagem temporária na tela imediatamente (Otimismo de UI)
      const tempMessage = {
        id: `temp-${Date.now()}`,
        text: textToSend,
        is_me: true,
        created_at: new Date().toISOString(),
        read: false
      };
      
      // Coloca no início da lista (índice 0)
      setMessages((prev) => [tempMessage, ...prev]);
      
      // Envia para o banco
      const novaMensagem = await sendGroupMessage(group.id, textToSend);
      
      // Substitui a mensagem temporária pela real que voltou da API (agora com ID real e status)
      setMessages((prev) => prev.map(m => m.id === tempMessage.id ? novaMensagem : m));
    } catch (error) {
      console.log('Erro ao enviar mensagem:', error);
      setMessage(textToSend); // Devolve o texto em caso de erro
      // Remove a temporária da tela
      setMessages((prev) => prev.filter(m => !m.id.toString().startsWith('temp-')));
    } finally {
      setSending(false);
    }
  };

  const formatTime = (isoString) => {
    if (!isoString) return '';
    const date = new Date(isoString);
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
        
        {/* Header do Chat */}
        <View style={styles.chatHeader}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.headerIcon}>
            <Ionicons name="arrow-back" size={24} color={Colors.text} />
          </TouchableOpacity>
          <View style={styles.chatHeaderInfo}>
            <Text style={styles.chatTitle}>{group.name}</Text>
            <Text style={styles.chatSubtitle}>{group.participants_count || group.participants || 1} participantes</Text>
          </View>
          <TouchableOpacity style={styles.headerIcon}>
            <Ionicons name="information-circle-outline" size={24} color={Colors.text} />
          </TouchableOpacity>
        </View>

        {/* Lista de Mensagens */}
        {loading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={Colors.primary} />
          </View>
        ) : (
          <FlatList
            ref={flatListRef}
            data={messages}
            inverted={true} // Isso faz as mensagens aparecerem de baixo para cima como no WhatsApp
            keyExtractor={(item, index) => item.id ? String(item.id) : String(index)}
            contentContainerStyle={styles.chatList}
            renderItem={({ item }) => {
              const isMe = item.is_me === true || item.sender === 'me';
              return (
                <View style={[styles.messageWrapper, isMe ? styles.messageWrapperRight : styles.messageWrapperLeft]}>
                  <View style={[styles.messageBubble, isMe ? styles.messageBubbleMe : styles.messageBubbleOther]}>
                    {!isMe && <Text style={styles.messageAuthor}>{item.author_name || item.author}</Text>}
                    <Text style={[styles.messageText, isMe ? styles.messageTextMe : styles.messageTextOther]}>
                      {item.text}
                    </Text>
                    <View style={styles.timeAndStatusRow}>
                      <Text style={[styles.messageTime, isMe ? styles.messageTimeMe : styles.messageTimeOther]}>
                        {formatTime(item.created_at || item.time)}
                      </Text>
                      {/* Ticks do WhatsApp (1 azul = enviado, 2 azuis = lido, etc) */}
                      {isMe && (
                        <Ionicons 
                          name={item.read ? "checkmark-done" : "checkmark"} 
                          size={14} 
                          color={item.read ? "#34B7F1" : "rgba(255,255,255,0.8)"} 
                          style={{ marginLeft: 4, marginTop: 4 }}
                        />
                      )}
                    </View>
                  </View>
                </View>
              );
            }}
          />
        )}

        {/* Área de Input */}
        <View style={styles.inputArea}>
          <TextInput
            style={styles.chatInput}
            placeholder="Digite uma mensagem..."
            placeholderTextColor="#9CA3AF"
            value={message}
            onChangeText={setMessage}
            multiline
          />
          <TouchableOpacity 
            style={[styles.sendButton, (!message.trim() || sending) && { opacity: 0.5 }]} 
            onPress={handleSendMessage}
            disabled={!message.trim() || sending}
          >
            {sending ? (
              <ActivityIndicator size="small" color={Colors.white} />
            ) : (
              <Ionicons name="send" size={18} color={Colors.white} style={{ marginLeft: 2 }} />
            )}
          </TouchableOpacity>
        </View>

      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F5F3FF' },
  chatHeader: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12, backgroundColor: Colors.white, borderBottomWidth: 1, borderBottomColor: '#F3F4F6' },
  headerIcon: { padding: 4 },
  chatHeaderInfo: { flex: 1, marginLeft: 12 },
  chatTitle: { fontSize: 16, fontWeight: '700', color: '#1F2937' },
  chatSubtitle: { fontSize: 12, color: '#6B7280' },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  chatList: { padding: 16, gap: 12 },
  messageWrapper: { flexDirection: 'row', width: '100%' },
  messageWrapperRight: { justifyContent: 'flex-end' },
  messageWrapperLeft: { justifyContent: 'flex-start' },
  messageBubble: { maxWidth: '80%', padding: 12, borderRadius: 16 },
  messageBubbleMe: { backgroundColor: Colors.primary, borderBottomRightRadius: 4 },
  messageBubbleOther: { backgroundColor: Colors.white, borderBottomLeftRadius: 4 },
  messageAuthor: { fontSize: 11, fontWeight: '600', color: Colors.primary, marginBottom: 4 },
  messageTextMe: { color: Colors.white, fontSize: 14, lineHeight: 20 },
  messageTextOther: { color: '#1F2937', fontSize: 14, lineHeight: 20 },
  timeAndStatusRow: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-end' },
  messageTimeMe: { color: 'rgba(255,255,255,0.7)', fontSize: 10, marginTop: 4 },
  messageTimeOther: { color: '#9CA3AF', fontSize: 10, marginTop: 4 },
  inputArea: { flexDirection: 'row', alignItems: 'flex-end', padding: 12, backgroundColor: Colors.white, borderTopWidth: 1, borderTopColor: '#F3F4F6', gap: 8 },
  chatInput: { flex: 1, backgroundColor: '#F5F3FF', borderRadius: 20, minHeight: 40, maxHeight: 100, paddingHorizontal: 16, paddingTop: 10, paddingBottom: 10, color: '#1F2937' },
  sendButton: { width: 40, height: 40, borderRadius: 20, backgroundColor: Colors.primary, alignItems: 'center', justifyContent: 'center', marginBottom: 2 },
});
