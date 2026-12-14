import type { Metadata } from "next";
import { cookies } from "next/headers";
import { Cairo, Tajawal } from "next/font/google";
import "./globals.css";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as SonnerToaster } from "@/components/ui/sonner";
import { LocaleProvider } from "@/components/providers/locale-provider";
import { LOCALE_COOKIE, dirOf, resolveLocale } from "@/lib/i18n";

const cairo = Cairo({
  variable: "--font-cairo",
  subsets: ["arabic", "latin"],
  weight: ["400", "500", "600", "700", "800", "900"],
});

const tajawal = Tajawal({
  variable: "--font-tajawal",
  subsets: ["arabic", "latin"],
  weight: ["400", "500", "700", "800"],
});

export const metadata: Metadata = {
  title: "Eco Ledger | منصة dMRV لقياس الأثر البيئي وتقارير ESG",
  description:
    "Eco Ledger منصة dMRV رقمية تساعد المنشآت الصغيرة والمتوسطة على قياس أثرها البيئي وإصدار تقارير استدامة ESG موثوقة، بدعم توثيق Hedera وحسابات الكربون وفق GHG Protocol، لتسهيل وصولها إلى التمويل الأخضر من القطاع المصرفي.",
  keywords: [
    "ESG",
    "dMRV",
    "الأثر البيئي",
    "الاستدامة",
    "التمويل الأخضر",
    "المنشآت الصغيرة والمتوسطة",
    "الكربون المتجنب",
    "Hedera",
    "GHG Protocol",
    "SaaS",
  ],
  authors: [{ name: "Eco Ledger" }],
  icons: {
    icon: "/assets/brand/eco-ledger-favicon.png",
    apple: "/assets/brand/eco-ledger-favicon.png",
  },
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // The language cookie lets the server render the right lang/dir on first paint (no RTL→LTR flash).
  const locale = resolveLocale((await cookies()).get(LOCALE_COOKIE)?.value);

  return (
    <html lang={locale} dir={dirOf(locale)} suppressHydrationWarning>
      <body
        className={`${cairo.variable} ${tajawal.variable} font-tajawal antialiased bg-background text-foreground`}
      >
        <LocaleProvider initialLocale={locale}>
          {children}
          <Toaster />
          <SonnerToaster position={locale === "ar" ? "top-left" : "top-right"} />
        </LocaleProvider>
      </body>
    </html>
  );
}
