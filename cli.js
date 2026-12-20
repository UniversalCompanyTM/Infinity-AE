#!/usr/bin/env node
// Infinity Æ — CLI
// ----------------------------------------------------------------------------
// The Æ is ALWAYS ACTIVE. It discovers problems itself, ranks them by
// curiosity (positive correlation only), works them, and keeps going.
//
// Commands:
//   survey [round]               The Æ discovers & ranks problems
//   work [round] [N]             Run a work round (N = virtual models)
//   round [r] [N] [top]         Work round with workTopN = top
//   contribute <idea>            A human idea; the Æ helps make it real
//   identify <binomial>          Full taxonomic rank path
//   expand <taxon>              Drill down a taxon (Kingdom:Animalia ...)
//   research <taxon>            Shared traits + members of a common group
//   discover <binomial> [json]   The Æ infers a living thing humans may not have
//   ingest <file.json>          Feed the Æ new recorded-source data (it updates)
//   organism <name> [3d]        Write SVG (and 3D-JS) for an organism model
//   docs                        Print documentation

import { resolve } from "node:path";
import { readFile, writeFile } from "node:fs/promises";
import { mkdirSync } from "node:fs";

const [cmd, arg1, arg2, arg3] = process.argv.slice(2);

async function main() {
  if (!cmd || cmd === "help" || cmd === "--help") return help();

  if (cmd === "docs") {
    process.stdout.write(await readFile(new URL("./README.md", import.meta.url), "utf8"));
    return;
  }

  if (cmd === "survey") {
    const { runRound } = await import("./src/discovery-engine.js");
    const round = Number(arg1 ?? 0);
    const out = await runRound({ round, populationN: 100, workTopN: 0 });
    printSurvey(out, round);
    return;
  }

  if (cmd === "work" || cmd === "round") {
    const { runRound } = await import("./src/discovery-engine.js");
    const out = await runRound({
      round: Number(arg1 ?? 0),
      populationN: Number(arg2 ?? 1000),
      workTopN: cmd === "round" ? Number(arg3 ?? 1) : 1,
    });
    printWork(out);
    return;
  }

  if (cmd === "contribute") {
    if (!arg1) throw new Error("contribute <idea-name> - the human's idea (e.g. aetheric)");
    const { runRound } = await import("./src/discovery-engine.js");
    const out = await runRound({
      round: 0,
      populationN: Number(arg2 ?? 1000),
      workTopN: 1,
      contributedIdea: { id: arg1, text: arg1 },
    });
    printContribution(out, arg1);
    return;
  }

  // ---- Living-taxonomy: identify / expand / research / discover / ingest ----
  if (cmd === "identify" || cmd === "expand" || cmd === "research" || cmd === "discover" || cmd === "ingest") {
    const { defaultTaxonomy } = await import("./src/taxonomy.js");
    banner();

    if (cmd === "identify") {
      const binomial = arg1 ?? "Homo sapiens";
      const path = defaultTaxonomy.identify(binomial);
      if (!path) {
        console.log('The Æ has not yet identified "' + binomial + '". It can discover it:');
        console.log('  node cli.js discover "' + binomial + '"');
        return;
      }
      console.log("Full rank path for " + binomial + ":");
      path.forEach((t) => console.log("  " + t.level.padEnd(9) + " " + t.name));
      const sp = defaultTaxonomy.taxa.get(defaultTaxonomy.binomials.get(binomial));
      if (sp?.traits?.length) console.log("\nShared traits of this group:\n  " + sp.traits.join("\n  "));
      return;
    }

    if (cmd === "expand") {
      if (!arg1) throw new Error('expand <taxon> e.g. "Kingdom:Animalia" or "Class:Mammalia"');
      const { taxon, children } = defaultTaxonomy.expand(arg1);
      if (!taxon) throw new Error('unknown taxon "' + arg1 + '". Try "Kingdom:Animalia" or "Class:Mammalia".');
      console.log(taxon.level + " " + taxon.name + " has " + children.length + " children:");
      for (const c of children) console.log("  " + c.level + " " + c.name);
      return;
    }

    if (cmd === "research") {
      if (!arg1) throw new Error('research <taxon> e.g. "Class:Mammalia"');
      const res = defaultTaxonomy.research(arg1);
      if (!res.taxon) throw new Error('unknown taxon "' + arg1 + '".');
      console.log(res.taxon.level + " " + res.taxon.name + " - research:");
      console.log("  members in corpus: " + res.memberCount);
      if (res.sharedTraits.length) console.log("  shared traits:\n    " + res.sharedTraits.join("\n    "));
      if (res.sampleMembers.length) console.log("  sample members: " + res.sampleMembers.join(", "));
      return;
    }

    if (cmd === "discover") {
      if (!arg1) throw new Error("discover <binomial> [json-meta] - the Æ infers a new living thing");
      const meta = arg2 ? JSON.parse(arg2) : {};
      defaultTaxonomy.discover({
        binomial: arg1,
        rank: meta.rank,
        traits: meta.traits ?? ["Æ-inferred; never recorded by humans"],
        inferredFrom: meta.inferredFrom ?? "Æ discovery (unrecorded source)",
      });
      console.log("The Æ has identified a living thing humans may never have seen:");
      console.log("  " + arg1);
      const p = defaultTaxonomy.identify(arg1);
      if (p) p.forEach((t) => console.log("  " + t.level.padEnd(9) + " " + t.name));
      const kr = defaultTaxonomy.knowledgeReport();
      console.log("\nÆ knowledge now: " + kr.totalSpecies + " species (" + kr.discoveredByAE + " Æ-discovered, " + kr.ingestedFromSources + " ingested).");
      console.log("The Æ's data is altered by what it comes by - it will keep updating.");
      return;
    }

    if (cmd === "ingest") {
      if (!arg1) throw new Error("ingest <path-to-json> - feed the Æ new recorded-source data");
      const data = JSON.parse(await readFile(resolve(arg1), "utf8"));
      const result = defaultTaxonomy.ingest(Array.isArray(data) ? data : [data]);
      console.log("The Æ has updated its data (" + result.processed + " entries, " + result.addedSpecies + " new species).");
      console.log("It now knows " + defaultTaxonomy.binomials.size + " species total.");
      return;
    }
  }

  // ---- Visuals: SVG + 3D-JS for organism models ----
  if (cmd === "organism" || cmd === "visual") {
    const { PROTOTYPES, LIVING_THINGS } = await import("./src/life.js");
    const { organismSvg, organismThreeJs } = await import("./src/visuals.js");
    const name = arg1;
    let organism = PROTOTYPES[name] ?? (name ? LIVING_THINGS.find((l) => l.binomial === name) : undefined);
    if (!organism) throw new Error('unknown organism "' + (name ?? "(none)") + '". Use a binomial or "protomale"/"protofemale".');

    const outDir = resolve("out");
    mkdirSync(outDir, { recursive: true });
    const base = name ?? "organism";
    const svgPath = resolve(outDir + "/" + base + ".svg");
    await writeFile(svgPath, organismSvg(organism, { title: organism.label ?? organism.binomial }));
    banner();
    console.log("Wrote SVG schematic: " + svgPath);

    if (cmd === "organism" && arg2 === "3d") {
      const threeJsPath = resolve(outDir + "/" + base + ".3d.js");
      await writeFile(threeJsPath, organismThreeJs(organism));
      console.log("Wrote 3D-JS model:   " + threeJsPath + " (load with three.js; call AE.render())");
    }
    return;
  }

  // ---- Craft phase: explode ideas around a surveyed problem ----
  if (cmd === "craft") {
    if (arg1 && arg1 !== "malaria") {
      throw new Error('craft has a surveyed base for "malaria" only so far (got "' + arg1 + '")');
    }
    const { craftRound } = await import("./src/craft-engine.js");
    const { MALARIA } = await import("./src/craft.js");
    const count = Number(arg2 ?? 96);
    const round = Number(arg3 ?? 0);
    const popN = Number(process.env.AE_POP_N ?? 200);
    const out = await craftRound(MALARIA, { sampleSize: count, round, populationN: popN });
    printCraft(out);
    if (out.evidence?.svg) {
      const outDir = resolve("out");
      mkdirSync(outDir, { recursive: true });
      const svgPath = resolve(outDir, "craft-malaria-evidence.svg");
      await writeFile(svgPath, out.evidence.svg);
      console.log("\nEvidence chart: " + svgPath);
    }
    return;
  }

  // ---- Infrastructure & resource plan ----
  if (cmd === "infra") {
    const { planInfrastructure, referenceBudgets } = await import("./src/infrastructure.js");
    banner();
    if (arg1 === "budgets") {
      printBudgets(referenceBudgets());
      return;
    }
    const thoughts = Number(arg1 ?? 1e9);
    const nodes = Number(arg2 ?? 1);
    const characters = arg3 !== undefined ? Number(arg3) : (thoughts > 1e9 ? 7 * 8.33e9 : 7e6);
    const plan = planInfrastructure({ thoughts, characters, nodes });
    printInfra(plan);
    return;
  }

  // ---- Simulation phase: model -> dock -> MD -> ADMET -> PK/PD -> trial -> wet-lab loop ----
  if (cmd === "simulate") {
    const { DOMAIN_PACKS } = await import("./src/sim/domains.js");
    banner();
    if (arg1 === "domains") {
      console.log("\n=== SIMULATION DOMAIN PACKS ===");
      for (const d of Object.values(DOMAIN_PACKS)) {
        console.log("  " + d.id.padEnd(22) + " [" + d.kind + "] " + d.label);
      }
      console.log("\nUsage: node cli.js simulate [domain] [round] [generatedCount]");
      return;
    }
    if (arg1 === "adapters") {
      const { createDefaultAdapterRegistry, probeAdapterRegistry } = await import("./src/sim/adapters/index.js");
      const rows = await probeAdapterRegistry(createDefaultAdapterRegistry());
      console.log("\n=== LOCAL ENGINE ADAPTER PROBES (no download; local installs only) ===");
      for (const row of rows) {
        const detail = row.available ? (row.version || "available") : (row.error || "unavailable");
        console.log("  " + (row.available ? "READY  " : "MISSING") + " " + row.engineId.padEnd(16) +
          " [" + row.stages.join(",") + "] " + detail.replace(/\s+/g, " ").slice(0, 90));
        if (!row.available && row.hint) console.log("          hint: " + row.hint);
      }
      console.log("\nUnavailable adapters fail loudly with an install hint; the in-repo surrogate remains an explicit fallback only when the caller chooses it.");
      return;
    }
    if (arg1 === "twins") {
      const { listTwinPacks } = await import("./src/sim/twin.js");
      console.log("\n=== DIGITAL TWIN / BIM PACKS (evidence-capped LOD; no invented exactness) ===");
      for (const p of listTwinPacks()) {
        console.log("  " + p.id.padEnd(24) + " [" + p.kind + "] " + p.label);
        console.log("      " + p.components + " component lines, default evidence: " + p.defaultEvidenceTier);
      }
      console.log("\nUsage: node cli.js simulate twin <id> [lod]   (LOD 100/200/300/350/400/500)");
      console.log("       node cli.js simulate reuse <source> <target>");
      return;
    }
    if (arg1 === "twin") {
      const { buildDigitalTwin, renderTwinSvg } = await import("./src/sim/twin.js");
      const id = arg2 ?? "burj-khalifa";
      const lod = Number(arg3 ?? 300);
      const twin = buildDigitalTwin(id, { lod });
      printTwin(twin);
      const outDir = resolve("out");
      mkdirSync(outDir, { recursive: true });
      const svgPath = resolve(outDir + "/twin-" + twin.id + "-lod" + twin.achievedLod + ".svg");
      await writeFile(svgPath, renderTwinSvg(twin));
      console.log("\nEvidence chart: " + svgPath);
      return;
    }
    if (arg1 === "reuse") {
      const { reusePlan } = await import("./src/sim/twin.js");
      const source = arg2 ?? "burj-khalifa";
      const target = arg3 ?? "seawise-giant";
      printReuse(reusePlan(source, target));
      return;
    }
    if (arg1 === "engines") {
      const {
        ENGINE_CATALOG, ACCURACY_LADDER, ACCURACY_CLAIM_RULE, engineReport, benchmarkProtocol,
      } = await import("./src/sim/engines.js");
      const { createDefaultAdapterRegistry } = await import("./src/sim/adapters/index.js");
      const registry = createDefaultAdapterRegistry();
      const report = engineReport(ENGINE_CATALOG, { adapters: registry.describe().engines });
      console.log("\n=== ENGINE ADAPTER CATALOG (declared targets; local adapters explicit) ===");
      console.log("  " + report.statement);
      console.log("  Local adapters implemented (" + registry.describe().count + "): " + registry.describe().engines.join(", "));
      const byCat = new Map();
      for (const e of ENGINE_CATALOG) {
        if (!byCat.has(e.category)) byCat.set(e.category, []);
        byCat.get(e.category).push(e);
      }
      for (const [cat, list] of byCat) {
        console.log("\n  [" + cat + "]");
        for (const e of list) {
          console.log("    " + e.id.padEnd(20) + " " + e.label.padEnd(26) + " tier " + e.tier +
            "  " + e.binding.padEnd(14) + " " + e.stages.join(","));
        }
      }
      console.log("\nAccuracy ladder:");
      for (const l of ACCURACY_LADDER) console.log("  " + l.level + " " + l.label + " [" + l.status + "]");
      console.log("\nBenchmark protocol (pre-registered, not yet run):");
      for (const b of benchmarkProtocol()) console.log("  " + b.stage.padEnd(11) + " " + b.status + " - " + b.metric);
      console.log("\n" + ACCURACY_CLAIM_RULE);
      return;
    }
    const domain = arg1 ?? "human-malaria";
    const round = Number(arg2 ?? 0);
    const count = Number(arg3 ?? 24);
    const { simulateRound } = await import("./src/sim/engine.js");
    const out = await simulateRound({
      domain, round, generatedCount: count,
      autoCraft: domain === "human-malaria" && process.env.AE_CRAFT === "1",
    });
    printSimulation(out);
    if (out.evidence?.svg) {
      const outDir = resolve("out");
      mkdirSync(outDir, { recursive: true });
      const svgPath = resolve(outDir + "/simulation-" + out.domain.id + "-r" + out.round + ".svg");
      await writeFile(svgPath, out.evidence.svg);
      console.log("\nEvidence chart: " + svgPath);
    }
    return;
  }

  // ---- Universal Operating Stack: 6-layer domain-agnostic core + field adapters ----
  if (cmd === "universal") {
    const u = await import("./src/universal/index.js");
    banner();
    if (!arg1 || arg1 === "fields") {
      printUniversalFields(u.listFieldAdapters());
      return;
    }
    if (arg1 === "triage") {
      const target = process.argv.slice(4).join(" ").trim();
      if (!target) throw new Error('universal triage <target...> e.g. "Build a perpetual motion machine of the first kind"');
      printUniversalTriage(u.triageProblem(target));
      return;
    }
    if (arg1 === "isomorphisms") {
      const text = process.argv.slice(4).join(" ").trim();
      if (!text) throw new Error('universal isomorphisms "<problem text>"');
      printUniversalIsomorphisms(u.isomorphismReport(text));
      return;
    }
    if (arg1 === "portfolio") {
      printUniversalPortfolio(u.fieldClockRanking());
      return;
    }
    if (arg1 === "run") {
      const field = arg2 ?? "medicine";
      const round = Number(arg3 ?? 0);
      const out = u.runUniversalCycle({ domain: field, round });
      printUniversalCycle(out);
      if (out.evidence?.svg) {
        const outDir = resolve("out");
        mkdirSync(outDir, { recursive: true });
        const svgPath = resolve(outDir + "/universal-" + out.domain + "-r" + out.round + ".svg");
        await writeFile(svgPath, out.evidence.svg);
        console.log("\nEvidence chart: " + svgPath);
      }
      return;
    }
    throw new Error('unknown universal subcommand "' + arg1 + '" (use fields | run <field> [round] | triage <target> | isomorphisms <text> | portfolio)');
  }

  // ---- Infinity Æ Excellence Cycle: 8-stage closed loop ----
  if (cmd === "cycle") {
    const u = await import("./src/universal/index.js");
    banner();
    const field = arg1 ?? "software-formal-math";
    const round = Number(arg2 ?? 0);
    const out = u.runExcellenceCycle({ domain: field, round });
    printExcellenceCycle(out);
    if (out.report) {
      const outDir = resolve("out");
      mkdirSync(outDir, { recursive: true });
      const dossierPath = resolve(outDir + "/excellence-dossier-" + out.domain + "-r" + round + ".md");
      await writeFile(dossierPath, u.renderDossierMarkdown(out.report), "utf8");
      console.log("\nSix-section dossier written: " + dossierPath);
    }
    return;
  }

  // ---- Role contract: auditable engine/human mandate ----
  if (cmd === "contract") {
    const u = await import("./src/universal/index.js");
    banner();
    const c = u.createRoleContract();
    if (arg1 === "json") {
      console.log(JSON.stringify(c, null, 2));
    } else {
      process.stdout.write(u.renderRoleContractYaml(c));
      console.log("");
      console.log(u.stampRoleContract(c).statement);
    }
    return;
  }

  throw new Error("unknown command: " + cmd + "\n" + helpText());
}

