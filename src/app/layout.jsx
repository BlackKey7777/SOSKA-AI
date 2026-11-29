import "./globals.css";

export const metadata = {
  title: "SOSKA AI — Club Operations",
  description: "Платформа управления компьютерным клубом, поддержка и академия персонала.",
  applicationName: "SOSKA AI",
  appleWebApp: { capable: true, statusBarStyle: "black-translucent", title: "SOSKA AI" },
  formatDetection: { telephone: false },
  manifest: "/manifest.webmanifest",
  icons: { icon: "/icon.svg", apple: "/icon.svg" },
  themeColor: "#0b0d12"
};

export const viewport = { themeColor: "#0b0d12" };

export default function RootLayout({ children }) {
  return <html lang="ru"><body>{children}</body></html>;
}