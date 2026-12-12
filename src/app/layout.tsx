import type { Metadata, Viewport } from "next";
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

/* URL base para las vistas previas al compartir. En Vercel sale sola del dominio de producción;
   NEXT_PUBLIC_SITE_URL permite forzarla (p. ej. con un dominio propio). */
const site = process.env.NEXT_PUBLIC_SITE_URL
  ?? (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000");

export const metadata: Metadata = {
  metadataBase: new URL(site),
  title: "CollectorHub",
  description: "La red social para coleccionistas de die-cast y LEGO.",
  openGraph: { siteName: "CollectorHub", locale: "es_BO", type: "website" },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#0b0914" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=JetBrains+Mono:wght@500&family=Space+Grotesk:wght@500;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>
        <AppProvider>
          <AuthProvider>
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
