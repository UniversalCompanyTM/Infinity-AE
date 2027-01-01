"""infinity_ae.live_server - local real-time dashboard for Infinity Æ.

Stdlib-only HTTP server. Open http://127.0.0.1:8765 in your browser and
watch Æ work live: every stage, crafted candidate, killed candidate,
quality check, debate, and final verdict streams in real time via
Server-Sent Events (SSE). You can also submit a problem directly from the
browser and watch it run — no assistant needed.

Endpoints:
  GET  /            live dashboard HTML
  GET  /events      SSE stream of live events
  GET  /api/events  JSON event history
  GET  /api/state   current engine state
  POST /work        submit a problem (form or JSON) to run live

Run: `python -m infinity_ae.live_server [--port 8765]`
"""

from __future__ import annotations

from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse, parse_qs
import argparse
import json
import queue
import threading
from typing import Any, Mapping

from .core import InfinityAECore
from .live import AEvent


class LiveServerState:
    """Shared state between the HTTP handlers and the Æ engine."""

    def __init__(self) -> None:
        self.ae = InfinityAECore()
        self.lock = threading.RLock()
        self.clients: list[queue.Queue[str]] = []
        self.running = False
        self.last_result: dict[str, Any] | None = None
        self.error: str | None = None

        # Subscribe Æ's event bus to every connected browser client.
        self.ae.event_bus.subscribe(self._broadcast)

    def _broadcast(self, event: AEvent) -> None:
        payload = f"event: ae\ndata: {event.to_json()}\n\n"
        with self.lock:
            clients = list(self.clients)
        for q in clients:
            try:
                q.put_nowait(payload)
            except queue.Full:
                pass

    def add_client(self) -> queue.Queue[str]:
        q: queue.Queue[str] = queue.Queue(maxsize=500)
        with self.lock:
            self.clients.append(q)
        return q

    def remove_client(self, q: queue.Queue[str]) -> None:
        with self.lock:
            if q in self.clients:
                self.clients.remove(q)

    def submit_problem(self, problem: Mapping[str, Any]) -> bool:
        with self.lock:
            if self.running:
                return False
            self.running = True
            self.error = None
        def _run() -> None:
            try:
                result = self.ae.work(dict(problem))
                with self.lock:
                    self.last_result = {
                        "run_id": result.run_id,
                        "problem_id": result.problem_id,
                        "status": result.final_status.value,
                        "tier": result.confidence_tier.value,
                        "grade": result.quality_grade,
                        "debate": result.debate_consensus,
                        "trace_steps": len(result.trace),
                    }
            except Exception as exc:  # noqa: BLE001
                with self.lock:
                    self.error = repr(exc)
            finally:
                with self.lock:
                    self.running = False
                self._broadcast_system("run_idle", "Æ is idle and ready for the next problem.")
        threading.Thread(target=_run, daemon=True).start()
        return True

    def _broadcast_system(self, kind: str, message: str) -> None:
        payload = json.dumps(
            {"kind": kind, "message": message, "seq": 0, "run_id": "system"}
        )
        with self.lock:
            clients = list(self.clients)
        for q in clients:
            try:
                q.put_nowait(f"event: ae\ndata: {payload}\n\n")
            except queue.Full:
                pass