function printSurvey(out, round) {
  banner();
  console.log("Surveyed " + out.surveyed + " recorded-source candidates (round " + round + ").");
  console.log("");
  console.log("Discovered problems, ranked by curiosity pull (positive correlation only):");
  for (const r of out.ranked) {
    const pursuing = out.pursued.some((p) => p.id === r.id);
    const mark = pursuing ? "pursue" : "shelve (dead end / low advanceability)";
    console.log("  " + (pursuing ? "*" : "o") + " " + mark.padEnd(34) + " " + r.id.padEnd(24) + " pull " + r.pull.toFixed(3));
  }
  console.log("");
  console.log("Pursuing " + out.pursued.length + ", shelving " + out.shelved.length + ".");
  const next = out.nextActions.map((a) => a.action + (a.target ? " " + a.target : "")).join(", ");
  console.log("Next: the Æ will " + next + " - it stays active.");
}

function printWork(out) {
  banner();
  console.log("Surveyed " + out.surveyed + " candidates; pursuing " + out.pursued.length + ", shelved " + out.shelved.length + ".");
  for (const r of out.worked) {
    const mark = r.status === "complete" ? "COMPLETE" : "in-progress";
    console.log((r.status === "complete" ? "v " : ". ") + (r.label || r.id) + "  [" + mark + "]");
    console.log("    accuracy " + (r.accuracy ?? 0).toFixed(4) + " / threshold " + r.threshold);
    if (r.evidence) {
      const s = r.evidence.summary;
      console.log("    mean cure " + (s.meanCureRate * 100).toFixed(2) + "% across " + s.totalModels + " real-world characters in " + s.worldCopies + " world-copies (extrapolated to " + ((s.realWorldEstimate && s.realWorldEstimate.extrapolatedTo) || "8.33B") + "); consistent: " + (s.consistentAcrossCopies ? "yes" : "no"));
    }
    if (r.contribution) console.log("    (human contribution - the Æ is helping make this dream possible)");
  }
  console.log("");
  console.log("The Æ remains active. Next actions:");
  for (const a of out.nextActions) {
    console.log("  * " + a.action + (a.target ? " " + a.target : "") + " - " + a.reason);
  }
}

