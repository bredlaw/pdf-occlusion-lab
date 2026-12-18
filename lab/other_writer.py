from reportlab.pdfgen import canvas
from io import BytesIO
import base64
import json
import reportlab

assert reportlab.Version == '4.4.9', 'Use the pinned optional writer version.'
records=[]
defs=[('paint','FOUND'),('omit','NOT_FOUND_IN_SCOPE'),('longer','NOT_FOUND_IN_SCOPE'),('invisible','FOUND'),('mixed','REVIEW'),('nonlatin-info','FOUND'),('spaced','REVIEW'),('wrapped','REVIEW'),('two-pages','FOUND'),('control-omitted','INCONCLUSIVE'),('two-columns','NOT_FOUND_IN_SCOPE'),('cjk-number','FOUND'),('annotation','FOUND'),('foreign-target','NOT_FOUND_IN_SCOPE')]
for name,expected in defs:
    data=BytesIO()
    f=canvas.Canvas(data,pagesize=(410,270),pageCompression=1,invariant=1)
    f.setAuthor('Independent synthetic check')
    f.setTitle('合同编号' if name=='nonlatin-info' else '月报：INV-3917' if name=='cjk-number' else 'Fixtures')
    f.setFont('Helvetica',16)
    f.drawString(24,230,'DEMO DOCUMENT')
    if name!='control-omitted':f.drawString(220,230,'PASS-117')
    if name=='two-pages':f.showPage()
    if name in ('paint','two-pages'):f.drawString(24,145,'INV-3917')
    if name=='longer':f.drawString(24,145,'INV-39170')
    if name=='foreign-target':f.drawString(24,145,'INV-3918')
    if name=='mixed':f.drawString(24,145,'inv-3917')
    if name=='spaced':f.drawString(24,145,'INV- 3917')
    if name=='wrapped':
        f.drawString(24,145,'INV-')
        f.drawString(24,126,'3917')
    if name=='two-columns':
        f.drawString(24,145,'INV-')
        f.drawString(260,145,'3917')
    if name=='invisible':
        t=f.beginText(24,145)
        t.setTextRenderMode(3)
        t.textLine('INV-3917')
        f.drawText(t)
    if name=='annotation':f.textAnnotation('INV-3917',Rect=(290,35,312,56))
    f.rect(20,118,150,55,stroke=0,fill=1)
    f.showPage()
    f.save()
    records.append(dict(name=name,expected=expected,bytes=base64.b64encode(data.getvalue()).decode('ascii'),
        target='合同编号' if name=='nonlatin-info' else 'INV-3917',control='PASS-117'))
print(json.dumps(records))
