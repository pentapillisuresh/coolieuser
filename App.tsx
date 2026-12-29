import { App } from 'expo-router/build/qualified-entry';
import { ScreenViewTracker } from './src/__create/analytics';
import { SocketProvider } from './src/context/SocketContext';
import React, { useEffect } from "react";
import messaging from "@react-native-firebase/messaging";
import './src/utils/consoleCapture';

import {
  requestNotificationPermission,
  createNotificationChannel,
  getFCMToken,
  foregroundNotificationListener,
} from "./src/utils/fcmToken.js";
import { Platform } from 'react-native';
import { registerDeviceToken } from './services/api/auth';

// Screen-view analytics is mounted here, in the entry, rather than in
// app/_layout. The entry is platform scaffold that ships with the template, so
// the tracker reaches every app on its next rebuild WITHOUT editing each
// project's own _layout (mirrors how App.web.tsx tracks navigation at the
// root). usePathname reads expo-router's global store.
export default function MobileRoot() {

  const registerUserDeviceToken = async (deviceToken:any) => {

    const deviceType = Platform.OS;
    await registerDeviceToken(deviceToken, deviceType);

  }

  useEffect(() => {
    let unsubscribeForeground = () => {};
    let unsubscribeTokenRefresh = () => {};
  
    const initializeNotifications = async () => {
      try {
        // 1. Create notification channel
        await createNotificationChannel();
  
        // 2. Request notification permission
        const permissionGranted =
          await requestNotificationPermission();
  
        if (!permissionGranted) {
          console.log("Notification permission denied");
          return;
        }
  
        // 3. Get FCM token
        const token = await getFCMToken();
  
        if (token) {
          console.log("Registering FCM token");
  
          // Your existing API function
          await registerUserDeviceToken(token);
        }
  
        // 4. Handle foreground notifications
        unsubscribeForeground =
          foregroundNotificationListener();
  
        // 5. Handle refreshed FCM token
        unsubscribeTokenRefresh =
          messaging().onTokenRefresh(async newToken => {
            console.log("New FCM token:", newToken);
  
            await registerUserDeviceToken(newToken);
          });
  
      } catch (error) {
        console.log(
          "Notification initialization failed:",
          error
        );
      }
    };
  
    initializeNotifications();
  
    return () => {
      unsubscribeForeground();
      unsubscribeTokenRefresh();
    };
  }, []);
    return (
    <SocketProvider>
        <ScreenViewTracker />
        <App />
    </SocketProvider>
  );
}
