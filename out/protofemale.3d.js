// ∞ Æ — 3D organism model for Female human prototype
// Load after including three.js: <script src="three.min.js"><\u002f>script>
// Then include this file and call: AE.render("Female human prototype")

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

    renderer = new THREE.WebGLRenderer({ canvas: document.getElementById("organism-canvas"), antialias: true });
    renderer.setSize(900, 520);

    const amb = new THREE.AmbientLight(0x404050, 1.2);
    const key = new THREE.DirectionalLight(0xffffff, 1.1);
    key.position.set(40, 80, 60);
    scene.add(amb, key);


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
    scene.add(spine);

    // system label: cardiovascular
    const label0 = makeSprite("cardiovascular", "#94a3b8");
    label0.position.set(60.0, 40, 0.0);
    scene.add(label0);
    const line0 = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 30, 0), label0.position]),
      new THREE.LineBasicMaterial({ color: 0x334155 })
    );
    scene.add(line0);
    // system label: respiratory
    const label1 = makeSprite("respiratory", "#94a3b8");
    label1.position.set(53.1, 42, 27.9);
    scene.add(label1);
    const line1 = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 30, 0), label1.position]),
      new THREE.LineBasicMaterial({ color: 0x334155 })
    );
    scene.add(line1);
    // system label: digestive
    const label2 = makeSprite("digestive", "#94a3b8");
    label2.position.set(34.1, 44, 49.4);
    scene.add(label2);
    const line2 = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 30, 0), label2.position]),
      new THREE.LineBasicMaterial({ color: 0x334155 })
    );
    scene.add(line2);
    // system label: nervous
    const label3 = makeSprite("nervous", "#94a3b8");
    label3.position.set(7.2, 46, 59.6);
    scene.add(label3);
    const line3 = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 30, 0), label3.position]),
      new THREE.LineBasicMaterial({ color: 0x334155 })
    );
    scene.add(line3);
    // system label: endocrine
    const label4 = makeSprite("endocrine", "#94a3b8");
    label4.position.set(-21.3, 48, 56.1);
    scene.add(label4);
    const line4 = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 30, 0), label4.position]),
      new THREE.LineBasicMaterial({ color: 0x334155 })
    );
    scene.add(line4);
    // system label: immune/lymphatic
    const label5 = makeSprite("immune/lymphatic", "#94a3b8");
    label5.position.set(-44.9, 50, 39.8);
    scene.add(label5);
    const line5 = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 30, 0), label5.position]),
      new THREE.LineBasicMaterial({ color: 0x334155 })
    );
    scene.add(line5);
    // system label: urinary
    const label6 = makeSprite("urinary", "#94a3b8");
    label6.position.set(-58.3, 52, 14.4);
    scene.add(label6);
    const line6 = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 30, 0), label6.position]),
      new THREE.LineBasicMaterial({ color: 0x334155 })
    );
    scene.add(line6);
    // system label: reproductive (male)
    const label7 = makeSprite("reproductive (male)", "#94a3b8");
    label7.position.set(-58.3, 54, -14.4);
    scene.add(label7);
    const line7 = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 30, 0), label7.position]),
      new THREE.LineBasicMaterial({ color: 0x334155 })
    );
    scene.add(line7);
    // system label: reproductive (female)
    const label8 = makeSprite("reproductive (female)", "#94a3b8");
    label8.position.set(-44.9, 56, -39.8);
    scene.add(label8);
    const line8 = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 30, 0), label8.position]),
      new THREE.LineBasicMaterial({ color: 0x334155 })
    );
    scene.add(line8);
    // system label: musculoskeletal
    const label9 = makeSprite("musculoskeletal", "#94a3b8");
    label9.position.set(-21.3, 58, -56.1);
    scene.add(label9);
    const line9 = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 30, 0), label9.position]),
      new THREE.LineBasicMaterial({ color: 0x334155 })
    );
    scene.add(line9);
    // system label: integumentary
    const label10 = makeSprite("integumentary", "#94a3b8");
    label10.position.set(7.2, 60, -59.6);
    scene.add(label10);
    const line10 = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 30, 0), label10.position]),
      new THREE.LineBasicMaterial({ color: 0x334155 })
    );
    scene.add(line10);
    // system label: sensory
    const label11 = makeSprite("sensory", "#94a3b8");
    label11.position.set(34.1, 62, -49.4);
    scene.add(label11);
    const line11 = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 30, 0), label11.position]),
      new THREE.LineBasicMaterial({ color: 0x334155 })
    );
    scene.add(line11);
    // system label: blood / hematopoietic
    const label12 = makeSprite("blood / hematopoietic", "#94a3b8");
    label12.position.set(53.1, 64, -27.9);
    scene.add(label12);
    const line12 = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 30, 0), label12.position]),
      new THREE.LineBasicMaterial({ color: 0x334155 })
    );
    scene.add(line12);
  scene.title = "Female human prototype" + " (" + "46,XX" + ")";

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
