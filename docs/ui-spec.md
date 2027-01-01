# Infinity Æ — User Interface Specification

## 1. Live Console (implemented)

**Launch:** `python -m infinity_ae.live_server --port 8765`  
**Open:** `http://127.0.0.1:8765`

Stdlib-only HTTP server + Server-Sent Events. No external packages. You can watch Æ work in real time without anyone reporting to you.

### What you see
- **Status badge:** `connecting…` → `live ●` → `Æ working…` → `Æ is idle and ready for the next problem`
- **Submit panel:** Problem ID, Domain dropdown (17 field profiles loaded live from `/api/domains`), Goal, comma-separated primary metrics, "Charge Æ → Run live" button
- **Test challenges:** HIV/AIDS, Moving Sofa, Kryptos K4 (one click each, runs live)
- **Stats:** Events count, Negatives archived, Current tier, Last quality grade
- **Live event stream:** every stage transition, crafted candidate, killed candidate (with failure mode + boundary), quality gate, instrument bridge, debate verdict, and final completion — appends in real time

### API
| Endpoint | Method | Purpose |
|----------|--------|---------|
| `/` | GET | Dashboard HTML |
| `/events` | GET | SSE live stream (replays history on connect) |
| `/api/events` | GET | Full event history as JSON |
| `/api/state` | GET | Running flag, last result, error, event count |
| `/api/domains` | GET | All 17 domain profiles (purpose, oracle, criteria, hard laws) |
| `/work` | POST | Submit a problem dict to run live |

### Event kinds
`triage`, `run_started`, `stage`, `candidates`, `negative`, `quality`, `instrument_bridge`, `debate`, `run_completed`

Each event has: `event_id`, `run_id`, `seq`, `kind`, `message`, `data`, `timestamp_utc`.

---

## 2. The "prettier, bolder" UI to build next

The console above is functional and honest, but deliberately minimal. Once the integration is stable, here is the design for the next-generation interface:

### Design language
- **Name:** Infinity Æ — Engine of Artificial Excellence
- **Palette:** deep indigo `#0B1020`, panel `#121A32`, cyan accent `#5AD1C8`, gold `#F5A623` for gates, emerald `#3FB950` for surviving candidates, crimson `#E74C3C` for archived negatives
- **Typography:** Inter for prose, JetBrains Mono for traces/specs/hashes, Latin Modern Math for formal proofs
- **Tone:** formal, dignified, never hype — every claim tagged with its confidence tier and evidence provenance

### Screens
1. **Command Deck** — choose a domain (17 tiles grouped by Discipline: Hard Science, Formal, Engineering/Tech, Humanities, Artistic, Social/Economic), state a goal, tune budget caps, and charge Æ. Live trace pane streams stage-by-stage with animated stage ring (Frame→Survey→Craft→Simulate→Falsify→Verify→Learn→Report).
2. **Evidence Ledger** — two views: the append-only negative archive (hash-chain visualizer, every killed candidate, failure mode, boundary condition) and the oracle receipt log (`stub::` vs `oracle::` clearly distinguished).
3. **Claim Graph** — interactive node/edge view of claims, assumptions, falsification cascades, and cross-domain links. Falsified assumptions visibly strike through dependent claims.
4. **Instrument Bay** — catalog of reachable devices (microscope, scanner, printer, spectrometer, rigs, GPU nodes), live connection badges (`connected` vs `emulated`), capture commands, and the sim→real residual chart.
5. **Debate Chamber** — multi-judge positions (adversarial critic, domain expert, formal prover, human lead), consensus status, dissenting opinions, and the promotion gate explicitly shown.
6. **Report Gallery** — the six-section release-gated dossier rendered in the domain's unique formal style (clinical_precision, structural_rigor, field_elegance, materials_composition, proof_formality) with SVG visuals and synthesized audio narration scripts.
7. **Human Gates** — one place for pending approvals: actuation requests (exact phrase), dual-use freezes, partner proposals (WHO/IARC/UICC), manufacture pathway authorizations, and the instant kill switch.
8. **Self-Audit** — Æ's completeness report, calibration reliability curves (Brier score), hardcoding fraction vs 1e-7 ceiling, and self-reflection amendment history.
9. **Interaction Portal** — drop ideas, research, or questions; respond with brainstorm / correction / encouragement; every exchange logged.

### Non-negotiables in every screen
- Confidence tier always visible, never simplified away
- `stub_dry_run` always tagged — never displayed as real-world proof
- "Release withheld" shown until verified + dual-use cleared + human sign-off
- Kill switch always one click away
- No neural-network "intuition" panel — every output traces to a rule, receipt, or archived negative

---

## 3. What is NOT demo-frozen
- The engine routes by `Domain` and `Discipline` (17 fields), deriving candidate actions, metrics, hard laws, and verification style from `DomainProfile` + `ProblemSpec`.
- `AdaptiveCraftStage`, `AdaptiveSimulateStage`, `AdaptiveFalsifyStage`, `AdaptiveLearnStage` derive everything from the signed spec. No HIV-specific constants in the core loop.
- The UI dropdown loads `/api/domains` live; metrics and hard laws populate from the selected profile.
- Test challenges (HIV/AIDS, Moving Sofa, Kryptos K4) are optional presets, not baked into the loop.
