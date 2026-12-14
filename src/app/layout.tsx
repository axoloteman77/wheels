import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono, Space_Grotesk } from "next/font/google";
import "./globals.css";
import "./animations.css";
import "./pages.css";
import "./extras.css";
import { AppProvider } from "@/context/AppContext";
import { AuthProvider } from "@/context/AuthContext";
import { Sprite } from "@/components/Sprite";
import { ScrollWheel } from "@/components/ScrollWheel";
import { AppFrame } from "@/components/AppFrame";
import { Loader, Toast } from "@/components/Shell";
import { ShareModal } from "@/components/ShareModal";
import { PostModal } from "@/components/PostModal";
import { SITE } from "@/lib/site";
import { WebVitals } from "@/components/WebVitals";

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: "CollectorHub",
  description: "La red social para coleccionistas de Hot Wheels, die-cast y LEGO.",
  applicationName: "CollectorHub",
  // Código de Google Search Console (variable en Vercel); sin variable no se agrega nada
  ...(process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION ? { verification: { google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION } } : {}),
  openGraph: { siteName: "CollectorHub", locale: "es_BO", type: "website" },
  twitter: { card: "summary_large_image" },
};

/* Fuentes servidas desde el propio sitio (sin pedir a Google en cada visita ni bloquear la carga) */
const inter = Inter({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--f-body", display: "swap" });
const mono = JetBrains_Mono({ subsets: ["latin"], weight: ["500"], variable: "--f-mono", display: "swap" });
const head = Space_Grotesk({ subsets: ["latin"], weight: ["500", "700"], variable: "--f-head", display: "swap" });

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#0b0914" };

const THEME_BOOT = `try{var v=JSON.parse(localStorage.getItem("ch_theme")||"null");if(v){var s=document.documentElement.style;for(var k in v)if(/^--[a-z-]+$/.test(k)&&/^#[0-9a-f]{6}$/i.test(v[k]))s.setProperty(k,v[k]);document.querySelector('meta[name="theme-color"]')&&document.querySelector('meta[name="theme-color"]').setAttribute("content",v["--bg"]);}}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" className={`${inter.variable} ${mono.variable} ${head.variable}`} suppressHydrationWarning>
      <head>
        {/* Pinta la última paleta usada antes de mostrar nada (así la pantalla de carga ya sale con tus colores) */}
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT }} />
      </head>
      <body>
        <AppProvider>
          <AuthProvider>
            <WebVitals />
            <Sprite />
            <ScrollWheel />
            <Loader />
            <AppFrame>{children}</AppFrame>
            <ShareModal />
            <PostModal />
            <Toast />
          </AuthProvider>
        </AppProvider>
      </body>
    </html>
  );
}
