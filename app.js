const AFFILIATE_CONFIG = {
  vastai: "https://cloud.vast.ai/?ref_id=885736",
  vultr: "https://www.vultr.com/?ref=9938928-9J",
  vultr_linking: "https://www.vultr.com/?ref=9938926",
  runpod: "https://runpod.io?ref=0byo2nvv",
  gumroad_kit: "https://datphamtastic0.gumroad.com"
};

const PRESETS = {
  light: { messages: 15, input: 2000, output: 400, cache: 20 },
  daily: { messages: 45, input: 6000, output: 900, cache: 40 },
  heavy: { messages: 140, input: 18000, output: 1800, cache: 60 }
};

const QUANT_MULTIPLIER = {
  Q4_K_M: 0.62,
  Q5_K_M: 0.74,
  Q8_0: 1.08,
  FP16: 2.02
};

const STATE = {
  pricing: null,
  sortField: "hourly_usd",
  sortAsc: true
};

function fmtUsd(amount) {
  return "$" + Number(amount).toFixed(2);
}

function fmtNum(val) {
  return Math.round(val).toLocaleString("en-US");
}

function applyAffiliateLinks() {
  const map = {
    "cta-gumroad-kit": AFFILIATE_CONFIG.gumroad_kit,
    "cta-bridge-vultr": AFFILIATE_CONFIG.vultr,
    "cta-bridge-vast": AFFILIATE_CONFIG.vastai,
    "cta-vram-vast": AFFILIATE_CONFIG.vastai,
    "cta-vram-vultr": AFFILIATE_CONFIG.vultr
  };
  for (const [id, url] of Object.entries(map)) {
    const el = document.getElementById(id);
    if (el) el.href = url;
  }
}

function initTheme() {
  const btn = document.getElementById("theme-toggle");
  const root = document.documentElement;
  const saved = localStorage.getItem("cl_theme") || "light";
  root.setAttribute("data-theme", saved);
  btn.textContent = saved === "dark" ? "Light mode" : "Dark mode";

  btn.addEventListener("click", () => {
    const next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
    root.setAttribute("data-theme", next);
    localStorage.setItem("cl_theme", next);
    btn.textContent = next === "dark" ? "Light mode" : "Dark mode";
  });
}

function switchTab(tabName) {
  document.querySelectorAll(".tab-btn").forEach((btn) => {
    const active = btn.dataset.tab === tabName;
    btn.classList.toggle("is-active", active);
    btn.setAttribute("aria-selected", active ? "true" : "false");
  });
  document.querySelectorAll(".tab-panel").forEach((panel) => {
    const active = panel.id === "panel-" + tabName;
    panel.classList.toggle("is-active", active);
    panel.hidden = !active;
  });
}

function initTabs() {
  document.querySelectorAll(".tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => switchTab(btn.dataset.tab));
  });
  const jumpBtn = document.getElementById("jump-to-gpu");
  if (jumpBtn) {
    jumpBtn.addEventListener("click", () => switchTab("gpu"));
  }
}

function calculateApiCost(model, monthlyReqs, inTokens, outTokens, cacheRate) {
  const totalInMillions = (monthlyReqs * inTokens) / 1_000_000;
  const totalOutMillions = (monthlyReqs * outTokens) / 1_000_000;
  const cachedMillions = totalInMillions * (cacheRate / 100);
  const uncachedMillions = totalInMillions - cachedMillions;
  return (
    uncachedMillions * model.input_per_1m +
    cachedMillions * model.cached_input_per_1m +
    totalOutMillions * model.output_per_1m
  );
}

