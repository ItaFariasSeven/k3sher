import {Platform} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import Constants from 'expo-constants';
import api from './api';

const EXPO_PUSH_TOKEN_KEY = '@k3sher:expoPushToken';

export const registerPushDevice = async () => {
  // Notificações push remotas não serão registradas na versão web.
  if (Platform.OS !== 'android' && Platform.OS !== 'ios') {
    return null;
  }

  // O registro exige um dispositivo físico.
  if (!Device.isDevice) {
    return null;
  }

  // No Android, o canal precisa existir antes da solicitação
  // de permissão para notificações.
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('group-messages', {
      name: 'Mensagens dos grupos',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#FFFFFF',
    });
  }

  // Verifica a permissão atual.
  const {status: currentStatus} =
    await Notifications.getPermissionsAsync();

  let finalStatus = currentStatus;

  // Solicita permissão somente quando ainda não foi concedida.
  if (finalStatus !== 'granted') {
    const {status} = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }

  if (finalStatus !== 'granted') {
    return null;
  }

  // Obtém o ID do projeto Expo configurado no app.json.
  const projectId =
    Constants.easConfig?.projectId ??
    Constants.expoConfig?.extra?.eas?.projectId;

  if (!projectId) {
    throw new Error(
      'Project ID do Expo não encontrado na configuração do aplicativo.',
    );
  }

  // Obtém o token Expo do dispositivo.
  const tokenResponse = await Notifications.getExpoPushTokenAsync({
    projectId,
  });

  const expoPushToken = tokenResponse.data;

  if (!expoPushToken) {
    throw new Error('Não foi possível obter o token de notificações.');
  }

  // Guarda o token localmente para permitir desativá-lo no logout.
  await AsyncStorage.setItem(EXPO_PUSH_TOKEN_KEY, expoPushToken);

  // Registra o dispositivo no Django usando o JWT da sessão.
  await api.post('/auth/push/register/', {
    expo_push_token: expoPushToken,
    platform: Platform.OS,
  });

  return expoPushToken;
};

export const unregisterPushDevice = async () => {
  const expoPushToken = await AsyncStorage.getItem(EXPO_PUSH_TOKEN_KEY);

  if (!expoPushToken) {
    return false;
  }

  // A chamada precisa ocorrer antes de remover o JWT do usuário.
  await api.post('/auth/push/unregister/', {
    expo_push_token: expoPushToken,
  });

  // Remove o token local somente depois da confirmação do servidor.
  await AsyncStorage.removeItem(EXPO_PUSH_TOKEN_KEY);

  return true;
};