import { getToken } from 'next-auth/jwt';
import { NextResponse, type NextRequest } from 'next/server';

export default async function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;
  const token = await getToken({
    req: request,
    secret: process.env.NEXTAUTH_SECRET,
  });

  if ((path.startsWith('/admin') || path.startsWith('/fundi/profile') ||
      path.startsWith('/dashboard') || path.startsWith('/profile') ||
      path.startsWith('/payments')) && !token) {
    return NextResponse.redirect(new URL('/auth', request.url));
  }

  if (path.startsWith('/admin') && token?.role !== 'admin') {
    return NextResponse.redirect(new URL('/auth', request.url));
  }

  if (path.startsWith('/fundi/profile') && token?.role !== 'fundi') {
    return NextResponse.redirect(new URL('/auth', request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/admin/:path*',
    '/fundi/profile/:path*',
    '/dashboard/:path*',
    '/profile/:path*',
    '/payments/:path*',
  ],
};
