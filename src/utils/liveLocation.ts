// src/utils/liveLocation.js
import * as Location from "expo-location";

export const getCurrentLocation = async () => {
  try {
    console.log("1. Checking permissions");

    const { status } = await Location.getForegroundPermissionsAsync();

    if (status !== "granted") {
      const perm = await Location.requestForegroundPermissionsAsync();

      if (perm.status !== "granted") {
        console.warn("Location permission denied");
        return null;
      }
    }

    console.log("2. Checking location services");

    const servicesEnabled = await Location.hasServicesEnabledAsync();

    if (!servicesEnabled) {
      console.warn("Location services disabled");
      return null;
    }

    console.log("3. Getting last known location");

    // First try cached location
    let loc = await Location.getLastKnownPositionAsync({
      maxAge: 60000,
      requiredAccuracy: 1000,
    });

    console.log("4. Last known location:", loc);

    // If cached location is unavailable, fetch current location
    if (!loc) {
      console.log("5. Fetching current GPS location");

      loc = await Location.getCurrentPositionAsync({});

      console.log("6. Current location received:", loc);
    }

    if (!loc?.coords) {
      console.warn("Unable to get coordinates");
      return null;
    }

    const { latitude, longitude } = loc.coords;

    console.log("7. Coordinates:", latitude, longitude);

    const address = await Location.reverseGeocodeAsync({
      latitude,
      longitude,
    });

    console.log("8. Address:", address);

    const place = address?.[0];

    return {
      latitude,
      longitude,
      city: place?.city || place?.subregion || place?.district || "",
      state: place?.region || "",
      country: place?.country || "",
    };

  } catch (error: any) {
    console.warn("getCurrentLocation error:", error);
    return null;
  }
};
