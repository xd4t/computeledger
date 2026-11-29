# ComputeLedger Launch Posts

## 1. r/ClaudeAI

**Title:** I built a free static calculator to check when Claude Pro ($20) or Max ($100/$200) actually beats Direct API

I kept guessing whether my daily coding usage justified Claude Max or if I should just stay on API with prompt caching, so I put together a zero-login static ledger: ComputeLedger.

You can adjust daily messages, average input/output tokens, and your prompt caching hit rate (0% to 80%) to see the exact monthly cost side-by-side against Claude Pro, Claude Max, ChatGPT Plus, and Cursor Pro, plus direct API rates for Sonnet 4, Haiku, GPT-4o, Gemini 2.5 Flash, and DeepSeek V3/R1.

All numbers live in a plain `pricing.json` file updated daily via GitHub Actions, and the whole app is static HTML/CSS/JS with no tracking. Happy to hear if any token assumptions feel off for your workflow.

---

## 2. r/LocalLLaMA

**Title:** Made a quick 8GB VRAM LLM fit checker + Cloud GPU hourly price tracker (static, no signup)

A lot of folks on 8GB cards (RTX 3070 / 4060 / laptops) keep asking whether 14B Q4_K_M or 32B fits at 8K or 32K context, and when renting a 24GB GPU makes more sense than buying a new card.

I built ComputeLedger with three tabs:
1. Sub vs Direct API break-even calculator (with prompt caching math).
2. Cloud GPU hourly table (RTX 3090, 4090, L40S, A100, H100 across Vast.ai, Vultr, RunPod, Lambda, Modal) plus a local-buy vs cloud-rent payback calculator.
3. 8GB VRAM quick-check for Qwen 2.5, Llama 3.1, DeepSeek-R1-Distill, and Gemma 3 across Q4_K_M / Q5_K_M / Q8_0 / FP16 and 4K/8K/32K context.

Everything runs client-side from a single `pricing.json` snapshot. Feedback on the KV cache estimates is very welcome.

---

## 3. Show HN

**Title:** Show HN: ComputeLedger - Static AI API vs. Subscription & Cloud GPU Break-Even Ledger

Hi HN, I built ComputeLedger, a zero-build static web app (<100KB) for comparing fixed AI coding subscriptions against direct API usage, tracking cloud GPU hourly prices, and checking 8GB VRAM local model fit.

Why: most AI pricing calculators are either buried inside SaaS funnels or go stale quickly. ComputeLedger pulls baseline model pricing from a plain `data/pricing.json` file checked daily by a stdlib-only Python script on GitHub Actions (with >50% anomaly rejection so bad upstream parses never overwrite the snapshot).

Stack: plain HTML, CSS, vanilla JS, Python 3 stdlib updater, no bundler. Would appreciate feedback on the break-even formulas or missing GPU providers.

---

## 4. Silicon Ledger YouTube Description Block (SL_LF02)

```text
Run your own numbers with the free ComputeLedger calculator (no login): https://computeledger.pages.dev
Get the AI API Cost-Killer Kit ($0+ PWYW, suggested $5 - LiteLLM router + caching templates + sheet): https://datphamtastic0.gumroad.com
```
