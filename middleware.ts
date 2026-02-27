/**
 * [INPUT]: Depends on @supabase/ssr, next/server
 * [OUTPUT]: Auth + activation middleware — gates unauthenticated and unactivated users
 * [POS]: Root middleware, runs before every matched route
 * [PROTOCOL]: Update this header on changes, then check CLAUDE.md
 */
import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

const PUBLIC_PATHS = ["/login", "/activate", "/share", "/letter", "/forgot-password", "/reset-password", "/auth/callback"];

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet: { name: string; value: string; options?: Record<string, unknown> }[]) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          );
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  const { data: { user } } = await supabase.auth.getUser();

  const isPublic = PUBLIC_PATHS.some((p) => pathname.startsWith(p));

  // Unauthenticated → redirect to login (unless already on public path)
  if (!user && !isPublic) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    return NextResponse.redirect(url);
  }

  // Authenticated → redirect away from login
  if (user && pathname.startsWith("/login")) {
    const url = request.nextUrl.clone();
    url.pathname = "/";
    return NextResponse.redirect(url);
  }

  // Activation gate: single profile query, branch on result
  if (user && !pathname.startsWith("/login") && !pathname.startsWith("/share")) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("is_activated")
      .eq("id", user.id)
      .single();

    const activated = profile?.is_activated ?? false;
    const onActivate = pathname.startsWith("/activate");

    if (!activated && !onActivate) {
      const url = request.nextUrl.clone();
      url.pathname = "/activate";
      return NextResponse.redirect(url);
    }

    if (activated && onActivate) {
      const url = request.nextUrl.clone();
      url.pathname = "/";
      return NextResponse.redirect(url);
    }
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|manifest.json|icons|api).*)",
  ],
};
