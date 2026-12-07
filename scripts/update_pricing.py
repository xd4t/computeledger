#!/usr/bin/env python3
"""Daily pricing updater and validator for ComputeLedger (stdlib only)."""

from __future__ import annotations

import argparse
import json
import sys
import urllib.error
import urllib.parse
import urllib.request
from datetime import UTC, datetime
from pathlib import Path

OPENROUTER_MODELS_URL = "https://openrouter.ai/api/v1/models"
VASTAI_BUNDLES_URL = "https://console.vast.ai/api/v0/bundles/"
MAX_JUMP_RATIO = 0.50
MIN_PRICE = 0.001
MAX_PRICE = 500.0
VASTAI_GPU_SPECS = {
    "RTX 3090 24GB": (["RTX 3090"], 20000),
    "RTX 4090 24GB": (["RTX 4090"], 20000),
    "L40S 48GB": (["L40S"], 40000),
    "A100 80GB": (["A100 SXM4", "A100 PCIE"], 75000),
    "H100 80GB": (["H100 SXM", "H100 PCIE", "H100 NVL"], 75000),
}
REQUIRED_TOP_KEYS = {
    "schema_version",
    "updated_utc",
    "source",
    "subscriptions",
    "llm_apis",
    "cloud_gpus",
    "local_models",
}


def validate_pricing_schema(data: dict) -> list[str]:
    """Validate pricing.json structure and numeric bounds."""
    errors: list[str] = []
    if not isinstance(data, dict):
        return ["Root JSON must be an object"]

    missing = REQUIRED_TOP_KEYS - set(data.keys())
    if missing:
        errors.append(f"Missing top-level keys: {sorted(missing)}")

    for list_key in ("subscriptions", "llm_apis", "cloud_gpus", "local_models"):
        val = data.get(list_key)
        if not isinstance(val, list) or len(val) == 0:
            errors.append(f"'{list_key}' must be a non-empty list")

    for sub in data.get("subscriptions", []):
        price = sub.get("monthly_usd")
        if not isinstance(price, (int, float)) or price <= 0 or price > 1000:
            errors.append(f"Invalid subscription monthly_usd for {sub.get('id')}: {price}")

    for api in data.get("llm_apis", []):
        for field in ("input_per_1m", "output_per_1m", "cached_input_per_1m"):
            price = api.get(field)
            if not isinstance(price, (int, float)) or price < 0 or price > MAX_PRICE:
                errors.append(f"Invalid {field} for {api.get('id')}: {price}")

    for gpu in data.get("cloud_gpus", []):
        price = gpu.get("hourly_usd")
        vram = gpu.get("vram_gb")
        if not isinstance(price, (int, float)) or price < 0.05 or price > 50.0:
            errors.append(f"Invalid hourly_usd for {gpu.get('gpu')} ({gpu.get('provider')}): {price}")
        if not isinstance(vram, (int, float)) or vram < 4 or vram > 512:
            errors.append(f"Invalid vram_gb for {gpu.get('gpu')}: {vram}")

    for model in data.get("local_models", []):
        params = model.get("params_b")
        kv = model.get("kv_gb_per_1k")
        if not isinstance(params, (int, float)) or params <= 0 or params > 1000:
            errors.append(f"Invalid params_b for {model.get('id')}: {params}")
        if not isinstance(kv, (int, float)) or kv <= 0 or kv > 10:
            errors.append(f"Invalid kv_gb_per_1k for {model.get('id')}: {kv}")

    return errors


def is_anomalous_jump(old_val: float, new_val: float, max_ratio: float = MAX_JUMP_RATIO) -> bool:
    """Return True if price changed by more than max_ratio (e.g. 50%)."""
    if old_val <= 0:
        return new_val <= 0
    if new_val < MIN_PRICE or new_val > MAX_PRICE:
        return True
    return abs(new_val - old_val) / old_val > max_ratio


