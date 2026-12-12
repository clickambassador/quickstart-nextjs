// The gate in front of the dashboard: HTTP Basic auth with one password, DASHBOARD_PASSWORD. Whoever opens this app
// acts with your organization token, so it must never be reachable without a password in production.
// Used by proxy.ts (every request) and again by the server action (an action is a public HTTP endpoint).
import { timingSafeEqual } from "node:crypto";

export type Gate = "ok" | "challenge" | "unconfigured";

export function gate(
  authorization: string | null,
  password = process.env.DASHBOARD_PASSWORD,
  production = process.env.NODE_ENV === "production",
): Gate {
  if (!password) return production ? "unconfigured" : "ok"; // open on localhost only
  const encoded = /^Basic (.+)$/i.exec(authorization ?? "")?.[1];
  if (!encoded) return "challenge";
  const decoded = Buffer.from(encoded, "base64").toString("utf8");
  const given = Buffer.from(decoded.slice(decoded.indexOf(":") + 1));
  const expected = Buffer.from(password);
  return given.length === expected.length && timingSafeEqual(given, expected) ? "ok" : "challenge";
}
