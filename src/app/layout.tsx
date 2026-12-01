import type { Metadata, Viewport } from "next"
import { Inter, JetBrains_Mono } from "next/font/google"
import { Toaster } from "sonner"
import { ServiceWorkerRegistrar } from "@/components/pwa/ServiceWorkerRegistrar"
import { OfflineBanner } from "@/components/pwa/OfflineBanner"
import { InstallPrompt } from "@/components/pwa/InstallPrompt"
import { AppSplash } from "@/components/AppSplashLoader"
import { auth } from "@/lib/auth"
import "./globals.css"

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
})

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
  display: "swap",
})

export const metadata: Metadata = {
  title: {
    default: "Vion",
    template: "%s | Vion",
  },
  description:
    "Plataforma completa de preparação para o ENEM, focada em candidatos a Medicina. Flashcards com revisão espaçada, banco de questões, simulados e Mentor IA.",
  manifest: "/manifest.json",
  keywords: ["ENEM", "Medicina", "preparatório", "flashcards", "questões", "simulado"],
  authors: [{ name: "Vion" }],
  openGraph: {
    type: "website",
    locale: "pt_BR",
    title: "Vion",
    description: "Plataforma de preparação para o ENEM focada em Medicina",
    siteName: "Vion",
  },
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
  themeColor: "#0F0A1E",
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  // Decide aqui (server, antes de qualquer paint) se a splash mostra a pedra:
  // quem não tem sessão ainda não "ganhou" a pedra, só vê a logo montando
  // e segue pro login/cadastro. Quem já tem conta vê as duas fases.
  const session = await auth()
  const isLoggedIn = !!session
  return (
    <html
      lang="pt-BR"
      className={`${inter.variable} ${jetbrainsMono.variable} dark`}
    >
      <head />
      <body className="min-h-screen bg-background text-foreground font-sans antialiased">
        <ServiceWorkerRegistrar />
        <OfflineBanner />
        <AppSplash isLoggedIn={isLoggedIn} />
        {children}
        <InstallPrompt />
        <Toaster position="bottom-right" richColors />
      </body>
    </html>
  )
}
