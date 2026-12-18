import { content, pdf } from './generate.mjs';
const F = 'FOUND',
  R = 'REVIEW',
  I = 'INCONCLUSIVE',
  N = 'NOT_FOUND_IN_SCOPE';
export const target = 'MATCH-8042',
  control = 'SAFE-117';
const page = content('overlay');
const shape = (op) => pdf(page.replace('(MATCH-8042) Tj', op));
const value = (s) => shape('(' + s + ') Tj');
const away = content('removed');
// Build an ordinary indirect Info dictionary, annotation, or extra page.
// Maintain real xref offsets so strict readers need no repair.
function expanded({ field, entry, comment, extra, rotation = 0 }) {
  const base = pdf(away)
    .toString('ascii')
    .split('xref\n')[0]
    .split(/\d+ 0 obj\n/)
    .slice(1)
    .map((s) => s.split('\nendobj')[0]);
  if (field) base.push('<< /' + field + ' ' + entry + ' >>');
  if (comment) {
    base[2] = base[2].replace('/Type /Page', '/Type /Page /Annots [6 0 R]');
    base.push('<< /Type /Annot /Subtype /Text /Rect [30 30 50 50] /Contents (' + comment + ') >>');
  }
  if (extra) {
    base[1] = '<< /Type /Pages /Kids [3 0 R 6 0 R] /Count 2 >>';
    base.push(
      base[2].replace('4 0 R', '7 0 R').replace('/Type /Page', '/Type /Page /Rotate ' + rotation)
    );
    base.push('<< /Length ' + extra.length + ' >>\nstream\n' + extra + 'endstream');
  }
  let text = '%PDF-1.4\n',
    table = 'xref\n0 ' + (base.length + 1) + '\n0000000000 65535 f \n';
  for (const [i, obj] of base.entries()) {
    table += String(text.length).padStart(10, '0') + ' 00000 n \n';
    text += i + 1 + ' 0 obj\n' + obj + '\nendobj\n';
  }
  const start = text.length;
  return Buffer.from(
    text +
      table +
      'trailer\n<< /Size ' +
      (base.length + 1) +
      ' /Root 1 0 R ' +
      (field ? '/Info 6 0 R' : '') +
      ' >>\nstartxref\n' +
      start +
      '\n%%EOF\n',
    'ascii'
  );
}
const field = (key, s) => expanded({ field: key, entry: '(' + s + ')' });
const wrap = (x, y, a = 'MATCH-', b = '8042') =>
  shape('(' + a + ') Tj ' + x + ' ' + y + ' Td (' + b + ') Tj');
const noControl = (s) => pdf(s.replace('SAFE-117', 'OTHER-ID'));
export function withTitle(text) {
  const units = Buffer.from(text, 'utf16le').swap16().toString('hex');
  return expanded({ field: 'Title', entry: '<FEFF' + units + '>' });
}

export function corpus() {
  const rows = [
    ['source', F, pdf(content('source'))],
    ['overlay', F, pdf(page)],
    ['removed', N, pdf(away)],
    ['two-lines', R, wrap(0, -9)],
    ['title', F, field('Title', target)],
    ['case-variant', R, value('match-8042')],
    ['different-id', N, value('MATCH-8043')],
    ['longer-id', N, value('MATCH-80420')],
    ['lost-control', I, noControl(away)],
    ['columns', N, wrap(170, 0)],
    ['space', R, value('MATCH- 8042')],
    ['double-control', I, value(control)],
    ['adjacent-draws', F, shape('(MATCH-) Tj (8042) Tj')],
    ['title-case', R, field('Title', 'match-8042')],
    ['indent', R, wrap(27, -18)],
    ['prefix', N, value('XMATCH-8042')],
    ['separate-lines', N, wrap(0, -60)],
    ['double-space', R, value('MATCH-  8042')],
    ['split-word', R, wrap(0, -16, 'MAT', 'CH-8042')],
    ['positive-no-control', F, noControl(page)],
    ['nearby-columns', N, wrap(145, 0)],
    ['subject', F, field('Subject', 'ID ' + target)],
    ['author', F, field('Author', target)],
    ['keywords', F, field('Keywords', target + ', test')],
    ['creator', F, field('Creator', target)],
    ['producer', F, field('Producer', target)],
    ['title-suffix', N, field('Title', target + 'X')],
    ['hidden-ink', F, shape('3 Tr (MATCH-8042) Tj')],
    ['comment', F, expanded({ comment: target })],
    ['comment-other', N, expanded({ comment: 'MATCH-8043' })],
    ['comment-case', R, expanded({ comment: 'Match-8042' })],
    ['comma', F, value('ID, MATCH-8042.')],
    ['underscore', N, value('REF_MATCH-8042')],
    ['dotted', N, value('MATCH.8042')],
    ['kerning', F, shape('[(MATCH) 0 (-8042)] TJ')],
    ['empty', I, pdf('0 g 32 110 170 40 re f\n')],
    ['second-page', F, expanded({ extra: page.replace(control, 'OTHER-ID') })],
    ['rotated', F, expanded({ extra: page.replace(control, 'OTHER-ID'), rotation: 90 })],
    ['empty-second', I, expanded({ extra: '0 0 5 5 re f\n' })],
    ['broken-file', I, Buffer.from('Not a PDF\n')],
    ['chinese-title', F, expanded({ field: 'Title', entry: '<FEFF5408540C7F1653F7>' }), '合同编号'],
    [
      'chinese-subject',
      F,
      expanded({ field: 'Subject', entry: '<FEFF5408540C7F1653F7>' }),
      '合同编号',
    ],
    [
      'other-chinese-title',
      N,
      expanded({ field: 'Title', entry: '<FEFF5408540C7F1653F7>' }),
      '合同序号',
    ],
  ];
  return rows.map(([name, expected, bytes, needle = target]) => ({
    name,
    expected,
    bytes,
    target: needle,
    control,
  }));
}
