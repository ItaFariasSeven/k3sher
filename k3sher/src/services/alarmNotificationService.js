
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

const SOURCE = 'k3sher';
const CHANNEL_PREFIX = 'k3sher-alarms-v2';

function get24HourTime(alarm) {
  let hour = Number(alarm.hour);
  const minute = Number(alarm.minute);
  const period = String(alarm.period || 'am').toLowerCase();

  if (period === 'pm' && hour !== 12) hour += 12;
  if (period === 'am' && hour === 12) hour = 0;

  if (
    !Number.isInteger(hour) ||
    hour < 0 ||
    hour > 23 ||
    !Number.isInteger(minute) ||
    minute < 0 ||
    minute > 59
  ) {
    throw new Error('Horário do alarme inválido.');
  }

  return { hour, minute };
}

async function getChannelId(
  soundEnabled = true,
  vibrationEnabled = true
) {
  if (Platform.OS !== 'android') return undefined;

  const sound = soundEnabled !== false;
  const vibration = vibrationEnabled !== false;

  const channelId =
    `${CHANNEL_PREFIX}-${sound ? 'som' : 'silencioso'}-${vibration ? 'vibracao' : 'sem-vibracao'}`;

  await Notifications.setNotificationChannelAsync(channelId, {
    name: `Alarmes de oração (${sound ? 'com som' : 'sem som'} e ${vibration ? 'vibração' : 'sem vibração'})`,
    importance: Notifications.AndroidImportance.HIGH,
    enableVibrate: vibration,
    vibrationPattern: vibration ? [0, 250, 250, 250] : [],
    sound: sound ? 'default' : null,
    bypassDnd: true,
    lockscreenVisibility:
      Notifications.AndroidNotificationVisibility.PUBLIC,
  });

  return channelId;
}

export async function ensureNotificationPermission(
  soundEnabled = true,
  vibrationEnabled = true
) {
  if (Platform.OS === 'web') return false;

  // No Android, o canal precisa existir antes da solicitação
  // de permissão para exibir notificações.
  if (Platform.OS === 'android') {
    await getChannelId(soundEnabled, vibrationEnabled);
  }

  let permission = await Notifications.getPermissionsAsync();

  const hasNotificationPermission = response =>
    response.granted ||
    response.ios?.status ===
      Notifications.IosAuthorizationStatus.PROVISIONAL;

  if (!hasNotificationPermission(permission)) {
    permission = await Notifications.requestPermissionsAsync();
  }

  if (!hasNotificationPermission(permission)) {
    return false;
  }

  // Verifica e solicita acesso a alarmes exatos no Android.
  if (Platform.OS === 'android') {
    const exactPermission =
      await Notifications.getExactAlarmPermissionsAsync();

    if (!exactPermission.granted) {
      const requestedPermission =
        await Notifications.requestExactAlarmPermissionsAsync();

      if (!requestedPermission.granted) {
        return false;
      }
    }
  }

  return true;
}

function createWeeklyTrigger(
  weekday,
  hour,
  minute,
  channelId
) {
  if (Platform.OS === 'android') {
    return {
      type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
      weekday,
      hour,
      minute,
      channelId,
      delivery: 'alarmClock',
    };
  }

  // No iOS, a repetição semanal utiliza Calendar.
  return {
    type: Notifications.SchedulableTriggerInputTypes.CALENDAR,
    weekday,
    hour,
    minute,
    repeats: true,
  };
}

function createNotificationContent({
  title,
  body,
  alarmId,
  label,
  displayTime,
  soundEnabled,
  notificationKind,
  snoozeCountUsed = 0,
}) {
  return {
    title,
    body,
    sound: soundEnabled ? 'default' : false,

    ...(Platform.OS === 'android'
      ? {
          priority:
            Notifications.AndroidNotificationPriority.MAX,
        }
      : {}),

    data: {
      source: SOURCE,
      notificationKind,
      alarmId: String(alarmId),
      label,
      displayTime,
      snoozeCountUsed: Number(snoozeCountUsed) || 0,
    },
  };
}

async function cancelNotificationsByKind(alarmId, kind) {
  const scheduled =
    await Notifications.getAllScheduledNotificationsAsync();

  const matching = scheduled.filter(request => {
    const data = request.content?.data || {};

    return (
      data.source === SOURCE &&
      String(data.alarmId) === String(alarmId) &&
      data.notificationKind === kind
    );
  });

  await Promise.all(
    matching.map(request =>
      Notifications.cancelScheduledNotificationAsync(
        request.identifier
      )
    )
  );
}

