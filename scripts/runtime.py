"""Pull/start only a reviewed, digest-pinned ARC runtime from its release manifest."""
import argparse
import json
from pathlib import Path
import re
import subprocess


def command(manifest,action,port=4460):
    if manifest.get('schema')!='arc-runtime-download-v1' or manifest.get('status')!='published':
        raise ValueError('Runtime is not published. SDK installation does not require Docker.')
    image=manifest.get('image','')
    if not isinstance(image,str) or not re.fullmatch(r'ghcr\.io/[a-z0-9_.-]+/[a-z0-9_.-]+@sha256:[a-f0-9]{64}',image):
        raise ValueError('A digest-pinned GHCR image is required')
    if manifest.get('platform')!='linux/amd64':
        raise ValueError('Unsupported runtime platform')
    if type(port) is not int or not 1024<=port<=65535:
        raise ValueError('Choose a local port from 1024 to 65535')
    if action=='pull':return ['docker','pull','--platform','linux/amd64',image]
    # Evidence persists in a dedicated named volume; simulator has no policy
    # credentials, Docker socket or host source directory mounted into it.
    return ['docker','run','--rm','--init','--platform','linux/amd64',
            '-p',f'127.0.0.1:{port}:4460','--mount','type=volume,source=arc-evidence,target=/var/lib/arc',
            image,'serve','--config','/opt/arc/gateway-config.json','--bind','0.0.0.0','--port','4460']


def main():
    p=argparse.ArgumentParser()
    p.add_argument('action',choices=['pull','start'])
    p.add_argument('--manifest',type=Path,default=Path(__file__).resolve().parents[1]/'runtime/release.json')
    p.add_argument('--port',type=int,default=4460)
    p.add_argument('--dry-run',action='store_true')
    args=p.parse_args()
    try:cmd=command(json.loads(args.manifest.read_text()),args.action,args.port)
    except ValueError as exc:p.exit(2,str(exc)+'\n')
    if args.dry_run:print(json.dumps(cmd));return 0
    return subprocess.call(cmd)


if __name__=='__main__':raise SystemExit(main())
