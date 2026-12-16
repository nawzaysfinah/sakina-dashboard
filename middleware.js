import { NextResponse } from 'next/server';
import { isAuthed } from './lib/auth';

export function middleware(request) {
  if (isAuthed(request.cookies.get('dash_auth')?.value)) return NextResponse.next();
  if (request.nextUrl.pathname.startsWith('/api/')) {
    return NextResponse.json({ error: 'Please log in again' }, { status: 401 });
  }
  return NextResponse.redirect(new URL('/login', request.url));
}

export const config = { matcher: ['/dashboard/:path*', '/api/today', '/api/log', '/api/sleep-guess'] };
