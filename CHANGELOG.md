# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [3.16.2] - 2026-12-18

### Fixed
- **EUD-411 — The audit event type filter only looked at the events loaded**: "Tipos de evento" is now resolved by the audit API over the whole period (`event_type`, comma separated), also for the next page, instead of hiding rows in the browser. The same dropdown offers every type of the catalogue (51 types) by its translated name, in alphabetical order, and stays on screen while loading, on error and with no results. "Confirmar" and clearing the filter query at once with the period, actor and types on screen, even with another request on its way (the latest wins); with an invalid period the choice is kept for the next query. "Filtrar por este actor" keeps the types of the active query and "Quitar filtros" queries without actor nor types. The notice "No hay eventos de esos tipos en lo cargado" is gone.

## [3.16.1] - 2026-12-18

### Fixed
- **The credential type filter is single-choice**: its checkboxes let several types be ticked, but the list was filtered by the last one only (the API takes one catalogue entry per request, EUD-303 AC-03), and on reopening only that one was ticked. It now offers radio buttons headed by «All types», which stands for no filter; the chip's clear button still takes the filter off. `app-filter-dropdown` gets the `multiple` input (true by default) and `allOptionLabel`, so the state and organization filters keep their checkboxes. The radio group is one tab stop: the arrows move inside it, Tab leaves it. New texts `filters.all` and `filters.allCredentialTypes` in es, en, ca and fi. The request to the API, `all_versions` included, does not change.

## [3.16.0] - 2026-12-17

### Changed
- **EUD-406 — The machine's key only with direct delivery**: the issuance form generates the key pair of a LEARCredentialMachine, sends its public half as `holder_key` and shows the private key in the result only when it is delivered `direct`. With `ui` or `email` the request carries no `holder_key` and no `mandatee.id`, and the result has no key section: the Issuer binds the machine to the key the wallet proves when it redeems the offer, and refuses a `holder_key` in those modes (EUD-254 AD-8). Deploy it with the Issuer of the same order: the previous form sends a `holder_key` with `ui` and `email`, which that Issuer refuses with 400.
- **EUD-406 — Direct is not withheld from bound types**: the delivery options follow the tenant's catalogue entry, which may offer `direct` for any type (EUD-254 AD-9). Without a catalogue entry the form still offers `ui` and `email` only.

### Removed
- **EUD-406 — What the wallet path no longer needs**: the result dialog of a `ui` or `email` emission loses its key section, its close guard and its gated "Done", which no emission could reach any more; the key section stays on the `direct` result. `requiresHolderBinding` (helper and `CredentialIssuerMetadataService` method) is removed: nothing reads it since the delivery options stopped depending on binding.

## [3.15.3] - 2026-12-17

### Fixed
- **EUD-392 — The search field label shows translation keys (QA ISSUER-LIST-02)**: «Search by» was followed by the key of the subject, or by the technical name of the search identifier (`organization_identifier` in DOME), instead of its text. The label is computed again when the texts of the language finish loading, not only when the language changes, and `organization_identifier` gets its text in es, en and ca (`credentialManagement.identifierTypes`). In the «search by» selector each identifier starts with a capital, like «Subject».

## [3.15.2] - 2026-12-17

### Fixed
- **EUD-392 — Detail of the migrated (legacy) credentials**: a credential with an old type name (`LEARCredentialEmployee`, `LEARCredentialMachine`, `gx:LabelCredential`) shows the same fields and labels as a current one, read with the newest W3C version of its type that the tenant publishes. Before, it depended on the old versions enabled in the tenant: without them (`dome-dev2`), employee and machine showed a reduced set of fields and a label none; with them (`dome`), the mandator's serial number was missing. The old mandatee names (`first_name`, `last_name`, `emailAddress`) are read as well.
- **EUD-392 — The type filter finds every version of the type**: it sends `all_versions` with the chosen entry, so the attestations issued with an earlier version, the migrated ones included, are listed with the current ones. From the platform tenant, where each version is chosen by its technical id, the filter stays exact.

**Deploy note (EUD-392)**, in this order:
1. The Issuer version that adds `all_versions` (EUD-392, see its changelog), before this one: an earlier Issuer ignores `all_versions` in the listing and rejects it in the search.
2. This version.
3. In the tenants with migrated credentials (`dome`), disable the legacy profiles in `tenant_credential_profile`: `learcredential.employee.w3c.1` to `.3`, `learcredential.machine.w3c.1` and `.2`, `gx.labelcredential.w3c.1`.
4. The script that gives each migrated issuance the id of its profile (`06_set_credential_type.py`, eudistack-core-issuer). Until then the filter does not find them.

**Do not enable those profiles again after step 4.** The detail would read the migrated credentials with them instead of the current one, with no error: the oldest employee ones would lose name, powers and serial number.

## [3.15.1] - 2026-12-17

### Fixed
- **EUD-402 — Representative certificates in the audit section**: the reason `CertificateRepresentative` (audit catalogue 2.6.0) shows its name instead of «Motivo desconocido».

## [3.15.0] - 2026-12-09

### Added
- **EUD-398 — Audit filters by actor and event types**: the "Auditoría" section filters by "Actor" (exact identifier, typed or taken from a row with "Filtrar por este actor"), which the audit API resolves (`actor_id`) with the period in one request sent with "Consultar"; the row button queries at once with the period on screen. "Tipos de evento" works like the "ID de organización" filter of the credential list: the same dropdown, with a search box and "Cerrar"/"Confirmar", offers only the types of the events loaded (and the ones chosen), by their translated name, and hides the other rows in the browser, without asking the API. The next page and a new period keep the filters, and an answer to an earlier query is dropped.
- **EUD-398 — Count, empty state of the filters and "Ir al inicio"**: the listing tells how many events are shown ("N eventos", "N+ eventos" while there are more); filters without matches show "No hay eventos que cumplan los filtros en este periodo." with "Quitar filtros", or, when the chosen types hide every event loaded and there are more pages, that nothing loaded is of those types; the header links to the start page of the portal (`/organization/credentials`).
- **EUD-398 — Audit in Catalan and Finnish**: the whole section and its menu entry.

### Changed
- **EUD-398 — Audit event catalogue 2.5.0**: the 14 event types and 17 reasons of the issuance portal, which were shown as "Evento desconocido" and "Motivo desconocido".
- **EUD-398 — "Ir al inicio" of the access denied notice**: it leads to the start page of the portal (`/organization/credentials`) instead of `/home`, the sign-in page.
- **EUD-398 — Error 400 of the audit API**: the message about the period only when the API rejects the period (`from`, `to`); any other 400 shows the generic message.

## [3.14.0] - 2026-12-04

### Added
- **Power domain per tenant**: the portal reads the top-level `tenantDomain` of the tenant's `theme.json` and uses it as the domain of the powers it issues and checks (`Onboarding · Execute` admin access, audit access), so `dome-dev2` issues powers with domain `DOME` and accepts DOME users as administrators. Without `tenantDomain` the tenant id upper-cased is used, as before. A `tenantDomain` equal to the platform domain `EUDISTACK` is ignored: `sandbox` and `platform` are links to the EUDIStack theme in platform-assets and keep `SANDBOX`/`PLATFORM`.

## [3.13.2] - 2026-12-01

### Added
- **EUD-392 — DOME DEV2 tenant**: `dome-dev2` is a known tenant (`KNOWN_TENANTS`), and its catalogue shows the Gaia-X label and LEAR machine credentials, like `dome`'s (`TENANT_RESTRICTED_CREDENTIAL_TYPES`).

## [3.13.1] - 2026-12-01

### Changed
- **EUD-376 — The attestation list looks as it did before the query API (STG)**: search field "Buscar por sujeto" with the magnifier and the clear button next to the create buttons, filters "ID de organización", "Tipo de credencial" and "Estado de la credencial", "Ordenar por" and sortable headers, and the columns ID de organización, Sujeto, Tipo, Estatus (icon with its text as a tooltip, also reachable with the keyboard), Emitida el, Expira el, Actualizado and Acción. The detail opens from the eye only. The query API, "Cargar más" and the search by name or by the tenant's search identifiers stay: the search is sent on Enter or the magnifier, and a small selector appears only when the catalogue declares search identifiers. The state filter offers the states it offered in STG (Válido, Borrador, Expirado, Revocado, Retirado, Archivado) and the type filter one catalogue entry at a time (by its name; by its technical id from the platform), both resolved by the API. Organization and sort apply to the rows loaded so far: the API has neither yet. By default the list keeps the order of the API ("Actualizadas recientemente", last change first), so "Cargar más" always adds below what was read; it is sorted only when the user asks. The chosen organization stays among the options; when it hides every loaded row the list says so with "Limpiar filtro" (before any search message), or, while the API has more pages, that nothing matches in what is loaded yet. With more pages to load the count reads "N+ resultados". The "at least 3 characters" hint floats below the search field, so the toolbar does not move while typing.
- **EUD-376 — Detail panel**: the state badge text ("Credencial válida"…) without icon, and no "Proceso" section.
- **EUD-376 — Texts**: the columns, sort, states, withdraw and archive dialogs and their outcome use the wording they had before EUD-376, in Spanish, English and Catalan.

### Removed
- **EUD-376 — Tabs "Atestaciones" and "Archivadas"**: the archived view stays reachable by its URL only.
- **EUD-376 — Unused code and texts**: the detail panel's organization, state icon and state label signals, and the texts of the tabs, the "Proceso" section, the former columns and filters, and the former search bar, in Spanish, English and Catalan.

## [3.13.0] - 2026-11-30

### Added
- **EUD-376 — Paged attestation list**: the list asks the query API one page of 50 at a time (`GET /api/v1/issuances` with `limit` and `cursor`) and "Cargar más" adds the next one below while the API gives a `next_cursor`. Each new request cancels the one in flight. The main view asks by default for every state but Withdrawn and Archived.
- **EUD-376 — Filters resolved by the API**: state (several, Archived not offered; Withdrawn shows the withdrawn processes) and catalogue entry (one, by the name of the issuer metadata; when two entries share it, as one type offered in W3C VC and SD-JWT VC, the format is added, and the id if they still match), applied as soon as they change. The filters, the search and the loaded pages live only in memory: nothing goes to the URL, the history or the browser storage, so a reload starts from the default view.
- **EUD-376 — Search by business identifier or by name**: `POST /api/v1/issuances/search`, with the searched value and the filters in the body only, sent on "Buscar" or Enter. The identifier types are the `search_identifiers` of the tenant's attestation catalogue (`GET /api/v1/attestation-catalog`); with one type the selector is hidden, with none only the name is offered. A name needs at least 3 characters without spaces, and the field says how many are missing. The searched value is never shown.
- **EUD-376 — Archived view**: `organization/credentials/archived` is the same list asking only Archived, without the state filter and with a detail without actions. Tabs "Atestaciones" and "Archivadas" link the two views.
- **EUD-376 — Process data in the detail**: subject, email, organization (only for a tenant administrator of a multi-organization tenant), delivery, validity, created on and by, and last change.
- **EUD-376 — Platform tenant in read only**: the platform administrator sees every tenant with its tenant column and can filter by one with a text field (blank for every tenant). Each entry is shown by its `credential_configuration_id`, there is no entry filter and the search is by name only. No "Emitir" and no action.
- **EUD-376 — A message for each answer of the API**: one translator turns the problem `type` of the listing, the search, the detail, withdraw and archive into the messages of the PRD, with `internal_error` for the listing, the search and the detail and a generic one per operation for any other code. The `detail` of the API is never shown. An expired session (`invalid_token`, `authentication_required`, `authentication_error` or any 401) shows its message and goes to sign in again, once for the list and the detail together (`SessionExpiryService`); when the API answers 401 again less than a minute after that sign-in, the portal stops redirecting and offers an "Iniciar sesión" button instead, so a 401 that is not an expiry never loops. Texts in Spanish, English and Catalan.

### Changed
- **EUD-376 — The portal reads the new query contract only**: `issuances`, `id`, `life_cycle_status` and the other field names of the query API (design EUD-255 1.1), without the former `credential_procedures` response. Deploy together with the Issuer that serves it (EUD-270): first the Issuer, right after this portal.
- **EUD-376 — Table columns**: entry, subject and email, status with the same icon and text as the detail, delivery, validity and creation date, in the order the API gives (last change first). Each row opens the detail by click or from the keyboard (the row takes focus and Enter opens it), besides its eye button.
- **EUD-376 — Withdraw and archive keep the detail open**: the panel shows the message of the answer above its header and, when the action was accepted or the process had already changed, reads the detail again; any other rejection keeps the state. Closing the panel after a change asks the list's first page again with the same filters. The confirmation dialog uses the wording of the wireframes and closes also when the action fails.
- **EUD-376 — A failed detail no longer closes the panel**: it shows the message of the answer instead.
- **EUD-376 — The new parts of the section wear the tenant's brand like the rest of the portal (EUD-341)**: search, tabs, filters, "Cargar más" and empty states use the accent on white, filled buttons the accent with its contrast colour, and the organization and entry tooltips open right below their text.

### Removed
- **EUD-376 — Local paging, sorting and filtering of the list**: the paginator, the "Sort by" selector, the free-text subject search and the organization and type facets, with `PaginationComponent`, `SubjectComponent` and their texts.
- **EUD-376 — Success dialogs of withdraw and archive** and the return to the list after them.
- **EUD-376 — Models of the former query contract** (`CredentialProceduresResponse`, `CredentialProcedureDetailsResponse`, `CredentialProcedureDetails`, the former `LifeCycleStatus`) and two unused mocks.
- **EUD-376 — Texts of the former list and detail** no longer used in Spanish, English and Catalan: the state badges and upper-case states of the detail, and the former column, search and tenant labels of the list.

### Fixed
- **EUD-376 — A failed withdraw or archive no longer leaves the confirmation dialog without a way out**: `ServeErrorInterceptor` lets the listing, the search, the detail and withdraw and archive through without its generic dialog, logging only the status and the problem type, never a request body. A failed read of the attestation catalogue is logged the same way, without its answer.
- **EUD-376 — Filter bar**: the floating label of its fields ("Entrada") is no longer cut off by the bar's horizontal scroll, and the entry list is as wide as its longest name instead of wrapping it.

## [3.12.0] - 2026-11-26

