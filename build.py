"""Builds the single-file game: python3 build.py -> index.html, and the offline booklet krzyzak-offline.html
(the same game with src/zeszyt.json inside: 50 crosswords that need no internet; make it with node tools/make_pack.js)"""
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
import hashlib
online = out.replace('@@PACK@@', 'null')
online = online.replace('@@BUILD@@', hashlib.sha1(online.encode('utf-8')).hexdigest()[:12])
(d / 'index.html').write_text(online, encoding='utf-8')
print('built', len(online.encode('utf-8')), 'bytes from', len(files), 'bank files')
pack_file = d / 'src' / 'zeszyt.json'
if pack_file.exists():
    pack = pack_file.read_text(encoding='utf-8').strip()
    assert '</' not in pack
    off = out.replace('@@PACK@@', pack)
    off = off.replace('@@BUILD@@', hashlib.sha1(off.encode('utf-8')).hexdigest()[:12])
    (d / 'krzyzak-offline.html').write_text(off, encoding='utf-8')
    print('built offline booklet', len(off.encode('utf-8')), 'bytes')
