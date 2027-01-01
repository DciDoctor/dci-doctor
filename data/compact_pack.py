"""Lossless Android resource layout. The source and iOS catalog stay byte-identical.
Preserve all original route numbers, offsets within each decoded record and UID values.
The on-device reader inflates only the pages that contain parts of the chosen ECU.
"""
import gzip, struct, re, sys, zlib, hashlib
from pathlib import Path

START=8+8*20000+4
RESOURCE=Path(__file__).resolve().parents[1]/'signals/parameters.pack'
def encode(target):
    blob=RESOURCE.read_bytes()
    assert blob[:8]==b'K9KP0001'
    assert target.resolve()!=RESOURCE.resolve()
    data=bytearray(b'K9KP0002'+bytes(START-8))
    page=bytearray()
    pages=[]
    fragments={}
    records=[]
    # Only an optimization. Concatenating the parts always gives the original bytes.
    cut=re.compile(rb'\["2[12][0-9A-F]{2}(?:[0-9A-F]{2})?",\d+,\[\[')
    def finish():
        if page:
            pages.append((len(page),gzip.compress(page,compresslevel=6,mtime=0)))
            page.clear()
    for i,(off,n) in enumerate(struct.iter_unpack('>II',blob[8:START-4])):
        if n==0:continue
        compressed=blob[off:off+n]
        if i>=10000:
            struct.pack_into('>II',data,8+8*i,len(data),len(compressed))
            data.extend(compressed)
            continue
        b=gzip.decompress(compressed)
        offsets=[0]+[m.start() for m in cut.finditer(b)]+[len(b)]
        parts={}
        for start,end in zip(offsets,offsets[1:]):
            if start==end:continue
            chunk=b[start:end]
            entry=fragments.get(chunk)
            if entry is None:
                if len(page)+len(chunk)>131072:finish()
                entry=fragments[chunk]=(len(pages),len(page))
                page.extend(chunk)
            p,at=entry
            parts.setdefault(p,bytearray()).extend(struct.pack('>III',at,len(chunk),start))
        records.append((i,len(b),zlib.crc32(b),parts))
    finish()
    base=0;header=[]
    for length,block in pages:
        header.append(struct.pack('>III',base,len(block),length))
        base+=len(block)
    for i,length,crc,parts in records:
        raw=bytearray(struct.pack('>III',length,crc,len(parts)))
        for page_id,items in sorted(parts.items()):
            raw.extend(header[page_id])
            raw.extend(struct.pack('>I',len(items)//12))
            raw.extend(items)
        comp=gzip.compress(raw,compresslevel=4,mtime=0)
        struct.pack_into('>Ii',data,8+i*8,len(data),-len(comp))
        data.extend(comp)
    struct.pack_into('>I',data,START-4,len(data))
    for _,block in pages:data.extend(block)
    print('Records',len(records),'fragments',len(fragments),'pages',len(pages),'max pages per record',max(len(r[-1]) for r in records))
    print('Pack sizes',len(blob),len(data),'sha256',hashlib.sha256(data).hexdigest())
    target.write_bytes(data)
if __name__=='__main__':encode(Path(sys.argv[1]))
