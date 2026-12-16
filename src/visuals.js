// Visual generator — SVG (2D organism schematic) + 3D-JS (THREE.js)
// ----------------------------------------------------------------------------
// The Æ can "generate a visual of the simulation to justify its work." For
// organism models (the two human prototypes + any catalog organism) we render:
//
//   - SVG: a 2D schematic that lays out the organism's classification,
//     systems, and the build tree (cell -> tissue -> organ -> system ->
//     organism). This is what `node cli.js visual <organism>` writes.
//   - 3D-JS: a THREE.js snippet that constructs a procedural low-poly model
//     (a humanoid figure for the humans, a simple shape for other organisms)
//     annotated with the system labels. The Æ emits this as a .js file that
//     the user drops into a browser page.
//
// No external deps. The SVG is a standalone file; the 3D-JS is a script the
// user loads alongside three.js.

import { PROTOTYPES, LIVING_THINGS } from "./life.js";

// ---------------------------------------------------------------------------
// SVG
// ---------------------------------------------------------------------------

/**
 * Render a 2D schematic of an organism (prototype or catalog entry) as SVG.
 * @param {object} organism  an object with .label, .rank, .systems, .cellLevel
 * @param {object} [extra]   { title, subtitle }
 * @returns {string} SVG markup
 */
export function organismSvg(organism, extra = {}) {
  const W = 900;
  const H = 520;
  const pad = 28;

  const rank = organism.rank ?? {};
  const rankRows = Object.entries(rank)
    .filter(([, v]) => v)
    .map(([k, v]) => `<tspan x="${pad + 140}" dy="1.1em" font-size="13" fill="#cbd5e1">${k}: ${v}</tspan>`);

  const systems = organism.systems ?? (organism.cellLevel ?? []).map((c) => c.split(";")[0].split("(")[0].trim());
  const systemChips = systems
    .map((s, i) => {
      const col = i % 4;
      const row = Math.floor(i / 4);
      const x = pad + col * 150;
      const y = pad + 170 + row * 34;
      return `<g transform="translate(${x}, ${y})">
        <rect width="140" height="26" rx="6" fill="#0f172a" stroke="#1e293b"/>
        <text x="70" y="17" text-anchor="middle" font-size="11" fill="#94a3b8" font-family="sans-serif">${s.replace(/<[^>]+>/g, "").slice(0, 22)}</text>
      </g>`;
    })
    .join("\n");

  const cellLevel = (organism.cellLevel ?? [])
    .map((c) => `<tspan x="${pad + 640}" dy="1.1em" font-size="12" fill="#64748b">• ${c}</tspan>`)
    .join("\n");

  const title = extra.title ?? organism.label ?? organism.binomial ?? "organism";
  const subtitle = extra.subtitle ?? (organism.binomial ? "binomial: " + organism.binomial : "");

  return `<?xml version="1.0"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <rect width="${W}" height="${H}" fill="#0b1120"/>
  <text x="${pad}" y="${pad + 20}" font-family="sans-serif" font-size="18" fill="#e2e8f0">${title}</text>
  <text x="${pad}" y="${pad + 38}" font-family="sans-serif" font-size="12" fill="#475569">${subtitle}</text>

  <text x="${pad}" y="${pad + 70}" font-family="sans-serif" font-size="12" fill="#38bdf8" font-weight="bold">TAXONOMIC RANK</text>
  <text x="${pad + 140}" y="${pad + 70}" font-family="sans-serif">
    ${rankRows.join("\n") || "<tspan>—</tspan>"}
  </text>

  <text x="${pad}" y="${pad + 150}" font-family="sans-serif" font-size="12" fill="#38bdf8" font-weight="bold">ORGAN SYSTEMS</text>
  ${systemChips}

  <text x="${pad + 640}" y="${pad + 70}" font-family="sans-serif" font-size="12" fill="#38bdf8" font-weight="bold">CELL-LEVEL BUILD</text>
  <text x="${pad + 640}" y="${pad + 70}" font-family="sans-serif">
    ${cellLevel || "<tspan>—</tspan>"}
  </text>

  <text x="${pad}" y="${H - 14}" font-family="sans-serif" font-size="11" fill="#475569">∞ Æ — organism schematic (for simulation)</text>
</svg>`;
}