function printContribution(out, idea) {
  banner();
  console.log("Human contribution accepted: " + idea);
  console.log("The Æ is working to make this dream possible (crafting, simulating, verifying, enhancing).");
  for (const r of out.worked) {
    if (!r.contribution) continue;
    console.log("  " + (r.status === "complete" ? "v" : ".") + " " + (r.label || r.id) + " @ " + ((r.accuracy ?? 0) * 100).toFixed(1) + "%");
  }
  console.log("");
  console.log("Next: " + out.nextActions.map((a) => a.action).join(", ") + ". The Æ stays active.");
}

function printCraft(out) {
  console.log("\n=== CRAFT: " + out.problem.label + " ===");
  console.log("Base surveyed: " + out.base.thoughts + " recorded human/AI thoughts, " +
    out.base.treatmentTimeline.length + " treatment eras, " + out.base.history.length + " history milestones.");
  console.log("Exploded space: " + out.explosion.totalLabel);
  console.log("  " + out.explosion.sampledThisRound + " fresh designs + " + out.explosion.baseAnchored +
    " thought-anchored designs examined this round (lazy decode; the full space is never materialised).");

  console.log("\nDeeper reasoning on the top designs (layers: mechanism -> prior art -> resistance -> delivery -> safety -> measurement -> scale -> kill criteria):");
  out.deepened.slice(0, 5).forEach((d, i) => {
    const mark = d.verified ? "VERIFIED" : "not yet";
    console.log("  " + String(i + 1).padStart(2) + ". [" + mark + "] depth " + d.depth + "  promise " + d.refinedPotential.toFixed(3) + "  " + d.label);
    console.log("      " + d.hypothesis.slice(0, 220) + (d.hypothesis.length > 220 ? "..." : ""));
    const concerns = d.layers.filter((l) => l.verdict !== "supports");
    if (concerns.length) console.log("      concerns: " + concerns.map((l) => l.key).join(", "));
  });

  if (out.best) {
    const b = out.best;
    console.log("\nBest verified design: " + b.label);
    console.log("  id           " + b.id);
    console.log("  accuracy     " + (b.accuracy * 100).toFixed(2) + "%  (completion target " + ((out.threshold ?? 0.999) * 100).toFixed(1) + "%)  confidence " + (b.confidence * 100).toFixed(0) + "%  cost " + b.cost.toFixed(2));
    console.log("  simulated    " + b.totalCharacters.toLocaleString() + " character evaluations across " + out.evidence.summary.worldCopies +
      " world-copies (" + b.charactersPerCopy + " characters each); mean cure " + (b.meanCureRate * 100).toFixed(2) + "%; consistent: " + (b.consistentAcrossCopies ? "yes" : "no"));
    console.log("  extrapolated " + out.evidence.summary.realWorldEstimate.extrapolatedTo);
    const mon = b.monitored;
    console.log("  monitored per character: min " + (mon.minCharacter * 100).toFixed(1) + "% / mean " + (mon.meanByCharacter * 100).toFixed(1) + "% / max " + (mon.maxCharacter * 100).toFixed(1) + "%");
    console.log("  by climate: " + Object.entries(mon.byClimate).map(([k, v]) => k + " " + (v * 100).toFixed(1) + "%").join(", "));
  } else {
    console.log("\nNo design cleared the primary criterion yet — the Æ enhances and re-simulates.");
  }
  if (out.rejected.length) {
    console.log("\nRejected by independent verification (" + out.rejected.length + "): " +
      out.rejected.slice(0, 6).map((r) => r.id + " [" + r.failedHard.join(",") + "]").join("; "));
  }
  if (out.enhanced) {
    console.log("\nENHANCE: " + out.enhanced.from + " -> " + out.enhanced.id + " (promise " + out.enhanced.potential.toFixed(3) + ", focus: " + (out.enhanced.focus ?? "next weakness") + ")");
  }
  console.log("\nThe Æ remains active. Next:");
  for (const a of out.nextActions) console.log("  * " + a.action + (a.target ? " " + a.target : "") + " - " + a.reason);
}

