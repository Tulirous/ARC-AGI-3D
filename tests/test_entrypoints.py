import importlib.util
from pathlib import Path
import unittest

ROOT=Path(__file__).resolve().parents[1]


def script(name):
    spec=importlib.util.spec_from_file_location(name,ROOT/'scripts'/f'{name}.py')
    module=importlib.util.module_from_spec(spec);spec.loader.exec_module(module)
    return module


class Entrypoints(unittest.TestCase):
    def test_all_example_configs_use_public_tasks(self):
        import json
        evaluate = script("evaluate")
        folder = ROOT / "env_cfg/eval"
        for track in ("g1-f", "mini2-sdk", "quanta-x1"):
            config = json.loads((folder / f"{track}-independent.json").read_text())
            plan, _ = evaluate.plan(config)
            self.assertEqual(plan["split"], "public-even-v1")
            self.assertEqual(plan["execution_stages"], 48)
            self.assertEqual({j["track"] for j in plan["jobs"]}, {track})
            self.assertEqual({j["task_id"][:4] for j in plan["jobs"]},
                             {"RF02", "RF04", "RF06", "RF08", "RF10", "RF12"})
            with self.assertRaises(ValueError):
                evaluate.plan(dict(config, mode="episode", task="RF03-L1"))
            with self.assertRaises(ValueError):
                evaluate.plan(dict(config, split="paper-history"))
        single = json.loads((folder / "mini2-xpl-single.json").read_text())
        self.assertEqual(evaluate.plan(single)[0]["execution_stages"], 1)
        with self.assertRaises(ValueError):
            evaluate.plan(dict(single, track="quanta-x1"))

    def test_reserved_cli_selection_stops_before_policy_or_network(self):
        import contextlib
        import io
        from unittest.mock import patch
        from arc_agi3d.cli import main
        args = ["run", "--track", "quanta-x1", "--task", "RF01-L1", "--model", "idle",
                "--model-revision", "fixture", "--output", "unused", "--policy", "unavailable:create"]
        stderr = io.StringIO()
        with patch("arc_agi3d.cli.load_policy", side_effect=AssertionError), \
                patch("arc_agi3d.cli.ArcClient", side_effect=AssertionError), contextlib.redirect_stderr(stderr):
            self.assertEqual(main(args), 2)
        self.assertIn("reserved", stderr.getvalue())

    def test_cli_marks_historical_plan_separately(self):
        import contextlib
        import io
        import json
        from arc_agi3d.cli import main
        for args, expected in (([], ("public-even-v1", 48, 48)),
                               (["--paper-transfer"], ("paper-history", 144, 120))):
            output = io.StringIO()
            with contextlib.redirect_stdout(output):
                self.assertEqual(main(["matrix", "--track", "g1-f", *args]), 0)
            result = json.loads(output.getvalue())
            self.assertEqual((result["split"], result["execution_stages"], result["scoring_units"]), expected)

    def test_dry_plan_keeps_all_conditions_and_rejects_private_override(self):
        import json
        evaluate=script('evaluate')
        config=json.loads((ROOT/'env_cfg/eval/mini2-sdk-independent.json').read_text())
        result,args=evaluate.plan(config)
        self.assertEqual(result['execution_stages'],48)
        self.assertEqual({job['condition'] for job in result['jobs']},{'standard','abstract'})
        config['world']={'injected':True}
        with self.assertRaises(ValueError):evaluate.plan(config)
        config.pop('world');config['condition']='standard'
        with self.assertRaises(ValueError):evaluate.plan(config)

    def test_plan_validates_either_policy_before_echoing_it(self):
        import json
        evaluate = script('evaluate')
        config = json.loads((ROOT/'env_cfg/eval/mini2-sdk-independent.json').read_text())
        for change in (dict(xpl_url=""), dict(policy={}), dict(policy="mod"),
                       dict(endpoint="https://example.org/?key=redacted")):
            with self.subTest(change=change), self.assertRaises(ValueError):
                evaluate.plan({**config, **change})
        del config["policy"]
        for url in ("ws://user:password@localhost", "wss://example.org/?token=value"):
            with self.assertRaises(ValueError):
                evaluate.plan(dict(config, xpl_url=url))

    def test_health_claim_cannot_certify_a_build(self):
        import contextlib
        import io
        import json
        from unittest.mock import patch
        from arc_agi3d.cli import main
        output = io.StringIO()
        with patch("arc_agi3d.cli.ArcClient.health", return_value={"release_ready": True}), \
                contextlib.redirect_stdout(output):
            self.assertEqual(main(["doctor", "--endpoint", "http://localhost"]), 0)
        status = json.loads(output.getvalue())
        self.assertIs(status["runtime_reports_ready"], True)
        self.assertIs(status["runtime_verified"], False)

    def test_runtime_cannot_launch_unpublished_or_mutable_images(self):
        runtime=script('runtime')
        manifest={'schema':'arc-runtime-download-v1','status':'preparing','platform':'linux/amd64','image':None}
        with self.assertRaises(ValueError):runtime.command(manifest,'start')
        manifest.update(status='published',image='ghcr.io/example/arc:latest')
        with self.assertRaises(ValueError):runtime.command(manifest,'start')
        manifest['image']='ghcr.io/example/arc@sha256:'+'1'*64
        cmd=runtime.command(manifest,'start')
        self.assertIn('127.0.0.1:4460:4460',cmd)
        self.assertNotIn('/var/run/docker.sock',' '.join(cmd))
        self.assertNotIn('--privileged',cmd)


if __name__=='__main__':unittest.main()
