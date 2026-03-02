/** @type {const} */
const themeColors = {
  // 💜 Warm violet as primary — AI diary feel
  primary: { light: '#7C3AED', dark: '#A78BFA' },

  // 🌸 Light mode: warm cream white; Dark mode: deep cozy navy
  background: { light: '#FDFBFF', dark: '#12101A' },

  // Surface slightly tinted lavender in light, dark slate in dark
  surface: { light: '#F3EEFF', dark: '#1E1A2E' },

  // Rich readable text
  foreground: { light: '#1A1035', dark: '#EDE9FF' },

  // Soft muted purple-gray
  muted: { light: '#7B6FA0', dark: '#9D93C4' },

  // Soft lavender borders
  border: { light: '#E4DAFF', dark: '#2E2848' },

  // Status colors — vivid and clear
  success: { light: '#059669', dark: '#34D399' },
  warning: { light: '#D97706', dark: '#FBBF24' },
  error:   { light: '#DC2626', dark: '#F87171' },

  // 🎨 Category colors — vibrant, high-contrast, joyful
  categoryWork:     { light: '#2563EB', dark: '#60A5FA' },  // Blue
  categoryPersonal: { light: '#DB2777', dark: '#F472B6' },  // Pink
  categoryIdeas:    { light: '#D97706', dark: '#FBBF24' },  // Amber
  categoryHealth:   { light: '#059669', dark: '#34D399' },  // Emerald
  categoryFinance:  { light: '#7C3AED', dark: '#A78BFA' },  // Violet
  categoryLearning: { light: '#EA580C', dark: '#FB923C' },  // Orange
  categoryCreative: { light: '#0891B2', dark: '#22D3EE' },  // Cyan
  categoryArchive:  { light: '#6B7280', dark: '#9CA3AF' },  // Gray
};

module.exports = { themeColors };
