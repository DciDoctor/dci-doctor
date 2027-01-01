from pathlib import Path
import base64, re
from tempfile import NamedTemporaryFile
from data.audit_build import audit_data
root=Path(__file__).resolve().parent
assets=root/'assets'
def inline(m):
    code=audit_data() if m[1]=="auditData.js" else (assets/m[1]).read_text(encoding='utf-8')
    assert '</script' not in code.lower()
    return '<script>\n'+code+'\n</script>'
html=(assets/'index.html').read_text(encoding='utf-8')
html=re.sub(r'<script src="([a-zA-Z]+\.js)"></script>',inline,html)
html=html.replace('<link rel="stylesheet" href="style.css">','<style>\n'+(assets/'style.css').read_text(encoding='utf-8')+(assets/'design.css').read_text(encoding='utf-8')+'\n</style>')
# The APK and standalone demo use exactly the same offline artwork.
for path in [root/'res/drawable-nodpi/doctor_mark.png', assets/'doctor_home.png']:
    tag = 'url('+path.name+')'
    assert html.count(tag)==1
    html=html.replace(tag, 'url(data:image/png;base64,'+base64.b64encode(path.read_bytes()).decode('ascii')+')')
assert '<script src' not in html and '<link rel="stylesheet"' not in html
(root/'build').mkdir(exist_ok=True)
# A test browser or another build may be reading the last completed page.
dest=root/'build/K9K-Obd2-Doctor.html'
with NamedTemporaryFile('w', dir=dest.parent, encoding='utf-8', delete=False) as page:
    page.write(html)
Path(page.name).replace(dest)

