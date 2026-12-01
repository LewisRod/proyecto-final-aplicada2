// constants/theme.js
import { Platform } from "react-native";

export const theme = {
  colors: {
    // Superficies y texto
    background: "#FFFFFF",
    foreground: "#0A0A0A",
    card: "#FFFFFF",
    cardForeground: "#0A0A0A",
    popover: "#FFFFFF",
    popoverForeground: "#0A0A0A",

    // Jerarquía y acentos
    primary: "#0F172A",
    primaryForeground: "#FAFAFA",
    secondary: "#F1F5F9",
    secondaryForeground: "#0F172A",
    muted: "#F1F5F9",
    mutedForeground: "#64748B",
    mutedBg30: "rgba(241, 245, 249, 0.30)",
    mutedBg50: "rgba(241, 245, 249, 0.50)",
    accent: "#E0F2FE",
    accentForeground: "#0F172A",

    // Estado y controles
    destructive: "#EF4444",
    destructiveForeground: "#FAFAFA",
    border: "#E5E5E5",
    input: "#E5E5E5",
    inputBg30: "rgba(229, 229, 229, 0.30)",
    ring: "#0EA5E9",
    ring10: "rgba(10, 10, 10, 0.10)",
    ring5: "rgba(10, 10, 10, 0.05)",

    // Gráficos
    chart1: "#0EA5E9",
    chart2: "#2563EB",
    chart3: "#0284C7",
    chart4: "#3B82F6",
    chart5: "#1D4ED8",
    ingresosBar: "#003366",
    vehiculosMasRentadosBar: "#2563EB",

    // Sidebar y navegación
    sidebar: "#FAFAFA",
    sidebarForeground: "#0A0A0A",
    sidebarPrimary: "#2563EB",
    sidebarPrimaryForeground: "#FAFAFA",
    sidebarAccent: "#F5F5F5",
    sidebarAccentForeground: "#171717",
    sidebarBorder: "#E5E5E5",
    sidebarRing: "#A3A3A3",

    // Colores locales / landing / sidebar oscuro
    slate950: "#020617",
    slate900: "#0F172A",
    slate800: "#1E293B",
    slate300: "#CBD5E1",
    sky700: "#0369A1",
    sky600: "#0284C7",
    sky500: "#0EA5E9",
    sky400: "#38BDF8",
    sky300: "#7DD3FC",
    cyan400: "#22D3EE",
    emerald400: "#34D399",
    blue500: "#3B82F6",
    white: "#FFFFFF",
    black: "#000000",

    // Google SVG
    googleYellow: "#FFC107",
    googleRed: "#FF3D00",
    googleGreen: "#4CAF50",
    googleBlue: "#1976D2",

    // Overlays y opacidades
    overlayModal: "rgba(0, 0, 0, 0.80)",
    overlayDrawer: "rgba(0, 0, 0, 0.60)",
    navbarBg90: "rgba(255, 255, 255, 0.90)",
    white05: "rgba(255, 255, 255, 0.05)",
    white10: "rgba(255, 255, 255, 0.10)",
    white15: "rgba(255, 255, 255, 0.15)",
    white40: "rgba(255, 255, 255, 0.40)",
    blue500_20: "rgba(59, 130, 246, 0.20)",
  },

  // Estados por dominio (reservas, catálogo, calendario)
  status: {
    activa: { bg: "#ECFDF5", border: "#A7F3D0", dot: "#10B981", text: "#047857" },
    pendientePago: { bg: "#FFF7ED", border: "#FED7AA", dot: "#F97316", text: "#C2410C" },
    pendiente: { bg: "#FFFBEB", border: "#FDE68A", dot: "#F59E0B", text: "#B45309" },
    finalizada: { bg: "#EFF6FF", border: "#BFDBFE", dot: "#3B82F6", text: "#1D4ED8" },
    cancelada: { bg: "#FEF2F2", border: "#FECACA", dot: "#EF4444", text: "#B91C1C" },
    disponible: { bg: "#ECFDF5", border: "#A7F3D0", text: "#047857" },
    fechaReservada: { bg: "#FEE2E2", text: "#B91C1C" },
  },

  // Gradientes
  gradients: {
    sidebarDark: ["#0F172A", "#020617", "#000000"],
    avatarSky: ["#0EA5E9", "#22D3EE"],
    heroOverlay: ["#020617", "rgba(2, 6, 23, 0.80)", "rgba(2, 6, 23, 0.20)"],
    heroBottom: ["#020617", "transparent", "transparent"],
  },

  // Tipografía
  fontFamily: {
    sans: Platform.select({ ios: "System", android: "Roboto", default: "Segoe UI" }),
    mono: Platform.select({ ios: "Menlo", android: "monospace", default: "Cascadia Code" }),
    heading: Platform.select({ ios: "System", android: "Roboto", default: "Segoe UI" }),
  },

  fontSize: {
    xs: 12,
    sm: 14,
    base: 16,
    lg: 18,
    xl: 20,
    "2xl": 24,
    "3xl": 30,
    "4xl": 36,
    "5xl": 48,
    "6xl": 60,
    "7xl": 72,
  },

  lineHeight: {
    hero: 50,
    tight: 22,
    normal: 24,
    relaxed: 28,
    loose: 32,
  },

  fontWeight: {
    normal: "400",
    medium: "500",
    semibold: "600",
    bold: "700",
    extrabold: "800",
    black: "900",
  },

  letterSpacing: {
    hero: -1.9,
    tight: -0.4,
    normal: 0,
    wide: 0.4,
    wider: 0.8,
    eyebrow: 1.4,
    tracked: 2.2,
  },

  // Espaciado y layout
  spacing: {
    1: 4,
    2: 8,
    3: 12,
    4: 16,
    5: 20,
    6: 24,
    7: 28,
    8: 32,
    10: 40,
    12: 48,
    14: 56,
    20: 80,
    24: 96,
  },

  layout: {
    navbarHeight: 80,
    dashboardHeaderHeight: 56,
    sidebarWidth: 288,
    heroMinHeight: 760,
    heroDesktopMinHeight: 820,
    maxWidth7xl: 1280,
    maxWidth3xl: 768,
    maxWidth2xl: 672,
    maxWidthXl: 576,
    maxWidthSm: 384,
    scrollPaddingTop: 80,
  },

  // Radios (--radius: 0.625rem = 10px)
  radius: {
    sm: 6,
    md: 8,
    lg: 10,
    xl: 14,
    "2xl": 18,
    "3xl": 22,
    "4xl": 26,
    cardLarge: 32,
    full: 9999,
  },

  // Dimensiones de componentes
  components: {
    buttonXs: 24,
    buttonSm: 32,
    buttonDefault: 36,
    buttonLg: 40,
    iconSize: 36,
    inputHeight: 36,
    textareaMinHeight: 64,
    badgeHeight: 20,
    tableHeaderHeight: 48,
    cardPadding: 16,
    cardGap: 16,
    dialogPadding: 24,
    dialogGap: 24,
    disabledOpacity: 0.5,
  },

  // Sombras
  shadows: {
    sm: { shadowColor: "#000", shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.05, shadowRadius: 2, elevation: 1 },
    md: { shadowColor: "#000", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.08, shadowRadius: 6, elevation: 3 },
    lg: { shadowColor: "#000", shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.1, shadowRadius: 15, elevation: 6 },
    xl: { shadowColor: "#000", shadowOffset: { width: 0, height: 20 }, shadowOpacity: 0.12, shadowRadius: 25, elevation: 10 },
    "2xl": { shadowColor: "#000", shadowOffset: { width: 0, height: 25 }, shadowOpacity: 0.25, shadowRadius: 50, elevation: 16 },
  },

  // Z-index y duraciones
  zIndex: {
    local: 10,
    sticky: 30,
    navbar: 40,
    modal: 50,
  },

  duration: {
    fast: 100,
    normal: 150,
    sheet: 200,
    drawer: 300,
    zoom: 500,
  },
};