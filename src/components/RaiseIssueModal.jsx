import React, { useState } from "react";
import {
  Modal, View, Text, TextInput, TouchableOpacity, ActivityIndicator,
  KeyboardAvoidingView, Platform, TouchableWithoutFeedback, Keyboard,
} from "react-native";
import Icon from "react-native-vector-icons/Feather";

export default function RaiseIssueModal({
    visible,
    onClose,
    onSubmit,
    loading = false,
    workerName = "",
    title = "Raise an Issue",
    subtitle,
    submitLabel = "Submit",
    placeholder = "e.g. Work is incomplete, damaged property, not as described...",
}) {
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");

  const handleSubmit = () => {
    const trimmed = reason.trim();
    if (trimmed.length < 5) {
      setError("Please describe the issue (at least 5 characters).");
      return;
    }
    setError("");
    onSubmit(trimmed);
  };

  const handleClose = () => {
    if (loading) return;
    setReason("");
    setError("");
    onClose();
  };

  return (
<Modal visible={visible} transparent animationType="fade" onRequestClose={handleClose}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
        <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
          <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "center", padding: 20 }}>
            <View style={{ backgroundColor: "#FFFFFF", borderRadius: 20, padding: 20 }}>
              {/* Header */}
              <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                  <Icon name="alert-triangle" size={20} color="#DC2626" />
                  <Text style={{ fontSize: 18, fontWeight: "800", color: "#1F2937" }}>{title}</Text>
                </View>
                <TouchableOpacity onPress={handleClose} disabled={loading}>
                  <Icon name="x" size={22} color="#9CA3AF" />
                </TouchableOpacity>
              </View>

              <Text style={{ fontSize: 13, color: "#6B7280", marginBottom: 14 }}>
                {subtitle ||
                  `Tell us what went wrong with the work${workerName ? ` by ${workerName}` : ""}. Our team will review it and contact you.`}
              </Text>

              <TextInput
                value={reason}
                onChangeText={(t) => { setReason(t); if (error) setError(""); }}
                placeholder={placeholder}
                placeholderTextColor="#9CA3AF"
                multiline
                numberOfLines={4}
                editable={!loading}
                style={{
                  borderWidth: 1.5,
                  borderColor: error ? "#DC2626" : "#E5E7EB",
                  borderRadius: 12,
                  padding: 12,
                  fontSize: 14,
                  color: "#1F2937",
                  minHeight: 100,
                  textAlignVertical: "top",
                }}
              />

              {error ? <Text style={{ color: "#DC2626", fontSize: 12, marginTop: 6 }}>{error}</Text> : null}

              <View style={{ flexDirection: "row", gap: 10, marginTop: 18 }}>
                <TouchableOpacity
                  onPress={handleClose}
                  disabled={loading}
                  style={{ flex: 1, paddingVertical: 13, borderRadius: 12, borderWidth: 1.5, borderColor: "#E5E7EB", alignItems: "center" }}
                >
                  <Text style={{ fontWeight: "700", color: "#374151" }}>Keep Booking</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={handleSubmit}
                  disabled={loading}
                  style={{
                    flex: 1, paddingVertical: 13, borderRadius: 12,
                    backgroundColor: "#DC2626", alignItems: "center",
                    flexDirection: "row", justifyContent: "center",
                    gap: 8, opacity: loading ? 0.7 : 1,
                  }}
                >
                  {loading ? (
                    <ActivityIndicator color="#FFFFFF" size="small" />
                  ) : (
                    <>
                      <Icon name="x-circle" size={16} color="#FFFFFF" />
                      <Text style={{ fontWeight: "800", color: "#FFFFFF" }}>{submitLabel}</Text>
                    </>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </TouchableWithoutFeedback>
      </KeyboardAvoidingView>
    </Modal>
      );
}