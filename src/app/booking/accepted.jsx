import { useEffect, useState, useCallback, useRef, useMemo } from "react";
import {
  View, Text, ScrollView, TouchableOpacity, Alert, StatusBar, ActivityIndicator, Linking, Modal, TextInput, FlatList, KeyboardAvoidingView, Platform, Dimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter, useLocalSearchParams } from "expo-router";
import Icon from "react-native-vector-icons/Feather";
import Icon2 from "react-native-vector-icons/MaterialIcons";
import Icon3 from "react-native-vector-icons/FontAwesome5";
import Icon4 from "react-native-vector-icons/MaterialCommunityIcons";
import MapView, { Marker, Polyline, PROVIDER_GOOGLE } from "react-native-maps";
import * as Location from "expo-location";

import { getMessages, markAsRead } from "../../../services/api/chat";
import { cancelBooking, getBookingById } from "../../../services/api/booking";
import { useBookingTracking } from "../../hooks/useBookingTracking";
import { socketService } from "../../../services/websocket/socket";
import { cancelJob, disputeJob } from "../../../services/api/job";
import RaiseIssueModal from "../../components/RaiseIssueModal";

const { width } = Dimensions.get("window");

// ─── Progress Steps ─────────────────────────────────────────────
const STATUS_STEPS = [
  { key: "assigned", label: "Worker Assigned" },
  { key: "accepted", label: "Worker Accepted" },
  { key: "on_the_way", label: "Worker On The Way" },
  { key: "arrived", label: "Worker Arrived" },
  { key: "in_progress", label: "Work In Progress" },
  { key: "completed", label: "Completed" },
];

const getStatusIndex = (status) => {
  if (status === "payment-pending" || status === "completed") return STATUS_STEPS.length - 1;
  const normalized = String(status || "").replace(/-/g, "_");
  const idx = STATUS_STEPS.findIndex((s) => s.key === normalized);
  return idx >= 0 ? idx : 0;
};

const STATUS_CONFIG = {
  pending: { label: "Pending", color: "#6B7280", bg: "#F3F4F6" },
  assigned: { label: "Worker Assigned", color: "#2563EB", bg: "#DBEAFE" },
  accepted: { label: "Worker Accepted", color: "#16A34A", bg: "#DCFCE7" },
  on_the_way: { label: "Worker On The Way", color: "#7C3AED", bg: "#EDE9FE" },
  arrived: { label: "Worker Arrived", color: "#D97706", bg: "#FEF3C7" },
  in_progress: { label: "Work In Progress", color: "#D97706", bg: "#FEF3C7" },
  completed: { label: "Completed", color: "#16A34A", bg: "#DCFCE7" },
  "payment-pending": { label: "Payment Pending", color: "#F59E0B", bg: "#FEF3C7" },
  cancelled: { label: "Cancelled", color: "#DC2626", bg: "#FEE2E2" },
};

// ─── Dark map style (Uber-like) ─────────────────────────────────
const DARK_MAP_STYLE = [
  { elementType: "geometry", stylers: [{ color: "#1d1d1d" }] },
  { elementType: "labels.text.fill", stylers: [{ color: "#8a8a8a" }] },
  { elementType: "labels.text.stroke", stylers: [{ color: "#1d1d1d" }] },
  { featureType: "administrative", elementType: "geometry", stylers: [{ color: "#2a2a2a" }] },
  { featureType: "poi", stylers: [{ visibility: "on" }, { color: "#2b2b2b" }] },
  { featureType: "poi", elementType: "labels.text.fill", stylers: [{ color: "#6c6c6c" }] },
  { featureType: "poi.park", elementType: "geometry", stylers: [{ color: "#232323" }] },
  { featureType: "road", elementType: "geometry", stylers: [{ color: "#383838" }] },
  { featureType: "road", elementType: "geometry.stroke", stylers: [{ color: "#1e1e1e" }] },
  { featureType: "road", elementType: "labels.text.fill", stylers: [{ color: "#8a8a8a" }] },
  { featureType: "road.highway", elementType: "geometry", stylers: [{ color: "#4b4b4b" }] },
  { featureType: "road.highway", elementType: "geometry.stroke", stylers: [{ color: "#2a2a2a" }] },
  { featureType: "transit", elementType: "geometry", stylers: [{ color: "#2a2a2a" }] },
  { featureType: "water", elementType: "geometry", stylers: [{ color: "#0e1626" }] },
  { featureType: "water", elementType: "labels.text.fill", stylers: [{ color: "#4e6d70" }] },
];

// ─── Route helpers ──────────────────────────────────────────────
const GOOGLE_KEY = process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY;