function renderTab1() {
  if (!STATE.pricing) return;
  const msgs = Number(document.getElementById("slider-messages").value);
  const inTok = Number(document.getElementById("slider-input").value);
  const outTok = Number(document.getElementById("slider-output").value);
  const cachePct = Number(document.getElementById("slider-cache").value);

  document.getElementById("val-messages").textContent = fmtNum(msgs);
  document.getElementById("val-input").textContent = fmtNum(inTok);
  document.getElementById("val-output").textContent = fmtNum(outTok);
  document.getElementById("val-cache").textContent = cachePct + "%";

  const monthlyReqs = msgs * 30;
  const totalInM = (monthlyReqs * inTok) / 1_000_000;
  const totalOutM = (monthlyReqs * outTok) / 1_000_000;

  document.getElementById("summary-reqs").textContent = fmtNum(monthlyReqs);
  document.getElementById("summary-in").textContent = totalInM.toFixed(2) + "M";
  document.getElementById("summary-out").textContent = totalOutM.toFixed(2) + "M";

  const apiResults = STATE.pricing.llm_apis
    .map((m) => ({
      ...m,
      monthlyCost: calculateApiCost(m, monthlyReqs, inTok, outTok, cachePct)
    }))
    .sort((a, b) => a.monthlyCost - b.monthlyCost);

  const subContainer = document.getElementById("sub-cards");
  subContainer.innerHTML = "";
  const claudePro = STATE.pricing.subscriptions.find((s) => s.id === "claude_pro") || STATE.pricing.subscriptions[0];
  const cheapestApi = apiResults[0];
  const sonnetApi = apiResults.find((a) => a.id === "claude-sonnet-4") || cheapestApi;

  STATE.pricing.subscriptions.forEach((sub) => {
    const row = document.createElement("div");
    row.className = "ledger-row";
    if (sub.monthly_usd < sonnetApi.monthlyCost && sub.id === "claude_pro") {
      row.classList.add("is-winner");
    }
    row.innerHTML = `
      <div>
        <div class="ledger-name">${sub.name}</div>
        <div class="ledger-sub">${sub.notes}</div>
      </div>
      <div class="ledger-price">${fmtUsd(sub.monthly_usd)}/mo</div>
    `;
    subContainer.appendChild(row);
  });

  const apiContainer = document.getElementById("api-cards");
  apiContainer.innerHTML = "";
  apiResults.forEach((api, idx) => {
    const row = document.createElement("div");
    row.className = "ledger-row" + (idx === 0 ? " is-winner" : "");
    row.innerHTML = `
      <div>
        <div class="ledger-name">${api.name}</div>
        <div class="ledger-sub">${api.provider} | In $${api.input_per_1m}/1M, Out $${api.output_per_1m}/1M</div>
      </div>
      <div class="ledger-price">${fmtUsd(api.monthlyCost)}/mo</div>
    `;
    apiContainer.appendChild(row);
  });

  const verdictHeadline = document.getElementById("verdict-headline");
  const verdictDetail = document.getElementById("verdict-detail");
  const verdictSavings = document.getElementById("verdict-savings");

  if (sonnetApi.monthlyCost < claudePro.monthly_usd) {
    const diff = claudePro.monthly_usd - sonnetApi.monthlyCost;
    verdictHeadline.textContent = "Direct API beats Claude Pro ($20) for this workload";
    verdictDetail.textContent = `${sonnetApi.name} costs ${fmtUsd(sonnetApi.monthlyCost)}/mo vs $20.00/mo fixed. Routing simple tasks to ${cheapestApi.name} drops it to ${fmtUsd(cheapestApi.monthlyCost)}/mo.`;
    verdictSavings.textContent = `Save ${fmtUsd(diff)}/mo`;
  } else {
    const diff = sonnetApi.monthlyCost - claudePro.monthly_usd;
    verdictHeadline.textContent = "Fixed $20 plan beats heavy Claude Sonnet API usage";
    verdictDetail.textContent = `Direct ${sonnetApi.name} would cost ${fmtUsd(sonnetApi.monthlyCost)}/mo. Or route via ${cheapestApi.name} at ${fmtUsd(cheapestApi.monthlyCost)}/mo.`;
    verdictSavings.textContent = `Save ${fmtUsd(diff)}/mo`;
  }
}

