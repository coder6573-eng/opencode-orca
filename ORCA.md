# Orca AI — Engineering Platform

Orca AI is an experimental engineering-organization layer built on top of OpenCode. It aims to turn a single coding-agent workflow into a coordinated team of AI engineers while retaining OpenCode's existing model providers, tool execution, filesystem access, terminal, Git, permissions, and session infrastructure.

Orca is an independent fork and is not affiliated with or endorsed by the OpenCode maintainers.

## Product goal

The project owner gives one request to a persistent Main Agent Manager. The manager owns delivery: it understands the request, creates a plan, decides which specialist agents are needed, assigns bounded work, coordinates dependencies, handles disagreements, requests independent verification, integrates completed work, and reports the result to the owner.

The owner should not have to manually coordinate individual developers or resolve routine engineering disagreements.

## Core principles

1. **Preserve the OpenCode engine.** Reuse its LLM/provider integrations, sessions, tools, permission model, jobs, event bus, Git and worktree services. Do not fork or duplicate these systems without a demonstrated need.
2. **Dynamic teams, not a fixed cast.** The manager chooses specialist roles for each project and task. Backend, frontend, QA, security, documentation, and architecture are examples, not a mandatory hardcoded roster.
3. **Real work, not simulated status.** An agent is active only when it has a real task, execution session, output, and recorded state. UI activity must be derived from persisted events and job state.
4. **Bounded ownership.** Each task has an owner, scope, acceptance criteria, dependencies, and expected deliverables. Prefer separate worktrees for concurrent changes to reduce file conflicts.
5. **Explicit collaboration.** Agents share decisions, interfaces, findings, blockers, and handoff summaries through a durable team/task communication layer. They must not rely on hidden chat context.
6. **Independent verification.** Completion requires evidence such as tests, type checks, build results, or review findings. A worker saying "done" is not sufficient.
7. **Owner authority and safety.** The owner controls project goals and approval boundaries. Destructive operations, publishing, secret access, and final integration must respect OpenCode permissions and explicit policy.
8. **Provider flexibility.** Use models already configured in OpenCode. Do not assume a particular free model is permanently available; free tiers and quotas are provider-controlled and can change.

## Target architecture

### Owner workspace
A project view with one primary conversation to the Main Agent Manager, plus a transparent view of plans, tasks, active workers, decisions, blockers, diffs, verification, and delivery history.

### Main Agent Manager
A persistent project-level coordinator responsible for:
- clarifying acceptance criteria when necessary;
- decomposing requests into tasks and dependency relationships;
- selecting or defining specialist roles at runtime;
- assigning work and choosing suitable configured models;
- monitoring task state and handling retries or reassignment;
- resolving conflicts using architecture contracts and project requirements;
- coordinating QA, review, and integration;
- producing an evidence-based completion report.

### Dynamic specialist agents
Specialists are scoped execution workers, not independent project owners. Each receives a task brief, relevant context, interface contracts, constraints, and acceptance criteria. Each returns changes, test evidence, decisions, and unresolved risks.

### Durable orchestration layer
A new Orca domain should own project plans, tasks, assignments, dependencies, agent runs, messages, decisions, approvals, and verification records. This state must survive server restarts. OpenCode's existing job/session persistence is useful infrastructure, but it does not by itself provide the full project-management domain.

### Execution and integration
Use OpenCode sessions and tools for actual coding. Use existing worktree and Git capabilities where the environment supports them. Each worker should have a clearly bounded workspace. An integration step validates changes against the target branch before merging.

### Quality gate
A task can move to verified only when its configured checks pass or an explicit, visible exception is recorded. QA should be able to reproduce failures and send focused repair tasks back to the responsible worker.

## Existing OpenCode foundations

The fork already contains useful building blocks:
- packages/core/src/agent.ts and packages/schema/src/agent.ts: agent definitions and modes.
- packages/core/src/session/subagent-job.ts, packages/core/src/session/subagent-depth.ts, and packages/core/src/job.ts: child-agent execution, depth limits, background jobs, and recovery.
- packages/core/src/session.ts and packages/core/src/session/: session lifecycle, messaging, execution, and durable history.
- packages/core/src/worktree.ts and packages/core/src/git.ts: worktree and Git operations.
- packages/core/src/bus.ts and the event/schema packages: event-driven updates.
- packages/core/src/model.ts and provider modules: configured model discovery and execution.

