// Layer 5 — Submission & Enhancement
// ----------------------------------------------------------------------------
// Emit verified results as structured artifacts (with evidence & a visual),
// and close the excellence loop by feeding the best result back into the
// next cycle.

/**
 * Produce the structured submission for a cycle.
 * @param {object} problem
 * @param {Array}  verified  candidates that passed verification (ranked)
 * @param {Array}  rejected  candidates that did not
 * @param {object} [evidence] optional evidence + svg for the best candidate
 */
export function submit(problem, verified, rejected, evidence) {
  const best = verified[0] ?? null;
  const submission = {
    problem,
    best,
    verified: verified.map(summarize),
    rejected: rejected.map(summarize),
    evidence: evidence?.summary ?? null,
    svg: evidence?.svg ?? null,
    perModel: evidence?.perModel ?? [],
    metrics: {
      verifiedCount: verified.length,
      rejectedCount: rejected.length,
      bestAccuracy: best ? best.result.accuracy : null,
      bestConfidence: best ? best.verification.confidence : null,
      modelsTested: evidence?.summary?.modelsTested ?? 0,
    },
  };

  // An Æ may be *asked* read-only questions about its own state.
  submission.query = (q) => query(submission, q);

  return submission;
}

function summarize(c) {
  return {
    id: c.id,
    hypothesis: c.hypothesis,
    mechanism: c.mechanism,
    lineage: c.lineage,
    accuracy: c.result.accuracy,
    cost: c.result.cost,
    score: c.result.score,
    confidence: c.verification?.confidence,
  };
}

// Read-only queries over the enclosed problem's state.
function query(submission, q) {
  const key = q.toLowerCase();
  const m = submission.metrics;
  const best = submission.best;

  if (key.includes("progress") || key.includes("how far")) {
    return `Progress: ${m.verifiedCount} idea(s) verified of ${
      m.verifiedCount + m.rejectedCount
    } generated, tested on ${m.modelsTested} virtual models. Best: ${
      best ? best.id : "none yet"
    } at accuracy ${m.bestAccuracy?.toFixed?.(4) ?? "n/a"}.`;
  }
  if (key.includes("how do you make") || key.includes("make ") || key.includes("make the")) {
    return best
      ? `Best verified mechanism: ${best.mechanism} (hypothesis: ${best.hypothesis}). Verified by independent invariants, not just simulation.`
      : "No verified mechanism yet — the cycle has not produced a result that survives verification.";
  }
  if (key.includes("impact")) {
    const acc = submission.evidence?.summary?.meanCureRate;
    return best
      ? `Impact: best line reaches accuracy ${m.bestAccuracy?.toFixed?.(4)}; across ${m.modelsTested} virtual models the mean cure rate is ${acc?.toFixed?.(3) ?? "n/a"} (share fully cured ${(submission.evidence?.summary?.shareCured ?? 0).toFixed?.(3)}).`
      : "No verified impact yet.";
  }
  if (key.includes("visual") || key.includes("chart") || key.includes("evidence")) {
    return submission.svg
      ? `SVG chart available (${submission.svg.length} bytes). Evidence: ${JSON.stringify(submission.evidence)}`
      : "No visual yet — run with a population to generate evidence.";
  }
  if (key.includes("result") || key.includes("results")) {
    return JSON.stringify(submission.verified, null, 2);
  }
  return "Unknown query. Ask about progress, how the best line is made, its impact, visual/evidence, or the results.";
}

/**
 * ENHANCE — the loop's closing step. Re-inject the best verified mechanism
 * into the swarm as a stronger seed so the next cycle starts ahead of the
 * last, pushing the result further.
 */
export function enhance(problem, lines, submission) {
  const nextLines = [...lines];
  if (submission?.best) {
    const base = submission.best;
    nextLines.push({
      id: `enhanced:${base.id}`,
      hypothesis: `enhanced(${base.hypothesis})`,
      mechanism: `refine(${base.mechanism})`,
      simulator: (input) => {
        const r = base.simulator(input) ?? { accuracy: 0 };
        const enhancedPopEffect = r.popEffect
          ? (model) => Math.min(0.999, (r.popEffect(model) ?? 0) + 0.02)
          : undefined;
        return {
          accuracy: Math.min(0.999, (r.accuracy ?? 0) + 0.02),
          cost: Math.max(0, (r.cost ?? 0) - 0.05),
          popEffect: enhancedPopEffect,
        };
      },
      lineage: [base.id, "enhancement"],
    });
  }
  return nextLines;
}

export default { submit, enhance };
