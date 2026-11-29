import json
from pathlib import Path
import sys
import unittest
import zipfile

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))

from update_pricing import apply_openrouter_updates, is_anomalous_jump, validate_pricing_schema  # noqa: E402

FORBIDDEN_CHARS = {
    "\u2014": "em-dash",
    "\u2013": "en-dash",
    "\u201c": "left double curly quote",
    "\u201d": "right double curly quote",
    "\u2018": "left single curly quote",
    "\u2019": "right single curly quote",
}

EXPECTED_AFFILIATE_URLS = [
    "https://cloud.vast.ai/?ref_id=885736",
    "https://www.vultr.com/?ref=9938928-9J",
    "https://www.vultr.com/?ref=9938926",
    "https://runpod.io?ref=0byo2nvv",
    "https://datphamtastic0.gumroad.com",
]


class TestComputeLedger(unittest.TestCase):
    def test_pricing_json_schema_and_bounds(self):
        pricing_path = ROOT / "data" / "pricing.json"
        data = json.loads(pricing_path.read_text(encoding="utf-8"))
        errors = validate_pricing_schema(data)
        self.assertEqual(errors, [], f"Schema errors: {errors}")

        sub_ids = {s["id"] for s in data["subscriptions"]}
        self.assertTrue({"claude_pro", "claude_max_100", "claude_max_200", "chatgpt_plus", "cursor_pro"}.issubset(sub_ids))

        providers = {g["provider"] for g in data["cloud_gpus"]}
        self.assertTrue({"Vast.ai", "Vultr", "RunPod", "Lambda", "Modal"}.issubset(providers))

    def test_anomaly_rejection(self):
        self.assertTrue(is_anomalous_jump(3.0, 10.0))
        self.assertTrue(is_anomalous_jump(3.0, 0.5))
        self.assertFalse(is_anomalous_jump(3.0, 3.3))

        baseline = json.loads((ROOT / "data" / "pricing.json").read_text(encoding="utf-8"))
        mock_or = {
            "anthropic/claude-sonnet-4": {"pricing": {"prompt": "0.000050", "completion": "0.000015"}},  # $50/1M -> reject
            "deepseek/deepseek-chat": {"pricing": {"prompt": "0.0000003", "completion": "0.0000012"}},  # +11%/+9% -> accept
        }
        updated, notes = apply_openrouter_updates(baseline, mock_or)
        sonnet = next(m for m in updated["llm_apis"] if m["id"] == "claude-sonnet-4")
        deepseek = next(m for m in updated["llm_apis"] if m["id"] == "deepseek-v3")
        self.assertEqual(sonnet["input_per_1m"], 3.0)
        self.assertEqual(deepseek["input_per_1m"], 0.3)
        self.assertTrue(any("Rejected anomalous" in n for n in notes))

    def test_no_anti_ai_footprint_chars(self):
        files_to_check = [
            ROOT / "index.html",
            ROOT / "styles.css",
            ROOT / "app.js",
            ROOT / "README.md",
            ROOT / "docs" / "launch_posts.md",
            *(ROOT / "kit" / "ai-api-cost-killer-kit").iterdir(),
        ]
        for path in files_to_check:
            if not path.is_file():
                continue
            text = path.read_text(encoding="utf-8")
            for ch, label in FORBIDDEN_CHARS.items():
                self.assertNotIn(ch, text, f"Found {label} in {path}")

    def test_affiliate_urls_and_ftc_compliance(self):
        app_js = (ROOT / "app.js").read_text(encoding="utf-8")
        index_html = (ROOT / "index.html").read_text(encoding="utf-8")

        for url in EXPECTED_AFFILIATE_URLS:
            self.assertIn(url, app_js, f"Missing affiliate URL in app.js: {url}")

        self.assertIn("Some links are affiliate links; if you deploy through them we may earn a commission at no extra cost to you.", index_html)
        self.assertIn('rel="sponsored noopener noreferrer"', index_html)
        self.assertIn('rel="sponsored noopener noreferrer"', app_js)

    def test_kit_zip_integrity(self):
        zip_path = ROOT / "kit" / "ai-api-cost-killer-kit.zip"
        self.assertTrue(zip_path.exists(), "Kit ZIP missing")
        with zipfile.ZipFile(zip_path, "r") as zf:
            self.assertIsNone(zf.testzip())
            names = set(zf.namelist())
            expected = {
                "litellm_cost_router.yaml",
                "prompt_caching_playbook.md",
                "api_vs_subscription_calculator.csv",
                "README.md",
            }
            self.assertEqual(names, expected)

    def test_static_bundle_under_100kb(self):
        total_bytes = sum(
            (ROOT / f).stat().st_size
            for f in ("index.html", "styles.css", "app.js", "data/pricing.json")
        )
        self.assertLess(total_bytes, 100 * 1024, f"Static bundle too large: {total_bytes} bytes")


if __name__ == "__main__":
    unittest.main()
