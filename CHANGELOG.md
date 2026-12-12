# Changelog

## 0.1.0 - 2026-12-12

First release, written against version 1.0.0 of the Click Ambassador API document, `@clickambassador/sdk` 0.1.0 and
Next.js 16.

- A page that lists a business's campaigns and the creators waiting for an answer, read on the server.
- A server action that approves an applicant; the token stays on the server.
- A password gate (HTTP Basic auth) that is closed in production until `DASHBOARD_PASSWORD` is set.
- A mock API built from the OpenAPI document, and tests for the reads, the approval and the gate.
