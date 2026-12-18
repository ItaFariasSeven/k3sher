import React, { useState, useRef, useEffect } from 'react';
import { View, Text, TextInput, TouchableOpacity, FlatList, KeyboardAvoidingView, Platform, StyleSheet, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '../../constants/colors';
import { getGroupMessages, sendGroupMessage } from '../../services/groups';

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
    }
  }, [group?.id]);

  const loadMessages = async () => {
    try {
      const data = await getGroupMessages(group.id);
      // Considerando que o backend devolve uma lista ou { results: [] }
      setMessages(data.results || data);
      
      // Rola para o final quando carregar a lista
      setTimeout(() => {
        flatListRef.current?.scrollToEnd({ animated: false });
      }, 300);
    } catch (error) {
      console.log('Erro ao carregar mensagens:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSendMessage = async () => {
    if (!message.trim() || sending) return;
    
    const textToSend = message.trim();
    setMessage(''); // Limpa o input instantaneamente para boa UX
    setSending(true);

    try {
      const novaMensagem = await sendGroupMessage(group.id, textToSend);
      setMessages((prev) => [...prev, novaMensagem]);
      
      setTimeout(() => {
        flatListRef.current?.scrollToEnd({ animated: true });
      }, 100);
    } catch (error) {
      console.log('Erro ao enviar mensagem:', error);
      // Se falhar, devolve o texto para o usuário não perder o que digitou
      setMessage(textToSend);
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
          <TouchableOpacity 
            style={styles.headerIcon} 
            onPress={() => navigation.navigate('GroupSettingsScreen', { groupId: group.id })}
          >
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
            keyExtractor={(item, index) => item.id ? String(item.id) : String(index)}
            contentContainerStyle={styles.chatList}
            onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: true })}
            renderItem={({ item }) => {
              // Verifica se a mensagem é do usuário atual (backend precisa retornar is_me = true ou comparar IDs)
              const isMe = item.is_me === true || item.sender === 'me';
              return (
                <View style={[styles.messageWrapper, isMe ? styles.messageWrapperRight : styles.messageWrapperLeft]}>
                  <View style={[styles.messageBubble, isMe ? styles.messageBubbleMe : styles.messageBubbleOther]}>
                    {!isMe && <Text style={styles.messageAuthor}>{item.author_name || item.author}</Text>}
                    <Text style={[styles.messageText, isMe ? styles.messageTextMe : styles.messageTextOther]}>
                      {item.text}
                    </Text>
                    <Text style={[styles.messageTime, isMe ? styles.messageTimeMe : styles.messageTimeOther]}>
                      {formatTime(item.created_at || item.time)}
                    </Text>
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
  messageTimeMe: { color: 'rgba(255,255,255,0.7)', fontSize: 10, alignSelf: 'flex-end', marginTop: 4 },
  messageTimeOther: { color: '#9CA3AF', fontSize: 10, alignSelf: 'flex-end', marginTop: 4 },
  inputArea: { flexDirection: 'row', alignItems: 'flex-end', padding: 12, backgroundColor: Colors.white, borderTopWidth: 1, borderTopColor: '#F3F4F6', gap: 8 },
  chatInput: { flex: 1, backgroundColor: '#F5F3FF', borderRadius: 20, minHeight: 40, maxHeight: 100, paddingHorizontal: 16, paddingTop: 10, paddingBottom: 10, color: '#1F2937' },
  sendButton: { width: 40, height: 40, borderRadius: 20, backgroundColor: Colors.primary, alignItems: 'center', justifyContent: 'center', marginBottom: 2 },
});
