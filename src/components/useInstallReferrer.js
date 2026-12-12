
import { useEffect, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { getInstallReferrerAsync } from "expo-application";

export const useInstallReferrer = () => {
  const [referrerId, setReferrerId] = useState(null);

  useEffect(() => {
    let mounted = true;

    const checkReferrer = async () => {
      try {
        const hasChecked = await AsyncStorage.getItem("referral_checked");

        if (hasChecked === "true") {
          const savedReferrer = await AsyncStorage.getItem(
            "pending_referrer_id"
          );

          if (mounted && savedReferrer) {
            setReferrerId(savedReferrer);
          }
          return;
        }

        const result = await getInstallReferrerAsync();

        console.log("Install Referrer:", result);

        // Extract referrer string
        const rawReferrer =
          typeof result === "string"
            ? result
            : result?.installReferrer || "";

        // Parse referrerId
        const params = new URLSearchParams(rawReferrer);
        const id = params.get("referrerId");

        if (id) {
          await AsyncStorage.setItem("pending_referrer_id", id);

          if (mounted) {
            setReferrerId(id);
          }
        }

        await AsyncStorage.setItem("referral_checked", "true");

      } catch (error) {
        console.warn("Failed to read install referrer:", error);
      }
    };

    checkReferrer();

    return () => {
      mounted = false;
    };
  }, []);

  return referrerId;
};