function initTab1Controls() {
  ["slider-messages", "slider-input", "slider-output", "slider-cache"].forEach((id) => {
    document.getElementById(id).addEventListener("input", () => {
      document.querySelectorAll(".btn-chip").forEach((c) => c.classList.remove("is-selected"));
      renderTab1();
    });
  });

  document.querySelectorAll(".btn-chip").forEach((chip) => {
    chip.addEventListener("click", () => {
      const p = PRESETS[chip.dataset.preset];
      if (!p) return;
      document.querySelectorAll(".btn-chip").forEach((c) => c.classList.remove("is-selected"));
      chip.classList.add("is-selected");
      document.getElementById("slider-messages").value = p.messages;
      document.getElementById("slider-input").value = p.input;
      document.getElementById("slider-output").value = p.output;
      document.getElementById("slider-cache").value = p.cache;
      renderTab1();
    });
  });
}

function renderGpuTable() {
  if (!STATE.pricing) return;
  const gpuFilter = document.getElementById("gpu-filter").value;
  const providerFilter = document.getElementById("provider-filter").value;

  const rows = STATE.pricing.cloud_gpus
    .filter((g) => (gpuFilter === "all" || g.gpu === gpuFilter))
    .filter((g) => (providerFilter === "all" || g.provider === providerFilter))
    .sort((a, b) => {
      const av = a[STATE.sortField];
      const bv = b[STATE.sortField];
      if (typeof av === "number" && typeof bv === "number") {
        return STATE.sortAsc ? av - bv : bv - av;
      }
      return STATE.sortAsc
        ? String(av).localeCompare(String(bv))
        : String(bv).localeCompare(String(av));
    });

  const tbody = document.getElementById("gpu-table-body");
  tbody.innerHTML = "";
  rows.forEach((item) => {
    const href = AFFILIATE_CONFIG[item.affiliate_key] || AFFILIATE_CONFIG.vastai;
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td><strong>${item.gpu}</strong></td>
      <td class="mono-val">${item.vram_gb} GB</td>
      <td>${item.provider}</td>
      <td class="meta-label">${item.tier}</td>
      <td class="mono-val"><strong>$${item.hourly_usd.toFixed(2)}/hr</strong></td>
      <td>
        <a href="${href}" target="_blank" rel="sponsored noopener noreferrer" class="btn btn-secondary btn-sm">
          ${item.cta_label}
        </a>
      </td>
    `;
    tbody.appendChild(tr);
  });
}

function renderBreakEven() {
  const cardPrice = Math.max(0, Number(document.getElementById("be-card-price").value));
  const hoursDay = Math.max(0.1, Number(document.getElementById("be-hours-day").value));
  const kwhRate = Math.max(0, Number(document.getElementById("be-kwh").value));
  const cloudRate = Math.max(0.05, Number(document.getElementById("be-cloud-rate").value));

  const monthlyHours = hoursDay * 30;
  const monthlyCloud = monthlyHours * cloudRate;
  const monthlyPower = monthlyHours * 0.35 * kwhRate;
  const netMonthlySavings = monthlyCloud - monthlyPower;

  document.getElementById("be-cloud-mo").textContent = fmtUsd(monthlyCloud);
  document.getElementById("be-power-mo").textContent = fmtUsd(monthlyPower);

  const monthsEl = document.getElementById("be-months");
  const verdictEl = document.getElementById("be-verdict");

  if (netMonthlySavings <= 0) {
    monthsEl.textContent = "Never";
    verdictEl.textContent = "Electricity exceeds the cloud rate. Renting on Vast.ai or Vultr is cheaper.";
  } else {
    const paybackMonths = cardPrice / netMonthlySavings;
    monthsEl.textContent = paybackMonths.toFixed(1) + " months";
    verdictEl.textContent =
      paybackMonths > 18
        ? "Payback exceeds 18 months. Renting cloud GPUs on demand avoids hardware depreciation."
        : "At this utilization, buying local hardware pays back within 18 months.";
  }
}

function initTab2Controls() {
  document.getElementById("gpu-filter").addEventListener("change", renderGpuTable);
  document.getElementById("provider-filter").addEventListener("change", renderGpuTable);

  document.querySelectorAll(".sort-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const field = btn.dataset.sort;
      if (STATE.sortField === field) {
        STATE.sortAsc = !STATE.sortAsc;
      } else {
        STATE.sortField = field;
        STATE.sortAsc = true;
      }
      document.querySelectorAll(".sort-btn").forEach((b) => b.classList.remove("is-sorted"));
      btn.classList.add("is-sorted");
      renderGpuTable();
    });
  });

  ["be-card-price", "be-hours-day", "be-kwh", "be-cloud-rate"].forEach((id) => {
    document.getElementById(id).addEventListener("input", renderBreakEven);
  });
}

function populateVramModels() {
  if (!STATE.pricing) return;
  const select = document.getElementById("vram-model");
  select.innerHTML = "";
  STATE.pricing.local_models.forEach((m) => {
    const opt = document.createElement("option");
    opt.value = m.id;
    opt.textContent = `${m.name} (${m.params_b}B)`;
    if (m.id === "deepseek-r1-14b") opt.selected = true;
    select.appendChild(opt);
  });
}

function renderVramGuide() {
  if (!STATE.pricing) return;
  const modelId = document.getElementById("vram-model").value;
  const quant = document.getElementById("vram-quant").value;
  const ctxK = Number(document.getElementById("vram-ctx").value);

  const model = STATE.pricing.local_models.find((m) => m.id === modelId) || STATE.pricing.local_models[0];
  const weightsGb = model.params_b * (QUANT_MULTIPLIER[quant] || 0.62);
  const kvGb = model.kv_gb_per_1k * ctxK;
  const overheadGb = 0.6;
  const totalGb = weightsGb + kvGb + overheadGb;

  document.getElementById("vram-usecase").textContent = "Best for: " + model.use_case;
  document.getElementById("vram-needed").textContent = totalGb.toFixed(1) + " GB";
  document.getElementById("vram-breakdown").textContent =
    `Weights: ${weightsGb.toFixed(1)} GB + KV Cache: ${kvGb.toFixed(1)} GB + Overhead: ${overheadGb.toFixed(1)} GB`;

  const tiers = [8, 12, 16, 24];
  const tiersEl = document.getElementById("vram-tiers");
  tiersEl.innerHTML = "";
  tiers.forEach((cap) => {
    let cls = "no-fit";
    let status = "Exceeds";
    if (totalGb <= cap - 0.5) {
      cls = "fits";
      status = "Fits cleanly";
    } else if (totalGb <= cap) {
      cls = "tight";
      status = "Tight fit";
    }
    const box = document.createElement("div");
    box.className = "tier-box " + cls;
    box.innerHTML = `<strong class="mono-val">${cap}GB VRAM</strong><span>${status}</span>`;
    tiersEl.appendChild(box);
  });

  const alertBanner = document.getElementById("vram-overflow-banner");
  alertBanner.hidden = totalGb <= 8.0;
}

function initTab3Controls() {
  ["vram-model", "vram-quant", "vram-ctx"].forEach((id) => {
    document.getElementById(id).addEventListener("change", renderVramGuide);
  });
}

function initAlertForm() {
  const form = document.getElementById("alert-form");
  const status = document.getElementById("alert-status");
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const email = document.getElementById("alert-email").value.trim();
    if (!email) return;
    localStorage.setItem("cl_alert_email", email);
    status.textContent = "Saved locally. Price alert webhook integration ready.";
    form.reset();
  });
}

async function boot() {
  applyAffiliateLinks();
  initTheme();
  initTabs();
  initTab1Controls();
  initTab2Controls();
  initTab3Controls();
  initAlertForm();

  try {
    const resp = await fetch("data/pricing.json", { cache: "no-store" });
    if (!resp.ok) throw new Error("HTTP " + resp.status);
    STATE.pricing = await resp.json();
    document.getElementById("updated-pill").textContent = "Data updated: " + STATE.pricing.updated_utc;
    populateVramModels();
    renderTab1();
    renderGpuTable();
    renderBreakEven();
    renderVramGuide();
  } catch (err) {
    document.getElementById("updated-pill").textContent = "Data load error";
    console.error("Failed to load pricing.json:", err);
  }
}

document.addEventListener("DOMContentLoaded", boot);
