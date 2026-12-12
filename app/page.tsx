import { ClickAmbassadorError } from "@clickambassador/sdk";
import Link from "next/link";
import { clickambassador } from "@/lib/client";
import { getDashboard, money } from "@/lib/dashboard";
import { approve } from "./actions";

// Always rendered on request, on the server, with the token from the environment. Nothing is cached or prebuilt.
export const dynamic = "force-dynamic";

type Search = Promise<{ campaign?: string; approved?: string; error?: string }>;

export default async function Page({ searchParams }: { searchParams: Search }) {
  const { campaign, approved, error } = await searchParams;

  let dashboard: Awaited<ReturnType<typeof getDashboard>>;
  try {
    dashboard = await getDashboard(clickambassador(), campaign);
  } catch (err) {
    if (!(err instanceof ClickAmbassadorError)) throw err;
    return (
      <main>
        <h1>Campaigns and applicants</h1>
        <p role="alert" className="notice">
          The Click Ambassador API answered {err.code}: {err.message}. Check CLICKAMBASSADOR_API_KEY: it must be an
          organization token (ca_org_...) with the scopes campaigns:read and participations:write.
        </p>
      </main>
    );
  }
  const { campaigns, selected, applicants } = dashboard;

  return (
    <main>
      <h1>Campaigns and applicants</h1>
      {approved && (
        <p role="status" className="notice">
          Approved. The creator has been told and can start.
        </p>
      )}
      {error && (
        <p role="alert" className="notice">
          Not approved. {error}
        </p>
      )}

      <h2>Campaigns</h2>
      {campaigns.length === 0 ? (
        <p className="muted">No campaigns yet.</p>
      ) : (
        <table>
          <thead>
            <tr>
              <th scope="col">Campaign</th>
              <th scope="col">Type</th>
              <th scope="col">Status</th>
              <th scope="col" className="number">
                Spent
              </th>
              <th scope="col" className="number">
                Budget
              </th>
              <th scope="col" className="number">
                Participants
              </th>
            </tr>
          </thead>
          <tbody>
            {campaigns.map((c) => (
              <tr key={c.id} aria-current={c.id === selected?.id}>
                <td>
                  <Link href={`/?campaign=${c.id}`}>{c.name}</Link>
                </td>
                <td>{c.type}</td>
                <td>{c.status}</td>
                <td className="number">{money(c.spendCents, c.currency)}</td>
                <td className="number">{money(c.budgetCents, c.currency)}</td>
                <td className="number">{c.participants}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {selected && (
        <>
          <h2>Waiting for your answer: {selected.name}</h2>
          {applicants.length === 0 ? (
            <p className="muted">Nobody is waiting.</p>
          ) : (
            <table>
              <thead>
                <tr>
                  <th scope="col">Creator</th>
                  <th scope="col">Country</th>
                  <th scope="col">Note</th>
                  <th scope="col">Applied</th>
                  <th scope="col">
                    <span className="muted">Action</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {applicants.map(({ participation, creator }) => (
                  <tr key={participation.id}>
                    <td>
                      {creator.displayName} <span className="muted">@{creator.username}</span>
                    </td>
                    <td>{creator.country ?? ""}</td>
                    <td>{participation.applicationNote ?? ""}</td>
                    <td>{participation.createdAt.slice(0, 10)}</td>
                    <td>
                      <form action={approve}>
                        <input type="hidden" name="participationId" value={participation.id} />
                        <input type="hidden" name="campaignId" value={selected.id} />
                        <button type="submit" aria-label={`Approve ${creator.displayName}`}>
                          Approve
                        </button>
                      </form>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </>
      )}
    </main>
  );
}
