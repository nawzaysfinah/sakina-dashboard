import { DM_Sans, Playfair_Display } from 'next/font/google';
import './globals.css';

const sans  = DM_Sans({ subsets: ['latin'], variable: '--font-sans' });
const title = Playfair_Display({ subsets: ['latin'], weight: '600', variable: '--font-title' });

export const metadata = {
  title: 'Sakina baby log',
  description: 'Sleep, feeds and nappies',
  appleWebApp: { capable: true, title: 'Sakina', statusBarStyle: 'default' },
  icons: { icon: '/icon-192.png', apple: '/icon-180.png' },
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f5efe0' },
    { media: '(prefers-color-scheme: dark)', color: '#000000' },
  ],
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={`${sans.variable} ${title.variable}`}>
      <body className="font-sans antialiased">{children}</body>
    </html>
  );
}
