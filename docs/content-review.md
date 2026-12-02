# Public site content review — 2 December 2026

The product reference is Robin main `4dd85346`, including SPEC sections 3,
5, 7–13, the current README, product instructions and release-coordinator
confirmation. Product source remains authoritative; this document records
which public claims were checked. No real mail, people, account details,
private app addresses or deployment secrets are used in the illustrations.

## Interface captures

The homepage now shows the actual current SPA, including its compact desktop
menu, phone bottom navigation and composer. Four gallery examples show real
Weather, Reminder, FactProposal and CallProposal components. Inputs are
synthetic, seeded into an isolated test store; the running personal instance
was never used. App styles were not changed for the captures. All images were
reviewed for names, personal contact details, hostnames and internal ids.
The only phone number shown is the reserved fictional `+1 202 555 0144`.

This trades live demo interactivity for fidelity, privacy and a static site:
approval buttons inside a capture cannot place a call. The card gallery
itself supports keyboard, swipe, explicit pause, reduced motion and a no-JS
fallback; its animation never requires a backend or a private app request.

## Current product

- Chat, Inbox and source views; Mail folders/HTML/translations, messaging,
  calendar, full-text search and extracted PDF text.
- Native Postgres graph, people, organisations, matters, briefs and evidence.
- Orders and parcel tracking, loops, reminders and scheduled tasks.
- In-app voice, dial-in and approved outbound phone calls, transcripts,
  listen-in and takeover.
- Configurable Maps, Weather, research, YouTube, carrier tracking, Amazon
  and LinkedIn readers. Optional services require configuration/provider access.

## Boundaries confirmed against the running release

- The actuator places calls and commits approved brain changes. Mail actions
  are dry runs; other action executors are not generally enabled. Never claim
  that mail sending or archiving is live.
- Order matching and speaker matching are shadow-only. A score or reading
  does not decide anything. Training/test calls are not authentication.
- Semantic search is disabled; local keyword search is available.
- Live flight monitoring is parked; a browser login is not a tested tracker.
- Purchases are not built. Remote hosting is planned. No public installer
  or hosted service is advertised.
- Automatic loop settlement shipped on this date; it is new and unmeasured.

## Architecture

Go/TypeScript, Postgres 19, local content-addressed files and an encrypted
vault for selected data. Separate databases/roles, confined sources and
parsers, runner-held vendor logins, and a separate approval gate/executor.
Native graph and full-text search, durable journal/readings/jobs, event-driven
workers, process supervision, physical backups/WAL and explicit recovery.
Self-hosting is not local inference: configured model and service vendors
receive their task inputs. No blanket encryption or zero-data-egress claim.

The qmail and Erlang/OTP/Suture references describe influences and a library,
not a claim that Robin is implemented in Erlang.

## Catalog and infrastructure

The add-on catalog is a signed snapshot dated 21 November. The index and its
signature are preserved byte-for-byte; only HTML is regenerated from that
snapshot, and its age/scope is visible. A new signed catalog is a separate
operator release, not a cosmetic web edit. The public renderer does not read
signing keys. Existing provider assets/credits are retained.

Fastmail OAuth/link files, CNAME and .nojekyll remain unchanged. The static
site adds no dependency, analytics, font service or visitor-data backend.

## Cortex model and travel example

The Cortex section follows the owner-agreed version 7 design in the brain
session (`cortex-step1/deploy/cortex-design-note.md` and the step-1 plan).
The session's handover says slices A–E are locally implemented, not pushed;
Dreams UI and baselines remain in progress. The public page labels this as
an agreed design under implementation. It does not claim learned memory or
nightly dreams are operating in the deployed product.

The five parts, two repositories, isolated writer, evidence/context labels,
Undo/veto and policy-only consumers come from that design. Naps and wider
initiative remain later stages. No private brain files or personal contents
were read for this site update.

The hero uses the owner's requested synthetic Australia/passport example:
departure 18 March 2027, expiry 14 June 2027. This is a date comparison,
not a claim that Australia requires six months' passport validity. The
example asks the traveller to check their route's applicable requirements.
The real UI's tool detail disclosure stays collapsed for the hero captures.
