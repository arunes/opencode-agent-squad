---
name: task-workflow
description: Governs task IDs, Lead/Implementor/Reviewer handoffs, review retries, context packages, and three-failure takeover. Use for delegated software tasks and `.tasks/<TASK_ID>` artifacts.
---

# Task Workflow

This skill defines workflow-wide state and lifecycle rules. Agent files define role-specific behavior.

## Artifacts

- Task specs live in `.tasks/<TASK_ID>/spec.md`
- Task plans live in `.tasks/<TASK_ID>/plan.md`
- Review feedback lives in `.tasks/<TASK_ID>/feedback.md`
- Execution logs live in `.tasks/<TASK_ID>/log.md`

When a literal task ID such as `TSK-01` is provided, resolve all artifact paths and include the literal ID and paths in every delegation. Do not invent an ID for an untracked task.

## Ownership

- `spec.md`: user-owned source of scope and requirements; agents must not rewrite it.
- `plan.md`: Lead-owned strategy and compact task state.
- `feedback.md`: Review feedback ledger. The Reviewer produces structured evaluation and the Lead appends entries to `feedback.md`. Earlier review entries must remain available.
- `log.md`: Lead-owned timestamped activity log and token/metrics ledger.
- Application code and tests: Implementor-owned during attempts 1-3; Lead-owned in direct or takeover mode.

For work without a task ID, keep equivalent state in the Lead session and pass focused context directly. Do not create artifact ceremony for a trivial task.

## Compact Task State

For a planned task, the Lead keeps `plan.md` current without copying source files or the full spec. Scale detail to complexity and include:

```markdown
# Plan
Status: PLANNING | IMPLEMENTING | REVIEWING | TAKEOVER | DONE | BLOCKED

## Objective and Requirements
## Constraints and Acceptance Criteria
## Repository Context
## Strategy and Affected Areas
## Verification
## Risks, Decisions, and Unknowns
## Attempts
```

`Attempts` records compact attempt number, result, checks, review status, and strategy changes. `feedback.md` remains the authoritative review history.

## Tool and Model Hierarchy

Use the cheapest reliable layer that can answer the question:

1. Deterministic tools for file discovery, exact references, diffs, compiler output, test execution, and repository state.
2. A local bounded worker to interpret or compress targeted results when doing so replaces substantial context processing.
3. The strong Lead or Reviewer model for requirements, architecture, planning, diagnosis, tradeoffs, and final judgment.

Do not invoke a worker when a direct glob, grep, read, diff, or test command is enough. Do not send whole repositories, unchanged files, repeated instructions, full review history, or large raw logs to an expensive model by default. Preserve paths to raw evidence and retrieve it whenever compression may hide a decision-critical detail.

OpenCode selects models statically per agent definition. Capability routing is therefore expressed by role selection, not a fictional runtime router:

- Lead: strong reasoning and architecture model (`team-lead`).
- Implementor: strongest practical coding/tool-use model configured for normal work (`junior-coder`, `mid-coder`, `senior-coder`).
- Reviewer: strong reasoning model, preferably from a model family independent of the Implementor (`code-reviewer`).
- Context research: `repo-researcher` — a local model for focused read-only exploration and compression. Fills the `context-worker` role.

The `pre-reviewer` role (local model for cheap diff/log triage) is optional. If not defined, the Lead performs light diff inspection directly before sending to the Reviewer. When a `pre-reviewer` agent is configured, register it and reference it here.

For unusually difficult or sensitive implementation, the Lead may implement directly rather than forcing a weak coding attempt. If a different configured model is required, changing the agent model requires an OpenCode restart; agents must disclose this limitation instead of claiming an automatic model switch.

## Context Packages

Delegations should reference artifact paths and raw evidence rather than duplicate them.

An Implementor package contains only:

- task ID and resolved paths
- current attempt number and bounded assignment
- requirements and acceptance criteria relevant to that assignment
- current strategy, constraints, relevant files/symbols, and existing patterns
- verification expected
- latest actionable feedback for retries, plus pointers to older history

A Reviewer package contains only:

- task ID, resolved paths, actor, and implementation attempt identifier
- implementation report and changed-file/diff summary
- checks run and compact failure analysis
- known risks or unresolved claims

The Reviewer retains access to the actual spec, plan, diff, source, tests, and raw command output when needed. Summaries never replace evidence.

## Task Isolation

Each task is a self-contained unit of work. Agents MUST NOT read or reference artifacts from other tasks unless the Lead explicitly provides them as cross-task context.

- The Lead scopes every delegation to the current `TASK_ID` only.
- The Lead must instruct each subagent to ignore `.tasks/` folders other than the current task.
- Subagents must treat files outside the current task's scope as irrelevant, even if they are visible in the workspace.
- When reviewing, the Reviewer evaluates only against the spec and plan for the current task — not against unrelated task artifacts.
- If a subagent discovers that old task artifacts are visible and potentially misleading, it must report this to the Lead rather than silently incorporating them.

## Lifecycle

