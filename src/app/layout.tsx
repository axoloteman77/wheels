import type { Metadata } from "next";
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

export const metadata: Metadata = {
  title: "CollectorHub",
  description: "La red social para coleccionistas de die-cast y LEGO.",
};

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