function printInfra(plan) {
  console.log("\n=== INFRASTRUCTURE PLAN (Infinity Æ is not a neural network: thought = explicit grammar decode + rule evaluation) ===");
  console.log("Workload: " + plan.work.thoughtSteps.toLocaleString() + " thought steps + " +
    plan.work.characterSimulations.toLocaleString() + " character simulations (" +
    plan.work.characterMatterStateEvals.toLocaleString() + " matter-state evaluations) on " + plan.inputs.nodes + " node(s).");
  console.log("Node: " + plan.node.cpus + " CPU cores (" + plan.node.sockets + "s × " + plan.node.coresPerSocket + "c), " +
    plan.node.memoryGb + " GB RAM, " + plan.node.storageTb + " TB NVMe, " + plan.node.nicGbps + " Gb/s NIC; " +
    "power capped at " + plan.node.activePowerW + " W of " + plan.node.peakW + " W peak (" + (plan.node.utilization * 100).toFixed(0) + "% utilization cap).");
  console.log("Time: " + plan.work.thinkingSeconds.toFixed(1) + " s thinking + " + plan.work.simulationSeconds.toFixed(1) +
    " s simulating = " + plan.work.elapsedSeconds.toFixed(1) + " s (" + plan.work.elapsedMinutes + " min) using " +
    plan.work.thoughtStepsPerSecond.toLocaleString() + " thought steps/s across the cluster.");
  console.log("Energy: " + plan.energy.totalKwh.toFixed(4) + " kWh (PUE " + plan.energy.pue + "), " +
    plan.energy.nanoJoulesPerThought + " nJ per thought, $" + plan.energy.costUsd.toFixed(4) + ", " + plan.energy.co2Kg.toFixed(4) + " kg CO2e.");
  console.log("Thermal: " + plan.thermal.heatPerNodeW + " W/node heat (" + plan.thermal.facilityHeatW + " W facility, " +
    plan.thermal.heatBtuPerHour + " BTU/h); junction ~" + plan.thermal.estimatedJunctionC + " °C (limit " + plan.thermal.junctionLimitC +
    " °C, headroom " + plan.thermal.junctionHeadroomC + " °C); coolant return " + plan.thermal.coolantReturnC + " °C; fan duty " + plan.thermal.fanDutyPercent + "%.");
  console.log("Memory/storage: working set " + plan.storage.workingSetPerNodeGb + " GB/node; idea store " +
    plan.storage.ideaStoreGb + " GB for " + plan.storage.examinedIdeas.toLocaleString() + " examined designs; total state " +
    plan.storage.storageUsedGb + " GB of " + plan.storage.storageCapacityGb + " GB capacity.");
  console.log("Interconnect: " + plan.interconnect.protocol + "; " + plan.interconnect.loadPercent + "% load for " +
    plan.interconnect.bytesPerNode + " bytes/node (transfer " + plan.interconnect.transferSeconds + " s).");
  const failed = Object.entries(plan.checks).filter(([, ok]) => !ok).map(([k]) => k);
  console.log("Checks: " + (failed.length ? "FAILED " + failed.join(", ") : "all within limits") + ".");
  console.log(plan.verdict);
}

function printBudgets(b) {
  const rows = [
    ["billion thoughts (1 node)", b.billionThoughts],
    ["trillion thoughts (8 nodes)", b.trillionThoughts],
    ["7 × 8.33B world simulation (16 nodes)", b.sevenWorlds],
    ["quintillion-design lazy plan (16 nodes)", b.quintillionLazy.plan],
  ];
  console.log("\n=== REFERENCE INFRASTRUCTURE BUDGETS ===");
  for (const [name, p] of rows) {
    console.log("  " + name.padEnd(44) + " " + p.work.elapsedSeconds.toFixed(1).padStart(9) + " s  " +
      p.energy.totalKwh.toFixed(4).padStart(9) + " kWh  " + p.node.activePowerW.toFixed(0).padStart(4) + " W/node  " +
      "junction " + p.thermal.estimatedJunctionC.toFixed(1) + " °C  " + (p.withinLimits ? "OK" : "OVER LIMIT"));
  }
  console.log("\n" + b.quintillionLazy.note);
}

