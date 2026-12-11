import base64
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path
import tempfile
import threading
import unittest
import zipfile
from unittest.mock import patch

from arc_agi3d import ArcClient, ArcError
from arc_agi3d.client import validate_config
from arc_agi3d.protocol import matrix
from arc_agi3d.runner import package_submission, run_episode, run_suite
from arc_agi3d.xpolicylab import JOINTS, XPolicyLabPolicy, action_from_xpl, observation_to_xpl


def action():
    return {f"{side}_{part}_joint_state": ([.1]*6 if part == "arm" else [.3])
            for side in ("left", "right") for part in ("arm", "ee")}


def observation():
    return {"track":"mini2-sdk", "status":"running", "instruction":"The abstract instruction only.",
            "proprioception":{"joint_positions":{f"{side}_{joint}":.1 for side in ("left","right") for joint in JOINTS},
                               "gripper_positions":{"left":.3,"right":.3}, "lift_position":.2},
            "images":{},
            "world":{"must":"never be forwarded"}, "extra_info":{"detailed_instruction":"private"}}


class AdapterTests(unittest.TestCase):
    def test_units_and_joint_order(self):
        a=action();a["left_arm_joint_state"]=[.1,.2,.3,.4,.5,.6]
        converted=action_from_xpl(a)
        self.assertEqual(converted["joint_positions"]["left_wrist_roll"],.6)
        self.assertEqual(converted["gripper_positions"]["left"],.3)
        self.assertEqual(converted["base_velocity"],{"x":0.,"y":0.,"yaw":0.})

    def test_extensions(self):
        a=action();a.update(arc_base_velocity=[.2,-.1,.5],arc_lift_position=[.4])
        converted=action_from_xpl(a)
        self.assertEqual(converted["lift_position"],.4)
        self.assertEqual(converted["base_velocity"]["y"],-.1)

    def test_reject_unsafe_actions(self):
        for mutate in (lambda a:a.update(arc_base_velocity=[.5,.5,0]),
                       lambda a:a.update(left_ee_joint_state=[1.2]),
                       lambda a:a.update(left_arm_joint_state=[0]*5),
                       lambda a:a.update(right_arm_joint_state=[float("nan")]*6),
                       lambda a:a.update(arc_lift_position=[True]),
                       lambda a:a.update(teleport=[0,0,0])):
            a=action();mutate(a)
            with self.assertRaises(ValueError):action_from_xpl(a)

    def test_no_hidden_observation_or_extra_instruction(self):
        obs=observation_to_xpl(observation())
        self.assertNotIn("world",obs)
        self.assertNotIn("extra_info",obs)
        self.assertEqual(obs["instruction"],"The abstract instruction only.")
        self.assertEqual(obs["vision"],{})

    def test_entire_chunk_is_validated(self):
        class PolicyClient:
            def call(self,func_name,obs=None):
                if func_name=="get_action":return [action(),{"bad":1}]
        policy=XPolicyLabPolicy("unused",evaluation_id="e",trial_id="t",client=PolicyClient())
        with self.assertRaises(ValueError):policy.act(observation())


class MatrixTests(unittest.TestCase):
    def test_paper_denominators(self):
        jobs=matrix("g1-f",transfer=True)
        self.assertEqual(len(jobs),144)
        self.assertEqual(sum(j["scored"] for j in jobs),120)
        self.assertEqual(sum(j["kind"]=="independent" for j in jobs),96)
        self.assertEqual(len({j["chain_id"] for j in jobs if "chain_id" in j}),24)

    def test_mini2_separate_protocol(self):
        self.assertEqual(len(matrix("mini2-sdk")),96)
        with self.assertRaises(ValueError):matrix("mini2-sdk",transfer=True)

    def test_invalid_selection(self):
        for config in (("g1-f","RF13-L1","standard",42),("g1-f","RF01-L1","detailed",42),
                       ("g1-f","RF01-L1","standard",True),("g1-f","../RF01-L1","standard",42)):
            with self.assertRaises(ValueError):validate_config(*config)

    def test_suite_preserves_failure_denominator_and_trial_boundaries(self):
        class Policy:
            def __init__(self):self.trials=[]
            def begin_episode(self,trial):self.trials.append(trial)
        policy=Policy()
        attempts=[]
        def episode(client, policy, **kwargs):
            attempts.append(kwargs)
            policy.begin_episode(kwargs["trial_id"])
            if len(attempts)==2:
                return {"error":"client_call_limit","result":{"status":"running","success":False}}
            return {"error":None,"result":{"status":"success","success":True}}
        with tempfile.TemporaryDirectory() as directory, patch("arc_agi3d.runner.run_episode",episode):
            result=run_suite(None,policy,track="mini2-sdk",seed=42,output=Path(directory)/"suite")
            self.assertEqual((result["attempted"],result["successes"],result["incomplete"]),(96,95,1))
            self.assertFalse(result["complete"])
            self.assertEqual(len(set(policy.trials)),96)
            self.assertEqual(len({str(a["output"]) for a in attempts}),96)
            self.assertEqual(result["records"][1]["error"],"client_call_limit")