These are implementation entry points, not proof that the complete Orca organization already exists. In particular, Orca still needs its own durable task graph, manager policy, agent assignment and collaboration protocol, integration workflow, and owner-facing product experience.

## Implementation roadmap

### Phase 0 — Repository foundation
- Establish Orca's product scope and architecture.
- Map existing OpenCode primitives before changing them.
- Keep development isolated on an Orca branch and preserve upstream dev.

### Phase 1 — Durable orchestration domain
- Define validated schemas for projects, plans, tasks, dependencies, assignments, agent runs, messages, decisions, approvals, and verification.
- Add durable storage and event definitions.
- Expose a small internal service API with lifecycle transitions and invariants.
- Add unit tests for task state transitions, dependency rules, and recovery.

### Phase 2 — Main Agent Manager
- Add a manager role and structured planning contract.
- Let the manager create task records and select specialist definitions dynamically.
- Dispatch tasks through existing session/subagent execution primitives.
- Persist handoffs and manager decisions; recover in-progress work after restart.

### Phase 3 — Collaboration and parallel execution
- Add task-scoped agent messages and shared project decisions.
- Add dependency-aware scheduling and concurrency limits.
- Assign isolated worktrees when available; detect and report workspace limitations.
- Add conflict escalation and manager-owned resolution.

### Phase 4 — Verification and delivery
- Add QA/reviewer tasks with explicit acceptance criteria.
- Capture test, lint, type-check, and build evidence.
- Add integration checks and owner approval gates.
- Produce a delivery report containing commits, changed files, checks, and known limitations.

### Phase 5 — Owner experience
- Build an Orca workspace around the existing OpenCode application.
- Show real task and worker state from the orchestration service.
- Provide responsive project monitoring and manager chat.
- Keep the existing OpenCode coding experience available.

## Current status

**Partially implemented — not a complete engineering platform yet.**

Implemented on `orca-foundation`:
- Orca plan, task, assignment, message, status, and verification schemas.
- A Core orchestration service backed by OpenCode's persistent KV/SQLite storage.
- Plan/task creation and listing, task assignment, validated lifecycle transitions, task-scoped messages, and verification recording.
- Dependency validation and automatic readiness promotion after dependencies are verified.
- Server startup registration for the Orca service.
- Initial mobile layout primitives and Orca PWA branding. The existing app already uses a service worker and standalone-capable web manifest.

Not implemented or not yet verified:
- A manager LLM workflow that dynamically plans and dispatches specialist agents.
- Real parallel worker execution and worktree ownership through the Orca task service.
- Public server API endpoints and a live owner-facing Orca dashboard.
- End-to-end QA/review/merge automation.
- A native Android APK build. The current mobile path is the installable PWA; an APK wrapper/build pipeline is a separate step.
- Typecheck, unit-test, browser-test, and Android install verification. Do not treat the new code as validated until CI and device testing pass.

## Mobile and Android delivery

The existing SolidJS app is a responsive web application with a service worker, web manifest, standalone display support, viewport-fit handling, and keyboard inset handling. Orca-specific screens must use the `data-orca-screen`, `data-orca-grid`, `data-orca-card`, `data-orca-task`, and `data-orca-actions` hooks for responsive layouts where applicable.

Mobile acceptance criteria:
- no horizontal overflow at 320px and wider;
- single-column task and agent views on phones, two-column layouts on wider screens;
- safe-area padding for notches and gesture navigation;
- keyboard-aware composer behavior;
- touch-friendly controls and readable form fields;
- installable PWA behavior tested on Android Chrome.

An Android APK must not be claimed until a native wrapper and repeatable signed/unsigned build workflow have been added and tested. The PWA can be installed from the browser in the meantime.

## Development constraints

- Base work on upstream dev; do not rewrite or remove OpenCode functionality just to rebrand the fork.
- Keep new behavior behind experimental APIs or feature flags until it is stable.
- Follow the repository's AGENTS.md, package boundaries, code style, and testing rules.
- Do not claim tests passed unless they were actually run in a suitable checkout and environment.
- Treat Android/Termux support as a separate compatibility target. A mobile interface and local Android execution are different capabilities; neither should be claimed without verification.
