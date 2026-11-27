"""Hydrate the pinned multilingual search and voice models used by the Windows application."""
import concurrent.futures
import hashlib
import json
import os
from pathlib import Path
import shutil
import tempfile
import time
import urllib.request
import zipfile

root = Path(__file__).resolve().parents[1]
models = root / 'tools' / 'discovery'
speech = root / 'tools' / 'whisper'
model_url = 'https://huggingface.co/Xenova/paraphrase-multilingual-MiniLM-L12-v2/resolve/2c4055b12046f11709e9df2c122e59ffbdc2f900/'
voice_url = 'https://huggingface.co/ggerganov/whisper.cpp/resolve/5359861c739e955e79d9a303bcbc70fb988958b1/ggml-small-q5_1.bin'
whisper_url = 'https://github.com/ggml-org/whisper.cpp/releases/download/v1.8.2/whisper-bin-x64.zip'
def digest(path):
    with path.open('rb') as file:
        return hashlib.file_digest(file, 'sha256').hexdigest()
def download(spec):
    url, target, expected = spec
    if target.is_file() and digest(target) == expected:
        return
    target.parent.mkdir(parents=True, exist_ok=True)
    for attempt in range(3):
        partial = target.with_suffix(target.suffix + '.part')
        try:
            request = urllib.request.Request(url, headers={'User-Agent':'Azure-IPTV-Studio-Build/5.10'})
            with urllib.request.urlopen(request, timeout=120) as data, partial.open('wb') as dest:
                shutil.copyfileobj(data, dest, 1024*1024)
            if digest(partial) != expected:
                raise ValueError('Unexpected SHA-256 for ' + target.name)
            os.replace(partial, target)
            print('Verified', target.name, flush=True)
            return
        except Exception:
            partial.unlink(missing_ok=True)
            if attempt == 2:
                raise
            time.sleep(2**attempt)
def main():
    with tempfile.TemporaryDirectory(prefix='azure-discovery-') as temp:
        archive = Path(temp)/'whisper.zip'
        files = [('https://raw.githubusercontent.com/ggml-org/whisper.cpp/v1.8.2/samples/jfk.wav', root/'build-fixtures'/'speech.wav','59dfb9a4acb36fe2a2affc14bacbee2920ff435cb13cc314a08c13f66ba7860e'),
                 (model_url+'onnx/model_quantized.onnx', models/'semantic.onnx','66fc00f5f29afcaff34092e1bdd20008ca3918265a82fb9695a551e510cc4ebc'),
                 (model_url+'tokenizer.json',models/'tokenizer.json','b60b6b43406a48bf3638526314f3d232d97058bc93472ff2de930d43686fa441'),
                 (voice_url,models/'whisper-small-q5_1.bin','ae85e4a935d7a567bd102fe55afc16bb595bdb618e11b2fc7591bc08120411bb'),
                 (whisper_url,archive,'b1514ebc099765e39fa37eb780b92a140a94c86bb0b3b3d98226b38825979732')]
        with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
            list(pool.map(download,files))
        speech.mkdir(exist_ok=True)
        with zipfile.ZipFile(archive) as zip_file:
            for entry in zip_file.infolist():
                name=Path(entry.filename).name
                if name in ('whisper-cli.exe','whisper-server.exe') or name.lower().endswith('.dll'):
                    with zip_file.open(entry) as src, (speech/name).open('wb') as dest:
                        shutil.copyfileobj(src,dest)
        if not all((speech/name).is_file() for name in ('whisper-cli.exe','whisper-server.exe')):
            raise ValueError('Missing whisper-cli executable')
if __name__ == '__main__':
    main()