function printTwin(twin) {
  console.log("\n=== DIGITAL TWIN: " + twin.label + " ===");
  console.log("Requested LOD " + twin.requestedLod + " -> achieved LOD " + twin.achievedLod + " (" + twin.lodLabel + ")");
  console.log("Mass " + (twin.totals.massKg / 1000).toFixed(1) + " t (range " +
    (twin.totals.massRangeKg[0] / 1000).toFixed(1) + "-" + (twin.totals.massRangeKg[1] / 1000).toFixed(1) +
    " t) | cost $" + (twin.totals.costUSD / 1e6).toFixed(1) + "M | carbon " + (twin.totals.carbonKg / 1000).toFixed(1) + " t CO2e");
  const q = twin.dataQuality;
  console.log("Data quality: grade " + q.grade + " (" + (q.score * 100).toFixed(1) + "%) | documented mass " +
    (q.documentedMassFraction * 100).toFixed(1) + "% | verified mass " + (q.verifiedMassFraction * 100).toFixed(1) +
    "% | estimated mass " + (q.estimatedMassFraction * 100).toFixed(1) + "% | provenance " +
    (q.provenanceCoverage * 100).toFixed(1) + "%");
  console.log("Components: " + twin.components.length + " lines, " + q.exactComponents + " documented exact counts; " +
    Object.keys(twin.byCategory).length + " categories.");
  if (twin.limitingComponents.length) {
    console.log("LOD limited by: " + twin.limitingComponents.slice(0, 6).map((c) =>
      c.componentId + " (LOD " + c.achievedLod + ", " + c.evidenceTier + ")").join("; "));
  }
  if (twin.warnings.length) {
    console.log("Fairness warnings:");
    for (const w of twin.warnings) console.log("  - " + w);
  }
  console.log("Checks: " + (twin.checks.ok ? "all passed" : "FAILED " + twin.checks.failures.join("; ")));
  console.log(twin.statement);
  console.log(twin.hardLimit);
}

function printReuse(plan) {
  console.log("\n=== CROSS-ASSET COMPONENT / MATERIAL REUSE ===");
  console.log(plan.summary);
  console.log("Source LOD " + plan.sourceLod + " -> target LOD " + plan.targetLod +
    " | engineering equivalence: " + (plan.engineeringEquivalence ? "yes" : "no"));
  for (const m of plan.matches.slice(0, 12)) {
    console.log("  " + m.sourceComponent + " -> " + m.targetComponent + " [" + m.mode + "] " +
      (m.allocatedMassKg / 1000).toFixed(1) + " t allocated, " + (m.recoveredMassKg / 1000).toFixed(1) +
      " t recovered, " + (m.carbonSavedKg / 1000).toFixed(1) + " t CO2e avoided");
  }
  if (plan.matches.length > 12) console.log("  ... " + (plan.matches.length - 12) + " more matches");
  console.log(plan.note);
}

function printSimulation(out) {
  const c = out.targetContract;
  console.log("\n=== SIMULATION: " + out.domain.label + " (round " + out.round + ") ===");
  console.log("Target contract: " + c.target.id + " [" + c.target.source + "] | lead: " + c.lead.id + " (" + c.lead.source + ")");
  console.log("  endpoint: " + c.endpoint.label + " | dosing: " + c.dosing.timingLabel + " / " + c.dosing.route + " @ " + c.dosing.doseMgPerKg + " mg/kg");
  console.log("  success criteria: " + c.successCriteria.join("; "));
  console.log("\nMulti-modal ingestion: " + out.data.counts.total + " records across " + out.data.modalityCount + " modalities; " +
    "mean reliability " + out.data.quality.meanReliability + "; conflicts " + out.data.quality.conflictCount + "; gaps " + out.data.gaps.length + ".");
  for (const g of out.data.gaps) console.log("  gap: " + g);
  console.log("\nDesign strategy (UCB1 policy): " + out.policy.label + " [" + out.policy.selectedStrategy + "]");
  const f = out.funnel;
  console.log("Funnel: pool " + f.pool + " (" + f.library + " reference + " + f.generated + " de novo) -> reaction pass " + f.reactionPassed +
    " (fail " + f.reactionFailed + ") -> docked " + f.docked + " -> MD " + f.mdSimulated + " -> ADMET " + f.admet + " -> PK/PD " + f.pkpd +
    " -> virtual trials " + f.virtualTrials + " (" + f.combinations + " with combination partner) -> wet-lab proposals " + f.proposedWetLab);
  console.log("\nVirtual clinical trials (7 world-copies, " + (out.evidence.summary.populationPerCopy) + " characters each):");
  for (const t of out.trials) {
    console.log("  " + (t.verdict === "pass" ? "PASS      " : t.verdict === "borderline" ? "BORDERLINE" : "FAIL      ") +
      " " + t.candidateId.slice(0, 40).padEnd(40) + " cure " + (t.meanCureRate * 100).toFixed(1) + "% across copies (range " +
      ((t.consistentAcrossCopies ? "consistent" : "inconsistent")) + "), serious AE " + (t.seriousAERate * 100).toFixed(2) + "%, power " + t.power.power);
  }
  console.log("\nPareto frontier: " + (out.pareto.length ? out.pareto.join(", ") : "(none)"));
  if (out.best) {
    const b = out.best;
    console.log("\nBest simulated candidate: " + b.name + " (" + b.id + ")");
    console.log("  target " + b.target + " | MPO " + b.mpo.mpoScore + " | virtual cure " + (b.trial.meanCureRate * 100).toFixed(1) + "% | serious AE " + (b.trial.seriousAERate * 100).toFixed(2) + "% | verdict " + b.trial.verdict);
    console.log("  checks: " + Object.entries(b.checks).map(([k, v]) => k + "=" + v).join(", "));
    console.log("  recommendation: " + b.recommendation);
    if (b.combination) {
      console.log("  combination partner: " + b.combination.partnerName + " (" + b.combination.partnerTarget + ") synergy " + b.combination.synergyScore +
        ", resistance suppression " + b.combination.resistanceSuppression + ", clearance speed-up " + b.combination.speedAdvantageHours + " h");
    }
    console.log("  caveat: " + b.caveat);
  }
  console.log("\nActive learning (expected information gain x feasibility) — wet-lab proposals awaiting human approval:");
  for (const e of out.activeLearning.experiments) {
    console.log("  priority " + e.priority.toFixed(3) + "  " + e.moleculeName + " (" + e.strategy + ")  ->  " + e.protocol.primaryAssay.name + " [" + e.protocol.readout + "]");
    console.log("      synthesis: " + e.synthesis.steps + " steps, SA " + e.synthesis.saScore + ", est. yield " + (e.synthesis.estimatedYield * 100).toFixed(0) + "%; status " + e.synthesis.status);
  }
  console.log("  approval: " + out.activeLearning.humanInTheLoop.statement);
  console.log("\nProspective validation ledger: " + out.validation.ledgerSummary.total + " entries (" + out.validation.ledgerSummary.pending + " pending, " +
    out.validation.ledgerSummary.scored + " scored; supported " + out.validation.ledgerSummary.byStatus.supported + ", partial " +
    out.validation.ledgerSummary.byStatus.partial + ", refuted " + out.validation.ledgerSummary.byStatus.refuted + ").");
  console.log("HARD LIMIT: " + out.hardLimit.statement + " Not broken: " + out.hardLimit.notBroken + ".");
  console.log("\nThe A+ remains active. Next:");
  for (const a of out.nextActions) console.log("  * " + a.action + (a.target ? " " + a.target : "") + " - " + a.reason);
}

