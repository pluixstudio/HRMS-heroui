import type { Metadata } from "next";
import { GeistMono } from "geist/font/mono";
import { GeistSans } from "geist/font/sans";
import { Toaster } from "@/components/ui/sonner";
import { Toaster as RadixToaster } from "@/components/ui/toast";
import { AppProviders } from "@/components/providers/app-providers";
import { HeroUIProvider } from "@/components/providers/hero-ui-provider";
import { ThemeProvider } from "@/components/providers/theme-provider";
import "./globals.css";

export const metadata: Metadata = {
  title: "Fíric — HR & Payroll (Phase 1)",
  description:
    "Cloud HR management: employees, time, documents, recruitment, onboarding, and performance.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${GeistSans.variable} ${GeistMono.variable} h-full overflow-x-hidden`}
    >
      <body
        className={`${GeistSans.variable} ${GeistMono.variable} flex min-h-full min-w-0 flex-col overflow-x-hidden bg-background text-foreground antialiased`}
      >
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[100] focus:rounded-md focus:bg-card focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-foreground focus:shadow-lg focus:outline-none focus:ring-2 focus:ring-[#4CAF50] focus:ring-offset-2"
        >
          Skip to main content
        </a>
        <ThemeProvider>
          <HeroUIProvider>
            <AppProviders>
              {children}
              <Toaster position="top-center" />
              <RadixToaster />
            </AppProviders>
          </HeroUIProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
