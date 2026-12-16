import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Modal, Image, Alert,} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import FontAwesome from '@expo/vector-icons/FontAwesome';


export default function SupportButton({ visible }) {
  const [modalVisible, setModalVisible] = useState(false);

  // Se o botão não deve ficar visível (ex: nas telas de login), não renderiza nada
  if (!visible) return null;

  const pixKey = "kjnsfjchbcksncbrjhcbsdcnwncrsjhcrskdskcj";

  const copyToClipboard = async () => {
    await Clipboard.setStringAsync(pixKey);
    Alert.alert("Copiado!", "Chave PIX copiada para a área de transferência.");
  };

  return (
    <>
      {/* Botão flutuante posicionado no topo da tela */}
      <TouchableOpacity 
        style={styles.floatingButton} 
        activeOpacity={0.8}
        onPress={() => setModalVisible(true)}
      >
        {/* Ícone de presente */}
        <FontAwesome name="gift" size={24} color="black" />
      </TouchableOpacity>

      {/* Modal de Apoio */}
      <Modal
        animationType="slide"
        transparent={true}
        visible={modalVisible}
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            
            {/* Header do Modal com botão Fechar */}
            <View style={styles.modalHeader}>
              <View style={{ flex: 1 }} />
              <TouchableOpacity onPress={() => setModalVisible(false)} style={styles.closeButton}>
                <Ionicons name="close" size={28} color="#111827" />
              </TouchableOpacity>
            </View>

            {/* Textos da Campanha */}
            <Text style={styles.modalTitle}>Ajude a manter esse projeto!</Text>
            
            <Text style={styles.modalText}>
              O K3SHER é um projeto desenvolvido para conectar pessoas por meio da oração e da intercessão. Seu uso é gratuito e continuará sendo!
            </Text>
            
            <Text style={styles.modalText}>
              Se você acredita nessa iniciativa e deseja contribuir, qualquer doação será muito bem-vinda. Os recursos arrecadados serão destinados à manutenção, melhoria dos serviços e ao desenvolvimento de novas funcionalidades.
            </Text>
            
            <Text style={styles.modalBoldText}>
              Toda contribuição faz a diferença. Obrigado por fazer parte dessa missão!
            </Text>

            {/* Espaço do QR Code (Substitua a URL abaixo pela imagem do seu banco) */}
            <View style={styles.qrCodeContainer}>
              <Image 
                source={{ uri: 'https://placehold.co/200x200/EEE/31343C?text=QR+Code+Aqui' }} 
                style={styles.qrCodeImage}
              />
            </View>

            {/* Área da Chave Pix */}
            <View style={styles.pixBox}>
              <Text style={styles.pixLabel}>Ou copie a chave pix</Text>
              
              <TouchableOpacity 
                style={styles.pixKeyRow} 
                activeOpacity={0.7} 
                onPress={copyToClipboard}
              >
                <Text style={styles.pixKeyText} numberOfLines={1} ellipsizeMode="middle">
                  {pixKey}
                </Text>
                <Ionicons name="copy-outline" size={22} color="#111827" />
              </TouchableOpacity>
            </View>

          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  // Estilo do Botão Flutuante
  floatingButton: {
    position: 'absolute',
    top: 25, // Fica no topo da tela, fora da safe area
    left: 20, // No canto direito
    width: 50,
    height: 50,
    backgroundColor: '#FFFFFF',
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 6,
    elevation: 5,
    zIndex: 9999, // Garante que fique por cima de tudo
  },
  // O formato customizado do Figma convertido para React Native
  figmaIconWrapper: {
    width: 24,
    height: 24,
    position: 'relative',
    overflow: 'hidden',
  },
  figmaIconInner: {
    width: 20,
    height: 24,
    position: 'absolute',
    left: 1,
    top: 0.79,
    backgroundColor: 'black',
  },

  // Estilos do Modal
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContent: {
    width: '100%',
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 24,
    paddingTop: 16,
    maxHeight: '90%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
  closeButton: {
    padding: 4,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#111827',
    fontFamily: 'DM Sans',
    marginBottom: 12,
  },
  modalText: {
    fontSize: 15,
    fontWeight: '500',
    color: '#111827',
    fontFamily: 'DM Sans',
    lineHeight: 18,
    marginBottom: 8,
  },
  modalBoldText: {
    fontSize: 15,
    fontWeight: 'bold',
    color: '#111827',
    fontFamily: 'DM Sans',
    lineHeight: 22,
    marginBottom: 8,
  },
  qrCodeContainer: {
    alignItems: 'center',
    marginBottom: 8,
  },
  qrCodeImage: {
    width: 200,
    height: 200,
    resizeMode: 'contain',
  },
  
  // Caixa roxa do PIX
  pixBox: {
    backgroundColor: '#F5F3FF', // Violet-50
    borderRadius: 20,
    padding: 16,
    alignItems: 'flex-start',
  },
  pixLabel: {
    fontSize: 14,
    fontWeight: '500',
    color: '#111827',
    fontFamily: 'DM Sans',
    marginBottom: 2,
  },
  pixKeyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  pixKeyText: {
    flex: 1,
    fontSize: 15,
    fontWeight: '600',
    color: '#111827',
    fontFamily: 'DM Sans',
    marginRight: 8,
  },
});
