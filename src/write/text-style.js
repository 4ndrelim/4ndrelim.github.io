// Colour and font for Write mode's toolbar (src/write/style-menus.jsx).
// Markdown has neither, so styled words are wrapped in <span style="color: …">words</span>.
// Picking again changes the same <span> instead of adding another one around it.

const ATTRIBUTE = `[^\\s"'>/=]+(?:\\s*=\\s*(?:"[^"]*"|'[^']*'|[^\\s"'>]*))?`;
const TAG = new RegExp(`<(/?)([a-z][\\w-]*)((?:\\s+${ATTRIBUTE})*)\\s*(/?)>`, 'gi');
// Never touched: a post's own <style> blocks, comments and code blocks
const SOLID = /<style\b[\s\S]*?<\/style>|<!--[\s\S]*?-->|^```[\s\S]*?^```/gim;
const LINK_TARGET = /\]\([^)\n]*\)/g;
const VOID = /^(?:br|hr|img|photo|input|wbr)$/i;
// A <span> can't go around these, so lines with them are left alone
const BLOCK = /<\/?(?:photos?|img|details|summary|div|p|figure|figcaption|blockquote|h[1-6]|hr|iframe|[uod]l|li|table|t[rdh]|pre|style)\b/i;
// What a line can start with before its words: heading, quote or list marks
const LINE_MARKS = /^\s*(?:(?:#{1,6}|[-*+]|\d+[.)])\s+|>\s?)*/;
const WORD = /[\p{L}\p{M}\p{N}'’-]/u;

const SELECT_FIRST = 'Select the words to style first';
const CUTS_THROUGH = "Couldn't style that: the selection cuts through a tag or link. Select whole words";

const rangesOf = (value, pattern) =>
  [...value.matchAll(pattern)].map((match) => ({ start: match.index, end: match.index + match[0].length }));

const tagsOf = (value) => {
  const solid = rangesOf(value, SOLID);
  return [...value.matchAll(TAG)]
    .map((match) => ({
      start: match.index,
      end: match.index + match[0].length,
      closing: match[1] === '/',
      name: match[2].toLowerCase(),
      attributes: match[3],
      single: match[4] === '/' || VOID.test(match[2]),
    }))
    .filter((tag) => !solid.some((range) => range.start <= tag.start && tag.end <= range.end));
};

// Every <span>…</span>, with where its opening and closing tags are. An inner one comes
// before the one around it.
const spansOf = (value) => {
  const open = [];
  const spans = [];
  for (const tag of tagsOf(value)) {
    if (tag.name !== 'span' || tag.single) continue;
    if (!tag.closing) open.push(tag);
    else if (open.length) {
      const start = open.pop();
      spans.push({ start: start.start, innerStart: start.end, innerEnd: tag.start, end: tag.end, attributes: start.attributes });
    }
  }
  return spans;
};

const STYLE = /\sstyle\s*=\s*(?:"([^"]*)"|'([^']*)')/i;

const declarationsOf = (attributes) => {
  const style = attributes.match(STYLE);
  return (style ? style[1] ?? style[2] : '')
    .split(';')
    .map((text) => text.trim())
    .filter(Boolean);
};
const nameOf = (declaration) => declaration.split(':')[0].trim().toLowerCase();

const propertyOf = (span, property) => {
  const found = declarationsOf(span.attributes).find((each) => nameOf(each) === property);
  return found ? found.slice(found.indexOf(':') + 1).trim() : null;
};

// The opening tag with one property set, or removed (null). Its other attributes and
// properties stay. Returns '' when nothing is left, so the <span> isn't needed any more.
const openTag = (attributes, property, css) => {
  const declarations = declarationsOf(attributes).filter((each) => nameOf(each) !== property);
  if (css !== null) declarations.push(`${property}: ${css}`);
  const end = /;\s*["']$/.test((attributes.match(STYLE) || [''])[0]) ? ';' : '';
  const style = declarations.length ? ` style="${declarations.join('; ').replace(/"/g, "'")}${end}"` : '';
  const rest = STYLE.test(attributes) ? attributes.replace(STYLE, () => style) : attributes + style;
  return rest.trim() ? `<span${rest}>` : '';
};

// Whether every tag opened in the text is also closed in it
const isBalanced = (text) => {
  const open = [];
  for (const tag of tagsOf(text)) {
    if (tag.single) continue;
    if (!tag.closing) open.push(tag.name);
    else if (open.pop() !== tag.name) return false;
  }
  return open.length === 0;
};

// A selection often starts just inside a tag that it also closes (as it does right after
// styling several lines), or ends just before a closing tag. Takes those tags in as well.
const takeInTags = (value, stretch) => {
  let { from, to } = stretch;
  const tags = tagsOf(value).filter((tag) => !tag.single);
  for (let step = 0; step < 4 && !isBalanced(value.slice(from, to)); step += 1) {
    const [x, y] = [from, to];
    const open = tags.find((tag) => !tag.closing && tag.end === x);
    const close = tags.find((tag) => tag.closing && tag.start === y);
    if (open && isBalanced(value.slice(open.start, y))) from = open.start;
    else if (close && isBalanced(value.slice(x, close.end))) to = close.end;
    else if (open && close) [from, to] = [open.start, close.end];
    else break;
  }
  return isBalanced(value.slice(from, to)) ? { from, to } : stretch;
};

// Sets a <span>'s property, or removes it (and the <span> too, if that was all it did).
// `from`/`to` are positions inside it, returned where they end up.
const changeSpan = (value, span, property, css, from, to) => {
  const open = openTag(span.attributes, property, css);
  const shift = open.length - (span.innerStart - span.start);
  const inner = value.slice(span.innerStart, span.innerEnd);
  return {
    value: value.slice(0, span.start) + open + inner + (open ? '</span>' : '') + value.slice(span.end),
    from: from + shift,
    to: to + shift,
  };
};

// Styles one stretch of a line
const styleStretch = (value, from, to, property, css) => {
  let text = value;
  let start = from;
  let end = to;

  // Whole <span>s selected, tags included: use what's inside them
  for (let outer = true; outer; ) {
    outer = spansOf(text).find((span) => span.start === start && span.end === end);
    if (outer) [start, end] = [outer.innerStart, outer.innerEnd];
  }

  // The new style replaces the same style on words inside the stretch
  for (let inner = true; inner; ) {
    const [a, b] = [start, end];
    inner = spansOf(text).find((span) => span.start >= a && span.end <= b && propertyOf(span, property) !== null);
    if (inner) {
      const before = text.length;
      text = changeSpan(text, inner, property, null, 0, 0).value;
      end += text.length - before;
    }
  }

  // The <span> around exactly this stretch, looking past ** and _ (as in <span>**word**</span>)
  let [a, b] = [start, end];
  let exact = null;
  for (let step = 0; step < 4 && !exact; step += 1) {
    const [x, y] = [a, b];
    exact = spansOf(text).find((span) => span.innerStart === x && span.innerEnd === y);
    if (exact) break;
    const mark = ['**', '__', '*', '_'].find((each) => text.slice(x - each.length, x) === each && text.startsWith(each, y));
    if (!mark) break;
    a -= mark.length;
    b += mark.length;
  }

  if (css !== null) {
    if (exact) return changeSpan(text, exact, property, css, start, end);
    const open = openTag('', property, css);
    return {
      value: `${text.slice(0, start)}${open}${text.slice(start, end)}</span>${text.slice(end)}`,
      from: start + open.length,
      to: end + open.length,
    };
  }

  // Back to normal: also take the stretch out of any larger <span> with this style
  for (let step = 0; step < 6; step += 1) {
    const [x, y] = [start, end];
    const around = spansOf(text).find((span) => span.innerStart <= x && y <= span.innerEnd && propertyOf(span, property) !== null);
    if (!around) break;
    const before = text.slice(around.innerStart, x);
    const after = text.slice(y, around.innerEnd);
    const isExact = exact && around.innerStart === a && around.innerEnd === b;
    if (isExact || (!before.trim() && !after.trim())) {
      const changed = changeSpan(text, around, property, null, x, y);
      [text, start, end] = [changed.value, changed.from, changed.to];
      exact = null;
      continue;
    }
    if (!isBalanced(before) || !isBalanced(after)) return null;
    const same = text.slice(around.start, around.innerStart);
    const keep = (part) => (part.trim() ? `${same}${part}</span>` : part);
    const open = openTag(around.attributes, property, null);
    const lead = text.slice(0, around.start) + keep(before) + open;
    const words = text.slice(x, y);
    text = lead + words + (open ? '</span>' : '') + keep(after) + text.slice(around.end);
    start = lead.length;
    end = start + words.length;
  }
  return { value: text, from: start, to: end };
};

// The stretches of a selection to style: one per line, without heading, quote or list marks
const stretchesOf = (value, start, end) => {
  const solid = rangesOf(value, SOLID);
  const stretches = [];
  let lineStart = value.lastIndexOf('\n', start - 1) + 1;
  while (lineStart < end) {
    const newline = value.indexOf('\n', lineStart);
    const lineEnd = newline === -1 ? value.length : newline;
    const line = value.slice(lineStart, lineEnd);
    let from = Math.max(start, lineStart + line.match(LINE_MARKS)[0].length);
    let to = Math.min(end, lineEnd);
    while (from < to && /\s/.test(value[from])) from += 1;
    while (to > from && /\s/.test(value[to - 1])) to -= 1;
    const text = value.slice(from, to);
    const words = text.replace(TAG, '').trim();
    const isDivider = /^\s*(?:[-*_]\s*){3,}$/.test(line);
    const inSolid = solid.some((range) => range.start < to && from < range.end);
    if (words && !isDivider && !inSolid && !BLOCK.test(text)) stretches.push({ from, to });
    lineStart = lineEnd + 1;
  }
  return stretches;
};

// Colours or sets the font of the selected words. `property` is 'color' or 'font-family',
// `css` its value, or null to go back to normal. With nothing selected, it uses the styled
// words the cursor is in, or the word it's on.
// Returns { value, start, end } like the helpers in text.js, or { problem } to show.
export const styleText = (value, start, end, property, css) => {
  let [from, to] = [start, end];
  if (from === to) {
    const around = spansOf(value).find((span) => span.innerStart <= from && from <= span.innerEnd && propertyOf(span, property) !== null);
    if (around) {
      const changed = changeSpan(value, around, property, css, around.innerStart, around.innerEnd);
      return { value: changed.value, start: changed.from, end: changed.to };
    }
    while (from > 0 && WORD.test(value[from - 1])) from -= 1;
    while (to < value.length && WORD.test(value[to])) to += 1;
    if (from === to) return { problem: SELECT_FIRST };
  }

  const stretches = stretchesOf(value, from, to);
  if (!stretches.length) return { problem: SELECT_FIRST };

  let text = value;
  const done = [];
  // Last line first, so the positions of the lines above stay right
  for (const line of stretches.reverse()) {
    const stretch = takeInTags(text, line);
    const fixed = [...tagsOf(text), ...rangesOf(text, LINK_TARGET)];
    const cuts = fixed.some(
      (range) => (range.start < stretch.from && stretch.from < range.end) || (range.start < stretch.to && stretch.to < range.end)
    );
    const words = text.slice(stretch.from, stretch.to);
    const isCut = cuts || !isBalanced(words) || (words.match(/\*\*/g) || []).length % 2 === 1;
    const styled = isCut ? null : styleStretch(text, stretch.from, stretch.to, property, css);
    if (!styled) continue;
    const shift = styled.value.length - text.length;
    done.forEach((each) => {
      each.from += shift;
      each.to += shift;
    });
    done.push({ from: styled.from, to: styled.to });
    text = styled.value;
  }
  if (!done.length) return { problem: CUTS_THROUGH };
  return { value: text, start: done[done.length - 1].from, end: done[0].to };
};

// The colour or font set at the cursor ('' if none), for the toolbar to show
export const styleAt = (value, at, property) => {
  const span = spansOf(value).find((each) => each.innerStart <= at && at <= each.innerEnd && propertyOf(each, property) !== null);
  return span ? propertyOf(span, property) : '';
};
