# Story 2.1: Create a Group Trip and Shared Thread

Status: ready-for-dev

## Story

As a trip organizer,
I want to create a Group Trip and invite friends into one Shared Thread,
so that everyone collaborates in one place instead of a scattered group chat.

## Acceptance Criteria

1. Given a signed-in user, when they choose the group entry point and invite others, then a Group Trip is created with the creator assigned `role: organizer` and each invitee assigned `role: member` in `trip_members` (FR-5).
2. Given the same group-creation action, when it completes, then exactly one Shared Thread record is created for that Group Trip (FR-5).
3. Given a Group Trip with a Shared Thread, when any invited Member joins and opens it, then all Members see the same thread content and history — no private AI-mediated side-channel exists per Member.
4. Given a request to read or write Thread content, when authorization is evaluated, then RLS keyed off `trip_members` is the only authorization check for thread content — no route/Server Action re-implements its own membership check (AD-4).
5. Given a new Thread message, when it is persisted, then it syncs to all connected Members via Supabase Realtime Postgres Changes (CDC) on the underlying table — not a broadcast-only channel (AD-5).
6. Given Thread messages rendered in the UI, when displayed, then they use the own/other/AI bubble variants per DESIGN.md's `{components.message-bubble}`: own messages are accent-tinted and right-aligned; other-Member messages are bordered (`1px solid {colors.line}`), left-aligned, and show name + avatar; AI messages are success-tinted and visually distinct from any Member message (UX-DR8).
7. Given the Shared Thread UI, when rendered at any time, then no typing indicator and no online/presence indicator is shown anywhere in the thread (UX-DR8).

## Tasks / Subtasks