class TransportTests(unittest.TestCase):
    def setUp(self):
        parent=self;self.requests=[]
        class Handler(BaseHTTPRequestHandler):
            def log_message(self,*args):pass
            def do_GET(self):self.reply({"release_ready":False})
            def do_POST(self):
                payload=json.loads(self.rfile.read(int(self.headers["Content-Length"])))
                parent.requests.append((self.path,payload,self.headers.get("Authorization")))
                if self.path.endswith("/episodes"):
                    self.reply({"episode_id":"test","control_token":"private-token","manifest":{"build":"fixture"},"observation":{"track":"g1-f","status":"running"}})
                elif self.path.endswith("/actions"):
                    self.reply({"observation":{"track":"g1-f","status":"success"}})
                else:self.reply({"result":{"status":"success","success":True}})
            def reply(self,payload):
                raw=json.dumps(payload).encode();self.send_response(200);self.send_header("Content-Length",str(len(raw)));self.end_headers();self.wfile.write(raw)
        self.server=ThreadingHTTPServer(("127.0.0.1",0),Handler)
        self.thread=threading.Thread(target=self.server.serve_forever,daemon=True);self.thread.start()
        self.client=ArcClient(f"http://127.0.0.1:{self.server.server_port}")

    def tearDown(self):
        self.server.shutdown();self.server.server_close();self.thread.join()

    def test_lifecycle_and_token_redaction(self):
        episode=self.client.create(track="g1-f",task_id="RF01-L1")
        self.assertNotIn("private-token",repr(episode))
        episode.act([{"type":"wait","s":1}]);self.assertTrue(episode.done)
        episode.close()
        self.assertEqual(self.requests[1][2],"Bearer private-token")
        with self.assertRaises(ArcError):episode.observe()

    def test_run_and_safe_package(self):
        class Policy:
            def reset(self):pass
            def act(self,obs):return [{"type":"wait","s":1}]
        with tempfile.TemporaryDirectory() as directory:
            path=Path(directory)/"run"
            report=run_episode(self.client,Policy(),track="g1-f",task_id="RF01-L1",condition="abstract",seed=42,output=path)
            self.assertEqual(report["verification"],"unverified-local")
            self.assertIsNone(report["error"])
            (path/".env").write_text("DO_NOT_PACKAGE")
            destination=Path(directory)/"submission.zip"
            package_submission(path,destination)
            with zipfile.ZipFile(destination) as archive:
                self.assertEqual(set(archive.namelist()),{"run.json","report.json","trajectory.jsonl","checksums.json"})
                self.assertNotIn(b"private-token",b"".join(archive.read(name) for name in archive.namelist()))

    def test_policy_failure_still_closes(self):
        class Policy:
            def reset(self):raise RuntimeError("secret-provider-key")
        with tempfile.TemporaryDirectory() as directory:
            path=Path(directory)/"run"
            report=run_episode(self.client,Policy(),track="g1-f",task_id="RF01-L1",condition="standard",seed=42,output=path)
            self.assertEqual(report["error"],"RuntimeError")
            self.assertTrue(self.requests[-1][0].endswith("/close"))
            self.assertNotIn("secret-provider-key",(path/"report.json").read_text())
            with self.assertRaises(ValueError):package_submission(path,Path(directory)/"fail.zip")

    def test_remote_http_rejected(self):
        with self.assertRaises(ValueError):ArcClient("http://example.com")
        with self.assertRaises(ValueError):ArcClient("https://user:password@example.com")


if __name__=="__main__":unittest.main()
