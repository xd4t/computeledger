const AFFILIATE_CONFIG = { vastai: "https://cloud.vast.ai/?ref_id=885736", vultr: "https://www.vultr.com/?ref=9938928-9J", vultr_linking: "https://www.vultr.com/?ref=9938926", runpod: "https://www.runpod.io/?ref=0byo2nvv", gumroad_kit: "https://datphamtastic0.gumroad.com/l/ai-api-cost-killer-kit", gumroad_starter_kit: "https://datphamtastic0.gumroad.com/l/6usd-vps-llm-starter-kit", teardown_service: "https://datphamtastic0.gumroad.com/l/6usd-vps-llm-starter-kit?wanted=true" };
const PRESETS = { light: { messages: 15, input: 2000, output: 400, cache: 20 }, daily: { messages: 45, input: 6000, output: 900, cache: 40 }, heavy: { messages: 140, input: 18000, output: 1800, cache: 60 } };
const QUANT_MULTIPLIER = { Q4_K_M: 0.62, Q5_K_M: 0.74, Q8_0: 1.08, FP16: 2.02 };
const GPU_POWER_WATTS = { "RTX 3070": 220, "RTX 3070 8GB": 220, "RTX 3090": 350, "RTX 3090 24GB": 350, "RTX 4090": 450, "RTX 4090 24GB": 450, "L40S 48GB": 350, "A100 80GB": 400, "H100 80GB": 700 };
const PROVIDER_DOT_CLASS = { "Vast.ai": "dot-vastai", RunPod: "dot-runpod", Vultr: "dot-vultr", Lambda: "dot-lambda", Modal: "dot-modal" };
const STATE = { pricing: null, sortField: "hourly_usd", sortAsc: true, animValues: {} };
const byId = (id) => document.getElementById(id);
const fmtUsd = (n) => "$" + Number(n).toFixed(2);
const fmtNum = (n) => Math.round(n).toLocaleString("en-US");
const prefersReducedMotion = () => Boolean(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
function safeExternalUrl(raw) {
if (typeof raw !== "string" || !raw.trim()) return "#";
try { const p = new URL(raw); return p.protocol === "https:" ? p.href : "#"; } catch (_e) { return "#"; }
}
function createEl(tag, cls, text) {
const n = document.createElement(tag);
if (cls) n.className = cls;
if (text !== undefined && text !== null) n.textContent = String(text);
return n;
}
function formatFriendlyDate(iso) {
const d = new Date(iso);
return Number.isNaN(d.getTime()) ? "Updated recently" : "Updated " + d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
}
function animateCounter(el, key, targetValue, formatter) {
if (!el) return;
const prev = STATE.animValues[key];
STATE.animValues[key] = targetValue;
if (prev === undefined || prefersReducedMotion() || Math.abs(targetValue - prev) < 0.005) { el.textContent = formatter(targetValue); return; }
const start = performance.now();
function step(now) {
const t = Math.min(1, (now - start) / 200);
el.textContent = formatter(prev + (targetValue - prev) * (1 - Math.pow(1 - t, 3)));
if (t < 1 && STATE.animValues[key] === targetValue) requestAnimationFrame(step);
else if (STATE.animValues[key] === targetValue) el.textContent = formatter(targetValue);
}
requestAnimationFrame(step);
}
function updateSliderTrack(input) {
const min = Number(input.min), max = Number(input.max);
input.style.setProperty("--pct", (max > min ? ((Number(input.value) - min) / (max - min)) * 100 : 0).toFixed(2) + "%");
}
function setPartnerAnchor(id, url, isSponsored) {
const a = byId(id);
if (!a) return;
a.href = safeExternalUrl(url);
a.rel = isSponsored ? "sponsored noopener noreferrer" : "noopener noreferrer";
}
function applyAffiliateLinks() {
[["cta-tier-free", AFFILIATE_CONFIG.gumroad_kit, false], ["cta-tier-pro", AFFILIATE_CONFIG.gumroad_starter_kit, false], ["cta-tier-teardown", AFFILIATE_CONFIG.teardown_service, false], ["cta-footer-gumroad", AFFILIATE_CONFIG.gumroad_kit, false], ["api-rec-runpod", AFFILIATE_CONFIG.runpod, true], ["cta-gpu-vast", AFFILIATE_CONFIG.vastai, true], ["cta-gpu-vultr", AFFILIATE_CONFIG.vultr, true], ["cta-gpu-runpod", AFFILIATE_CONFIG.runpod, true], ["cta-vram-runpod", AFFILIATE_CONFIG.runpod, true], ["cta-footer-vast", AFFILIATE_CONFIG.vastai, true], ["cta-footer-vultr", AFFILIATE_CONFIG.vultr, true], ["cta-footer-runpod", AFFILIATE_CONFIG.runpod, true]].forEach(([id, url, s]) => setPartnerAnchor(id, url, s));
}
function initTheme() {
const btn = byId("theme-toggle"), label = byId("theme-toggle-label"), root = document.documentElement, saved = localStorage.getItem("cl_theme") || "dark";
root.setAttribute("data-theme", saved);
label.textContent = saved === "dark" ? "Light" : "Dark";
btn.addEventListener("click", () => {
const next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
root.setAttribute("data-theme", next);
localStorage.setItem("cl_theme", next);
label.textContent = next === "dark" ? "Light" : "Dark";
});
}
function syncMobileStickyBar() {
const t = byId("mobile-verdict-text"), p = byId("mobile-verdict-pill"), a = byId("mobile-verdict-anchor"), c = byId("mobile-sticky-cta"), b = byId("mobile-sticky-verdict");
if (!t || !p || !b) return;
b.hidden = false;
if (!byId("panel-api").hidden) {
const r = byId("api-rec-primary"), h = byId("verdict-headline").textContent;
t.textContent = h.startsWith("Direct API") ? "Direct API beats $20 Pro" : "$20 Pro beats Direct API";
p.textContent = byId("api-rec-badge").textContent;
a.href = "#api-savings-card";
c.href = r.href;
c.textContent = r.href.includes("vast.ai") ? "Rent GPU" : "$6 VPS";
} else if (!byId("panel-gpu").hidden) {
t.textContent = "Payback: " + byId("be-months").textContent.replace(" months", " mo");
p.textContent = fmtUsd(getVastRate("RTX 4090 24GB", 0.25)) + "/hr 4090";
a.href = "#gpu-savings-card";
setPartnerAnchor("mobile-sticky-cta", AFFILIATE_CONFIG.vastai, true);
c.textContent = "Vast.ai";
} else {
const r = byId("cta-vram-primary"), st = byId("vram-status-badge").textContent;
t.textContent = byId("vram-needed").textContent + (st.startsWith("Exceeds") ? " > 8GB GPU cap" : st.startsWith("Tight") ? " (Tight 8GB)" : " fits 8GB GPU");
p.textContent = byId("vram-rec-badge").textContent;
a.href = "#vram-action-card";
c.href = r.href;
c.textContent = r.href.includes("vast.ai") ? "Rent 24GB" : "$6 VPS";
}
}
function positionTabIndicator() {
const nav = byId("tab-nav");
const indicator = byId("tab-indicator");
const activeBtn = nav ? nav.querySelector(".tab-btn.is-active") : null;
if (!nav || !indicator || !activeBtn) return;
const offsetX = activeBtn.getBoundingClientRect().left - nav.getBoundingClientRect().left - 4;
indicator.style.width = activeBtn.getBoundingClientRect().width + "px";
indicator.style.transform = "translateX(" + offsetX.toFixed(1) + "px)";
}
function switchTab(tabName) {
document.querySelectorAll(".tab-btn").forEach((btn) => { const a = btn.dataset.tab === tabName; btn.classList.toggle("is-active", a); btn.setAttribute("aria-selected", a ? "true" : "false"); });
document.querySelectorAll(".tab-panel").forEach((p) => { const a = p.id === "panel-" + tabName; p.classList.toggle("is-active", a); p.hidden = !a; });
positionTabIndicator();
syncMobileStickyBar();
}
function initTabs() {
document.querySelectorAll(".tab-btn").forEach((btn) => btn.addEventListener("click", () => switchTab(btn.dataset.tab)));
const jumpBtn = byId("jump-to-gpu");
if (jumpBtn) jumpBtn.addEventListener("click", () => { switchTab("gpu"); window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? "auto" : "smooth" }); });
window.addEventListener("resize", positionTabIndicator);
requestAnimationFrame(positionTabIndicator);
}
function calculateApiCost(model, monthlyReqs, inTokens, outTokens, cacheRate) {
const totalInM = (monthlyReqs * inTokens) / 1_000_000;
const totalOutM = (monthlyReqs * outTokens) / 1_000_000;
const cachedM = totalInM * (cacheRate / 100);
return (
(totalInM - cachedM) * model.input_per_1m +
cachedM * model.cached_input_per_1m +
totalOutM * model.output_per_1m
);
}
function getVastRate(gpuName, fallback) {
if (!STATE.pricing || !Array.isArray(STATE.pricing.cloud_gpus)) return fallback;
const hit = STATE.pricing.cloud_gpus.find((g) => g.provider === "Vast.ai" && g.gpu === gpuName);
return hit ? hit.hourly_usd : fallback;
}
function renderApiSavingsCard(opts) {
const card = byId("api-savings-card"), titleEl = byId("api-rec-title"), badgeEl = byId("api-rec-badge"), bodyEl = byId("api-rec-body"), primaryEl = byId("api-rec-primary"), secondaryEl = byId("api-rec-secondary");
if (!card || !titleEl || !badgeEl || !bodyEl || !primaryEl || !secondaryEl) return;
const vast4090 = getVastRate("RTX 4090 24GB", 0.25);
if (opts.totalTokensM >= 35 || opts.sonnetCost >= 55) {
const estHrs = Math.max(12, Math.min(180, opts.totalOutM * 6.8 + opts.totalInM * 0.45)), vastMo = estHrs * vast4090;
card.classList.add("is-gpu-mode");
titleEl.textContent = "Burst Compute Alert: Self-Host 32B/70B on Vast.ai GPUs";
badgeEl.textContent = "Save " + fmtUsd(Math.max(8, opts.sonnetCost - vastMo)) + "/mo";
bodyEl.textContent = "At " + opts.totalTokensM.toFixed(1) + "M tokens/mo, direct frontier API hits " + fmtUsd(opts.sonnetCost) + "/mo. Renting an on-demand 24GB RTX 4090 on Vast.ai (" + fmtUsd(vast4090) + "/hr, ~" + Math.round(estHrs) + " active hrs/mo = " + fmtUsd(vastMo) + "/mo) cuts burst compute bills without $100-$200 tier lock-in.";
primaryEl.textContent = "Rent 24GB GPU on Vast.ai (" + fmtUsd(vast4090) + "/hr)";
setPartnerAnchor("api-rec-primary", AFFILIATE_CONFIG.vastai, true);
secondaryEl.textContent = "$6/mo Vultr VPS ($300 Free Credit)";
setPartnerAnchor("api-rec-secondary", AFFILIATE_CONFIG.vultr, true);
} else {
const routed = opts.cheapCost * 0.7 + opts.sonnetCost * 0.3, vpsTot = 6 + routed, baseSaas = Math.max(40, opts.sonnetCost);
const baseName = opts.sonnetCost > 40 ? "unrouted " + opts.sonnetName + " API" : "$40/mo Claude + Cursor SaaS stack";
card.classList.remove("is-gpu-mode");
titleEl.textContent = "24/7 Cost-Router Stack: $6/mo Vultr VPS + LiteLLM";
badgeEl.textContent = "Save " + fmtUsd(Math.max(6, baseSaas - vpsTot)) + "/mo";
bodyEl.textContent = "Run LiteLLM Cost-Router + n8n 24/7 on a $6/mo Vultr VPS (includes $300 Free Test Credit). Routing 70% of routine prompts to " + opts.cheapName + " drops total spend to " + fmtUsd(vpsTot) + "/mo ($6 VPS + " + fmtUsd(routed) + " API) vs " + fmtUsd(baseSaas) + "/mo on " + baseName + ".";
primaryEl.textContent = "Claim $300 Free Credit on $6/mo Vultr VPS";
setPartnerAnchor("api-rec-primary", AFFILIATE_CONFIG.vultr, true);
secondaryEl.textContent = "Burst GPUs on Vast.ai (" + fmtUsd(vast4090) + "/hr)";
setPartnerAnchor("api-rec-secondary", AFFILIATE_CONFIG.vastai, true);
}
}
function buildBarRow(opts) {
const row = createEl("div", "bar-row" + (opts.winner ? " is-winner" : ""));
row.setAttribute("role", "listitem");
const top = createEl("div", "bar-row-top");
const titleGroup = createEl("div", "bar-title-group");
titleGroup.appendChild(createEl("span", "bar-name", opts.name));
if (opts.badgeText) titleGroup.appendChild(createEl("span", "delta-badge " + opts.badgeClass, opts.badgeText));
top.appendChild(titleGroup);
top.appendChild(createEl("span", "bar-price", opts.priceText));
const meta = createEl("div", "bar-meta", opts.metaText);
const track = createEl("div", "bar-track");
const fill = createEl("div", "bar-fill " + opts.barTone);
fill.style.width = Math.max(2, Math.min(100, opts.barPct)).toFixed(1) + "%";
track.appendChild(fill);
row.append(top, meta, track);
return row;
}
function renderTab1() {
if (!STATE.pricing) return;
const inputs = ["slider-messages", "slider-input", "slider-output", "slider-cache"].map(byId);
inputs.forEach(updateSliderTrack);
const [msgs, inTok, outTok, cachePct] = inputs.map((el) => Number(el.value));
byId("val-messages").textContent = fmtNum(msgs);
byId("val-input").textContent = fmtNum(inTok);
byId("val-output").textContent = fmtNum(outTok);
byId("val-cache").textContent = cachePct + "%";
const monthlyReqs = msgs * 30;
const totalInM = (monthlyReqs * inTok) / 1_000_000;
const totalOutM = (monthlyReqs * outTok) / 1_000_000;
byId("summary-reqs").textContent = fmtNum(monthlyReqs);
byId("summary-in").textContent = totalInM.toFixed(2) + "M";
byId("summary-out").textContent = totalOutM.toFixed(2) + "M";
const apiResults = STATE.pricing.llm_apis
.map((m) => ({ ...m, monthlyCost: calculateApiCost(m, monthlyReqs, inTok, outTok, cachePct) }))
.sort((a, b) => a.monthlyCost - b.monthlyCost);
const claudePro = STATE.pricing.subscriptions.find((s) => s.id === "claude_pro") || STATE.pricing.subscriptions[0];
const cheapestApi = apiResults[0];
const sonnetApi = apiResults.find((a) => a.id.includes("claude-sonnet")) || cheapestApi;
const cacheSavings = Math.max(0, calculateApiCost(sonnetApi, monthlyReqs, inTok, outTok, 0) - sonnetApi.monthlyCost);
const totalTokensM = totalInM + totalOutM;
const blendedRate = totalTokensM > 0 ? sonnetApi.monthlyCost / totalTokensM : 0;
const maxSub = Math.max(...STATE.pricing.subscriptions.map((s) => s.monthly_usd), 20);
const maxApi = Math.max(...apiResults.map((a) => a.monthlyCost), 20);
const subContainer = byId("sub-cards");
subContainer.replaceChildren();
STATE.pricing.subscriptions.forEach((sub) => {
const isWin = sub.id === "claude_pro" && sub.monthly_usd < sonnetApi.monthlyCost;
subContainer.appendChild(buildBarRow({ name: sub.name, priceText: fmtUsd(sub.monthly_usd) + "/mo", metaText: sub.provider + " | " + sub.notes, barPct: (sub.monthly_usd / maxSub) * 100, barTone: isWin ? "tone-good" : sub.monthly_usd >= 100 ? "tone-warn" : "tone-mid", winner: isWin, badgeText: isWin ? "Beats Sonnet API" : "", badgeClass: "is-good" }));
});
const apiContainer = byId("api-cards");
apiContainer.replaceChildren();
apiResults.forEach((api, idx) => {
const d = claudePro.monthly_usd - api.monthlyCost;
let badgeText = "", badgeClass = "is-good", barTone = "tone-mid";
if (idx === 0) { badgeText = "Lowest cost"; barTone = "tone-good"; }
else if (d > 0.5) { badgeText = "-" + fmtUsd(d) + " vs Pro"; barTone = "tone-good"; }
else if (api.monthlyCost > claudePro.monthly_usd * 1.5) { badgeText = "+" + fmtUsd(Math.abs(d)) + " vs Pro"; badgeClass = "is-high"; barTone = "tone-high"; }
else if (api.monthlyCost > claudePro.monthly_usd) { badgeText = "+" + fmtUsd(Math.abs(d)) + " vs Pro"; badgeClass = "is-warn"; barTone = "tone-warn"; }
apiContainer.appendChild(buildBarRow({ name: api.name, priceText: fmtUsd(api.monthlyCost) + "/mo", metaText: api.provider + " | In $" + api.input_per_1m + "/1M, Out $" + api.output_per_1m + "/1M", barPct: (api.monthlyCost / maxApi) * 100, barTone, winner: idx === 0, badgeText, badgeClass }));
});
byId("metric-sub-cost").textContent = fmtUsd(claudePro.monthly_usd) + "/mo";
byId("metric-sonnet-label").textContent = sonnetApi.name + " API";
animateCounter(byId("metric-sonnet-cost"), "sonnet_mo", sonnetApi.monthlyCost, (v) => fmtUsd(v) + "/mo");
byId("metric-cheap-label").textContent = cheapestApi.name;
animateCounter(byId("metric-cheap-cost"), "cheap_mo", cheapestApi.monthlyCost, (v) => fmtUsd(v) + "/mo");
byId("cache-savings-pill").textContent = "Caching saves " + fmtUsd(cacheSavings) + "/mo";
byId("driver-sub-yr").textContent = fmtUsd(claudePro.monthly_usd * 12) + "/yr";
byId("driver-sonnet-label").textContent = "Annualized " + sonnetApi.name + " API";
byId("driver-sonnet-yr").textContent = fmtUsd(sonnetApi.monthlyCost * 12) + "/yr";
byId("driver-cheap-label").textContent = "Annualized " + cheapestApi.name + " route";
byId("driver-cheap-yr").textContent = fmtUsd(cheapestApi.monthlyCost * 12) + "/yr";
byId("driver-blended").textContent = fmtUsd(blendedRate) + " / 1M tok";
const verdictHeadline = byId("verdict-headline");
const verdictDetail = byId("verdict-detail");
const verdictSavings = byId("verdict-savings");
if (sonnetApi.monthlyCost < claudePro.monthly_usd) {
const diff = claudePro.monthly_usd - sonnetApi.monthlyCost;
verdictHeadline.textContent = "Direct API beats Claude Pro ($20) for this workload";
verdictDetail.textContent =
sonnetApi.name + " costs " + fmtUsd(sonnetApi.monthlyCost) + "/mo vs $20.00/mo fixed. Routing routine tasks to " +
cheapestApi.name + " drops spend to " + fmtUsd(cheapestApi.monthlyCost) + "/mo.";
animateCounter(verdictSavings, "verdict_save", diff, (v) => "Save " + fmtUsd(v) + "/mo");
} else {
const diff = sonnetApi.monthlyCost - claudePro.monthly_usd;
verdictHeadline.textContent = "Fixed $20 plan beats unrouted " + sonnetApi.name + " API";
verdictDetail.textContent =
"Direct " + sonnetApi.name + " would cost " + fmtUsd(sonnetApi.monthlyCost) +
"/mo. Or route routine prompts via " + cheapestApi.name + " at " + fmtUsd(cheapestApi.monthlyCost) + "/mo.";
animateCounter(verdictSavings, "verdict_save", diff, (v) => "Save " + fmtUsd(v) + "/mo");
}
renderApiSavingsCard({
totalTokensM,
totalInM,
totalOutM,
sonnetCost: sonnetApi.monthlyCost,
sonnetName: sonnetApi.name,
cheapCost: cheapestApi.monthlyCost,
cheapName: cheapestApi.name
});
syncMobileStickyBar();
}
function initTab1Controls() {
["slider-messages", "slider-input", "slider-output", "slider-cache"].forEach((id) => {
const el = byId(id);
updateSliderTrack(el);
el.addEventListener("input", () => { document.querySelectorAll(".chip-btn").forEach((c) => c.classList.remove("is-selected")); renderTab1(); });
});
document.querySelectorAll(".chip-btn").forEach((chip) => chip.addEventListener("click", () => {
const p = PRESETS[chip.dataset.preset];
if (!p) return;
document.querySelectorAll(".chip-btn").forEach((c) => c.classList.remove("is-selected"));
chip.classList.add("is-selected");
byId("slider-messages").value = p.messages;
byId("slider-input").value = p.input;
byId("slider-output").value = p.output;
byId("slider-cache").value = p.cache;
renderTab1();
}));
}
function renderGpuTable() {
if (!STATE.pricing) return;
const gpuFilter = byId("gpu-filter").value;
const providerFilter = byId("provider-filter").value;
const rows = STATE.pricing.cloud_gpus
.filter((g) => gpuFilter === "all" || g.gpu === gpuFilter)
.filter((g) => providerFilter === "all" || g.provider === providerFilter)
.sort((a, b) => {
const av = a[STATE.sortField];
const bv = b[STATE.sortField];
if (typeof av === "number" && typeof bv === "number") return STATE.sortAsc ? av - bv : bv - av;
return STATE.sortAsc ? String(av).localeCompare(String(bv)) : String(bv).localeCompare(String(av));
});
byId("gpu-count-pill").textContent = rows.length + (rows.length === 1 ? " offer" : " offers");
const tbody = byId("gpu-table-body");
tbody.replaceChildren();
if (rows.length === 0) {
const trEmpty = document.createElement("tr");
const tdEmpty = createEl("td", "empty-table-cell", "No GPU offers match this filter pair. ");
tdEmpty.colSpan = 6;
const resetBtn = createEl("button", "btn btn-secondary btn-sm", "Reset Filters");
resetBtn.type = "button";
resetBtn.addEventListener("click", () => {
byId("gpu-filter").value = "all";
byId("provider-filter").value = "all";
renderGpuTable();
});
tdEmpty.appendChild(resetBtn);
trEmpty.appendChild(tdEmpty);
tbody.appendChild(trEmpty);
return;
}
const maxHourly = Math.max(...rows.map((r) => r.hourly_usd), 1);
rows.forEach((item) => {
const isAff = item.is_affiliate === true && Boolean(item.affiliate_key && AFFILIATE_CONFIG[item.affiliate_key]);
const tr = document.createElement("tr"), tdGpu = document.createElement("td"), tdProv = document.createElement("td"), tdRate = document.createElement("td"), tdAct = createEl("td", "col-action");
tdGpu.appendChild(createEl("strong", "", item.gpu));
const provWrap = createEl("span", "provider-badge");
provWrap.append(createEl("span", "provider-dot " + (PROVIDER_DOT_CLASS[item.provider] || "")), createEl("span", "", item.provider));
tdProv.appendChild(provWrap);
const rateCell = createEl("div", "rate-cell"), rateTrack = createEl("div", "rate-bar-track"), rateFill = createEl("div", "rate-bar-fill");
rateFill.style.width = Math.max(6, (item.hourly_usd / maxHourly) * 100).toFixed(1) + "%";
rateTrack.appendChild(rateFill);
rateCell.append(createEl("strong", "mono", "$" + item.hourly_usd.toFixed(2) + "/hr"), rateTrack);
tdRate.appendChild(rateCell);
const link = createEl("a", isAff ? "btn btn-secondary btn-sm" : "btn btn-ghost btn-sm", item.cta_label);
link.href = safeExternalUrl(isAff ? AFFILIATE_CONFIG[item.affiliate_key] : item.url);
link.target = "_blank";
link.rel = isAff ? "sponsored noopener noreferrer" : "noopener noreferrer";
tdAct.appendChild(link);
tr.append(tdGpu, createEl("td", "mono", item.vram_gb + " GB"), tdProv, createEl("td", "field-hint", item.tier), tdRate, tdAct);
tbody.appendChild(tr);
});
}
function resolveGpuWatts(lbl) {
const k = String(lbl || "").trim();
if (GPU_POWER_WATTS[k]) return GPU_POWER_WATTS[k];
return k.includes("3070") ? 220 : k.includes("3090") ? 350 : k.includes("4090") ? 450 : null;
}
function renderBreakEven() {
const cardPrice = Math.max(0, Number(byId("be-card-price").value));
const hoursDay = Math.max(0.1, Number(byId("be-hours-day").value));
const kwhRate = Math.max(0, Number(byId("be-kwh").value));
const cloudRate = Math.max(0.05, Number(byId("be-cloud-rate").value));
const wEl = byId("be-watts"), wLbl = byId("be-watts-label");
const gpuWatts = Math.max(20, Number(wEl ? wEl.value : 350) || 350);
if (wLbl) wLbl.textContent = Math.round(gpuWatts) + "W";
const monthlyHours = hoursDay * 30, monthlyCloud = monthlyHours * cloudRate;
const monthlyPower = monthlyHours * (gpuWatts / 1000) * kwhRate;
const netSavings = monthlyCloud - monthlyPower;
byId("be-cloud-mo").textContent = fmtUsd(monthlyCloud);
byId("be-power-mo").textContent = fmtUsd(monthlyPower);
const monthsEl = byId("be-months");
const verdictEl = byId("be-verdict");
const barFill = byId("be-bar-fill");
const vast4090 = getVastRate("RTX 4090 24GB", 0.25);
const vastMonthly = monthlyHours * vast4090;
if (netSavings <= 0) {
monthsEl.textContent = "Never";
monthsEl.style.color = "var(--crimson)";
barFill.style.width = "100%";
barFill.style.backgroundColor = "var(--crimson)";
verdictEl.textContent = "Wall power exceeds the cloud hourly rate. Renting on Vast.ai or Vultr is cheaper.";
} else {
const paybackMonths = cardPrice / netSavings;
animateCounter(monthsEl, "be_months", paybackMonths, (v) => v.toFixed(1) + " months");
barFill.style.width = Math.max(4, Math.min(100, (paybackMonths / 36) * 100)).toFixed(1) + "%";
if (paybackMonths <= 18) {
monthsEl.style.color = "var(--accent)";
barFill.style.backgroundColor = "var(--accent)";
verdictEl.textContent = "High daily utilization: buying local hardware pays back within " + paybackMonths.toFixed(1) + " months.";
} else if (paybackMonths <= 24) {
monthsEl.style.color = "var(--amber)";
barFill.style.backgroundColor = "var(--amber)";
verdictEl.textContent = "Borderline 18-24 month payback. On-demand cloud GPUs avoid hardware lock-in.";
} else {
monthsEl.style.color = "var(--crimson)";
barFill.style.backgroundColor = "var(--crimson)";
verdictEl.textContent = "Payback takes " + paybackMonths.toFixed(1) + " months. Renting cloud GPUs beats depreciation.";
}
}
byId("gpu-rec-title").textContent =
"On-Demand 24GB RTX 4090 at " + fmtUsd(vast4090) + "/hr (" + fmtUsd(vastMonthly) + "/mo at " + hoursDay + "h/day)";
byId("gpu-rec-body").textContent =
"Keep $" + fmtNum(cardPrice) + " liquid and spin up burst GPUs on Vast.ai, or deploy a $6/mo Vultr gateway ($300 Free Credit) for 24/7 routing.";
syncMobileStickyBar();
}
function initTab2Controls() {
const bePreset = byId("be-gpu-preset"), beWatts = byId("be-watts");
const syncPreset = (w) => { if (bePreset) bePreset.value = w === 220 ? "RTX 3070" : w === 350 ? "RTX 3090" : w === 450 ? "RTX 4090" : "custom"; };
byId("gpu-filter").addEventListener("change", () => {
const w = resolveGpuWatts(byId("gpu-filter").value);
if (w !== null && beWatts) { beWatts.value = String(w); syncPreset(w); renderBreakEven(); }
renderGpuTable();
});
byId("provider-filter").addEventListener("change", renderGpuTable);
if (bePreset) bePreset.addEventListener("change", () => { const w = resolveGpuWatts(bePreset.value); if (w !== null && beWatts) beWatts.value = String(w); renderBreakEven(); });
if (beWatts) beWatts.addEventListener("input", () => { syncPreset(Number(beWatts.value)); renderBreakEven(); });
document.querySelectorAll(".sort-btn").forEach((btn) => btn.addEventListener("click", () => {
const field = btn.dataset.sort;
STATE.sortAsc = STATE.sortField === field ? !STATE.sortAsc : true;
STATE.sortField = field;
document.querySelectorAll(".sort-btn").forEach((b) => { b.classList.remove("is-sorted", "is-asc", "is-desc"); const th = b.closest("th"); if (th) th.setAttribute("aria-sort", "none"); });
btn.classList.add("is-sorted", STATE.sortAsc ? "is-asc" : "is-desc");
const activeTh = btn.closest("th");
if (activeTh) activeTh.setAttribute("aria-sort", STATE.sortAsc ? "ascending" : "descending");
renderGpuTable();
}));
["be-card-price", "be-hours-day", "be-kwh", "be-cloud-rate"].forEach((id) => byId(id).addEventListener("input", renderBreakEven));
}
function populateVramModels() {
if (!STATE.pricing) return;
const select = byId("vram-model");
select.replaceChildren();
STATE.pricing.local_models.forEach((m) => {
const opt = createEl("option", "", m.name + " (" + m.params_b + "B)");
opt.value = m.id;
if (m.id === "deepseek-r1-14b") opt.selected = true;
select.appendChild(opt);
});
}
function renderVramGuide() {
if (!STATE.pricing) return;
const modelId = byId("vram-model").value, quant = byId("vram-quant").value, ctxK = Number(byId("vram-ctx").value);
const model = STATE.pricing.local_models.find((m) => m.id === modelId) || STATE.pricing.local_models[0];
const weightsGb = model.params_b * (QUANT_MULTIPLIER[quant] || 0.62), kvGb = model.kv_gb_per_1k * ctxK, overheadGb = 0.6;
const totalGb = weightsGb + kvGb + overheadGb, maxScaleGb = Math.max(12, Math.ceil(totalGb / 4) * 4);
byId("vram-usecase").textContent = "Best for: " + model.use_case;
animateCounter(byId("vram-needed"), "vram_total", totalGb, (v) => v.toFixed(1) + " GB");
byId("vram-val-weights").textContent = weightsGb.toFixed(1) + " GB";
byId("vram-val-kv").textContent = kvGb.toFixed(1) + " GB";
byId("vram-val-overhead").textContent = overheadGb.toFixed(1) + " GB";
byId("vram-max-scale").textContent = maxScaleGb + " GB";
const wPct = Math.min(100, (weightsGb / maxScaleGb) * 100), kvPct = Math.min(100 - wPct, (kvGb / maxScaleGb) * 100), ovPct = Math.min(100 - wPct - kvPct, (overheadGb / maxScaleGb) * 100), limPct = ((8 / maxScaleGb) * 100).toFixed(2) + "%";
byId("vram-seg-weights").style.width = wPct.toFixed(2) + "%";
byId("vram-seg-kv").style.width = kvPct.toFixed(2) + "%";
byId("vram-seg-overhead").style.width = ovPct.toFixed(2) + "%";
const limitLine = byId("vram-limit-line"), limitLabel = byId("vram-limit-label"), statusBadge = byId("vram-status-badge");
limitLine.style.left = limPct;
limitLabel.style.left = limPct;
limitLine.classList.remove("is-tight", "is-over");
limitLabel.classList.remove("is-tight", "is-over");
statusBadge.classList.remove("is-fit", "is-tight", "is-over");
if (totalGb <= 7.5) { statusBadge.classList.add("is-fit"); statusBadge.textContent = "Fits 8GB Cleanly"; }
else if (totalGb <= 8.0) { limitLine.classList.add("is-tight"); limitLabel.classList.add("is-tight"); statusBadge.classList.add("is-tight"); statusBadge.textContent = "Tight 8GB Fit"; }
else { limitLine.classList.add("is-over"); limitLabel.classList.add("is-over"); statusBadge.classList.add("is-over"); statusBadge.textContent = "Exceeds 8GB (+" + (totalGb - 8).toFixed(1) + " GB)"; }
const tiersEl = byId("vram-tiers");
tiersEl.replaceChildren();
[8, 12, 16, 24].forEach((cap) => {
const cls = totalGb <= cap - 0.5 ? "fits" : totalGb <= cap ? "tight" : "no-fit";
const box = createEl("div", "tier-box " + cls);
box.append(createEl("strong", "mono", cap + "GB VRAM"), createEl("span", "", totalGb <= cap - 0.5 ? "Fits cleanly" : totalGb <= cap ? "Tight fit" : "Exceeds"));
tiersEl.appendChild(box);
});
const actionCard = byId("vram-action-card");
if (totalGb > 8.0) {
actionCard.classList.remove("is-local-fit");
const tGpu = totalGb > 44 ? "A100 80GB" : totalGb > 22 ? "L40S 48GB" : "RTX 3090 24GB", sRef = totalGb > 44 ? 2.1 : totalGb > 22 ? 1.15 : 0.59, vRate = getVastRate(tGpu, 0.18), saveHr = Math.max(0.12, sRef - vRate);
byId("vram-rec-title").textContent = "Needs " + totalGb.toFixed(1) + " GB VRAM - Rent " + tGpu + " on Vast.ai";
byId("vram-rec-badge").textContent = "Save " + fmtUsd(saveHr) + "/hr";
byId("vram-rec-body").textContent = model.name + " (" + quant + ", " + ctxK + "K ctx) spills to system RAM on 8GB cards. Rent " + tGpu + " from " + fmtUsd(vRate) + "/hr on Vast.ai (saves " + fmtUsd(saveHr * 60) + "/mo at 2h/day vs serverless rates).";
byId("cta-vram-primary").textContent = "Rent " + tGpu + " on Vast.ai (" + fmtUsd(vRate) + "/hr)";
setPartnerAnchor("cta-vram-primary", AFFILIATE_CONFIG.vastai, true);
byId("cta-vram-secondary").textContent = "$6/mo Vultr ($300 Free Credit)";
setPartnerAnchor("cta-vram-secondary", AFFILIATE_CONFIG.vultr, true);
} else {
actionCard.classList.add("is-local-fit");
byId("vram-rec-title").textContent = model.name + " Fits 8GB - Pair with a $6/mo Vultr API Gateway";
byId("vram-rec-badge").textContent = "$300 Free Credit";
byId("vram-rec-body").textContent = "Run " + model.name + " locally on your 8GB GPU for $0/hr, and deploy a $6/mo Vultr VPS (Caddy HTTPS + LiteLLM + n8n) to expose secure webhooks and replace $40+/mo SaaS tools.";
byId("cta-vram-primary").textContent = "Deploy $6/mo Vultr VPS ($300 Free Credit)";
setPartnerAnchor("cta-vram-primary", AFFILIATE_CONFIG.vultr, true);
byId("cta-vram-secondary").textContent = "Need 32B? Vast.ai 24GB (" + fmtUsd(getVastRate("RTX 3090 24GB", 0.18)) + "/hr)";
setPartnerAnchor("cta-vram-secondary", AFFILIATE_CONFIG.vastai, true);
}
syncMobileStickyBar();
}
function initTab3Controls() {
["vram-model", "vram-quant", "vram-ctx"].forEach((id) => byId(id).addEventListener("change", renderVramGuide));
}
async function boot() {
applyAffiliateLinks(); initTheme(); initTabs(); initTab1Controls(); initTab2Controls(); initTab3Controls();
try {
const resp = await fetch("data/pricing.json", { cache: "no-store" });
if (!resp.ok) throw new Error("HTTP " + resp.status);
STATE.pricing = await resp.json();
byId("updated-pill").textContent = formatFriendlyDate(STATE.pricing.updated_utc);
populateVramModels(); renderTab1(); renderGpuTable(); renderBreakEven(); renderVramGuide();
} catch (err) {
byId("updated-pill").textContent = "Pricing load error";
console.error("Failed to load pricing.json:", err);
}
}
document.addEventListener("DOMContentLoaded", boot);
