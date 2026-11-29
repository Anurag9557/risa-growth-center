import type { Metadata } from "next";
import "@fontsource-variable/inter";
import "./globals.css";
import { AppProvider } from "@/components/AppContext";
import Shell from "@/components/Shell";

export const metadata: Metadata = {
  title: "CampusFest Growth Center",
  description: "Attendee growth command center: funnel analytics, campaign & task management, and an AI growth analyst.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className="antialiased">
        <AppProvider>
          <Shell>{children}</Shell>
        </AppProvider>
      </body>
    </html>
  );
}
