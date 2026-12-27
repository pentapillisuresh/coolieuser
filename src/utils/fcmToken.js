
import messaging from "@react-native-firebase/messaging";
import notifee, {
  AndroidImportance,
} from "@notifee/react-native";
import { Platform, PermissionsAndroid } from "react-native";

const CHANNEL_ID = "default";

// Create Android notification channel
export const createNotificationChannel = async () => {
  if (Platform.OS === "android") {
    await notifee.createChannel({
      id: CHANNEL_ID,
      name: "Default Notifications",
      importance: AndroidImportance.HIGH,
      sound: "default",
      vibration: true,
    });
  }
};

// Request notification permission
export const requestNotificationPermission = async () => {
  try {
    if (Platform.OS === "android" && Platform.Version >= 33) {
      const result = await PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS
      );

      return result === PermissionsAndroid.RESULTS.GRANTED;
    }

    return true;
  } catch (error) {
    console.log("Permission error:", error);
    return false;
  }
};

// Get FCM device token
export const getFCMToken = async () => {
  try {
    await messaging().registerDeviceForRemoteMessages();

    const token = await messaging().getToken();

    console.log("FCM DEVICE TOKEN:", token);

    return token;
  } catch (error) {
    console.log("FCM token error:", error);
    return null;
  }
};

// Display local notification
export const displayLocalNotification = async message => {
  try {
    await createNotificationChannel();

    const title =
      message.notification?.title ||
      message.data?.title ||
      "New Notification";

    const body =
      message.notification?.body ||
      message.data?.body ||
      "";

    await notifee.displayNotification({
      title,
      body,

      data: message.data || {},

      android: {
        channelId: CHANNEL_ID,
        smallIcon: "ic_launcher",
        importance: AndroidImportance.HIGH,
        pressAction: {
          id: "default",
        },
      },
    });

  } catch (error) {
    console.log("Display notification error:", error);
  }
};

// Foreground notification listener
export const foregroundNotificationListener = () => {
  return messaging().onMessage(async remoteMessage => {
    console.log("Foreground FCM:", remoteMessage);

    await displayLocalNotification(remoteMessage);
  });
};
