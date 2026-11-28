"""Run the existing offline Chrome checks, optionally refreshing the three real screenshots."""
from pathlib import Path
import json
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]
EVIDENCE = ROOT / 'verification'
EVIDENCE.mkdir(exist_ok=True)
args = [arg for arg in sys.argv[1:] if arg != '--capture']
output = (ROOT / (args[0] if args else 'out')).resolve()
page = output / 'dashboard/index.html'
if not page.is_file():
    raise SystemExit(f'Generate the dashboard first: {page}')

def cli(*args):
    result = subprocess.run([sys.executable, str(ROOT / 'tools/browser-session.py'), *args],
                            cwd=ROOT, capture_output=True, text=True, timeout=60)
    if result.returncode:
        raise RuntimeError(result.stdout + result.stderr)
    return result.stdout

(EVIDENCE / 'browser.json').unlink(missing_ok=True)
try:
    cli('open', page.as_uri(), '--config=' + str(EVIDENCE / 'browser.config.json'))
    raw = cli('run-code', (ROOT / 'tools/browser-check.js').read_text(), '--raw')
    (EVIDENCE / 'browser-check.raw.txt').write_text(raw)
    report = json.loads(raw)
    (EVIDENCE / 'browser.json').write_text(json.dumps(report, indent=2) + '\n')
    if not report['pass']:
        raise RuntimeError('Browser failures: ' + ', '.join(report['failures']))
    print(f"PASS: {len(report['checks'])} offline browser checks at {report['url']}")
    if '--capture' in sys.argv:
        raw = cli('run-code', (ROOT / 'tools/capture-screenshots.js').read_text(), '--raw')
        capture = json.loads(raw)
        (EVIDENCE / 'screenshots.json').write_text(json.dumps(capture, indent=2) + '\n')
        print(f"Captured {len(capture['shots'])} native 1440×900 screenshots.")
finally:
    cli('close')
