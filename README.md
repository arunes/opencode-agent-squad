# opencode-agent-squad

> A structured, hybrid local + cloud multi-agent engineering squad for [OpenCode](https://opencode.ai). Features tiered model escalation, independent cross-model review, and automated task token tracking.

---

## The Agent Team

| Role | Agent | Default Model | Tier | Purpose |
| :--- | :--- | :--- | :--- | :--- |
| **Team Lead** | `team-lead` | `openrouter/minimax/minimax-m3` | Cloud (Smart Reasoning) | Plans with user, delegates to cheapest coder, coordinates reviews, takes over on 3 failures. |
| **Researcher** | `repo-researcher` | `lmstudio/qwen/qwen3.8-27b` | Local (Read-only) | Fast symbol, caller, and pattern discovery via native tools (`grep`, `glob`, `read`). |
| **Junior Coder** | `junior-coder` | `lmstudio/qwen/qwen3.8-27b` | Local | Localized, low-risk changes and straightforward boilerplate/tests. |
| **Mid Coder** | `mid-coder` | `openrouter/deepseek/deepseek-v4-flash-0731` | Cheap Cloud | Multi-file changes, debugging, API updates, and integration work. |
| **Senior Coder** | `senior-coder` | `openrouter/openai/gpt-5.6-luna` | Frontier Cloud | Architectural shifts, concurrency, security, and stubborn failure modes. |
| **Code Reviewer** | `code-reviewer` | `openrouter/google/gemini-2.5-flash-lite` | Independent Cloud | Read-only evaluation against spec and diff with structured verdict codes (`PASS`, `FAIL:<CAT>`). |

---

## Model Selection Strategy

- **Why a Smarter Lead?**
  The Team Lead handles requirement ambiguity, negotiates plans with the user, classifies failure root causes, and directly implements fixes if 3 attempts fail. High reasoning capability is essential to prevent cascading errors across subagents.
- **Why a Different Class / Family for Reviewer?**
  Using a distinct model family (e.g. Gemini reviewing DeepSeek or Qwen output) eliminates shared blindspots, training biases, and sycophancy. An independent reviewer catches subtle defects that the generation model overlooks.
- **Why Local-First Coding?**
  Simple tasks, boilerplate, and codebase discovery run locally for zero inference cost and fast turnaround. Cloud models are invoked only when task complexity warrants escalation.

---

## Task Artifacts (`.tasks/<TASK_ID>/`)

Every task is isolated under `.tasks/<TASK_ID>/` with four core artifacts:

### 1. `spec.md` *(User-owned)*
Requirements and constraints.
```markdown
create a python script that pulls a random quote from internet and shows on the terminal
```

### 2. `plan.md` *(Lead-owned)*
Strategy, constraints, and attempt ledger.
```markdown
# Plan
Status: DONE

## Objective and Requirements
Create a Python script that fetches a random quote from the internet and prints it to the terminal.
- Single-file Python script, stdlib-only (`urllib.request`)
- Handles network/HTTP errors gracefully with non-zero exit

## Attempts
| # | Actor | Result | Validation | Review | Strategy notes |
|---|-------|--------|------------|--------|----------------|
| 1 | junior-coder | partial | syntax PASS, live FAIL | n/a | API defunct; switched to zenquotes.io |
| 2 | junior-coder | success | syntax PASS, live PASS | PASS | All checks green |
```

### 3. `feedback.md` *(Reviewer ledger)*
Categorized verdicts and actionable findings.
```markdown
# Review Feedback: TASK-01

## Lead Validation
- `python3 -m py_compile quote.py` → PASS
- `python3 quote.py` → Live quote printed, exit 0
- Error path test → Graceful error handling on stderr, exit 1

## Verdict
PASS — implementation satisfies the spec and revised plan.
```

### 4. `log.md` *(Automated timeline & Token ledger)*
Timestamped transitions and token consumption updated by `.opencode/plugins/token-logger.ts`.
```markdown
# Task Log: TASK-01
- [2026-08-25T05:20:32Z] **INIT** - Task initialized from spec.md
- [2026-08-25T05:20:32Z] **PLAN_APPROVED** - User approved implementation plan
- [2026-08-25T05:20:32Z] **ATTEMPT_1** - Delegated to junior-coder
- [2026-08-25T05:20:32Z] **ATTEMPT_2** - Delegated to junior-coder (zenquotes.io)
- [2026-08-25T05:20:32Z] **DONE** - Task completed

## Token Metrics
| Agent / Role | Model | Input Tokens | Output Tokens | Total Tokens |
| :--- | :--- | :--- | :--- | :--- |
| `plan` | `openrouter/google/gemini-3.7-flash` | 83,496 | 443 | 84,607 |
| **TOTAL** | | **83,496** | **443** | **84,607** |
```

---

## Quick Start

1. **Configure Models**: Set your local (LM Studio / Ollama) or cloud (OpenRouter) models in `.opencode/agents/*.md`.
2. **Create a Task**:
   ```bash
   mkdir -p .tasks/TASK-01
   echo "Add healthcheck endpoint to API server" > .tasks/TASK-01/spec.md
   ```
3. **Run OpenCode**:
   ```bash
   opencode
   ```
   Then prompt:
   > *"Work on TASK-01"*
