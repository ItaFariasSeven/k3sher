import 'react-native-gesture-handler';
import React, { useRef, useEffect, useState } from 'react';
import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { NavigationContainer, createNavigationContainerRef } from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import io from 'socket.io-client';
import LoginScreen from './src/screens/Login/LoginScreen';
import RegisterStartScreen from './src/screens/Login/RegisterStartScreen';
import EmailVerificationScreen from './src/screens/Login/EmailVerificationScreen';
import RegisterCompleteScreen from './src/screens/Login/RegisterCompleteScreen';
import ForgotPasswordScreen from './src/screens/Login/ForgotPasswordScreen';
import ResetPasswordScreen from './src/screens/Login/ResetPasswordScreen';
import NavBar from './src/components/NavBar';
import AddPrayerRequestScreen from './src/screens/SecondaryScreen/AddPrayerRequestScreen';
import AlarmConfigScreen from './src/screens/SecondaryScreen/AlarmConfigScreen';
import AlarmRingingScreen from './src/screens/SecondaryScreen/AlarmRingingScreen';
import AlarmSoundPickerScreen from './src/screens/SecondaryScreen/AlarmSoundPickerScreen';
import IntercedeScreen from './src/screens/NavigationsScreen/IntercedeScreen';
import CreateGroupScreen from './src/screens/IntercedeScreenSecondary/CreateGroupScreen';
import GroupChatScreen from './src/screens/IntercedeScreenSecondary/GroupChatScreen';
import JoinGroupScreen from './src/screens/IntercedeScreenSecondary/JoinGroupScreen';
import UserScreen from './src/screens/SecondaryScreen/UserScreen';
import MessagesScreen from './src/screens/SecondaryScreen/MessagesScreen';
import GroupSettingsScreen from './src/screens/IntercedeScreenSecondary/GroupSettingScreen';
import * as ExpoInAppUpdates from 'expo-in-app-updates';

import SupportButton from './src/components/SupportButton';

const BACKEND_URL = 'https://k3sher.onrender.com'; 
const socket = io(BACKEND_URL, {
  transports: ['websocket']
});

const Stack = createStackNavigator();
const navigationRef = createNavigationContainerRef();

