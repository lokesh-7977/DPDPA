# Frontend modules (steps 1–7) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Screens in `apps/web` for every DPDPA flow the API already serves (`docs/features.md` §3), in the order agreed: 1 breaches + rights, 2 controls + remediation + score, 3 consent core, 4 onboarding, 5 records, 6 scanning + integrations, 7 sharing + platform admin.

**Architecture:** Same pattern as the shipped dashboard. Per module: typed server functions (BFF) in `src/server/functions/<module>/` call `apps/api` through `client.server.ts`, pure mappers strip what the browser must not see, `src/queries|mutations/<module>/` hold option factories, `src/features/<module>/` hold components + hooks, `src/routes/_authenticated/<module>/` hold thin route files (loader `ensureQueryData`, `validateSearch` for filters). The API stays the authority for auth, roles and validation.

**Tech Stack:** TanStack Start 1.169 / Router 1.170, TanStack Query 5.108.2, HeroUI 3.2.7 (React Aria), Zustand 5, Zod 4, Tailwind 4, Vitest 5.1.1 (new, unit tests of pure code).

**Spec:** this conversation's agreed step list + `docs/features.md` (flows 3.1–3.7) + the route inventory in `apps/api/src/http/routes/*.routes.ts`. CLAUDE.md "Frontend" row holds the architecture rules.

## Global Constraints

- No `useEffect` / `useLayoutEffect` / `useInsertionEffect` (ESLint error). Data: loader `ensureQueryData` + `useSuspenseQuery`; reactions in handlers / mutation callbacks; subscriptions via `useSyncExternalStore`.
- The browser never calls `apps/api`; only server functions do. No API token in browser code.
- Every private server function uses `authMiddleware`. Route guards are UX only.
- Server-only files: `*.server.ts` or `import "@tanstack/react-start/server-only"`. Check `dist/client` has no `getSetCookie|API_URL|Bearer ` after each build.
- UI primitives only from `src/components/ui` (HeroUI re-exports). Colours only from HeroUI tokens (`text-muted`, `bg-surface`, `border-border`, `text-danger`, …).
- Lists that can grow: `limit` (≤ 500, default 100) + `offset` in the URL search (`validateSearch`), passed to the API.
- Relative times ("due in 5 h") computed against a server timestamp shipped with the data, never `Date.now()` during render.
- Data Principal PII (requester name / email / identifier / details, principal contact fields) appears only on the detail screen that needs it, never in list payloads or dashboard payloads.
- Free text from the API is rendered as text (`whitespace-pre-wrap`), never as HTML.
- Pin new dependencies to versions ≥ 1 day old (pnpm `minimumReleaseAge`); never add `minimumReleaseAgeExclude` entries.
- Each task ends with `pnpm --filter web lint`, `check-types`, `test`, `build` green.

## Review Focus

1. **Role without permission opens a screen or presses an action** → page shows the read-only view or "Your role cannot …", buttons the role can't use are hidden; a forced call surfaces the API's 403 message, never a crash. Test: `lib/permissions.test.ts` (matrix mirrors API) + each module's `useCan` gating.
2. **Org switch while on a detail page** (`/breaches/$id` of org A, switch to org B) → detail 404s cleanly to the module list, no data of org A shown. Test: route `loader` maps API 404 to `notFound()`; covered in Task 0 helper `orNotFound`.
3. **Uploads too big / wrong type** (breach evidence, control evidence, contract copy, CSV import) → client refuses > 10 MB before sending; API 413 / 415 shown as a readable message. Test: `lib/uploads.test.ts`.
4. **Concurrent edits / immutable records** (approved policy, decided evidence, submitted vendor answers, recorded Board notice) → the API's 409 / 422 shown inline, UI does not offer edit actions on frozen states. Test: per-module `status → allowed actions` helper tests (`features/<module>/utils/actions.test.ts`).
5. **Public pages abused** (rights form, verify link, trust page, notice page) → no session lookup, honest generic errors (expired / invalid link), rate-limit 429 shown as "try again later". Test: public mapper tests + `RouteError` handles 429 text.

---

## File layout per module (applies to every task)

```
src/server/functions/<module>/<resource>.ts   createServerFn reads + writes for one resource
src/server/functions/<module>/index.ts        barrel
src/server/mappers/<module>.ts                pure DTO → browser shape (PII rules)   + <module>.test.ts
src/queries/<module>/{keys,options,index}.ts
src/mutations/<module>/{options,index}.ts      invalidate via context.client
src/features/<module>/{components,hooks,schemas,constants,utils}/
src/routes/_authenticated/<module>/…           index.tsx (list), $id.tsx (detail), new.tsx when a create form needs a page
```

