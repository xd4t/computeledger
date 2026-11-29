const AFFILIATE_CONFIG = {
  vastai: "https://cloud.vast.ai/?ref_id=885736",
  vultr: "https://www.vultr.com/?ref=9938928-9J",
  vultr_linking: "https://www.vultr.com/?ref=9938926",
  runpod: "https://runpod.io?ref=0byo2nvv",
  gumroad_kit: "https://datphamtastic0.gumroad.com/l/ai-api-cost-killer-kit"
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

const PROVIDER_DOT_CLASS = {
  "Vast.ai": "dot-vastai",
  RunPod: "dot-runpod",
  Vultr: "dot-vultr",
  Lambda: "dot-lambda",
  Modal: "dot-modal"
};

const STATE = {
  pricing: null,
  sortField: "hourly_usd",
  sortAsc: true,
  animValues: {}
};

function prefersReducedMotion() {
  return window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function safeExternalUrl(raw) {
  if (typeof raw !== "string" || !raw.trim()) return "#";
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === "https:") {
      return parsed.href;
    }
  } catch (_err) {
    return "#";
  }
  return "#";
}

function createEl(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = String(text);
  return node;
}

function fmtUsd(amount) {
  return "$" + Number(amount).toFixed(2);
}

function fmtNum(val) {
  return Math.round(val).toLocaleString("en-US");
}

function formatFriendlyDate(isoString) {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "Updated recently";
  const formatted = date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC"
  });
  return "Updated " + formatted;
}

function animateCounter(el, key, targetValue, formatter) {
  if (!el) return;
  const prev = STATE.animValues[key];
  STATE.animValues[key] = targetValue;
  if (prev === undefined || prefersReducedMotion() || Math.abs(targetValue - prev) < 0.005) {
    el.textContent = formatter(targetValue);
    return;
  }
  const start = performance.now();
  const duration = 220;
  function step(now) {
    const t = Math.min(1, (now - start) / duration);
    const eased = 1 - Math.pow(1 - t, 3);
    const current = prev + (targetValue - prev) * eased;
    el.textContent = formatter(current);
    if (t < 1 && STATE.animValues[key] === targetValue) {
      requestAnimationFrame(step);
    } else if (STATE.animValues[key] === targetValue) {
      el.textContent = formatter(targetValue);
    }
  }
  requestAnimationFrame(step);
}

function updateSliderTrack(input) {
  const min = Number(input.min);
  const max = Number(input.max);
  const val = Number(input.value);
  const pct = max > min ? ((val - min) / (max - min)) * 100 : 0;
  input.style.setProperty("--pct", pct.toFixed(2) + "%");
}

function applyAffiliateLinks() {
  const map = {
    "cta-gumroad-kit": AFFILIATE_CONFIG.gumroad_kit,
    "cta-footer-gumroad": AFFILIATE_CONFIG.gumroad_kit,
    "cta-bridge-vultr": AFFILIATE_CONFIG.vultr,
    "cta-bridge-vast": AFFILIATE_CONFIG.vastai,
    "cta-vram-vast": AFFILIATE_CONFIG.vastai,
    "cta-vram-vultr": AFFILIATE_CONFIG.vultr
  };
  for (const [id, url] of Object.entries(map)) {
    const anchor = document.getElementById(id);
    if (anchor) {
      anchor.href = safeExternalUrl(url);
      anchor.rel = "sponsored noopener noreferrer";
    }
  }
}

function initTheme() {
  const btn = document.getElementById("theme-toggle");
  const label = document.getElementById("theme-toggle-label");
  const root = document.documentElement;
  const saved = localStorage.getItem("cl_theme") || "dark";
  root.setAttribute("data-theme", saved);
  label.textContent = saved === "dark" ? "Light" : "Dark";

  btn.addEventListener("click", () => {
    const next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
    root.setAttribute("data-theme", next);
    localStorage.setItem("cl_theme", next);
    label.textContent = next === "dark" ? "Light" : "Dark";
  });
}

