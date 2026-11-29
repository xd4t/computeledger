# Prompt Caching Playbook (Anthropic & OpenAI)

Prompt caching cuts input token costs by 50% to 90% when you send a stable system prompt, codebase map, or document prefix across multiple turns.

## 1. Cost Math Example (Claude Sonnet 4)

- Uncached input: $3.00 / 1M tokens
- Cached input read: $0.30 / 1M tokens (90% discount)
- Output: $15.00 / 1M tokens

Suppose you run 45 requests/day (1,350/month) with 6,000 input tokens and 900 output tokens:
- 0% cache hit: (8.10M * $3.00) + (1.215M * $15.00) = $24.30 + $18.23 = $42.53/mo
- 60% cache hit: (3.24M * $3.00) + (4.86M * $0.30) + (1.215M * $15.00) = $9.72 + $1.46 + $18.23 = $29.41/mo
- Monthly savings from caching alone: $13.12/mo (31% total bill reduction).

## 2. Anthropic Cache Breakpoint Template (Python)

Place static instructions, tool schemas, and reference files FIRST, and attach `cache_control: {"type": "ephemeral"}` to the last static block. Keep dynamic user questions at the end.

```python
import anthropic

client = anthropic.Anthropic()

response = client.messages.create(
    model="claude-sonnet-4-20250514",
    max_tokens=1024,
    system=[
        {
            "type": "text",
            "text": "You are a senior backend engineer. Follow strict type safety.",
        },
        {
            "type": "text",
            "text": open("repo_context.txt", encoding="utf-8").read(),
            "cache_control": {"type": "ephemeral"},
        },
    ],
    messages=[
        {"role": "user", "content": "Review auth.py for race conditions."}
    ],
)
```

Rules for Anthropic caching:
1. Minimum cacheable prefix is 1,024 tokens (2,048 for Haiku).
2. Cache TTL is 5 minutes by default, refreshed on every hit.
3. Never inject timestamps or random IDs above the `cache_control` marker.

## 3. OpenAI Automatic Prefix Caching

OpenAI caches prompts of 1,024+ tokens automatically at a 50% discount on GPT-4o and GPT-4o-mini. To maximize hits:
- Keep system prompt and few-shot examples identical byte-for-byte across requests.
- Put variable user input only in the final message.
- Check `usage.prompt_tokens_details.cached_tokens` in the API response to verify hits.
