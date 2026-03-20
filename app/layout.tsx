import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "@/styles/globals.css";
import FloatingChat from "@/components/shared/floating-chat";
import { ThemeProvider } from "@/providers/theme-provider";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryProvider } from "@/providers/query-provider";
import { AuthProvider } from "@/providers/auth-provider";
import { Toaster } from "@/components/ui/sonner";

const inter = Inter({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-inter",
});

export const metadata: Metadata = {
  title: "Seefar SUSTAIN | Empowering Sustainable Impact",
  description:
    "Seefar SUSTAIN is a platform focused on sustainable development, innovation, and impactful solutions that drive long-term social and economic change.",
  keywords: [
    "Seefar",
    "SUSTAIN",
    "sustainability",
    "impact",
    "development",
    "innovation",
    "social change",
  ],
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${inter.variable} antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <ThemeProvider>
          <TooltipProvider>
            <QueryProvider>
              <AuthProvider>
                {children}
                <FloatingChat />
                <Toaster richColors position="top-right" />
              </AuthProvider>
            </QueryProvider>
          </TooltipProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}