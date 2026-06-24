import React from "react";
import { Text, type StyleProp, type TextStyle } from "react-native";

/**
 * Renders lightweight markdown — `**bold**`, `*italic*`, `***both***` — as styled
 * spans. Nested <Text> inherits the parent fontSize/color, so only weight/italic
 * are applied per span. Line breaks are preserved by <Text> automatically.
 */
export function RichText({ text, style }: { text: string; style?: StyleProp<TextStyle> }) {
  return <Text style={style}>{parse(text)}</Text>;
}

/** Removes markdown markers for compact plain-text previews (list rows, chips). */
export function stripMarkdown(text: string): string {
  return text
    .replace(/\*\*\*([^*]+)\*\*\*/g, "$1")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/\*([^*]+)\*/g, "$1");
}

function parse(text: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  const regex = /(\*\*\*([^*]+)\*\*\*|\*\*([^*]+)\*\*|\*([^*]+)\*)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let key = 0;
  while ((m = regex.exec(text)) !== null) {
    if (m.index > last) nodes.push(text.slice(last, m.index));
    if (m[2] !== undefined) {
      nodes.push(<Text key={key++} style={{ fontWeight: "700", fontStyle: "italic" }}>{m[2]}</Text>);
    } else if (m[3] !== undefined) {
      nodes.push(<Text key={key++} style={{ fontWeight: "700" }}>{m[3]}</Text>);
    } else if (m[4] !== undefined) {
      nodes.push(<Text key={key++} style={{ fontStyle: "italic" }}>{m[4]}</Text>);
    }
    last = m.index + m[0].length;
  }
  if (last < text.length) nodes.push(text.slice(last));
  return nodes;
}
