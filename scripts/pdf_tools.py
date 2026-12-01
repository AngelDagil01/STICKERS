import sys, subprocess, pathlib, tempfile, zipfile, re, os
from PIL import Image, ImageOps
from docx import Document
from docx.shared import Inches
Image.MAX_IMAGE_PIXELS = 25_000_000

def run(*args):
    return subprocess.run(args, check=True, capture_output=True, timeout=70).stdout

def pages(pdf):
    m=re.search(rb'^Pages:\s+(\d+)',run('pdfinfo',str(pdf)),re.M)
    if not m or not 1<=int(m[1])<=40: raise ValueError('PDF debe contener de 1 a 40 páginas y no estar protegido.')
    return int(m[1])

def convert(mode, out, args):
    out=pathlib.Path(out); src=pathlib.Path(args[0]); d=out.parent
    if mode=='imgpdf':
        ims=[]
        for file in args:
            with Image.open(file) as image:
                image=ImageOps.exif_transpose(image); image.thumbnail((1654,2339)); bg=Image.new('RGB',image.size,'white'); rgba=image.convert('RGBA'); bg.paste(rgba,mask=rgba.getchannel('A')); ims.append(bg)
        ims[0].save(out,'PDF',save_all=True,append_images=ims[1:],resolution=150)
    elif mode=='wordpdf':
        # Solo .doc/.docx, perfil aislado y macros desactivadas con nivel máximo.
        profile=d/'lo-profile'; user=profile/'user'; user.mkdir(parents=True,exist_ok=True)
        (user/'registrymodifications.xcu').write_text('''<?xml version="1.0" encoding="UTF-8"?><oor:items xmlns:oor="http://openoffice.org/2001/registry"><item oor:path="/org.openoffice.Office.Common/Security/Scripting"><prop oor:name="MacroSecurityLevel" oor:op="fuse"><value>3</value></prop></item></oor:items>''')
        run('libreoffice','-env:UserInstallation='+profile.as_uri(),'--headless','--convert-to','pdf','--outdir',str(d),str(src)); result=src.with_suffix('.pdf'); result.rename(out)
    elif mode=='pdfword':
        doc=Document(); n=pages(src)
        for i in range(1,n+1):
            if i>1: doc.add_page_break()
            content=run('pdftotext','-f',str(i),'-l',str(i),'-layout',str(src),'-').decode('utf-8','replace').replace('\x0c','').strip()
            if content:
                for line in content.splitlines(): doc.add_paragraph(line.rstrip())
            else:
                prefix=d/f'page-{i}';run('pdftoppm','-f',str(i),'-l',str(i),'-scale-to','1200','-singlefile','-png',str(src),str(prefix));doc.add_picture(str(prefix)+'.png',width=Inches(5.7))
        doc.save(out)
    elif mode=='unirpdf':
        if sum(pages(p) for p in args)>40: raise ValueError('Máximo 40 páginas en total.')
        run('pdfunite',*args,str(out))
    elif mode=='dividirpdf':
        n=pages(src); start,end=map(int,args[1:3]);
        if not 1<=start<=end<=n: raise ValueError('Rango de páginas inválido.')
        if start==1 and end==n: out.write_bytes(src.read_bytes())
        else:
            run('pdfseparate','-f',str(start),'-l',str(end),str(src),str(d/'part-%d.pdf')); files=[str(d/f'part-{i}.pdf') for i in range(start,end+1)]
            if len(files)==1: pathlib.Path(files[0]).rename(out)
            else: run('pdfunite',*files,str(out))
    elif mode=='comprimirpdf':
        pages(src);run('gs','-q','-dSAFER','-dBATCH','-dNOPAUSE','-sDEVICE=pdfwrite','-dPDFSETTINGS=/ebook','-sOutputFile='+str(out),str(src))
        if out.stat().st_size>src.stat().st_size: out.write_bytes(src.read_bytes())
    elif mode=='rotarpdf':
        pages(src);angle=int(args[1]); assert angle in (90,180,270);run('qpdf',str(src),'--rotate=+'+str(angle)+':1-z',str(out))
    elif mode=='pdfimg':
        n=pages(src);run('pdftoppm','-scale-to','1200','-jpeg',str(src),str(d/'page'));files=sorted(d.glob('page-*.jpg'))
        with zipfile.ZipFile(out,'w',zipfile.ZIP_DEFLATED) as z:
            for i,f in enumerate(files,1):z.write(f,f'pagina-{i:02d}.jpg')
    else: raise ValueError('Operación inválida')
    if not out.exists() or out.stat().st_size==0: raise ValueError('No se generó el archivo')
if __name__=='__main__':
    try:convert(sys.argv[1],sys.argv[2],sys.argv[3:])
    except Exception as e: print(str(e)[:300],file=sys.stderr);sys.exit(1)
