import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://vezali.netlify.app"),
  applicationName: "Vezali",
  title: "Vezali — Agenda profissional com mais clareza",
  description: "Organize agendamentos, disponibilidade e atendimentos em uma experiência simples para clientes, profissionais e equipes.",
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    locale: "pt_BR",
    url: "/",
    siteName: "Vezali",
    title: "Vezali — Agenda profissional com mais clareza",
    description: "Agendamentos, disponibilidade e atendimentos conectados em uma experiência clara para clientes e equipes.",
    images: [{ url: "/assets/clinic-reception.webp", width: 1672, height: 941, alt: "Recepção contemporânea de um espaço de cuidado" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Vezali — Agenda profissional com mais clareza",
    description: "Agendamentos, disponibilidade e atendimentos conectados em uma experiência clara.",
    images: ["/assets/clinic-reception.webp"],
  },
  robots: { index: true, follow: true },
  icons: {
    icon: "/vezali-symbol-192.png",
    shortcut: "/vezali-symbol-192.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font -- App Router loads the approved font pair from the root layout. */}
        <link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,400;12..96,500;12..96,600;12..96,700&family=IBM+Plex+Sans:wght@400;500;600;700&display=swap" rel="stylesheet" />
      </head>
      <body>{children}</body>
    </html>
  );
}
