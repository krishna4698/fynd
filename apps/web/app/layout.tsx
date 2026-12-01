import type { Metadata } from "next";
import "maplibre-gl/dist/maplibre-gl.css";
import "./globals.css";
import { Providers } from "./providers";

export const metadata: Metadata = {
  title: "FynD — Find your people",
  description: "Discover the people around you. Your neighbourhood, a little closer.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="bg-[#f7f9ff] font-sans text-[#161c22] antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
