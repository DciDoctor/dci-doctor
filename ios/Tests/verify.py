"""Host-side validation of bundled resources and the C loader. No Apple SDK required."""
from pathlib import Path
import tempfile,subprocess,struct,zlib,ctypes as C,plistlib,re,hashlib,xml.etree.ElementTree as ET,json
root=Path(__file__).resolve().parents[1]
app=root/'App'
info=plistlib.loads((app/'Info.plist').read_bytes())
assert info['CFBundleDisplayName']=='Dci Doctor' and info['NSBluetoothAlwaysUsageDescription'] and info['NSLocalNetworkUsageDescription']
plistlib.loads((app/'PrivacyInfo.xcprivacy').read_bytes())
project=(root/'DciDoctor.xcodeproj/project.pbxproj').read_text()
obj=re.findall(r'^  ([A-F0-9]{24}) = { isa = ',project,re.M)
assert len(obj)==len(set(obj)) and set(re.findall(r'\b[A-F0-9]{24}\b',project))==set(obj)
for path in re.findall(r'path = "?([^";]+)"?;',project):
 assert path=='DciDoctor.app' or (root/path).exists(),path
for item in ET.parse(root/'DciDoctor.xcodeproj/xcshareddata/xcschemes/DciDoctor.xcscheme').iter('BuildableReference'):
 assert item.attrib['BlueprintIdentifier'] in obj
icon=root/'Assets.xcassets/AppIcon.appiconset/Icon.png'
assert struct.unpack('>II',icon.read_bytes()[16:24])==(1024,1024) and icon.read_bytes()[25]==2
allow=set((root/'allowed.txt').read_text().split())
assert not any(c.startswith(('04','14','27','2E','31','34','35','36','37','3D')) for c in allow)
assert {'ATZ','010C','22F190','ATSH745','ATSHDA15F1','22FD05','ATCRA765','ATFCSM0'}<=allow
html=(root/'Web/index.html').read_text()
assert 'id="link-classic"' not in html and '__IOS_RULES__' not in html and 'const native=!!window.K9K' in html
pack=(root/'parameters.pack').read_bytes()
assert hashlib.sha256(pack).hexdigest().startswith('125455b9')
libc=C.CDLL(None)
libc.free.argtypes=[C.c_void_p]
with tempfile.TemporaryDirectory() as work:
 dest=Path(work)/'pack.so'
 subprocess.run(['cc','-std=c17','-Wall','-Wextra','-Werror','-shared','-fPIC',str(app/'Pack.c'),'-lz','-o',str(dest)],check=True)
 fn=C.CDLL(str(dest)).dc_block
 fn.argtypes=[C.c_char_p,C.c_size_t,C.c_int,C.POINTER(C.c_size_t)]
 fn.restype=C.c_void_p
 def read(i,p=pack):
  n=C.c_size_t()
  ptr=fn(p,len(p),i,C.byref(n))
  if not ptr:return None
  try:return C.string_at(ptr,n.value)
  finally:libc.free(ptr)
 count=0
 for i in range(20000):
  off,n=struct.unpack_from('>II',pack,8+8*i)
  if not n:continue
  content=read(i)
  assert content and content==zlib.decompress(pack[off:off+n],31),i
  count+=1
 for bad in (-1,20000,2147483647):assert not read(bad)
 assert not read(11145,pack[:160008]) and not read(11145,pack[1:])
 print('Bundle metadata, project references, scheme, 1024 icon, command filter verified.')
 print(count,'compressed records checked through the native C loader. Truncated and invalid indexes rejected.')