const decodePolyline = (encoded) => {
  let index = 0, lat = 0, lng = 0;
  const path = [];
  while (index < encoded.length) {
    let b, shift = 0, result = 0;
    do { b = encoded.charCodeAt(index++) - 63; result |= (b & 0x1f) << shift; shift += 5; } while (b >= 0x20);
    lat += result & 1 ? ~(result >> 1) : result >> 1;
    shift = 0; result = 0;
    do { b = encoded.charCodeAt(index++) - 63; result |= (b & 0x1f) << shift; shift += 5; } while (b >= 0x20);
    lng += result & 1 ? ~(result >> 1) : result >> 1;
    path.push({ latitude: lat / 1e5, longitude: lng / 1e5 });
  }
  return path;
};

const haversine = (lat1, lon1, lat2, lon2) => {
  const R = 6371000;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
};

export default function BookingDetailsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const params = useLocalSearchParams();
  const bookingId = params.bookingId?.toString() || "";
  const [showIssueModal, setShowIssueModal] = useState(false);
  // State
  const [booking, setBooking] = useState(null);
  const [loading, setLoading] = useState(true);
  const [userLocation, setUserLocation] = useState(null);
  const [addressLocation, setAddressLocation] = useState(null);
  const [showChat, setShowChat] = useState(false);
  const [messages, setMessages] = useState([]);
  const [messageText, setMessageText] = useState("");
  const [chatLoading, setChatLoading] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [sending, setSending] = useState(false);
  const [disputing, setDisputing] = useState(false);

  // Route + ETA state
  const [routeCoords, setRouteCoords] = useState([]);
  const [routeMeta, setRouteMeta] = useState(null);   // { distanceM, durationS }
  const [hasFitted, setHasFitted] = useState(false);

  const flatListRef = useRef(null);
  const mapRef = useRef(null);
  const lastRouteFetchRef = useRef(0);

  // ─── Real-time Socket Hook ───
  const { workerLocation, jobStatus, isConnected } = useBookingTracking(
    bookingId ? Number(bookingId) : undefined,
  );

  const worker = booking?.Job?.Worker;
  const currentUserId = booking?.userId;
  const workerUser = worker?.User;

  // Normalize status
  const rawStatus = jobStatus?.bookingStatus || jobStatus?.jobStatus || booking?.status || "pending";
  const bookingStatus = rawStatus.replace(/-/g, "_");
  const statusConf = STATUS_CONFIG[bookingStatus] || STATUS_CONFIG.pending;
  const currentStepIdx = getStatusIndex(bookingStatus);

  const canChat = ["assigned", "accepted", "on_the_way", "arrived", "in_progress"].includes(bookingStatus);
  const showArrivedButton = bookingStatus === "on_the_way";
  const showContinueButton = ["arrived", "in_progress", "completed", "payment-pending"].includes(bookingStatus);
  const showTracking = bookingStatus === "on_the_way";
  const showPaymentPaid = bookingStatus === "payment-paid";

  // ─── Load Booking Data ─────────────────────────────────────
  const loadBooking = useCallback(async () => {
    if (!bookingId) return;
    try {
      const response = await getBookingById(Number(bookingId));
      setBooking(response.data);

      if (response.data?.latitude && response.data?.longitude) {
        setAddressLocation({
          latitude: Number(response.data.latitude),
          longitude: Number(response.data.longitude),
        });
      }
    } catch (error) {
      console.error("Failed to fetch booking:", error);
    } finally {
      setLoading(false);
    }
  }, [bookingId]);

  useEffect(() => { loadBooking(); }, [loadBooking]);

  // ─── Sync Socket Status ────────────────────────────────────
  useEffect(() => {
    if (!jobStatus) return;
    setBooking((prev) => {
      if (!prev) return prev;
      return { ...prev, status: jobStatus.bookingStatus || jobStatus.jobStatus || prev.status };
    });
  }, [jobStatus]);

  // ─── Fetch route worker → pickup ───────────────────────────
  const fetchRoute = useCallback(async (origin, dest) => {
    if (!GOOGLE_KEY || !origin || !dest) return;

    // Throttle: at most one call per 15 seconds
    const now = Date.now();
    if (now - lastRouteFetchRef.current < 15000) return;
    lastRouteFetchRef.current = now;

    try {
      const url = `https://maps.googleapis.com/maps/api/directions/json?origin=${origin.latitude},${origin.longitude}&destination=${dest.latitude},${dest.longitude}&mode=driving&key=${GOOGLE_KEY}`;
      const res = await fetch(url);
      const json = await res.json();

      if (json.status !== "OK" || !json.routes?.length) return;

      const leg = json.routes[0].legs?.[0];
      const points = json.routes[0].overview_polyline?.points;
      if (!leg || !points) return;

      setRouteCoords(decodePolyline(points));
      setRouteMeta({
        distanceM: leg.distance?.value || 0,
        durationS: leg.duration?.value || 0,
      });
    } catch (err) {
      console.warn("Route fetch error:", err);
    }
  }, []);

  // ─── Fetch route whenever worker location changes ──────────
  useEffect(() => {
    if (!showTracking) return;
    if (!workerLocation || !addressLocation) return;

    fetchRoute(
      { latitude: workerLocation.latitude, longitude: workerLocation.longitude },
      addressLocation,
    );
  }, [workerLocation, addressLocation, showTracking, fetchRoute]);

  // ─── Fit map to worker + pickup (once) ─────────────────────
  useEffect(() => {
    if (hasFitted || !mapRef.current) return;
    if (!workerLocation || !addressLocation) return;

    setHasFitted(true);
    setTimeout(() => {
      mapRef.current?.fitToCoordinates(
        [
          { latitude: workerLocation.latitude, longitude: workerLocation.longitude },
          addressLocation,
          ...routeCoords,
        ],
        {
          edgePadding: { top: 60, right: 60, bottom: 60, left: 60 },
          animated: true,
        },
      );
    }, 300);
  }, [workerLocation, addressLocation, routeCoords, hasFitted]);

  // ─── Chat logic (unchanged) ────────────────────────────────
  const loadChatHistory = useCallback(async () => {
    if (!bookingId) return;
    setChatLoading(true);
    try {
      const res = await getMessages(Number(bookingId), { page: 1, limit: 100 });
      const items = res?.data?.data?.items || [];
      setMessages(items);
      await markAsRead(Number(bookingId)).catch(() => { });
      setUnreadCount(0);
    } catch (err) {
      console.warn("Failed to load chat history:", err?.message);
    } finally {
      setChatLoading(false);
    }
  }, [bookingId]);

  useEffect(() => {
    if (!bookingId) return;
    const loadUnread = async () => {
      try {
        const res = await getMessages(Number(bookingId), { page: 1, limit: 100 });
        const items = res?.data?.data?.items || [];
        const unread = items.filter((m) => m.senderId !== currentUserId && !m.readAt).length;
        setUnreadCount(unread);
      } catch { /* silent */ }
    };
    loadUnread();
  }, [bookingId, currentUserId]);

  useEffect(() => {
    const unsub = socketService.on("chat-message", async (data) => {
      if (Number(data.bookingId) !== Number(bookingId)) return;
      setMessages((prev) => {
        if (prev.some((m) => m.id && m.id === data.id)) return prev;
        return [...prev, data];
      });
      if (!showChat && data.senderId !== currentUserId) setUnreadCount((n) => n + 1);
      if (showChat && data.senderId !== currentUserId) {
        await markAsRead(Number(bookingId)).catch(() => { });
      }
    });
    return unsub;
  }, [bookingId, showChat, currentUserId]);

  useEffect(() => {
    if (showChat && messages.length > 0) {
      setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 100);
    }
  }, [messages, showChat]);

  const openChat = async () => {
    setShowChat(true);
    await loadChatHistory();
  };

  // ─── Customer location tracking (unchanged) ────────────────
  useEffect(() => {
    if (bookingStatus !== "on_the_way" || !isConnected || !bookingId) return;

    let subscription = null;
    let cancelled = false;

    const startWatching = async () => {
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== "granted" || cancelled) return;

        subscription = await Location.watchPositionAsync(
          { accuracy: Location.Accuracy.High, distanceInterval: 10, timeInterval: 10000 },
          (location) => {
            if (cancelled) return;
            const { latitude, longitude } = location.coords;
            setUserLocation({ latitude, longitude });
            socketService.updateUserLocation(Number(bookingId), latitude, longitude);
          },
        );
      } catch (error) {
        console.warn("CUSTOMER LOCATION ERROR:", error);
      }
    };

    startWatching();
    return () => {
      cancelled = true;
      if (subscription) subscription.remove();
    };
  }, [bookingStatus, bookingId, isConnected]);

  // ─── Chat send ─────────────────────────────────────────────
  const handleSendMessage = async () => {
    const message = messageText.trim();
    if (!message) return;
    if (!isConnected) return Alert.alert("Connection", "Waiting for connection...");

    setSending(true);
    try {
      await socketService.sendChatMessage(Number(bookingId), message);
      setMessageText("");
    } finally {
      setSending(false);
    }
  };

  // ─── Handlers ──────────────────────────────────────────────
  const handleCall = () => {
    const phone = workerUser?.mobile;
    if (phone) Linking.openURL(`tel:${phone}`);
    else Alert.alert("No phone number available");
  };

  // ─── Open the cancel/issue reason modal ────────────────────
  const handleCancel = () => {
    if (!booking?.id) {
      Alert.alert("Error", "Booking not loaded yet.");
      return;
    }
    // Guard against non-cancellable statuses on the client too
    const nonCancellable = ["in_progress", "completed", "payment_pending", "payment-pending"];
    if (nonCancellable.includes(bookingStatus)) {
      Alert.alert(
        "Cannot Cancel",
        "This booking can no longer be cancelled because the work has already started or completed."
      );
      return;
    }
    setShowIssueModal(true);
  };

  // ─── Submit the booking cancellation ───────────────────────
  const handleSubmitCancel = async (reason) => {
    try {
      setDisputing(true);

      // Calls PATCH /bookings/:id/cancel  with { reason, reasonDetails }
      // Backend (cancelBookingWithReason) will:
      //   1. Mark booking CANCELLED
      //   2. Cancel any active Job
      //   3. Raise a Refund request for the refundable amount
      const res = await cancelBooking(Number(booking.id), {
        reason,
        reasonDetails: null,
      });

      setShowIssueModal(false);

      const refund = res?.data?.data?.refund || res?.data?.refund;

      Alert.alert(
        "Booking Cancelled",
        refund
          ? `Your booking has been cancelled. A refund of ₹${Number(refund.amount).toLocaleString(
            "en-IN"
          )} has been requested and is pending review.`
          : "Your booking has been cancelled.",
        [
          {
            text: "OK",
            onPress: () =>
              router.replace({ pathname: "/(tabs)/home" }),
          },
        ]
      );
    } catch (err) {
      const msg =
        err?.response?.data?.error ||
        err?.response?.data?.message ||
        "Failed to cancel booking. Please try again.";
      Alert.alert("Error", msg);
    } finally {
      setDisputing(false);
    }
  };

  const handleContinue = () => {
    switch (bookingStatus) {
      case "arrived":
        router.push({ pathname: "/booking/arrived", params: { jobData: JSON.stringify(booking?.Job) } });
        break;
      case "in_progress":
        router.push({ pathname: "/booking/in-progress", params: { jobData: JSON.stringify(booking?.Job) } });
        break;
    }
  };

  const recenterMap = () => {
    if (!mapRef.current || !workerLocation || !addressLocation) return;
    mapRef.current.fitToCoordinates(
      [
        { latitude: workerLocation.latitude, longitude: workerLocation.longitude },
        addressLocation,
        ...routeCoords,
      ],
      {
        edgePadding: { top: 60, right: 60, bottom: 60, left: 60 },
        animated: true,
      },
    );
  };

  // ─── Live distance + ETA text (from route) ─────────────────
  const distanceText = useMemo(() => {
    if (routeMeta?.distanceM) {
      const m = routeMeta.distanceM;
      return m < 1000 ? `${Math.round(m)} meters` : `${(m / 1000).toFixed(1)} km`;
    }
    // Fallback: haversine
    if (workerLocation && addressLocation) {
      const m = haversine(
        workerLocation.latitude,
        workerLocation.longitude,
        addressLocation.latitude,
        addressLocation.longitude,
      );
      return m < 1000 ? `${Math.round(m)} meters` : `${(m / 1000).toFixed(1)} km`;
    }
    return "—";
  }, [routeMeta, workerLocation, addressLocation]);

  const etaText = useMemo(() => {
    if (routeMeta?.durationS) {
      const mins = Math.max(1, Math.round(routeMeta.durationS / 60));
      return `${mins} min`;
    }
    if (workerLocation && addressLocation) {
      const m = haversine(
        workerLocation.latitude,
        workerLocation.longitude,
        addressLocation.latitude,
        addressLocation.longitude,
      );
      // ~25 km/h average
      const mins = Math.max(1, Math.round((m / 1000) / 25 * 60));
      return `${mins} min`;
    }
    return "—";
  }, [routeMeta, workerLocation, addressLocation]);

  // ─── Loading / Error ───────────────────────────────────────
  if (loading) {
    return (
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: "#F3F8EF" }}>
        <ActivityIndicator size="large" color="#17381B" />
        <Text style={{ marginTop: 12, color: "#6B7280" }}>Loading booking...</Text>
      </View>
    );
  }

  if (!booking) {
    return (
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: "#F3F8EF" }}>
        <Text style={{ color: "#6B7280" }}>Booking not found.</Text>
        <TouchableOpacity onPress={() => router.back()} style={{ marginTop: 12 }}>
          <Text style={{ color: "#17381B", fontWeight: "600" }}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  // ─── Render ────────────────────────────────────────────────
  return (
    <View style={{ flex: 1, backgroundColor: "#F3F8EF" }}>
      <StatusBar barStyle="light-content" translucent backgroundColor="transparent" />

      {/* Header */}
      <View style={{ backgroundColor: "#17381B", paddingTop: insets.top + 12, paddingHorizontal: 20, paddingBottom: 24 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 14, marginBottom: 8 }}>
          <TouchableOpacity onPress={() => router.back()} style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: "rgba(255,255,255,0.15)", alignItems: "center", justifyContent: "center" }}>
            <Icon name="arrow-left" size={20} color="#FFFFFF" />
          </TouchableOpacity>
          <Text style={{ fontSize: 20, fontWeight: "800", color: "#FFFFFF", flex: 1 }}>
            Booking #{booking.id}
          </Text>
        </View>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: statusConf.bg, borderRadius: 12, padding: 10, alignSelf: "flex-start" }}>
          <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: statusConf.color }} />
          <Text style={{ fontSize: 13, fontWeight: "700", color: statusConf.color }}>{statusConf.label}</Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 24 }} showsVerticalScrollIndicator={false}>
        {/* Worker Card */}
        <View style={{ backgroundColor: "#FFFFFF", borderRadius: 20, padding: 18, shadowColor: "#000", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 8, elevation: 3 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 14, marginBottom: 16 }}>
            <View style={{ position: "relative" }}>
              <View style={{ width: 72, height: 72, borderRadius: 20, backgroundColor: "#17381B", alignItems: "center", justifyContent: "center" }}>
                <Text style={{ fontSize: 32, color: "#FFFFFF" }}>{workerUser?.name?.charAt(0) || "W"}</Text>
              </View>
              <View style={{ position: "absolute", bottom: -4, right: -4, width: 22, height: 22, borderRadius: 11, backgroundColor: "#16A34A", alignItems: "center", justifyContent: "center", borderWidth: 2, borderColor: "#FFFFFF" }}>
                <Icon2 name="verified" size={11} color="#FFFFFF" />
              </View>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 18, fontWeight: "900", color: "#1F2937" }}>{workerUser?.name || "Worker"}</Text>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 4, marginTop: 3 }}>
                <Icon2 name="star" size={13} color="#F59E0B" />
                <Text style={{ fontSize: 13, fontWeight: "700", color: "#1F2937" }}>{worker?.rating || 4.8}</Text>
                <Text style={{ fontSize: 12, color: "#6B7280" }}>· {worker?.experience || 0} yrs</Text>
              </View>
            </View>
          </View>

          <View style={{ flexDirection: "row", gap: 10 }}>
            <TouchableOpacity onPress={handleCall} style={{ flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, backgroundColor: "#DCFCE7", borderRadius: 50, paddingVertical: 13 }}>
              <Icon name="phone" size={18} color="#16A34A" />
              <Text style={{ fontSize: 14, fontWeight: "800", color: "#16A34A" }}>Call</Text>
            </TouchableOpacity>

            {canChat && (
              <TouchableOpacity
                onPress={openChat}
                style={{ flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, backgroundColor: "#E8F5E9", borderRadius: 50, paddingVertical: 13, position: "relative" }}
              >
                <Icon name="message-square" size={18} color="#17381B" />
                <Text style={{ fontSize: 14, fontWeight: "800", color: "#17381B" }}>Chat</Text>
                {unreadCount > 0 && (
                  <View style={{ position: "absolute", top: -4, right: -4, minWidth: 18, height: 18, borderRadius: 9, backgroundColor: "#EF4444", alignItems: "center", justifyContent: "center", paddingHorizontal: 4 }}>
                    <Text style={{ fontSize: 10, fontWeight: "900", color: "#FFFFFF" }}>
                      {unreadCount > 9 ? "9+" : unreadCount}
                    </Text>
                  </View>
                )}
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* ═══════════════════════════════════════════════════════
            LIVE TRACKING SECTION — Uber-style
        ═══════════════════════════════════════════════════════ */}
        {showTracking && (
          <View style={{
            backgroundColor: "#111",
            borderRadius: 24,
            overflow: "hidden",
            shadowColor: "#000",
            shadowOffset: { width: 0, height: 6 },
            shadowOpacity: 0.25,
            shadowRadius: 16,
            elevation: 10,
          }}>
            {/* Map */}
            <View style={{ height: 280, position: "relative" }}>
              {workerLocation && addressLocation ? (
                <MapView
                  ref={mapRef}
                  provider={PROVIDER_GOOGLE}
                  style={{ flex: 1 }}
                  initialRegion={{
                    latitude:
                      (workerLocation.latitude + addressLocation.latitude) / 2,
                    longitude:
                      (workerLocation.longitude + addressLocation.longitude) / 2,
                    latitudeDelta: 0.02,
                    longitudeDelta: 0.02,
                  }}
                  customMapStyle={DARK_MAP_STYLE}
                  showsUserLocation={false}
                  showsMyLocationButton={false}
                  toolbarEnabled={false}
                  loadingEnabled
                  loadingIndicatorColor="#FF6B35"
                  loadingBackgroundColor="#111"
                >
                  {/* Route polyline */}
                  {routeCoords.length > 1 && (
                    <>
                      <Polyline
                        coordinates={routeCoords}
                        strokeWidth={7}
                        strokeColor="rgba(255,255,255,0.15)"
                      />
                      <Polyline
                        coordinates={routeCoords}
                        strokeWidth={4}
                        strokeColor="#FFFFFF"
                        lineCap="round"
                        lineJoin="round"
                      />
                    </>
                  )}

                  {/* Worker marker — vehicle icon */}
                  <Marker
                    coordinate={{
                      latitude: workerLocation.latitude,
                      longitude: workerLocation.longitude,
                    }}
                    anchor={{ x: 0.5, y: 0.5 }}
                  >
                    <View style={{
                      width: 44, height: 44, borderRadius: 12,
                      backgroundColor: "#FACC15",
                      alignItems: "center", justifyContent: "center",
                      borderWidth: 3, borderColor: "#111",
                      shadowColor: "#000", shadowOpacity: 0.5,
                      shadowRadius: 6, shadowOffset: { width: 0, height: 3 },
                      elevation: 8,
                    }}>
                      <Icon4 name="bike-fast" size={22} color="#111" />
                    </View>
                  </Marker>

                  {/* Pickup marker */}
                  <Marker
                    coordinate={addressLocation}
                    anchor={{ x: 0.5, y: 0.5 }}
                  >
                    <View style={{ alignItems: "center" }}>
                      <View style={{
                        width: 20, height: 20, borderRadius: 10,
                        backgroundColor: "#FFFFFF",
                        alignItems: "center", justifyContent: "center",
                        borderWidth: 3, borderColor: "#111",
                      }}>
                        <View style={{
                          width: 6, height: 6, borderRadius: 3,
                          backgroundColor: "#111",
                        }} />
                      </View>
                      <View style={{
                        backgroundColor: "#111",
                        paddingHorizontal: 10, paddingVertical: 4,
                        borderRadius: 8,
                        marginTop: 6,
                        borderWidth: 1, borderColor: "rgba(255,255,255,0.15)",
                      }}>
                        <Text style={{ color: "#FFFFFF", fontSize: 11, fontWeight: "700" }}>
                          Pickup spot
                        </Text>
                      </View>
                    </View>
                  </Marker>
                </MapView>
              ) : (
                <View style={{
                  flex: 1, alignItems: "center", justifyContent: "center",
                  backgroundColor: "#1a1a1a",
                }}>
                  <ActivityIndicator color="#FF6B35" />
                  <Text style={{ color: "#FFFFFF", marginTop: 10, fontSize: 12 }}>
                    Waiting for worker to start journey...
                  </Text>
                </View>
              )}

              {/* Distance bubble — top-right */}
              {workerLocation && addressLocation && (
                <View style={{
                  position: "absolute",
                  top: 12, right: 12,
                  backgroundColor: "#111",
                  paddingHorizontal: 12, paddingVertical: 6,
                  borderRadius: 20,
                  borderWidth: 1, borderColor: "rgba(255,255,255,0.15)",
                }}>
                  <Text style={{ color: "#FFFFFF", fontSize: 13, fontWeight: "800" }}>
                    {distanceText}
                  </Text>
                </View>
              )}

              {/* Live indicator — top-left */}
              {workerLocation && (
                <View style={{
                  position: "absolute",
                  top: 12, left: 12,
                  flexDirection: "row", alignItems: "center", gap: 6,
                  backgroundColor: "rgba(16,185,129,0.9)",
                  paddingHorizontal: 10, paddingVertical: 5,
                  borderRadius: 20,
                }}>
                  <View style={{
                    width: 6, height: 6, borderRadius: 3,
                    backgroundColor: "#FFFFFF",
                  }} />
                  <Text style={{ color: "#FFFFFF", fontSize: 10, fontWeight: "800", letterSpacing: 0.5 }}>
                    LIVE
                  </Text>
                </View>
              )}

              {/* Recenter button — bottom-right */}
              <TouchableOpacity
                onPress={recenterMap}
                style={{
                  position: "absolute",
                  bottom: 12, right: 12,
                  width: 44, height: 44, borderRadius: 22,
                  backgroundColor: "#111",
                  alignItems: "center", justifyContent: "center",
                  borderWidth: 1, borderColor: "rgba(255,255,255,0.15)",
                  shadowColor: "#000", shadowOpacity: 0.5,
                  shadowRadius: 6, shadowOffset: { width: 0, height: 2 },
                  elevation: 6,
                }}
              >
                <Icon name="crosshair" size={18} color="#FFFFFF" />
              </TouchableOpacity>

              {/* Live pulse — bottom-left */}
              {workerLocation && (
                <View style={{
                  position: "absolute",
                  bottom: 12, left: 12,
                  width: 44, height: 44, borderRadius: 22,
                  backgroundColor: "#111",
                  alignItems: "center", justifyContent: "center",
                  borderWidth: 1, borderColor: "rgba(255,255,255,0.15)",
                }}>
                  <Icon3 name="satellite-dish" size={16} color="#FFFFFF" />
                </View>
              )}
            </View>

            {/* Bottom sheet with ETA + details */}
            <View style={{
              backgroundColor: "#111",
              padding: 20,
              borderTopLeftRadius: 24,
              borderTopRightRadius: 24,
              marginTop: -20,
            }}>
              {/* ETA */}
              <View style={{ alignItems: "center", marginBottom: 16 }}>
                <Text style={{ color: "#FFFFFF", fontSize: 22, fontWeight: "900" }}>
                  Pick-up in {etaText}
                </Text>
                <Text style={{ color: "rgba(255,255,255,0.5)", fontSize: 12, marginTop: 4 }}>
                  {workerUser?.name || "Worker"} is on the way
                </Text>
              </View>

              {/* PIN / OTP banner */}
              {booking?.Job?.confirmationOtp && (
                <View style={{
                  flexDirection: "row", alignItems: "center",
                  backgroundColor: "#2563EB",
                  borderRadius: 14,
                  padding: 14,
                  marginBottom: 12,
                }}>
                  <Icon4 name="dots-grid" size={22} color="#FFFFFF" />
                  <Text style={{
                    color: "#FFFFFF", fontSize: 13, fontWeight: "700",
                    marginLeft: 12, flex: 1,
                  }}>
                    Your PIN
                  </Text>
                  <Text style={{
                    color: "#FFFFFF", fontSize: 30, fontWeight: "900",
                    letterSpacing: 6,
                  }}>
                    {booking.Job.confirmationOtp}
                  </Text>
                </View>
              )}

              {/* Auto details card */}
              <View style={{
                backgroundColor: "#1a1a1a",
                borderRadius: 16,
                padding: 16,
                borderWidth: 1, borderColor: "rgba(255,255,255,0.08)",
              }}>
                <Text style={{
                  color: "rgba(255,255,255,0.5)",
                  fontSize: 11, fontWeight: "700",
                  letterSpacing: 1, textTransform: "uppercase",
                }}>
                  {worker?.profession || "Service"}
                </Text>
                <Text style={{
                  color: "#FFFFFF", fontSize: 17, fontWeight: "800",
                  marginTop: 4,
                }}>
                  Meet at the pickup point
                </Text>
                <View style={{
                  flexDirection: "row", alignItems: "center", gap: 6,
                  marginTop: 10,
                }}>
                  <View style={{
                    backgroundColor: "#DCFCE7",
                    paddingHorizontal: 8, paddingVertical: 3,
                    borderRadius: 6,
                  }}>
                    <Text style={{
                      color: "#16A34A", fontSize: 10, fontWeight: "800",
                    }}>
                      {booking.paymentStatus === "paid" ? "PAID" : "CASH"}
                    </Text>
                  </View>
                  <Text style={{ color: "rgba(255,255,255,0.6)", fontSize: 12 }}>
                    ₹{parseFloat(booking.totalAmount || 0).toFixed(0)}
                  </Text>
                </View>
              </View>
            </View>
          </View>
        )}

        {/* Progress Timeline */}
        <View style={{ backgroundColor: "#FFFFFF", borderRadius: 20, padding: 18, shadowColor: "#000", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 8, elevation: 3 }}>
          <Text style={{ fontSize: 16, fontWeight: "800", color: "#1F2937", marginBottom: 16 }}>Booking Progress</Text>
          {STATUS_STEPS.map((step, i) => {
            const done = i < currentStepIdx;
            const active = i === currentStepIdx;
            return (
              <View key={step.key} style={{ flexDirection: "row", alignItems: "flex-start", gap: 14 }}>
                <View style={{ alignItems: "center" }}>
                  <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: done ? "#16A34A" : active ? "#17381B" : "#F3F8EF", alignItems: "center", justifyContent: "center", borderWidth: active ? 2 : 0, borderColor: active ? "#2ECC71" : "transparent" }}>
                    {done ? <Icon name="check" size={16} color="#FFFFFF" /> : active ? <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: "#FFFFFF" }} /> : <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: "#D1D5DB" }} />}
                  </View>
                  {i < STATUS_STEPS.length - 1 && <View style={{ width: 2, height: 28, backgroundColor: done ? "#16A34A" : "#E5E7EB", marginTop: 2, marginBottom: 2 }} />}
                </View>
                <View style={{ paddingTop: 6, flex: 1, paddingBottom: i < STATUS_STEPS.length - 1 ? 16 : 0 }}>
                  <Text style={{ fontSize: 14, fontWeight: active || done ? "700" : "500", color: done ? "#1F2937" : active ? "#17381B" : "#9CA3AF" }}>{step.label}</Text>
                  {active && <Text style={{ fontSize: 12, color: "#6B7280", marginTop: 2 }}>Current stage</Text>}
                </View>
              </View>
            );
          })}
        </View>

        {/* Booking Details */}
        <View style={{ backgroundColor: "#FFFFFF", borderRadius: 20, padding: 16, gap: 10, shadowColor: "#000", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 8, elevation: 3 }}>
          <Text style={{ fontSize: 16, fontWeight: "800", color: "#1F2937", marginBottom: 4 }}>Booking Details</Text>
          {[
            { icon: "map-pin", text: booking.address, color: "#DC2626" },
            { icon: "calendar", text: booking.scheduledDate, color: "#2563EB" },
            { icon: "clock", text: booking.scheduledTime?.slice(0, 5), color: "#16A34A" },
          ].map((item, i) => (
            <View key={i} style={{ flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: "#F3F8EF", borderRadius: 12, padding: 12 }}>
              <Icon name={item.icon} size={16} color={item.color} />
              <Text style={{ fontSize: 14, color: "#1F2937", flex: 1 }}>{item.text}</Text>
            </View>
          ))}
        </View>

        {/* CTA Buttons */}
        {showArrivedButton && (
          <TouchableOpacity disabled style={{ borderRadius: 50, paddingVertical: 18, alignItems: "center", justifyContent: "center", backgroundColor: "#E5E7EB" }}>
            <Text style={{ fontSize: 16, fontWeight: "800", color: "#6B7280" }}>Waiting for worker to arrive...</Text>
          </TouchableOpacity>
        )}

        {showPaymentPaid && (
          <TouchableOpacity onPress={handleCancel} style={{ borderRadius: 50, paddingVertical: 18, alignItems: "center", justifyContent: "center", backgroundColor: "#E5E7EB" }} >
            <Text style={{ fontSize: 16, fontWeight: "800", color: "#6B7280" }}>Cancel</Text>
          </TouchableOpacity>
        )}

        {showContinueButton && (
          <TouchableOpacity onPress={handleContinue} activeOpacity={0.85}>
            <View style={{ borderRadius: 50, paddingVertical: 18, alignItems: "center", justifyContent: "center", backgroundColor: "#17381B", shadowColor: "#17381B", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8, elevation: 4 }}>
              <Text style={{ fontSize: 16, fontWeight: "800", color: "#FFFFFF" }}>
                {bookingStatus === "payment-pending" ? "Complete Payment →" : "Continue →"}
              </Text>
            </View>
          </TouchableOpacity>
        )}
      </ScrollView>

      {/* Chat Modal */}
      <Modal visible={showChat} animationType="slide" transparent>
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.4)", justifyContent: "flex-end" }}>
          <View style={{ backgroundColor: "#FFFFFF", borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 16, height: "75%" }}>
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
              <Text style={{ fontSize: 18, fontWeight: "800", color: "#1F2937" }}>
                Chat with {workerUser?.name || "Worker"}
              </Text>
              <TouchableOpacity onPress={() => setShowChat(false)}>
                <Icon name="x" size={24} color="#6B7280" />
              </TouchableOpacity>
            </View>

            {chatLoading ? (
              <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
                <ActivityIndicator color="#17381B" />
                <Text style={{ marginTop: 8, color: "#6B7280" }}>Loading messages...</Text>
              </View>
            ) : (
              <FlatList
                ref={flatListRef}
                data={messages}
                keyExtractor={(item, idx) => (item.id ? String(item.id) : `tmp-${idx}`)}
                contentContainerStyle={{ paddingVertical: 8 }}
                onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: true })}
                renderItem={({ item }) => {
                  const isMine = Number(item.senderId) === currentUserId || item.senderType === "user";
                  return (
                    <View style={{ alignSelf: isMine ? "flex-end" : "flex-start", backgroundColor: isMine ? "#17381B" : "#F3F8EF", padding: 10, borderRadius: 12, marginVertical: 4, maxWidth: "80%" }}>
                      <Text style={{ color: isMine ? "#FFFFFF" : "#1F2937", fontSize: 14 }}>{item.message}</Text>
                      <Text style={{ fontSize: 9, color: isMine ? "rgba(255,255,255,0.6)" : "#9CA3AF", marginTop: 4, textAlign: isMine ? "right" : "left" }}>
                        {item.createdAt ? new Date(item.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : ""}
                      </Text>
                    </View>
                  );
                }}
                ListEmptyComponent={<Text style={{ textAlign: "center", color: "#6B7280", marginTop: 24 }}>No messages yet. Start the conversation!</Text>}
              />
            )}

            <View style={{ flexDirection: "row", alignItems: "center", gap: 8, borderTopWidth: 1, borderTopColor: "#F3F8EF", paddingTop: 12 }}>
              <TextInput
                style={{ flex: 1, backgroundColor: "#F3F8EF", borderRadius: 24, paddingHorizontal: 16, paddingVertical: 10, fontSize: 14 }}
                placeholder="Type a message..."
                placeholderTextColor="#9CA3AF"
                value={messageText}
                onChangeText={setMessageText}
                multiline
              />
              <TouchableOpacity
                onPress={handleSendMessage}
                disabled={sending || !messageText.trim()}
                style={{ backgroundColor: "#17381B", borderRadius: 24, padding: 12, opacity: sending || !messageText.trim() ? 0.5 : 1 }}
              >
                {sending ? <ActivityIndicator size="small" color="#FFFFFF" /> : <Icon name="send" size={18} color="#FFFFFF" />}
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
      <RaiseIssueModal
        visible={showIssueModal}
        onClose={() => setShowIssueModal(false)}
        onSubmit={handleSubmitCancel}
        loading={disputing}
        workerName={workerUser?.name || null}
        title="Cancel Booking"
        subtitle="Tell us why you want to cancel this booking. Our team will review it and process a refund if applicable."
        submitLabel="Cancel Booking"
      />
    </View>
  );
}