import type { Metadata } from "next";
import "./globals.css";
import { AppProvider } from "@/context/AppContext";
import { Sprite } from "@/components/Sprite";
import { Header, BottomNav } from "@/components/Header";
import { Loader, Toast } from "@/components/Shell";
import { ShareModal } from "@/components/ShareModal";
import "./globals.css";
import "./animations.css";
import { ScrollWheel } from "@/components/ScrollWheel";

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
          <Sprite />
          <ScrollWheel />
          <Loader />
          <Header />
          <main>{children}</main>
          <BottomNav />
          <ShareModal />
          <Toast />
        </AppProvider>
      </body>
    </html>
  );
}
