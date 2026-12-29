import json,hashlib,os,shutil,segno,subprocess
from cards import cards
LINK='https://fransgennep.github.io/roadtoyourgoal/halve-minuut/'
O='/home/claude/roadtoyourgoal/public/halve-minuut'; os.makedirs(O,exist_ok=True)
html=open('template.html').read().replace('__CARDS__','[\n'+',\n'.join(json.dumps(c,ensure_ascii=False) for c in cards)+'\n]').replace('__LINK__',LINK)
open(O+'/index.html','w').write(html)
shutil.copy('package/files/bricolage-grotesque-latin-wght-normal.woff2',O+'/bricolage.woff2'); shutil.copy('package/LICENSE',O+'/bricolage-LICENSE.txt')
segno.make(LINK,error='m').save(O+'/qr.svg',scale=8,border=2,dark='#17132e',light='#fffdf6')
json.dump({"name":"Halve Minuut","short_name":"Halve Minuut","lang":"nl","start_url":"./","scope":"./","display":"standalone","orientation":"portrait","background_color":"#17132e","theme_color":"#17132e","icons":[{"src":"icon-192.png","sizes":"192x192","type":"image/png"},{"src":"icon-512.png","sizes":"512x512","type":"image/png"},{"src":"icon-maskable-512.png","sizes":"512x512","type":"image/png","purpose":"maskable"}]},open(O+'/manifest.webmanifest','w'),indent=2)
def icon(s,pad,round_):
    return f'''<svg xmlns="http://www.w3.org/2000/svg" width="{s}" height="{s}" viewBox="0 0 512 512"><defs><clipPath id="r"><rect width="512" height="512" rx="{112 if round_ else 0}"/></clipPath></defs><g clip-path="url(#r)"><rect width="512" height="512" fill="#2f6bff"/><path d="M512 0V512H0Z" fill="#ffc928"/><g transform="translate(256 256) scale({pad}) translate(-256 -256)"><path d="M156 96H356V140C356 206 286 226 280 256C286 286 356 306 356 372V416H156V372C156 306 226 286 232 256C226 226 156 206 156 140Z" fill="#17132e"/><path d="M182 372C182 330 232 316 256 290C280 316 330 330 330 372V392H182Z" fill="#fffdf6"/><path d="M196 176H316C304 208 268 220 256 244C244 220 208 208 196 176Z" fill="#fffdf6"/><path d="M136 88H376M136 424H376" stroke="#17132e" stroke-width="44" stroke-linecap="round"/></g></g></svg>'''
for n,s,p,r in (('icon-192',192,1,1),('icon-512',512,1,1),('icon-maskable-512',512,.78,0),('apple-touch-icon',180,.95,0)): open(f'/tmp/{n}.svg','w').write(icon(s,p,r))
v=hashlib.sha256((html+open('template.html').read()+open('sw.js').read()+icon(1,1,1)).encode()).hexdigest()[:10]
open(O+'/sw.js','w').write(open('sw.js').read().replace('__VERSION__',v))
