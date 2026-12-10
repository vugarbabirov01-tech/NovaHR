import createMiddleware from "next-intl/middleware"
import { NextResponse, type NextRequest } from "next/server"

import { routing } from "@/i18n/routing"
import { SESSION_COOKIE, verifySessionToken } from "@/lib/auth/session-token"

const handleI18n = createMiddleware(routing)

const LOCALE_PATH = new RegExp(`^/(${routing.locales.join("|")})(/.*)?$`)

/** Every page requires a signed session cookie except the login page.
 * Only the signature/expiry is checked here (Edge has no database); the
 * revocation check happens server-side in getSession(). Server Actions are
 * POSTs to these same page URLs, so they are covered as well. */
export default async function middleware(request: NextRequest) {
  const match = request.nextUrl.pathname.match(LOCALE_PATH)
  if (!match) return handleI18n(request) // "/" and unknown paths: next-intl adds the locale

  const [, locale, rest = ""] = match
  const isLogin = rest === "/login" || rest === "/login/"
  if (!isLogin) {
    const session = await verifySessionToken(request.cookies.get(SESSION_COOKIE)?.value)
    if (!session) {
      const url = request.nextUrl.clone()
      url.pathname = `/${locale}/login`
      url.search = ""
      return NextResponse.redirect(url)
    }
  }

  return handleI18n(request)
}

export const config = {
  matcher: [
    "/((?!api|trpc|_next|_vercel|.*\\..*).*)",
  ],
}
