"""Run this local entry twice under the competition's published Docker limits."""
from pathlib import Path
import hashlib
import json
import shutil
import subprocess
import time
import uuid

ROOT = Path(__file__).resolve().parents[1]
IMAGE = 'node@sha256:de170b39439eb0e5a3444ad7d60b015614a381e10fecae2e30ec9e735122f38d'
EVIDENCE = ROOT / 'verification'
BOT = EVIDENCE / 'bot'

def tree_manifest(directory):
    return [dict(path=p.relative_to(directory).as_posix(), size=p.stat().st_size,
                 sha256=hashlib.sha256(p.read_bytes()).hexdigest())
            for p in sorted(directory.rglob('*')) if p.is_file()]

cleanup_records = []

def reset_owned_directory(path):
    # rmtree on the host cannot unlink files inside uid-65534-owned 0755 folders.
    # Retry only our two output mounts, using their producer's uid, without sudo.
    if path.is_symlink():
        raise ValueError(f'Refusing to reset a symlink: {path}')
    if path.exists():
        try:
            shutil.rmtree(path)
        except PermissionError:
            if path not in (ROOT / 'out', EVIDENCE / 'run2'):
                raise
            command = [
                'docker', 'run', '--rm', '--pull', 'never', '--network', 'none',
                '--read-only', '--cap-drop', 'ALL', '--security-opt', 'no-new-privileges',
                '--user', '65534:65534', '--memory', '128m', '--cpus', '1', '--pids-limit', '32',
                '-v', str(path) + ':/output', '--entrypoint', 'node', IMAGE, '-e',
                "const fs=require('node:fs'); for(const name of fs.readdirSync('/output')) fs.rmSync('/output/'+name,{recursive:true,force:true});",
            ]
            subprocess.run(command, check=True, capture_output=True, text=True, timeout=30)
            shutil.rmtree(path)
            cleanup_records.append({'path': str(path.relative_to(ROOT)), 'user': '65534:65534', 'network': 'none'})
            print('recovered uid-65534 output cleanup:', path.relative_to(ROOT), flush=True)
    path.mkdir(parents=True, mode=0o755)

EVIDENCE.mkdir(exist_ok=True)
# An interrupted or failed rerun must never leave an old PASS report looking current.
(EVIDENCE / 'sandbox.json').unlink(missing_ok=True)
(EVIDENCE / 'output-sha256.txt').unlink(missing_ok=True)
reset_owned_directory(BOT)
for name in ['main.ts', 'LICENSE', 'lib', 'vendor', 'dashboard', 'screenshots']:
    source = ROOT / name
    if source.is_dir():
        shutil.copytree(source, BOT / name)
    else:
        shutil.copyfile(source, BOT / name)
for path in [BOT, *BOT.rglob('*')]:
    path.chmod(0o755 if path.is_dir() else 0o644)

records = []
for number, destination in [(1, ROOT / 'out'), (2, EVIDENCE / 'run2')]:
    reset_owned_directory(destination)
    destination.chmod(0o777)  # The grader likewise makes each fresh output writable to uid 65534.
    name = 'token-radar-local-' + uuid.uuid4().hex[:12]
    command = [
        'docker', 'run', '--pull', 'never', '--name', name,
        '--network', 'none', '--cap-drop', 'ALL', '--security-opt', 'no-new-privileges',
        '--read-only', '--tmpfs', '/tmp:rw,size=256m', '--user', '65534:65534',
        '--memory', '1024m', '--memory-swap', '1024m', '--cpus', '1', '--pids-limit', '64',
        '-e', 'TZ=UTC', '-e', 'PYTHONHASHSEED=0', '-e', 'LANG=C.UTF-8',
        '-e', 'MAKEFUN_BOT_DIR=/bot', '-e', 'MAKEFUN_INPUT_DIR=/input', '-e', 'MAKEFUN_OUTPUT_DIR=/output',
        '-v', str(BOT) + ':/bot:ro', '-v', str(ROOT / 'kit/input') + ':/input:ro',
        '-v', str(destination) + ':/output', '--entrypoint', 'node', IMAGE, '/bot/main.ts',
    ]
    started = time.perf_counter()
    try:
        result = subprocess.run(command, capture_output=True, text=True, timeout=120)
        elapsed = time.perf_counter() - started
        inspect = json.loads(subprocess.check_output(['docker', 'inspect', name]))[0]
        host = inspect['HostConfig']
        assert host['NetworkMode'] == 'none'
        assert host['Memory'] == 1024 * 1024 * 1024 and host['MemorySwap'] == host['Memory']
        assert host['NanoCpus'] == 1_000_000_000 and host['PidsLimit'] == 64
        assert host['ReadonlyRootfs'] and inspect['Config']['User'] == '65534:65534'
        assert result.returncode == 0, result.stderr
        assert not inspect['State']['OOMKilled']
        assert elapsed < 120
        record = {
            'run': number, 'wall_seconds_including_docker_startup': round(elapsed, 6),
            'exit_code': result.returncode, 'stdout': result.stdout, 'stderr': result.stderr,
            'limits': {k: host[k] for k in ['NetworkMode', 'Memory', 'MemorySwap', 'NanoCpus', 'PidsLimit', 'ReadonlyRootfs', 'CapDrop', 'SecurityOpt', 'Tmpfs']},
            'user': inspect['Config']['User'], 'entrypoint': inspect['Config']['Entrypoint'],
            'command': inspect['Config']['Cmd'], 'oom_killed': inspect['State']['OOMKilled'],
            'mounts': [{k: m[k] for k in ['Source', 'Destination', 'RW']} for m in inspect['Mounts']],
            'files': tree_manifest(destination),
        }
        records.append(record)
        print('run', number, 'completed in', record['wall_seconds_including_docker_startup'], 'seconds', flush=True)
    finally:
        subprocess.run(['docker', 'rm', '-f', name], capture_output=True)

assert records[0]['files'] == records[1]['files'], 'Output filenames, sizes or SHA-256 differ'
fingerprint = hashlib.sha256(json.dumps(records[0]['files'], sort_keys=True, separators=(',', ':')).encode()).hexdigest()
report = {
    'pass': True, 'network': 'none', 'deadline_seconds': 120, 'image': IMAGE,
    'entry_source_files': tree_manifest(BOT), 'output_files_identical': True,
    'output_manifest_sha256': fingerprint, 'directory_cleanup_recoveries': cleanup_records, 'runs': records,
}
(EVIDENCE / 'sandbox.json').write_text(json.dumps(report, indent=2) + '\n')
(EVIDENCE / 'output-sha256.txt').write_text(''.join(f"{f['sha256']}  {f['path']}\n" for f in records[0]['files']))
print('PASS: every output file is byte-identical across both offline sandbox runs.')
