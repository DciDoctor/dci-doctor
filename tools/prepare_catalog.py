"""Restore the two application catalogs from the same Git-friendly parts."""
import argparse
import hashlib
from pathlib import Path
import tempfile

ROOT = Path(__file__).resolve().parents[1]
EXPECTED = '06512bf1b77cc1e96f276cef5424ca012260891a40c55b0e0c0b1eaa12590edf'
PARTS = [ROOT / 'signals' / 'parts' / f'parameters.{i:02d}' for i in range(1, 14)]

def sha256(path):
    digest = hashlib.sha256()
    with path.open('rb') as src:
        for chunk in iter(lambda: src.read(1048576), b''):
            digest.update(chunk)
    return digest.hexdigest()

def restore(destination):
    if destination.exists() and sha256(destination) == EXPECTED:
        return
    temp = None
    try:
        with tempfile.NamedTemporaryFile(dir=destination.parent, delete=False) as out:
            temp = Path(out.name)
            for part in PARTS:
                with part.open('rb') as src:
                    for chunk in iter(lambda: src.read(1048576), b''):
                        out.write(chunk)
        if sha256(temp) != EXPECTED:
            raise SystemExit('Ο έλεγχος SHA-256 απέτυχε. Έλεγξε τα 13 αρχεία στο signals/parts.')
        temp.replace(destination)
        print('Έτοιμος κατάλογος', destination.relative_to(ROOT))
    finally:
        if temp is not None and temp.exists():
            temp.unlink()

if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--ios', action='store_true', help='Also prepare the catalog for Xcode')
    args = parser.parse_args()
    restore(ROOT / 'signals' / 'parameters.pack')
    if args.ios:
        restore(ROOT / 'ios' / 'parameters.pack')

