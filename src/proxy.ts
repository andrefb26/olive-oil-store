import { NextResponse, type NextRequest } from "next/server";

// Sliding session: a page render cannot set cookies, so the session cookie's
// lifetime is extended here on every visit. It only re-sends the same signed
// value; whether the session is valid is decided against the database.

const SESSION_MAX_AGE = 30 * 24 * 60 * 60;
const production = process.env.NODE_ENV === "production";
const SESSION_COOKIE = `${production ? "__Host-" : ""}session`;

export function proxy(request: NextRequest) {
  const response = NextResponse.next();
  const session = request.cookies.get(SESSION_COOKIE);
  // GET only: login and logout are Server Actions (POST) that replace the cookie,
  // and re-sending the old value on their response would undo that.
  if (session && request.method === "GET") {
    response.cookies.set(SESSION_COOKIE, session.value, {
      httpOnly: true,
      sameSite: "lax",
      secure: production,
      path: "/",
      maxAge: SESSION_MAX_AGE,
    });
  }
  return response;
}

export const config = {
  // Pages only: no static files, images, or webhooks.
  matcher: ["/((?!_next/static|_next/image|images|vendor|api/webhooks|favicon.ico|.*\\.(?:png|jpg|jpeg|svg|webp|ico|mjs|js|css)$).*)"],
};
