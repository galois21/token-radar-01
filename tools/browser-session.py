"""Small local wrapper around an already-installed Playwright CLI; never installs packages."""
from pathlib import Path
import json
import os
import subprocess
import sys

root = Path(__file__).resolve().parents[1]
configured = os.environ.get('RADAR_PLAYWRIGHT_CLI')
candidates = [Path(configured)] if configured else sorted((Path.home() / '.npm/_npx').glob('*/node_modules/@playwright/cli/playwright-cli.js'))
if not candidates:
    raise SystemExit('An existing Playwright CLI is required; set RADAR_PLAYWRIGHT_CLI to its path.')
command = ['node', str(candidates[0]), '-s=' + os.environ.get('RADAR_BROWSER_SESSION', 'token-radar-v2'), *sys.argv[1:]]
result = subprocess.run(command, cwd=root, capture_output=True, text=True, timeout=60)
output = result.stdout + result.stderr
print(output, end='')
log = root / 'verification/browser-session.log'
log.parent.mkdir(exist_ok=True)
with log.open('a') as stream:
    stream.write('\nCOMMAND ' + json.dumps(sys.argv[1:]) + '\n' + output)
if result.returncode or '### Error' in output:
    raise SystemExit(result.returncode or 1)
