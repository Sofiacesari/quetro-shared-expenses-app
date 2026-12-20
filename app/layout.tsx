import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { ServiceWorker } from "@/components/pwa/ServiceWorker";

// Plus Jakarta Sans, as specified on the moodboard. next/font downloads it at build
// time and serves it from our own domain (no request to Google from users' phones).
const jakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
});

export const metadata: Metadata = {
  title: { default: "Quetro", template: "%s · Quetro" },
  description: "Money moves better together. Shared expenses for couples, friends and small groups.",
  applicationName: "Quetro",
  appleWebApp: { capable: true, title: "Quetro", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  themeColor: "#f3ebe2",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${jakarta.variable} h-full antialiased`}>
      <body className="bg-canvas text-ink min-h-full">
        {children}
        <ServiceWorker />
      </body>
    </html>
  );
}
