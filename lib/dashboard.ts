// What the page shows and what the action does, as plain functions of an SDK client, so they are testable without Next.
import type { ClickAmbassador, ResponseOf } from "@clickambassador/sdk";

export type Campaign = ResponseOf<"campaigns.list">["data"][number];
export type Applicant = ResponseOf<"participations.list">["data"][number];

// A creator waits for the business in one of two states: "applied" (the campaign takes applications) or
// "pending_approval" (a public campaign that requires approval). The list filters by one status, so: two calls.
const WAITING = ["applied", "pending_approval"] as const;

export async function getDashboard(ca: ClickAmbassador, campaignId?: string) {
  const { data: campaigns } = await ca.campaigns.list({ limit: 50 });
  const selected = campaigns.find((c) => c.id === campaignId) ?? campaigns[0];
  const applicants: Applicant[] = selected
    ? (
        await Promise.all(WAITING.map((status) => ca.participations.list({ campaignId: selected.id, status }).all()))
      ).flat()
    : [];
  return { campaigns, selected, applicants };
}

/** Approves one applicant. The SDK sends an Idempotency-Key, so a retried request approves once. */
export async function approveApplicant(ca: ClickAmbassador, participationId: string) {
  const { data } = await ca.participations.approve({ id: participationId });
  return data;
}

/** Money is integer cents everywhere in the API. Format only for display. */
export const money = (cents: number, currency: string) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency }).format(cents / 100);