function printUniversalFields(fields) {
  console.log("\n=== UNIVERSAL OPERATING STACK: FIELD ADAPTERS ===");
  for (const f of fields) {
    console.log("  " + f.id.padEnd(24) + " [" + f.domains.join(", ") + "] " + f.label);
    console.log("      bottleneck: " + f.bottleneck + " | hidden: " + f.hiddenState);
    console.log("      fast oracle: " + f.fastOracle);
    console.log("      hard reality: " + f.hardRealityConstraint);
    console.log("      impossible target: " + f.impossibleTarget);
    console.log("      clock: tier-1 " + f.clockTier1Days + " d -> tier-3 " + f.clockTier3Days + " d");
  }
  console.log("\nUsage: node cli.js universal run <field> [round]");
  console.log("       node cli.js universal triage <target...>");
  console.log("       node cli.js universal isomorphisms <problem text>");
  console.log("       node cli.js universal portfolio");
  console.log("\nFields: " + fields.map((f) => f.id).join(" | "));
  console.log("One domain-agnostic 6-layer core + pluggable field adapters. In-silico and analogical evidence stays speculative until physical oracle confirmation.");
}

function printUniversalTriage(t) {
  console.log("\n=== L1 FEASIBILITY TRIAGE & FORMALIZATION ===");
  console.log("Target: " + t.target);
  console.log("Verdict: " + t.verdict + " | feasibility class: " + t.feasibilityClass + (t.killed ? " | killed" : ""));
  for (const v of t.violations) {
    console.log("  * " + v.law + " [" + v.ruleId + "]: " + v.reason);
    console.log("    legal bound: " + v.legalBound);
    console.log("    reframe: " + (v.reframe ?? "leave impossible (no legal reframe)"));
  }
  console.log(t.statement);
  console.log("Non-negotiable constraints: " + t.requiredConstraints.join(", "));
}

function printUniversalIsomorphisms(report) {
  console.log("\n=== L3 CROSS-DOMAIN ISOMORPHISM ENGINE (hypothesis generator, not proof) ===");
  console.log(report.statement);
  if (!report.top) {
    console.log("No canonical motif matched. " + report.caveat);
    return;
  }
  const m = report.top;
  console.log("\nStrongest motif: " + m.label + " [" + m.id + "] score " + m.score + ", confidence " + m.confidence + " (" + m.strength + ")");
  console.log("  agents: " + m.canonicalGraph.agents.join("; "));
  console.log("  constraints: " + m.canonicalGraph.constraints.join("; "));
  console.log("  bottlenecks: " + m.canonicalGraph.bottlenecks.join("; "));
  console.log("  feedback delays: " + m.canonicalGraph.feedbackDelays.join("; "));
  console.log("  flows: " + m.canonicalGraph.flows.join("; "));
  console.log("  transferable levers:");
  for (const l of m.transferableLevers) console.log("    - " + l);
  console.log("  failure modes:");
  for (const f of m.failureModes) console.log("    - " + f);
  console.log("  cross-field examples:");
  for (const ex of m.crossFieldExamples) console.log("    - " + ex.field + ": " + ex.example);
  console.log("  invariant check: " + m.invariantCheck);
  console.log("  caveat: " + m.caveat);
  console.log("\n" + report.caveat);
}

function printUniversalPortfolio(ranking) {
  console.log("\n=== CROSS-FIELD LEVERAGE: FIELD CLOCKS (slowest first) ===");
  for (const r of ranking) {
    console.log("  " + r.id.padEnd(24) + " tier-1 " + String(r.tier1Days).padStart(8) + " d -> tier-2 " + String(r.tier2Days).padStart(8) + " d -> tier-3 " + String(r.tier3Days).padStart(8) + " d");
    console.log("      " + r.accelerationTarget);
  }
  console.log("\nRules: speed up the slowest clock first; strict three-tier portfolio (fast-loop unblockers / tooling multipliers / moonshots with explicit kill criteria); negative data is permanent; dual-use gate before any physical step.");
}

function printUniversalCycle(report) {
  console.log("\n=== UNIVERSAL CYCLE: " + report.adapter.label + " (round " + report.round + ") ===");
  console.log(report.statement);
  console.log("\nL1 Feasibility triage: " + report.triage.feasibilityClass + " | verdict " + report.triage.verdict + " | reframed " + (report.reframed ? "yes" : "no"));
  console.log(report.triage.statement);
  const wm = report.worldModel;
  console.log("\nL2 Physics-anchored world model: " + wm.nodeCount + " nodes, " + wm.edgeCount + " edges (" + wm.crossScaleEdges + " cross-scale), " + wm.feedbackLoops.length + " feedback loop(s), anchored to " + wm.laws.length + " hard laws.");
  for (const loop of wm.feedbackLoops.slice(0, 3)) console.log("    [" + loop.polarity + "] " + loop.nodes.join(" -> "));
  const iso = report.isomorphisms.top;
  console.log("\nL3 Cross-domain isomorphism: " + (iso ? iso.label + " [" + iso.id + ", confidence " + iso.confidence + "] (analogy only)" : "no canonical motif matched"));
  if (iso) for (const lever of iso.transferableLevers.slice(0, 3)) console.log("    lever: " + lever);
  const syn = report.synthesis;
  console.log("\nL4 Constraint-satisfying synthesis: " + syn.generated + " generated -> " + syn.counts.precheckPassed + " precheck-passed -> " + syn.counts.floorPassed + " floor-passed -> " + syn.counts.eligible + " eligible; dual-use blocked from auto-recommendation: " + report.dualUseGate.blockedCount);
  if (report.recommended) {
    const rec = report.recommended;
    console.log("    recommended: " + rec.id);
    console.log("    score " + rec.score + " (objectives " + rec.objectiveScore + " - anti-metric penalty " + rec.penaltyScore + ") | cost share " + rec.cost.share + " / " + rec.cost.ceiling);
    console.log("    layers: " + rec.layers.map((l) => l.layer + "=" + l.optionId).join(" | "));
    console.log("    metrics: " + Object.entries(rec.metrics).map(([k, v]) => k + " " + v).join(", "));
    console.log("    weakest metric: " + (rec.weakestMetric ? rec.weakestMetric.metric + " (margin " + rec.weakestMetric.margin + ")" : "n/a"));
  } else {
    console.log("    no candidate survived prechecks, floors and the dual-use filter.");
  }
  console.log("\nL5 Red team & calibration: " + report.redTeam.survivorsCount + "/" + report.redTeam.tested + " candidate(s) survived adversarial kill criteria; killed: " + (report.redTeam.killedIds.join(", ") || "none"));
  console.log("    claims: " + Object.entries(report.calibration.counts).map(([k, v]) => k + "=" + v).join(", "));
  for (const c of report.claims) console.log("    [" + c.class + " " + Math.round(c.confidence * 100) + "%] " + c.key + ": " + c.allowedLanguage.slice(0, 150));
  const al = report.activeLearning;
  console.log("\nL6 Active-learning physical oracle: " + al.selection.selected.length + "/" + al.selection.budget + " experiment(s) selected by expected information gain (dual-use blocked: " + al.selection.blockedByDualUse.length + ")");
  for (const e of al.selection.selected.slice(0, 4)) {
    console.log("    " + e.expectedInformationGain + " bits | " + e.id + " | tier " + e.tier + (e.boundaryCase ? " | boundary case" : ""));
  }
  if (al.ingestions.length) {
    console.log("    ingested outcomes: " + al.ingestions.length + "; negative-data appended: " + al.ingestions.filter((i) => i.negativeAppended).length);
  }
  console.log("    calibration: n=" + al.program.calibration.n + " Brier=" + al.program.calibration.brierScore + " uncertaintyScale=" + al.program.uncertaintyScale);
  console.log("\nNegative-data ledger: n=" + report.negativeData.length + " | verified=" + report.negativeData.verified + " | lastHash=" + report.negativeData.lastHash);
  console.log("Dual-use gate: " + report.dualUseGate.statement);
  console.log("Checks: " + (report.checks.ok ? "all passed" : "FAILED " + Object.entries(report.checks).filter(([k, v]) => k !== "ok" && !v).map(([k]) => k).join(", ")));
  console.log("Hard limit: " + report.hardLimit);
  console.log("\nNext:");
  for (const a of report.nextActions) console.log("  * " + a.action + " " + a.target + " - " + a.reason);
}

