# AI API Cost-Killer Kit ($0+ PWYW)

Thank you for picking up the ComputeLedger AI API Cost-Killer Kit ($0+ pay what you want, suggested $5 on Gumroad). Everything here is built to cut your monthly AI bill without hurting code quality.

## Files Included

1. `litellm_cost_router.yaml` - Ready-to-run LiteLLM proxy config that routes simple tasks to DeepSeek V3 / Gemini 2.5 Flash, reserves Claude Sonnet for hard coding tasks, falls back to local Ollama if needed, and enforces a $25/month hard budget cap.
2. `prompt_caching_playbook.md` - Copy-paste Anthropic and OpenAI prompt caching templates with exact token math.
3. `api_vs_subscription_calculator.csv` - Open in Excel or Google Sheets to model your own daily message count, token size, and cache hit rate.

## Quick Start (LiteLLM Router)

1. Install LiteLLM proxy:
   ```bash
   pip install "litellm[proxy]"
   ```
2. Export your API keys:
   ```bash
   export ANTHROPIC_API_KEY="sk-ant-..."
   export DEEPSEEK_API_KEY="sk-..."
   export GEMINI_API_KEY="..."
   ```
3. Start the local router on port 4000:
   ```bash
   litellm --config litellm_cost_router.yaml --port 4000
   ```
4. Point Cursor, Continue, or your scripts to `http://localhost:4000/v1` using model `coding-frontier` or `cheap-fast`.
