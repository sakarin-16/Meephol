from pathlib import Path
import uharfbuzz as hb,resvg_py as rs,os
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.boundsPen import BoundsPen
os.chdir('Meephol')
g,l,y,c,k='#074936','#92D760','#FFD055','#FFFAE9','#162E26'
def txt(s,x,Y,w,color=g,weight='SemiBold'):
 f='fonts/Mitr-'+weight+'.ttf'
 face=hb.Face(Path(f).read_bytes());font=hb.Font(face);gs=TTFont(f).getGlyphSet();buf=hb.Buffer();buf.add_str(s);buf.guess_segment_properties();hb.shape(font,buf)
 X=0;out='';bounds=[]
 for i,p in zip(buf.glyph_infos,buf.glyph_positions):
  a=gs[gs.keys()[i.codepoint]] if False else gs[font.get_glyph_name(i.codepoint)]
  pen=SVGPathPen(gs);a.draw(pen);bp=BoundsPen(gs);a.draw(bp);u=X+p.x_offset;v=p.y_offset
  if bp.bounds:
   m,n,o,q=bp.bounds;bounds.append((m+u,n+v,o+u,q+v));out+=f'<path transform="translate({u} {v})" d="{pen.getCommands()}"/>'
  X+=p.x_advance
 A,B,C,D=zip(*bounds);r=w/(max(C)-min(A))
 return f'<g fill="{color}" transform="translate({x} {Y}) scale({r} {-r}) translate({-min(A)} {-max(D)})">{out}</g>'
def group(s,x,z,r):return f'<g transform="translate({x} {z}) scale({r})">{s}</g>'
def rect(x,z,w,h,col,r=0):return f'<rect x="{x}" y="{z}" width="{w}" height="{h}" rx="{r}" fill="{col}"/>'
def fruit(a=g,b=l,d=y):
 return f'''<path fill="{b}" d="M48 28Q18 31 14 3Q44 -1 48 28"/><path fill="{a}" d="M53 28Q55 6 81 7Q78 30 53 28M5 58C5 32 37 23 50 46C63 23 95 32 95 58C95 82 72 98 50 98S5 82 5 58"/><path fill="{d}" d="M50 56C56 63 62 70 62 77A12 12 0 0 1 38 77C38 70 44 63 50 56"/>'''
def logo(a=g,b=l,d=y):return fruit(a,b,d)+txt('มีผล',111,1,132,a)+txt('Meephol',114,74,126,a)
def export(name,w,h,s,size):
 svg=f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}">{s}</svg>'
 Path(name+'.svg').write_text(svg);Path(name+'.png').write_bytes(rs.svg_to_bytes(svg_string=svg,width=size))
export('Logo',250,105,logo(),1620)
export('Reverse',250,105,logo(c,l,y),1620)
export('Symbol',100,100,fruit(),1000)
export('AppIcon',128,128,rect(0,0,128,128,y)+group(fruit(g,g,c),14,12,1),1024)
mask='<defs><mask id="cut">'+rect(0,0,250,105,'white')+fruit('white','white','black')+'</mask></defs>'
export('Ink',250,105,mask+'<g mask="url(#cut)">'+logo(k,k,k)+'</g>',1500)
export('Profile',120,120,rect(0,0,120,120,g)+group(fruit(c,l,y),18,15,.84),1080)
cols=[g,l,y,c,k]
board=rect(0,0,1100,680,c)+group(logo(),115,110,2)+txt('ทำสวนให้เห็นผล',232,362,264)+rect(720,0,380,250,g)+group(logo(c,l,y),782,69,1.05)+rect(720,250,380,250,l)+rect(819,284,182,182,y,43)+group(fruit(g,g,c),842,305,1.36)
for i,col in enumerate(cols):board+=rect(i*220,500,220,180,col)+txt(['ใบแก่','ยอดอ่อน','เนื้อทอง','ข้าวนวล','หมึกสวน'][i],i*220+28,550,[72,93,96,93,95][i],c if i in (0,4) else g)+txt(col,i*220+28,602,103,c if i in (0,4) else g,'Regular')
export('Brand',1100,680,board,1100)
export('Post',1080,1080,rect(0,0,1080,1080,g)+group(logo(c,l,y),80,74,1.25)+txt('วันนี้ชั่งได้',80,311,490,c)+txt('กี่กิโล?',80,475,650,y)+group(fruit(l,y,c),617,750,4.7)+txt('ทำสวนให้เห็นผล',80,911,366,c),1080)
export('Small',100,100,fruit(),32)
Path('theme.css').write_text("""@font-face{font-family:Mitr;src:url(fonts/Mitr-Regular.ttf);font-weight:400}
@font-face{font-family:Mitr;src:url(fonts/Mitr-SemiBold.ttf);font-weight:600}
:root{--leaf:#074936;--shoot:#92D760;--gold:#FFD055;--rice:#FFFAE9;--ink:#162E26;--error:#AA3021}""")