def fetch_openrouter_models(timeout: int = 10) -> dict[str, dict]:
    """Fetch public model pricing from OpenRouter API."""
    req = urllib.request.Request(
        OPENROUTER_MODELS_URL,
        headers={"User-Agent": "ComputeLedger-Updater/1.0"},
    )
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        payload = json.loads(resp.read().decode("utf-8"))
    models = payload.get("data", [])
    return {m["id"]: m for m in models if isinstance(m, dict) and "id" in m}


def apply_openrouter_updates(data: dict, or_models: dict[str, dict]) -> tuple[dict, list[str]]:
    """Apply safe OpenRouter price updates, rejecting >50% anomalous jumps."""
    updated = json.loads(json.dumps(data))
    notes: list[str] = []
    changed = False

    for api in updated.get("llm_apis", []):
        or_id = api.get("openrouter_id")
        if not or_id or or_id not in or_models:
            continue
        pricing = or_models[or_id].get("pricing") or {}
        try:
            prompt_per_tok = float(pricing.get("prompt", 0))
            comp_per_tok = float(pricing.get("completion", 0))
        except (TypeError, ValueError):
            notes.append(f"Skipped {or_id}: non-numeric pricing")
            continue

        new_in = round(prompt_per_tok * 1_000_000, 4)
        new_out = round(comp_per_tok * 1_000_000, 4)

        if new_in <= 0 or new_out <= 0:
            continue

        if is_anomalous_jump(api["input_per_1m"], new_in):
            notes.append(
                f"Rejected anomalous input jump for {or_id}: {api['input_per_1m']} -> {new_in}"
            )
            continue
        if is_anomalous_jump(api["output_per_1m"], new_out):
            notes.append(
                f"Rejected anomalous output jump for {or_id}: {api['output_per_1m']} -> {new_out}"
            )
            continue

        old_in = float(api["input_per_1m"])
        old_cached = float(api.get("cached_input_per_1m", old_in))
        raw_cache_read = pricing.get("input_cache_read")
        new_cached: float | None = None
        if raw_cache_read is not None:
            try:
                cand_cached = round(float(raw_cache_read) * 1_000_000, 4)
                if 0.0 <= cand_cached <= new_in:
                    new_cached = cand_cached
            except (TypeError, ValueError):
                new_cached = None

        if new_cached is None:
            if new_in != old_in:
                ratio = (old_cached / old_in) if old_in > 0 else 1.0
                new_cached = round(min(new_in, max(0.0, new_in * ratio)), 4)
            else:
                new_cached = min(new_in, old_cached)

        if (
            new_in != api["input_per_1m"]
            or new_out != api["output_per_1m"]
            or new_cached != api.get("cached_input_per_1m")
        ):
            api["input_per_1m"] = new_in
            api["output_per_1m"] = new_out
            api["cached_input_per_1m"] = new_cached
            changed = True
            notes.append(
                f"Updated {or_id}: in=${new_in}/1M, out=${new_out}/1M, cached_in=${new_cached}/1M"
            )

    if changed:
        updated["updated_utc"] = datetime.now(UTC).strftime("%Y-%m-%dT%H:%M:%SZ")
        updated["source"] = "ComputeLedger Verified Baseline + OpenRouter API"

    return updated, notes


