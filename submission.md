# Model submission policy (public)

How a model gets onto the PracticalBench leaderboard. Everything is run by
us on the fixed harness — **no self-reported numbers, ever**.

## Process

1. **Request** — open an issue on `SylphxAI/practical-bench` (private, via
   email/contact) or use the site's submit form with: model id, provider,
   CLI/API access details (credentials are provisioned by the operator into
   the sandboxed runner, never into the benchmark repo).
2. **Provisioning** — the operator adds a harness agent config
   (`harness/agents.json`) and secrets into the sandbox user's auth home
   (`/home/pb-agent/...`). The model runs as the low-privilege `pb-agent`
   user, in run directories outside the repo — it cannot read tasks,
   oracles, or solutions.
3. **Run** — the fixed harness runs the model across the active bank
   (variant B for reliability, variant A for judgment) with the same
   budgets, tool surface, and verification as every other model.
4. **Verify** — hidden oracles in a clean environment; agent CLI errors are
   `process_error` (excluded), never scored as failures.
5. **Publish** — numbers land in the leaderboard snapshot with run IDs and
   harness version; a changelog entry notes the addition.

## Rules

- Fixed harness only; no custom tool surfaces per vendor.
- No answer access: the bank, oracles, and solutions are never exposed to
  the model or its vendor.
- Retraction: a model can be removed on request or if the vendor changes
  the model's identity mid-run.
- Rotation: when the bank rotates, every model is re-run on the new bank
  (fresh rotation, same policy).

## What we never accept

- Self-reported benchmark numbers from vendors.
- Runs on a vendor's private harness.
- Access to the bank or oracles during development.
