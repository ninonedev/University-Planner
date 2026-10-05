import { 
  isPermissionGranted, 
  requestPermission, 
  sendNotification 
} from "@tauri-apps/plugin-notification";

export async function ensureNotificationPermission(): Promise<boolean> {
  try {
    let granted = await isPermissionGranted();
    if (!granted) {
      const permission = await requestPermission();
      granted = permission === "granted";
    }
    return granted;
  } catch (err) {
    console.warn("Native notifications unavailable:", err);
    return false;
  }
}

export async function sendDesktopNotification(title: string, body: string): Promise<void> {
  try {
    const hasPermission = await ensureNotificationPermission();
    if (hasPermission) {
      sendNotification({ title, body });
    }
  } catch (err) {
    console.warn("Failed to dispatch notification:", err);
  }
}
