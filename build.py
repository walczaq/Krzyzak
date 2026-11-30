"""Builds the single-file game: python3 build.py -> index.html"""
import pathlib
d = pathlib.Path(__file__).parent
src = (d / 'src' / 'index.src.html').read_text(encoding='utf-8')
core = (d / 'src' / 'core.js').read_text(encoding='utf-8')
files = sorted((d / 'src' / 'bank').glob('*.txt'))
bank = '\n'.join(f.read_text(encoding='utf-8').strip() for f in files)
retired = (d / 'src' / 'retired.txt').read_text(encoding='utf-8').strip()
assert '</script' not in core and '</script' not in bank and '</script' not in retired
out = src.replace('/*@@CORE@@*/', core).replace('@@BANK@@', bank).replace('@@RETIRED@@', retired)
(d / 'index.html').write_text(out, encoding='utf-8')
print('built', len(out.encode('utf-8')), 'bytes from', len(files), 'bank files')
