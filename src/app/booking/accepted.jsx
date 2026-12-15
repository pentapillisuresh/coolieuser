import { useEffect, useState, useCallback, useRef } from "react";
import { View, Text, ScrollView, TouchableOpacity, Alert, StatusBar, ActivityIndicator, Linking, Modal, TextInput, FlatList, KeyboardAvoidingView, Platform, Dimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter, useLocalSearchParams } from "expo-router";
import Icon from "react-native-vector-icons/Feather";
import Icon2 from "react-native-vector-icons/MaterialIcons";
import Icon3 from "react-native-vector-icons/FontAwesome5";
import MapView, { Marker } from "react-native-maps";
import * as Location from "expo-location";
import { getMessages, markAsRead, sendMessage as sendMessageApi } from "../../../services/api/chat";
import { getBookingById } from "../../../services/api/booking";
import { useBookingTracking } from "../../hooks/useBookingTracking";
import { socketService } from "../../../services/websocket/socket";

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

// ─── Status Config ──────────────────────────────────────────────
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

export default function BookingDetailsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const params = useLocalSearchParams();
  const bookingId = params.bookingId?.toString() || "";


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

  const flatListRef = useRef(null);

  // ─── Real-time Socket Hook ───
  const { workerLocation, jobStatus, isConnected } = useBookingTracking(bookingId ? Number(bookingId) : undefined);
  // Derived values
  const worker = booking?.Job?.Worker;
  const currentUserId = booking?.userId;
  console.log("currentUserId::", currentUserId)
  const workerUser = worker?.User;

  // Use socket status if available, else fallback to REST status
  const rawStatus = jobStatus?.bookingStatus || jobStatus?.jobStatus || booking?.status || "pending";
  const bookingStatus = rawStatus.replace(/-/g, "_");
  const statusConf = STATUS_CONFIG[bookingStatus] || STATUS_CONFIG.pending;
  const currentStepIdx = getStatusIndex(bookingStatus);

  const canChat = ["assigned", "accepted", "on_the_way", "arrived", "in_progress"].includes(bookingStatus);
  const showArrivedButton = bookingStatus === "on_the_way";
  const showContinueButton = ["arrived", "in_progress", "completed", "payment-pending"].includes(bookingStatus);

  // ─── Load Booking Data ─────────────────────────────────────
  const loadBooking = useCallback(async () => {
    if (!bookingId) return;
    try {
      const response = await getBookingById(Number(bookingId));
      setBooking(response.data);
      console.log("booking loc::",)
      const latitude = response.data.latitude
      const longitude = response.data.longitude
      setAddressLocation({ latitude, longitude })
    } catch (error) {
      console.error("Failed to fetch booking:", error);
    } finally {
      setLoading(false);
    }
  }, [bookingId]);

  useEffect(() => {
    loadBooking();
  }, [loadBooking]);

  // ─── Sync Socket Status to Booking State ───────────────────
  useEffect(() => {
    if (!jobStatus) return;
    setBooking((prev) => {
      if (!prev) return prev;
      return { ...prev, status: jobStatus.bookingStatus || jobStatus.jobStatus || prev.status };
    });
  }, [jobStatus]);

  // ─── Chat history loader ───────────────────────────────────
  const loadChatHistory = useCallback(async () => {
    if (!bookingId) return;
    setChatLoading(true);
    try {
      const res = await getMessages(Number(bookingId), { page: 1, limit: 100 });
      const items = res?.data?.data?.items || [];
      setMessages(items);

      // Mark everything as read
      await markAsRead(Number(bookingId)).catch(() => { });
      setUnreadCount(0);
    } catch (err) {
      console.warn("Failed to load chat history:", err?.message);
    } finally {
      setChatLoading(false);
    }
  }, [bookingId]);

  // ─── Unread counter (on mount + when socket pushes messages) ───
  useEffect(() => {
    if (!bookingId) return;
    const loadUnread = async () => {
      try {
        const res = await getMessages(Number(bookingId), { page: 1, limit: 100 });
        const items = res?.data?.data?.items || [];
        const unread = items.filter(
          (m) => m.senderId !== currentUserId && !m.readAt,
        ).length;
        setUnreadCount(unread);
      } catch { /* silent */ }
    };
    loadUnread();
  }, [bookingId, currentUserId]);

  // ─── Listen to real-time chat messages ─────────────────────
  useEffect(() => {
    const unsub = socketService.on("chat-message", async (data) => {
      if (Number(data.bookingId) !== Number(bookingId)) return;

      // Dedupe (in case history already contained this)
      setMessages((prev) => {
        if (prev.some((m) => m.id && m.id === data.id)) return prev;
        return [...prev, data];
      });

      // If chat is not open → increment unread badge
      if (!showChat && data.senderId !== currentUserId) {
        setUnreadCount((n) => n + 1);
      }

      // If chat is open and I'm not the sender → mark as read
      if (showChat && data.senderId !== currentUserId) {
        await markAsRead(Number(bookingId)).catch(() => { });
      }
    });
    return unsub;
  }, [bookingId, showChat, currentUserId]);

  // ─── Auto-scroll to latest message ─────────────────────────
  useEffect(() => {
    if (showChat && messages.length > 0) {
      setTimeout(() => {
        flatListRef.current?.scrollToEnd({ animated: true });
      }, 100);
    }
  }, [messages, showChat]);

  // ─── Opening the chat modal triggers history fetch + read ───
  const openChat = async () => {
    setShowChat(true);
    await loadChatHistory();
  };

  // ─── CUSTOMER LOCATION TRACKING ─────────────────────────────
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

            // Send customer location to backend (so worker can see it if needed)
            socketService.updateUserLocation(Number(bookingId), latitude, longitude);
          }
        );

        if (cancelled) { subscription.remove(); return; }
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

  // ─── Chat ──────────────────────────────────────────────────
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

  const handleContinue = () => {
    switch (bookingStatus) {
      case "arrived":
        router.push({ pathname: "/booking/arrived", params: { jobData: JSON.stringify(booking?.Job) } });
        break;
      case "in_progress":
        router.push({ pathname: "/booking/in-progress", params: { jobData: JSON.stringify(booking?.Job) } });
        break;
      case "completed":
      case "payment-pending":
        break;
    }
  };

  // ─── Loading / Error States ────────────────────────────────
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

            {bookingStatus === "on_the_way" && (
              <TouchableOpacity
                onPress={() => {
                  if (!workerLocation) return Alert.alert("Tracking", "Waiting for worker location...");
                  // If you have a live tracking screen with route:
                  // router.push({ pathname: "../LiveTrackingScreen", params: { bookingId, userLat, userLng } });
                }}
                style={{ flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, backgroundColor: "#EDE9FE", borderRadius: 50, paddingVertical: 13 }}
              >
                <Icon3 name="map-marked-alt" size={18} color="#7C3AED" />
                <Text style={{ fontSize: 14, fontWeight: "800", color: "#7C3AED" }}>Track</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* Live Tracking Map */}
        {bookingStatus === "on_the_way" && (
          <View style={{ backgroundColor: "#FFFFFF", borderRadius: 20, padding: 8, shadowColor: "#000", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 8, elevation: 3 }}>
            <Text style={{ fontSize: 14, fontWeight: "800", color: "#1F2937", margin: 8 }}>Live Worker Location</Text>

            {workerLocation ? (
              <MapView
                style={{ width: "100%", height: 220, borderRadius: 16 }}
                // If workerLocation updates, the map will snap to it automatically via `key` change trick
                // or we use `animateToRegion` via a ref. For simplicity, `region` prop is unmanaged but initialRegion is set.
                initialRegion={{
                  latitude: workerLocation.latitude,
                  longitude: workerLocation.longitude,
                  latitudeDelta: 0.02,
                  longitudeDelta: 0.02,
                }}
              >
                {addressLocation && <Marker coordinate={addressLocation} title="You" pinColor="#17381B" />}
                <Marker coordinate={workerLocation} title={workerUser?.name || "Worker"} pinColor="#2ECC71" />
              </MapView>
            ) : (
              <View style={{ height: 220, justifyContent: "center", alignItems: "center" }}>
                <ActivityIndicator color="#17381B" />
                <Text style={{ marginTop: 8, color: "#6B7280" }}>Waiting for worker location...</Text>
              </View>
            )}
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
    </View>
  );
}