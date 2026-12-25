import { NextResponse, type NextRequest } from "next/server";

/** CSP con nonce por petición. Todo sale del propio origen; el video es WebRTC y no pasa por aquí. */
export function middleware(q: NextRequest) {
  const nonce = btoa(crypto.randomUUID()), dev = process.env.NODE_ENV !== "production";
  const csp = [`default-src 'self'`, `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ""}`, `style-src 'self' 'unsafe-inline'`,
    `img-src 'self' data: blob:`, `font-src 'self'`, `connect-src 'self' ${dev ? "ws:" : `${(process.env.BETTER_AUTH_URL ?? "").replace(/^http/, "ws")}`}`, `media-src 'self' blob:`, `object-src 'none'`, `base-uri 'none'`, `form-action 'self' https://checkout.wompi.co`, `frame-ancestors 'none'`].join("; ");
  const h = new Headers(q.headers);
  h.set("x-nonce", nonce); h.set("content-security-policy", csp);
  const r = NextResponse.next({ request: { headers: h } });
  r.headers.set("Content-Security-Policy", csp);
  if (q.nextUrl.pathname !== "/") { r.headers.set("X-Robots-Tag", "noindex, nofollow"); r.headers.set("Cache-Control", "no-store"); }
  return r;
}
export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.svg|api/).*)"] };
