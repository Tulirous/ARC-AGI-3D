import importlib.util
from pathlib import Path
import unittest

ROOT=Path(__file__).resolve().parents[1]


def script(name):
    spec=importlib.util.spec_from_file_location(name,ROOT/'scripts'/f'{name}.py')
    module=importlib.util.module_from_spec(spec);spec.loader.exec_module(module)
    return module


class Entrypoints(unittest.TestCase):
    def test_dry_plan_keeps_all_conditions_and_rejects_private_override(self):
        import json
        evaluate=script('evaluate')
        config=json.loads((ROOT/'env_cfg/eval/mini2-sdk-independent.json').read_text())
        result,args=evaluate.plan(config)
        self.assertEqual(result['execution_stages'],96)
        self.assertEqual({job['condition'] for job in result['jobs']},{'standard','abstract'})
        config['world']={'injected':True}
        with self.assertRaises(ValueError):evaluate.plan(config)
        config.pop('world');config['condition']='standard'
        with self.assertRaises(ValueError):evaluate.plan(config)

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