function positionTabIndicator() {
  const nav = document.getElementById("tab-nav");
  const indicator = document.getElementById("tab-indicator");
  const activeBtn = nav ? nav.querySelector(".tab-btn.is-active") : null;
  if (!nav || !indicator || !activeBtn) return;
  const navRect = nav.getBoundingClientRect();
  const btnRect = activeBtn.getBoundingClientRect();
  const offsetX = btnRect.left - navRect.left - 4;
  indicator.style.width = btnRect.width + "px";
  indicator.style.transform = "translateX(" + offsetX.toFixed(1) + "px)";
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
  positionTabIndicator();
}

function initTabs() {
  document.querySelectorAll(".tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => switchTab(btn.dataset.tab));
  });
  const jumpBtn = document.getElementById("jump-to-gpu");
  if (jumpBtn) {
    jumpBtn.addEventListener("click", () => {
      switchTab("gpu");
      window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? "auto" : "smooth" });
    });
  }
  window.addEventListener("resize", positionTabIndicator);
  requestAnimationFrame(positionTabIndicator);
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

function buildBarRow(opts) {
  const row = createEl("div", "bar-row" + (opts.winner ? " is-winner" : ""));
  row.setAttribute("role", "listitem");

  const top = createEl("div", "bar-row-top");
  const titleGroup = createEl("div", "bar-title-group");
  titleGroup.appendChild(createEl("span", "bar-name", opts.name));
  if (opts.badgeText) {
    titleGroup.appendChild(createEl("span", "delta-badge " + opts.badgeClass, opts.badgeText));
  }
  top.appendChild(titleGroup);
  top.appendChild(createEl("span", "bar-price", opts.priceText));

  const meta = createEl("div", "bar-meta", opts.metaText);
  const track = createEl("div", "bar-track");
  const fill = createEl("div", "bar-fill " + opts.barTone);
  fill.style.width = Math.max(2, Math.min(100, opts.barPct)).toFixed(1) + "%";
  track.appendChild(fill);

  row.appendChild(top);
  row.appendChild(meta);
  row.appendChild(track);
  return row;
}

