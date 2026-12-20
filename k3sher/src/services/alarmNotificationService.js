import notifee, {
  AndroidImportance,
  AndroidCategory,
  TriggerType,
  RepeatFrequency,
  AndroidVisibility
} from '@notifee/react-native';
import { Platform } from 'react-native';

const SOURCE = 'k3sher';

function get24HourTime(alarm) {
  let hour = Number(alarm.hour);
  const minute = Number(alarm.minute);
  const period = String(alarm.period || 'am').toLowerCase();
  
  if (period === 'pm' && hour !== 12) hour += 12;
  if (period === 'am' && hour === 12) hour = 0;
  
  return { hour, minute };
}

export async function ensureNotificationPermission() {
  if (Platform.OS === 'web') return false;
  // O Notifee cuida de pedir permissão no Android 13+ e iOS
  const settings = await notifee.requestPermission();
  return settings.authorizationStatus >= 1;
}

async function getChannelId(soundEnabled, vibrationEnabled) {
  if (Platform.OS !== 'android') return undefined;
  
  const channelId = 'k3sher-alarms-fullscreen';
  
  await notifee.createChannel({
    id: channelId,
    name: 'Alarmes de oração (Tela Cheia)',
    importance: AndroidImportance.HIGH,
    vibration: vibrationEnabled,
    sound: soundEnabled ? 'default' : undefined,
    visibility: AndroidVisibility.PUBLIC,
    bypassDnd: true, // Fura o modo Não Perturbe (essencial para alarmes)
  });
  
  return channelId;
}

export async function cancelAlarmNotifications(alarmId) {
  if (Platform.OS === 'web' || !alarmId) return;
  
  // Puxa todos os alarmes programados
  const scheduled = await notifee.getTriggerNotificationIds();
  
  // Filtra apenas os IDs que pertencem a este alarme específico ou suas sonecas
  const toCancel = scheduled.filter(id => 
    id.startsWith(`alarm_${alarmId}_`) || id.startsWith(`snooze_${alarmId}`)
  );
  
  if (toCancel.length > 0) {
    await notifee.cancelTriggerNotifications(toCancel);
  }
}

export async function scheduleAlarmNotifications(alarm) {
  if (Platform.OS === 'web') return [];
  
  if (!alarm.enabled) {
    await cancelAlarmNotifications(alarm.id);
    return [];
  }

  await ensureNotificationPermission();
  await cancelAlarmNotifications(alarm.id);

  const { hour, minute } = get24HourTime(alarm);
  const channelId = await getChannelId(alarm.soundEnabled !== false, alarm.vibrationEnabled !== false);
  
  // Mapeia os dias [true, false, true...] para [1, null, 3...]
  const activeDays = Array.isArray(alarm.days) 
    ? alarm.days.map((active, index) => active ? index + 1 : null).filter(Boolean) 
    : [];

  if (activeDays.length === 0) return [];

  const identifiers = [];
  const now = new Date();

  // O Notifee agenda por data exata. Precisamos calcular o próximo dia útil.
  for (const weekday of activeDays) {
    const triggerDate = new Date();
    triggerDate.setHours(hour, minute, 0, 0);

    const targetDay = weekday - 1; // Notifee/JS usa 0 = Dom, 6 = Sab
    let dayDiff = targetDay - now.getDay();
    
    // Se o dia já passou nesta semana (ou é hoje mas a hora já passou), joga pra semana que vem
    if (dayDiff < 0 || (dayDiff === 0 && triggerDate.getTime() <= now.getTime())) {
      dayDiff += 7;
    }
    triggerDate.setDate(triggerDate.getDate() + dayDiff);

    // Gatilho de tempo repetindo toda semana
    const trigger = {
      type: TriggerType.TIMESTAMP,
      timestamp: triggerDate.getTime(),
      repeatFrequency: RepeatFrequency.WEEKLY,
      alarmManager: { 
        allowWhileIdle: true // Permite disparar mesmo no modo economia de energia
      },
    };

    const id = `alarm_${alarm.id}_${weekday}`;

    await notifee.createTriggerNotification({
      id,
      title: alarm.label || 'Hora de orar',
      body: 'Chega de dormir! Vamos orar?',
      android: {
        channelId,
        category: AndroidCategory.ALARM,
        importance: AndroidImportance.HIGH,
        // A MÁGICA ACONTECE AQUI: Acorda a tela e abre o app sozinho!
        fullScreenAction: { id: 'default' },
        pressAction: { id: 'default' },
      },
      data: {
        source: SOURCE,
        alarmId: String(alarm.id),
        label: alarm.label || 'Hora de orar',
        displayTime: `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`,
      },
    }, trigger);

    identifiers.push(id);
  }
  
  return identifiers;
}

export async function scheduleSnoozeNotification({ alarmId, minutes = 5, label = 'Hora de orar', displayTime = '' }) {
  if (Platform.OS === 'web') return;
  
  const channelId = await getChannelId(true, true);
  const triggerDate = new Date(Date.now() + minutes * 60000);

  const trigger = {
    type: TriggerType.TIMESTAMP,
    timestamp: triggerDate.getTime(),
    alarmManager: { allowWhileIdle: true },
  };

  await notifee.createTriggerNotification({
    id: `snooze_${alarmId}`,
    title: label,
    body: `Soneca: alarme adiado por ${minutes} minutos.`,
    android: {
      channelId,
      category: AndroidCategory.ALARM,
      importance: AndroidImportance.HIGH,
      fullScreenAction: { id: 'default' }, // Também acorda a tela sozinho!
      pressAction: { id: 'default' },
    },
    data: {
      source: SOURCE,
      alarmId: String(alarmId),
      label,
      displayTime,
    },
  }, trigger);
}
