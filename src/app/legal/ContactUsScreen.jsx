import React from "react";
import {
  View, Text, ScrollView, TouchableOpacity, Linking,
  StatusBar, Alert, Platform,
} from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  ArrowLeft, Mail, Phone, MapPin, Globe, MessageCircle,
  Building2, Clock, ExternalLink,
} from "lucide-react-native";

const C = {
  orange: "#FF6B35",
  white: "#FFFFFF",
  bg: "#F4F6FA",
  text2: "#6B7280",
  border: "#E5E7EB",
  success: "#10B981",
  dark: "#1A1A2E",
  blue: "#2563EB",
  green: "#25D366",   // WhatsApp green
};

// ─── Business contact details ──────────────────────────────────
const COMPANY = {
  legalName: "SHAHILL'S ENTERPRISES",
  brandName: "COOLIE",
  addressLines: [
    "D.NO.49-8-2/2/8, 4F, FLAT NO.502",
    "AKKAYYAPALEM",
    "Visakhapatnam - 530016",
    "Andhra Pradesh, India",
  ],
  website: "https://coolieglobal.com/",
  supportEmail: "shahillchaitanya1437@gmail.com",
  supportPhone: "+91 77803 63127",
  supportPhoneRaw: "+917780363127",
  whatsappRaw: "917780363127",
  contactPerson: "PEDAPATI RAJITHA",
};

// ─── Helper ────────────────────────────────────────────────────
const openURL = async (url, fallbackMsg) => {
  try {
    const supported = await Linking.canOpenURL(url);
    if (!supported) {
      Alert.alert("Not available", fallbackMsg || "This action is not supported on your device.");
      return;
    }
    await Linking.openURL(url);
  } catch (err) {
    Alert.alert("Error", fallbackMsg || "Could not open this link.");
  }
};

// ─── Reusable ContactRow ───────────────────────────────────────
function ContactRow({ icon: Icon, label, value, actionLabel, onPress, color = C.orange }) {
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.7}
      style={{
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: C.white,
        borderRadius: 14,
        padding: 14,
        marginBottom: 10,
        borderWidth: 1,
        borderColor: C.border,
        shadowColor: "#000",
        shadowOpacity: 0.02,
        shadowRadius: 4,
        shadowOffset: { width: 0, height: 2 },
        elevation: 1,
      }}
    >
      <View style={{
        width: 42, height: 42, borderRadius: 12,
        backgroundColor: color + "15",
        alignItems: "center", justifyContent: "center",
        marginRight: 12,
      }}>
        <Icon size={18} color={color} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ color: C.text2, fontSize: 11, fontWeight: "600", marginBottom: 2 }}>
          {label}
        </Text>
        <Text style={{ color: C.dark, fontSize: 14, fontWeight: "700" }} numberOfLines={2}>
          {value}
        </Text>
      </View>
      {actionLabel && (
        <View style={{
          backgroundColor: color + "15",
          paddingHorizontal: 10, paddingVertical: 5,
          borderRadius: 8,
        }}>
          <Text style={{ color, fontSize: 11, fontWeight: "800" }}>{actionLabel}</Text>
        </View>
      )}
    </TouchableOpacity>
  );
}