function renderTab1() {
  if (!STATE.pricing) return;
  const sMsgs = document.getElementById("slider-messages");
  const sIn = document.getElementById("slider-input");
  const sOut = document.getElementById("slider-output");
  const sCache = document.getElementById("slider-cache");

  [sMsgs, sIn, sOut, sCache].forEach(updateSliderTrack);

  const msgs = Number(sMsgs.value);
  const inTok = Number(sIn.value);
  const outTok = Number(sOut.value);
  const cachePct = Number(sCache.value);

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

  const claudePro =
    STATE.pricing.subscriptions.find((s) => s.id === "claude_pro") || STATE.pricing.subscriptions[0];
  const cheapestApi = apiResults[0];
  const sonnetApi = apiResults.find((a) => a.id.includes("claude-sonnet")) || cheapestApi;

  const sonnetNoCache = calculateApiCost(sonnetApi, monthlyReqs, inTok, outTok, 0);
  const cacheSavings = Math.max(0, sonnetNoCache - sonnetApi.monthlyCost);
  const totalTokensM = totalInM + totalOutM;
  const blendedRate = totalTokensM > 0 ? sonnetApi.monthlyCost / totalTokensM : 0;

  // Shared visual scale for fair bar chart comparison
  const maxSub = Math.max(...STATE.pricing.subscriptions.map((s) => s.monthly_usd), 20);
  const maxApi = Math.max(...apiResults.map((a) => a.monthlyCost), 20);

  const subContainer = document.getElementById("sub-cards");
  subContainer.replaceChildren();
  STATE.pricing.subscriptions.forEach((sub) => {
    const isWinner = sub.id === "claude_pro" && sub.monthly_usd < sonnetApi.monthlyCost;
    const pct = (sub.monthly_usd / maxSub) * 100;
    const tone = isWinner ? "tone-good" : sub.monthly_usd >= 100 ? "tone-warn" : "tone-mid";
    const badge = isWinner ? "Beats Sonnet API" : "";
    subContainer.appendChild(
      buildBarRow({
        name: sub.name,
        priceText: fmtUsd(sub.monthly_usd) + "/mo",
        metaText: sub.provider + " | " + sub.notes,
        barPct: pct,
        barTone: tone,
        winner: isWinner,
        badgeText: badge,
        badgeClass: "is-good"
      })
    );
  });

  const apiContainer = document.getElementById("api-cards");
  apiContainer.replaceChildren();
  apiResults.forEach((api, idx) => {
    const pct = (api.monthlyCost / maxApi) * 100;
    const diffVsPro = claudePro.monthly_usd - api.monthlyCost;
    let badgeText = "";
    let badgeClass = "is-good";
    let barTone = "tone-mid";

    if (idx === 0) {
      badgeText = "Lowest cost";
      badgeClass = "is-good";
      barTone = "tone-good";
    } else if (diffVsPro > 0.5) {
      badgeText = "-" + fmtUsd(diffVsPro) + " vs Pro";
      badgeClass = "is-good";
      barTone = "tone-good";
    } else if (api.monthlyCost > claudePro.monthly_usd * 1.5) {
      badgeText = "+" + fmtUsd(Math.abs(diffVsPro)) + " vs Pro";
      badgeClass = "is-high";
      barTone = "tone-high";
    } else if (api.monthlyCost > claudePro.monthly_usd) {
      badgeText = "+" + fmtUsd(Math.abs(diffVsPro)) + " vs Pro";
      badgeClass = "is-warn";
      barTone = "tone-warn";
    }

    apiContainer.appendChild(
      buildBarRow({
        name: api.name,
        priceText: fmtUsd(api.monthlyCost) + "/mo",
        metaText: api.provider + " | In $" + api.input_per_1m + "/1M, Out $" + api.output_per_1m + "/1M",
        barPct: pct,
        barTone: barTone,
        winner: idx === 0,
        badgeText: badgeText,
        badgeClass: badgeClass
      })
    );
  });

  const verdictHeadline = document.getElementById("verdict-headline");
  const verdictDetail = document.getElementById("verdict-detail");
  const verdictSavings = document.getElementById("verdict-savings");

  document.getElementById("metric-sub-cost").textContent = fmtUsd(claudePro.monthly_usd) + "/mo";
  document.getElementById("metric-sonnet-label").textContent = sonnetApi.name + " API";
  animateCounter(
    document.getElementById("metric-sonnet-cost"),
    "sonnet_mo",
    sonnetApi.monthlyCost,
    (v) => fmtUsd(v) + "/mo"
  );
  document.getElementById("metric-cheap-label").textContent = cheapestApi.name;
  animateCounter(
    document.getElementById("metric-cheap-cost"),
    "cheap_mo",
    cheapestApi.monthlyCost,
    (v) => fmtUsd(v) + "/mo"
  );

  document.getElementById("cache-savings-pill").textContent =
    "Caching saves " + fmtUsd(cacheSavings) + "/mo";
  document.getElementById("driver-sub-yr").textContent = fmtUsd(claudePro.monthly_usd * 12) + "/yr";
  document.getElementById("driver-sonnet-label").textContent = "Annualized " + sonnetApi.name + " API";
  document.getElementById("driver-sonnet-yr").textContent = fmtUsd(sonnetApi.monthlyCost * 12) + "/yr";
  document.getElementById("driver-cheap-label").textContent = "Annualized " + cheapestApi.name + " route";
  document.getElementById("driver-cheap-yr").textContent = fmtUsd(cheapestApi.monthlyCost * 12) + "/yr";
  document.getElementById("driver-blended").textContent = fmtUsd(blendedRate) + " / 1M tok";

  if (sonnetApi.monthlyCost < claudePro.monthly_usd) {
    const diff = claudePro.monthly_usd - sonnetApi.monthlyCost;
    verdictHeadline.textContent = "Direct API beats Claude Pro ($20) for this workload";
    verdictDetail.textContent =
      sonnetApi.name +
      " costs " +
      fmtUsd(sonnetApi.monthlyCost) +
      "/mo vs $20.00/mo fixed. Routing routine tasks to " +
      cheapestApi.name +
      " drops spend to " +
      fmtUsd(cheapestApi.monthlyCost) +
      "/mo.";
    animateCounter(verdictSavings, "verdict_save", diff, (v) => "Save " + fmtUsd(v) + "/mo");
  } else {
    const diff = sonnetApi.monthlyCost - claudePro.monthly_usd;
    verdictHeadline.textContent = "Fixed $20 plan beats heavy Claude Sonnet API usage";
    verdictDetail.textContent =
      "Direct " +
      sonnetApi.name +
      " would cost " +
      fmtUsd(sonnetApi.monthlyCost) +
      "/mo. Or route via " +
      cheapestApi.name +
      " at " +
      fmtUsd(cheapestApi.monthlyCost) +
      "/mo.";
    animateCounter(verdictSavings, "verdict_save", diff, (v) => "Save " + fmtUsd(v) + "/mo");
  }
}