def fetch_vastai_gpus(timeout: int = 10) -> dict[str, float]:
    """Fetch live single-GPU rentable hourly rates (25th percentile) from Vast.ai."""
    rates: dict[str, float] = {}
    for label, (gpu_names, min_ram_mb) in VASTAI_GPU_SPECS.items():
        query = json.dumps(
            {
                "rentable": {"eq": True},
                "num_gpus": {"eq": 1},
                "gpu_name": {"in": gpu_names},
                "order": [["dph_total", "asc"]],
            }
        )
        url = f"{VASTAI_BUNDLES_URL}?q={urllib.parse.quote(query)}"
        req = urllib.request.Request(
            url,
            headers={"User-Agent": "ComputeLedger-Updater/1.0"},
        )
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            payload = json.loads(resp.read().decode("utf-8"))
        offers = payload.get("offers", [])
        prices = sorted(
            float(o["dph_total"])
            for o in offers
            if isinstance(o, dict)
            and o.get("num_gpus") == 1
            and (o.get("gpu_ram") or 0) >= min_ram_mb
            and isinstance(o.get("dph_total"), (int, float))
            and 0.05 <= float(o["dph_total"]) <= 50.0
        )
        if prices:
            p25 = prices[max(0, len(prices) // 4)]
            rates[label] = round(p25, 2)
    return rates


def apply_vastai_updates(data: dict, vast_rates: dict[str, float]) -> tuple[dict, list[str]]:
    """Apply safe Vast.ai GPU rate updates, rejecting >50% anomalous jumps."""
    updated = json.loads(json.dumps(data))
    notes: list[str] = []
    changed = False

    for gpu in updated.get("cloud_gpus", []):
        if gpu.get("provider") != "Vast.ai":
            continue
        label = gpu.get("gpu")
        if label not in vast_rates:
            continue
        new_rate = vast_rates[label]
        old_rate = gpu["hourly_usd"]
        if is_anomalous_jump(old_rate, new_rate):
            notes.append(
                f"Rejected anomalous Vast.ai jump for {label}: {old_rate} -> {new_rate}"
            )
            continue
        if new_rate != old_rate:
            gpu["hourly_usd"] = new_rate
            changed = True
            notes.append(f"Updated Vast.ai {label}: ${old_rate:.2f}/hr -> ${new_rate:.2f}/hr")

    if changed:
        updated["updated_utc"] = datetime.now(UTC).strftime("%Y-%m-%dT%H:%M:%SZ")
        src = updated.get("source", "")
        if "OpenRouter" in src:
            updated["source"] = "ComputeLedger Verified Baseline + OpenRouter + Vast.ai Live"
        else:
            updated["source"] = "ComputeLedger Verified Baseline + Vast.ai Live"

    return updated, notes


def run_update(pricing_path: Path, offline: bool = False, dry_run: bool = False) -> int:
    """Load, optionally fetch live pricing, validate, and write pricing.json."""
    if not pricing_path.exists():
        print(f"ERROR: {pricing_path} does not exist", file=sys.stderr)
        return 1

    original_text = pricing_path.read_text(encoding="utf-8")
    current_data = json.loads(original_text)
    errors = validate_pricing_schema(current_data)
    if errors:
        print(f"ERROR: Existing pricing.json invalid: {errors}", file=sys.stderr)
        return 1

    new_data = current_data
    notes: list[str] = []

    if not offline:
        try:
            or_models = fetch_openrouter_models()
            new_data, or_notes = apply_openrouter_updates(new_data, or_models)
            notes.extend(or_notes)
        except (urllib.error.URLError, TimeoutError, ValueError, json.JSONDecodeError) as exc:
            notes.append(f"OpenRouter live fetch fallback to baseline ({exc})")

        try:
            vast_rates = fetch_vastai_gpus()
            new_data, vast_notes = apply_vastai_updates(new_data, vast_rates)
            notes.extend(vast_notes)
        except (urllib.error.URLError, TimeoutError, ValueError, json.JSONDecodeError) as exc:
            notes.append(f"Vast.ai live fetch fallback to baseline ({exc})")

    post_errors = validate_pricing_schema(new_data)
    if post_errors:
        print(f"ERROR: Post-update validation failed, keeping baseline: {post_errors}", file=sys.stderr)
        return 1

    for note in notes:
        print(note)

    if not dry_run and new_data != current_data:
        pricing_path.write_text(json.dumps(new_data, indent=2) + "\n", encoding="utf-8")
        print(f"Wrote updated pricing to {pricing_path}")
    else:
        print("Pricing verified cleanly (no changes needed).")

    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description="Validate and update ComputeLedger pricing.json")
    parser.add_argument(
        "--pricing-file",
        type=Path,
        default=Path(__file__).resolve().parent.parent / "data" / "pricing.json",
    )
    parser.add_argument("--offline", action="store_true", help="Skip live network fetch")
    parser.add_argument("--dry-run", action="store_true", help="Validate without writing")
    args = parser.parse_args()
    return run_update(args.pricing_file, offline=args.offline, dry_run=args.dry_run)


if __name__ == "__main__":
    raise SystemExit(main())
