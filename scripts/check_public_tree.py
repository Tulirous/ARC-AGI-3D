"""Check the tracked public repository boundary, not arbitrary workspace files."""
from pathlib import Path
import re
import subprocess

ROOT=Path(__file__).resolve().parents[1]
ALLOWED={'.github','.gitignore','.gitmodules','CHANGELOG.md','CONTRIBUTING.md','LICENSE','README.md',
         'README.zh-CN.md','docs','env_cfg','examples','policy','protocols','pyproject.toml','runtime',
         'scripts','site','src','submissions','tests','XPolicyLab'}
PRIVATE_SUFFIXES={'.so','.jsc','.onnx','.pt','.ckpt','.safetensors','.hdf5','.zip','.glb','.mjb','.pyc'}
TOKEN=re.compile(rb'-----BEGIN (?:OPENSSH |RSA |EC )?PRIVATE KEY-----|\bgh[pousr]_[A-Za-z0-9]{30,}|\bgithub_pat_[A-Za-z0-9_]{40,}')


def main():
    paths=subprocess.check_output(['git','ls-files','-z'],cwd=ROOT).decode().split('\0')
    failures=[];count=0
    for name in filter(None,paths):
        path=ROOT/name;relative=Path(name)
        if relative.parts[0] not in ALLOWED:failures.append(name+': outside public allowlist')
        if name=='XPolicyLab':continue
        if path.is_symlink():failures.append(name+': symlink');continue
        if path.suffix in PRIVATE_SUFFIXES or any(p.startswith('.env') for p in relative.parts):
            failures.append(name+': runtime/data/credential artifact')
        if not path.is_file():failures.append(name+': tracked file missing');continue
        data=path.read_bytes();count+=1
        if len(data)>3*1024*1024:failures.append(name+': large artifact belongs in release storage')
        if TOKEN.search(data):failures.append(name+': potential credential')
    if failures:raise SystemExit('\n'.join(failures))
    print(f'Public boundary checked: {count} tracked files, upstream Git link kept separate.')


if __name__=='__main__':main()