function printExcellenceCycle(r) {
  if (r.role_contract?.reporting_format?.verbosity === "concise_gate_deltas") printExcellenceCycleConcise(r);
  else printExcellenceCycleDetailed(r);
}

function printCycleRoleHeader(r) {
  const rc = r.role_contract;
  if (rc) {
    console.log("Role contract: " + rc.engine_name + " v" + rc.version + " | tier " + rc.operating_tier
      + " | verbosity " + rc.reporting_format?.verbosity + " | hash " + rc.hash + " | locked=" + rc.locked);
  }
}

function printExcellenceCycleConcise(r) {
  console.log("\n=== EXCELLENCE CYCLE (8-stage closed loop): " + (r.domain ?? "n/a") + " | run " + r.runId + " | cycle " + r.cycleIndex + " ===");
  printCycleRoleHeader(r);
  if (r.stopped) {
    console.log("Stopped at " + r.stoppedAt + ": " + r.reason);
    console.log("Hard limit: " + r.hardLimit);
    return;
  }
  console.log(r.statement);
  console.log("\nGate deltas:");
  for (const g of r.reporting?.gateDeltas ?? []) {
    console.log("  " + g.gate + ". " + g.stage + " [" + g.status + "]: " + g.summary);
  }
  if (r.oracleDesign) console.log("\nOracle gap -> probe design: " + r.oracleDesign.statement);
  if (r.escalation?.required) {
    console.log("\nEscalation: trigger=" + r.escalation.trigger + " | action=" + r.escalation.action + " | human decision required=" + r.escalation.humanDecisionRequired);
  }
  console.log("\nVerdict: release " + r.report.release.status + " | confidence " + r.confidenceTier
    + " | required artifacts complete=" + (r.reporting?.artifactsComplete === true));
  for (const reason of r.report.release.withheldReasons) console.log("  withheld: " + reason);
  if (r.report.release.allowed) {
    console.log("  handoff steps (" + r.role_contract.operating_tier + ", execution by human/external team only):");
    for (const step of r.report.release.steps) console.log("    - " + step);
  }
  console.log("\nController: stage " + r.controller.current_stage + " | status " + r.controller.status + " | next cycle " + r.controller.cycle_index
    + " | compute left " + r.controller.compute_and_lab_budget.remaining_compute_units
    + " | oracle batches left " + r.controller.compute_and_lab_budget.remaining_oracle_batches);
  console.log("Checks: " + (r.checks.ok ? "all passed" : "FAILED " + Object.entries(r.checks).filter(([k, v]) => k !== "ok" && !v).map(([k]) => k).join(", ")));
  console.log("Hard limit: " + r.hardLimit);
  process.stdout.write("\n" + r.roleHardLimit + "\n");
}

