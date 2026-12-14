export default function manifest() {
  return {
    name: 'Sakina Baby Log',
    short_name: 'Sakina',
    start_url: '/dashboard',
    scope: '/',
    display: 'standalone',
    background_color: '#ecfeff',
    theme_color: '#ecfeff',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
  };
}