/** Render the population / simulation evidence (7 world-copies) as SVG. */
export function simulationSvg(summary, worldSim) {
  const W = 900;
  const H = 340;
  const pad = 40;
  const copies = worldSim?.copies ?? [];
  const n = Math.max(copies.length, 1);
  const barW = Math.max(10, Math.floor((W - 2 * pad) / n) - 14);

  const bars = copies
    .map((c, i) => {
      const x = pad + i * ((W - 2 * pad) / n);
      const h = Math.round(c.meanCureRate * (H - 2 * pad - 50));
      const y = H - pad - 20 - h;
      const color = c.meanCureRate >= 0.999 ? "#22c55e" : c.meanCureRate >= 0.9 ? "#38bdf8" : "#f59e0b";
      return `<rect x="${x.toFixed(1)}" y="${y}" width="${barW}" height="${h}" fill="${color}">
<title>world copy ${c.worldIndex}: mean cure ${(c.meanCureRate * 100).toFixed(1)}%</title></rect>`;
    })
    .join("\n");

  const labels = copies
    .map(
      (c, i) =>
        `<text x="${(pad + i * ((W - 2 * pad) / n) + barW / 2).toFixed(1)}" y="${H - pad - 8}" text-anchor="middle" font-family="sans-serif" font-size="11" fill="#94a3b8">copy ${c.worldIndex}</text>`
    )
    .join("\n");

  const rw = summary?.realWorldEstimate;
  const readout = rw
    ? `<text x="${pad}" y="${H - 6}" font-family="sans-serif" font-size="11" fill="#64748b">extrapolated to ${rw.extrapolatedTo}: est. mean cure ${(rw.estimatedRealMeanCure * 100).toFixed(2)}% across ${rw.totalModels.toLocaleString()} virtual characters in ${rw.worldCopies} world-copies</text>`
    : "";

  const consistency =
    summary?.consistentAcrossCopies === false
      ? `<text x="${W - pad}" y="24" text-anchor="end" font-family="sans-serif" font-size="11" fill="#f59e0b">INCONSISTENT across world-copies</text>`
      : `<text x="${W - pad}" y="24" text-anchor="end" font-family="sans-serif" font-size="11" fill="#22c55e">consistent across all ${summary?.worldCopies ?? 7} copies</text>`;

  return `<?xml version="1.0"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <rect width="${W}" height="${H}" fill="#0b1120"/>
  <text x="${pad}" y="24" font-family="sans-serif" font-size="14" fill="#94a3b8">∞ Æ — ${summary?.mechanism ?? "simulation"} (${(summary?.totalModels ?? 0).toLocaleString()} characters, ${summary?.worldCopies ?? 7} copies)</text>
  ${consistency}
  ${bars}
  ${labels}
  ${readout}
</svg>`;
}

// ---------------------------------------------------------------------------
// 3D-JS (THREE.js) — a procedural model the user drops into a browser page
// ---------------------------------------------------------------------------

/**
 * Generate a THREE.js snippet that builds a low-poly humanoid (for the two
 * human prototypes) or a simple annotated shape (for other organisms).
 * Returns a self-contained IIFE the user can save as .js and load after
 * including three.js.
 *
 * @param {object} organism  prototype or catalog entry
 * @param {string} canvasId  the <canvas> element id to render into
 */
