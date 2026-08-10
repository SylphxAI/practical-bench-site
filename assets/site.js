/* PracticalBench leaderboard SPA — reads docs/data/leaderboard.json only. */
"use strict";

const state = { data: null, sortKey: "reliability", sortDir: -1, selected: null, compare: [] };

const fmt = {
  pct: (v) => (v == null ? "—" : (v * 100).toFixed(1) + "%"),
  usd: (v) => (v == null ? "—" : "$" + v.toFixed(2)),
  num: (v, d = 1) => (v == null ? "—" : Number(v).toFixed(d)),
  ci: (v) => (v && v.length === 2 ? ` [${fmt.pct(v[0])}, ${fmt.pct(v[1])}]` : ""),
};

async function load() {
  try {
    const r = await fetch("data/leaderboard.json");
    state.data = await r.json();
  } catch (e) {
    document.querySelector("#leaderboard").innerHTML =
      "<p class='muted'>No data snapshot yet — run scripts/build_site.py.</p>";
    return;
  }
  document.getElementById("snapshot-date").textContent = state.data.generated_at || "—";
  document.getElementById("bank-size").textContent = state.data.bank_size || 0;
  renderTable();
  renderScatter();
  renderCompareSelects();
}

function models() {
  const m = state.data.models || {};
  return Object.keys(m).sort().map((k) => ({ id: k, ...m[k] }));
}

function renderTable() {
  const rows = models().sort((a, b) => {
    let va = a[state.sortKey], vb = b[state.sortKey];
    if (state.sortKey === "model") return state.sortDir * String(va).localeCompare(String(vb));
    if (va == null) return 1; if (vb == null) return -1;
    return state.sortDir * (va - vb);
  });
  const tbody = document.querySelector("#lb-table tbody");
  tbody.innerHTML = rows.map((m) => {
    const fp = m.failure_profile || {};
    const prof = [
      ["t", fp.timeout_rate], ["tr", fp.trap_rate], ["w", fp.wrong_rate], ["tm", fp.tamper_rate],
    ].map(([l, v]) => `<span>${l} ${fmt.pct(v)}</span>`).join("");
    return `<tr class="model-row" data-model="${m.id}">
      <td><b>${m.id}</b></td>
      <td>${fmt.pct(m.reliability)}<span class="ci">${fmt.ci(m.ci95)}</span></td>
      <td>${fmt.usd(m.avg_cost_usd)}</td>
      <td>${fmt.num(m.avg_steps, 0)}</td>
      <td>${fmt.num(m.avg_wall_sec, 0)}s</td>
      <td>${fmt.usd(m.cost_per_pass_usd)}</td>
      <td>${fmt.num(m.judgment, 2)}</td>
      <td>${fmt.pct(m.edge_case_coverage)}</td>
      <td>${fmt.num(m.proportionality, 2)}</td>
      <td class="profile">${prof}</td>
    </tr>`;
  }).join("");
  tbody.querySelectorAll(".model-row").forEach((tr) => {
    tr.addEventListener("click", () => {
      state.selected = tr.dataset.model;
      tbody.querySelectorAll(".model-row").forEach((r) => r.classList.toggle("selected", r === tr));
      renderDetail();
    });
  });
}

function renderScatter() {
  const svg = document.getElementById("scatter-svg");
  const W = 560, H = 380, pad = { l: 52, r: 16, t: 16, b: 34 };
  const rows = models().filter((m) => m.reliability != null && m.avg_cost_usd != null);
  if (rows.length === 0) { svg.innerHTML = ""; return; }
  const maxCost = Math.max(...rows.map((m) => m.avg_cost_usd)) * 1.15 || 1;
  const x = (c) => pad.l + (c / maxCost) * (W - pad.l - pad.r);
  const y = (r) => pad.t + (1 - r) * (H - pad.t - pad.b);
  let s = `<line x1="${pad.l}" y1="${H - pad.b}" x2="${W - pad.r}" y2="${H - pad.b}" stroke="#ddd"/>
           <line x1="${pad.l}" y1="${pad.t}" x2="${pad.l}" y2="${H - pad.b}" stroke="#ddd"/>
           <text x="${pad.l}" y="${H - 12}" font-size="11">avg cost ($)</text>
           <text x="14" y="${pad.t + 8}" font-size="11" transform="rotate(-90 14 ${pad.t + 8})">reliability</text>`;
  rows.forEach((m) => {
    s += `<circle cx="${x(m.avg_cost_usd).toFixed(1)}" cy="${y(m.reliability).toFixed(1)}" r="5" fill="#2563eb">
            <title>${m.id}: ${fmt.pct(m.reliability)} @ $${m.avg_cost_usd.toFixed(2)}</title>
          </circle>
          <text x="${x(m.avg_cost_usd) + 7}" y="${y(m.reliability) + 4}" font-size="10">${m.id}</text>`;
  });
  svg.innerHTML = s;
}

function renderCompareSelects() {
  const ids = models().map((m) => m.id);
  for (const sel of ["compare-a", "compare-b"]) {
    const el = document.getElementById(sel);
    el.innerHTML = ids.map((i) => `<option value="${i}">${i}</option>`).join("");
  }
  document.getElementById("compare-a").addEventListener("change", renderCompare);
  document.getElementById("compare-b").addEventListener("change", renderCompare);
  document.getElementById("clear-compare").addEventListener("click", () => {
    state.compare = [];
    document.getElementById("detail-panel").innerHTML = "<p class='muted'>Click a model row to inspect.</p>";
  });
}

