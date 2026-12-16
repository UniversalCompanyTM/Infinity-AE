// Layer 1 — Perception
// ----------------------------------------------------------------------------
// An Æ is not a chat. It *perceives* a problem and its success criteria, then
// works that criteria alone. This layer parses a problem statement into the
// closed framework the rest of the system runs inside.

export function perceive(problem) {
  const criteria = (problem.criteria ?? []).map((c) =>
    typeof c === "string" ? { name: c, target: 1.0 } : { ...c }
  );

  const framework = {
    domain: problem.domain ?? "unspecified",
    problem: problem.name ?? problem.label ?? "unknown problem",
    criteria,
    // The hard constraints that make the problem "impossible".
    constraints: problem.constraints ?? [],
    // Prior work we must study before we craft anything new.
    priorWork: problem.priorWork ?? [],
    // The environment fidelity the simulator must hit (e.g. 0.999).
    fidelity: problem.fidelity ?? 0.999,
    // Closed framework: the Æ only works this domain.
    enclosure: problem.enclosure ?? problem.domain ?? "enclosed",
    // The think-tank width: how many independent idea-lines to hold at once.
    swarmWidth: problem.swarmWidth ?? 8,
  };

  return framework;
}

export default { perceive };
