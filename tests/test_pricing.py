import json
from pathlib import Path
import sys
import unittest
import zipfile

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))

from update_pricing import (  # noqa: E402
    apply_openrouter_updates,
    apply_vastai_updates,
    is_anomalous_jump,
    validate_pricing_schema,
)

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
            "anthropic/claude-sonnet-5.5": {"pricing": {"prompt": "0.000050", "completion": "0.000015"}},  # $50/1M -> reject
            "deepseek/deepseek-v4-pro": {"pricing": {"prompt": "0.00000095", "completion": "0.0000016"}},  # +6.7%/+6.2% -> accept
        }
        updated, notes = apply_openrouter_updates(baseline, mock_or)
        sonnet = next(m for m in updated["llm_apis"] if m["id"] == "claude-sonnet-5.5")
        deepseek = next(m for m in updated["llm_apis"] if m["id"] == "deepseek-v4-pro")
        self.assertEqual(sonnet["input_per_1m"], 2.0)
        self.assertEqual(deepseek["input_per_1m"], 0.95)
        self.assertTrue(any("Rejected anomalous" in n for n in notes))

        vast_updated, vast_notes = apply_vastai_updates(baseline, {"RTX 3090 24GB": 9.99})
        rtx3090 = next(g for g in vast_updated["cloud_gpus"] if g["provider"] == "Vast.ai" and g["gpu"] == "RTX 3090 24GB")
        self.assertNotEqual(rtx3090["hourly_usd"], 9.99)
        self.assertTrue(any("Rejected anomalous Vast.ai jump" in n for n in vast_notes))

    def test_no_anti_ai_footprint_chars(self):
        files_to_check = [
            ROOT / "index.html",
            ROOT / "styles.css",
            ROOT / "app.js",
            ROOT / "README.md",
            ROOT / "robots.txt",
            ROOT / "sitemap.xml",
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
        self.assertIn("sponsored noopener noreferrer", app_js)
        self.assertIn("noopener noreferrer", app_js)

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

    def test_no_lambda_modal_affiliate_hijack(self):
        data = json.loads((ROOT / "data" / "pricing.json").read_text(encoding="utf-8"))
        for gpu in data["cloud_gpus"]:
            if gpu["provider"] == "Lambda":
                self.assertFalse(gpu.get("is_affiliate"), f"Lambda must not be affiliate: {gpu}")
                self.assertIsNone(gpu.get("affiliate_key"), f"Lambda must not have affiliate_key: {gpu}")
                self.assertEqual(gpu.get("url"), "https://lambdalabs.com/service/gpu-cloud")
                self.assertEqual(gpu.get("cta_label"), "Visit Lambda")
            elif gpu["provider"] == "Modal":
                self.assertFalse(gpu.get("is_affiliate"), f"Modal must not be affiliate: {gpu}")
                self.assertIsNone(gpu.get("affiliate_key"), f"Modal must not have affiliate_key: {gpu}")
                self.assertEqual(gpu.get("url"), "https://modal.com/pricing")
                self.assertEqual(gpu.get("cta_label"), "Visit Modal")
            else:
                self.assertTrue(gpu.get("is_affiliate"), f"Expected affiliate flag on {gpu['provider']}")
                self.assertIn(gpu.get("affiliate_key"), ("vastai", "vultr", "runpod"))

    def test_no_fake_email_form_and_pwyw_copy(self):
        index_html = (ROOT / "index.html").read_text(encoding="utf-8")
        app_js = (ROOT / "app.js").read_text(encoding="utf-8")
        kit_readme = (ROOT / "kit" / "ai-api-cost-killer-kit" / "README.md").read_text(encoding="utf-8")
        docs_to_check = [index_html, kit_readme]
        launch_posts_path = ROOT / "docs" / "launch_posts.md"
        if launch_posts_path.exists():
            docs_to_check.append(launch_posts_path.read_text(encoding="utf-8"))

        for forbidden in ("alert-form", "alert-email", "cl_alert_email", "Weekly GPU &amp; API Price Drop Alerts"):
            self.assertNotIn(forbidden, index_html)
            self.assertNotIn(forbidden, app_js)

        for doc in docs_to_check:
            self.assertNotIn("($9", doc)
            self.assertIn("$0+", doc)

    def test_seo_files_valid(self):
        robots = (ROOT / "robots.txt").read_text(encoding="utf-8")
        sitemap = (ROOT / "sitemap.xml").read_text(encoding="utf-8")
        index_html = (ROOT / "index.html").read_text(encoding="utf-8")

        self.assertIn("Sitemap: https://computeledger.pages.dev/sitemap.xml", robots)
        self.assertIn("<loc>https://computeledger.pages.dev/</loc>", sitemap)
        self.assertIn('<link rel="canonical" href="https://computeledger.pages.dev/">', index_html)
        self.assertIn('property="og:title"', index_html)


if __name__ == "__main__":
    unittest.main()
