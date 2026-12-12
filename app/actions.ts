"use server";

import { ClickAmbassadorError } from "@clickambassador/sdk";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { gate } from "@/lib/auth";
import { clickambassador } from "@/lib/client";
import { approveApplicant } from "@/lib/dashboard";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Approves an applicant. Runs on the server: the token never reaches the browser. */
export async function approve(formData: FormData) {
  // A server action is a public endpoint: check the caller here too, not only in proxy.ts.
  if (gate((await headers()).get("authorization")) !== "ok") throw new Error("Unauthorized");
  const participationId = String(formData.get("participationId"));
  const campaignId = String(formData.get("campaignId"));
  if (!UUID.test(participationId) || !UUID.test(campaignId)) throw new Error("Invalid input");

  let notice: string;
  try {
    const participation = await approveApplicant(clickambassador(), participationId);
    notice = `approved=${participation.id}`;
  } catch (err) {
    if (!(err instanceof ClickAmbassadorError)) throw err;
    notice = `error=${encodeURIComponent(`${err.code}: ${err.message}`)}`; // forbidden, not_found, conflict, ...
  }
  revalidatePath("/");
  redirect(`/?campaign=${campaignId}&${notice}`);
}