if (Platform.OS !== 'web') {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

function navigateToAlarmRinging(response, pendingResponseRef) {
  if (!response) return;

  const notification = response.notification;
  const content = notification?.request?.content;
  const data = content?.data || {};

  if (!data.alarmId) return;

  if (!navigationRef.isReady()) {
    pendingResponseRef.current = response;
    return;
  }

  navigationRef.navigate('AlarmRinging', {
    mode: 'alarm',
    alarmId: String(data.alarmId),
    time: data.displayTime || '6:00 AM',
    label: data.label || content.title || 'Hora de orar!',
    snoozeCountUsed: Number(data.snoozeCountUsed || 0),
  });

  Notifications.clearLastNotificationResponseAsync().catch(
    error => console.warn('Erro ao limpar resposta:', error)
  );
}

export default function App() {

  const pendingResponseRef = useRef(null);
  const [currentRoute, setCurrentRoute] = useState('Login');

  // Lista de telas onde o botão NÃO deve aparecer
  const authRoutes = [
    'Login', 
    'RegisterStart', 
    'EmailVerification', 
    'RegisterComplete', 
    'ForgotPassword', 
    'ResetPassword',
    'GroupSettingsScreen',
    'JoinGroupScreen',
    'GroupChatScreen',
    'CreateGroupScreen'
  ];
  
  const showSupportButton = !authRoutes.includes(currentRoute);

  useEffect(() => {
    if (Platform.OS !== 'android' || __DEV__) {
      return;
    }
  
    const verificarAtualizacao = async () => {
      try {
        const resultado = await ExpoInAppUpdates.checkForUpdate();
      
        console.log(
          '[K3SHER] Resultado da verificação de atualização:',
          resultado
        );
      } catch (error) {
        console.warn(
          '[K3SHER] Erro ao verificar atualização:',
          error
        );
      }
    };
  
    verificarAtualizacao();
  }, []);

  useEffect(() => {
    if (Platform.OS === 'web') return;

    socket.on('nova_notificacao', async (dadosServidor) => {
      console.log('Sinal recebido do backend:', dadosServidor);
      
      await Notifications.scheduleNotificationAsync({
        content: {
          title: dadosServidor.titulo,
          body: dadosServidor.corpo,
          data: dadosServidor.dados, // Se o backend enviar alarmId aqui, a tela de alarme vai abrir ao clicar!
        },
        trigger: null, // Dispara na hora
      });
    });

    return () => {
      socket.off('nova_notificacao'); // Limpa o listener ao desmontar
    };
  }, []);

  // SEU USEEFFECT ORIGINAL: Lida com o clique na notificação
  useEffect(() => {
    if (Platform.OS === 'web') {
      return;
    }

    const subscription =
      Notifications.addNotificationResponseReceivedListener(
        (response) => {
          navigateToAlarmRinging(response, pendingResponseRef);
        }
      );

    Notifications.getLastNotificationResponseAsync()
      .then((response) => {
        if (response) {
          navigateToAlarmRinging(response, pendingResponseRef);
        }
      })
      .catch((error) => {
        console.warn(
          'Erro ao recuperar última notificação:',
          error
        );
      });

    return () => subscription.remove();
  }, []);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <NavigationContainer 
          ref={navigationRef} 
        onStateChange={() => {
          const routeName = navigationRef.current?.getCurrentRoute()?.name;
          if (routeName) {
            setCurrentRoute(routeName);
          }
        }}
        onReady={() => {
          // Captura a rota inicial assim que estiver pronto
          setCurrentRoute(navigationRef.current?.getCurrentRoute()?.name || 'Login');

          const pending = pendingResponseRef.current;

          if (pending) {
            pendingResponseRef.current = null;

            navigateToAlarmRinging(
              pending,
              pendingResponseRef
            );
          }
        }}>
        <Stack.Navigator
          initialRouteName="Login"
          screenOptions={{ headerShown: false }}
        >
          <Stack.Screen name="Login" component={LoginScreen} />
          <Stack.Screen name="RegisterStart" component={RegisterStartScreen} />
          <Stack.Screen name="EmailVerification" component={EmailVerificationScreen} />
          <Stack.Screen name="RegisterComplete" component={RegisterCompleteScreen} />
          <Stack.Screen name="ForgotPassword" component={ForgotPasswordScreen} />
          <Stack.Screen name="ResetPassword" component={ResetPasswordScreen} />
          <Stack.Screen name="NavBar" component={NavBar} />
          <Stack.Screen name="AddPrayerRequest" component={AddPrayerRequestScreen} options={{ headerShown: false }} />
          <Stack.Screen name="AlarmConfig" component={AlarmConfigScreen} />
          <Stack.Screen name="AlarmRinging" component={AlarmRingingScreen} />
          <Stack.Screen name="AlarmSoundPicker" component={AlarmSoundPickerScreen} />
          <Stack.Screen name="UserScreen" component={UserScreen} options={{ presentation: 'modal' }} />
          <Stack.Screen name="IntercedeScreen" component={IntercedeScreen} />
          <Stack.Screen name="CreateGroupScreen" component={CreateGroupScreen} options={{ presentation: 'modal' }} />
          <Stack.Screen name="GroupChatScreen" component={GroupChatScreen} options={{ presentation: 'modal' }} />
          <Stack.Screen name="JoinGroupScreen" component={JoinGroupScreen} options={{ presentation: 'modal' }} />
          <Stack.Screen name="MessagesScreen" component={MessagesScreen} options={{ presentation: 'modal' }} />
          <Stack.Screen name="GroupSettingsScreen" component={GroupSettingsScreen} options={{ presentation: 'modal' }} />
        </Stack.Navigator>
      </NavigationContainer>

      {/* Botão flutuante renderizado por cima do NavigationContainer */}
      <SupportButton visible={showSupportButton} />
      
    </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
