// Layer 4b — Evidence & Visualization
// ----------------------------------------------------------------------------
// The Æ keeps a per-world-copy evidence trail and can render a chart (SVG) on
// request to justify its work: a 7-copy consistency chart + a real-world
// extrapolation readout. No external deps.

/**
 * Build an evidence record for the best candidate across 7 world-copies.
 * @param {object} best            the verified candidate
 * @param {object} worldSim        output of simulateOnWorld
 * @returns {{ best, summary, svg }}
 */
export function evidenceFor(best, worldSim) {
  const summary = {
    mechanism: best.mechanism,
    hypothesis: best.hypothesis,
    worldCopies: worldSim?.copies?.length ?? 0,
    modelsPerCopy: worldSim?.copies?.[0]?.modelsTested ?? 0,
    totalModels: worldSim?.modelsTested ?? 0,
    meanCureRate: worldSim?.meanCureRate ?? 0,
    shareCured: worldSim?.shareCured ?? 0,
    consistentAcrossCopies: worldSim?.consistentAcrossCopies ?? false,
    matterStatesTested: worldSim?.matterStatesTested ?? 0,
    realWorldEstimate: worldSim?.realWorldEstimate ?? null,
  };
  const svg = renderChart(worldSim, summary);
  return { best, summary, svg };
}

/**
 * Render a 7-copy consistency chart + real-world readout as SVG.
 */
export function renderChart(worldSim, summary) {
  const W = 900;
  const H = 320;
  const pad = 40;
  const copies = worldSim?.copies ?? [];
  const n = Math.max(copies.length, 1);
  const barW = Math.max(8, Math.floor((W - 2 * pad) / n) - 10);

  const bars = copies
    .map((c, i) => {
      const x = pad + i * ((W - 2 * pad) / n);
      const h = Math.round(c.meanCureRate * (H - 2 * pad - 40));
      const y = H - pad - 20 - h;
      const color = c.meanCureRate >= 0.999 ? "#22c55e" : c.meanCureRate >= 0.9 ? "#38bdf8" : "#f59e0b";
      return `<rect x="${x.toFixed(1)}" y="${y}" width="${barW}" height="${h}" fill="${color}">
<title>world copy ${c.worldIndex}: mean cure ${(c.meanCureRate*100).toFixed(1)}%, fully cured ${(c.shareCured*100).toFixed(1)}%</title></rect>`;
    })
    .join("\n");

  const labels = copies
    .map((c, i) => `<text x="${(pad + i * ((W - 2 * pad) / n) + barW / 2).toFixed(1)}" y="${H - pad - 8}" text-anchor="middle" font-family="sans-serif" font-size="11" fill="#94a3b8">copy ${c.worldIndex}</text>`)
    .join("\n");

  const rw = summary.realWorldEstimate;
  const readout = rw
    ? `<text x="${pad}" y="${H - 6}" font-family="sans-serif" font-size="11" fill="#64748b">extrapolated to ${rw.extrapolatedTo}: est. mean cure ${(rw.estimatedRealMeanCure*100).toFixed(2)}%, fully cured ${(rw.estimatedRealShareCured*100).toFixed(2)}% across ${rw.totalModels.toLocaleString()} virtual characters in ${rw.worldCopies} world-copies</text>`
    : "";

  const title = `<text x="${pad}" y="24" font-family="sans-serif" font-size="14" fill="#94a3b8">∞ Æ — ${summary.mechanism ?? ""} (${summary.totalModels.toLocaleString()} characters, ${summary.worldCopies} copies)</text>`;

  const legend =
    `<g font-family="sans-serif" font-size="12">
      <rect x="${pad}" y="10" width="12" height="12" fill="#22c55e"/><text x="${pad + 16}" y="20">mean cure ≥0.999</text>
      <rect x="${pad + 140}" y="10" width="12" height="12" fill="#38bdf8"/><text x="${pad + 156}" y="20">≥0.9</text>
      <rect x="${pad + 220}" y="10" width="12" height="12" fill="#f59e0b"/><text x="${pad + 236}" y="20">low</text>
    </g>`;

  const consistency = summary.consistentAcrossCopies
    ? `<text x="${W - pad}" y="24" text-anchor="end" font-family="sans-serif" font-size="11" fill="#22c55e">consistent across all ${summary.worldCopies} world-copies</text>`
    : `<text x="${W - pad}" y="24" text-anchor="end" font-family="sans-serif" font-size="11" fill="#f59e0b">INCONSISTENT across world-copies</text>`;

  return `<?xml version="1.0"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <rect width="${W}" height="${H}" fill="#0b1120"/>
  ${title}
  ${consistency}
  ${legend}
  ${bars}
  ${labels}
  ${readout}
</svg>`;
}

export default { evidenceFor, renderChart };
