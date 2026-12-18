"""Independent check of literal tokens. Read only stdin, emit no document text."""
import base64
import io
import json
import logging
import re
import sys
import warnings
import pypdf

warnings.filterwarnings("ignore")
logging.disable(logging.CRITICAL)

def measure(row):
    reader = pypdf.PdfReader(io.BytesIO(base64.b64decode(row["bytes"])), strict=True)
    if reader.is_encrypted or not 0 < len(reader.pages) <= 60:
        raise ValueError()
    def matches(text, needle):
        return len(re.findall(r'(?<!\w)' + re.escape(needle) + r'(?!\w)', str(text or ''))) if needle else 0
    seen = set()
    controls = 0
    for page in reader.pages:
        text = page.extract_text()
        if matches(text, row["target"]):
            seen.add("page")
        controls += matches(text, row["control"])
        annotations = page.get("/Annots", [])
        if hasattr(annotations,"get_object"):
            annotations = annotations.get_object()
        for ref in annotations:
            obj = ref.get_object()
            if any(matches(obj.get(k), row["target"]) for k in ("/Contents", "/T")):
                seen.add("comment")
    if any(matches((reader.metadata or {}).get('/'+name), row["target"])
           for name in ('Title','Author','Subject','Keywords','Creator','Producer')):
        seen.add('info')
    return dict(engine='pypdf',version=pypdf.__version__,pages=len(reader.pages),
                controls=controls if row["control"] else None,channels=sorted(seen))

def run(row):
    try:
        return measure(row)
    except Exception:
        return dict(engine="pypdf", version=pypdf.__version__, error="READ_FAILED")

print(json.dumps([run(row) for row in json.load(sys.stdin)]))
