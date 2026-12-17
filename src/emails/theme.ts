// The brand tokens from src/app/globals.css, written out: email clients do
// not read CSS variables or our stylesheet. Keep them in step with it.
export const theme = {
  leaf: "#007215",
  forest: "#1f3a1b",
  ink: "#201e1f",
  mint: "#ecfdee",
  paper: "#fafcfa",
  muted: "#556152",
  line: "#d6e0d4",
  warning: "#7a5200",
  warningSoft: "#fdf3d7",
  danger: "#b3261e",
  dangerSoft: "#fdeceb",
  white: "#ffffff",
  // Montserrat where the reader has it; most clients fall back to the system font.
  font: "Montserrat, 'Segoe UI', Helvetica, Arial, sans-serif",
  radius: "12px",
} as const;
