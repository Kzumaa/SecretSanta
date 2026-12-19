import type { Metadata } from 'next';
import { Fredoka, Roboto } from 'next/font/google';
import './globals.css';
import { Snowfall } from '@/components/Snowfall';

const fredoka = Fredoka({
  subsets: ['latin'],
  variable: '--font-fredoka',
  weight: ['500', '600', '700'],
});

const roboto = Roboto({
  subsets: ['latin'],
  variable: '--font-roboto',
  weight: ['400', '500', '700'],
});

export const metadata: Metadata = {
  title: 'Secret Santa',
  description: 'Secret Santa draw for friends.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${fredoka.variable} ${roboto.variable}`}>
      <body className="font-sans antialiased selection:bg-gold-400 selection:text-pine-950">
        <Snowfall />
        <div className="relative z-10 min-h-screen flex flex-col">
          <main className="flex-1">{children}</main>
        </div>
      </body>
    </html>
  );
}
