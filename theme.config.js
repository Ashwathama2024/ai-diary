/** @type {const} */
// Lumi — OLED black + single yellow accent identity.
// Dark-only: light and dark swatches resolve to the SAME values so any residual
// light-mode code path still renders the intended look.
const themeColors = {
  // ⚡ Signature yellow — the one accent
  primary: { light: '#FACC15', dark: '#FACC15' },

  // True black background (OLED) — deep, power-efficient, high contrast
  background: { light: '#000000', dark: '#000000' },

  // Elevated surface for cards / pills
  surface: { light: '#161616', dark: '#161616' },

  // Primary text: pure white
  foreground: { light: '#FFFFFF', dark: '#FFFFFF' },

  // Muted grey for secondary text
  muted: { light: '#8A8A8A', dark: '#8A8A8A' },

  // Subtle borders that read on black
  border: { light: '#242424', dark: '#242424' },

  // Status colors — kept semantic, low-saturation to sit beside the yellow
  success: { light: '#34D399', dark: '#34D399' },
  warning: { light: '#FBBF24', dark: '#FBBF24' },
  error:   { light: '#F87171', dark: '#F87171' },

  // 🩶 Category colors — monochrome greyscale ramp (distinguished by icon, not hue).
  // Yellow is reserved by screens for the active/selected state only.
  categoryWork:     { light: '#E4E4E7', dark: '#E4E4E7' },
  categoryPersonal: { light: '#D4D4D8', dark: '#D4D4D8' },
  categoryIdeas:    { light: '#A1A1AA', dark: '#A1A1AA' },
  categoryHealth:   { light: '#C4C4CC', dark: '#C4C4CC' },
  categoryFinance:  { light: '#B4B4BC', dark: '#B4B4BC' },
  categoryLearning: { light: '#9CA3AF', dark: '#9CA3AF' },
  categoryCreative: { light: '#CDCDD2', dark: '#CDCDD2' },
  categoryArchive:  { light: '#71717A', dark: '#71717A' },
};

module.exports = { themeColors };
