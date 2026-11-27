"""Create the Windows first-start ZIP from a verified, unpacked stock Electron application.

The installed tree must contain the unmodified official Electron distribution with
resources/app.asar, its Windows native bindings, and resources/tools. Only media
models, notices and the JavaScript application are distributed in this ZIP.
"""
import argparse
import hashlib
import json
from pathlib import Path
import zipfile

def digest(path):
    with path.open('rb') as file:
        return hashlib.file_digest(file, 'sha256').hexdigest()

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('installed', type=Path)
    parser.add_argument('destination', type=Path)
    args = parser.parse_args()
    installed = args.installed.resolve()
    resources = installed / 'resources'
    project = Path(__file__).resolve().parents[1]
    models = ['semantic.onnx', 'tokenizer.json', 'whisper-small-q5_1.bin']
    if not (installed / 'electron.exe').is_file() or not (resources / 'app.asar').is_file():
        parser.error('Expected the verified stock Electron and the built application')
    notes = sorted((resources / 'tools').glob('*.txt'))
    payload = [resources / 'app.asar', *(resources / 'tools/discovery' / name for name in models), *notes]
    manifest = [{'path': f.relative_to(installed).as_posix(), 'sha256': digest(f)}
                for f in sorted(installed.rglob('*')) if f.is_file()]
    launcher = (project / 'scripts/START_AZURE_512.cmd').read_text().replace('\n', '\r\n').encode('ascii')
    args.destination.parent.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(args.destination, 'w', zipfile.ZIP_DEFLATED, compresslevel=5) as archive:
        archive.writestr('START_AZURE.cmd', launcher)
        archive.writestr('files.json', json.dumps(manifest, indent=2) + '\n')
        archive.write(project / 'scripts/FIRST_RUN_AR.txt', 'اقرأني.txt')
        for f in payload:
            archive.write(f, 'payload/' + f.relative_to(resources).as_posix())
    with zipfile.ZipFile(args.destination) as archive:
        if archive.testzip() is not None:
            raise RuntimeError('The generated archive failed its integrity check')
    print('Files verified:', len(manifest), 'SHA-256:', digest(args.destination))

if __name__ == '__main__':
    main()

