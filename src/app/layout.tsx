import type { Metadata } from "next";
import "./globals.css";
import { gilroy } from "@/fonts/fonts";
import ClientChrome from "./ClientChrome";

export const metadata: Metadata = {
  title: "Muhammad Muhibuddin Mukhlish | Software & AI/ML Engineer",
  description:
    "Portfolio of Muhammad Muhibuddin Mukhlish — AI-focused Software Developer building full-stack web, cross-platform mobile (Flutter & React Native), and production Machine Learning systems.",
  openGraph: {
    title: "Muhammad Muhibuddin Mukhlish | Software & AI/ML Engineer",
    description:
      "Portfolio of Muhammad Muhibuddin Mukhlish — full-stack web, cross-platform mobile, and production Machine Learning projects, experience, and certifications.",
    type: "website",
  },
  icons: {
    icon: [
      { url: "/favicon-light.png", media: "(prefers-color-scheme: light)", type: "image/png" },
      { url: "/favicon-dark.png", media: "(prefers-color-scheme: dark)", type: "image/png" },
    ],
  },
};

function getSupabaseOrigin(): string | null {
  const rawUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!rawUrl) return null;
  try {
    return new URL(rawUrl).origin;
  } catch {
    return null;
  }
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const supabaseOrigin = getSupabaseOrigin();

  return (
    <html lang="en">
      {supabaseOrigin && (
        <head>
          <link rel="preconnect" href={supabaseOrigin} crossOrigin="anonymous" />
          <link rel="dns-prefetch" href={supabaseOrigin} />
        </head>
      )}
      <body className={`${gilroy.variable} antialiased font-gilroy`}>
        <ClientChrome>{children}</ClientChrome>
      </body>
    </html>
  );
}
