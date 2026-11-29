# ComputeLedger

Zero-build static financial ledger for developers comparing AI subscriptions vs direct API bills, cloud GPU hourly rates, and 8GB VRAM local LLM fit.

## Structure

- `index.html`, `styles.css`, `app.js` - Static single-page app (<100KB, no build step).
- `data/pricing.json` - Verified pricing snapshot for subscriptions, LLM APIs, cloud GPUs, and local models.
- `scripts/update_pricing.py` - Python 3 stdlib-only updater and schema/sanity validator.
- `.github/workflows/update-pricing.yml` - Daily 03:00 UTC GitHub Actions updater.
- `kit/ai-api-cost-killer-kit/` - Ready-to-sell Gumroad digital kit (`litellm_cost_router.yaml`, `prompt_caching_playbook.md`, `api_vs_subscription_calculator.csv`, `README.md`) and packaged ZIP.
- `docs/launch_posts.md` - Community launch drafts for r/ClaudeAI, r/LocalLLaMA, Show HN, and YouTube.
- `tests/test_pricing.py` - Automated validation tests.

## Local Preview & Tests

```bash
python -m http.server 8080
python -m pytest -v
```

## Cloudflare Pages Deployment

- Build command: *(none / leave empty)*
- Build output directory: `/` (root)
