import React, { useState } from "react";
import { Platform, Text, TouchableOpacity, View } from "react-native";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";

import { useColors } from "@/hooks/use-colors";
import { attachmentIcon, formatFileSize, openAttachment } from "@/lib/attachments";
import { AttachmentViewer } from "@/components/attachment-viewer";
import type { Attachment } from "@/types";

type AttachmentChipProps = {
  attachment: Attachment;
  /** When provided, shows a remove button (edit mode). */
  onRemove?: (att: Attachment) => void;
};

/** A tappable file chip — opens the document in a scrollable reader, optionally removable. */
export function AttachmentChip({ attachment, onRemove }: AttachmentChipProps) {
  const colors = useColors();
  const meta = formatFileSize(attachment.size);
  const [viewerOpen, setViewerOpen] = useState(false);

  const handleOpen = () => {
    const isPdf = attachment.mimeType.includes("pdf");
    // Web can render PDFs inline (scrollable) in an iframe; everything else and
    // all native files go through the OS viewer / share sheet.
    if (Platform.OS === "web" && isPdf) {
      setViewerOpen(true);
    } else {
      openAttachment(attachment);
    }
  };

  return (
    <>
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        backgroundColor: colors.surface,
        borderWidth: 1,
        borderColor: colors.border,
        borderRadius: 12,
        paddingHorizontal: 10,
        paddingVertical: 8,
      }}
    >
      <TouchableOpacity
        onPress={handleOpen}
        accessibilityLabel={`Open ${attachment.name}`}
        style={{ flexDirection: "row", alignItems: "center", gap: 8, flex: 1 }}
      >
        <MaterialIcons name={attachmentIcon(attachment.mimeType)} size={20} color={colors.primary} />
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 13, fontWeight: "600", color: colors.foreground }} numberOfLines={1}>
            {attachment.name}
          </Text>
          {meta ? <Text style={{ fontSize: 10, color: colors.muted }}>{meta}</Text> : null}
        </View>
      </TouchableOpacity>
      {onRemove ? (
        <TouchableOpacity
          onPress={() => onRemove(attachment)}
          accessibilityLabel={`Remove ${attachment.name}`}
          hitSlop={8}
        >
          <MaterialIcons name="close" size={16} color={colors.muted} />
        </TouchableOpacity>
      ) : null}
    </View>
    <AttachmentViewer attachment={viewerOpen ? attachment : null} onClose={() => setViewerOpen(false)} />
    </>
  );
}