### Added
- **EUD-341 — The portal wears the tenant's brand**: the theme is loaded from `/assets/tenants/{tenant}/theme.json` of the shared platform assets, like the Login, the Wallet and the issuance portal, with the tenant `TenantService` already resolves. The paths `assets/tenant/...` of the logo, the dark logo and the favicon point to the tenant's folder. Title, favicon, colours and languages are the tenant's; the revocation help link stays EUDIStack's.
- **EUD-341 — Accent colours derived from the theme**: the accent is the primary, or the secondary when the primary is near white (relative luminance above 0.9, as CGCOM's `#ffffff`), with its own contrast colour, the same rule as the issuance portal; it reaches the content as `--action-primary` and `--action-primary-contrast`. `--brand-accent-on-white` is the accent when it reaches 3:1 against white, otherwise its contrast colour (CGCOM: `#46484C`), and the neutral text colour `#1A1A2E` if a theme's contrast colour does not show on white either.

### Changed
- **EUD-341 — The content follows the accent**: filled buttons use the accent (`--action-primary`, which no longer keeps the neutral blue `#2563EB` for non-blue tenants) with its contrast colour; outlined and text buttons, the filter border, checkboxes, radios, switches, focus, icons, accent texts, spinners and the stepper use the accent on white. This covers the Angular Material overrides and the hover tints. Neutral surfaces, texts and borders do not change.
- **EUD-341 — Brand zones use only the primary and its contrast**: header, home bands, footer and the offer renewal header no longer use fixed white or the secondary, so a near-white primary does not give white on white. With a near-white primary these zones get a thin border, except the home header over its white cover.
- **EUD-341 — Start-up never waits for the theme**: without a tenant, or when its `theme.json` is missing, invalid or slower than 800 ms, the EUDIStack theme bundled in the code applies and the portal starts. Each colour is validated on its own (`#RGB` or `#RRGGBB`); an invalid one falls back to EUDIStack's without discarding the rest.

### Fixed
- **EUD-341 — Tenant favicons in PNG or ICO**: `index.html` declares the bundled favicon as `image/svg+xml`; when the tenant's favicon replaces it, the `type` attribute is now removed, so the browser takes the format from the file itself instead of an SVG type on a PNG or ICO.
- **Grid tooltips open right below their text**: the Organization ID and Type tooltips are anchored to the text instead of the whole cell, as Subject and Status already were, so they no longer open centered on the cell and below the row.

### Removed
- **EUD-341**: `assets/theme.json`, the deprecated `theme-loader.ts`, and the logos and favicons of other tenants bundled in `assets/logos` and `assets/icons`.
- **EUD-341**: the CSS variables `--secondary-color`, `--secondary-contrast-color` and `--primary-color-rgb`, which no stylesheet reads any longer.

## [3.11.2] - 2026-11-25

### Added
- **EUD-371 — Revocation dialog with a reason**: "Revoke" opens its own dialog that warns the action cannot be undone and asks for a free-text reason, required and up to 280 characters counted as code points like the Issuer does (an emoji counts as one), with the characters left and a note that the reason is internal and not shared with the holder. The field is marked as required and Confirm is disabled, and looks so, without a reason (or with only spaces). While the request is in progress the dialog shows the loading spinner of the other actions; cancelling or closing makes no request.
- **EUD-371 — A message for each answer of the revocation API**: the problem `type` decides it — revoked, already revoked, not revocable, no permission or scope, expired session, invalid reason, try again later, and a generic one for any other error. The message shows inside the dialog, which stays open so the reason can be corrected. Texts in Spanish, Catalan, English and Finnish.

### Changed
- **EUD-371 — The portal calls the new revocation route**: `POST /api/v1/issuances/<id>/revocation` with the reason in the body, instead of `POST /w3c/v1/credentials/status/revoke`; `API_PATH.REVOKE` and `CredentialRevokeRequestDto` are removed. Needs the Issuer with that route (EUD-271); the old one stays there for other clients.
- **EUD-371 — After a revocation the detail stays open and shows the attestation as Revoked**: when the revocation is accepted, or it was already done, the drawer reads the detail again and the list refreshes, instead of going to the list. With any other error the state does not change.
- **EUD-371 — "Revoke" is offered for every Valid attestation the operator can write to**: the exception for legacy status lists (`PlainListEntity`) and its tooltip are removed; the Issuer answers `not_revocable` when one cannot be revoked.

### Fixed
- **EUD-371 — A revocation error opens a single message**: `ServeErrorInterceptor` no longer opens its generic dialog on the revocation route, and the service no longer opens a second one.

## [3.11.1] - 2026-11-24

### Changed
- **EUD-293 — audit listing button**: the button that adds the older events now reads "Mostrar más resultados" / "Show more results" instead of "Página siguiente" / "Next page", since it adds rows to the ones on screen and does not replace them with another page. Only the texts change.

## [3.11.0] - 2026-11-19

### Added
- **EUD-293 — Audit section**: "Audit" in the user menu and the `/audit` route, for whoever holds `Audit · Read` of type `organization` or `domain` for the tenant, or `organization · EUDISTACK · System · Administration`. Anyone else who reaches `/audit` sees the access-denied notice, with no request to the audit API. What each caller sees is decided by the API.
- **EUD-293 — audit listing**: the events of the last 30 days, newest first, 100 per request, with moment, event, result and its reason, actor, object and organization. "Next page" adds the older events while the API reports more. The period selector explains the limits (31 days, and not before 90 days ago) next to the field and does not query outside them. It also has an empty state with "Change period", a message for each API error (with the seconds to wait when it is rate limited, and a sign-in button when the session has expired), and a footer saying that queries are recorded.
- **EUD-293 — translations** in Spanish and English of the 37 event types, the results and the 105 reasons of the event catalogue 2.4.0, and of the section's texts; the catalogue codes are never shown. Catalan and Finnish fall back to the default language.

### Changed
- **EUD-293 — the session token reaches the audit API**: `<page origin>/audit/` is a secure route, with the trailing slash so a path that merely starts with `/audit` gets no token (`buildOidcConfig` takes the audit URL, `TenantService.auditUrl`), and `ServeErrorInterceptor` opens no dialog for `/audit/...`, whose errors the section shows itself; it logs only their status and problem type to the console. `AuthService.canAccessAudit()` reads the powers of the ID token and gates the menu entry and the route guard.
- Needs `eudistack-core-audit` 0.2.0 (descending order, system administrator from a tenant host, audience of the portal's client) and `AUDIT_SECURITY_AUDIENCE` in the IaC: deploy the API first, then the IaC, then this portal.

## [3.10.1] - 2026-11-18

### Changed
- **EUD-268 — one delivery mode per issuance**: the delivery selector is a radio group instead of checkboxes, and `POST /api/v1/issuances` sends that single mode in `delivery`. The Issuer 3.15.0 answers a list of modes with `400 invalid_delivery_mode`. The default is unchanged: Direct if the type offers it, otherwise Email, otherwise none until the Operator picks one.
- **EUD-268 — issuance result**: the Issuer answers `200` with a single `responses[]` entry, or an error when the delivery fails; there is no `207` and no per-channel `error`. The form opens the direct or the offer dialog for that entry. A failed delivery shows the error dialog and discards the generated machine key: the Issuer has withdrawn the process, so no credential binds to it. Machine types still show their key in every mode on success.

### Fixed
- **EUD-268 — `holder_key` is the bare JWK**: the machine credential request sends the public JWK itself, not `{ "jwk": … }`, which the Issuer 3.15.0 rejects with `400 invalid_holder_key`.
- **EUD-268 — error messages for the Issuer's new codes**: a type not enabled in the tenant is now `400 unsupported_credential_type` (the `403` reason `credential_type_not_enabled` is gone), `400 unknown_organization` explains that the organization does not belong to the tenant, and a failed delivery says whether to retry in a few seconds (`503`: `signing_failed`, `status_list_unavailable`, `wallet_delivery_timeout`) or not (`500`: `delivery_failed`, `persistence_failed`). Texts in es, en and ca.

## [Unreleased] - 2026-10-15

### Changed
- **EUD-272 — issuance on behalf names the target organization**: `POST /api/v1/issuances` sends `organization` (the mandator's organization identifier) when issuing on behalf of another organization, since the Issuer no longer reads the organization from the content. Needs the matching `eudistack-core-issuer` release.
- **EUD-272 — powers a tenant administrator can grant**: "Onboarding" is offered to a tenant administrator in any tenant and for any organization, its own included; it is unavailable only to an operator that is not a tenant administrator (`requires_tenant_admin`). The `requires_multi_org` and `same_org` reasons are gone.
- **EUD-272 — issuance error reasons** follow the Issuer's new codes (`tenant_admin_delegation_requires_platform_admin`, `foreign_domain_delegation_requires_platform_admin`, `certification_power_required`, `platform_tenant_read_only`, `authorization_rule_missing`, `credential_type_not_enabled` — a type not enabled in the tenant) in English, Spanish and Catalan; the codes the Issuer no longer sends are removed. `GET /api/v1/me` may answer the role `USER`, handled as an operator without powers.
- **EUD-272 — a tenant administrator grants the organization and certification powers for its own organization too**: "Onboarding" and "Certification" are now offered in the issuance form to a tenant administrator also outside the on-behalf flow (FR-10, actions `E3` and `E5`); before, only the platform administrator or an on-behalf issuance saw them.
- **EUD-272 — a multi-organization tenant administrator can revoke, withdraw and archive every attestation of its tenant** (`R1`, `E7`, `R2`, AC-03): the detail no longer hides those buttons when the attestation's mandator is another organization. The decision is the Issuer's, from the organization stored with the process; the mandator in the content no longer takes part (FR-07).

### Fixed
- **Credential management - large screens**: from 1025px wide, the credential list takes the available width up to a maximum, with side margins that grow with the screen, instead of staying a fixed-width block. The filter bar, results row and pagination follow it. The extra width goes to the Subject column, so long subjects are cut off less, and the Action column is no longer pushed out of view on wide screens.
- **Credential management - large screens, Type column**: from 1280px wide the Type column is wide enough for the longest type names in every language, such as "Credencial de Etiqueta", instead of cutting them off.
- **Credential management - Status and Action columns**: their width follows the text size, so they are not cut off when the browser's default font size is raised.
- **Credential management - large screens, scope**: screens below 1025px are unchanged.

### Fixed
- **EUD-305 - Credential offer QR stays scannable with the phone camera**: the QR shown after a `ui` issuance now encodes the link to this portal's wallet (`<wallet>/protocol/callback?credential_offer_uri=...`, the same link as "open in this device") instead of the raw `credential_offer_uri` returned by the API. `eudistack-core-issuer` now returns the standard `openid-credential-offer://` form, which a camera cannot open. The link is built from either form, so the QR works before and after the issuer is upgraded; deploy together with it anyway. The copy button still copies the standard offer, which wallet scanners accept. Tests: `credential-offer-qr.component.spec.ts`.

### Added
- **Credential management - filters**: new filter bar with Organization ID, Credential type and Credential status dropdowns (OR within a filter, AND across filters). Each active filter has its own clear button, and "Clear all" resets them all. The Organization ID filter has a search box. Filter labels follow a language change, and screen readers announce how many options each filter has selected. Inside a dropdown, Tab moves between the search box, the options and the buttons, Home, End and the arrows work in the search box, and the dropdown closes on Escape, on an outside click or when tabbing out of it. Screen readers announce each dropdown as a dialog named after its filter (not as a menu, which its search box, checkboxes and buttons are not); focus moves into it when it opens and back to the filter when it closes.
- **Credential management - search**: the subject search box is always visible and has a clear button inside it.
- **Credential management - sorting**: new "Sort by" selector next to a results count (Recently added, Oldest added, Subject (A-Z), Subject (Z-A)), kept in sync with the column header sort. The table starts sorted by Recently added. The selected sort is kept when the list refreshes after an action. Screen readers announce the selector with its "Sort by" label.
- **Credential management - pagination**: numbered pagination bar (Back/Next, page numbers, 10/20/50 results per page) replaces Material's paginator. With more than 8 pages it always takes 8 positions: the first and last pages, the current page with a neighbour on each side, and an ellipsis on whichever side skips pages (1 2 3 4 5 6 … 20, 1 … 5 6 7 8 … 20, 1 … 15 16 17 18 19 20). Screen readers announce it as a navigation landmark, with named page buttons and page-size select.
- **Credential management - table header**: the header stays pinned at the top while the page scrolls.

### Changed
- **Credential management - Doctor ID**: credentials of type `doctorid.sd.1` show "Doctor ID" in the Type column and filter instead of the raw type id.
- **Credential management - single table**: the Active/Archived tabs are gone. Archived is now one more status in the Status filter, and shows up like any other status.
- **Credential management - columns**: new column order (Organization ID, Subject, Type, Status, Issued on, Expires on, Updated, Action). The Organization ID column is shown for every tenant. The Type column and filter group every version of a credential type under one label (Employee, Machine, Label). The "Updated" column uses the same date format as the other dates. Dates are written in the selected language ("Jan 5, 2026", "5 ene 2026", "5 gen 2026"). "Issued on" shows the date the issuance was created and "Expires on" shows "-" when there is no expiration date; both are read from the `created_at` and `expires_at` fields of `GET /api/v1/issuances`, which need a matching `eudistack-core-issuer` release.
- **Credential management - status and details**: the status is shown as a tinted icon with a tooltip instead of a text pill; screen readers announce it. Credential details now open from an eye button in the new Action column, named after the credential subject for screen readers, instead of from a click anywhere on the row.
- **Credential management - layout**: the page is titled "Issued credentials". The table has fixed column widths and fits laptop screens without horizontal scroll, truncating long values with a tooltip. The table, header, filters and pagination are restyled on the theme tokens. "New credential (on behalf)" is now the primary button. On small screens the create buttons sit in a bar fixed to the bottom of the screen.
- **Credential details - drawer**: credential details open in a side drawer over the list instead of a separate page, which is gone. The drawer is linked from the URL (`?id=`), so it survives a reload and can be shared, and the list refreshes after an action taken from it. The browser's Back button closes it, and closing it from inside returns to the list's own history entry, so Back still leads to the previous page instead of a duplicate of the list. A link whose `id` is not a credential identifier is ignored. If the credential cannot be loaded the drawer closes and the error dialog explains why; if the procedure carries no credential, the drawer says so.
- **Credential details - header**: the drawer is titled with the credential type (Employee, Machine, Label) whatever its format and version, which also names the drawer for screen readers, followed by a status badge with the same colors as the table (Archived is darkened to meet text contrast) and "Issued by <organization>" when the issuer carries one. A revoked credential shows its revocation date in the selected language, also when the drawer is opened from a link.
- **Credential details - content**: the Issuer and Credential Status sections are no longer shown, and the mandator's common name is labelled "Name". A Credential information section (format and validity dates, read from `nbf`/`exp` for SD-JWT credentials) is ready but stays hidden until the design team answers how it should look. The contact email is hidden as well until it is asked for. Both are logged as technical debt.
- **Credential details - actions**: the footer shows at most one action for the credential's status (Withdraw, Revoke or Archive) next to a Close button that is always present; only Revoke is shown in the error color. Their confirmation dialogs are restyled: 676px wide with 16px corners, in the app's Blinker font, a centered question ("Revoke credential?") over "This action cannot be undone.", and two wide buttons, "Cancel" (white, primary text) and "Yes, revoke" (primary, white text). The same applies to Withdraw and Archive, in en/es/ca, and to the success dialog shown after the action, whose single Close button is as wide as each button of the confirmation.
- **Credential details - Label Credential**: the validated criteria are shown in their own "Validated Criteria Reference" section at the end of the drawer, after the compliant credentials, as one read-only box per criterion that can be selected and copied, instead of a single truncated comma-joined value.
- **LEAR Credential Issuance form - UI redesign**: the whole form was restyled against the new mocks. Everything now lives in a single card behind a "Back to list of issued credentials" link: the mandator moved from a side column to a read-only "Holder information" panel at the top, the credential type selector gained a per-type description and the Credential Format / Grant type / Delivery method blocks became equal-width cards with an explanatory tooltip each. Mandatee fields are laid out in two columns with the label above each input. The Powers section replaced the "select a power + Add" flow with the full function list, one switch per power and its actions as checkboxes, grouped by scope. Focus states are now neutral across the form instead of Material's default blue.
- **EUD-233 - issuance form**: shortened the label text for the direct delivery checkbox; removed top padding from the title of the form's first field; updated checkboxes to have rounded corners for visual consistency with radio buttons
- **EUD-233 - post-issuance dialog**: refactored result display to reuse components, ensuring consistent formatting regardless of credential type and number of selected delivery methods; added credential-specific descriptive text for private keys and signed keys, each with its own field description
- **Credential details - format**: the credential format (W3C VC Data Model v2.0 or SD-JWT VC) is resolved from the issuer metadata and, when it does not describe the credential, from the configuration id. The drawer's Credential information section that shows it stays hidden until its design is settled. Tests: `credential-details.service.spec.ts` and `credential-details-drawer.component.spec.ts`.
- **Credential management - status icons**: Withdrawn shows a circle with a minus and Archived a bin with a cross, both in the same grey as Draft.
- **Credential details - revoke**: the success message no longer mentions the revocation list ("The credential has been revoked.").
- **Credential details - Label Credential level**: `gx:labelLevel` BL / P / P+ is shown as Base Line / Professional / Professional +; any other value is shown as published.

### Removed
- **Credential management - separate pages**: the credential details page (`/organization/credentials/details/:id`) and the archived credentials page (`/organization/credentials/archived`) are gone. Old links redirect to the list, and a details link opens that credential's drawer.
- **Credential management - list item model**: the list item no longer declares an `email` field. `GET /api/v1/issuances` does not return it and nothing read it; the details drawer keeps reading the email from the procedure details.
- **Credential details - sign action**: the "Sign Credential" button, its dialogs and the call to `/issuance/v1/retry-sign-credential`. The button only showed for `PEND_SIGNATURE`, a status the Issuer no longer has, and the Issuer exposes no such endpoint.

### Fixed
- **Credential details - error dialogs**: when revoke, withdraw or archive failed, the error dialog's Close button showed in the primary color instead of red, like every other error dialog. Their confirmation dialogs keep the primary color.
- **Credential management - empty cells**: Tenant, Organization ID, Subject, Type and Updated show "-" when a row has no value, instead of an empty cell.
- **Session - reload**: reloading a protected page sent the user back to the credential list, losing the URL (and the details drawer it had open).
- **Credential details - powers**: the system / administration power showed raw translation keys instead of its labels.
- **Translations**: the mail server error showed its raw translation key in Spanish (`es.json` named it `server_mail_error`, the code reads `serverMailError`), and the organization contact page and its menu entry had no Catalan texts.
- **I-03 — On-behalf issuance showed a generic error**: a failed `POST /api/v1/issuances` now explains the business reason when the Issuer gives one — a LEAR issuance policy `reason` (e.g. Onboarding granted to the operator's own organization) or the fields a payload validation rejected — and keeps the generic message (ES-02) for every other failure; the server-error interceptor no longer stacks its own generic dialog on this request. The power switches no longer let the Operator turn on **Onboarding** when the Issuer would reject it (target organization = operator's own, or a non multi_org tenant): its switch is disabled with the reason shown in its row, and one already switched on blocks the submit with an explanation (it stays switchable so it can be removed).
- **LEAR Credential Issuance form lost all entered values when switching Credential format (W3C VC Data Model v2.0 <-> SD-JWT VC)**: `form$` was a `computed()` that rebuilt a brand-new `FormGroup` from scratch every time the schema changed identity (which it does on every format switch, since the schema is derived from the selected config's claims) — every field, including Mandatee (First Name, Last Name, Email, Employee ID) and Powers, was reinitialized to empty regardless of what the Operator had already typed. `formBuilder()` now reads the FormGroup it is about to replace and carries over the value — and dirty state, so `canLeave()`'s unsaved-changes guard still fires correctly — of any field that still exists at the same key path in the new schema; a field the destination format does not declare is simply dropped, never copied. Grant type and delivery mode selections, which live outside this FormGroup, were already unaffected by a format switch. Tests: `credential-issuance.service.spec.ts` (W3C -> SD-JWT and the round trip back, a field absent from the destination is dropped, a field new to the destination starts empty, dirty state survives the switch without falsely dirtying untouched fields, grant type/delivery mode untouched).
- **EUD-233 - Delivery method checkboxes**: Ensured that at least one delivery method option remains selected at all times
- **EUD-233 - Copyable component**: Prevented loss of copied credentials when the CopyableFieldComponent is destroyed. Implemented centralized clipboard management through ClipBoardService, which renews the clipboard timeout with each copy operation and no longer resets the clipboard on component destruction
- **Revoke button hidden for SD-JWT credentials to tenant admins in multi-org tenants**: the credential normalizer did not recognise SD-JWT credentials that carry `mandate` at the root, so the organisation check behind the button found no organisation and hid it. It now maps them to the same `credentialSubject.mandate` shape used by W3C credentials. Tests: `lear-credential-data-normalizer.spec.ts` and `credential-details.service.spec.ts`.
- **Sonar — three unhandled promise rejections**: the two redirects to `/home` in the auth flow (token rejected by the library, logout fallback) and the offer-URI copy button now handle their own failures instead of leaving the rejection floating. The copy button also stopped showing "Copied" when the clipboard write had failed — it now confirms only on success and, on failure, tells the operator to scan the QR code or use the wallet link (new `error.clipboard_copy_failed` in es/en/ca). Tests: `credential-offer-qr.component.spec.ts`.
- **Credential Offer Refresh - credential no longer available**: a `410 Gone` with Problem Details `type: credential_offer_gone` (the credential behind the offer was revoked, withdrawn or expired) showed the generic "Something went wrong" screen with a "Try again" button that could never succeed. It now shows a dedicated `unavailable` state, message only (no icon, no action buttons): "Credencial no disponible" / "La credencial ya no está disponible. Ponte en contacto con tu organización para emitir una nueva." (new `credential-offer-refresh.unavailable-title` / `unavailable-description` in es/en/ca). Detection relies only on the HTTP status and the problem `type`, never on translated text, through the new `resolveRefreshErrorState()`; every other 410 (other `type` or no body) and every non-410 error keeps the generic, retryable screen. Tests: `credential-offer-refresh-error.spec.ts`, `credential-offer-refresh.component.spec.ts` (rendering, accessibility, no interactive elements, HTTP integration) and `server-error-interceptor.spec.ts`.
- **Credential Offer Refresh**: the "Credential already active" screen is gone. Requesting a new offer is only possible while the credential is in Draft; for any other status (issued, active, revoked...) the Issuer answers `410 Gone` with `credential_offer_gone` and the page shows the same "Credential not available" message as for a revoked credential. The `ServerErrorInterceptor` still leaves this endpoint's failures to the page, without a global error dialog. Must be deployed together with the Issuer version that no longer returns `credential_already_active`.

### Fixed

- **Logging in to the Issuer console could offer credentials lacking the power required to get in**: the login authorization request now carries `access_profile=issuer_access` (via `customParamsAuthRequest`), so the Verifier narrows the wallet's selection to credentials holding the Onboarding/Execute or SysAdmin power instead of any employee credential. The requested scope is unchanged, so no client registration is needed.

## [3.8.0] - 2026-09-16

### Security
- **EUD-233 — `/code-review` hardening (2026-09-17): dos hallazgos de `security-auditor` en el ciclo de vida del par de claves, sin cambio de comportamiento observable.** (1) `HolderPrivateKeyStore` se limpia ahora también al **inicio** de cada envío (antes de generar) y al cerrar cualquiera de las dos superficies post-emisión, cerrando los dos únicos puntos de los seis de AD-6 que faltaban por implementar (los otros cuatro ya estaban) — sin ruta alcanzable hoy que dejara la clave residente más allá de su intento, pero la garantía pasa de accidente de control de flujo a control explícito. (2) El fallo de generación del par (`HolderKeyGenerationError`, ES-09) ya no se registra dos veces: su propio rastro de cuatro campos cerrados (AD-15) seguía siendo correcto, pero el manejador genérico de fallos de envío lo volvía a loguear con el objeto completo (`cause`/stack incluidos) y un mensaje incorrecto ("POST failed" cuando no se llegó a enviar nada) — ahora ese manejador distingue este caso y solo emite los campos ya permitidos.
- **EUD-233 — `/code-review` hardening (2026-09-17): la mitad pública del par de claves (`HolderKeyStoreService`) pasa a ir sellada, igual que la privada.** Hasta ahora `HolderPrivateKeyStore` verificaba que la clave recuperada perteneciera exactamente al intento de emisión en curso (`credentialConfigurationId` + `submissionId`), pero su mitad pública (la que viaja como `holder_key.jwk` y vincula el `cnf` de la credencial) se leía sin esa verificación — asimetría señalada por auditoría de seguridad, sin ruta de explotación conocida hoy (el flujo es síncrono y los envíos no se solapan), pero cerrada por consistencia: `HolderKeyStoreService` gana la misma verificación de sello que ya usaba la clave privada.
- **EUD-233 — `/code-review` hardening (2026-09-17): la credencial firmada copiada al portapapeles gana el mismo TTL de auto-borrado (≤ 60 s) que la clave privada ya tenía.** La credencial de `learcredential.machine` porta datos personales del mandador (nombre, email, número de serie, identificador de organización) y quedaba en el portapapeles del sistema indefinidamente tras copiarla, a diferencia de la clave privada — auditoría de seguridad lo señaló como inconsistente con la práctica ya aplicada a la clave. Mismo mecanismo ya existente (`CopyableFieldComponent`), sin diálogo ni control nuevo.

### Fixed
- **EUD-233 — el texto de ayuda del QR ("Escanea este código QR...") se renderizaba fuera de la caja del QR en la vista de resultado por canal.** Movido al propio `CredentialOfferQrComponent`, justo antes de la imagen del QR, así queda siempre dentro de su caja sin importar qué host lo embeba (`CredentialOfferDialogComponent` en solitario o anidado dentro de `DeliveryOutcomeListComponent`).
- **EUD-233 — el aviso "Copia la credencial firmada antes de cerrar..." de `DirectCredentialResultDialogComponent` no nombraba la clave privada cuando la superficie también la presentaba.** El texto ahora se deriva de qué artefactos presenta esta superficie (credencial sola, o credencial + clave), fijado al abrirse — a diferencia de un intento anterior en esta misma corrección, deliberadamente **no** se deriva de qué queda aún sin copiar: copiar la credencial primero no debe hacer que el aviso deje de mencionarla.
- **EUD-233 — post-release PO fix: cerrar el modal de resultado tras un envío directo dejaba al operador de vuelta en el formulario reseteado en vez de navegar al listado.** `UncopiedArtifactCloseGuard` llamaba `history.back()` en **todo** cierre terminal para retirar el centinela de historial que empuja al abrir la superficie protegida (`pushSentinel()`), incluido un cierre normal por "Done" — pero `history.back()` es una navegación real y asíncrona del navegador. Podía resolverse **después** de que el `router.navigate(['/organization/credentials'])` del propio host ya hubiera empujado la nueva URL, deshaciendo ese push y dejando al operador en la entrada del centinela (la misma URL del formulario, ahora en blanco). El fallo alcanzaba a cualquier superficie protegida cerrada por una vía distinta del botón "atrás" real del navegador (Done, backdrop, Esc, control secundario), no solo a tipos de máquina — el reporte inicial simplemente los probó primero. `history.back()` ahora se reserva al único caso en que sí hay una navegación de verdad que completar: un descarte confirmado tras un `popstate` real que el guard había neutralizado; el resto de cierres retiran el centinela sin invocar ninguna API de navegación, eliminando la carrera de raíz. Sin distinción por tipo de credencial: la superficie post-emisión y su guarda son las mismas para todos.
- **EUD-233 — post-release PO fix: el banner de "catálogo de entrega ilegible" (ES-08) parpadeaba brevemente en cada carga del formulario, incluso cuando la lectura del catálogo iba a tener éxito.** `hasDeliveryCatalogReadFailed$` se derivaba solo del estado de la lectura, sin considerar que esta arranca en un valor de "no legible" por defecto mientras las tres cargas iniciales (política de UI, metadata, elegibilidad de entrega) siguen en vuelo — ahora queda condicionado también a `!isLoadingCatalog$()`, así que la única vez que se muestra es tras una lectura que de verdad ha fallado.

### Added

- **"Session expiring soon" prompt, 2 minutes before the access token's own expiry**: the library's own silent renew only acts once the token has actually expired, so this is scheduled independently from the token's `exp` claim. Confirming forces an immediate refresh (`forceRefreshSession()`) and reschedules the prompt for the new token; leaving it unanswered changes nothing — the library's own silent renew, and the existing session-expired handling on its failure, still run exactly as before. A still-open prompt is dismissed automatically if the session ends up renewed by another path first (the library's own silent renew, or a `SilentRenewFailed`).
  - The prompt shows a shrinking progress bar for the 2 minutes, matching the countdown already used on the Verifier's own login page (`eudistack-mfe-login`) for QR session expiry. New `SessionWarningCountdownComponent`, embedded in the existing confirmation dialog via its portal slot.

### Changed
- **`serialNumber` is no longer a required field in the issuance form.**
  - **Where the requiredness came from — two independent sources, both changed.** (1) `serialNumberValidatorEntries` in `shared/validators/credential-issuance/validators-entries.ts` carried `{ name: 'required' }`, and it is the only source of the validators on `serialNumberField` (`common-issuance-schema-fields.ts`), which both `LearCredentialEmployeeSchemaProvider` and `LearCredentialMachineSchemaProvider` place in their `mandator` group. (2) `PROVISIONAL_REQUIRED_KEYS` in `field-validation-rule.resolver.ts` listed `serialNumber`, so a `serialNumber` claim derived from `credential_metadata.claims` on the AD-2 `mandatee` path picked up a `required` validator as well — even though `ClaimDefinitionDto` declares no required flag and the resolver's own doc describes the set as provisional, mirroring the legacy validator entries. Changing only one of the two would have left the other still blocking.
  - **Why it blocked issuance.** The `mandator` group is `display: 'pref_side'`: `IssuanceSchemaBuilder.shouldExtractStatic()` turns it into read-only side data when `onBehalf === false`, but keeps it as real form controls when `onBehalf === true` (a SysAdmin issuing for another organisation). Those controls are seeded from `AuthService.extractRawMandator()`, which resolves `serialNumber` to `''` whenever the session's certificate carries no `serial_number`. An empty required control leaves the entire form invalid and the submit button disabled, with the only error message rendered in a side block the Operator has no reason to look at. The serial number is not needed to identify the mandator either: `IssuanceRequestFactoryService` builds `mandator.id` as `did:elsi:` over country + `organizationIdentifier`, and carries `serialNumber` through untouched.
  - **The shape rules stay.** `minLength 7`, `maxLength 15` and `^[a-zA-Z0-9-]+$` remain on the field. Angular's `minLength`/`maxLength`/`pattern` all pass on an empty value, so they now apply only once something is typed — a serial number that *is* filled in is validated exactly as before. Only the "must be filled in at all" rule is gone.
  - **Payload note.** An untouched control submits `serialNumber: ""` — the form control default, not an absent key — and `IssuanceLEARCredentialEmployeePayload` / `IssuanceLEARCredentialMachinePayload` still type it as `string`, so nothing downstream changes shape. If the Issuer ever rejects an empty string here, the fix belongs in the payload mapping (omit the key when blank), not in restoring the validator.
  - **Tests.** `field-validation-rule.resolver.spec.ts` gains a case asserting `serialNumber` resolves to `required: false`. The AC-06/AC-07 regression guard in `lear-credential-employee-issuance-schema-provider.spec.ts` used `serialNumber` as its example of "a key in the provisional required set" and now uses `organization`, which is likewise absent from `PROVISIONAL_MANDATEE_FIELDS` and therefore still exercises the resolver rather than the field overrides; a new sibling case asserts a derived `serialNumber` claim gets no `required`.

### Fixed

- **The Issuer UI closed the session silently when the background token refresh failed**: `SilentRenewFailed` redirected straight to the Verifier's login page with no explanation. A dialog now tells the user their session expired before the redirect, in every branch that can reach it (online, and both outcomes of the offline-then-reconnect retry).
  - That dialog used to be cut off almost instantly because the redirect to the Verifier fired right after opening it. The redirect now waits for the dialog to be dismissed.

### Changed
- **EUD-233 — `/code-review` hardening (2026-09-17): `UncopiedArtifactCloseGuard.protect()` exige ahora declarar explícitamente que el diálogo se abrió con `closeOnNavigation: false`.** `MatDialogRef` no expone la configuración con la que se abrió, así que la guarda no podía verificarlo por sí misma (R-15: sin ese flag, Material cierra el diálogo al navegar antes de que la guarda pueda reaccionar al botón "atrás"). Auditoría de seguridad señaló que un futuro tercer diálogo protegido podría omitir el flag sin que nada lo detectara. `protect()` ahora recibe `{ closeOnNavigationDisabled: boolean }` y lanza un error inmediato si es `false`, en vez de fallar en silencio la primera vez que alguien lo olvide. Los dos diálogos actuales ya declaraban el flag correctamente — sin cambio de comportamiento para ninguno de los dos.
- **EUD-233 — post-release PO polish: el desglose de resultado por canal (`DeliveryOutcomeListComponent`) pasa de lista plana a cajas con borde por modo.** Sustituida la `<ul>` de una línea por icono/color de texto por una caja `<section>` bordeada por cada modo solicitado — borde y texto verdes (`--status-success`) si entregó, rojos (`--status-error`) si falló, nunca el gris neutro — con un título (la misma `labelKey` que ya usan las casillas de entrega) y un texto propio por combinación modo/resultado (p. ej. "Credencial entregada." vs "No se ha podido emitir la credencial, así que no se devuelve aquí." para `direct`). Inspirado en el layout de `feat/direct-delivery` pero sin adoptar su estructura de un único diálogo "handover": la copia/clave de esta Story sigue en sus propios bloques (`app-copyable-field`/`app-holder-private-key-section`) fuera de este componente, y el QR de oferta sigue siendo hermano suyo, no anidado dentro. La visibilidad (`showOutcomes` en cada host) no cambia — AC-04/EC-07 y AC-05.2/EC-09.1 se conservan intactos, ver `functional-design.md` §1.3.
- **EUD-233 — post-release PO polish: el selector de entrega arranca con una casilla marcada.** `CredentialIssuanceService`'s pruning `effect()` gana una regla de defecto (PO 2026-09-16, supersede el "ninguna marcada por defecto" de EC-05): cuando la poda deja la selección vacía, marca `direct` si el conjunto ofrecible lo incluye, si no `email` si lo incluye, y si ninguno de los dos es ofrecible la deja vacía — nunca `ui`. Solo actúa cuando no queda nada válido, así que una elección deliberada del operador que aún contenga un modo válido nunca se sobrescribe.
- **EUD-233 — post-release PO polish: las casillas de entrega usan el color de marca del tenant, igual que los radio buttons.** `default-theme.scss` ya sobreescribía las variables MDC de los radio buttons (`--mdc-radio-selected-*-icon-color: var(--primary-color)`) pero nunca las equivalentes de `mat-checkbox`, así que las tres casillas del selector de entrega se quedaban con el azul neutro de Material. Añadido el bloque análogo para `.mat-mdc-checkbox .mdc-checkbox` (`--mdc-checkbox-selected-*-icon-color` + `--mdc-checkbox-selected-checkmark-color`), aplicado globalmente a cualquier `mat-checkbox` de la app.
- **EUD-233 — post-release PO polish: en la confirmación de "cerrar sin copiar" (AC-14), el botón destacado pasa a ser "Seguir aquí", no "Cerrar igualmente".** `BaseDialogData` gana `emphasizeCancel?: boolean` (opt-in, `undefined`/`false` mantiene el comportamiento de hoy byte a byte): cuando es `true`, `DialogComponent` intercambia qué botón recibe `statusColor` frente a `color="cancel"` — los `(click)` siguen ligados a `onCancel()`/`onConfirm()` sin cambios, solo se mueve el peso visual. `UncopiedArtifactCloseGuard.confirmDiscard()` es el único emisor que lo activa; el resto de diálogos que comparten `DialogComponent` no se ven afectados.
- **EUD-233 — post-release PO polish: el botón de envío de `learcredential.machine` abre el mismo diálogo de confirmación que cualquier otro tipo.** Desde que la clave privada dejó de mostrarse al operador antes de la emisión (AC-12, generación invisible), la casilla "confirmo que he copiado la clave privada" del diálogo de confirmación específico de máquina ya no tenía sentido: la clave solo aparece, si aplica, en el diálogo posterior a la emisión (AC-07/AC-13). `CredentialIssuanceComponent.onSubmit()` deja de bifurcar por tipo; `CredentialIssuanceService.openLEARCredentialMachineSubmitDialog()`, `ConditionalConfirmDialogComponent` (y su spec) y la interfaz `ConditionalConfirmDialogData` se retiran por completo — sin otro consumidor en el repositorio.

### Added
- **EUD-233 — entrega directa: tres modos de entrega combinables (`direct`, `ui`, `email`) en la misma solicitud de emisión.** El selector del formulario pasa de radio-button excluyente a tres checkboxes independientes (`selectedDeliveryModes$: ReadonlySet<DeliveryModeToken>`), podados automáticamente cuando el tipo seleccionado deja de ofrecerlos (AD-1/AD-4/AD-13). `resolveChannelOutcomes(responses, requestedModes)` sustituye a `hasChannelError()`: cada modo solicitado se resuelve a `'delivered' | 'failed' | 'missing'` de forma explícita, en vez de un booleano agregado — la base que hace posible mostrar qué canal concreto falló cuando se piden varios a la vez.
- **EUD-233 — generación invisible del par de claves del holder para los dos tipos de máquina exentos (AC-12).** El widget `KeyGeneratorComponent` que el operador manejaba a mano en el formulario (EUD-168) se retira: `IssuanceHolderKeyService` genera el par P-256 dentro del propio comando de envío, sellado por `(credentialConfigurationId, submissionId)`, y lo reparte a sus tres consumidores en un solo paso — el `did:key` al campo `mandatee.id` de la petición, la mitad pública a `HolderKeyStoreService` (la petición HTTP) y la mitad privada a `HolderPrivateKeyStore`, de la que solo se recupera tras confirmar una entrega real. Un fallo de generación se registra con un rastro de diagnóstico de cuatro campos cerrados (`event`, `credentialConfigurationId`, `submissionId`, `cause` — `HolderKeyGenerationError`, ES-09) y nunca deja un componente destruido escribiendo en un store que ya no debería tocar.
- **EUD-233 — superficie de resultado solo-Wallet con apartado de clave privada (AC-13) y el modal `direct` de un solo uso (AC-01/AC-07).** Cuando `direct` se entrega, `DirectCredentialResultDialogComponent` (nuevo) muestra la credencial firmada y, si el tipo lo exige, la clave privada, cada una en su propio campo copiable con TTL de borrado de portapapeles independiente (60 s para la clave, sin TTL para la credencial). Cuando `direct` no se declaró pero el tipo exige la clave, `CredentialOfferDialogComponent` (AS-IS desde EUD-167) se extiende en el mismo sitio con un apartado de clave por encima de su contenido Wallet, nunca como una pantalla aparte — ausencia de clave en el cliente (p. ej. recarga entre el envío y la respuesta) se resuelve con un aviso no bloqueante (AC-10.1/AC-10.2), no con un error.
- **EUD-233 — guarda de cierre sobre artefactos sin copiar (AC-14, `UncopiedArtifactCloseGuard`, nuevo, `providedIn: 'root'`).** Backdrop, Esc, el control de cierre secundario y el botón "atrás" del navegador quedan interceptados mientras quede un artefacto (`'credential' | 'privateKey'`) sin copiar, y desembocan en el diálogo de confirmación ya existente (`DialogWrapperService`, `confirmationType: 'sync'`) — nunca un diálogo nuevo. Cancelar devuelve a la superficie original intacta; confirmar cierra de verdad. Sin artefactos pendientes, cualquiera de las cuatro vías cierra directo, sin preguntar.
- **EUD-233 — lectura simétrica del catálogo del tenant, con los cuatro estados de elegibilidad ya vistos en EUD-169 aplicados también al lado de emisión.** `resolveDeliveryEligibility` distingue catálogo resuelto y abierto, campo `delivery_modes` ausente (tenant pre-EUD-169, retrocompatible), array vacío (tipo sin ningún modo elegible — se retira del selector) y catálogo ilegible, que ahora muestra un `AlertBannerComponent` (nuevo) no bloqueante en vez de fallar en silencio o bloquear el formulario.

### Changed
- **EUD-169 — el path del catálogo de credenciales deja de sugerir "solo admin".** `API_PATH.CREDENTIAL_CATALOG` pasa de `/admin/v1/credential-catalog` a `/api/v1/backoffice/credential-catalog` (`eudistack-core-issuer`, mismo backend, mismo contrato — `GET`/`PUT` sin cambios de forma ni de autorización). Renombre puro de path: el `code-review` de re-verificación de EUD-169 (hallazgo H1) señaló que `/admin` ya no describía el endpoint desde que su `GET` se abrió también al rol operador (`LEAR`) de la Story; `/api/v1/backoffice/...` recupera además la convención que ya usaba el módulo predecesor retirado (`delivery-config`).

### Removed
- **EUD-233 — `KeyGeneratorComponent` y su formulario incrustado.** Sustituido por la generación invisible del par dentro del comando de envío (`IssuanceHolderKeyService`, ver `Added` arriba): el operador ya no maneja la clave a mano en ningún tipo de máquina, la ve (si aplica) en la superficie de resultado tras el envío.

### Fixed
- **EUD-168 — code-review (PR): la JWK del holder se drenaba antes de confirmar el éxito real, y un canal fallido en un 207 contaba como envío correcto.** `withHolderKey()` leía `HolderKeyStoreService` con `take()` (destructivo) antes incluso de lanzar el POST: un fallo HTTP (400/403/5xx/timeout) dejaba el store vacío sin que `handleIssuanceFailure` lo restaurase, así que un reintento sin regenerar la clave llegaba sin `holder_key` — y si el operador sí regeneraba, la máquina quedaba con la privada de un par distinto al que finalmente se vincula la credencial. Separadamente, `hasSubmitted$.set(true)` corría para cualquier 2xx antes de comprobar `hasChannelError`, incluido un 207 con `responses[].error`: `canLeave()` quedaba `true` aunque la creación hubiera fallado parcialmente. `HolderKeyStoreService` gana `peek()` (lectura no destructiva) en lugar de `take()` (retirado); `submitCredentialPayload()` solo marca `hasSubmitted$` y vacía el store dentro de la rama que confirma éxito real, tras descartar `hasChannelError`. Un fallo HTTP o un 207 con canal fallido dejan ahora la misma clave lista para el reintento, sin necesidad de regenerarla. Tests nuevos: retry tras fallo HTTP conservando `holder_key`, retry tras 207 conservando la clave, y `hasSubmitted$() === false` en ambos casos.
- **EUD-168 — code-review: `generateKeys()` podía escribir en un formulario y un store ya destruidos.** Tras el `await generateP256()` no había guarda de destrucción: un Generate → Cancel mientras WebCrypto aún resolvía dejaba que la continuación llamase `patchValue()`/`holderKeyStore.set()` sobre un componente ya destruido, reabriendo -- en una ventana de carrera estrecha -- lo que `ngOnDestroy` ya cerraba (TD-04 en `tech-debt.md`): una JWK pública de un par cuya privada nadie llegó a ver quedando en el store (`providedIn: 'root'`, sobrevive al componente) para una emisión posterior. `KeyGeneratorComponent` gana un flag `destroyed`, marcado al inicio de `ngOnDestroy`, comprobado tras el `await` antes de tocar el form o el store.

## [3.7.0] - 2026-09-07

### Fixed
- **BREAKING — issuance response reading adapted to the backend's new `responses[]` envelope (EUD-167 D-5/D-6).** `eudistack-core-issuer` replaced its flat `signed_credential`/`credential_offer_uri` issuance response fields with a nested `responses[]` array (commit `4ab3600b`); the old top-level `credential_offer_uri` field this app read no longer exists on the wire, so this was required to keep the QR-offer dialog working, not an optional enhancement. `IssuanceResponseDto` gains `IssuanceChannel`/`IssuanceChannelBody`/`IssuanceChannelError`/`IssuanceChannelResponse`. `CredentialIssuanceService.submitCredentialPayload()` now reads the offer URI out of `responses[].body.credential_offer_uri` (same semantics as before: only the `ui` channel ever carries one) and, defensively, treats any channel-level `error` as a failure even on a 2xx/207 response — Angular's `HttpClient` never routes a `207 Multi-Status` to `catchError`, so a mixed outcome has to be read from the body on the success path. Not yet reachable from the form (one delivery mode per request today), but closes the gap `docs/_shared/reference/tech-debt-register.md` `TDG-1` (`eudistack-platform-dev`) flagged: a future multi-mode submission must not silently render a partial failure as success. *(Code-review N2, same day: reconciled a stray comment that contradicted this — no functional change, the `.find()` over all channels already handled `email`'s absent `body` correctly.)*

- **EUD-168 — `displayedKeys$` didn't type-check against the machine-credential key state, and hid an already-generated private key once a sibling field was set on its own.** `KeyGeneratorService.displayedKeys$` was typed `Signal<Record<string, string> | undefined>`, incompatible with `KeyState.desmosPublicJwk` (a structured JWK, not a string) once that field was added — a `TS2322` that failed `key-generator.component.spec.ts` to compile. New `DisplayedKeyState` narrows the signal to just the text fields the template renders, keeping the JWK out of it entirely. Separately, the computed's truthiness check on the private-key string hid it once `desmosDidKeyValue` was set without a private key alongside it (an empty string is falsy) — it now always returns the current value, whatever it is; what's worth rendering is the template's own per-row check, not this signal's.

### Changed

- **EUD-168 — la credencial de máquina envía su `holder_key` desde el formulario**: los tipos `learcredential.machine.*` toman su `cnf` del cuerpo de la petición de emisión, en **todos** los modos de entrega (excepción acotada AD-8): retirado `proof_types_supported` de su esquema, ningún key proof llega tampoco por el flujo de Wallet. Sin este cambio esos tipos dejaban de poder emitirse desde el portal — el Issuer respondía `400 invalid_holder_key` incluso en modo `ui`.
  - El formulario **ya generaba** el par P-256 (`KeyGeneratorComponent`, incrustado como campo del esquema de máquina) y ya mostraba la clave privada al operador. Lo que faltaba era la mitad pública: `KeyState` gana `desmosPublicJwk` y `generateP256()` la exporta del mismo `CryptoKeyPair`, de modo que las tres representaciones no pueden discrepar.
  - `HolderKeyStoreService` (root) traslada **solo la mitad pública** del widget a la petición. `KeyGeneratorService` sigue provisto en el componente a propósito —su estado muere con el formulario, que es el ciclo de vida correcto para una clave privada— y el componente no puede inyectar `CredentialIssuanceService` sin cerrar un ciclo de imports. El store se vacía al leerse: una clave olvidada ahí vincularía la siguiente credencial emitida a la clave de la anterior, sin que nada lo revelara.
  - La exención se reconoce por **familia** (`learcredential.machine.sd.`, `learcredential.machine.w3c.`), igual que en el backend, así que un cambio de versión no exige tocar código en ninguno de los dos repositorios. Nada valida en build que ambas listas coincidan: el test que fija los prefijos es la única defensa contra la divergencia.
  - **Ciclo de vida de la mitad privada (`/code-review`, cierra `tech-debt.md` TD-04)**: `KeyGeneratorComponent.ngOnDestroy` vacía ahora el estado de `KeyGeneratorService` (nuevo `clearState()`) y programa el borrado del portapapeles a los ≤60 s de cada copia (temporizador independiente del de feedback visual, reiniciado en cada copia en vez de acumularse). Una primera versión de este cierre **cancelaba** el borrado pendiente al destruir el componente en vez de ejecutarlo — el caso dominante (copiar la clave y cerrar el formulario para pegarla en la máquina) dejaba la clave en el portapapeles indefinidamente; ahora se ejecuta de inmediato. `ngOnDestroy` también vacía `HolderKeyStoreService`, para que un formulario abandonado sin llegar a enviarse no deje una JWK pública vinculable a la siguiente emisión.

- **EUD-168 — los modos de entrega ofrecidos se derivan del esquema publicado**: `deliveryOptions` deja de ser la constante `DELIVERY_OPTIONS` y pasa a ser un `computed()` sobre la configuración seleccionada, filtrado por `resolveOfferableDeliveryOptions` (`core/helpers/delivery-eligibility.ts`). La señal es `proof_types_supported` de la Credential Issuer Metadata, el mismo campo con el que decide el Issuer (ADR-110): un tipo vinculado a una clave del holder no puede entregarse sin wallet, y el formulario no debe ofrecer lo que la emisión rechazaría.
  - **Sin cambio visible hoy.** `DELIVERY_OPTIONS` sólo contiene modos de wallet (`email`, `ui`), que son siempre elegibles para cualquier tipo, así que el filtro no descarta nada. La costura existe para que añadir el modo directo (EUD-233) no lo ofrezca en silencio para todos los tipos, que es la regresión que esta Story cierra en el backend.
  - `CredentialIssuerMetadataService.requiresHolderBinding(configId)` expone la misma respuesta sobre las configuraciones ya cargadas. Una configuración desconocida responde `false`: la ausencia de metadata no es evidencia de vinculación, y la emisión valida la regla en servidor de todos modos.
  - `'direct'` **no** se añade a la unión `DeliveryMode`: el formulario no puede ofrecerlo ni el DTO de respuesta sabe representar la credencial firmada que devuelve. Esa superficie es alcance de EUD-233, junto con la guarda de reinicio de `selectedDelivery$` cuando un modo elegido deja de ofrecerse — hoy inalcanzable, porque ningún modo puede dejar de estar disponible.

- **EUD-38 — allowlist de licencias unificada**: `.github/license-policy.json` es ahora la transcripción íntegra de `conv-quality-security-gates.md` §16.1, idéntica en los trece repositorios con gate. Añade `LGPL-2.1-only`, la grafía SPDX vigente del mismo permiso que `LGPL-2.1`, que ya estaba admitido: `logback` 1.5.34 la declara así y el gate la bloqueaba por la grafía, no por la licencia.

### Added

- **CI — control de composición de software (SCA)**
  - **Trivy** añadido a `pr.yml`: escaneo `fs` de la raíz del repositorio (lee `package-lock.json`), severidad `HIGH,CRITICAL`, con caché de la base de vulnerabilidades, informe JSON como artefacto y `config/trivy/.trivyignore` para riesgos aceptados documentados. El parser npm de Trivy omite las dependencias de desarrollo por defecto, así que el escaneo refleja lo que llega al navegador.
  - **`exit-code: 0` de forma deliberada:** entra como línea base, todavía no como puerta. El árbol de dependencias de producción arrastra advisories HIGH en `@angular/common`, `@angular/core` y `@angular/compiler`. Un bump de patch a `19.2.25` (última 19.x publicada) cierra CVE-2026-50170 y CVE-2026-50171; las seis restantes (CVE-2026-54266, 54267, 54268, 68945 y 69151) solo tienen fix en `20.3.25+`, `21.2.17+` o `22.x`, así que limpiar el árbol exige la subida de major de Angular. Se girará a `1` cuando esa subida aterrice o cuando los riesgos aceptados queden listados en `.trivyignore`.
  - **SBOM CycloneDX** (`@cyclonedx/cyclonedx-npm@6.0.1`, spec 1.6, solo dependencias de producción) generado en `ci-cd.yml`, publicado como artefacto con 90 días de retención y adjuntado al GitHub Release como `sbom.cdx.json`.
  - **Dependabot**: configuración de actualizaciones para `npm` y `github-actions`. Tener las alertas activadas no basta — sin fichero de configuración el grafo de dependencias no estaba produciendo alertas en este repositorio.
  - `config/trivy/**` añadido al `paths-ignore` de `ci-cd.yml`: cambiar la lista de exclusiones es un cambio de política, no un despliegue.


### Fixed
- **El logout OIDC ya no deja al usuario en una pantalla inconsistente cuando el Verifier rechaza la solicitud.** Tras un `id_token_hint` caducado (p. ej. sesión inactiva largo tiempo), el Verifier ahora redirige a `<loginPageUri>?error=session_expired` en vez de exponer su JSON de error. `AuthService.checkAuth$()` detecta ese parámetro al aterrizar, limpia el estado de sesión local (`sessionStorage`, incluidos los artefactos PKCE/token de `angular-auth-oidc-client`) y muestra un diálogo guiando a reiniciar sesión — sin disparar el reintento silencioso de SSO, que habría vuelto a autenticar al usuario justo después de haber pedido cerrar sesión. Se extrajo `resetLocalAuthState()` a partir del bloque que antes solo vivía en el fallback de error de `logout()`, reutilizado ahora también aquí.
- **El botón de revocación vuelve a aparecer en las credenciales `dc+sd-jwt`.** `credentialStatusHasRevokeCredentialButton` era una lista blanca de `['BitstringStatusListEntry']`, añadida para ocultar la acción en las credenciales heredadas de DOME con `PlainListEntity`, que no tienen índice en ninguna lista de estado y hacen fallar el endpoint de revocación. Una credencial SD-JWT no lleva un `credentialStatus` de W3C: el emisor le escribe `status.status_list: { uri, idx }` (IETF Token Status List), que `LEARCredentialDataNormalizer` traduce al sobre unificado con `type: 'TokenStatusListEntry'` — fuera de la lista blanca, así que `showRevokeCredentialButton$` era `false` para toda credencial SD-JWT aunque estuviera `VALID`. El fallo quedó latente hasta que el emisor pasó a derivar el formato del perfil en lugar de la fila de emisión (EUD-215): antes, las filas con `credential_format` obsoleto bajaban por la rama W3C y la acción se veía. Ahora es una lista negra de `PlainListEntity` — la intención original —, de modo que cualquier mecanismo de estado futuro es revocable salvo prueba en contra. La revocación en sí no distingue formato: el emisor resuelve el índice por `issuanceId` sobre la misma tabla `status_list_index` para ambos. `CredentialStatusType` incluye ahora `'TokenStatusListEntry'`; el normalizador lo escribía sobre `any`, así que TypeScript nunca vio la incoherencia. Cubierto con el caso `TokenStatusListEntry` en los tests del helper y del servicio de detalles, y con el mapeo `status.status_list` → `credentialStatus` en los del normalizador, que no tenía cobertura.
- **Home Wallet links** - Show the correct Wallet link using the resolved URL from `TenantService`.
- **The issuance screen no longer shows the "no forms enabled" message while its catalogue is still loading.** `CredentialIssuanceService`'s constructor starts two loads — the tenant's issuance UI policy and the issuer metadata — and had no state for "not answered yet": until both settle the type list is empty and neither `loadFailed()` is raised, so the selector's else-branch rendered **EC-01** ("there are no credential forms enabled for your organization, contact your tenant administrator") for the length of the metadata round trip, announced it through `aria-live`, and only then swapped it for the selector. `loadMetadata()` is not memoized, so this was the guaranteed behaviour of every first visit, not an occasional race. New `isLoadingCatalog$` — seeded `true`, cleared in the `forkJoin`'s `finalize()` so that a stream failure could never leave a spinner running in place of the empty state it replaces — drives a third template branch: spinner + `credentialIssuance.loadingCatalog` (`ca`/`en`/`es`; `fi.json` has no `credentialIssuance` section). The branches test the type list **before** the flag, because `CredentialIssuerMetadataService` holds its configurations for the whole session: a later visit re-runs the load with a catalogue already in hand and must keep the selector on screen rather than blink back through the spinner. EC-01 and EC-04 are untouched once the loads settle. Covered by three service tests (in flight, settled, both loads failed) and two component tests; the policy load in `credential-issuance.service.spec.ts` is now a promise the test releases itself, since an already-resolved one settled the `forkJoin` between `beforeEach` and the test body and left no in-flight window to assert on.
- **`ServeErrorInterceptor` no longer opens an error dialog for a failed static asset.** Requests whose path matches `(^|/)assets/` are logged and rethrown, like the IAM endpoint already was. Every asset the app fetches — `theme.json`, the i18n bundles, `custom-domain.json`, and now `issuance-ui.json` — is read by code that owns a fallback for its absence, so the failure is already handled where it means something. Surfacing it globally put a bare "not found" in front of the user on **every page load**, including home and the post-login landing, while the screen behind it worked; an unpublished `issuance-ui.json` made that visible. API paths are unaffected: the match is on segment boundaries, so `/admin/v1/credential-assets` still raises the dialog.
- **`ServeErrorInterceptor` deja de abrir el diálogo de error bloqueante para el catálogo de credenciales.** Las respuestas de `issuer/admin/v1/credential-catalog` (cualquier código, incluido un `200` inesperado con HTML) se registran y se relanzan en silencio, igual que ya ocurría con los assets estáticos y el endpoint de IAM. La pantalla de catálogo (`CredentialCatalogComponent`, EUD-72) ya renderiza sus propios estados de error — forbidden, no-configurado, genérico con reintento — para cada forma de fallo de este endpoint; el diálogo global se superponía a esa pantalla y ocultaba su acción "Reintentar", convirtiendo un error recuperable en un callejón sin salida con solo "Cerrar". La detección de ruta (`isCredentialCatalogEndpoint`) respeta límites de segmento, así que una ruta que solo termine con un sufijo parecido (p. ej. `/issuer/api/v1/not-credential-catalog`) sigue mostrando el diálogo. Cubierto con casos para ruta relativa, absoluta y URL completa, y para el `200`-con-HTML que producía la ausencia de la ruta `/issuer/admin/*` en CloudFront — corregida en paralelo en `eudistack-platform-iac`.

### Removed

- **`core/helpers/pinned-issuable-versions.ts` (hardcoded issuance version floor)**
  - Its job — "never offer a superseded version of a lineage, whatever the metadata declares" — was a global map in code, needed because `credential_configurations_supported` mixes the read catalogue (superseded versions the details screen needs to resolve already-issued credentials) with the issuance catalogue. With the per-tenant policy document deciding which lineages get a form, and the issuer guaranteeing that a lineage a tenant can still issue always carries its current version, the relative rule (`keepLatestCredentialConfigurations`) is enough on its own. This is the one-step removal the file's own header described.
  - `ISSUANCE_CREDENTIAL_TYPES_ARRAY` **stays**: it is not tenant policy but the declaration of what this build can draw a form for, and it is the source of the `IssuanceCredentialType` union. A new `schema-providers-parity.spec.ts` asserts that the providers registered in `main.ts` match it exactly, so the two cannot drift — a registered-but-unlisted type would never be offered, and a listed-but-unregistered one would throw in `IssuanceSchemaBuilder.getBuilder()` the moment an Operator selected it.

### Added

- **EUD-220 — SBOM CycloneDX and License Gate**: Added CycloneDX 1.6 SBOM generation (`npm run sbom`), CI license compliance gate (`license-gate.yml`), and automated SBOM asset attachment to GitHub Releases. The evaluator is vendored at `.github/scripts/license-gate.mjs` with its own `node --test` suite, which the gate workflow runs before evaluating anything: this repository verifies itself without depending on any other one. Free-text upstream license names resolve through a reviewed SPDX equivalence table instead of piling up as expiring exceptions, and the `CODEOWNERS` rules that protect the policy, the exception register and the evaluator sit at the END of the file, because GitHub applies the last matching pattern.

### Changed

- **EUD-221 — `@ngx-translate/http-loader` aligned to `16.0.1`**: was pinned to `^8.0.0`, resolving `8.0.0`, which publishes `"SEE LICENSE IN LICENSE"` instead of a machine-readable SPDX identifier (SPDX License List / SPDX License Expressions), an auditability gap under NIS2 Art. 21.2(d) and CRA Annex I Part II. `16.0.1` declares `MIT` explicitly and is already the version used by `eudistack-mfe-login`/`eudistack-cgcom-mfe-issuance-portal`, same loader instantiation signature. No application code change, no observable behavior change.

### Added

- **Per-tenant issuance UI policy, published as configuration**
  - **What it fixes.** Which credentials the issuance form offers was decided by the issuer metadata (already tenant-scoped) *and* by hardcoded lists in the front end. The UI legitimately offers a **narrower** set than the API — some credentials are meant to be issued through the API only — but that narrowing is a UI concern: it must not be hardcoded, must not be pushed into the issuer's credential profiles (the backend has no business knowing what this UI can draw), and cannot live in `environment.ts`, since one environment serves many tenants with different answers.
  - **Source.** New document `/assets/tenants/issuance-ui.json`, published by `eudistack-platform-assets` (`s3 sync tenants/` + CloudFront invalidation, `max-age=300`) on the same shared per-tenant prefix `custom-domain.json` already uses — so a change is a PR to that repo, not a redeploy of this MFE. Shape: a `default` block plus per-tenant overrides, each carrying `allowedCredentials`. Centralised rather than one file per tenant folder because the list is near-identical across tenants, `platform`/`sandbox` have no folder at all, and a tenant with no entry must fall back to the default instead of 404ing.
  - **Swappable source by construction.** `core/services/issuance-ui-policy.loader.ts` is the only file in the feature that imports `HttpClient`; it exports a single function whose signature is expressed in domain terms (`(http, tenant) => Observable<IssuanceUiPolicy | null>`). Moving the policy to a per-tenant `theme.json` (once EUD-217 migrates branding) or to an issuer endpoint is a rewrite of that one file — no injection token, no adapter hierarchy, and no change to the domain, the service, its consumers or their tests.
  - **Entries are lineages, matched by equality.** An entry is `<type>.<format-family>` (`learcredential.employee.w3c`), i.e. a configuration id minus its trailing version. The format is part of the identity, so allowing a type in one format says nothing about the others, and a bare type matches nothing. **TEMPORARY, and documented as such in `issuance-ui-policy.model.ts`:** entries carry no version because `keepLatestCredentialConfigurations` picks the newest the metadata declares, which is only right while the issuer always declares the current version of anything a tenant can still issue. If that guarantee ever breaks, the fix is a version floor in the document (the pinned-versions algorithm, fed per tenant from configuration), not a new hardcoded map.
  - **It only ever narrows.** The filter is applied inside `CredentialIssuerMetadataService.latestConfigurations`, before the newest-of-lineage rule, so it feeds both `getIssuableCredentialTypes()` and `findConfigurationsForType()` from one place. A configuration the issuer did not advertise cannot be added back by the document, and `getConfigurationById()` still resolves everything the metadata carried, so credentials already issued under a withheld lineage keep rendering on the details screen.
  - **Warmed up at bootstrap, awaited only where it matters.** `main.ts` starts `IssuanceUiPolicyService.load()` after `TenantService.resolve()` (it needs `tenant()`) but does **not** await it, so the fetch rides along with the theme without putting a retrying, fail-closed request in front of the first paint. `CredentialIssuanceService` — the only consumer — awaits the same memoized promise alongside `loadMetadata()`. A tenant whose policy is unreachable therefore reaches its issued credentials with no delay at all: listing and reading them go through `getConfigurationById()` / `getAllConfigurations()`, which read the metadata untouched by the policy. Only starting a new issuance is affected. There is no background retry re-applying a late answer once resolved — a selector that changes under the user's pointer is worse than a deterministic one (EUD-217 AD-4/EC-03).
  - **Fail-closed, with retries.** Unreachable after retries, timed out, malformed, or with nothing to say about the tenant all end at the same empty `DEFAULT_ISSUANCE_UI_POLICY` **and** raise `loadFailed()`: nothing is offered, and `CredentialIssuanceService.isCatalogUnavailable$` turns that into the existing "catalogue unavailable" message rather than a bare empty selector (component, template and i18n unchanged). Because that outcome costs a tenant its whole issuance screen for the session, the loader retries twice with a 300/600 ms backoff over a per-attempt 800 ms budget (~3.3 s worst case, mirroring `TenantService`'s handling of `custom-domain.json`). An `allowedCredentials: []` the document actually declares is a valid policy, not a failure, and keeps the "no types enabled" message.
  - **Tests.** `issuance-ui-policy.spec.ts` (tenant entry over default, explicit empty list as a real policy, declared-but-all-invalid as a broken document, lineage equality against prefixes and unversioned ids), `issuance-ui-policy.loader.spec.ts` (URL, retry recovery and exhaustion, per-attempt budget), `issuance-ui-policy.service.spec.ts` (memoisation, no re-fetch, every failure path landing on the same fail-closed outcome, never rejecting), plus new blocks in `credential-issuer-metadata.service.spec.ts` (narrowing per lineage, per format family, empty policy, intersection never a union, ids still resolvable) and `credential-issuance.service.spec.ts` (policy failure surfaces as EC-04).
  - **Not changed:** the catalogue screen and its hardcoded `credential-type-visibility.ts` — a separate concern tracked on its own.

- **EUD-226 — Gestionar el contacto de la organización para notificaciones del ciclo de vida (US-07)**
  - **Organization contact form (FR-19, AC-01, AC-02)**: New `/organization-contact` route with `OrganizationContactComponent`. Displays a reactive form with email input (required, validated with `Validators.email`), a Save button, and success/error feedback. Loads existing contact on mount; shows empty field if no contact exists (EC-01). Validation errors block submit (ES-01). On successful update, displays success message; on error, displays error message without losing form state (ES-04, ES-05).
  - **API integration (FR-17)**: `OrganizationContactService` with `fetchContact(orgId): Observable<OrganizationContact>` (GET `{serverUrl}/api/v1/organizations/{id}/contact`) and `updateContact(orgId, email): Observable<void>` (PUT, same path). Handles 400/403/404/5xx errors and timeouts (ES-04, ES-05). The URL is built from `TenantService.serverUrl` + a new `API_PATH.ORGANIZATIONS` entry, not a hardcoded relative path: the OIDC config's `secureRoutes: [serverUrl]` is what `AuthInterceptor` matches to attach the Bearer, so a relative URL would 401 once the tenant feature flag is enabled — same reasoning already documented on `CredentialCatalogService`.
  - **Authorization guard (AC-03, AC-04)**: `organizationContactGuard` now delegates to `PoliciesService.checkOrganizationContactPolicy()`, the same async pattern as `settingsGuard`/`checkSettingsPolicy()` — it awaits `authCheckComplete$` then `AuthService.resolveRole$()` before evaluating `canAccessOrganizationContact()`/`canWriteOrganizationContact()`, and denies through the shared "Access Denied" dialog + redirect. Fixes a race where a synchronous read of those predicates (their previous shape) would deny any caller who navigated or reloaded directly into `/organization-contact` before `GET /api/v1/me` answered — `AuthService`'s own `resolveRole$()` doc already warned guards must not read `roleType()`-derived predicates synchronously for exactly this reason. `NavbarComponent.canSeeOrganizationContact` was unaffected (a reactive `computed()`, not a one-time guard read).
  - **`orgId` wired to the real session (closes prior known limitation)**: `OrganizationContactComponent` now reads `AuthService.organizationIdentifier()` instead of the `'placeholder-org-id'` stub — populated by the same `GET /api/v1/me` round trip the guard already waits on, so it is resolved by the time the route activates.
  - **Subscription teardown**: `OrganizationContactComponent`'s two HTTP subscriptions now use `takeUntilDestroyed(DestroyRef)`, so a load/save response arriving after the component is destroyed no longer touches component state.
  - **Model**: `OrganizationContact { email: string | null }` interface in `core/models/entity/organization-contact.ts`.
  - **i18n (AC-01, AC-02, EC-01, ES-01)**: Added keys in `es.json`, `en.json`, `fi.json` for page title, email label, save button, success/error messages, and menu entry. Finnish (`fi.json`) translations for PRH Finland tenant. `fi.json` only carries this Story's keys (18 of the ~404 keys `en.json`/`es.json` have) — `fi` is not yet registered in any active locale selector, so this is latent, not a rendering bug today; revisit before `fi` is ever offered as a selectable locale.
  - **Tests**: Service, component, guard, and navbar unit tests, all passing under Jest (82/82 suites, 1065/1065 tests, 88.1% coverage). `organization-contact.guard.spec.ts` now tests delegation only (mirroring `accessLevel.guard.spec.ts`); the real policy logic (feature-disabled deny, Caso A deny, Caso B/C allow, role-resolution ordering) is covered in `policies.service.spec.ts` under `checkOrganizationContactPolicy`. `organization-contact.service.spec.ts`'s four error-path tests (`fetchContact`/`updateContact` × 5xx/timeout) were false-positive: an `expect()` thrown inside a bare `subscribe({ error: ... })` callback never reaches Jest, so they passed regardless of the assertion. Rewritten with `done`/try-catch, and the timeout assertion corrected — Angular's `HttpClient` has no `timeout()` operator here, so a connection-level failure surfaces as a status-0 `HttpErrorResponse`, never a `TimeoutError`.
  - **Status:** `/code-review EUD-226` (2026-08-18) returned **APPROVED** for this Story's scope (tender/demo deliverable). The backend authorization decision logic (Caso A / cross-org denial) is correct against a legitimately-issued token, but `eudistack-enterprise-issuer` has no signature-verified JWT infrastructure yet — a pre-existing platform gap out of scope for this Story. **`features.organization_contact.enabled` must stay `false` in every environment until that platform gap is closed.** See `docs/EUD-5-gestion-ciclo-vida-portal/EUD-226/quality-report.md` and `tech-debt.md` TD-4.
  - **Deferred from GitHub PR review, tracked not fixed**: (1) `organizationContactGuard` denies via `router.navigate()` + `false` (through `PoliciesService.denyAndRedirect()`) rather than returning a `UrlTree` — matches the existing `checkSettingsPolicy()`/`checkOnboardingPolicy()` pattern, so changing it is a cross-cutting change to all three policy-backed guards, not something to do inside this Story alone. (2) The form uses plain HTML inputs/buttons instead of Angular Material (`mat-form-field`, `matInput`, `mat-error`) like the rest of the MFE — a UX/visual-consistency change deferred to design review, not a functional defect.

- **EUD-72 — Credential catalogue settings screen (US-02)**
  - **Screen and route.** New `/settings/catalog` lazy route with `CredentialCatalogComponent`: one `mat-slide-toggle` per credential type of the tenant's registry, a "Save changes" button pinned below a scrolling list, and skeleton / load-error / forbidden / not-configured / save-error states (AC-01, AC-02). `/settings` now redirects to `catalog` — without it the sidenav rendered over an empty content pane (§8 O-4).
  - **API.** `CredentialCatalogService` (`getCatalog()` / `updateCatalog(ids)`) against `GET|PUT /admin/v1/credential-catalog`, replace-all semantics; `API_PATH.CREDENTIAL_CATALOG` added. The URL is built from `TenantService.serverUrl` — not `environment.server_url` — because `AuthInterceptor` only attaches the Bearer to URLs matching the OIDC `secureRoutes`, whose value is that same `serverUrl`. No tenant header is sent: the Issuer resolves the tenant from the request host.
  - **Models.** `catalog.models.ts`: `CredentialCatalogEntry` / `UpdateCredentialCatalogRequest` mirroring the backend DTOs, plus `CredentialCatalogRow` (an entry decorated with the format family and version read off its id) and `FORMAT_FAMILY_LABEL_KEYS`. The format label keys are reused from `credentialIssuance.format.*` so the same product name ("W3C VC Data Model v2.0", "SD-JWT VC") reads identically on both screens; an unmapped token is rendered raw rather than dropped.
  - **Authorization inside the screen.** Read from `AuthService.roleType()` (resolved by `GET /api/v1/me`) rather than inferred from the guard: the sidenav entry is hidden from a LEAR (the API answers 403 on both verbs), and the platform-tenant SysAdmin (`SYSADMIN_READONLY`) gets the screen read-only — toggles disabled, no Save — matching the backend, which lets that role read but not write. A 403 still renders a dedicated state as defence in depth. `loadError` and `saveError` are separate signals so a failed `PUT` keeps the edited list on screen instead of discarding the admin's changes.
  - **Save reloads the list.** A successful `PUT` is followed by a fresh `GET`: the response never echoes the stored set, and the backend does not always persist exactly what was sent, so re-reading is the only way for the screen to show reality. A `persisted` flag tells a failed `PUT` (keep the edited toggles, show `saveError`) apart from a failed reload (fall back to the retryable load-error state, never claim the save failed).
  - **EC-01 — an empty selection is allowed, and means nothing can be issued.** Switching every toggle off sends an empty set. That is a legitimate configuration, not an error: its only consequence is that the tenant can no longer issue any credential type. A `role="alert"` warning next to the button states that consequence instead of blocking the save. Emptiness is measured on the full registry, not on the visible rows: a superseded version left enabled keeps the payload non-empty, so warning on the visible rows would announce a loss of issuance that is not actually happening.
  - **Only the newest version of each credential type is offered.** New `core/helpers/credential-configuration-id.ts` reads the `<type>.<format-family>.<version>` grammar of issuer configuration ids (`parseCredentialConfigurationId`, `keepLatestCredentialConfigurations`, `keepLatestCredentialConfigurationIds`). Versioning is per *lineage* — type **plus** format — so `learcredential.employee.w3c.2` supersedes `...w3c.1` but never `...sd.1`; the format is part of the identity of the thing being versioned. Unversioned ids are dropped rather than passed through, relative order is preserved, and ties keep the first occurrence. Placed in `core/` because the issuance form's type selector is the next consumer, so both screens agree on "newest" by construction. `features/credential-details/legacy/legacy-credential-support.ts` deliberately keeps its own parser: it is documented as temporary/removable-in-one-step and applies a different policy (unversioned ids compete as version 0). **Technical debt:** the client should not have to infer this — the Issuer should
  return legacy and still-issuable configurations already distinguished (a
  `deprecated`/`issuable` flag per entry) rather than leaving the UI to derive it
  from the id convention.
  - **Per-tenant credential-type visibility.** New `core/helpers/credential-type-visibility.ts` hides types that belong to one organisation from the others' screens (`doctorid` → CGCOM, `gx.labelcredential` and `learcredential.machine` → DOME); `sandbox` and `platform` see the whole registry. Matching is on segment boundaries, so a future `doctoridentity.w3c.1` is not caught by the `doctorid` rule; restrictions are opt-in (an unlisted type is visible everywhere) so a new type is never invisible the day it ships; an empty or unresolved tenant sees only unrestricted types. This is presentation only — the issuer decides what a tenant may actually issue. **Technical debt:** the allowlist is hardcoded in the front end and must move to configuration (served by the Issuer per tenant); tracked for its own ticket.
  - **Both filters are presentation only.** `entries()` keeps the registry as the backend returned it and the `PUT` is built from it, so a hidden row (restricted type or superseded version) carries its stored state through untouched — under replace-all semantics, omitting it would turn "this row is hidden" into "this row is now disabled". `visibleEntries` tracks the tenant signal as well as `entries`, so a late tenant resolution re-filters instead of leaving a restricted row on screen. Emptiness is judged *after* filtering: a registry with nothing renderable hits the same "no credential type found" dead end as the 404. Preserving a superseded version's stored state is not only about replace-all: the backend returns legacy and current configurations indiscriminately, and the front end still needs the legacy ones to know how to render the fields of credentials already issued under them — so disabling one as a side effect of hiding it could break the details view of existing credentials, not just future issuance.
  - **Row layout.** Each row shows display name · format · version badge on one line, with the name ellipsised and the toggle never shrinking. `displayName` alone is ambiguous — two formats of the same type share it — so the toggle's accessible name carries name, format and version (`catalog.toggle-aria`, `catalog.version`), resolved once in the template so badge and accessible name cannot diverge.
  - **Unsaved changes.** New shared `UnsavedChangesService` + `guardUnloadWhileUnsaved()` (`shared/services/unsaved-changes.service.ts`), extracted from `CredentialIssuanceService` so the issuance form and the catalog challenge in-app navigation and browser unloads identically; each screen still owns *what counts as a change*. The catalog route gained `canDeactivate: [canDeactivateGuard]` — toggles live in memory until the `PUT` succeeds. `confirm()` rather than a `MatDialog` because `canDeactivate` must answer synchronously; the `beforeunload` handler only calls `preventDefault()`, since browsers suppress `confirm()` there and ignore custom messages.
  - **Settings shell.** The "Schemes" and "Trust Framework" sidenav links were removed: neither section exists — schemes reused the issuance form as a placeholder and Trust Framework navigated out of Settings to `/organization/credentials`. `.settings__container` now has a *definite* `height: 90dvh` (with a `90vh` fallback) instead of `min-height`: Material styles `mat-drawer-content` as `height: 100%; overflow: auto`, and a percentage against an auto-height parent resolves back to auto, so the whole chain collapsed to content height and the catalog's save button ended up below the fold. `:host { display: block }` removes the stray line-height gap under the sidenav container.
  - **i18n.** `catalog.*` and `sidenav.catalog` added in `es`, `en` and `ca`, later extended with `catalog.version`, `catalog.error.not-configured.*` and a shared `unsavedChanges.leaveAlert`; `catalog.description`, `catalog.empty-set-warning` and `catalog.toggle-aria` reworded to match the empty-selection warning and the format/version row.
  - **Tests.** `credential-catalog.service.spec.ts` (GET/PUT payloads, URL from `TenantService`, 400/403/500 propagation) and `credential-catalog.component.spec.ts` (toggle rendering and accessible names, save-button enablement, EC-01 warning and blocked save, load / forbidden / not-configured / save-error states, retry, read-only SysAdmin, reload-after-save paths, version and per-tenant filtering, unsaved-changes prompt). New `credential-configuration-id.spec.ts` and `credential-type-visibility.spec.ts` for the helpers, and a new `settings.routes.spec.ts` for the default redirect and the `canDeactivate` wiring. `settings.component.spec.ts` covers nav-link visibility per role.

### Changed

- **EUD-72 — `/settings` is gated by role, not by a TMF power**
  - `PoliciesService.checkSettingsPolicy()` no longer requires `hasPower('CredentialIssuer','Configure')`. It awaits the backend's verdict via `AuthService.resolveRole$()` (`GET /api/v1/me`) and admits any non-LEAR role, with `isSysAdmin()` kept as a token-based fallback for when `/me` fails. The Issuer resolves administrators from `Onboarding/Execute` + `admin_organization_id` (TenantAdmin) or `System/Administration` (SysAdmin) and **never reads `CredentialIssuer/Configure`**, so the old check locked genuine tenant admins out of Settings — and therefore out of the catalogue — while letting a LEAR holding the unused power through to a screen the API answers with 403 (§2.3/§7.2).
  - `navbar.component.ts`: the Settings menu entry now uses `canSeeSettings = roleType() !== LEAR`, the same predicate as the guard and `SettingsComponent.canSeeCatalog`, so menu, guard and API finally agree. The previously documented discrepancy (entry stricter than the guard, gated on a power the API ignores) is gone. The entry appears one round trip after login, which is invisible in practice since it lives inside a click-triggered `mat-menu`.
  - `AuthService`: `roleType` became a `computed` over a new writable `resolvedRole` signal, which is `null` until `/me` answers — a state that must stay distinguishable from LEAR, because guards running at navigation time would otherwise deny every administrator who arrives first. `resolveRole$()` exposes that verdict as a one-shot observable, triggering the fetch if nothing has and deduping against an in-flight call; a failed `/me` still *resolves* (to LEAR) so navigation never hangs. Logout resets it to `null`, not to LEAR, so a second login in the same tab re-asks the backend. Note the asymmetry documented in the code: deny-if-not-admin predicates (`roleType() !== LEAR`) fail safe while unresolved, deny-if-read-only ones (`!== SYSADMIN_READONLY`) read as permissive — new screens needing that distinction must read `resolvedRole()` and handle `null`.
  - `PoliciesService`: the denial path (dialog → optional logout → redirect → `false`) was extracted into `denyAndRedirect()`, shared by the onboarding and settings policies.
  - Tests: `auth.service.spec.ts` and `policies.service.spec.ts` cover `resolveRole$()` (dedup, failure-resolves-to-LEAR, reset on logout) and the role-based settings gate; `navbar.component.spec.ts` covers the Settings entry per role. Because `resolvedRole$` is `toObservable`-backed and therefore effect-driven, specs must await a tick rather than expect a synchronous value.

### Added - 04-08-2026

- **EUD-71 — Select form and issue credential (issuer's default form)**: the Credential Manager issuance screen already existed end-to-end; this Story closes three conformance gaps against the SRS without building any new endpoint.
  - **AD-1 — Catalog of forms without hardcoding (FR-01/FR-04)**: removed `CredentialIssuanceService.resolveCredentialTypesByTenant()` (special-cased `KPMG` + static `ISSUANCE_CREDENTIAL_TYPES_ARRAY` as source, with its `TODO` to remove the hardcoding). `CredentialIssuerMetadataService.getIssuableCredentialTypes()` now derives the issuable-type list from `credential_configurations_supported` (metadata already tenant-filtered on the backend). `CredentialIssuanceService.credentialTypesArr$`/`isCatalogUnavailable$` are reactive signals that distinguish "tenant with no forms enabled" from "catalog unavailable" (new `hasMetadataLoadFailed()`), always fail-closed — with no metadata, the selector stays empty and never falls back to a hardcoded list. `CredentialIssuanceComponent` adds an accessible empty state (`role="status"`, `aria-live="polite"`).
  - **AD-2 — Form fields derived from the credential definition (FR-10/FR-02)**: new `claims-to-schema.mapper.ts` (pure function) transforms the selected config's `credential_metadata.claims[]` into form fields, labeling from `display[].name` for the active locale with `path.join('.')` as fallback. Wired into `LearCredentialEmployeeSchemaProvider` for the `mandatee` group (the `mandator` and `power` groups stay out of scope — static side data and a custom component, respectively). If the definition carries no capturable claims, a provisional employee field set is used as a bridge until EUD-58 publishes the definitive schema — isolated to a single point to minimize future rework. Added `label?: string` to the field view-model and its fallback in `DynamicFieldComponent`, without which the metadata-derived label could not render.
  - **AD-3 — Issuance result: success/failure only (FR-09)**: removed the branch that opened `CredentialOfferDialogComponent` (offer URI/QR) after a 2xx — offer delivery belongs to Epic EUD-3. After a 2xx the success dialog is always shown. The `CredentialOfferDialogComponent` component is kept (no other consumers in the repo) for that future Epic.
  - **Observable issuance failure (AC-06, real gap closed)**: `DialogWrapperService.openDialogWithCallback()` only logged the error to console, leaving the Operator with no failure confirmation at all. `CredentialIssuanceService.submitCredentialPayload()` adds `catchError` + a new failure dialog (`openFailedCreateDialog()`, i18n keys `create-error-dialog`) without resetting the form, plus a `timeout(30s)` so the Operator is never left indefinitely stuck if the Issuer doesn't respond (ES-05).
  - **Security**: removed a PII console dump (`console.error(formValue)`) in `CredentialIssuanceComponent.onSubmit()` on invalid-form submit.
  - **Test coverage**: 191 tests across the credential-issuance area (new/updated: `credential-issuer-metadata.service.spec.ts`, `credential-issuance.service.spec.ts`, `credential-issuance.component.spec.ts`, `claims-to-schema.mapper.spec.ts`, `issuance-schema-builder.spec.ts`, `lear-credential-employee-issuance-schema-provider.spec.ts`).

## [3.5.32] - 06-08-2026

### Added

- **EUD-73 — Validate the form before issuing** (FR-07, FR-08): client-side validation blocks the issuance trigger with contextual per-field feedback when a required field is empty or its value doesn't match the declared basic type (date/number). Adds `FieldValidationRuleResolver` (generic safe-deploy rule seam, AC-06/EC-01/EC-02), `BasicTypeValidators.date()`/`.numeric()` (AC-03/ES-01), `controlType: 'date'` support with `aria-describedby`/`role="alert"` accessibility (NFR-A-EUD73-01), a whitespace-only fix to the `required` validator (EC-03), and fail-closed hardening of the submit gate for a missing schema/type (ES-02/AC-04/ES-03).

### Changed

- **EUD-73 (post-merge with EUD-71)**: `LearCredentialEmployeeSchemaProvider` now derives its required `mandatee` keys from `FieldValidationRuleResolver` instead of its own hardcoded list, consolidating into a single source of truth without changing observable behavior.

## [3.5.31] - 06-08-2026

### Fixed

- **SSO reuse still intermittently failing for custom-domain tenants after 3.5.30 (EUDISTACK-548)**: memoizing `TenantService.resolve()` only guaranteed its two independent callers (`main.ts`'s `APP_INITIALIZER` and `TenantAwareStsConfigLoader.loadConfigs()`) agreed *within* one page load — it didn't help across the two *separate* page loads the silent-SSO round trip actually involves (the page that launches `authorize()`, and the page that receives its callback), each making its own fresh `/assets/tenants/custom-domain.json` fetch. A persistent failure of that fetch on just one of the two still let the resolved `tenant`/OIDC `clientId` differ between them, reproducing `"could not find matching config for state X"` — confirmed live against STG (`dome-marketplace-lcl.org`) even with 3.5.30 already deployed. Canonical tenants (`<tenant>.stg.eudistack.net` / `*.127.0.0.1.nip.io`) never hit this, since their resolution is synchronous from the hostname — which is also why it was never reproducible locally. Fixed by caching the resolved result in `sessionStorage`: once the first page load in a tab resolves successfully, every later page load in the same tab (including the SSO callback) reads the cached value synchronously with no network call, closing the race entirely.

## [3.5.30] - 06-08-2026

### Fixed

- **SSO reuse intermittently failing on custom-domain tenants (e.g. `dome-marketplace-lcl.org`) with `"could not find matching config for state X"` (EUDISTACK-548)**: `TenantService.resolve()` is called independently from `main.ts`'s `APP_INITIALIZER` and from `TenantAwareStsConfigLoader.loadConfigs()` on every page load, each firing its own `/assets/tenants/custom-domain.json` fetch with no memoization. The resolved `tenant` feeds directly into the OIDC `clientId`, which keys the PKCE state `angular-auth-oidc-client` stores in `sessionStorage` — a transient failure of that one fetch (STG network blip, cold CDN cache) on either the page that launches the silent-SSO redirect or the page that receives its callback silently left `tenant` empty (the failure path had zero logging), producing a different `clientId` between the two independent page bootstraps and breaking the state lookup. Confirmed via a live STG repro with an automated browser. Fixed by memoizing `resolve()` (one fetch per page load, shared by both call sites), retrying the fetch (2 retries, linear backoff) to reduce the odds of a transient failure winning the race, and logging the failure instead of swallowing it silently. Added `tenant.service.spec.ts` (previously untested).

## [3.5.29] - 03-08-2026

### Fixed

- **RP-Initiated Logout not actually terminating the SSO session (EUDISTACK-551)**: `AuthService.logout()` called `oidcSecurityService.logoffLocal()`, which only clears this tab's tokens and never reaches the Verifier's `end_session_endpoint` — the Single Logout back-channel notification to other apps never fired. Switched to `oidcSecurityService.logoff()` (RP-Initiated Logout). Local cleanup (`sessionStorage.clear()`) is now deferred to the error-fallback path only — it was previously wiping the `id_token` the library needs to build `id_token_hint` before `logoff()` could read it, silently turning "Log out" into a no-op.
- **SSO reuse (US-03, EUDISTACK-548) intermittently failing on a direct deep link** (e.g. `/organization/credentials`) with `"could not find matching config for state X"` or a token-exchange `invalid_grant`: two independent auto-login mechanisms — the app's own `trySilentSsoOnce()` and the library's `AutoLoginPartialRoutesGuard` — both fired an `authorize()` call on the same page load, racing to write the same PKCE `sessionStorage` bucket. Removed `AutoLoginPartialRoutesGuard` from the routes; `trySilentSsoOnce()` already covers the same case.
- **False "Access Denied" dialog + forced logout racing the SSO-reuse redirect**: `PoliciesService.executePolicy()` (backing `basicGuard`/`settingsGuard`) evaluated `hasPower()`/`isSysAdmin()` before the app's own auth check had resolved. Added `AuthService.authCheckComplete$`, which guards now wait on before evaluating powers — refined further so it also stays pending while a silent-SSO redirect has just been launched but not yet navigated away (that redirect is asynchronous; PKCE `code_challenge` generation uses Web Crypto).
- **Navbar user menu disappearing after a hard refresh**: `NavbarComponent` lives in the root shell and mounts before `checkAuth$()` resolves; `getMandator()`/`getName()` used `take(1)`, capturing the still-empty value and never updating. Switched to `takeUntilDestroyed()`.

## [3.5.28] - 24-07-2026

### Added

- **Calidalia tenant**: added `'calidalia'` to `KNOWN_TENANTS` (`tenants.constants.ts`) so the tenant guard resolves the hostname instead of redirecting to `/tenant-not-found`.

## [3.5.27] - 22-07-2026

### Added

- **EUD-98 — Know the result of the revocation and leave a trace of the reason**
  - i18n: `credentialDetails.revokeCredentialSuccess.message` (es/en/ca) now explicitly confirms the credential's status was published to the revocation list, not just "revoked" (AC-05). No code change — `executeCredentialBackendAction` already consumes this key via `translate.instant`.
  - Tests: new `revokeCredential (callback behaviour)` spec in `credential-actions.service.spec.ts`, asserting the success dialog shows the `revokeCredentialSuccess` i18n keys and that a revoke error never shows a misleading success dialog (AC-05, AC-06 regression — `handleRevocationError` coverage already present from EUD-97).

### Fixed [3.5.26] - 22-07-2026

- **Public credential-offer pages bounced to home / dashboard by the silent-SSO redirect**
  - Visiting `credential-offer` or `credential-offer-refresh/:token` without a session briefly rendered the page and then redirected away: `AuthService`'s constructor runs `checkAuth$()` at bootstrap on every route, and when not authenticated it fired `trySilentSsoOnce()` (a full-page `prompt=none` redirect to the Verifier). The Verifier replied `error=login_required` and sent the browser to the fixed `redirectUrl` (app root → `home`), discarding the original offer URL.
  - `AuthService`: added `isOnPublicRoute()` and gated `trySilentSsoOnce()` behind it, so the silent-SSO redirect is skipped on the auth-guard-free public routes. The helper reads `location.pathname` (not `router.url`) because it runs from the constructor before the Angular router has resolved the initial navigation.
  - `iam.constants.ts`: new `PUBLIC_ROUTE_PREFIXES`, matched with an anchored `startsWith` against `location.pathname`. Since `pathname` includes the app baseHref, both the app-relative (`/credential-offer`, `/credential-offer-refresh`) and `/issuer`-prefixed variants are listed. Kept in sync with the auth-guard-free routes in `app.routes.ts`.
  - Tests: added `AuthService` specs covering `isOnPublicRoute()` (public vs protected paths) and that `checkAuth$()` skips the silent-SSO redirect on public routes while still firing it on protected ones.

### Changed [3.5.25] - 21-07-2026

- Only show the revocation button for credentials whose credential status is of type `BitstringStatusListEntry`. This hides the button for legacy credentials that have `PlainListEntity` credential status.

## [3.5.24] - 21-07-2026

### Fixed

- Navbar logout button disappearing after closing the "Credential revoked" dialog (also reproducible after signing, withdrawing or archiving a credential): removed the same unnecessary `location.reload()` call — already fixed in `CredentialIssuanceService` in 3.5.21 — that remained in `CredentialActionsService.executeCredentialBackendAction()`, shared by `signCredential`, `revokeCredential`, `withdrawCredential` and `archiveCredential`. The full-page reload raced the OIDC re-authentication against the navbar rendering `userName`. The list refresh is already handled by `CredentialManagementComponent.ngOnInit()` on route navigation.
- Updated `credential-actions.service.spec.ts` to drop the now-obsolete `window.location.reload` assertion/mock.

## [3.5.23] - 21-07-2026

### Fixed

- **Render legacy (pre-versioned) credentials in the details view**
  - Migrated credentials store a legacy `credential_configuration_id` (e.g. `LEAR_CREDENTIAL_EMPLOYEE`) that no longer matches the issuer metadata, so `CredentialDetailsService.resolveSchema` threw `No schema available for credential ...` and neither the schema nor the display name resolved.
  - Added a self-contained, removable legacy compatibility layer in `credential-details/legacy/legacy-credential-support.ts`:
    - `matchLegacyConfig`: resolves a credential by matching its VC `type[]` against `credential_definition.type`, choosing the highest version that still declares the legacy type name (employee → `w3c.3`, machine → `w3c.2`, label → `w3c.1`).
    - `normalizeLegacyCredential`: rewrites DOME v1 data shapes so existing renderers work unchanged — `tmf_domain`/`tmf_function`/`tmf_action` → `domain`/`function`/`action` (which previously crashed `DetailsPowerComponent`), and `mandator.emailAddress` → `email`.
  - `CredentialDetailsService`: wired the fallback into `resolveSchema` and `credentialDisplayName$`, guarded so it runs only when the exact metadata lookup fails; the original `throw` is kept when nothing matches.
  - `CredentialIssuerMetadataService`: added generic `getAllConfigurations()` accessor.
  - Tests: new `legacy-credential-support.spec.ts`; added `resolveSchema` legacy-fallback specs and extended the metadata mock in `credential-details.service.spec.ts`.

## [3.5.22] - 16-07-2026

### Added

- **EUD-97 — Protect revocation against non-revocable states and out-of-scope credentials**
  - `CredentialProcedureService`: new `handleRevocationError`, chained after `handleError` in `revokeCredential`. Maps `409` → "credential not revocable" dialog, `403` → "not authorized" dialog, using the existing `openErrorInfoDialog` pattern. Unlike `handleCredentialOfferError`, it does **not** redirect — the operator stays on the credential detail view so the reason for the denial remains visible (AC-07, AC-08).
  - `i18n`: added `error.revocation.notRevocable` / `error.revocation.forbidden` keys in `es.json`, `en.json`, `ca.json`.
  - Tests: new specs for `handleRevocationError` (409/403) in `credential-procedure.service.spec.ts`, verifying the correct dialog opens and no navigation occurs.
  - Confirmed existing `statusHasRevokeCredentialButton` (`actions-helpers.ts`) already returns `true` only for `VALID` — defense-in-depth for EC-02, already covered by `actions-helpers.spec.ts`.

## [3.5.21] - 10-07-2026

### Fixed


- Navbar logout button disappearing after closing the credential-offer QR dialog: removed the unnecessary `location.reload()` call in `CredentialIssuanceService.submitCredentialPayload()`, which forced a full-page reload and raced the OIDC re-authentication against the navbar rendering `userName`. The list refresh is already handled by `CredentialManagementComponent.ngOnInit()` on route navigation.


### Added

- `AuthService`: when `checkAuth$()` resolves as not authenticated, attempt a one-shot silent SSO check via a full-page redirect with `prompt=none` (`trySilentSsoOnce`), guarded by a `sessionStorage` flag so it only runs once per browser session. This lets a session already established on another tenant app (sharing the same root-domain cookie) be picked up without showing the QR login unnecessarily; the Verifier's `frame-ancestors` CSP prevents doing this via a silent iframe renew.

## [3.5.20] - 07-07-2026

### Fixed


- In issuances table pages, do not throw blocking error when an issuance object doesn't include a required field. Treat it as empty instead.

## [3.5.19] - 07-07-2026

### Reverted

- Reverted accidental overwrite of wallet and OIDC config files caused by merging EUD-129 branch over EUD-94 work: `oidc-config.builder.ts`, `tenant-aware-sts-config.loader.ts`, `iam.constants.ts`, `wallet.constants.ts`, `server-error-interceptor.ts`, `credential-issuer-metadata.service.ts`, `credential-procedure.service.ts`, `me.service.ts`, `tenant.service.ts`, `credential-offer-refresh.service.ts`, `credential-offer-onboarding.component.ts/html`, `credential-offer.component.ts/html`, `configuration.repository.ts`, `credential-offer-dialog.component.ts/html`, `navbar.component.ts`, `environments/environment.ts`, `global.d.ts`.
- Restored `package-lock.json` to the state of the EUD-94 branch, undoing the lockfile overwrite introduced by the EUD-129 merge.

## [3.5.18] - 02-07-2026

### Added

- **EUD-94 — Filter and sort credential set**
  - `CredentialManagementComponent`: added status filter (`mat-select`) alongside the text search input.
  - `CredentialManagementComponent`: implemented compound filtering (`applyCompoundFilter`) using JSON serialization to filter by text and status simultaneously (AND evaluation).
  - `CredentialManagementComponent`: split generic empty state into three distinct states: "Load Error" (API failure), "No Credentials" (empty tenant), and "No Matches" (filters applied but no results, includes a "Clear filters" button).
  - `i18n`: added translations for the new filter dropdown, options, and empty states in `ca.json`, `en.json`, and `es.json`.

### Fixed

- **EUD-129 — SoD AC-08 refinement: SYSADMIN vs Caso A distinction**
  - `AuthService`: added `isSysAdminRole` signal (set from `GET /api/v1/me` `role === 'SYSADMIN'`) and `organizationIdentifier` signal to distinguish system admins mapped as `TENANT_ADMIN` from actual Caso A credentials.
  - `CredentialDetailsService.canWrite`: Caso A (TENANT_ADMIN + multi_org + not SYSADMIN) can now action only credentials belonging to their own organization; system admins retain full write access in multi_org tenants.
  - `CredentialManagementComponent.canWrite`: Caso A can create credentials (only `SYSADMIN_READONLY` is blocked); the org-level restriction applies only to actions on existing credentials.
  - Test specs updated: `mockAuthService` extended with `roleType`, `tenantType`, `isSysAdminRole` and `organizationIdentifier` signals; `credential-details.component.spec.ts` mock extended with `showArchiveCredentialButton$`; `credential-management.routes.spec.ts` updated for 3 routes (added `archived`).

## [3.5.17] - 25-06-2026

### Added

- **EUD-129 — Archive terminated procedures (FR-14, FR-15, FR-16)**
  - `CredentialProcedureService.archiveCredential()`: new method `PATCH /api/v1/issuances/{id}` with `{ status: 'ARCHIVED' }` (AC-03).
  - `CredentialActionsService.openArchiveCredentialDialog()`: explicit confirmation dialog with async callback; definitive with no reverse action (AC-03).
  - `CredentialDetailsService.showArchiveCredentialButton$`: computed signal that shows the button only on terminal states (`WITHDRAWN`, `REVOKED`, `EXPIRED`) with `canWrite` (AC-01, AC-02, AC-08).
  - "Archive" button in `CredentialDetailsComponent` — visible only on terminal states, hidden in "Archived" context (AC-01, AC-02, AC-06).
  - New `ArchivedCredentialsComponent` view with route `archived`: lists exclusively `ARCHIVED` procedures for the tenant, without lifecycle actions, with an informative empty state (AC-04, AC-05, AC-06, AC-09, EC-01).
  - "Archived" navigation tab in both the main view and the archived view (AC-05).
  - i18n keys in `es.json`, `en.json` and `ca.json`: confirmation dialog, success message, button label, tab title and empty state (AC-03, AC-05).

## Added (15-06-2026)

- Added `cgcom` to the list of known tenants.

## [3.5.10] - 15-06-2026

### Added (15-06-2026)

- **`TenantService`**: a new signal-based service that centralizes tenant resolution. On initialization, the app first tries to resolve the tenant from `window.location.hostname` (existing behavior). If the hostname is not recognized, it performs a `GET assets/tenants/custom-domain.json` request and looks up the hostname as a key in the domain-to-tenant map, validating that the resolved value is a known tenant. The tenant is resolved **before** the theme is loaded (`TenantService.resolve()` → `ThemeService.load()`).

### Changed (15-06-2026)

- `ThemeService`, `AuthService`, and the `TenantNotFound` flow in `tenantGuard` now read the tenant from the `TenantService.tenant()` signal instead of calling `resolveTenant(window.location.hostname)` directly.
- The functions from `tenants.constants.ts` (`resolveTenant`, `buildFallbackUrl`, `stripEnvSuffix`, etc.) have been moved to `TenantService` as private/public methods. The constants (`KNOWN_TENANTS`, `FALLBACK_TENANT`, `MFE_HOME_PATH`, `ENV_SUFFIXES`) remain in `tenants.constants.ts`.
- Client configuration now runs after the tenant has been resolved, since when no `CLIENT_ID` value is provided, the client ID is configured as `CLIENT_ID_PREFIX` + tenant.

## [3.5.9] - 2026-05-28

### Changed

- Migrated Angular build from legacy `browser` builder (`@angular-devkit/build-angular:browser`) to the new `application` builder (`@angular-devkit/build-angular:application`). Output now lands in `dist/{name}/browser/`, which aligns the CI/CD pipeline with the expected artifact path.

## [3.5.8] - 2026-05-28

### Added

- Updated GHA

## [3.5.7] - 2026-05-22

### Added

- Added subject title label for en, es, ca on the credential detail page.

## [3.5.6] - 2026-05-18

- Hid the "on behalf of" button in simple tenants by updating the computed visibility guard to evaluate the newly exposed `tenantType`.

## [3.5.5] - 2026-05-13

### Fixed

- **Credential Issuance**: Fixed a role mismatch between the frontend UI and backend validation. Restricted powers (`Onboarding/Execute` and `Certification`) are now always available in the power selector for `sysAdmin`, and only available to `TenantAdmin` users when issuing a credential _on behalf of_.

### Added

- New link on the `tenant-not-found` screen to access the knowledge base.
- Adaptation in `home` of the knowledge base link applying the same methodology as wallet PWA 3.4.0 (dynamic derivation of `KNOWLEDGE_BASE_URL` from the origin at runtime).

### Changed

- Improved eudistack logo image contrast: switched to dark logo for better readability.

## [3.5.4] - 2026-05-11

### Fixed

- Fixed "New Credential on behalf" button not appearing on the initial load of the credentials page.

## [3.5.3] - 2026-04-30

### Changed

- Simplified credential offer URL extraction to support HTTPS wallet URL format directly

## [3.5.2] - 2026-04-30

### Added

- Add ARIA label to navbar menu and hide decorative SVGs from screen readers (PRB-002)

## [3.5.1] - 2026-04-29

### Fixed

- Populate root `email` from `mandator.email` for `LearCredentialMachine` issuance requests (fix delivery 400).

### Added

- Test case in `issuance-request-factory.service.spec.ts` to validate the new email population logic.

### Fixed (EUDI-094 multi-tenant rollout)

- No code change required. The runtime-derived `client_id`
  (`vc-auth-client-{hostname-first-label}`) is now honoured end-to-end
  against the verifier once `clients.yaml` registers the per-tenant
  entries with the env suffix (`-sandbox-stg`, `-cgcom-stg`, `-kpmg-stg`).
  Login flow validated on STG post-verifier redeploy (2026-04-23).

## [3.5.0] - 2026-04-28

### Added

- **Página de refresco de oferta de credencial** (`credential-offer/refresh/:token`) — nueva ruta pública en el MFE que sustituye la plantilla Thymeleaf del backend. Muestra una página de confirmación con look & feel por tenant (logo, colores CSS variables). El usuario pulsa "Enviar nueva oferta" para disparar el `POST` al backend; los escáneres de email ATP no activan el reenvío al seguir el enlace `GET`.
- Traducciones añadidas para la nueva página en inglés, español y catalán (`credential-offer-refresh.*`).

## [3.4.1] - 2026-04-27

### Fixed (V3 multi-tenant rollout)

- **Credential type labels in management table** (`credential-management.component.ts/.html`) now resolve versioned W3C keys with fallback logic (`.N -> .1`) so raw i18n keys are no longer shown.
- **Cross-tenant details domain** (`credential-details/components/details-power/*`, `credential-details/services/custom-renderer-registry.ts`) now displays the real domain from credential `power` data instead of the active browser tenant (platform view bug).
- **Country selector ordering** (`shared/services/country.service.ts`) now sorts by translated country label (locale-aware) instead of translation key order.
- **Issuance type restriction for KPMG** (`credential-issuance.service.ts`) now limits available types to `learcredential.employee` to prevent unsupported machine issuance errors.
- **Responsive horizontal overflow in credential table** (`credential-management.component.scss`) now keeps horizontal scroll inside the table container to avoid top-bar white-gap artifacts on narrow viewports.
- **Duplicate field ids in dynamic issuance forms** (`dynamic-field.component.ts/.html`, `credential-issuance.component.html`) now use full field paths for control ids, fixing incorrect focus jumps between repeated fields (e.g., mandatee vs mandator).

### Tests

- Updated and validated unit tests in `credential-management.component.spec.ts`.
- Updated and validated unit tests in `country.service.spec.ts`.
- Updated and validated unit tests in `credential-issuance.service.spec.ts`.
- Updated and validated unit tests in `details-power.component.spec.ts`.
- Updated and validated unit tests in `dynamic-field.component.spec.ts`.

## [3.4.0] - 2026-04-23

### Changed (EUDI-094 — auto-deploy to all tenants on release)

- **`.github/workflows/deploy.yml`** — eliminado el input `tenant`. El deploy publica un build único a `s3://.../issuer/` e invalida todas las CloudFront STG del entorno (en lugar de una sola por tenant).
- **`.github/workflows/release.yml`** — el release dispara `deploy.yml` automáticamente tras el tag (`--ref main`) sin parametrizar tenant.

## [3.3.0] - 2026-04-23

### Changed (EUDI-094 — wallet URL derived from origin)

- **`src/app/core/constants/wallet.constants.ts`** (nuevo) — Expone `WALLET_BASE_URL` y `WALLET_SAME_DEVICE_URL` derivados de `globalThis.location.origin`. Alinea el wallet con la estrategia Atlassian-style same-origin (`<tenant>-stg.eudistack.net/wallet`) ya usada por `iam_url`.
- **`home.component.ts`**, **`credential-offer-onboarding.component.ts`**, **`credential-offer.component.ts`**, **`credential-offer-dialog.component.ts`** — sustituidos `environment.wallet_url` / `environment.wallet_url_test` por las constantes dinámicas. Los deeplinks (`/protocol/callback?credential_offer_uri=…`) se generan ahora por tenant sin necesidad de build-time vars.

### Removed

- **`wallet_url`** y **`wallet_url_test`** en `environment.ts`, `environment.deployment.ts`, `global.d.ts`, `assets/env.template.js`, `assets/env.js` y `deploy.yml`. Las GitHub vars `WALLET_URL` / `WALLET_URL_TEST` dejan de ser necesarias (eliminables desde el repo settings).

### Added (EUDI-094 — runtime OIDC client_id per tenant)

- **`assets/env.template.js`** — nueva sustitución `${CLIENT_ID_PREFIX}`. Si está presente, el runtime compone `client_id = prefix + tenant` (patrón `vc-auth-client-<tenant>`); si está vacío, cae al `${CLIENT_ID}` fijo. Replica el contrato ya usado en dev local.
- **`.github/workflows/deploy.yml`** — pasa `CLIENT_ID_PREFIX: ${{ vars.CLIENT_ID_PREFIX }}` al paso de envsubst.

### Tests

- **`credential-offer-onboarding.component.spec.ts`**, **`credential-offer.component.spec.ts`** — actualizados para validar la derivación dinámica (`WALLET_BASE_URL` / `WALLET_SAME_DEVICE_URL`) en lugar del env estático.

## [3.2.2] - 2026-04-23

### Fixed (EUDI-064 post-release — env suffix in tenant resolution)

- **`tenants.constants.ts`** — `resolveTenant()` ahora elimina los sufijos de entorno `-stg`, `-dev`, `-pre` antes del lookup en `KNOWN_TENANTS`. Motivación: en STG el host es `sandbox-stg.eudistack.net` y el guard `isKnownTenant` devolvía `false`, redirigiendo al usuario a `/tenant-not-found`. Replica la lógica que ya hace `TenantDomainWebFilter` en el backend (core-issuer).
- **`buildFallbackUrl()`** — preserva el sufijo de entorno del host actual al reconstruir la URL de fallback. Evita que un usuario en STG salte a PROD (p.ej. `patata-stg.eudistack.net` → `sandbox-stg.eudistack.net`, no `sandbox.eudistack.net`).
- **`auth.service.ts`**, **`theme.service.ts`** — sustituidos los `hostname.split('.')[0]` ad-hoc por `resolveTenant()`. Centraliza la resolución y elimina divergencia con backend.
- **`index.html`** — favicon apuntaba a un placeholder `data:;base64,=` vacío; ahora apunta a `assets/favicon.svg` como default (el `ThemeService` lo sobreescribe en runtime).
- **`tenant-not-found.component`** — añadido logo EUDIStack en la pantalla (antes sólo había texto).

## [3.2.1] - 2026-04-21

### Changed (format selector always visible per tenant)

- **`credential-issuance.component.html`** — The "select credential format" radio group is now rendered whenever a credential type is selected, regardless of how many formats are enabled for the current tenant. The gate `@if(availableFormats.length > 1)` was changed to `> 0`. Motivation: with per-tenant filtering through `/.well-known/openid-credential-issuer`, tenants restricted to a single format (e.g. `kpmg` → SD-JWT only, `dome` → W3C only) previously saw no format indicator at all. Now the single available option renders as a selected radio, giving the user explicit confirmation of the format being issued and keeping the UI consistent across tenants.

## [3.2.0] - 2026-04-21

### Added (EUDI-065 Fase 8)

- **`MeService`** (`src/app/core/services/me.service.ts`) + **`MeResponse`** DTO. Llama `GET /api/v1/me` del Issuer para resolver el rol del caller contra el tenant actual. El backend usa `tenant_config.admin_organization_id` (per-tenant), así que el frontend nunca conoce ese valor.
- **`AuthService.refreshRoleFromBackend()`** invocado tras `checkAuth$` y `handleLoginCallback`. Mapea el `UserRole` del backend a `RoleType` del frontend: `SYSADMIN + readOnly → SYSADMIN_READONLY`; `SYSADMIN + !readOnly → TENANT_ADMIN`; `TENANT_ADMIN → TENANT_ADMIN`; `LEAR → LEAR`.

### Changed (breaking — internal)

- **`environment.admin_organization_id` eliminado** (`environment.ts`, `environment.deployment.ts`). `global.d.ts`, `env.js`, `env.template.js` y `.github/workflows/deploy.yml` ya no referencian `ADMIN_ORGANIZATION_ID`. `AuthService.getUserRole()` lee del signal `roleType` (alimentado por el backend); `hasAdminOrganizationIdentifier()` deriva del mismo signal.
- **`RoleType.LER` eliminado** (semánticamente ≡ `LEAR`: un LER es un padre LEAR autoemitido). `accessLevel.guard.ts` simplificado — `basicGuard`/`settingsGuard` delegan directamente en `PoliciesService`.

### Migration

- El Issuer debe exponer `GET /api/v1/me` (disponible desde core-issuer `3.3.0`).
- En deploy, eliminar la variable `ADMIN_ORGANIZATION_ID` de GitHub Actions (`vars.ADMIN_ORGANIZATION_ID`). El MFE ya no la consume.

## [3.1.3] - 2026-04-21

### Changed (EUDI-065: cross-tenant rejection UX)

- **`AuthService.rejectCrossTenantSession`** replaces the silent logout triggered by `checkAuth$` and `handleLoginCallback` when the session belongs to a different tenant. It now resets the authenticated state, navigates to `/home` so the dialog is not shown over the protected dashboard (the OIDC library auto-navigates to `postLoginRoute` before our gate reacts), and reuses the existing **"Access Denied"** dialog (`error.policy.title` / `error.policy.message`) already shown by the accessLevel guards. On dismiss, the user is logged out. A re-entrancy flag prevents double dialogs when both gates fire.
- Unit tests updated to await the router-promise chain that now precedes the logout.

## [3.1.2] - 2026-04-21

### Fixed (EUDI-065: cross-tenant session reuse)

- **`AuthService.checkAuth$`** (the bootstrap path invoked on every app start) now applies the same tenant-domain gate as `handleLoginCallback`. Previously only the OIDC callback validated the power's `domain`; after a successful login in one tenant the silent `checkAuth()` on a different tenant's subdomain found an existing valid session and promoted the user to authenticated, skipping the domain check and granting access across tenants even in incognito (since the OIDC storage was shared by same parent domain).
- Shared gate extracted into `AuthService.isAuthorizedForCurrentTenant()` so the OIDC callback and the bootstrap path cannot drift.

## [3.1.1] - 2026-04-21

### Fixed (EUDI-065: cross-tenant TenantAdmin bypass)

- **`AuthService.handleLoginCallback`** now requires the `Onboarding/Execute` power's `domain` to match the current tenant (`window.location.hostname.split('.')[0]`, case-insensitive). Previously the login gate only matched `function + action`, so a credential issued for `domain=KPMG` was accepted on `dome.<host>` and granted access to the DOME Credential Manager. SysAdmin bypass (`organization/EUDISTACK/System/Administration`) preserved.
- **`AuthService.getUserRole`** now only resolves `TENANT_ADMIN` when the user also holds an `Onboarding/Execute` power scoped to the current tenant, closing the same bypass at the UI role-resolution layer.
- **`AuthService.hasPower`** gained an optional `tmfDomain` parameter for domain-scoped power checks; previous two-arg calls remain unchanged.

### Fixed

- **Home logo**: removed `<a href="/">` wrapper that triggered a full browser navigation and lost the `:4443` port through nginx's root 302 redirect, landing on a non-existent origin.
- **Wallet icon 404**: replaced the broken relative path `../../../assets/icons/wallet.png` with `assets/icons/wallet.png`, which now resolves against the MFE `<base href="/">` under `/issuer/` instead of the host root.
- **Wallet URL tenant-aware**: `walletUrl` on the Home landing is now derived from `window.location.origin` (`${origin}/wallet/`) instead of the static `environment.wallet_url`, so the QR and "Go to wallet" link follow the current tenant subdomain automatically.
- **Docs link**: `theme.json#content.knowledgeBaseUrl` now points to `https://in2workspace.github.io/eudistack-platform-docs/` so the "Docs" and "Learn more" links have a valid target.
- `AuthService` spec: removed two tests for `resolveRole` (method deleted in 6752953, EUDI-065).
- `CredentialDetailsService` spec: provided a mock `AuthService` — the service now injects it since 0737343 (EUDI-065) added `canWrite = getUserRole() !== SYSADMIN_READONLY`, which caused `NullInjectorError: No provider for _HttpClient` transitively through `OidcSecurityService`.
- `CredentialManagementComponent` spec: added `getUserRole` to the `AuthService` mock and updated the admin-flag assertion — `ngOnInit` calls `getUserRole()` instead of `hasAdminOrganizationIdentifier()` since 0737343.
- `LearCredentialMachineIssuanceSchemaProvider` spec: updated the `power.custom.data` assertion to match the intentional alignment with Employee schema in 4ec3633 (EUDISTACK-160): `Onboarding` now `isAdminRequired: true`, added `ProductOffering`, and `Attest` action in `Certification`.

## [3.0.1] - 2026-04-17

### Changed

- Simplified the `extractCredentialOfferHttpsUrl` logic by leveraging the native URL API, improving robustness and maintainability.

### Removed

- Remove unused dependencies("@angular-builders/jest") from the project.

## [3.1.0] - 2026-04-20

### Added (EUDI-064: Tenant validation)

- **`tenantGuard`** — Angular route guard that validates the tenant exists before rendering protected routes.
- **`TenantNotFoundComponent`** — user-friendly error page for unknown tenant subdomains.
- **`tenants.constants`** — central registry of valid tenants.
- Guard applied to `home`, `settings`, `organization/credentials`, and `credential-offer` routes.
- i18n keys for tenant-not-found page (ca/en/es).

### Added (EUDI-065: Role-based UI visibility)

- **`UserRole` enum extended** with `SYSADMIN_READONLY` and `TENANT_ADMIN` values.
- **`AuthService.getUserRole()`** — resolves role from token powers + hostname:
  - SysAdmin from `platform` subdomain → `SYSADMIN_READONLY`
  - SysAdmin from any other subdomain → `TENANT_ADMIN`
  - `organizationId == admin_organization_id` → `TENANT_ADMIN`
  - Otherwise → `LEAR`
- **Platform read-only view** — "New credential" and "New credential (on behalf)" buttons hidden; credential details accessible but Withdraw/Revoke/Sign buttons hidden.
- **TenantAdmin** sees "New credential (on behalf)" button; **LEAR** only sees "New credential".

### Fixed (EUDI-064)

- **Remove `iam_url` from `secureRoutes`** — prevents Bearer token on `/oidc/token` endpoint (was causing 401 on multi-tenant login).
- **Add tenant column** to credential management table (shown dynamically when cross-tenant data is present).

### Deprecated

- **`AuthService.hasAdminOrganizationIdentifier()`** — use `getUserRole()` instead.

### Fixed

- Fix incorrect labels in Issuer UI and correct Spanish i18n typos
- Unified light blue buttons to primary color
- Fix credential details grouping to display section titles using the second-to-last key to handle different path depths.
- Sort credential list by updated date (desc by default)
- Fix oversized header, correct i18n translation and normalize countrie names
- Fix incorrect "serial number" label (previously shown as "identity-document")

## [3.0.0] - 2026-03-24

### Removed

- Hardcoded LEAR credential detail schemas (`LearCredentialEmployeeDetailsViewModelSchema`, `LearCredentialMachineDetailsViewModelSchema`). LEAR credential details are now rendered exclusively via the dynamic schema builder driven by `credential_metadata.claims` from the issuer.

## [2.1.13](https://github.com/in2workspace/in2-issuer-ui/releases/tag/v2.1.13)

### Changed

- Update revocation endpoint and change the way the way the Credential Status List URL is obtained to make it compatible with BitstringStatusListEntry.

## [2.1.12](https://github.com/in2workspace/in2-issuer-ui/releases/tag/v2.1.12)

### Changed

- Make color of texts in home and credential management pages customizable.

## [2.1.11](https://github.com/in2workspace/in2-issuer-ui/releases/tag/v2.1.11)

### Changed

- UI adjustments in home and management page.

## [2.1.10](https://github.com/in2workspace/in2-issuer-ui/releases/tag/v2.1.10)

### Changed

- Configure colors relying on a single environment variable, `THEME_NAME`, which determines which CSS bundle is loaded. Each theme encapsulates all its CSS variables in a dedicated bundle. Previously, theming was handled through four separate color environment variables.
- Button colors on the landing page are now configurable and depend on CSS variables defined in the selected theme bundle.

## [2.1.9](https://github.com/in2workspace/in2-issuer-ui/releases/tag/v2.1.9)

### Changed

- Configure logo and favicon using the `ASSETS_BASE_URL` environment variable combined with asset-specific paths.

## [2.1.8](https://github.com/in2workspace/in2-issuer-ui/releases/tag/v2.1.8)

### Added

- Altia and ISBE favicons.

### Changed

- Rename DOME favicon.

## [2.1.7](https://github.com/in2workspace/in2-issuer-ui/releases/tag/v2.1.7)

### Changed

- Changed credential management labels

## [2.1.6](https://github.com/in2workspace/in2-issuer-ui/releases/tag/v2.1.6)

### Added

- Allow signature for LEAR Credential Machine.

### Fixed

- Adjust scroll effect in home page so that the login button is clearly visible.
- Fix the texts in the Dashboard table footer.

## [2.1.5](https://github.com/in2workspace/in2-issuer-ui/releases/tag/v2.1.5)

### Fixed

- English grammar and clarity fixes in home and credential offer stepper pages.

### Removed

- Outdated text in home page.

## [2.1.4](https://github.com/in2workspace/in2-issuer-ui/releases/tag/v2.1.4)

### Changed

- Removed hardcoded "DOME" references.

## [2.1.3](https://github.com/in2workspace/in2-issuer-ui/releases/tag/v2.1.3)

### Added

- Added environment variable `sys_admin` to set credential powers "domain" field and display it in issuance form and credential details page.

### Fixed

- Added translations for the country selector.

## [2.1.2](https://github.com/in2workspace/in2-issuer-ui/releases/tag/v2.1.2)

### Added

- Admin organization identifier is now configurable.
- Get and display contact email in credential details page.
- Get and display organization identifier in management page.

### Changed

- Changed "create-as-signer" route for "create-on-behalf".

### Fixed

- Add missing translations.

## [2.1.1](https://github.com/in2workspace/in2-issuer-ui/releases/tag/v2.1.1)

### Added

- Set language from browser or using the default from environment.

### Changed

- Add missing translations.

## [2.1.0](https://github.com/in2workspace/in2-issuer-ui/releases/tag/v2.1.0)

### Added

- Admins can add Certification-upload power to LEARCredentialMachine.

### Changed

- When issuing LEARCredentialMachine as not-signer, set credential_owner_email with the mandatee email of the vc in the access token.
- Change "as Signer" for "(on behalf)" in Management page button.

### Fixed

- Label "engineVersion" in credential details page.

## [2.0.0](https://github.com/in2workspace/in2-issuer-ui/releases/tag/v2.0.0)

### Added

- Credential revokation.
- Gx-label credentials view.
- LEARCredentialMachine Issuance.

### Fixed

- Fill LEARCredentialMachine Details fields correctly.
- Show "Send reminder" button for LEARCredentialMachine.
- Show spinner while sending LEARCredentialMachine issuance request.
- In LEARCredentialMachine issuance form, don't show missing key alert if key is already generated.
- Adjust credential type selector width so that the type can be read.
- In management page, align buttons.
- When opening credentials search bar, automatically select input box so user can write directly in it.

### Changed

- LEARCredentialEmployee model (mandator, mandatee, power).
- Normalize displayed texts from "LEARCredentialX" to "LEAR Credential X" across UI labels.
- Update api-path-constants endpoints.
- Issuer field can be string or object.

## [1.13.1](https://github.com/in2workspace/in2-issuer-ui/releases/tag/v1.13.1)

### Fixed

- Fix error handling for auth errors.
- Don't show test Wallet URL in PRD environment.

## [1.13.0](https://github.com/in2workspace/in2-issuer-ui/releases/tag/v1.13.0)

### Added

- Implementation of configure signature.

## [1.12.2](https://github.com/in2workspace/in2-issuer-ui/releases/tag/v1.12.2)

### Fixed

- Changed default wallet URLs to ".eu"

## [1.12.1](https://github.com/in2workspace/in2-issuer-ui/releases/tag/v1.12.1)

### Fixed

- Fixed error dialog messages for credential offer stepper.

## [1.12.0](https://github.com/in2workspace/in2-issuer-ui/releases/tag/v1.12.0)

### Changed

- Adapt details page to 3 credential types (LEARCredentialEmployee, LEARCredentialMachine and VerifiableCertification)
- Add "basic information" in details page (credential type, validity, valid-from, valid-until)
- Change route to create procedure as signer from "create2/admin" to "create-as-signer"

## [1.11.0](https://github.com/in2workspace/in2-issuer-ui/releases/tag/v1.11.0)

### Changed

- Refactored and renamed some environment variables
- Renamed some directories and files
- Moved some environment variables to application constants to remove unnecessary complexity

### Added

- Added some minor fixes

## [1.10.3](https://github.com/in2workspace/in2-issuer-ui/releases/tag/v1.10.3)

### Modify

- Change CREDENTIAL_OFFER_URI env name to CREDENTIAL_OFFER_URL.

## [1.10.2](https://github.com/in2workspace/in2-issuer-ui/releases/tag/v1.10.2)

### Fixed

- Fix error to handle email failure.

## [1.10.1](https://github.com/in2workspace/in2-issuer-ui/releases/tag/v1.10.1)

### Fixed

- Fix error during credential detail visualization

## [1.10.0](https://github.com/in2workspace/in2-issuer-ui/releases/tag/v1.10.0)

### Added

- Added button to sign credential when sync flux fails

### Fixed

- Small fixes

## [1.9.0](https://github.com/in2workspace/in2-issuer-ui/releases/tag/v1.9.0)

### Added

- Access by role and policies.

## [1.8.2](https://github.com/in2workspace/in2-issuer-ui/releases/tag/v1.8.2)

### Added

- Solution to spelling error.

## [1.8.1](https://github.com/in2workspace/in2-issuer-ui/releases/tag/v1.8.1)

### Added

- Display credential issuer information in the credential detail view.

## [1.8.0](https://github.com/in2workspace/in2-issuer-ui/releases/tag/v1.8.0)

### Added

- Compatibility with LEARCredential V2

## [1.7.1](https://github.com/in2workspace/in2-issuer-ui/releases/tag/v1.7.1)

### Added

- When leaving credential offer stepper (after clicking "Leave" on refresh popup) and being redirected to home, show warning popup.
- Environment variable for knowledge wallet.

### Changed

- In Mandator, remove placeholders
- Restructuring the navbar.

### Fixed

- After logout, if the user tries to access the dashboard again, it redirects them back to the login.

## [1.7.0](https://github.com/in2workspace/in2-issuer-ui/releases/tag/v1.7.0)

### Added

- Updating to Angular 18 and dependencies.
- Change in the navbar, with dropdown logout and settings.
- Creation of configuration component and policy verification.

## [1.6.3](https://github.com/in2workspace/in2-issuer-ui/releases/tag/v1.6.3)

### Fixed

- In credential issuance form, after clicking on remove power icon, don't remove power if user clicks "Cancel"

### Changed

- In credential issuance form, remove back arrow
- In details page, make back arrow bigger
- In credential offer Step 1, center

## [1.6.2](https://github.com/in2workspace/in2-issuer-ui/releases/tag/v1.6.2)

### Fixed

- In credential offer stepper, when clicking refresh button, close popup and don't leave while it's refreshing

## [1.6.1](https://github.com/in2workspace/in2-issuer-ui/releases/tag/v1.6.1)

### Added

- Added customized colors for navbar and logo.

## [1.5.0](https://github.com/in2workspace/in2-issuer-ui/releases/tag/v1.5.0)

### Added

- Search bar in credentials dashboard
- Success popup after creating credential and after sending reminder
- In credential offer step 2, added popup to refresh offer when it is about to expire. If not refreshed, redirects to the home page.
- In details and credential issuance pages, "Back" button

### Changed

- In credentials dashboard, changed order of columns and added color to status indicators
- Send Reminder button is positioned at the bottom of the details page
- In navbar, organization name appears below the username
- Updated button styles in dashboard, form and stepper

## [1.4.3](https://github.com/in2workspace/in2-issuer-ui/releases/tag/v1.4.3)

### Fixed

- Translations are applied to all components

## [1.4.2](https://github.com/in2workspace/in2-issuer-ui/releases/tag/v1.4.2)

### Fixed

- In non-PRD environments, in the first step of the stepper, show a link to access the same-environment Wallet

## [1.4.1](https://github.com/in2workspace/in2-issuer-ui/releases/tag/v1.4.1)

### Added

- Test Wallet url for getting credential offer through same-device flow in the same environment

## [1.4.0](https://github.com/in2workspace/in2-issuer-ui/releases/tag/v1.4.0)

### Added

- Same-device flow: user can get credential with a signel device, without need to scan QR
- Stepper to get credential offer

## [1.3.0](https://github.com/in2workspace/in2-issuer-ui/releases/tag/v1.3.0)

### Changed

- Add new attribute to the credentials view
- Disable the credential view for unknown credentials type

## [1.2.7](https://github.com/in2workspace/in2-issuer-ui/releases/tag/v1.2.7)

### Added

- User is now redirected after send reminder
- A dialog with spinner appears while waiting for server response

### Changed

- Floating elements are unified, there is only dialogs with confirm and error styles.
- Unified styles (Blinker font, primary color)

### Fixed

- Sort arrow and header style corresponds to relative column state (sorting or not sorting)

## [1.2.6](https://github.com/in2workspace/in2-issuer-ui/releases/tag/v1.2.6)

### Changed

- Refactor architecture to Standalone

## [1.2.5](https://github.com/in2workspace/in2-issuer-ui/releases/tag/v1.2.5)

### Fixed

- When logging out, the cache is cleared, and the session with the identity provider is terminated

## [1.2.4](https://github.com/in2workspace/in2-issuer-ui/releases/tag/v1.2.4)

### Fixed

- When selecting the power "Certification" with the action "Attest", it didn't allow the credential to be created.

## [1.2.3](https://github.com/in2workspace/in2-issuer-ui/releases/tag/v1.2.3)

### Added

- Added profile env variable

### Fixed

- Fix error in vc serialization from the user data

## [1.2.2](https://github.com/in2workspace/in2-issuer-ui/releases/tag/v1.2.2)

### Fixed

- In credential management, fix "New create credential" button to redirect to proper route
- In credential form as a signer, show mandator form and signer panel after refreshing
- In credential form, fix validation (add length and character restrictions and error messages)
- In credential form, don't allow user to introduce 'VAT-' prefix in organization identifier field
- In credential form, don't add prefix to phone number input after submitting
- In credential form, disable already added power options and show messages when user has no added power options or has a power option without selected action
- In credential form phone input, make label go up only after clicking

## [1.2.1](https://github.com/in2workspace/in2-issuer-ui/releases/tag/v1.2.1)

### Changed

- Fix several bugs

## [1.2.0](https://github.com/in2workspace/in2-issuer-ui/releases/tag/v1.2.0)

### Changed

- The authentication logic has been changed from Role-Based Access Control (RBAC) to Policy-Based Access Control (PBAC) to enhance granularity and flexibility in permission management.

### Fixed

- The literal "Product Offer" has been replaced with "ProductOffering" in the selection of powers.

## [1.1.8](https://github.com/in2workspace/in2-issuer-ui/releases/tag/v1.1.8)

### Fixed

- In credential procedures table, differentiate active sort arrow

## [1.1.7](https://github.com/in2workspace/in2-issuer-ui/releases/tag/v1.1.7)

### Changed

- In credential procedures list, add limit to name column width and change title to "Full name"
- In credential procedures list, change datetime format of "updated" column
- In credential procedures list, change pagination to 10/25/50 visible objects at a time.

### Fixed

- In credential procedures table, make sort arrow always visible
- Fix credential procedures table responsiveness

## [1.1.6](https://github.com/in2workspace/in2-issuer-ui/releases/tag/v1.1.6)

### Fixed

- In credential form, show error 'already added option' every time is needed
- In credential procedures list, don't log them

## [1.1.5](https://github.com/in2workspace/in2-issuer-ui/releases/tag/v1.1.5)

### Fixed

- In credential form, capitalize "mobile phone" placeholder
- In credential form, sort countries dropdown alphabetically
- In credential form, make phone-prefix and country validation independent

## [1.1.4](https://github.com/in2workspace/in2-issuer-ui/releases/tag/v1.1.3)

### Fixed

- Redirect to credentials list after New Credential form submit

## [1.1.3](https://github.com/in2workspace/in2-issuer-ui/releases/tag/v1.1.3)

### Fixed

- Scroll to see more button
- Fav icon

## [1.1.2](https://github.com/in2workspace/in2-issuer-ui/releases/tag/v1.1.2)

### Fixed

- The display name of the user logged in is now using the first name and last name of the user instead of the email

## [1.1.1](https://github.com/in2workspace/in2-issuer-ui/releases/tag/v1.1.1)

### Fixed

- In credential details page, show Send reminder button only if VC status is WITHDRAWN or PEND_DOWNLOAD

## [1.1.0](https://github.com/in2workspace/in2-issuer-ui/releases/tag/v1.1.0)

### Added

- Sorting by status, name, and updated date in the credentials list in Backoffice
- Requirement of at least one power in the credential creation form

### Changed

- Issuance API contract
- Phone number optional in credential creation form
- Changed DomePlatform power to Certification ("Upload") power
- Button "DOCS" on Home Page now points to the Knowledge Base
- Button "LearnMore" on Home Page now points to the Knowledge Base
- "Dome" text from powers now displayed with proper capitalization

### Removed

- In home wallet section, verifier link and introductory text

### Fixed

- In home wallet section, QR and link were not set as env variable
- Entire row in credentials list is now clickable in Backoffice
- Display of Mandator information in credential details view
- Removed the power combo box from the credential details view as it was unnecessary
- Placeholder text now displayed for Mandator in credential creation form (previously showed dummy data)
- Prevented selection of the same power more than once in credential creation form
- Restricted issuance without a signature in the Flux module
- Hidden signer row and buttons based on user role
- Link to wallet added on Home Page
- QR code linking to wallet added on Home Page

## [1.0.1](https://github.com/in2workspace/in2-issuer-ui/releases/tag/v1.0.1)

### Changed

- Make sorting of credentials list case-insensitive
- Save credential api path and contract

## [1.0.0](https://github.com/in2workspace/in2-issuer-ui/releases/tag/v1.0.0)

### Added

-Authentication configuration
-Credential Creation
-Credential Managment
-Credential Issuance

## [0.6.0](https://github.com/in2workspace/in2-issuer-ui/releases/tag/v0.6.0)

### Added

- Landing Page
