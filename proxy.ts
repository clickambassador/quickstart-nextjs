import { type NextRequest, NextResponse } from "next/server";
import { gate } from "./lib/auth";

// Runs before every page and server action.
export function proxy(request: NextRequest) {
  const result = gate(request.headers.get("authorization"));
  if (result === "ok") return NextResponse.next();
  if (result === "unconfigured")
    return new NextResponse("Set DASHBOARD_PASSWORD: this dashboard acts with your organization token.", {
      status: 503,
    });
  return new NextResponse("Password required", {
    status: 401,
    headers: { "WWW-Authenticate": 'Basic realm="Click Ambassador dashboard", charset="UTF-8"' },
  });
}

export const config = { matcher: "/((?!_next/static|_next/image|favicon.ico).*)" };
