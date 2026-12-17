"""Check GitHub language selection without accessing the network."""
import os
from pathlib import Path
import re
import unittest
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[1]
PAGES = [ROOT / path for path in ("README.md", "runtime/renderer/README.md", "site/assets/README.md")]
PAGES.extend(p for p in (ROOT / "docs").glob("*.md") if not p.name.endswith(".zh-CN.md"))


class LanguageTests(unittest.TestCase):
    def test_document_pairs(self):
        for en in PAGES:
            zh = en.with_suffix(".zh-CN.md")
            with self.subTest(page=en.name, directory=en.parent.name):
                self.assertTrue(zh.is_file())
                for page, target, label, icon in (
                    (en, zh, "中文", "zh-CN.svg"), (zh, en, "English", "en.svg")
                ):
                    text = page.read_text(encoding="utf-8")
                    asset = ROOT / "docs/assets" / icon
                    self.assertTrue(asset.is_file())
                    src = Path(os.path.relpath(asset, page.parent)).as_posix()
                    button = f"[![{label}]({src})]({target.name})"
                    self.assertIn(button, text.splitlines()[:5])
                    body = text.replace(button, "")
                    if page == en:
                        self.assertNotRegex(body, r"[\u3400-\u9fff]")
                    else:
                        self.assertRegex(body, r"[\u3400-\u9fff]")
                    for href in re.findall(r"\]\(([^)]+)\)", body):
                        url = urlsplit(href)
                        if not url.scheme and url.path:
                            self.assertTrue((page.parent / url.path).exists(), href)
                        if url.path.endswith(".md"):
                            self.assertEqual(url.path.endswith(".zh-CN.md"), page == zh, href)
                blocks = r"```[\s\S]*?```"
                self.assertEqual(re.findall(blocks, en.read_text(encoding="utf-8")),
                                 re.findall(blocks, zh.read_text(encoding="utf-8")))

    def test_issue_language_switches(self):
        for kind in ("bug", "evaluation"):
            for suffix, other in (("", "-zh"), ("-zh", "")):
                name = f"{kind}{suffix}.yml"
                form = (ROOT / ".github/ISSUE_TEMPLATE" / name).read_text(encoding="utf-8")
                self.assertIn(f"issues/new?template={kind}{other}.yml", form)
                if not suffix:
                    self.assertNotRegex(form.replace("[中文]", ""), r"[\u3400-\u9fff]")
                if kind == "evaluation":
                    lang = ".zh-CN" if suffix else ""
                    for src in ("README", "docs/submissions"):
                        doc = (ROOT / f"{src}{lang}.md").read_text(encoding="utf-8")
                        self.assertIn(f"issues/new?template={name}", doc)