function printExcellenceCycleDetailed(r) {
  console.log("\n=== EXCELLENCE CYCLE (8-stage closed loop): " + (r.domain ?? "n/a") + " | run " + r.runId + " | cycle " + r.cycleIndex + " ===");
  printCycleRoleHeader(r);
  if (r.stopped) {
    console.log("Stopped at " + r.stoppedAt + ": " + r.reason);
    console.log("Hard limit: " + r.hardLimit);
    return;
  }
  console.log(r.statement);
  console.log("\n1 Frame: " + r.frame.feasibilityClass + " / " + r.frame.verdict + (r.frame.reframed ? " (reframed)" : "")
    + " | contract " + r.frame.signedProblemSpec.hash + " locked=" + r.frame.signedProblemSpec.locked
    + " | floors " + r.frame.signedProblemSpec.primaryThresholds.length + ", anti-ceilings " + r.frame.signedProblemSpec.antiCeilings.length
    + ", safety floors " + r.frame.signedProblemSpec.safetyFloors.length + ", kill criteria " + r.frame.signedProblemSpec.killCriteria.length);
  console.log("\n2 Survey: " + r.survey.worldSummary.nodeCount + " nodes, " + r.survey.worldSummary.edgeCount
    + " edges, " + r.survey.worldSummary.hiddenNodes + " hidden state(s), " + r.survey.worldSummary.feedbackLoops + " feedback loop(s); prior dead ends " + r.survey.priorFailures.entries.length);
  for (const b of r.survey.bottlenecks.slice(0, 4)) {
    console.log("    #" + b.rank + " " + b.id + " [" + b.kind + ", conf " + b.confidence + ", score " + b.bottleneckScore + "] " + b.reasons.join("; "));
  }
  console.log("\n3 Craft: " + r.craft.synthesis.generated + " generated -> " + r.craft.proposals.length + " diverse proposals ("
    + r.craft.candidateFamilies.map((f) => f.hardwareOptionId + ":" + f.count).join(", ") + ") | prior dead ends excluded: " + r.craft.excludedPriorDeadEnds.length);
  for (const p of r.craft.proposals) console.log("    " + p.id + " [score " + p.score + "]");
  console.log("\n4 Simulate: " + r.simulate.statement);
  for (const c of r.simulate.survivors.slice(0, 4)) {
    console.log("    " + c.id + " score " + c.simulation.tier2.meanScore + " / tier-3 mean " + c.simulation.tier3.meanScore
      + " interval [" + c.simulation.interval.join(", ") + "] tailRisk " + c.simulation.tailRisk);
  }
  console.log("\n5 Falsify: " + r.falsify.statement);
  for (const k of r.falsify.killed) console.log("    KILLED [" + k.flawClass + "] " + k.candidateId + ": " + (k.reasons[0] ?? "counterexample"));
  for (const s of r.falsify.survivors.slice(0, 4)) console.log("    SURVIVED " + s.id + " (boundary warnings: " + (s.falsify?.boundaryWarnings?.length ?? 0) + ", zero-margin layers: " + (s.falsify?.ablation?.zeroMarginLayers?.length ?? 0) + ")");
  console.log("\n6 Verify: " + r.verify.statement);
  if (r.verify.protocol) {
    console.log("    protocol " + r.verify.protocol.id + " v" + r.verify.protocol.version + " hash " + r.verify.protocol.protocolHash + " locked=" + r.verify.protocol.locked + " blinded=" + r.verify.protocol.blinded);
    console.log("    statuses: " + Object.entries(r.verify.byCandidate).map(([id, v]) => id + "=" + v.status).join(" | ") || "none");
    if (r.verify.discrepancies.length) console.log("    discrepancies: " + r.verify.discrepancies.length);
  } else if (r.oracleDesign) {
    console.log("    oracle gap: pivoted to probe/sensor design; no verification claim; no oracle batch consumed");
  }
  console.log("\n7 Learn: world model " + r.learn.worldUpdate.previousVersion + " -> " + r.learn.worldUpdate.version
    + " | edge priors updated " + r.learn.worldUpdate.edgeConfidenceChanges.length + " | " + r.learn.negativeArchive.statement);
  console.log("    route: " + r.route.rule + " -> " + r.route.nextStage + " (" + r.route.action + ")");
  console.log("    " + r.route.reason);
  console.log("\n8 Report: " + r.report.status + " | confidence tier " + r.report.confidenceTier + " | release " + r.report.release.status);
  console.log("    " + r.report.statement);
  for (const reason of r.report.release.withheldReasons) console.log("    withheld: " + reason);
  if (r.report.release.allowed) {
    for (const step of r.report.release.steps) console.log("    step: " + step);
  }
  console.log("    six sections: " + r.report.sectionOrder.join(", "));
  console.log("\nController: stage " + r.controller.current_stage + " | status " + r.controller.status + " | next cycle " + r.controller.cycle_index
    + " | compute left " + r.controller.compute_and_lab_budget.remaining_compute_units
    + " | oracle batches left " + r.controller.compute_and_lab_budget.remaining_oracle_batches
    + " | ledger n=" + r.ledger.length + " verified=" + r.ledger.verify().ok);
  console.log("Checks: " + (r.checks.ok ? "all passed" : "FAILED " + Object.entries(r.checks).filter(([k, v]) => k !== "ok" && !v).map(([k]) => k).join(", ")));
  console.log("Hard limit: " + r.hardLimit);
}

function banner() {
  console.log("\x1b[36m∞ Infinity Æ — Artificial Excellence (always active)\x1b[0m");
}

function bannerText() {
  return "∞ Infinity Æ — Artificial Excellence";
}

function help() {
  banner();
  console.log(helpText());
}

function helpText() {
  return [
    "",
    "Commands:",
    "  node cli.js survey [round]              The Æ discovers & ranks problems itself",
    "  node cli.js work [round] [N]             Run a work round (N = virtual models)",
    "  node cli.js round [r] [N] [top]          Work round with workTopN = top",
    "  node cli.js contribute <idea>            A human idea; the Æ helps make it real",
    "  node cli.js identify <binomial>          Full taxonomic rank path",
    "  node cli.js expand <taxon>               Drill down (e.g. Kingdom:Animalia)",
    "  node cli.js research <taxon>             Shared traits of a common group",
    "  node cli.js discover <binomial> [json]   The Æ infers a living thing humans may not have",
    "  node cli.js ingest <file.json>           Feed new recorded-source data; the Æ updates",
    "  node cli.js organism <name> [3d]         SVG (and 3D-JS) organism model",
    "  node cli.js craft [malaria] [count] [r]  Survey thoughts base -> explode quintillions of designs -> deepen -> 7-world sim -> verify",
    "  node cli.js infra [thoughts] [nodes] [characters]  Resource plan: power, cooling, memory, storage, interconnect",
    "  node cli.js infra budgets                Reference budgets (billion/trillion thoughts, 7 × 8.33B world simulation)",
    "  node cli.js simulate [domain] [r] [n]    Simulation phase: target contract -> ingest -> design/dock/MD/ADMET/PKPD -> 7-world virtual trial -> wet-lab loop",
    "  node cli.js simulate domains             List simulation domain packs (human malaria, veterinary, plant, battery electrolyte)",
    "  node cli.js simulate engines             List declared external engine adapters, accuracy ladder and benchmark protocol",
    "  node cli.js simulate adapters            Probe locally installed open-source adapters (RDKit, SciPy, SymPy, Z3, PySCF, Vina, Open Babel)",
    "  node cli.js simulate twins               List digital-twin / BIM packs (Burj Khalifa, Seawise Giant, Museum of the Future, Digital Grotesque II, generic PWR)",
    "  node cli.js simulate twin <id> [lod]     Build an evidence-capped digital twin and write SVG evidence",
    "  node cli.js simulate reuse <src> <dst>   Plan component/material reuse across two twins (not structural equivalence)",
    "  node cli.js universal [fields]           List Universal Operating Stack field adapters + clocks",
    "  node cli.js universal run <field> [r]    Run the 6-layer universal cycle in a field + SVG evidence",
    "  node cli.js universal triage <target>    Hard-law feasibility triage (reframe or kill impossible targets)",
    "  node cli.js universal isomorphisms <text> Cross-domain structural motif match (hypothesis only, not proof)",
    "  node cli.js universal portfolio          Field clock ranking (slowest clock first)",
    "  node cli.js cycle [field] [round]       Run the 8-stage closed-loop Excellence Cycle (Frame..Report) + write six-section dossier",
    "  node cli.js contract [json]              Print the stamped role contract (engine/human mandate, authority matrix, red lines)",
    "  node cli.js docs                         Print documentation",
    "",
    "Python reference (stdlib only, no external frameworks):",
    "  python test/role_contract_test.py      Role contract schema + JS<->Python hash cross-check",
    "  python -m infinity_ae.run_demo         2-cycle HIV-1 demo: in-silico loop + stub-oracle boundary",
    "",
  ].join("\n");
}

main().catch((err) => {
  console.error("∞ Æ error:", err.message);
  process.exit(1);
});