export function organismThreeJs(organism, canvasId = "organism-canvas") {
  const isHuman = organism.karyotype === "46,XY" || organism.karyotype === "46,XX";

  const systems = organism.systems ?? [];
  const systemsBlock = systems
    .map((s, i) => {
      const angle = (i / Math.max(systems.length, 1)) * Math.PI * 2;
      const x = (Math.cos(angle) * 60).toFixed(1);
      const z = (Math.sin(angle) * 60).toFixed(1);
      return `
    // system label: ${s.replace(/"/g, "")}
    const label${i} = makeSprite(${JSON.stringify(s)}, "#94a3b8");
    label${i}.position.set(${x}, ${40 + i * 2}, ${z});
    scene.add(label${i});
    const line${i} = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 30, 0), label${i}.position]),
      new THREE.LineBasicMaterial({ color: 0x334155 })
    );
    scene.add(line${i});`;
    })
    .join("");

  const bodyBlock = isHuman
    ? `
    // Low-poly humanoid figure (head + torso + limbs)
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x60a5fa, roughness: 0.6, metalness: 0.1 });
    const head = new THREE.Mesh(new THREE.SphereGeometry(6, 16, 12), bodyMat);
    head.position.y = 56;
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(7, 9, 22, 12), bodyMat);
    torso.position.y = 38;
    const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(8, 7, 8, 12), bodyMat);
    pelvis.position.y = 24;
    const armL = new THREE.Mesh(new THREE.CylinderGeometry(2, 2, 20, 8), bodyMat);
    armL.position.set(-12, 40, 0); armL.rotation.z = 0.3;
    const armR = armL.clone(); armR.position.x = 12; armR.rotation.z = -0.3;
    const legL = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 2.5, 22, 8), bodyMat);
    legL.position.set(-5, 10, 0);
    const legR = legL.clone(); legR.position.x = 5;
    [head, torso, pelvis, armL, armR, legL, legR].forEach((m) => scene.add(m));
    // Skeleton hint (a line down the spine)
    const spine = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 58, 0), new THREE.Vector3(0, 0, 0)]),
      new THREE.LineBasicMaterial({ color: 0x22c55e })
    );
    scene.add(spine);`
    : `
    // Generic organism: a glowing icosahedron annotated with its systems
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x34d399, roughness: 0.5, metalness: 0.2, wireframe: true });
    const blob = new THREE.Mesh(new THREE.IcosahedronGeometry(18, 2), bodyMat);
    blob.position.y = 30;
    scene.add(blob);
    const core = new THREE.Mesh(new THREE.IcosahedronGeometry(6, 3), new THREE.MeshStandardMaterial({ color: 0x60a5fa, roughness: 0.4 }));
    core.position.y = 30;
    scene.add(core);`;

  const karyo = organism.karyotype ? `  scene.title = ${JSON.stringify(organism.label)} + " (" + ${JSON.stringify(organism.karyotype)} + ")";` : "";

  return `// ∞ Æ — 3D organism model for ${organism.label ?? organism.binomial ?? "organism"}
// Load after including three.js: <script src="three.min.js"><\\u002f>script>
// Then include this file and call: AE.render(${JSON.stringify(organism.label ?? organism.binomial ?? "organism")})

const AE = (function () {
  let scene, camera, renderer, spin = false;

  function makeSprite(text, color) {
    const cnv = document.createElement("canvas");
    cnv.width = 256; cnv.height = 64;
    const ctx = cnv.getContext("2d");
    ctx.font = "20px sans-serif";
    ctx.fillStyle = color;
    ctx.textAlign = "center";
    ctx.fillText(text, 128, 36);
    const tex = new THREE.CanvasTexture(cnv);
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true }));
    sprite.scale.set(60, 15, 1);
    return sprite;
  }

  function init() {
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b1120);
    camera = new THREE.PerspectiveCamera(50, 1, 0.1, 2000);
    camera.position.set(0, 40, 120);
    camera.lookAt(0, 30, 0);

    renderer = new THREE.WebGLRenderer({ canvas: document.getElementById("${canvasId}"), antialias: true });
    renderer.setSize(900, 520);

    const amb = new THREE.AmbientLight(0x404050, 1.2);
    const key = new THREE.DirectionalLight(0xffffff, 1.1);
    key.position.set(40, 80, 60);
    scene.add(amb, key);

${bodyBlock}
${systemsBlock}
${karyo}

    // Orbit: drag to rotate
    let dragging = false, px = 0, py = 0;
    renderer.domElement.addEventListener("pointerdown", (e) => { dragging = true; px = e.clientX; py = e.clientY; });
    renderer.domElement.addEventListener("pointerup", () => { dragging = false; });
    renderer.domElement.addEventListener("pointermove", (e) => {
      if (!dragging) return;
      const dx = e.clientX - px, dy = e.clientY - py;
      px = e.clientX; py = e.clientY;
      camera.position.applyAxisAngle(new THREE.Vector3(0, 1, 0), dx * 0.005);
      camera.lookAt(0, 30, 0);
    });

    function loop() {
      requestAnimationFrame(loop);
      if (spin) { blob && blob.rotation.y += 0.005; }
      renderer.render(scene, camera);
    }
    loop();
    return { scene, camera, renderer, setSpin: (v) => { spin = v; } };
  }

  return {
    render: (label) => init(),
  };
})();
`;
}

export default { organismSvg, simulationSvg, organismThreeJs };
