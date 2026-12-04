# Public site content review — 2 December 2026

The product reference is Robin main `4dd85346`, including SPEC sections 3,
5, 7–13, the current README, product instructions and release-coordinator
confirmation. Product source remains authoritative; this document records
which public claims were checked. No real mail, people, account details,
private app addresses or deployment secrets are used in the illustrations.

## Home page redesign — 4 December 2026

The home page follows the owner's landing-page design. Every claim was
checked against Robin main `b15d458cc` (SPEC, HANDOVER, OPERATIONS and design
notes); nothing on the running instance was read. Changes from the design's
copy, each to stay within what is live:

- No links to `jespern/robin`: the repository is private. The page says the
  code *will* be open source.
- Hero: Robin offers to call the restaurant instead of having called (calls
  need approval), and the delay comes from an airline email (flight tracking
  is parked; flights from booking mail are live).
- Act with Undo is "first up": the calendar initiative path ships switched off.
- Research runs when asked; an errand's last click waits for approval (D28,
  D37). Distillation drops facts carrying links, phone or card numbers or
  credential shapes (brain v2 design note).
- Hosting: "soon", described by the actual plan (dedicated server, TPM-sealed
  disks, Tailscale, passkey unlock), not a confidential VM. Self-hosting is
  macOS today, Linux next. Backups: archives encrypted, not every backup.
- Reading and writing: readers are read-only; only the actor writes, every
  send approved (mail sending is still off). The kill switch stops actions,
  not reading. No erase-everything claim; mail is never permanently deleted.
- Marketplace: the signed add-on directory exists; the open marketplace is next.
- The thalamus routes to the digest; nothing is dropped (I9).

Confirmed as live: all nine integrations, per-connection containers with
network rules and limits, naps and two nightly dreams, plain-text sourced
memory with Forget, verdict labels, the security parts, Suture supervision,
local logs and approval-gated sends.

The hero chat view is drawn, not a capture: it is labelled as an image and
shows only real interface elements. The graph image is the real GraphView
over the synthetic preview data (`assets/screens/provenance.json`). The
earlier captures and scenario gallery are no longer on the home page.

## Open source, Cortex and captures — 4 December 2026

- Open source: on the owner's word ("pretend it's open source now"), the trust
  and access sections say the code *is* open source on GitHub.
- Architecture → Cortex now describes Brain v2 as live (SPEC D106 and D109,
  `deploy/brain-v2-design-note.md`, HANDOVER 4 December; Robin main
  `b15d458cc`): three input rings, per-thread distillation with code dropping
  links, phone and card numbers and credential shapes, two separate nightly
  dreams (only the owner-reflection dream changes instincts; the world dream
  has a few read-only lookups), naps, `/dream`, the Dreams view, the brain pack
  for chat and background work, and the clean consumers (mail triage, loop
  settlement, inbound calls) that never read learned memory. The private
  GitHub backup and calendar `auto_notify` are described as off until the
  owner sets them up. The earlier claims that outbound calls get an approved
  brief and that personal sessions exclude work memory were dropped: chat
  turns are still context-unknown and read all lines.
- State and memory: the pgvector/semantic-search sentence is replaced; D105
  removed semantic search and embeddings.
- The SPA captures, scenario gallery images and `scripts/capture` are removed;
  only the graph image remains, with its provenance. The sections below
  describe those captures historically.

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

The hero is now an unsolicited travel finding: there is no owner prompt,
no tool trace and no completed booking. It combines an Australia departure
on 18 March 2027, a hotel stopover in Singapore and passport expiry on
14 June 2027. It offers an approval-gated consulate call; the travel/traffic
estimates, appointment target and phone number are invented.

Australia does not impose a blanket six-month passport rule. The example
uses an actual entry into Singapore, whose rule was verified against its
[official consular guidance](https://seoul.mfa.gov.sg/consular-services/visa-information/),
including its distinction between immigration clearance and airside transit.
The [Australian guidance](https://singapore.embassy.gov.au/sing/visas-faq.html)
confirms why the example must not attribute that rule to Australia.

Flight monitoring remains parked and background research is not currently
authorized by the product. The public figure explicitly labels this as an
intended workflow with flight monitoring and automatic web checks planned.
This website change does not add either capability or change permissions.
The card itself is rendered by the real NoticeCard component, from a
synthetic notice inserted through the normal store API.

The new graph image uses the actual GraphService and GraphView over a fresh
synthetic store: LinkedIn observations, owner mail threads and calendar
objects, with the existing owner node labelled You. No response was mocked,
no node was added by editing an image, and no private source was read.
Reduced motion is enabled for this capture so the view is shown after its
nodes reach their layout. The graph copy describes existing record and
relationship types; it does not claim that every retained record is already
correctly linked or that similarity search is the graph.

## Selected scenario showcase

Owner selection: 1, 2, 3, 4, 5, 7, 8, 9. These cover trip preparation,
calling businesses, parcel correlation, agreements across channels,
completed work, project catch-up, calendar feasibility and warranty
preparation. The renewal/deadline example was not selected. Weather,
reminders and saving a fact no longer lead the showcase.

Each panel combines a real NoticeCard capture with a concrete description
of the workflow. All records, prices, terms, traffic estimates, replies
and outcomes are synthetic illustrations, not measurements or customer
claims. In particular these captures do not establish that an autonomous
model ran the whole workflow. The existing status and travel-preview
labels retain the boundary for parked flight monitoring and background
research. Public positioning now addresses future customers, with early
access to follow, without claiming public availability today.

## Privacy and terms — 4 December 2026

Added public Privacy Policy and Terms of Service pages for the Google connector.
The operator/contact were explicitly confirmed by the owner. Disclosures cover
Gmail/Calendar data, actual scope categories, external AI/tool processing,
Limited Use and no general-purpose training, retention and backups, revocation
versus deletion, data rights, self-hosted responsibilities and GitHub Pages.
There is no blanket local-only, encryption, automatic deletion or Google approval
claim. See [OAuth submission notes](google-oauth.md) for official sources and
unverified production prerequisites. This edit does not change app behaviour,
permissions or provider account settings.
