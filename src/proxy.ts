import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { AUTH_COOKIE, isValidSession } from "@/lib/auth";

export async function proxy(request: NextRequest) {
  const ok = await isValidSession(request.cookies.get(AUTH_COOKIE)?.value);
  if (ok) return NextResponse.next();
  return NextResponse.redirect(new URL("/login", request.url));
}

export const config = {
  // Everything except the login page, static assets and /api (API routes check their own Bearer token)
  matcher: ["/((?!login|api/|_next/static|_next/image|favicon.ico|icon.*|.*\\.(?:svg|png|jpg|ico|webp)$).*)"],
};