export async function cancelAlarmNotifications(alarmId) {
  if (Platform.OS === 'web' || !alarmId) return;

  const scheduled =
    await Notifications.getAllScheduledNotificationsAsync();

  const matching = scheduled.filter(request => {
    const data = request.content?.data || {};

    return (
      data.source === SOURCE &&
      String(data.alarmId) === String(alarmId)
    );
  });

  await Promise.all(
    matching.map(request =>
      Notifications.cancelScheduledNotificationAsync(
        request.identifier
      )
    )
  );
}

export async function scheduleAlarmNotifications(alarm) {
  if (Platform.OS === 'web') return [];

  if (!alarm.enabled) {
    await cancelAlarmNotifications(alarm.id);
    return [];
  }

  if (!alarm.id) {
    throw new Error('Identificador do alarme não informado.');
  }

  const activeWeekdays = Array.isArray(alarm.days)
    ? alarm.days
        .map((active, index) => (active ? index + 1 : null))
        .filter(Boolean)
    : [];

  // Não deixa notificações antigas programadas caso
  // o usuário desmarque todos os dias.
  if (activeWeekdays.length === 0) {
    await cancelAlarmNotifications(alarm.id);
    return [];
  }

  const soundEnabled = alarm.soundEnabled !== false;
  const vibrationEnabled = alarm.vibrationEnabled !== false;

  const permitted = await ensureNotificationPermission(
    soundEnabled,
    vibrationEnabled
  );

  if (!permitted) {
    throw new Error(
      'Permita as notificações e os alarmes exatos nas configurações do aparelho.'
    );
  }

  const { hour, minute } = get24HourTime(alarm);

  const channelId = await getChannelId(
    soundEnabled,
    vibrationEnabled
  );

  // Cancela os horários anteriores antes de reagendar.
  await cancelAlarmNotifications(alarm.id);

  const identifiers = [];

  const displayTime =
    `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;

  for (const weekday of activeWeekdays) {
    const identifier =
      `k3sher_alarm_${alarm.id}_${weekday}`;

    const scheduledIdentifier =
      await Notifications.scheduleNotificationAsync({
        identifier,

        content: createNotificationContent({
          title: alarm.label || 'Hora de orar',
          body: 'Chega de dormir! Vamos orar?',
          alarmId: alarm.id,
          label: alarm.label || 'Hora de orar',
          displayTime,
          soundEnabled,
          notificationKind: 'alarm',
          snoozeCountUsed: 0,
        }),

        trigger: createWeeklyTrigger(
          weekday,
          hour,
          minute,
          channelId
        ),
      });

    identifiers.push(scheduledIdentifier);
  }

  return identifiers;
}

export async function scheduleSnoozeNotification({
  alarmId,
  minutes = 5,
  label = 'Hora de orar',
  displayTime = '',
  snoozeCountUsed = 0,
  soundEnabled = true,
  vibrationEnabled = true,
}) {
  if (Platform.OS === 'web') return;

  if (!alarmId) {
    throw new Error('Identificador do alarme não informado.');
  }

  const safeMinutes = Number(minutes);

  if (!Number.isFinite(safeMinutes) || safeMinutes <= 0) {
    throw new Error('Tempo de soneca inválido.');
  }

  const sound = soundEnabled !== false;
  const vibration = vibrationEnabled !== false;

  const permitted = await ensureNotificationPermission(
    sound,
    vibration
  );

  if (!permitted) {
    throw new Error(
      'Permita as notificações e os alarmes exatos nas configurações do aparelho.'
    );
  }

  const channelId = await getChannelId(sound, vibration);

  // Substitui somente uma soneca anterior.
  // O agendamento semanal do alarme permanece intacto.
  await cancelNotificationsByKind(alarmId, 'snooze');

  const triggerDate = new Date(
    Date.now() + safeMinutes * 60000
  );

  const identifier = `k3sher_snooze_${alarmId}`;

  const trigger =
    Platform.OS === 'android'
      ? {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: triggerDate,
          channelId,
          delivery: 'alarmClock',
        }
      : {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: triggerDate,
        };

  await Notifications.scheduleNotificationAsync({
    identifier,

    content: createNotificationContent({
      title: label,
      body: `Soneca: alarme adiado por ${safeMinutes} minutos.`,
      alarmId,
      label,
      displayTime,
      soundEnabled: sound,
      notificationKind: 'snooze',
      snoozeCountUsed,
    }),

    trigger,
  });
}
