import React from "react";
import { View, Text, ScrollView, TouchableOpacity, StatusBar } from "react-native";
import { useRouter } from "expo-router";
import { ArrowLeft, FileText } from "lucide-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { TERMS_AND_CONDITIONS, CUSTOMER_TERMS } from "../../constants/legalContent";

const C = { bg: "#F4F6FA", white: "#FFF", dark: "#1A1A2E", orange: "#FF6B35", text2: "#6B7280", border: "#E5E7EB" };

export default function TermsScreen() {
    const router = useRouter();
    const insets = useSafeAreaInsets();

    return (
        <View style={{ flex: 1, backgroundColor: C.bg }}>
            <StatusBar barStyle="light-content" backgroundColor={C.orange} />

            {/* Header */}
            <View style={{ backgroundColor: C.orange, paddingTop: insets.top + 12, paddingHorizontal: 16, paddingBottom: 20, borderBottomLeftRadius: 24, borderBottomRightRadius: 24 }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                    <TouchableOpacity onPress={() => router.back()} style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: "rgba(255,255,255,0.15)", alignItems: "center", justifyContent: "center" }}>
                        <ArrowLeft size={20} color={C.white} />
                    </TouchableOpacity>
                    <View>
                        <Text style={{ color: C.white, fontSize: 18, fontWeight: "900" }}>Terms & Conditions</Text>
                        <Text style={{ color: "rgba(255,255,255,0.7)", fontSize: 11, marginTop: 2 }}>Effective Date: Today</Text>
                    </View>
                </View>
            </View>

            <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 24 }} showsVerticalScrollIndicator={false}>
                <View style={{ backgroundColor: C.white, borderRadius: 16, padding: 18, borderWidth: 1, borderColor: C.border }}>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 12 }}>
                        <FileText size={18} color={C.orange} />
                        <Text style={{ color: C.dark, fontSize: 16, fontWeight: "900" }}>Customer Terms - COOLIE India</Text>
                    </View>
                    <Text style={{ color: C.text2, fontSize: 12, lineHeight: 18, marginBottom: 16 }}>
                        Please read these terms carefully before booking a service. They define your rights, responsibilities, and the platform's role.
                    </Text>

                    {TERMS_AND_CONDITIONS.map((item, i) => (
                        <View key={i} style={{ marginBottom: 16 }}>
                            <Text style={{ color: C.dark, fontSize: 14, fontWeight: "800", marginBottom: 4 }}>{item.title}</Text>
                            <Text style={{ color: "#374151", fontSize: 13, lineHeight: 20 }}>{item.body}</Text>
                        </View>
                    ))}

                    {CUSTOMER_TERMS.map((item, i) => (
                        <View key={i} style={{ marginBottom: 16 }}>
                            <Text style={{ color: C.dark, fontSize: 14, fontWeight: "800", marginBottom: 4 }}>{item.title}</Text>
                            <Text style={{ color: "#374151", fontSize: 13, lineHeight: 20 }}>{item.body}</Text>
                        </View>
                    ))}
                    <View style={{ marginTop: 8, paddingTop: 16, borderTopWidth: 1, borderTopColor: C.border }}>
                        <Text style={{ color: C.text2, fontSize: 12, fontWeight: "700" }}>Registered Office: [Your Address]</Text>
                        <Text style={{ color: C.text2, fontSize: 12, marginTop: 4 }}>Support: support@coolieglobal.com</Text>
                        <Text style={{ color: C.text2, fontSize: 12, marginTop: 2 }}>Grievance Officer: grievance@coolieglobal.com</Text>
                    </View>
                </View>
            </ScrollView>
        </View>
    );
}