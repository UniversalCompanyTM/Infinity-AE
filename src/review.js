// Layer 1b — Protocol Review (analyze)
// ----------------------------------------------------------------------------
// "Humans and other systems / AIs have already made their work." Infinity Æ
// must *review all protocols by itself* and think about whether to reuse an
// idea or advance it. We model the prior-work corpus as a small knowledge
// base the system consults; it returns per-protocol verdicts:
//   - use      : adopt as-is
//   - advance  : extend / improve
//   - discard  : does not meet the criteria
// This is the "bit by bit" monitoring of what happened in past efforts.

// A small, self-maintained corpus of past protocols per problem id.
// In a real system this would be crawled/fetched; here it is the seed.
const corpus = {
  "hiv-cure": [
    { id: "art", what: "antiretroviral therapy", outcome: "suppression, not cure", advance: false },
    { id: "ccr5", what: "CCR5Δ32 gene editing", outcome: "cure in a few donors", advance: true },
    { id: "vaccine", what: "broadly neutralizing vaccines", outcome: "escape mutants evade", advance: true },
    { id: "shock-kill", what: "latency reversal + depletion", outcome: "reservoir re-seeds", advance: true },
  ],
  "aetheric-compute": [
    { id: "silicon", what: "silicon transistors", outcome: "heat/density wall", advance: true },
    { id: "quantum", what: "quantum qubits", outcome: "decoherence overhead", advance: true },
  ],
  "spacetime-data": [
    { id: "dna-store", what: "DNA storage", outcome: "decays over centuries", advance: true },
  ],
};

/**
 * Survey the prior-work corpus for a problem and emit per-protocol verdicts.
 * @param {string} problemId
 * @param {object} criteria  the problem's criteria (to judge "advance" worth)
 * @returns {{ protocol, verdict, note }[]}
 */
export function reviewProtocols(problemId, criteria = []) {
  const items = corpus[problemId] ?? [];
  const verdicts = items.map((p) => {
    let verdict;
    let note;
    if (p.advance) {
      verdict = "advance";
      note = `prior '${p.what}' hit a limit (${p.outcome}); Æ will take the idea further`;
    } else {
      // Reuse only if it already satisfies every criterion; otherwise discard.
      const satisfies = criteria.length === 0;
      verdict = satisfies ? "use" : "discard";
      note = satisfies
        ? "adopt as baseline"
        : `prior '${p.what}' (${p.outcome}) does not meet the criteria; discard`;
    }
    return { protocol: p.id, what: p.what, outcome: p.outcome, verdict, note };
  });

  const advanced = verdicts.filter((v) => v.verdict === "advance");
  return {
    protocolCount: verdicts.length,
    advanced: advanced.map((v) => v.protocol),
    verdicts,
    synthesis:
      "The Æ will not repeat prior efforts. It advances the marked protocols and discards those that fall short of the criteria.",
  };
}

export default { reviewProtocols };
