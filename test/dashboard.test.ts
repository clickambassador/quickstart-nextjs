// The page's data and the action's call, against the mock API built from openapi/openapi.json; and the password gate.
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { ClickAmbassador } from "@clickambassador/sdk";
import { gate } from "../lib/auth.ts";
import { approveApplicant, getDashboard, money } from "../lib/dashboard.ts";
import { SAMPLE_ID, startMock } from "../mock/server.mjs";

let mock: Awaited<ReturnType<typeof startMock>>;
before(async () => {
  mock = await startMock();
});
after(() => mock.close());
const client = () => new ClickAmbassador({ apiKey: "ca_org_test", baseUrl: mock.url, maxRetries: 0 });

test("the dashboard reads campaigns and both kinds of waiting applicant, and changes nothing", async () => {
  const n = mock.calls.length;
  const { campaigns, selected, applicants } = await getDashboard(client(), SAMPLE_ID);
  assert.equal(campaigns.length, 1);
  assert.equal(selected?.id, SAMPLE_ID);
  assert.equal(applicants.length, 2);
  const calls = mock.calls.slice(n);
  assert.ok(calls.every((c) => c.method === "GET" && c.status === 200));
  assert.deepEqual(
    calls
      .filter((c) => c.id === "participations.list")
      .map((c) => c.query.status)
      .sort(),
    ["applied", "pending_approval"],
  );
  assert.ok(calls.filter((c) => c.id === "participations.list").every((c) => c.query.campaignId === SAMPLE_ID));
});

test("an unknown campaign id falls back to the first campaign", async () => {
  assert.equal((await getDashboard(client(), "nope")).selected?.id, SAMPLE_ID);
});

test("approving sends one call with an idempotency key, and nothing else", async () => {
  const n = mock.calls.length;
  await approveApplicant(client(), SAMPLE_ID);
  const calls = mock.calls.slice(n);
  assert.deepEqual(
    calls.map((c) => [c.id, c.method, c.path]),
    [["participations.approve", "POST", `/api/v1/participations/${SAMPLE_ID}/approve`]],
  );
  assert.ok(calls[0]?.headers["idempotency-key"]);
});

test("money is formatted from integer cents", () => {
  assert.equal(money(123456, "USD"), "$1,234.56");
});

test("the gate: closed in production without a password, a challenge without the right one", () => {
  const basic = (password: string) => `Basic ${Buffer.from(`anyone:${password}`).toString("base64")}`;
  assert.equal(gate(null, undefined, true), "unconfigured");
  assert.equal(gate(null, "", true), "unconfigured");
  assert.equal(gate(null, undefined, false), "ok"); // localhost
  assert.equal(gate(null, "s3cret", true), "challenge");
  assert.equal(gate("Bearer s3cret", "s3cret", true), "challenge");
  assert.equal(gate(basic("wrong"), "s3cret", true), "challenge");
  assert.equal(gate(basic("s3cre"), "s3cret", true), "challenge");
  assert.equal(gate(basic("s3cret"), "s3cret", true), "ok");
  assert.equal(gate(basic("pass:with:colons"), "pass:with:colons", false), "ok");
});
