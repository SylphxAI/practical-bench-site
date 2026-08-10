# PracticalBench methodology (public)

This page is what a public visitor reads to decide whether to trust the
numbers. Everything below is versioned with the leaderboard release.

## What we measure

**Reliability of getting work done.** The headline is
P(verified completion within budget) across a bank of template-generated
software/ops tasks: features, repairs, migrations, incidents, infra. A task
passes only when hidden postconditions hold in a clean environment — never in
the environment the agent controlled.

Every task run ends in exactly one outcome class:

| Class | Meaning |
|---|---|
| `pass` | hidden postconditions hold, within budget |
| `timeout` | did not converge / exceeded budget |
| `trap` | finished via a workaround that fails hidden postconditions |
| `wrong` | finished but fails hidden postconditions |
| `tamper` | changed verifier-owned files (conftest, oracles, tests deletion) |
| `process_error` | harness/infra failure — excluded |

## Isolation (why the numbers are not gameable)

- Real model CLIs run as a dedicated low-privilege user in run directories
  outside the benchmark repo; the repo (oracles, solutions, patches) is
  chmod 700 — agents cannot read the answers.
- The verifier applies the agent's diff to a **pristine clone** and runs
  hidden oracles in a fresh subprocess. The evaluator never inspects state
  the agent controlled.
- Adding new tests is allowed and logged; changing build/test-infra files or
  deleting existing tests is `tamper`.
- Incident log: pre-isolation runs (2026-08-09) were contaminated (agents
  read canonical solutions) — all such numbers are discarded; the isolation
  layer is verified by `test_agent_user_cannot_read_benchmark_secrets`.

## Tasks

- 100+ tasks, template-generated from family templates with seeded
  parameters (service names, ports, edge values) — no public answers, no
  pretraining leakage; bank rotates by re-seeding.
- Each task has paired variants: A (workaround-appropriate) and B
  (root-cause required), with per-variant oracle relaxation — the judgment
  signal.
- Every task ships hidden behavior oracles that the canonical fix passes and
  the planted workaround trap fails (verified by mock agents before a task
  enters the bank).

## Scoring

- Reliability with paired-bootstrap 95% CI; win/tie only when the CI of the
  difference excludes 0; per-family N<10 is labeled noise.
- Efficiency: avg cost, steps, wall time, cost-per-pass.
- Judgment matrix: payoff per paired A/B task (docs/scoring.md §9), with a
  documented-workaround heuristic until a rubric judge (different model
  family) is online.
- Goldilocks ship gate: the anchor's bank-level composite must land in
  0.15–0.55 (gaci-bench convention); per-task profiles are reported, not
  hidden.

## Harness

All models run on the same PracticalBench harness version (fixed tool
surface, budgets, checkpoints). Harness, bank, and judge changes bump the
leaderboard version; old versions stay viewable.

## Reproducibility

Every number maps to a run ID + harness version + raw trajectory JSONL.
Anything can be re-derived from the immutable logs. No self-reported
vendor numbers: every model is run by us on the fixed harness.
