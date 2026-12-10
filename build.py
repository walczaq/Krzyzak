"""Builds the single-file game: python3 build.py -> index.html"""
import pathlib, subprocess
d = pathlib.Path(__file__).parent
src = (d / 'src' / 'index.src.html').read_text(encoding='utf-8')
core = (d / 'src' / 'core.js').read_text(encoding='utf-8')
files = sorted((d / 'src' / 'bank').glob('*.txt'))
bank = '\n'.join(f.read_text(encoding='utf-8').strip() for f in files)
retired = (d / 'src' / 'retired.txt').read_text(encoding='utf-8').strip()
motta = (d / 'src' / 'motta.txt').read_text(encoding='utf-8').strip()
# difficulty levels (src/poziomy.txt) and themes (src/tematy/*.txt), compiled with the same parser the game uses
meta = subprocess.run(['node', str(d / 'tools' / 'meta.js'), '--json'], capture_output=True, text=True, check=True).stdout
assert '</script' not in core and '</script' not in bank and '</script' not in retired and '</' not in meta and '</' not in motta
out = src.replace('/*@@CORE@@*/', core).replace('@@BANK@@', bank).replace('@@RETIRED@@', retired).replace('@@META@@', meta).replace('@@MOTTA@@', motta)
# build id: a hash of the page itself, so an open page can tell that the server has a newer one
out = out.replace('@@BUILD@@', __import__('hashlib').sha1(out.encode('utf-8')).hexdigest()[:12])
(d / 'index.html').write_text(out, encoding='utf-8')
print('built', len(out.encode('utf-8')), 'bytes from', len(files), 'bank files')
