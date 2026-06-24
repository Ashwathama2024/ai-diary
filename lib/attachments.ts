import { Platform } from "react-native";
import * as DocumentPicker from "expo-document-picker";
import * as FileSystem from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";
import * as IntentLauncher from "expo-intent-launcher";

import type { Attachment } from "@/types";

const ACCEPTED_TYPES = [
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document", // .docx
  "application/msword", // .doc
];

const ATT_DIR = FileSystem.documentDirectory
  ? FileSystem.documentDirectory + "attachments/"
  : "";

function uid(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

export function formatFileSize(bytes?: number): string {
  if (bytes === undefined || bytes === null) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** Returns a MaterialIcons glyph name for the attachment's type. */
export function attachmentIcon(mimeType: string): "picture-as-pdf" | "description" {
  return mimeType.includes("pdf") ? "picture-as-pdf" : "description";
}

/**
 * Opens the system document picker (PDF / DOCX). On native the file is copied
 * into a stable app directory so it survives cache eviction; on web the picker's
 * blob/data uri is kept as-is. Returns null when the user cancels.
 */
export async function pickAttachment(): Promise<Attachment | null> {
  const result = await DocumentPicker.getDocumentAsync({
    type: ACCEPTED_TYPES,
    copyToCacheDirectory: true,
    multiple: false,
  });
  if (result.canceled || !result.assets || result.assets.length === 0) return null;

  const asset = result.assets[0];
  const id = uid();
  const base: Attachment = {
    id,
    name: asset.name ?? "document",
    mimeType: asset.mimeType ?? "application/octet-stream",
    size: asset.size ?? undefined,
    uri: asset.uri,
    createdAt: Date.now(),
  };

  if (Platform.OS === "web" || !ATT_DIR) return base;

  try {
    await FileSystem.makeDirectoryAsync(ATT_DIR, { intermediates: true });
  } catch {
    // directory may already exist
  }
  const safeName = (asset.name ?? "document").replace(/[^\w.\-]+/g, "_");
  const dest = `${ATT_DIR}${id}_${safeName}`;
  try {
    await FileSystem.copyAsync({ from: asset.uri, to: dest });
    return { ...base, uri: dest };
  } catch {
    return base; // keep the picker uri if the copy fails
  }
}

/** Opens an attachment with the OS — view intent (Android), share sheet (iOS), new tab (web). */
export async function openAttachment(att: Attachment): Promise<void> {
  if (Platform.OS === "web") {
    if (typeof window !== "undefined") window.open(att.uri, "_blank");
    return;
  }
  if (Platform.OS === "android") {
    try {
      const contentUri = await FileSystem.getContentUriAsync(att.uri);
      await IntentLauncher.startActivityAsync("android.intent.action.VIEW", {
        data: contentUri,
        flags: 1, // FLAG_GRANT_READ_URI_PERMISSION
        type: att.mimeType,
      });
      return;
    } catch {
      // fall through to the share sheet
    }
  }
  try {
    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(att.uri, { mimeType: att.mimeType, dialogTitle: att.name });
    }
  } catch {
    // nothing we can do
  }
}

/** Removes the on-disk file for an attachment (no-op on web / missing file). */
export async function deleteAttachmentFile(att: Attachment): Promise<void> {
  if (Platform.OS === "web" || !att.uri.startsWith("file")) return;
  try {
    await FileSystem.deleteAsync(att.uri, { idempotent: true });
  } catch {
    // already gone
  }
}

/** Deletes all files for a note's attachments (used on note delete). */
export async function deleteAttachmentFiles(attachments?: Attachment[]): Promise<void> {
  if (!attachments?.length) return;
  await Promise.all(attachments.map(deleteAttachmentFile));
}
