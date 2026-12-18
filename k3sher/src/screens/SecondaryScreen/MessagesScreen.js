import React, { useState, useMemo, useEffect } from 'react';
import { View, Text, FlatList, StyleSheet, Alert, ActivityIndicator, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';

// Importações dos dados e subcomponentes
import { PREDEFINED_MESSAGES } from '../../data/messages';
import FilterPills from '../../components/FilterPills';
import MessageCard from '../../components/MessageCard';

export default function MessagesScreen({ navigation }) {
  const [selectedFilter, setSelectedFilter] = useState('Todos');
  const [messages, setMessages] = useState([]);
  const [categories, setCategories] = useState(['Todos']);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadMessages();
  }, []);

  const loadMessages = async () => {
    try {
      setLoading(true);
      // Aqui, futuramente você fará a chamada da API:
      // const data = await getMessagesFromApi();
      const data = PREDEFINED_MESSAGES; 
      
      // Mapeia dinamicamente as categorias que vieram dos dados
      const dynamicCategories = ['Todos', ...new Set(data.map(m => m.category))];
      
      setMessages(data);
      setCategories(dynamicCategories);
    } catch (error) {
      Alert.alert('Erro', 'Não foi possível carregar as mensagens.');
    } finally {
      setLoading(false);
    }
  };

  const filteredMessages = useMemo(() => {
    if (selectedFilter === 'Todos') return messages;
    return messages.filter((m) => m.category === selectedFilter);
  }, [selectedFilter, messages]);

  const copyToClipboard = async (text) => {
    await Clipboard.setStringAsync(text);
    Alert.alert('Copiado!', 'Mensagem copiada para a área de transferência.', [
      { text: 'OK', style: 'cancel' },
    ]);
  };

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        {/* Espaçador para manter o título perfeitamente centralizado */}
        <View style={styles.headerSpacer} />

        <Text style={styles.headerTitle}>Mensagens prontas</Text>
        
        {/* Botão de Fechar */}
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.headerIcon}>
          <Ionicons name="close" size={28} color="#262626" />
        </TouchableOpacity>
      </View>

      {/* Componente de Filtros */}
      <FilterPills
        categories={categories}
        selected={selectedFilter}
        onSelect={setSelectedFilter}
      />

      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#2563EB" />
        </View>
      ) : (
        <FlatList
          data={filteredMessages}
          keyExtractor={(item) => String(item.id)}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.listContent}
          initialNumToRender={10}
          maxToRenderPerBatch={10}
          renderItem={({ item }) => (
            <MessageCard 
              category={item.category} 
              text={item.text} 
              onCopy={copyToClipboard} 
            />
          )}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyText}>
                Nenhuma mensagem encontrada para este filtro.
              </Text>
            </View>
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: '#FAFAFA',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 16,
    paddingTop: 40,
  },
  headerIcon: {
    padding: 4,
  },
  headerSpacer: {
    width: 36, // Mesma largura aproximada do ícone para balancear o título
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#262626',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  listContent: {
    padding: 16,
    gap: 16,
  },
  emptyContainer: {
    paddingTop: 40,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 14,
    color: '#9CA3AF',
  },
});
