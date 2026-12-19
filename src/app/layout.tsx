import type { Metadata } from 'next';
import { Fraunces, Plus_Jakarta_Sans } from 'next/font/google';
import './globals.css';
import { Snowfall } from '@/components/Snowfall';

const fraunces = Fraunces({
  subsets: ['latin'],
  variable: '--font-fraunces',
  weight: ['500', '600', '700'],
});

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  variable: '--font-plus-jakarta',
  weight: ['400', '500', '600', '700'],
});

export const metadata: Metadata = {
  title: 'Secret Santa — Effortless Gift Exchange for Friends',
  description:
    'Create a Secret Santa room, verify friends by email, auto-draw at midnight, and unwrap matches with a spoiler-free magic link.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${fraunces.variable} ${plusJakarta.variable}`}>
      <body className="font-sans antialiased selection:bg-gold-400 selection:text-pine-950">
        <Snowfall />
        <div className="relative z-10 min-h-screen flex flex-col">
          <main className="flex-1">{children}</main>
          <footer className="py-6 text-center text-xs text-ivory-100/55">
            Made for cozy friend-group gift exchanges • Zero accounts, zero spoilers
          </footer>
        </div>
      </body>
    </html>
  );
}
