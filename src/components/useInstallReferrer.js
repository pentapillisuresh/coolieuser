import { useEffect, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { getInstallReferrerAsync } from "expo-application";
import { Alert, Linking } from "react-native";
import { queueAlert } from "../utils/alertQueue";

const REFERRAL_KEY = "pending_referrer_id";
const REFERRAL_CHECKED_KEY = "referral_checked";

// ─── Flip to false (or set to __DEV__) to silence all alerts in production ───

const DEBUG = true;
const notify = (message) => {
  if (!DEBUG) return;
  queueAlert("[REFERRAL]", String(message));
};

export const useInstallReferrer = () => {
  const [referrerId, setReferrerId] = useState(null);

  useEffect(() => {
    let mounted = true;

    // Save referral ID
    const saveReferral = async (id, source) => {
      if (!id) {
        notify(`No referral ID from ${source}`);
        return;
      }

      try {
        const existingId = await AsyncStorage.getItem(REFERRAL_KEY);

        // Prevent duplicate processing of the same referral
        if (existingId === id) {
          notify(`Already saved: ${id}`);

          if (mounted) {
            setReferrerId(id);
          }
          return;
        }

        await AsyncStorage.setItem(REFERRAL_KEY, id);

        notify(`Saved ID from ${source}: ${id}`);

        if (mounted) {
          setReferrerId(id);
        }
      } catch (error) {
        notify(`Storage error: ${error?.message || error}`);
      }
    };

    // Parse referral URL
    const handleReferralUrl = async (url) => {
      try {
        notify(`Incoming URL: ${url}`);

        if (!url) return;

        const parsedUrl = new URL(url);

        const referralId = parsedUrl.searchParams.get("referrerId");

        notify(`Deep link ID: ${referralId}`);
        await saveReferral(referralId, "Deep Link");
      } catch (error) {
        notify(`URL parsing error: ${error?.message || error}`);
      }
    };

    // Handle Google Play Install Referrer
    const checkInstallReferrer = async () => {
      try {
        const hasChecked = await AsyncStorage.getItem(
          REFERRAL_CHECKED_KEY
        );

        const rrr = await AsyncStorage.getItem(
          REFERRAL_KEY
        );
        notify("referral::",rrr);
        if (hasChecked === "true") {
          notify("Install referrer already checked");
          return;
        }

        notify("Checking Google Play Install Referrer...");

        const result = await getInstallReferrerAsync();
        notify(`Install Referrer result: ${JSON.stringify(result)}`);

        const rawReferrer =
          typeof result === "string"
            ? result
            : result?.installReferrer || "";

        notify(`Raw referrer: ${rawReferrer}`);

        const params = new URLSearchParams(rawReferrer);
        const referralId = params.get("referrerId");

        notify(`Install referral ID: ${referralId}`);

        if (referralId) {
          await saveReferral(referralId, "Google Play");
        }

        await AsyncStorage.setItem(REFERRAL_CHECKED_KEY, "true");
      } catch (error) {
        notify(`Install Referrer error: ${error?.message || error}`);
      }
    };

    // Handle app opened from referral link
    const checkInitialUrl = async () => {
      const initialUrl = await Linking.getInitialURL();
      notify(`initialUrl: ${initialUrl}`);
      if (initialUrl) {
        await handleReferralUrl(initialUrl);
      }
    };

    // Handle referral link when app is already running
    const subscription = Linking.addEventListener("url", ({ url }) => {
      handleReferralUrl(url);
    });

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