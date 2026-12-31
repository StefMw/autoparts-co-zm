import { NextResponse, type NextRequest } from "next/server";
import { jwtVerify } from "jose";

const secret = new TextEncoder().encode(process.env.AUTH_SECRET || "dev-secret-change-me-autoparts");

const DASHBOARD_ROLES = ["BUYER", "SELLER", "MECHANIC", "GARAGE", "BREAKING_YARD", "FLEET", "ADMIN"];
const ADMIN_ONLY = ["/admin"];
const MANAGER_ROLES = ["SELLER", "MECHANIC", "GARAGE", "BREAKING_YARD"];

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  // -------------------------------------------------------------
  // Vehicle-make landing pages: /spare-parts/<make-slug>.
  // Restored via middleware rewrite to the static "vm" segment page.
  // (A literal [make] dynamic-route folder was lost to a packaging
  // tool that strips square brackets from directory names; the rewrite
  // gives identical URLs + SEO without any bracket-named directory.)
  // -------------------------------------------------------------
  const makeSeg = pathname.match(/^\/spare-parts\/([^/]+)$/);
  if (makeSeg && makeSeg[1] !== "vm") {
    const url = req.nextUrl.clone();
    url.pathname = "/spare-parts/vm";
    url.searchParams.set("make", makeSeg[1]);
    return NextResponse.rewrite(url);
  }

  const token = req.cookies.get("ap_session")?.value;

  let payload: { role?: string; adminRole?: string } | null = null;
  if (token) {
    try {
      const { payload: p } = await jwtVerify(token, secret);
      payload = { role: p.role as string | undefined, adminRole: p.adminRole as string | undefined };
    } catch {
      payload = null;
    }
  }

  const needsAuth = pathname.startsWith("/dashboard") || pathname.startsWith("/admin");
  if (!needsAuth) return NextResponse.next();

  // Public bootstrap route: first super-admin creation before any admin exists
  if (pathname === "/admin/setup") return NextResponse.next();

  if (!payload || !payload.role || !DASHBOARD_ROLES.includes(payload.role)) {
    const url = new URL("/login", req.url);
    url.searchParams.set("next", pathname);
    return NextResponse.redirect(url);
  }

  if (pathname.startsWith("/admin") && !(payload.role === "ADMIN")) {
    return NextResponse.redirect(new URL("/dashboard", req.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/dashboard/:path*", "/admin/:path*", "/spare-parts/:seg"],
};
