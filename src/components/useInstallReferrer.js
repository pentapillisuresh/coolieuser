
import { useEffect, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { getInstallReferrerAsync } from "expo-application";
import { Alert, Linking } from "react-native";

const REFERRAL_KEY = "pending_referrer_id";
const REFERRAL_CHECKED_KEY = "referral_checked";

export const useInstallReferrer = () => {
  const [referrerId, setReferrerId] = useState(null);

  useEffect(() => {
    let mounted = true;

    // Save referral ID
    const saveReferral = async (id, source) => {
      if (!id) {
        console.log(`[REFERRAL] No referral ID from ${source}`);
        return;
      }

      try {
        const existingId = await AsyncStorage.getItem(REFERRAL_KEY);

        // Prevent duplicate processing of the same referral
        if (existingId === id) {
          console.log("[REFERRAL] Already saved:", id);

          if (mounted) {
            setReferrerId(id);
          }
          return;
        }

        await AsyncStorage.setItem(REFERRAL_KEY, id);

        console.log(`[REFERRAL] Saved ID from ${source}:`, id);

        if (mounted) {
          setReferrerId(id);
        }
      } catch (error) {
        console.error("[REFERRAL] Storage error:", error);
      }
    };

    // Parse referral URL
    const handleReferralUrl = async (url) => {
      try {
        console.log("[REFERRAL] Incoming URL:", url);

        if (!url) return;

        const parsedUrl = new URL(url);

        const referralId =
          parsedUrl.searchParams.get("referrerId");

        console.log("[REFERRAL] Deep link ID:", referralId);
Alert.alert("referralId",referralId);
        await saveReferral(referralId, "Deep Link");
      } catch (error) {
        console.error("[REFERRAL] URL parsing error:", error);
      }
    };

    // Handle Google Play Install Referrer
    const checkInstallReferrer = async () => {
      try {
        const hasChecked = await AsyncStorage.getItem(
          REFERRAL_CHECKED_KEY
        );

        if (hasChecked === "true") {
          console.log("[REFERRAL] Install referrer already checked");
          return;
        }

        console.log("[REFERRAL] Checking Google Play Install Referrer...");

        const result = await getInstallReferrerAsync();
Alert.alert("result",result)
        console.log("[REFERRAL] Install Referrer result:", result);

        const rawReferrer =
          typeof result === "string"
            ? result
            : result?.installReferrer || "";

        console.log("[REFERRAL] Raw referrer:", rawReferrer);

        const params = new URLSearchParams(rawReferrer);
        const referralId = params.get("referrerId");

        console.log("[REFERRAL] Install referral ID:", referralId);

        if (referralId) {
          await saveReferral(referralId, "Google Play");
        }

        await AsyncStorage.setItem( REFERRAL_CHECKED_KEY, "true");

      } catch (error) {
        console.error(
          "[REFERRAL] Install Referrer error:",
          error
        );
      }
    };

    // Handle app opened from referral link
    const checkInitialUrl = async () => {
      const initialUrl = await Linking.getInitialURL();
      Alert.alert("initialUrl::",initialUrl);
      console.log("initialUrl::", initialUrl)
      if (initialUrl) {
        await handleReferralUrl(initialUrl);
      }
    };

    // Handle referral link when app is already running
    const subscription = Linking.addEventListener(
      "url",
      ({ url }) => {
        handleReferralUrl(url);
      }
    );

    // Run both checks
    const initialize = async () => {
      await checkInitialUrl();

      if (mounted) {
        await checkInstallReferrer();
      }
    };

    initialize();

    return () => {
      mounted = false;
      subscription.remove();
    };
  }, []);

  return referrerId;
};
