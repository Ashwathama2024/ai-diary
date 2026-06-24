import { Platform } from "react-native";
import * as Notifications from "expo-notifications";
import AsyncStorage from "@react-native-async-storage/async-storage";

import type { Task } from "@/types";

const CHANNEL_ID = "tasks";
const RESURFACE_KEY = "lumi_resurface_notif";
let configured = false;

/** Install the foreground handler + Android channel. Call once at app start. */
export function configureNotifications(): void {
  if (configured || Platform.OS === "web") return;
  configured = true;

  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldPlaySound: true,
      shouldSetBadge: false,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });

  if (Platform.OS === "android") {
    Notifications.setNotificationChannelAsync(CHANNEL_ID, {
      name: "Task reminders",
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: "#FACC15",
    }).catch(() => {});
  }
}

/** Lazily ask for permission (on first due-date set, or from Settings). */
export async function requestNotificationPermissions(): Promise<boolean> {
  if (Platform.OS === "web") return false;
  const current = await Notifications.getPermissionsAsync();
  if (current.granted || current.status === "granted") return true;
  const requested = await Notifications.requestPermissionsAsync();
  return requested.granted || requested.status === "granted";
}

/**
 * Schedule a local notification at the task's due date. Returns the id to store
 * on the task, or undefined when nothing was scheduled (web, no/past due date,
 * completed, or permission denied).
 */
export async function scheduleTaskNotification(task: Task): Promise<string | undefined> {
  if (Platform.OS === "web") return undefined;
  if (task.completed || !task.notify || !task.dueDate || task.dueDate <= Date.now()) return undefined;

  const granted = await requestNotificationPermissions();
  if (!granted) return undefined;

  try {
    return await Notifications.scheduleNotificationAsync({
      content: {
        title: "Task due",
        body: task.title || "You have a task due",
        data: { taskId: task.id },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: new Date(task.dueDate),
        channelId: CHANNEL_ID,
      },
    });
  } catch {
    return undefined;
  }
}

/** Cancel a previously scheduled task notification (no-op when missing/web). */
export async function cancelTaskNotification(id?: string): Promise<void> {
  if (Platform.OS === "web" || !id) return;
  try {
    await Notifications.cancelScheduledNotificationAsync(id);
  } catch {
    // already fired / removed
  }
}

/**
 * Spaced resurfacing: a daily push (9am) nudging the user to revisit older
 * notes/ideas. Self-managed id (stored separately) so it never collides with
 * task reminders; reschedules idempotently.
 */
export async function scheduleResurfaceDigest(): Promise<void> {
  if (Platform.OS === "web") return;
  const granted = await requestNotificationPermissions();
  if (!granted) return;
  await cancelResurfaceDigest();
  try {
    const id = await Notifications.scheduleNotificationAsync({
      content: {
        title: "Lumi",
        body: "A few notes & ideas are worth revisiting today.",
        data: { resurface: true },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour: 9,
        minute: 0,
        channelId: CHANNEL_ID,
      },
    });
    await AsyncStorage.setItem(RESURFACE_KEY, id);
  } catch {
    // scheduling unavailable
  }
}

export async function cancelResurfaceDigest(): Promise<void> {
  if (Platform.OS === "web") return;
  try {
    const prev = await AsyncStorage.getItem(RESURFACE_KEY);
    if (prev) {
      await Notifications.cancelScheduledNotificationAsync(prev);
      await AsyncStorage.removeItem(RESURFACE_KEY);
    }
  } catch {
    // nothing scheduled
  }
}
