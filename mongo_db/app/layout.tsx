import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AppHeader } from "@/components/AppHeader";
import { ThemeProvider } from "@/components/ThemeProvider";
import "./globals.css";

export const metadata: Metadata = {
  title: "Daymark — a thoughtful todo list",
  description: "A simple, customizable todo app with saved list history and AI search.",
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <ThemeProvider>
          <AppHeader />
          <main className="page-shell">{children}</main>
          <footer className="site-footer">Make space for what matters.</footer>
        </ThemeProvider>
      </body>
    </html>
  );
}
