import './globals.css';

export const metadata = {
  title: 'Sakina · Baby Dashboard',
  description: 'Sleep, feed and diaper patterns',
  appleWebApp: { capable: true, title: 'Sakina', statusBarStyle: 'default' },
  icons: { icon: '/icon-192.png', apple: '/icon-180.png' },
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#ecfeff' },
    { media: '(prefers-color-scheme: dark)', color: '#0f172a' },
  ],
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className="dark">
      <body>{children}</body>
    </html>
  );
}
