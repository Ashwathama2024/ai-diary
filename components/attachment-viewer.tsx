import React from "react";
import { Modal, Platform, Text, TouchableOpacity, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";

import { useColors } from "@/hooks/use-colors";
import { attachmentIcon } from "@/lib/attachments";
import type { Attachment } from "@/types";

/**
 * In-app scrollable reader. On web it embeds the file in an <iframe> (the browser's
 * built-in PDF viewer is fully scrollable). Native uses the system viewer instead,
 * so this component only renders meaningful content on web.
 */
export function AttachmentViewer({ attachment, onClose }: { attachment: Attachment | null; onClose: () => void }) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  if (!attachment) return null;

  return (
    <Modal visible animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: "#0A0A0A", paddingTop: insets.top }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 14, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.border }}>
          <MaterialIcons name={attachmentIcon(attachment.mimeType)} size={20} color={colors.primary} />
          <Text style={{ flex: 1, color: "#FFFFFF", fontWeight: "700" }} numberOfLines={1}>
            {attachment.name}
          </Text>
          <TouchableOpacity onPress={onClose} accessibilityLabel="Close viewer" hitSlop={10}>
            <MaterialIcons name="close" size={22} color="#FFFFFF" />
          </TouchableOpacity>
        </View>

        {Platform.OS === "web"
          ? React.createElement("iframe", {
              src: attachment.uri,
              title: attachment.name,
              style: { flex: 1, width: "100%", height: "100%", border: "none", backgroundColor: "#fff" },
            })
          : (
            <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 24, gap: 8 }}>
              <Text style={{ color: colors.muted, textAlign: "center" }}>Opening in your device viewer…</Text>
            </View>
          )}
      </View>
    </Modal>
  );
}