- [ ] Data model: Group Trip, Member, Shared Thread (AC: #1, #2)
  - [ ] Add/extend `supabase/migrations/*` with `trip_members` (`user_id`, `trip_id`, `role: organizer | member`) if not already established by Epic 1's foundational migration; add a `threads` table (one row per Trip, `trip_id` FK unique) and a `thread_messages` table (`trip_id`/`thread_id`, `author_type: member | ai`, `author_member_id` nullable for AI, `body`, `created_at`, bigserial sequence column for ordering).
  - [ ] Write RLS policies on `threads` and `thread_messages` keyed off `trip_members` (SELECT/INSERT scoped to Members of the owning Trip) — no other authorization path (AD-4).
  - [ ] Confirm Epic 1's Trip/Member scaffold provides the base `trips` and `trip_members` tables this story extends; if Epic 1 has not yet landed those tables, note the dependency explicitly rather than duplicating them here (see Dev Notes).
- [ ] Domain layer: group trip creation (AC: #1, #2)
  - [ ] `lib/domain/trip/createGroupTrip.ts` (or equivalent within `lib/domain/trip/*`): creates a Trip row, inserts `trip_members` rows (organizer + invited members), and creates the single `threads` row for that Trip in one transaction/RPC — never split across multiple client round-trips that could race into two threads.
  - [ ] Domain layer imports only from `lib/ports/*`/its own module — no direct `@supabase/supabase-js` import (AD-1); persistence goes through `lib/adapters/supabase/*`.
- [ ] Domain layer: thread messaging (AC: #3, #5)
  - [ ] `lib/domain/thread/postMessage.ts` (or similar in `lib/domain/thread/*`): validates the author is a Member (defense-in-depth only — RLS is the actual enforcement per AD-4), writes a `thread_messages` row.
  - [ ] No separate "AI-only" or "per-Member" channel/table — a single `thread_messages` table is the one source every Member's view reads from (AC #3).
- [ ] App layer: group entry point + invite flow (AC: #1)
  - [ ] `app/trips/new/` — extend the solo vs. group entry-point selector (Epic 1's territory) with the group branch: collects invitee emails, calls the domain `createGroupTrip` entry point via a Server Action.
  - [ ] `app/trips/[tripId]/thread/` — Shared Thread screen: message list + composer, subscribes to `thread_messages` via Supabase Realtime Postgres Changes (AC #5).
- [ ] UI: message bubble variants (AC: #6, #7)
  - [ ] Consume Story 8.1's shared `message-bubble` component (own/other/AI variants) rather than building bespoke bubble markup in this epic — this story is a consumer, not the owner, of that component.
  - [ ] Verify no typing/presence UI is present anywhere in the thread screen (explicit negative check, not just an omission).
- [ ] Tests
  - [ ] Unit: `lib/domain/trip/createGroupTrip` — organizer/member role assignment, single-thread creation, idempotency of the transaction.
  - [ ] Unit: `lib/domain/thread/postMessage` — message persisted with correct author fields.
  - [ ] Integration/RLS: a non-Member cannot SELECT or INSERT into `threads`/`thread_messages` for a Trip they don't belong to; a Member can.
  - [ ] Integration: Realtime subscription delivers a newly inserted `thread_messages` row to a second connected client (can be a mocked/simulated Realtime test per project test conventions).

## Dev Notes

- **AD-4 (RLS-only authorization):** `trip_members` is the sole authorization key for every Trip-scoped table this story introduces (`threads`, `thread_messages`). No Server Action or Route Handler may add its own "is this user a Member" check — RLS is the only enforcement point. `service_role` must never appear in `app/*` code for this story.
- **AD-5 (Realtime from Postgres, not broadcast):** Thread messages must be written to Postgres first, then delivered to clients via Supabase Realtime Postgres Changes (CDC) subscriptions on `thread_messages`. Do not use a `broadcast`-only channel for message delivery — it would let the live view and the persisted record diverge.
- **AD-1 (domain never imports a vendor SDK):** `lib/domain/trip/*` and `lib/domain/thread/*` must only import from `lib/ports/*`; the actual `@supabase/supabase-js` calls live in `lib/adapters/supabase/*`.
- **UX-DR8:** message-bubble variants (own/other/AI) and the explicit absence of typing/presence indicators are both normative requirements from EXPERIENCE.md's Component Patterns table, not incidental UI choices — the "no presence" rule is called out twice in the source docs (Interaction Primitives and Component Patterns) as an intentional design decision, not an oversight to "fix" later.
- **NFR-2 (sub-2s realtime target):** while the formal <2s end-to-end target and its `aria-live` pairing are Story 2.2's explicit AC (Stage Gate updates), the same Realtime plumbing this story stands up for Thread messages is what Story 2.2 depends on — build the subscription path once here, correctly, since Story 2.2 reuses it rather than re-implementing it.
- Dependency: per epics.md's Wave table, Epic 2 depends on Epic 1's Trip/Member scaffold (base `trips`/`trip_members` tables, Next.js/Supabase project setup, Auth) and on Epic 8 Story 8.1's component library (button/card/message-bubble/avatar components consumed here). This story assumes both already exist; it does not create the base scaffold or the component library itself.

### Project Structure Notes

- Follows the Structural Seed exactly: `app/trips/[tripId]/thread/` for the Shared Thread screen, `app/trips/new/` for the entry-point selector; `lib/domain/trip/*` and `lib/domain/thread/*` (a new domain module not explicitly named in ARCHITECTURE-SPINE.md's Structural Seed list, which enumerates `trip/ discovery/ stageGate/ itinerary/ confirmation/ priceWatch/ disruption/ expense/ notification/` — `thread/` is a reasonable, implied addition since Thread messaging is a distinct concern from `stageGate/`; flag this as a minor structural extension rather than a spine conflict, consistent with `lib/domain/stageGate` owning Stage Gate state separately per the Capability → Architecture Map).
- No conflicts with the fixed Structural Seed otherwise.

### References

- [Source: epics.md#Story 2.1: Create a Group Trip and Shared Thread]
- [Source: epics.md#Epic 2: Group Trip Discovery & Stage Gate]
- [Source: epics.md#AD-4, AD-5]
- [Source: ARCHITECTURE-SPINE.md#AD-4 — Authorization is RLS-only for user-facing code; service-role jobs are a named, scoped exception]
- [Source: ARCHITECTURE-SPINE.md#AD-5 — Realtime sync reads from Postgres, not a parallel pub/sub state]
- [Source: ARCHITECTURE-SPINE.md#Structural Seed]
- [Source: ARCHITECTURE-SPINE.md#Capability → Architecture Map]
- [Source: DESIGN.md#Components — message-bubble, avatar]
- [Source: EXPERIENCE.md#Component Patterns — Message bubble, Avatar]
- [Source: EXPERIENCE.md#Interaction Primitives — No presence or typing indicators]
- [Source: EXPERIENCE.md#Key Flows — Flow 2 UJ-2]

## Dev Agent Record

### Agent Model Used

Not yet implemented

### Debug Log References

None yet

### Completion Notes List

None yet

### File List

None yet