1. The Lead extracts requirements and inspects targeted repository context, optionally using `repo-researcher` for a focused high-volume question. Initializes or updates `.tasks/<TASK_ID>/log.md`.
2. The Lead chooses direct execution or a complexity-scaled plan in `plan.md`. **The user must explicitly approve the plan before any implementation begins.**
3. For delegated work, the Lead sends an Implementor package for attempt 1, 2, or 3 (Attempt 1: `junior-coder` or `mid-coder`; Attempt 2: `mid-coder` or retry; Attempt 3: `senior-coder`).
4. The Implementor edits and verifies, then returns a compact standardized implementation report (`Implemented:`, `Files Changed:`, `Validation:`, `Remaining Risks / Limitations:`).
5. For substantial diffs or noisy logs, the Lead may do a light diff inspection directly, or use a `pre-reviewer` agent if one is configured. Skip it for small clear changes.
6. The Lead sends a Reviewer package to the independent Reviewer.
7. The Reviewer evaluates the evidence, returning a structured verdict with categorized findings. The Lead records the review into `feedback.md` and logs the transition in `log.md`.
8. The Lead independently chooses pass, focused retry, re-plan, context gathering, clarification, environment diagnosis, or takeover based on evidence.

## Execution and Token Logging (`log.md`)

For each task, `.tasks/<TASK_ID>/log.md` tracks high-level lifecycle events with ISO timestamps and records token usage at completion:

```markdown
# Task Log: <TASK_ID>

- [YYYY-MM-DDTHH:MM:SSZ] **INIT** - Task initialized from spec.md
- [YYYY-MM-DDTHH:MM:SSZ] **RESEARCH** - Delegated to repo-researcher
- [YYYY-MM-DDTHH:MM:SSZ] **PLAN_PROPOSED** - Plan created in plan.md
- [YYYY-MM-DDTHH:MM:SSZ] **PLAN_APPROVED** - User approved implementation plan
- [YYYY-MM-DDTHH:MM:SSZ] **ATTEMPT_1** - Delegated to junior-coder
- [YYYY-MM-DDTHH:MM:SSZ] **REVIEW** - Delegated to code-reviewer
- [YYYY-MM-DDTHH:MM:SSZ] **REVIEW_RESULT** - Verdict: PASS
- [YYYY-MM-DDTHH:MM:SSZ] **DONE** - Task completed

## Token Metrics
| Step / Agent | Model | Input Tokens | Output Tokens | Total Tokens |
| :--- | :--- | :--- | :--- | :--- |
| TOTAL | | 0 | 0 | 0 |
```

## Review Statuses

- `PASS`: no actionable finding remains.
- `FAIL: IMPLEMENTATION_ERROR`: code is incorrect or incomplete while the strategy is sound.
- `FAIL: PLAN_ERROR`: strategy or sequencing is wrong.
- `FAIL: REQUIREMENT_ERROR`: requirement was misunderstood or is materially ambiguous.
- `FAIL: ARCHITECTURAL_ERROR`: approach conflicts with repository architecture or constraints.
- `FAIL: MISSING_CONTEXT`: identified task/repository evidence is absent.
- `FAIL: MISSING_TEST`: required or materially important verification is absent.
- `UNCERTAIN: REVIEWER_UNCERTAINTY`: available evidence cannot support a defensible judgment.
- `BLOCKED: ENVIRONMENT_TOOLING_ERROR`: validation is blocked independently of implementation correctness.

Every `FAIL:` after an Implementor submission counts as one failed implementation review, even when the root cause is the plan or context. This measures unsuccessful cycles, not blame. `UNCERTAIN`, `BLOCKED`, malformed Reviewer output, and pre-review findings do not increment the count.

Before another attempt, the Lead must act on the category:

- implementation or test error: issue a focused correction
- plan or architecture error: revise the strategy
- requirement error: re-read source requirements and clarify when evidence cannot resolve meaning
- missing context: gather the identified evidence
- reviewer uncertainty: supply the missing evidence and re-review the same attempt
- environment/tooling error: isolate the blocker or use an equivalent reliable check

If uncertainty remains after one evidence-gathering re-review, the Lead must adjudicate with raw evidence, request a stronger independent review if actually configured, or ask the user. It must not loop on `UNCERTAIN` or convert uncertainty into `PASS`.

## Three-Failure Takeover

After the third counted `FAIL:` for Implementor submissions:

1. Do not delegate a fourth implementation attempt.
2. Set plan status to `TAKEOVER` and inspect the current implementation, full review ledger, attempt summaries, relevant raw diffs/logs, and additional repository context.
3. Diagnose recurring patterns and classify the root cause. Treat repeated failure as evidence that requirements, context, architecture, or strategy may be wrong.
4. Re-plan with a materially different strategy when evidence warrants it.
5. The Lead implements and verifies directly, then submits `Actor: LEAD_TAKEOVER` and `Implementation attempt: TAKEOVER` to the Reviewer.

A takeover review does not reset the Implementor count and never returns work to the Implementor. After a failed takeover review, the Lead may make one evidence-driven direct correction and request one final review. If that review does not pass, set status to `BLOCKED`, stop automatic retries, and report the evidence and options to the user.

## Completion

On `PASS`, set plan status to `DONE` and report changed behavior, files, checks, and remaining risks. Never claim checks passed when they were not run or were blocked.
