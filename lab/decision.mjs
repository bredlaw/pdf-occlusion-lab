// SPDX-License-Identifier: Apache-2.0
// Return only locations and reasons. Do not retain extracted text in a report.
export const MAX_BYTES = 12 * 1024 * 1024;
export const MAX_PAGES = 60;
export function validate(target, control = '') {
  for (const s of [target, control]) {
    if (typeof s !== 'string' || s.length > 96 || s !== s.trim() || /[\u0000-\u001f]/u.test(s))
      throw Error('Invalid identifier');
  }
  if (!target || target.toLowerCase() === control.toLowerCase())
    throw Error('Choose two distinct identifiers');
}
const escapeRE = (s) => s.replace(/[.*+?^$()|[\]\\]/g, '\\$&');
const token = (s) => new RegExp('(?<![\\p{L}\\p{N}_])' + escapeRE(s) + '(?![\\p{L}\\p{N}_])', 'gu');
const normalize = (s) => s.normalize('NFKC').toLowerCase();
function near(a, b) {
  if (!a.transform || !b.transform || a.dir === 'ttb' || b.dir === 'ttb') return false;
  const [xx, xy, , , x, y] = a.transform,
    [, , , , u, v] = b.transform;
  const h = Math.max(a.height, b.height, 1);
  if (xx <= 0 || Math.abs(xy) > 0.05 * xx) return false;
  return (
    (Math.abs(y - v) < h / 4 && Math.abs(u - (x + a.width)) < h) ||
    (Math.abs(x - u) < 2 * h && y > v && y - v <= 1.6 * h)
  );
}
export function observe(target, control = '') {
  validate(target, control);
  const exact = token(target),
    guard = control ? token(control) : null;
  // A Han label may touch a spaced or width-folded identifier. Treat the
  // combined variant as a review hint. Keep Latin and numeric suffixes distinct.
  const gap = /[\s\u00ad\u200b\u2060\ufeff]/gu;
  const compact = normalize(target).replace(gap, '');
  if (!compact) throw Error('An identifier must contain visible characters');
  const edge = '(?:[^\\p{L}\\p{N}_]|\\p{Script=Han})';
  const spaced = new RegExp(
    '(?:^|' +
      edge +
      ')' +
      Array.from(compact)
        .map(escapeRE)
        .join(gap.source + '*') +
      '(?=$|' +
      edge +
      ')',
    'u'
  );
  const signals = [],
    issues = new Set();
  let controls = 0;
  const add = (channel, page, kind) => {
    if (!signals.some((s) => s.kind === kind && s.channel === channel && s.page === page))
      signals.push({ channel, page, kind });
  };
  function field(text, channel, page = null) {
    if (typeof text !== 'string' || !text.trim()) return;
    if (guard && channel === 'page') controls += text.match(guard)?.length ?? 0;
    if (text.match(exact)) add(channel, page, 'literal');
    else {
      const probe = normalize(text);
      if (spaced.test(probe)) add(channel, page, 'variant');
    }
  }
  function page(items, n) {
    const words = items.filter((x) => x.str?.trim());
    if (!words.length) issues.add('EMPTY_PAGE');
    for (const [i, w] of words.entries()) {
      field(w.str, 'page', n);
      let joined = w.str.trimEnd();
      for (let j = i + 1; j < Math.min(i + 4, words.length); j++) {
        if (!near(words[j - 1], words[j]) || joined.length > 512) break;
        const right = words[j].str.trim();
        if (spaced.test(normalize(joined)) || spaced.test(normalize(right))) break;
        joined += right;
        if (spaced.test(normalize(joined))) {
          add('page', n, 'adjacent');
          break;
        }
      }
    }
  }
  return {
    field,
    page,
    warn: (code) => issues.add(code),
    finish(pages) {
      if (guard && controls !== 1)
        issues.add(controls === 0 ? 'CONTROL_ABSENT' : 'CONTROL_REPEATED');
      const literal = signals.find((s) => s.kind === 'literal');
      const state = literal
        ? 'FOUND'
        : signals.length
          ? 'REVIEW'
          : issues.size
            ? 'INCONCLUSIVE'
            : 'NOT_FOUND_IN_SCOPE';
      const first = literal ?? signals[0];
      const card = first
        ? first.channel !== 'page'
          ? 'catalog'
          : literal
            ? 'twins'
            : 'fragments'
        : issues.size && guard && controls !== 1
          ? 'control'
          : 'limits';
      return {
        state,
        card,
        pages,
        controls: guard ? controls : null,
        signals,
        warnings: [...issues].sort(),
      };
    },
  };
}

export async function inspect(bytes, target, control, engine, options = {}) {
  validate(target, control);
  const obs = observe(target, control);
  if (!bytes.length || bytes.length > MAX_BYTES) {
    obs.warn('FILE_SIZE');
    return obs.finish(0);
  }
  let task,
    pages = 0;
  try {
    task = engine.getDocument({
      data: Uint8Array.from(bytes),
      ...options,
      useSystemFonts: false,
      disableFontFace: true,
      stopAtErrors: true,
      isEvalSupported: false,
      verbosity: 0,
      disableAutoFetch: true,
      disableStream: true,
      disableRange: true,
      useWorkerFetch: false,
    });
    const doc = await task.promise;
    pages = doc.numPages;
    if (pages > MAX_PAGES || pages === 0) {
      obs.warn('PAGE_LIMIT');
      return obs.finish(pages);
    }
    const { info, metadata } = await doc.getMetadata();
    for (const key of ['Title', 'Author', 'Subject', 'Keywords', 'Creator', 'Producer'])
      obs.field(info[key], 'info');
    if (metadata) {
      const scan = (value) => {
        if (Array.isArray(value)) value.forEach(scan);
        else obs.field(value, 'xmp');
      };
      Object.values(metadata.getAll()).forEach(scan);
      obs.warn('XMP_PARTIAL');
    }
    if (info.IsAcroFormPresent || info.IsXFAPresent) obs.warn('FORM_PRESENT');
    if (await doc.getAttachments()) obs.warn('ATTACHMENTS_PRESENT');
    let chars = 0;
    for (let n = 1; n <= pages; n++) {
      const p = await doc.getPage(n);
      const { items } = await p.getTextContent();
      chars += items.reduce((v, it) => v + (it.str?.length || 0), 0);
      if (chars > 2_000_000 || items.length > 40000) {
        obs.warn('TEXT_LIMIT');
        break;
      }
      obs.page(items, n);
      for (const a of await p.getAnnotations()) {
        obs.field(a.contentsObj?.str ?? a.contents, 'comment', n);
        obs.field(a.titleObj?.str, 'comment', n);
        obs.field(a.fieldValue, 'form', n);
      }
      p.cleanup();
    }
  } catch (e) {
    obs.warn(e.name === 'PasswordException' ? 'PASSWORD_REQUIRED' : 'READ_FAILED');
  } finally {
    if (task) await task.destroy().catch(() => obs.warn('READER_CLEANUP'));
  }
  return obs.finish(pages);
}