`createServerFn` chains stay literal at module top level (the Start compiler needs them); no factories around them.

---

### Task 0: Shared foundation

**Files:**
- Create: `apps/web/vitest.config.ts`, `src/lib/permissions.ts` (+ `.test.ts`), `src/lib/uploads.ts` (+ `.test.ts`), `src/lib/paging.ts` (+ `.test.ts`), `src/server/integrations/dpdpa-api/raw.server.ts`, `src/server/utils/not-found.server.ts`, `src/routes/api/orgs/$orgId/artifacts/$artifactId.ts`, `src/components/data/{data-table,status-chip,confirm-button,pager,form-modal,text-block,key-value}.tsx`, `src/features/auth/hooks/use-can.ts`
- Modify: `package.json` (vitest, `"test": "vitest run"`), `src/components/navigation/main-nav.tsx` (grouped sections), `src/components/ui/index.ts` (Modal, Tabs, Textarea, Checkbox, NumberField, DatePicker as needed), move `src/features/dashboard/utils/relative-time.ts` → `src/lib/time.ts` (+ test)

**Interfaces (produced):**
- `can(role: OrgRole, p: Permission): boolean`; `Permission = "org.read"|"org.manage"|"members.read"|"members.manage"|"data.read"|"data.write"|"data.approve"|"audit.read"` (copy of `apps/api/src/domain/permissions.ts` matrix).
- `useCan(p: Permission): boolean` (active membership via `useActiveMembership`).
- `PagingSearch = z.object({ limit: z.coerce.number().int().min(1).max(500).catch(100), offset: z.coerce.number().int().min(0).catch(0) })`; `toApiPaging(s): { limit: string; offset: string }`.
- `MAX_UPLOAD_BYTES = 10 * 1024 * 1024`; `checkUpload(file: File, allowed: readonly string[]): string | null` (error text or null).
- `apiRaw(path: string, init: RequestInit & { accessToken: string }): Promise<Response>` (server-only; for uploads + downloads the typed client can't express).
- `orNotFound<T>(p: Promise<T>): Promise<T>` → throws router `notFound()` on `ApiError` 404.
- Download route `GET /api/orgs/$orgId/artifacts/$artifactId`: resolves session (`resolveAccessToken`), streams `GET {API_URL}/orgs/{orgId}/artifacts/{artifactId}` with bearer, copies `Content-Type`, `Content-Disposition`, `X-Content-SHA256`; 401 → redirect `/login`.
- `relativeTo(targetIso, nowIso)`, `hoursLeft(targetIso, nowIso)` in `lib/time.ts`.
- Components: `DataTable<T>({ rows, columns: { key; header; cell(row): ReactNode; className? }[], rowKey(row): string, empty })`, `StatusChip({ status, tones: Record<string, Tone> })`, `ConfirmButton({ label, confirmLabel, onConfirm, isPending, variant })` (two-step, no window.confirm), `Pager({ total?: number, limit, offset, to })` (router Links), `FormModal({ title, trigger, children(close) })` (HeroUI Modal), `TextBlock({ text })` (pre-wrap), `KeyValue({ items: [label, ReactNode][] })`.

- [ ] **Step 1: Write failing tests** — `permissions.test.ts`: `can("viewer","data.write") === false`, `can("privacy_officer","data.approve") === true`, `can("auditor","audit.read") === true`, `can("editor","members.manage") === false`, every role has `org.read`. `paging.test.ts`: `{limit:"9999"}` → 100, `{offset:"-1"}` → 0, `{}` → `{limit:100,offset:0}`. `uploads.test.ts`: 10 MB + 1 → error text contains "10 MB"; `image/gif` not in allowed → error; allowed PDF of 1 KB → null. `time.test.ts`: `hoursLeft("2026-01-01T03:00:00Z","2026-01-01T00:00:00Z") === 3`; `relativeTo` past → contains "ago".
- [ ] **Step 2: Run** `pnpm --filter web test` → FAIL (modules missing).
- [ ] **Step 3: Implement** the interfaces above; add Vitest 5.1.1 (`environment: "node"`, include `src/**/*.test.ts`).
- [ ] **Step 4: Run** `pnpm --filter web test && pnpm --filter web lint && pnpm --filter web check-types && pnpm --filter web build` → all pass.
- [ ] **Step 5: Commit** `feat(web): shared foundation for module screens` (only once the user has OK'd commits).

Nav groups (sidebar): **Overview** Dashboard · **Requests & incidents** Breaches, Rights requests · **Compliance** Controls, Remediation, Risks, Assessments · **Consent** Purposes, Principals, Consents, Notices · **Records** ROPA, DPIA, AI systems, Vendors, Transfers · **Discovery** Findings, Websites, Integrations · **Programme** Setup, Policies, Training, Access reviews · **Sharing** Trust center, Questionnaires, Auditor rooms · **Admin** Members, API keys, Audit log, Settings · **Platform** (super admin only). Items hidden when the role lacks `data.read` / `members.read` / `audit.read` / `org.manage`.

---

## Step 1 — Breaches + rights requests

### Task 1: Breach register and detail

Endpoints: `GET/POST /orgs/{id}/breaches`, `GET/PATCH …/{breachId}`, status actions `POST …/{breachId}/{investigate|contain|close|dismiss}` (read action names from `breach.routes.ts` `${action}`), `GET …/board-notices/{initial|report}/draft`, `POST …/board-notices/{kind}`, `POST …/board-extension`, `GET/POST …/affected-principals`, `GET/POST …/principal-notice(/draft)`, `GET/POST …/evidence` (raw body upload via `apiRaw`, query `fileName`, `description`).

Routes: `/breaches` (filters `status`, `severity`, `reportOverdue` + paging), `/breaches/new` (title, description, severity, awareAt), `/breaches/$breachId` (tabs: Overview/facts edit · Timeline · Board notices · Affected principals · Evidence).

Mapper `mappers/breaches.ts`: list rows = `{ id, reference, title, severity, status, awareAt, boardReportDueAt (extension wins), boardReportSent, boardReportOverdue }` (no description / facts). Detail keeps facts (staff screen). `generatedAt` shipped with list and detail.

Allowed-actions helper `features/breaches/utils/actions.ts`: `breachActions(status, hasDetailedReport, canWrite)` → e.g. `closed`/`dismissed` → `[]`; `close` only when the detailed report is recorded.

- [ ] Tests first: `mappers/breaches.test.ts` (list row has no `description`/`nature`/`mitigation` keys; extension date wins), `actions.test.ts` (close hidden without report; nothing on closed).
- [ ] Implement server fns, queries (`breachesKeys.list(orgId, search)`, `.detail(orgId, id)`), mutations (invalidate detail + list + `dashboardKeys.overview(orgId)`), components (`BreachTable`, `BreachForm`, `BoardNoticePanel` showing the draft text in a read-only textarea with "Record as sent", `EvidenceUpload` using `checkUpload` with `application/pdf, image/png, image/jpeg, text/plain, text/csv, application/json`), routes.
- [ ] Dashboard breach rows link to `/breaches/$breachId`.
- [ ] Verify (lint, types, test, build, client scan) and commit `feat(web): breach register`.

### Task 2: Rights request queue and detail (staff)

Endpoints: `GET/POST /orgs/{id}/rights-requests` (filters `status`, `type`, `assigneeUserId`, `overdue`), `GET …/{requestId}`, `POST …/{assign|principal|notes|start|complete|reject|execute-erasure|access-pack|correction|nominations}`, `GET /orgs/{id}/data-principals/{pid}/nominations`, `POST /orgs/{id}/nominations/{nid}/revoke`, org `GET /orgs/{id}` for `rightsResponseDays`.

Routes: `/rights` (queue; PII-free rows), `/rights/new` (staff intake with identity note), `/rights/$requestId` (requester contact shown here only; history timeline; actions by status and type: access → "Generate access pack" then download via artifact route; erasure → `ConfirmButton` "Erase principal"; correction form; nomination form; complete / reject with response text, DPO/admin only via `useCan("data.approve")`).

Mapper: list row = `{ id, reference, type, status, channel, dueAt, overdue, assigneeUserId, createdAt }` (no requester fields, no details).

- [ ] Tests first: mapper drops `requesterName`, `requesterEmail`, `identifier`, `details`, `responseText`; `rightsActions(status, type, canApprove)` (no actions on completed/rejected; complete needs `data.approve`).
- [ ] Implement; assignee picker uses members query (`usersQueryOptions`).
- [ ] Dashboard rights rows link to `/rights/$requestId`.
- [ ] Verify and commit `feat(web): rights request queue`.

### Task 3: Public rights portal

Endpoints: `GET /public/orgs/{slug}/rights`, `POST /public/orgs/{slug}/rights-requests`, `POST /public/rights-requests/verify`.

Routes (under `_public`, no session): `/p/$slug/rights` (how to exercise rights + form: type, name, email, identifier, details), `/rights/verify?token=` (calls verify in the loader-free page on button press, result screen). Server fns without `authMiddleware`; forward client IP (already in `createApi`).

- [ ] Tests first: public form schema (email required, details ≤ 5000, type enum), 429 → "Too many requests, try again later" mapping in `toErrorMessage`.
- [ ] Implement; success screen never echoes the submitted details.
- [ ] Verify and commit `feat(web): public rights portal`.

## Step 2 — Controls, remediation, findings, score

### Task 4: Controls and evidence

Endpoints: `GET /orgs/{id}/compliance/summary`, `GET …/compliance/controls` (filters), `GET/PATCH …/compliance/controls/{framework}/{code}`, `POST …/review`, `POST …/evidence` (link / note), `POST …/evidence-files` (raw upload), `POST …/compliance/evidence/{eid}/{accept|reject}`, `GET /orgs/{id}/controls` + `PUT …/controls/{controlId}/scoping` (catalog scoping), `GET /orgs/{id}/program/backlog`.

Routes: `/controls` (framework tabs, status filter, readiness header), `/controls/$framework/$code` (status + automatic checks, evidence list with accept/reject for `data.approve` users who are not the submitter, add evidence modal, settings: owner, cadence 7–730, approval required; scoping applicable / not with justification), `/controls/backlog`.

- [ ] Tests first: `evidenceActions(evidence, meId, canApprove)` (submitter can't decide own; decided → none); cadence schema 7–730.
- [ ] Implement; dashboard backlog rows link here.
- [ ] Verify and commit `feat(web): controls and evidence`.

### Task 5: Remediation board and findings

Endpoints: `GET/POST /orgs/{id}/remediation-tasks`, `GET/PATCH …/{taskId}`, `GET /orgs/{id}/findings`, `PATCH …/findings/{fid}`, `GET /orgs/{id}/code-scans`.

Routes: `/remediation` (columns todo / in_progress / done / wont_do as filtered lists, overdue filter, create modal), `/remediation/$taskId` (edit, linked findings, `wont_do` needs note + `data.approve`), `/findings` (filter by asset / severity / status; triage PATCH; "Create task" from selected findings).

- [ ] Tests first: `wont_do` requires note; status transitions offered per role.
- [ ] Implement; dashboard overdue rows link here.
- [ ] Verify and commit `feat(web): remediation and findings`.

### Task 6: Assessments and reports

Endpoints: `GET/POST /orgs/{id}/assessments`, `GET …/{assessmentId}`, artifact downloads.

Routes: `/assessments` (score trend list, "Freeze assessment" for `data.approve`), `/assessments/$assessmentId` (frozen components + drivers; PDF + evidence pack links to the artifact route; `generating` status polls via `refetchInterval` 3 s while generating, stops when ready/failed).

- [ ] Tests first: `refetchInterval` function returns 3000 for `generating`, `false` otherwise.
- [ ] Implement; verify; commit `feat(web): assessments and reports`.

## Step 3 — Consent core

### Task 7: Purposes, principals, consents

Endpoints: `GET/POST /orgs/{id}/purposes`, `POST /orgs/{id}/data-principals`, `GET …/data-principals/{pid}`, `POST …/erasure`, `POST …/activity`, `POST …/retention-hold(/release)`, `GET/POST /orgs/{id}/consents`, `POST …/consents/{cid}/withdraw`, guardians `GET/POST …/data-principals/{pid}/guardian-verifications`, `POST /orgs/{id}/guardian-verifications/{vid}/revoke`, `GET /orgs/{id}/retention/preview`.

Routes: `/purposes`, `/consents` (list by purpose / status; rows show principal id, not contact), `/principals/$principalId` (contact shown; consents, guardian verifications, nominations, legal hold, erase with `ConfirmButton`), `/retention` (preview with `days` + `limit`).

- [ ] Tests first: consent list mapper has no principal contact fields; Aadhaar-like reference refused client-side (12 digits) before calling API.
- [ ] Implement; verify; commit `feat(web): consent core`.

### Task 8: Notices and Consent Managers

Endpoints: `GET /orgs/{id}/notices/languages`, `GET/POST …/notices`, `POST …/notices/{nid}/versions`, `GET/PATCH /orgs/{id}/notice-versions/{vid}`, `PUT/DELETE …/translations/{language}`, `POST …/publish`, public `GET /public/orgs/{slug}/notices/{code}?lang=`; `GET/POST /orgs/{id}/consent-managers`, `POST …/{mid}/status`.

Routes: `/notices`, `/notices/$noticeId` (versions; draft editor per language with the r.3 gap list from the API; publish for `data.approve`), `/consent-managers`, public `/p/$slug/notices/$code`.

- [ ] Tests first: published version → editor read-only (`noticeVersionEditable(status)`).
- [ ] Implement; verify; commit `feat(web): notices`.

## Step 4 — Onboarding and administration

### Task 9: Organization settings, invitations, API keys, audit log

Endpoints: `GET/PATCH /orgs/{id}`, `GET /orgs/{id}/invitations`, `DELETE …/{iid}`, `POST …/{iid}/resend`, `GET/POST /orgs/{id}/api-keys`, `DELETE …/{keyId}`, `GET /orgs/{id}/audit`, `GET …/audit/verify`.

Routes: `/settings/organization` (`org.manage`; rightsResponseDays 1–90, contacts), `/users` gains a pending invitations section, `/api-keys` (create shows the `dpk_…` secret once in a copy box, never stored in Query cache after the modal closes: mutation `gcTime: 0`, data read from the mutation result only), `/audit` (`audit.read`; chain verify button).

- [ ] Tests first: api-key create mutation options have `gcTime: 0`; scopes multiselect schema limited to the six scopes.
- [ ] Implement; verify; commit `feat(web): org admin`.

### Task 10: Programme interview and policies

Endpoints: `GET /orgs/{id}/program/questionnaire`, `GET …/program`, `POST …/program/profile`; policies `GET/POST /orgs/{id}/policies`, `POST …/from-program`, `GET …/{pid}`, `GET/POST/PUT/DELETE …/versions(/{vid})`, `POST …/versions/{vid}/{submit|approve}` (read `${path}` names), `POST …/reject`, `POST …/{pid}/attest`, `GET …/attestations`.

Routes: `/setup` (11-question wizard, one question per step, answers kept in the form until submit; result: scoped controls + required policies + hints), `/policies`, `/policies/$policyId` (version list; draft editor as Markdown source textarea; `[[TO COMPLETE: …]]` markers highlighted and block submit; approve/reject for non-contributors; attest button for members).

- [ ] Tests first: `findTodoMarkers(text)` returns each `[[TO COMPLETE: …]]`; submit disabled when any.
- [ ] Implement; verify; commit `feat(web): programme and policies`.

### Task 11: ROPA

Endpoints: all `/orgs/{id}/ropa/*` (categories, recipients, systems, activities CRUD + submit/approve/reject/archive + versions, suggestions accept/reject), `POST /orgs/{id}/ropa/exports` + `GET /orgs/{id}/jobs/{jobId}` (poll) + artifact download.

Routes: `/ropa` (activities with gap badges), `/ropa/$activityId`, `/ropa/registers` (tabs: data categories, recipients, systems), `/ropa/suggestions`.

- [ ] Tests first: export job poll interval stops on `succeeded|failed|dead`.
- [ ] Implement; verify; commit `feat(web): ROPA`.

## Step 5 — Records

### Task 12: Risks and DPIA

Endpoints: `/orgs/{id}/risks*` (list, heatmap, create, detail, PATCH, controls PUT, accept, close/reopen, tasks), `/orgs/{id}/dpias*`, `/orgs/{id}/dpia-status`.

Routes: `/risks` (register + 5×5 heat map grid, basis toggle in search), `/risks/$riskId`, `/dpia`, `/dpia/$dpiaId`.

- [ ] Tests first: `heatmapCells(cells)` fills a 5×5 grid; residual ≤ inherent validation; acceptance end ≤ 1 year.
- [ ] Implement; verify; commit `feat(web): risks and DPIA`.

### Task 13: AI register, vendors, transfers

Endpoints: `/orgs/{id}/ai-systems*`, `/orgs/{id}/vendors*`, `/orgs/{id}/vendor-assessments/*`, `/orgs/{id}/vendor-contracts/{cid}/file`, `/orgs/{id}/transfers*`.

Routes: `/ai-systems(/$id)`, `/vendors(/$recipientId)` (questionnaire answering, contracts, signed copy upload), `/transfers` (register, unregistered recipients abroad, restricted list read-only).

- [ ] Tests first: vendor approver must not be a contributor (`canDecide(contributors, meId)`).
- [ ] Implement; verify; commit `feat(web): AI, vendors, transfers`.

### Task 14: Training and access reviews

Endpoints: `/orgs/{id}/training/*`, `/orgs/{id}/access-reviews*`.

Routes: `/training` (courses, assign, report), `/training/mine` (every member), `/access-reviews(/$reviewId)` (org_admin; decisions keep / change_role / remove / revoke; own access not decidable).

- [ ] Tests first: decision options exclude own userId row.
- [ ] Implement; verify; commit `feat(web): training and access reviews`.

## Step 6 — Discovery

### Task 15: Websites (domains, authorizations, scans)

Endpoints: `/orgs/{id}/domains*`, `/orgs/{id}/scan-authorizations/*`, `/orgs/{id}/domains/{did}/test-accounts`, `/orgs/{id}/test-accounts/{cid}/revoke`, `/orgs/{id}/web-scans*`.

Routes: `/websites` (domains + verification instructions with the TXT record / well-known file), `/websites/$domainId` (authorizations signed against terms, test accounts — password field never re-shown), `/websites/scans/$scanId` (progress via `refetchInterval` while running, pages, findings).

- [ ] Tests first: scan poll interval stops on terminal statuses; test-account form clears password from state after submit.
- [ ] Implement; verify; commit `feat(web): website scanning`.

### Task 16: Code assets, integrations, GitHub

Endpoints: `/orgs/{id}/assets*` (+ data-map), `/orgs/{id}/integrations*`, `/orgs/{id}/github*`.

Routes: `/assets(/$assetId)` (default-branch edit, data map), `/integrations` (connect AWS: role ARN + regions, shows external ID; Google Workspace: key file upload, never echoed), `/integrations/$id` (sync, resources, findings, sync history), `/integrations/github` (install link, repos toggle, scan now).

- [ ] Tests first: Workspace key upload accepts JSON ≤ 64 KB only.
- [ ] Implement; verify; commit `feat(web): integrations`.

## Step 7 — Sharing and platform

### Task 17: Trust center and questionnaires

Endpoints: `/orgs/{id}/trust-center*`, public `/public/orgs/{slug}/trust(/policies/{vid})`, `/orgs/{id}/answer-library*`, `/orgs/{id}/questionnaires*` (CSV import via `apiRaw`, export download).

Routes: `/trust-center` (settings, publish, visibility for org_admin), public `/p/$slug/trust` + policy page, `/questionnaires(/$id)`, `/answer-library`.

- [ ] Tests first: CSV import refuses > 1M chars client-side; export filename from `Content-Disposition`.
- [ ] Implement; verify; commit `feat(web): trust center and questionnaires`.

### Task 18: Auditor rooms and auditor portal

Endpoints: `/orgs/{id}/auditor-rooms*`; auditor side `POST /auditor/session`, `POST /auditor/request-link`, `GET /auditor/controls/{f}/{c}`, `/auditor/policies/{pid}/versions/{vid}`, `/auditor/risks/{rid}`.

Routes: `/auditor-rooms(/$roomId)` (org_admin), public `/auditor` (`ssr: false`; reads the token from `location.hash` on a button press, exchanges it via a server fn that stores the 12 h auditor JWT in its own HttpOnly cookie `dpdpa_aud`, separate from the member session; read-only views per room scope).

- [ ] Tests first: hash parser `tokenFromHash("#token=abc")` → `"abc"`, junk → null; auditor cookie name differs from member cookies.
- [ ] Implement; verify; commit `feat(web): auditor rooms`.

### Task 19: Platform admin (super admin)

Endpoints: `/platform/organizations*` (create, list, status, break-glass), `/platform/restricted-countries*`, `/platform/jobs`.

Routes: `/platform` (only when `session.user.isSuperAdmin`): organizations, create org (invites first admin), suspend / reactivate, break-glass with reason, restricted countries, jobs.

- [ ] Tests first: platform nav hidden when `isSuperAdmin` is false.
- [ ] Implement; verify; update `CLAUDE.md` + `docs/features.md` (frontend coverage); commit `feat(web): platform admin`.
