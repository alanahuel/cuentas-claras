# Frontend boundaries and TypeScript decisions

The frontend is organized by responsibility:

- `main.tsx` mounts React in strict mode with a `BrowserRouter` and registers the service worker.
- `app/App.tsx` chooses between the access screen and the signed-in app and declares the routes: `/` (overview), `/facturas`, `/facturas/pendientes`, `/impuestos`, `/cuenta` and `/cuenta/informacion`. The backend serves `index.html` for these client routes, so reload, deep links and the back button stay inside the app.
- `app/routes.ts` describes each screen once: title, subtitle, whether the period selector applies and its navigation entry.
- `app/ledger.tsx` is the shared state of a signed-in account: period, records, summary, unattached documents, offline drafts, the open editor and notices. Screens read it with `useLedger()` instead of receiving long prop chains.
- `app/AppShell.tsx` is the layout shared by every screen.
- `pages/` holds one component per route; `features/` holds the pieces they compose (account, home, invoices, tax and the hand-off to the accountant).
- `hooks/` contains `useOnlineStatus` (connectivity as state) and `useAsyncAction` (busy/error bookkeeping for one action).
- `lib/api.ts` owns HTTP requests, the CSRF header and normalized failures. A 401 emits a session-expiry event except for a rejected login. `lib/format.ts` is the only place that formats or parses money; `percentage` rounds half up exactly like the backend. `lib/period.ts` holds quarter helpers.
- `auth/useSession.ts` owns restoration, the signed-in user, sign-in, sign-out and expiry. A generation counter prevents a stale restoration response from overwriting a newer session.
- `invoices/InvoiceEditor.tsx` owns the invoice form, original preview, extraction, manual review and submission.

Styling uses Tailwind CSS v4 and shadcn/ui; see [DESIGN-SYSTEM.md](DESIGN-SYSTEM.md) for tokens, components, the CSP rule for dialogs and how the previous stylesheet coexists until every screen is rebuilt.

Lint runs with oxlint (`pnpm run lint`, also part of `pnpm run build`); it covers the remaining `.jsx` files that TypeScript does not check, including undefined components. Older screens in `features/` are still JavaScript until they are rebuilt.

## A complete typed workflow

`types.ts` defines invoice records, form state, line items, editor props and extraction results. `documentAutofill.ts` combines proposals with protected user fields; `InvoiceEditor.tsx` carries those types through upload, rendering, edits and serialization. All TypeScript is checked in strict mode during `pnpm run build` and CI. Existing JavaScript remains JavaScript (`checkJs: false`); the repository does not claim a whole-app migration.

### Money: cents versus input text

The API uses integer cents. An input uses strings so clearing a field or entering a decimal does not immediately coerce it to zero or discard partially typed text. `InvoiceLine.base` is a number; `FormLine.base` is a string. Serialization explicitly converts form amounts to cents. These are structural types, not branded numbers: they do not make every accidental use of a number impossible. Runtime extraction validation additionally requires safe, nonnegative integer cents.

### Partial proposals versus complete form state

A reader may not recognize every field. `Suggestions` is a partial selection of six editable fields, not `Partial<Invoice>`: an extraction cannot set status, version or account ownership. Explicit zero and missing values are different. A set records fields the user touched, including deliberately emptied fields. A classified reading can clear rejected local guesses only if those fields are unprotected.

Suggestion entries form a discriminated union: a `lines` entry carries line items, while `withholding` and text entries carry strings. The UI narrows by key before rendering. The two local assertions used to enumerate object keys retain this relationship; they do not cast network JSON into a trusted invoice.

### TypeScript does not validate HTTP responses

`api<T>` describes internal endpoint contracts. External OCR/AI data arrives as `unknown` and passes through a Zod schema before updating form state. Invalid money, unsupported VAT rates and invalid classification fields produce a recoverable error. Unknown keys are stripped. This complements backend validation; it does not prove OCR accuracy or tax correctness. Dates/NIF and business validation remain server responsibilities.

## Regression checks

- Unit tests: manual changes, missing proposals, classification, runtime rejection, forbidden status fields, request headers, multipart uploads and non-JSON failures.
- Browser tests: authentication restoration, failed logout, session expiry while opening an editor, malformed extraction, upload/autofill, offline drafts, registration, deletion and recurring data.
- Backend tests: existing rules, access control and document workflows.

## Remaining tradeoffs

Several screens in `features/` are still JavaScript with their original markup. The editor is isolated but still large; template management and document loading could become focused hooks in a subsequent change. There is one browser API client rather than a multi-instance dependency-injection system. The public UI remains Spanish because it serves a Spanish-speaking user; English documentation supports technical evaluation.
