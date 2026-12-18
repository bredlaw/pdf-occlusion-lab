"""Append identical black paint to two prints and vary just one Info field."""
from pathlib import Path
from sys import argv
from pypdf import PdfReader, PdfWriter
from pypdf.generic import DecodedStreamObject

for name, source, title in [
    ('painted', 'internal', 'Dispatch note'),
    ('stale-title', 'reissued', 'Dispatch note / JOB-4092'),
    ('reissued', 'reissued', 'Dispatch note'),
]:
    reader = PdfReader(Path(argv[1]) / (source + '.pdf'))
    assert len(reader.pages) == 1
    writer = PdfWriter()
    page = writer.add_page(reader.pages[0])
    content = DecodedStreamObject()
    # Restore the page space before overlaying the mask. Chrome leaves a page transform active.
    content.set_data(b'q\n' + page.get_contents().get_data() + b'\nQ\nq 0 g 30 162 152 34 re f Q\n')
    page.replace_contents(content)
    writer.add_metadata({'/Title': title})
    with open(Path('workflow') / (name + '.pdf'), 'wb') as f:
        writer.write(f)
