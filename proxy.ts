import { NextResponse, type NextRequest } from "next/server";

const locales = ["ar", "en"];

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (locales.some((l) => pathname === `/${l}` || pathname.startsWith(`/${l}/`))) return;
  const pref = request.headers.get("accept-language")?.toLowerCase() ?? "";
  const lang = pref.startsWith("en") ? "en" : "ar";
  request.nextUrl.pathname = `/${lang}${pathname === "/" ? "" : pathname}`;
  return NextResponse.redirect(request.nextUrl);
}

export const config = {
  matcher: ["/((?!_next|api|favicon.ico|.*\\..*).*)"],
};
