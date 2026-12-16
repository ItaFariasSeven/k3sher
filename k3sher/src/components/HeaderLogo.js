import React, { useState } from 'react';
import { View, Text, StyleSheet, Image, TouchableOpacity, Modal, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '../constants/colors';

export default function HeaderLogo({ title, subtitle }) {
  // Criamos o estado para controlar se o modal está aberto ou fechado
  const [modalVisible, setModalVisible] = useState(false);

  return (
    <View style={styles.container}>
      <Text style={styles.title}>{title}</Text>
      
      <Image
        source={require('../assets/logo/logok3shercompleto.png')}
        style={styles.imagem}
      />
      
      {/* Transformamos o texto em um botão clicável */}
      <TouchableOpacity activeOpacity={0.7} onPress={() => setModalVisible(true)}>
        <Text style={styles.subtitle}>{subtitle || 'Meshulash'}</Text>
      </TouchableOpacity>

      {/* Estrutura do Modal */}
      <Modal
        animationType="fade"
        transparent={true}
        visible={modalVisible}
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            
            {/* Cabeçalho do Modal com botão de fechar */}
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>O significado de K3SHER MESHULASH</Text>
              <TouchableOpacity onPress={() => setModalVisible(false)} style={styles.closeButton}>
                <Ionicons name="close" size={24} color="#111827" />
              </TouchableOpacity>
            </View>

            {/* Conteúdo com rolagem caso a tela do celular seja pequena */}
            <ScrollView showsVerticalScrollIndicator={false}>
              <Text style={styles.modalText}>
                O nome vem da expressão hebraica <Text style={styles.boldText}>Kesher Meshulash (קֶשֶׁר מְשֻׁלָּשׁ)</Text>, que significa <Text style={styles.boldText}>cordão de três dobras.</Text>
              </Text>

              <Text style={styles.modalText}>
                A referência é Eclesiastes 4:12:
              </Text>

              <View style={styles.quoteBox}>
                <Text style={styles.quoteText}>
                  "E o cordão de três dobras não se quebra tão facilmente."
                </Text>
              </View>

              <Text style={styles.sectionTitle}>Por que K3SHER?</Text>

              <View style={styles.bulletItem}>
                <Text style={styles.bulletPoint}>•</Text>
                <Text style={styles.bulletText}>
                  <Text style={styles.boldText}>KESHER:</Text> remete à ideia de conexão, vínculo e ligação.
                </Text>
              </View>

              <View style={styles.bulletItem}>
                <Text style={styles.bulletPoint}>•</Text>
                <Text style={styles.bulletText}>
                  <Text style={styles.boldText}>3:</Text> substitui o primeiro "E" na identidade visual e representa as três dobras do cordão.
                </Text>
              </View>

              <View style={styles.bulletItem}>
                <Text style={styles.bulletPoint}>•</Text>
                <Text style={styles.bulletText}>
                  <Text style={styles.boldText}>MESHULASH:</Text> completa o conceito simbólico de união e fortalecimento por meio de uma conexão que não se rompe facilmente.
                </Text>
              </View>

              <Text style={styles.sectionTitle}>Pronúncia</Text>
              <Text style={styles.modalText}>KEH-sher meh-shoo-LASH</Text>
            </ScrollView>

          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    alignItems: 'center',
    marginTop: 30,
  },
  title: {
    fontSize: 15,
    fontWeight: '600',
    color: Colors.text,
  },
  imagem: {
    width: '100%',
    resizeMode: 'contain',
  },
  subtitle: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.text,
    position: 'relative',
    bottom: 30,
    // textDecorationLine: 'underline', // Descomente se quiser que fique com um traço embaixo para indicar que é clicável
  },
  
  // --- Estilos do Modal ---
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)', // Fundo esmaecido
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContent: {
    width: '100%',
    backgroundColor: '#F4F7FE', // A cor que você pediu
    borderRadius: 20,
    padding: 24,
    maxHeight: '85%', // Impede que o modal encoste nas bordas em telas pequenas
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 16,
  },
  modalTitle: {
    flex: 1,
    fontSize: 18,
    fontWeight: 'bold',
    color: '#111827',
    marginRight: 10,
    lineHeight: 24,
  },
  closeButton: {
    padding: 4,
    backgroundColor: '#E2E8F0',
    borderRadius: 16,
  },
  modalText: {
    fontSize: 15,
    color: '#374151',
    lineHeight: 22,
    marginBottom: 12,
  },
  boldText: {
    fontWeight: 'bold',
    color: '#111827',
  },
  quoteBox: {
    borderLeftWidth: 4,
    borderLeftColor: '#9CA3AF',
    paddingLeft: 12,
    marginVertical: 12,
  },
  quoteText: {
    fontSize: 15,
    fontStyle: 'italic',
    color: '#4B5563',
    lineHeight: 22,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: 'bold',
    color: '#111827',
    marginTop: 16,
    marginBottom: 10,
  },
  bulletItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 10,
  },
  bulletPoint: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#111827',
    marginRight: 8,
    lineHeight: 22,
  },
  bulletText: {
    flex: 1,
    fontSize: 15,
    color: '#374151',
    lineHeight: 22,
  },
});