function initTab1Controls() {
  ["slider-messages", "slider-input", "slider-output", "slider-cache"].forEach((id) => {
    const input = document.getElementById(id);
    updateSliderTrack(input);
    input.addEventListener("input", () => {
      document.querySelectorAll(".chip-btn").forEach((c) => c.classList.remove("is-selected"));
      renderTab1();
    });
  });

  document.querySelectorAll(".chip-btn").forEach((chip) => {
    chip.addEventListener("click", () => {
      const p = PRESETS[chip.dataset.preset];
      if (!p) return;
      document.querySelectorAll(".chip-btn").forEach((c) => c.classList.remove("is-selected"));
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
    .filter((g) => gpuFilter === "all" || g.gpu === gpuFilter)
    .filter((g) => providerFilter === "all" || g.provider === providerFilter)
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

  document.getElementById("gpu-count-pill").textContent =
    rows.length + (rows.length === 1 ? " offer" : " offers");

  const maxHourly = Math.max(...rows.map((r) => r.hourly_usd), 1);
  const tbody = document.getElementById("gpu-table-body");
  tbody.replaceChildren();

  rows.forEach((item) => {
    const isAffiliate =
      item.is_affiliate === true && Boolean(item.affiliate_key && AFFILIATE_CONFIG[item.affiliate_key]);
    const href = safeExternalUrl(isAffiliate ? AFFILIATE_CONFIG[item.affiliate_key] : item.url);
    const relAttr = isAffiliate ? "sponsored noopener noreferrer" : "noopener noreferrer";

    const tr = document.createElement("tr");

    const tdGpu = document.createElement("td");
    tdGpu.appendChild(createEl("strong", "", item.gpu));

    const tdVram = createEl("td", "mono", item.vram_gb + " GB");

    const tdProvider = document.createElement("td");
    const provWrap = createEl("span", "provider-badge");
    provWrap.appendChild(createEl("span", "provider-dot " + (PROVIDER_DOT_CLASS[item.provider] || "")));
    provWrap.appendChild(createEl("span", "", item.provider));
    tdProvider.appendChild(provWrap);

    const tdTier = createEl("td", "field-hint", item.tier);

    const tdRate = document.createElement("td");
    const rateCell = createEl("div", "rate-cell");
    rateCell.appendChild(createEl("strong", "mono", "$" + item.hourly_usd.toFixed(2) + "/hr"));
    const rateTrack = createEl("div", "rate-bar-track");
    const rateFill = createEl("div", "rate-bar-fill");
    rateFill.style.width = Math.max(6, (item.hourly_usd / maxHourly) * 100).toFixed(1) + "%";
    rateTrack.appendChild(rateFill);
    rateCell.appendChild(rateTrack);
    tdRate.appendChild(rateCell);

    const tdAction = createEl("td", "col-action");
    const link = createEl(
      "a",
      isAffiliate ? "btn btn-secondary btn-sm" : "btn btn-ghost btn-sm",
      item.cta_label
    );
    link.href = href;
    link.target = "_blank";
    link.rel = relAttr;
    tdAction.appendChild(link);

    tr.appendChild(tdGpu);
    tr.appendChild(tdVram);
    tr.appendChild(tdProvider);
    tr.appendChild(tdTier);
    tr.appendChild(tdRate);
    tr.appendChild(tdAction);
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
  const barFill = document.getElementById("be-bar-fill");

  if (netMonthlySavings <= 0) {
    monthsEl.textContent = "Never";
    monthsEl.style.color = "var(--crimson)";
    barFill.style.width = "100%";
    barFill.style.backgroundColor = "var(--crimson)";
    verdictEl.textContent =
      "Electricity exceeds the cloud rate. Renting on Vast.ai or Vultr is cheaper.";
  } else {
    const paybackMonths = cardPrice / netMonthlySavings;
    animateCounter(monthsEl, "be_months", paybackMonths, (v) => v.toFixed(1) + " months");
    const barPct = Math.min(100, (paybackMonths / 36) * 100);
    barFill.style.width = Math.max(4, barPct).toFixed(1) + "%";
    if (paybackMonths <= 18) {
      monthsEl.style.color = "var(--accent)";
      barFill.style.backgroundColor = "var(--accent)";
      verdictEl.textContent =
        "At this utilization, buying local hardware pays back within 18 months.";
    } else if (paybackMonths <= 24) {
      monthsEl.style.color = "var(--amber)";
      barFill.style.backgroundColor = "var(--amber)";
      verdictEl.textContent =
        "Payback is between 18 and 24 months. Cloud GPUs offer better flexibility if workloads fluctuate.";
    } else {
      monthsEl.style.color = "var(--crimson)";
      barFill.style.backgroundColor = "var(--crimson)";
      verdictEl.textContent =
        "Payback exceeds 24 months. Renting cloud GPUs on demand avoids hardware depreciation.";
    }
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
      document.querySelectorAll(".sort-btn").forEach((b) => {
        b.classList.remove("is-sorted", "is-asc", "is-desc");
        const th = b.closest("th");
        if (th) th.setAttribute("aria-sort", "none");
      });
      btn.classList.add("is-sorted", STATE.sortAsc ? "is-asc" : "is-desc");
      const activeTh = btn.closest("th");
      if (activeTh) activeTh.setAttribute("aria-sort", STATE.sortAsc ? "ascending" : "descending");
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
  select.replaceChildren();
  STATE.pricing.local_models.forEach((m) => {
    const opt = document.createElement("option");
    opt.value = m.id;
    opt.textContent = m.name + " (" + m.params_b + "B)";
    if (m.id === "deepseek-r1-14b") opt.selected = true;
    select.appendChild(opt);
  });
}

function renderVramGuide() {
  if (!STATE.pricing) return;
  const modelId = document.getElementById("vram-model").value;
  const quant = document.getElementById("vram-quant").value;
  const ctxK = Number(document.getElementById("vram-ctx").value);

  const model =
    STATE.pricing.local_models.find((m) => m.id === modelId) || STATE.pricing.local_models[0];
  const weightsGb = model.params_b * (QUANT_MULTIPLIER[quant] || 0.62);
  const kvGb = model.kv_gb_per_1k * ctxK;
  const overheadGb = 0.6;
  const totalGb = weightsGb + kvGb + overheadGb;

  document.getElementById("vram-usecase").textContent = "Best for: " + model.use_case;
  animateCounter(
    document.getElementById("vram-needed"),
    "vram_total",
    totalGb,
    (v) => v.toFixed(1) + " GB"
  );
  document.getElementById("vram-val-weights").textContent = weightsGb.toFixed(1) + " GB";
  document.getElementById("vram-val-kv").textContent = kvGb.toFixed(1) + " GB";
  document.getElementById("vram-val-overhead").textContent = overheadGb.toFixed(1) + " GB";

  // Stacked VRAM Gauge with dynamic 8GB limit marker
  const maxScaleGb = Math.max(12, Math.ceil(totalGb / 4) * 4);
  document.getElementById("vram-max-scale").textContent = maxScaleGb + " GB";

  const wPct = Math.min(100, (weightsGb / maxScaleGb) * 100);
  const kvPct = Math.min(100 - wPct, (kvGb / maxScaleGb) * 100);
  const ovPct = Math.min(100 - wPct - kvPct, (overheadGb / maxScaleGb) * 100);
  const limitPct = (8 / maxScaleGb) * 100;

  document.getElementById("vram-seg-weights").style.width = wPct.toFixed(2) + "%";
  document.getElementById("vram-seg-kv").style.width = kvPct.toFixed(2) + "%";
  document.getElementById("vram-seg-overhead").style.width = ovPct.toFixed(2) + "%";

  const limitLine = document.getElementById("vram-limit-line");
  const limitLabel = document.getElementById("vram-limit-label");
  const statusBadge = document.getElementById("vram-status-badge");

  limitLine.style.left = limitPct.toFixed(2) + "%";
  limitLabel.style.left = limitPct.toFixed(2) + "%";

  limitLine.classList.remove("is-tight", "is-over");
  limitLabel.classList.remove("is-tight", "is-over");
  statusBadge.classList.remove("is-fit", "is-tight", "is-over");

  if (totalGb <= 7.5) {
    statusBadge.classList.add("is-fit");
    statusBadge.textContent = "Fits 8GB Cleanly";
  } else if (totalGb <= 8.0) {
    limitLine.classList.add("is-tight");
    limitLabel.classList.add("is-tight");
    statusBadge.classList.add("is-tight");
    statusBadge.textContent = "Tight 8GB Fit";
  } else {
    limitLine.classList.add("is-over");
    limitLabel.classList.add("is-over");
    statusBadge.classList.add("is-over");
    statusBadge.textContent = "Exceeds 8GB (+" + (totalGb - 8).toFixed(1) + " GB)";
  }

  const tiers = [8, 12, 16, 24];
  const tiersEl = document.getElementById("vram-tiers");
  tiersEl.replaceChildren();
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
    const box = createEl("div", "tier-box " + cls);
    box.appendChild(createEl("strong", "mono", cap + "GB VRAM"));
    box.appendChild(createEl("span", "", status));
    tiersEl.appendChild(box);
  });

  document.getElementById("vram-overflow-banner").hidden = totalGb <= 8.0;
}

function initTab3Controls() {
  ["vram-model", "vram-quant", "vram-ctx"].forEach((id) => {
    document.getElementById(id).addEventListener("change", renderVramGuide);
  });
}

async function boot() {
  applyAffiliateLinks();
  initTheme();
  initTabs();
  initTab1Controls();
  initTab2Controls();
  initTab3Controls();

  try {
    const resp = await fetch("data/pricing.json", { cache: "no-store" });
    if (!resp.ok) throw new Error("HTTP " + resp.status);
    STATE.pricing = await resp.json();
    document.getElementById("updated-pill").textContent = formatFriendlyDate(
      STATE.pricing.updated_utc
    );
    populateVramModels();
    renderTab1();
    renderGpuTable();
    renderBreakEven();
    renderVramGuide();
  } catch (err) {
    document.getElementById("updated-pill").textContent = "Pricing load error";
    console.error("Failed to load pricing.json:", err);
  }
}

document.addEventListener("DOMContentLoaded", boot);
