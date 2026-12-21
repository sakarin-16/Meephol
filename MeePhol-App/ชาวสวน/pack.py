from pathlib import Path as P
import base64,os
os.chdir('Meephol')
def uri(n):return 'data:'+('font/ttf' if n.endswith('ttf') else 'image/svg+xml')+';base64,'+base64.b64encode(P(n).read_bytes()).decode()
l=P('/private/tmp/phol/node_modules/leaflet/dist')
c=P('theme.css').read_text()
for f in P('fonts').glob('*.ttf'):c=c.replace(str(f),uri(str(f)))
P('Meephol.html').write_text(P('app.tpl').read_text().replace('LOGO',uri('Logo.svg')).replace('FRUIT',uri('Profile.svg')).replace('THEME',c+(l/'leaflet.css').read_text()).replace('LEAFJS',(l/'leaflet.js').read_text()))