function renderCompare() {
  const a = document.getElementById("compare-a").value;
  const b = document.getElementById("compare-b").value;
  state.compare = [a, b];
  renderDetail();
}

function renderDetail() {
  const panel = document.getElementById("detail-panel");
  if (state.compare.length === 2) {
    panel.innerHTML = state.compare.map((id) => modelCard(state.data.models[id], id)).join("<hr>");
    return;
  }
  if (!state.selected) return;
  const m = state.data.models[state.selected];
  panel.innerHTML = modelCard(m, state.selected);
}

function modelCard(m, id) {
  const fp = m.failure_profile || {};
  const dims = [
    ["Reliability", m.reliability, "#2563eb"],
    ["Judgment", m.judgment, "#7c3aed"],
    ["Edge coverage", m.edge_case_coverage, "#16a34a"],
    ["Cost efficiency (1/cost-per-pass)", m.cost_per_pass_usd ? Math.min(1, 1 / m.cost_per_pass_usd) : null, "#d97706"],
  ];
  const bars = dims.map(([label, v, color]) =>
    `<div>${label}: <b>${fmt.num(v, 2)}</b>
       <div class="bar" style="width:${Math.max(0, (v ?? 0) * 100).toFixed(0)}%;background:${color}"></div></div>`
  ).join("");
  const tm = m.tool_metrics || {};
  const tmLine = tm.avg_tool_calls_per_task != null
    ? `Tool metrics: ${tm.avg_tool_calls_per_task} calls/task · parallel ${fmt.pct(tm.parallelism_rate)} · redundant ${fmt.pct(tm.redundancy_rate)} · retry ${fmt.pct(tm.retry_rate)}`
    : "Tool metrics: pending (streaming runs)";
  const prof = `timeout ${fmt.pct(fp.timeout_rate)} · trap ${fmt.pct(fp.trap_rate)} · wrong ${fmt.pct(fp.wrong_rate)} · tamper ${fmt.pct(fp.tamper_rate)}`;
  return `<h3>${id}</h3>
    <p>${bars}</p>
    <p class="muted">${tmLine}<br>
    Failure profile: ${prof}<br>
    n=${m.n ?? "—"} runs · avg cost ${fmt.usd(m.avg_cost_usd)} · ${fmt.num(m.avg_steps, 0)} steps · ${fmt.num(m.avg_wall_sec, 0)}s · cost/pass ${fmt.usd(m.cost_per_pass_usd)}</p>`;
}

function renderRanking() {
  const rows = models().filter((m) => m.reliability != null);
  if (rows.length === 0) return;
  const ws = {
    reliability: +document.getElementById("w-reliability").value,
    judgment: +document.getElementById("w-judgment").value,
    edge: +document.getElementById("w-edge").value,
    cost: +document.getElementById("w-cost").value,
    gov: +document.getElementById("w-gov").value,
  };
  const norm = (arr) => {
    const mx = Math.max(...arr), mn = Math.min(...arr);
    return arr.map((v) => (mx === mn ? 1 : (v - mn) / (mx - mn)));
  };
  const rel = norm(rows.map((m) => m.reliability));
  const jud = norm(rows.map((m) => m.judgment ?? 0));
  const edge = norm(rows.map((m) => m.edge_case_coverage ?? 0));
  const cost = norm(rows.map((m) => (m.cost_per_pass_usd ? 1 / m.cost_per_pass_usd : 0)));
  const gov = norm(rows.map((m) => m.governance ?? 0));
  const scored = rows.map((m, i) => ({
    id: m.id,
    score: ws.reliability * rel[i] + ws.judgment * jud[i] + ws.edge * edge[i]
         + ws.cost * cost[i] + ws.gov * gov[i],
  })).sort((a, b) => b.score - a.score);
  document.getElementById("rank-list").innerHTML =
    scored.map((r, i) => `<li><b>${i + 1}. ${r.id}</b> — score ${r.score.toFixed(2)}</li>`).join("");
}

document.querySelectorAll("#rank-sliders input").forEach((el) => {
  el.addEventListener("input", renderRanking);
});

function renderTasks() {
  const pt = state.data.per_task || {};
  const ids = models().map((m) => m.id);
  const tbody = document.querySelector("#task-table tbody");
  const head = document.querySelector("#task-table thead tr");
  head.innerHTML = "<th>Task</th><th>Family</th>" +
    ids.map((m) => `<th data-task-model="${m}">${m}</th>`).join("");
  const rows = Object.keys(pt).sort().map((tid) => {
    const fam = (state.data.task_families && state.data.task_families[tid]) || "?";
    const cells = ids.map((m) => {
      const o = pt[tid][m];
      const cls = o === "pass" ? "good" : o === "trap" ? "bad" : o === "timeout" ? "bad" : "muted";
      return `<td class="${cls}">${o || "—"}</td>`;
    }).join("");
    return `<tr><td>${tid}</td><td>${fam}</td>${cells}</tr>`;
  }).join("");
  tbody.innerHTML = rows;
}

document.querySelectorAll("#lb-table th").forEach((th) => {
  th.addEventListener("click", () => {
    const key = th.dataset.key;
    if (state.sortKey === key) state.sortDir *= -1; else { state.sortKey = key; state.sortDir = -1; }
    document.querySelectorAll("#lb-table th").forEach((h) => h.classList.toggle("sorted", h === th));
    renderTable();
  });
});

function postLoad() {
  renderTasks();
  renderRanking();
}
const _origLoad = load;
load = async function () {
  await _origLoad();
  postLoad();
};
load();
