import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';

// Importando as telas (ajuste os caminhos se necessário conforme sua estrutura)
import RequestsScreen from '../screens/NavigationsScreen/RequestsScreen';
import ThanksScreen from '../screens/NavigationsScreen/ThanksScreen';
import AlarmsScreen from '../screens/NavigationsScreen/AlarmsScreen';
import ShareScreen from '../screens/NavigationsScreen/ShareScreen';
import MessagesScreen from '../screens/SecondaryScreen/MessagesScreen'; // Usada agora como Interceder
import ButtonNavBar from './ButtonNavBar'; // Seu componente de UI da barra
import IntercedeScreen from '../screens/NavigationsScreen/IntercedeScreen';

const Tab = createBottomTabNavigator();

// Pedir | Agradecer | Despertar | Compartilhar | Interceder
const TABS = [
  { 
    name: 'Requests', 
    label: 'Pedir', 
    icon: 'chatbubble', 
    family: 'Ionicons', 
    component: RequestsScreen 
  },
  { 
    name: 'Thanks', 
    label: 'Agradecer', 
    icon: 'human-handsup', 
    family: 'MaterialCommunityIcons', 
    component: ThanksScreen 
  },
  { 
    name: 'Alarms', 
    label: 'Despertar', 
    icon: 'alarm', 
    family: 'Ionicons', 
    component: AlarmsScreen 
  },
  { 
    name: 'Share', 
    label: 'Compartilhar', 
    icon: 'share-social', 
    family: 'Ionicons', 
    component: ShareScreen 
  },
  { 
    name: 'Intercede', 
    label: 'Interceder', 
    icon: 'people', // Ícone de grupo/pessoas para representar intercessão em comunidade
    family: 'Ionicons', 
    component: IntercedeScreen 
  },
];

export default function NavBar() {
  return (
    <Tab.Navigator
      tabBar={(props) => <ButtonNavBar {...props} tabs={TABS} />}
      screenOptions={{ headerShown: false }}
    >
      {TABS.map((tab) => (
        <Tab.Screen
          key={tab.name}
          name={tab.name}
          component={tab.component}
        />
      ))}
    </Tab.Navigator>
  );
}