// ═══════════════════════════════════════════════════════════════
export default function ContactUsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const handleEmail = () =>
    openURL(
      `mailto:${COMPANY.supportEmail}?subject=${encodeURIComponent("Coolie App Support Request")}`,
      "No email app available on this device.",
    );

  const handleCall = () =>
    openURL(`tel:${COMPANY.supportPhoneRaw}`, "Calling is not available on this device.");

  const handleWhatsApp = () =>
    openURL(
      `https://wa.me/${COMPANY.whatsappRaw}?text=${encodeURIComponent(
        "Hello Coolie Support, I need help with my booking.",
      )}`,
      "WhatsApp is not installed on this device.",
    );

  const handleWebsite = () =>
    openURL(COMPANY.website, "Could not open website.");

  const handleMaps = () => {
    const query = encodeURIComponent(
      `${COMPANY.legalName}, ${COMPANY.addressLines.join(", ")}`,
    );
    const url = Platform.select({
      ios: `maps:0,0?q=${query}`,
      android: `geo:0,0?q=${query}`,
    });
    openURL(url || `https://www.google.com/maps/search/?api=1&query=${query}`, "Maps app not available.");
  };

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <StatusBar barStyle="light-content" backgroundColor={C.orange} />

      {/* ── Header ─────────────────────────────────────────── */}
      <View style={{
        backgroundColor: C.orange,
        paddingTop: insets.top + 12,
        paddingHorizontal: 16,
        paddingBottom: 24,
        borderBottomLeftRadius: 28,
        borderBottomRightRadius: 28,
      }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <TouchableOpacity
            onPress={() => router.back()}
            style={{
              width: 40, height: 40, borderRadius: 12,
              backgroundColor: "rgba(255,255,255,0.15)",
              alignItems: "center", justifyContent: "center",
            }}
          >
            <ArrowLeft size={20} color={C.white} />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={{ color: C.white, fontSize: 20, fontWeight: "900" }}>
              Contact Us
            </Text>
            <Text style={{ color: "rgba(255,255,255,0.75)", fontSize: 12, marginTop: 2 }}>
              We're here to help you
            </Text>
          </View>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={{
          padding: 16,
          paddingBottom: insets.bottom + 32,
          gap: 16,
        }}
        showsVerticalScrollIndicator={false}
      >
        {/* ── Hero card ─────────────────────────────────────── */}
        <View style={{
          backgroundColor: C.dark,
          borderRadius: 20,
          padding: 20,
          alignItems: "center",
          shadowColor: "#000",
          shadowOpacity: 0.15,
          shadowRadius: 12,
          shadowOffset: { width: 0, height: 6 },
          elevation: 6,
        }}>
          <View style={{
            width: 64, height: 64, borderRadius: 32,
            backgroundColor: "rgba(255,107,53,0.2)",
            alignItems: "center", justifyContent: "center",
            marginBottom: 12,
          }}>
            <MessageCircle size={30} color={C.orange} />
          </View>
          <Text style={{ color: C.white, fontSize: 18, fontWeight: "900" }}>
            Need Help?
          </Text>
          <Text style={{
            color: "rgba(255,255,255,0.6)",
            fontSize: 12,
            textAlign: "center",
            marginTop: 6,
            lineHeight: 18,
          }}>
            Our support team is available to assist you with bookings, payments, worker issues, and account help.
          </Text>
        </View>

        {/* ── Quick Actions ─────────────────────────────────── */}
        <View style={{ flexDirection: "row", gap: 10 }}>
          {/* Call */}
          <TouchableOpacity
            onPress={handleCall}
            activeOpacity={0.85}
            style={{
              flex: 1,
              backgroundColor: C.success + "15",
              borderRadius: 14,
              padding: 14,
              alignItems: "center",
              borderWidth: 1,
              borderColor: C.success + "40",
            }}
          >
            <Phone size={22} color={C.success} />
            <Text style={{ color: C.success, fontSize: 13, fontWeight: "800", marginTop: 6 }}>
              Call
            </Text>
            <Text style={{ color: C.text2, fontSize: 10, marginTop: 2 }}>
              Instant support
            </Text>
          </TouchableOpacity>

          {/* WhatsApp */}
          <TouchableOpacity
            onPress={handleWhatsApp}
            activeOpacity={0.85}
            style={{
              flex: 1,
              backgroundColor: C.green + "15",
              borderRadius: 14,
              padding: 14,
              alignItems: "center",
              borderWidth: 1,
              borderColor: C.green + "40",
            }}
          >
            <MessageCircle size={22} color={C.green} />
            <Text style={{ color: C.green, fontSize: 13, fontWeight: "800", marginTop: 6 }}>
              WhatsApp
            </Text>
            <Text style={{ color: C.text2, fontSize: 10, marginTop: 2 }}>
              Chat with us
            </Text>
          </TouchableOpacity>

          {/* Email */}
          <TouchableOpacity
            onPress={handleEmail}
            activeOpacity={0.85}
            style={{
              flex: 1,
              backgroundColor: C.blue + "15",
              borderRadius: 14,
              padding: 14,
              alignItems: "center",
              borderWidth: 1,
              borderColor: C.blue + "40",
            }}
          >
            <Mail size={22} color={C.blue} />
            <Text style={{ color: C.blue, fontSize: 13, fontWeight: "800", marginTop: 6 }}>
              Email
            </Text>
            <Text style={{ color: C.text2, fontSize: 10, marginTop: 2 }}>
              24 hour reply
            </Text>
          </TouchableOpacity>
        </View>

        {/* ── Contact Details ───────────────────────────────── */}
        <View>
          <Text style={{
            color: C.text2, fontSize: 10, fontWeight: "700",
            letterSpacing: 1, marginBottom: 8, textTransform: "uppercase",
          }}>
            Contact Details
          </Text>

          <ContactRow
            icon={Phone}
            label="Support Phone"
            value={COMPANY.supportPhone}
            actionLabel="CALL"
            onPress={handleCall}
            color={C.success}
          />

          <ContactRow
            icon={MessageCircle}
            label="WhatsApp"
            value={COMPANY.supportPhone}
            actionLabel="CHAT"
            onPress={handleWhatsApp}
            color={C.green}
          />

          <ContactRow
            icon={Mail}
            label="Support Email"
            value={COMPANY.supportEmail}
            actionLabel="SEND"
            onPress={handleEmail}
            color={C.blue}
          />

          <ContactRow
            icon={Globe}
            label="Website"
            value={COMPANY.website}
            actionLabel="OPEN"
            onPress={handleWebsite}
            color={C.orange}
          />
        </View>

        {/* ── Registered Office ─────────────────────────────── */}
        <View>
          <Text style={{
            color: C.text2, fontSize: 10, fontWeight: "700",
            letterSpacing: 1, marginBottom: 8, textTransform: "uppercase",
          }}>
            Registered Office
          </Text>

          <View style={{
            backgroundColor: C.white,
            borderRadius: 16,
            padding: 16,
            borderWidth: 1,
            borderColor: C.border,
          }}>
            {/* Company Name */}
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 12 }}>
              <View style={{
                width: 44, height: 44, borderRadius: 12,
                backgroundColor: C.orange + "15",
                alignItems: "center", justifyContent: "center",
              }}>
                <Building2 size={20} color={C.orange} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ color: C.dark, fontSize: 15, fontWeight: "900" }}>
                  {COMPANY.legalName}
                </Text>
                <Text style={{ color: C.text2, fontSize: 11, marginTop: 2 }}>
                  {COMPANY.brandName} App
                </Text>
              </View>
            </View>

            {/* Address */}
            <View style={{
              backgroundColor: "#F4F6FA",
              borderRadius: 12,
              padding: 12,
              gap: 4,
            }}>
              <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 8 }}>
                <MapPin size={16} color={C.orange} style={{ marginTop: 2 }} />
                <View style={{ flex: 1 }}>
                  {COMPANY.addressLines.map((line, i) => (
                    <Text
                      key={i}
                      style={{
                        color: i === 0 ? C.dark : C.text2,
                        fontSize: i === 0 ? 13 : 12,
                        fontWeight: i === 0 ? "700" : "500",
                        lineHeight: 18,
                      }}
                    >
                      {line}
                    </Text>
                  ))}
                </View>
              </View>
            </View>

            {/* View on Maps */}
            <TouchableOpacity
              onPress={handleMaps}
              activeOpacity={0.85}
              style={{
                marginTop: 12,
                backgroundColor: C.orange,
                height: 46,
                borderRadius: 12,
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "center",
                gap: 8,
              }}
            >
              <MapPin size={16} color={C.white} />
              <Text style={{ color: C.white, fontSize: 14, fontWeight: "800" }}>
                View on Map
              </Text>
              <ExternalLink size={14} color={C.white} />
            </TouchableOpacity>
          </View>
        </View>

        {/* ── Contact Person ────────────────────────────────── */}
        <View>
          <Text style={{
            color: C.text2, fontSize: 10, fontWeight: "700",
            letterSpacing: 1, marginBottom: 8, textTransform: "uppercase",
          }}>
            Contact Person
          </Text>

          <View style={{
            backgroundColor: C.white,
            borderRadius: 16,
            padding: 16,
            borderWidth: 1,
            borderColor: C.border,
            flexDirection: "row",
            alignItems: "center",
            gap: 12,
          }}>
            <View style={{
              width: 48, height: 48, borderRadius: 24,
              backgroundColor: C.orange + "15",
              alignItems: "center", justifyContent: "center",
            }}>
              <Text style={{ color: C.orange, fontSize: 18, fontWeight: "900" }}>
                {COMPANY.contactPerson.split(" ").map((n) => n[0]).join("")}
              </Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ color: C.dark, fontSize: 15, fontWeight: "800" }}>
                {COMPANY.contactPerson}
              </Text>
              <Text style={{ color: C.text2, fontSize: 12, marginTop: 2 }}>
                Support Coordinator
              </Text>
            </View>
          </View>
        </View>

        {/* ── Support Hours ─────────────────────────────────── */}
        <View style={{
          backgroundColor: "#FEF3C7",
          borderRadius: 14,
          padding: 14,
          flexDirection: "row",
          alignItems: "center",
          gap: 12,
          borderWidth: 1,
          borderColor: "#FDE68A",
        }}>
          <Clock size={20} color="#92400E" />
          <View style={{ flex: 1 }}>
            <Text style={{ color: "#92400E", fontSize: 13, fontWeight: "800" }}>
              Support Hours
            </Text>
            <Text style={{ color: "#92400E", fontSize: 12, marginTop: 2 }}>
              Monday – Saturday: 9:00 AM – 8:00 PM IST
            </Text>
          </View>
        </View>

        {/* ── Footer Note ───────────────────────────────────── */}
        <Text style={{
          color: C.text2,
          fontSize: 11,
          textAlign: "center",
          lineHeight: 16,
          marginTop: 8,
        }}>
          For urgent booking issues, please call or WhatsApp us.{"\n"}
          For legal or grievance matters, email{"\n"}
          <Text style={{ fontWeight: "800", color: C.dark }}>
            {COMPANY.supportEmail}
          </Text>
        </Text>
      </ScrollView>
    </View>
  );
}