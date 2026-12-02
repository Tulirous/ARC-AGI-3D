"""Config-driven ARC evaluation; dry-run never loads a policy or contacts a runtime."""
import argparse
import json
from pathlib import Path

from arc_agi3d.client import validate_config
from arc_agi3d.protocol import matrix


def plan(config):
    allowed = {'schema','mode','track','task','condition','seed','max_calls','endpoint',
               'policy','xpl_url','model','model_revision','output'}
    if not isinstance(config,dict) or set(config)-allowed or config.get('schema')!='arc-eval-config-v1':
        raise ValueError('Invalid evaluation config schema or unknown field')
    mode=config.get('mode')
    if mode not in {'episode','independent-suite'}:
        raise ValueError('mode must be episode or independent-suite; paper transfer is separate')
    if type(config.get('max_calls')) is not int or config['max_calls']<1:
        raise ValueError('max_calls must be positive')
    if bool(config.get('policy'))==bool(config.get('xpl_url')):
        raise ValueError('Specify exactly one policy or xpl_url')
    for key in ('endpoint','model','model_revision','output'):
        if not isinstance(config.get(key),str) or not config[key].strip():
            raise ValueError('Missing '+key)
    if config.get('xpl_url') and config.get('track')!='mini2-sdk':
        raise ValueError('XPolicyLab requires the Mini2 track')
    task=config.get('task','RF01-L1');condition=config.get('condition','standard')
    validate_config(config.get('track'),task,condition,config.get('seed'))
    if mode=='independent-suite' and {'task','condition'}.intersection(config):
        raise ValueError('An independent suite always runs every task and both conditions')
    jobs=matrix(config['track'],config['seed']) if mode=='independent-suite' else [
        dict(track=config['track'],task_id=task,condition=condition,seed=config['seed'])]
    args=['suite' if mode=='independent-suite' else 'run']
    for key in ('endpoint','track','seed','max_calls','model','model_revision','output','policy','xpl_url'):
        if config.get(key) is not None:
            args.extend(['--'+key.replace('_','-'),str(config[key])])
    if mode=='episode':args.extend(['--task',task,'--condition',condition])
    return {'jobs':jobs,'execution_stages':len(jobs),'command':['arc-eval',*args]},args


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--config',required=True,type=Path)
    parser.add_argument('--dry-run',action='store_true')
    args=parser.parse_args()
    result,command=plan(json.loads(args.config.read_text()))
    if args.dry_run:
        print(json.dumps(result,indent=2))
        return 0
    from arc_agi3d.cli import main as evaluate
    return evaluate(command)


if __name__=='__main__':raise SystemExit(main())
