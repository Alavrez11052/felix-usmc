import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

// Exposes the current pathname to the root layout (used by the maintenance
// mode gate so staff pages stay reachable while the public site is down).
export function middleware(request: NextRequest) {
  const response = NextResponse.next();
  response.headers.set("x-pathname", request.nextUrl.pathname);
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