_DASHBOARD_HTML = r"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Infinity Æ — Live Console</title>
<link rel="icon" href="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'><text y='26' font-size='26'>∞</text></svg>">
<style>
  :root { --bg:#0b1020; --panel:#121a32; --ink:#e8edf7; --muted:#8ea0c0;
          --accent:#5ad1c8; --warn:#f5a623; --bad:#e74c3c; --good:#3fb950; }
  * { box-sizing:border-box; }
  body { margin:0; background:var(--bg); color:var(--ink);
         font:14px/1.5 "Segoe UI",Inter,system-ui,sans-serif; }
  header { padding:16px 24px; background:var(--panel); border-bottom:1px solid #24304f;
           display:flex; justify-content:space-between; align-items:center; }
  h1 { margin:0; font-size:20px; letter-spacing:.5px; }
  .badge { padding:4px 10px; border-radius:12px; font-size:12px;
           background:#1d2b4d; color:var(--accent); }
  .badge.busy { color:var(--warn); }
  main { display:grid; grid-template-columns:360px 1fr; gap:16px; padding:16px 24px; height:calc(100vh - 62px); }
  .panel { background:var(--panel); border:1px solid #24304f; border-radius:10px;
           padding:14px; display:flex; flex-direction:column; min-height:0; }
  h2 { margin:0 0 10px; font-size:14px; color:var(--muted); text-transform:uppercase; letter-spacing:1px; }
  textarea, input, select, button { font:inherit; }
  textarea, input, select { width:100%; background:#0b1020; color:var(--ink);
                    border:1px solid #2b3a5e; border-radius:6px; padding:8px; }
  textarea { height:110px; resize:vertical; font-family:Consolas,monospace; font-size:12px; }
  label { display:block; color:var(--muted); font-size:12px; margin:8px 0 4px; }
  button { margin-top:10px; background:var(--accent); color:#06121a; border:0;
           border-radius:6px; padding:9px 14px; font-weight:600; cursor:pointer; }
  button:disabled { opacity:.5; cursor:not-allowed; }
  .stats { display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-bottom:10px; }
  .stat { background:#0b1020; border:1px solid #24304f; border-radius:6px; padding:8px; }
  .stat .k { font-size:11px; color:var(--muted); }
  .stat .v { font-size:16px; font-weight:600; }
  #log { flex:1; overflow-y:auto; font-family:Consolas,"Courier New",monospace; font-size:12px; }
  .ev { padding:5px 8px; border-bottom:1px solid #1c2642; display:flex; gap:10px; }
  .ev .seq { color:var(--muted); min-width:34px; }
  .ev .kind { min-width:110px; font-weight:600; }
  .ev .msg { flex:1; }
  .ev.kind-stage .kind { color:var(--accent); }
  .ev.kind-negative .kind, .ev.kind-quality .kind { color:var(--bad); }
  .ev.kind-candidates .kind { color:var(--good); }
  .ev.kind-run_completed .kind, .ev.kind-debate .kind { color:var(--warn); }
  .hint { color:var(--muted); font-size:11px; margin-top:8px; }
</style>
</head>
<body>
<header>
  <h1>∞ Æ — Infinity Æ Live Console</h1>
  <span id="status" class="badge">connecting…</span>
</header>
<main>
  <section class="panel">
    <h2>Submit a problem</h2>
    <label>Problem ID</label>
    <input id="pid" value="live_problem_001">
    <label>Domain (loaded from Æ's 17 field profiles)</label>
    <select id="domain"></select>
    <label>Goal</label>
    <textarea id="goal"></textarea>
    <label>Primary metric(s), comma-separated</label>
    <input id="metrics" value="">
    <button id="go">Charge Æ → Run live</button>
    <div class="hint">No hardcoded demo projects. Select any field; Æ derives candidate actions, metrics, and hard laws from the signed DomainProfile and ProblemSpec. Every step streams live.</div>
    <h2 style="margin-top:18px">Test challenges</h2>
    <button id="p1" style="background:#26365e;color:var(--ink);margin-top:4px">HIV/AIDS</button>
    <button id="p2" style="background:#26365e;color:var(--ink);margin-top:4px">Moving Sofa</button>
    <button id="p3" style="background:#26365e;color:var(--ink);margin-top:4px">Kryptos K4</button>
  </section>
  <section class="panel">
    <h2>Live event stream</h2>
    <div class="stats">
      <div class="stat"><div class="k">Events</div><div class="v" id="evcount">0</div></div>
      <div class="stat"><div class="k">Negatives archived</div><div class="v" id="negcount">0</div></div>
      <div class="stat"><div class="k">Current tier</div><div class="v" id="tier">—</div></div>
      <div class="stat"><div class="k">Last grade</div><div class="v" id="grade">—</div></div>
    </div>
    <div id="log"></div>
  </section>
</main>
<script>
let count = 0;
let domainProfiles = {};
const log = document.getElementById('log');
const statusEl = document.getElementById('status');
const evcount = document.getElementById('evcount');
const negcount = document.getElementById('negcount');
const tier = document.getElementById('tier');
const grade = document.getElementById('grade');
const domainSel = document.getElementById('domain');
const goalEl = document.getElementById('goal');
const metricsEl = document.getElementById('metrics');

function selectDomain(id) {
  const p = domainProfiles[id];
  if (!p) return;
  goalEl.value = p.purpose + ' — ' + (p.characteristic_problems[0] || 'advance the field');
  metricsEl.value = (p.characteristic_problems.slice(0,2) || ['metric']).join(', ');
}

fetch('/api/domains').then(r => r.json()).then(d => {
  for (const p of d.domains) {
    domainProfiles[p.id] = p;
    const opt = document.createElement('option');
    opt.value = p.id;
    opt.textContent = p.id + '  (' + p.discipline + ')';
    domainSel.appendChild(opt);
  }
  selectDomain(domainSel.value || 'medicine');
});
domainSel.onchange = () => selectDomain(domainSel.value);

function addEvent(e) {
  if (e.seq === 0) { statusEl.textContent = e.message; statusEl.className = 'badge'; return; }
  count++;
  evcount.textContent = count;
  if (e.kind === 'negative') negcount.textContent = Number(negcount.textContent) + 1;
  if (e.data && e.data.confidence_tier) tier.textContent = e.data.confidence_tier;
  if (e.kind === 'quality' && e.data) grade.textContent = e.data.grade;
  const div = document.createElement('div');
  div.className = 'ev kind-' + e.kind;
  div.innerHTML = `<span class="seq">${String(e.seq).padStart(3,'0')}</span>` +
                   `<span class="kind">${e.kind}</span>` +
                   `<span class="msg"></span>`;
  div.querySelector('.msg').textContent = e.message;
  log.appendChild(div);
  log.scrollTop = log.scrollHeight;
}

const es = new EventSource('/events');
es.onopen = () => { statusEl.textContent = 'live ●'; statusEl.className = 'badge'; };
es.onerror = () => { statusEl.textContent = 'reconnecting…'; statusEl.className = 'badge busy'; };
es.addEventListener('ae', (ev) => { try { addEvent(JSON.parse(ev.data)); } catch(e) {} });

function submit(obj) {
  fetch('/work', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(obj)})
    .then(r => r.json()).then(d => {
      statusEl.textContent = d.running ? 'Æ working…' : (d.error || 'busy');
      statusEl.className = 'badge busy';
    });
}

const metricList = () => metricsEl.value.split(',').map(s=>s.trim()).filter(Boolean);
const selectedProfile = () => domainProfiles[domainSel.value] || {};

document.getElementById('go').onclick = () => {
  submit({id:document.getElementById('pid').value,
          domain:domainSel.value,
          raw_goal:goalEl.value,
          primary_metrics:metricList().length ? metricList() : ["metric"],
          threshold:1.0,
          invariants:selectedProfile().hard_laws || ["safe"],
          actions:selectedProfile().characteristic_problems || [],
          compute:30.0, max_cycles:8});
};
document.getElementById('p1').onclick = () => {
  document.getElementById('pid').value='hiv_aids_treatment';
  document.getElementById('domain').value='medicine';
  document.getElementById('goal').value='Develop an advanced treatment or cure for HIV/AIDS: reduce latent reservoirs, prevent rebound, scalable globally.';
  document.getElementById('go').click();
};
document.getElementById('p2').onclick = () => {
  document.getElementById('pid').value='moving_sofa_moser_1966';
  document.getElementById('domain').value='formal_math';
  document.getElementById('goal').value='Design a 2D shape of area > 2.2195 that can rigidly slide and rotate around a 90-degree corner in a unit-width L-hallway, or prove 2.2195 is the maximum.';
  document.getElementById('go').click();
};
document.getElementById('p3').onclick = () => {
  document.getElementById('pid').value='kryptos_k4_1990';
  document.getElementById('domain').value='formal_math';
  document.getElementById('goal').value='Decrypt the 97-character Kryptos K4 ciphertext into plain English.';
  document.getElementById('go').click();
};
</script>
</body>
</html>
"""


class _Handler(BaseHTTPRequestHandler):
    state: LiveServerState

    def log_message(self, fmt: str, *args: Any) -> None:
        pass  # quiet server

    def _send(self, code: int, body: bytes, ctype: str) -> None:
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-cache")
        self.end_headers()
        self.wfile.write(body)

    def _json(self, obj: Any, code: int = 200) -> None:
        self._send(code, json.dumps(obj, ensure_ascii=False).encode("utf-8"), "application/json")

    def do_GET(self) -> None:
        path = urlparse(self.path).path
        if path in ("/", "/index.html"):
            self._send(200, _DASHBOARD_HTML.encode("utf-8"), "text/html; charset=utf-8")
        elif path == "/events":
            self.send_response(200)
            self.send_header("Content-Type", "text/event-stream")
            self.send_header("Cache-Control", "no-cache")
            self.send_header("Connection", "keep-alive")
            self.end_headers()
            q = self.state.add_client()
            # Replay existing events so a late-joining browser catches up.
            for ev in self.state.ae.event_bus.events():
                try:
                    self.wfile.write(f"event: ae\ndata: {ev.to_json()}\n\n".encode("utf-8"))
                except Exception:
                    break
            try:
                while True:
                    try:
                        payload = q.get(timeout=15)
                        self.wfile.write(payload.encode("utf-8"))
                        self.wfile.flush()
                    except queue.Empty:
                        self.wfile.write(b": keepalive\n\n")
                        self.wfile.flush()
            except (BrokenPipeError, ConnectionResetError, OSError):
                pass
            finally:
                self.state.remove_client(q)
        elif path == "/api/events":
            self._json([json.loads(e.to_json()) for e in self.state.ae.event_bus.events()])
        elif path == "/api/domains":
            from .schemas import Domain
            from .domain_awareness import DomainAwareness
            aw = DomainAwareness()
            self._json({
                "domains": [
                    {
                        "id": d.value,
                        "discipline": aw.profile(d).discipline.value,
                        "purpose": aw.profile(d).purpose,
                        "oracle_character": aw.profile(d).oracle_character,
                        "characteristic_problems": list(aw.profile(d).characteristic_problems),
                        "excellence_criteria": list(aw.profile(d).excellence_criteria),
                        "hard_laws": list(aw.profile(d).hard_laws),
                    }
                    for d in Domain
                ]
            })
        elif path == "/api/state":
            with self.state.lock:
                self._json({
                    "running": self.state.running,
                    "last_result": self.state.last_result,
                    "error": self.state.error,
                    "event_count": len(self.state.ae.event_bus.events()),
                })
        else:
            self._json({"error": "not found"}, 404)

    def do_POST(self) -> None:
        path = urlparse(self.path).path
        if path == "/work":
            length = int(self.headers.get("Content-Length", "0"))
            raw = self.rfile.read(length).decode("utf-8")
            try:
                problem = json.loads(raw)
            except Exception:
                self._json({"error": "invalid JSON"}, 400)
                return
            ok = self.state.submit_problem(problem)
            self._json({"running": ok, "error": None if ok else "Æ is already working"}, 200 if ok else 409)
        else:
            self._json({"error": "not found"}, 404)


def main(*, port: int = 8765, host: str = "127.0.0.1") -> None:
    state = LiveServerState()
    handler = type("BoundHandler", (_Handler,), {"state": state})
    server = ThreadingHTTPServer((host, port), handler)
    print(f"Infinity Æ live console: http://{host}:{port}", flush=True)
    print("Open that URL in your browser to watch Æ work in real time.", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Infinity Æ live console")
    parser.add_argument("--port", type=int, default=8765)
    parser.add_argument("--host", default="127.0.0.1")
    args = parser.parse_args()
    main(port=args.port, host=args.host)
