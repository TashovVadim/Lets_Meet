import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Toaster } from "@/components/ui/toaster";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Let's Meet — скачать APK",
  description:
    "Приложение для планирования встреч с голосованием за место и время. Скачайте APK для Android и подключитесь к серверу.",
  keywords: ["Let's Meet", "планирование встреч", "APK", "Android", "React Native", "Expo", "FastAPI"],
  authors: [{ name: "Let's Meet" }],
  openGraph: {
    title: "Let's Meet — скачать APK",
    description: "Планирование встреч с голосованием за место и время",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ru" suppressHydrationWarning>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased bg-background text-foreground`}
      >
        {children}
        <Toaster />
      </body>
    </html>
  );
}
