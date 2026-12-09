"""Optional: bundle everything into one self-contained HTML file (handy for quick sharing).
Usage: python3 build-single-file.py   ->  writes ronuv-single.html"""
import base64,re,os,mimetypes
def rd(p):return open(p,encoding='utf-8').read()
html=rd('index.html')
html=html.replace('<link rel="stylesheet" href="style.css">','<style>\n'+rd('style.css')+'</style>')
for f in('config.js','content.js','script.js'):
    html=html.replace('<script src="%s"></script>'%f,'<script>\n'+rd(f)+'</script>')
for f in sorted(os.listdir('assets')):
    mt=mimetypes.guess_type(f)[0] or 'image/webp'
    html=html.replace('assets/'+f,'data:%s;base64,'%mt+base64.b64encode(open('assets/'+f,'rb').read()).decode())
open('ronuv-single.html','w',encoding='utf-8').write(html);print('wrote ronuv-single.html',len(html))
