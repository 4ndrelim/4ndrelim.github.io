// Helpers for Write mode (src/write/index.jsx): reading and changing a post's
// frontmatter, and editing the text in the editor.

// ---------- Frontmatter: the --- block at the top of index.md ----------

// "---\n<frontmatter>\n---\n<body>" → { head, body }
export const splitPost = (text) => {
  const match = text.match(/^---\n([\s\S]*?)\n---\n?/);
  return match ? { head: match[1], body: text.slice(match[0].length) } : { head: '', body: text };
};

export const joinPost = (head, body) => `---\n${head}\n---\n${body}`;

const unquote = (value) => {
  if (/^".*"$/.test(value)) {
    try {
      return JSON.parse(value);
    } catch (error) {
      return value.slice(1, -1);
    }
  }
  if (/^'.*'$/.test(value)) return value.slice(1, -1).replace(/''/g, "'");
  return value;
};

export const getField = (head, key) => {
  const match = head.match(new RegExp(`^${key}:[ \\t]*(.*)$`, 'm'));
  return match ? unquote(match[1].trim()) : '';
};

// Changes one line of the frontmatter and leaves the rest exactly as it was
export const setField = (head, key, value) => {
  const line = `${key}: ${typeof value === 'string' ? JSON.stringify(value) : value}`;
  const pattern = new RegExp(`^${key}:.*$`, 'm');
  if (pattern.test(head)) return head.replace(pattern, () => line);
  return head ? `${head}\n${line}` : line;
};

// Whether the text uses a photo file: in a src="…" (<photo>, <img>) or a Markdown image (…).
// dev/write-api.js makes the same check before it lets a photo be removed.
export const usesPhoto = (text, name) => {
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(^|["'(/=\\s])${escaped}(?=["')\\s>]|$)`, 'm').test(text);
};

// About the same count as the reading time shown on the site (265 words a minute)
export const readingStats = (body) => {
  const words = body
    .replace(/<style[\s\S]*?<\/style>/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/[#*_>`[\]()!]/g, ' ')
    .split(/\s+/)
    .filter(Boolean).length;
  return { words, minutes: Math.max(1, Math.round(words / 265)) };
};

// ---------- A post changed both here and in its file (e.g. in VS Code) ----------

// What changed between two lists of lines: lines `from` up to `to` of `before` became `lines`
const changesBetween = (before, after) => {
  // common[i][j]: how many lines before[i…] and after[j…] share, in the same order
  const common = Array.from({ length: before.length + 1 }, () => new Uint32Array(after.length + 1));
  for (let i = before.length - 1; i >= 0; i -= 1) {
    for (let j = after.length - 1; j >= 0; j -= 1) {
      common[i][j] = before[i] === after[j] ? common[i + 1][j + 1] + 1 : Math.max(common[i + 1][j], common[i][j + 1]);
    }
  }
  const changes = [];
  let change = null;
  let i = 0;
  let j = 0;
  while (i < before.length || j < after.length) {
    if (i < before.length && j < after.length && before[i] === after[j]) {
      change = null;
      i += 1;
      j += 1;
    } else {
      if (!change) {
        change = { from: i, to: i, lines: [] };
        changes.push(change);
      }
      if (i === before.length || (j < after.length && common[i][j + 1] >= common[i + 1][j])) {
        change.lines.push(after[j]);
        j += 1;
      } else {
        i += 1;
        change.to = i;
      }
    }
  }
  return changes;
};

// Puts together two versions that both started from `before`. Where they changed the same paragraph
// (one line in Markdown), it uses the one `keep` says: 'mine' or 'theirs'. Without `keep`, it gives
// back null, because then someone has to choose.
export const merge = (before, mine, theirs, keep) => {
  const lines = before.split('\n');
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const clash = (a, b) => a.from <= b.to && b.from <= a.to;
  let there = changesBetween(lines, theirs.split('\n'));
  let here = changesBetween(lines, mine.split('\n')).filter((a) => !there.some((b) => same(a, b)));
  if (here.some((a) => there.some((b) => clash(a, b)))) {
    if (!keep) return null;
    if (keep === 'mine') there = there.filter((b) => !here.some((a) => clash(a, b)));
    else here = here.filter((a) => !there.some((b) => clash(a, b)));
  }
  // From the bottom up, so the line numbers above stay right
  [...here, ...there].sort((a, b) => b.from - a.from).forEach((change) => lines.splice(change.from, change.to - change.from, ...change.lines));
  return lines.join('\n');
};

// Where position `at` is once the text has changed: the same if the change is further down, as far
// from the end if it's further up, or else found by the words around it
export const samePlace = (before, after, at) => {
  if (after.startsWith(before.slice(0, at))) return at;
  if (after.endsWith(before.slice(at))) return after.length - (before.length - at);
  const from = Math.max(0, at - 40);
  const found = after.indexOf(before.slice(from, at + 40));
  return found < 0 ? Math.min(at, after.length) : found + at - from;
};

// ---------- Editing: each helper takes the text and selection, returns the new ones ----------

// Wraps the selection, e.g. in ** for bold. With nothing selected, inserts `placeholder` selected.
export const wrap = (value, start, end, before, after = before, placeholder = 'text') => {
  const inner = value.slice(start, end) || placeholder;
  return {
    value: value.slice(0, start) + before + inner + after + value.slice(end),
    start: start + before.length,
    end: start + before.length + inner.length,
  };
};

// A link around the selection, with the address selected so you can paste it
export const link = (value, start, end) => {
  const label = value.slice(start, end) || 'link text';
  const inserted = `[${label}](https://)`;
  const urlStart = start + label.length + 3;
  return { value: value.slice(0, start) + inserted + value.slice(end), start: urlStart, end: urlStart + 8 };
};

// Makes the current line a heading or a quote (or plain text again, if it already is one)
export const setLineStart = (value, start, prefix) => {
  const lineStart = value.lastIndexOf('\n', start - 1) + 1;
  const lineEndIndex = value.indexOf('\n', start);
  const lineEnd = lineEndIndex === -1 ? value.length : lineEndIndex;
  const line = value.slice(lineStart, lineEnd);
  const plain = line.replace(/^(#{1,6}\s+|>\s?)/, '');
  const next = line.startsWith(prefix) ? plain : prefix + plain;
  const caret = lineStart + next.length;
  return { value: value.slice(0, lineStart) + next + value.slice(lineEnd), start: caret, end: caret };
};

// Puts a block (photos, a dropdown, a divider) on its own lines with a blank line before
// and after, which Markdown needs. `selectFrom`/`selectTo` are positions inside the block.
export const insertBlock = (value, at, block, selectFrom = block.length, selectTo = selectFrom) => {
  const before = value.slice(0, at);
  const after = value.slice(at);
  const lead = before === '' || before.endsWith('\n\n') ? '' : before.endsWith('\n') ? '\n' : '\n\n';
  let tail = '\n\n';
  if (after === '') tail = '\n';
  else if (after.startsWith('\n\n')) tail = '';
  else if (after.startsWith('\n')) tail = '\n';
  const base = before.length + lead.length;
  return { value: before + lead + block + tail + after, start: base + selectFrom, end: base + selectTo };
};

// Photos as <photo> blocks: one photo on its own, two or more in rows of two side by side.
// Returns the block and where its first (empty) caption is, so you can type it straight away.
export const photoBlock = (names) => {
  const photo = (name, indent = '') => `${indent}<photo src="${name}" caption="" />`;
  const parts = [];
  for (let i = 0; i < names.length; i += 2) {
    const pair = names.slice(i, i + 2);
    parts.push(
      pair.length === 1
        ? photo(pair[0])
        : `<photos>\n${pair.map((name) => photo(name, '  ')).join('\n')}\n</photos>`
    );
  }
  const block = parts.join('\n\n');
  return { block, caption: block.indexOf('caption=""') + 'caption="'.length };
};

// class="info" makes the text teal, like in the other dropdowns (src/css/index.css)
export const DROPDOWN = '<details>\n<summary>Title</summary>\n<div class="info">\n\nWrite what\'s hidden here.\n\n</div>\n</details>';

// ---------- Photos: the Photo bar (the <photo> at the cursor, and changes to it) ----------
// Attribute values can contain ">" (e.g. a <br> in a caption), so tags are read attribute by
// attribute, the same way plugins/gatsby-remark-photos reads them.

const ATTRIBUTES = `(?:\\s+[\\w-]+(?:\\s*=\\s*(?:"[^"]*"|'[^']*'))?)*`;
const PHOTO_TAG = new RegExp(`<photo\\b${ATTRIBUTES}\\s*\\/?>(?:\\s*<\\/photo>)?`, 'gi');
const PHOTO_ROW = new RegExp(`(<photos\\b${ATTRIBUTES}\\s*>)[\\s\\S]*?<\\/photos>`, 'gi');
const ATTRIBUTE = /([\w-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'))?/g;
const SIZES = ['small', 'medium', 'full'];

// The attributes of a <photo> or <photos> tag, and where each one is in the tag
const attributesOf = (tag) => {
  const open = tag.match(/^<photos?\b/i)[0].length;
  const close = tag.search(/\s*\/?>(?:\s*<\/photo>)?$/i);
  return [...tag.slice(open, close).matchAll(ATTRIBUTE)].map((match) => ({
    name: match[1].toLowerCase(),
    value: match[2] ?? match[3] ?? true,
    start: open + match.index,
    end: open + match.index + match[0].length,
  }));
};

const attribute = (tag, name) => attributesOf(tag).find((found) => found.name === name)?.value;

// The tag with one attribute set (text, or true for a single word like `wide`) or removed (null).
// The rest of the tag stays exactly as it was.
const withAttribute = (tag, name, value) => {
  const found = attributesOf(tag).find((each) => each.name === name);
  if (value === null) {
    if (!found) return tag;
    let start = found.start;
    while (start > 0 && /\s/.test(tag[start - 1])) start -= 1;
    return tag.slice(0, start) + tag.slice(found.end);
  }
  const text = value === true ? name : `${name}="${String(value).replace(/"/g, '&quot;')}"`;
  if (found) return tag.slice(0, found.start) + text + tag.slice(found.end);
  const close = tag.search(/\s*\/?>(?:\s*<\/photo>)?$/i);
  return `${tag.slice(0, close)} ${text}${tag.slice(close)}`;
};

// The text's blocks: runs of lines with no blank line between them, as { start, end }
const blocksOf = (value) => {
  const blocks = [];
  let start = -1;
  let offset = 0;
  for (const line of value.split('\n')) {
    if (line.trim()) {
      if (start === -1) start = offset;
    } else if (start !== -1) {
      blocks.push({ start, end: offset - 1 });
      start = -1;
    }
    offset += line.length + 1;
  }
  if (start !== -1) blocks.push({ start, end: value.length });
  return blocks;
};

// The block that is exactly this photo or row, or null if it shares its block with other text
// (e.g. a photo inside a dropdown, which can't be moved around on its own)
const blockOf = (value, start, end) => {
  const block = blocksOf(value).find((each) => each.start <= start && end <= each.end);
  if (!block) return null;
  return value.slice(block.start, start).trim() === '' && value.slice(end, block.end).trim() === '' ? block : null;
};

// The <photo> at the cursor, with its row (a <photos> block) if it's in one
const photoAt = (value, at) => {
  for (const match of value.matchAll(PHOTO_ROW)) {
    const start = match.index;
    const end = start + match[0].length;
    if (at < start || at > end) continue;
    const photos = [...match[0].matchAll(PHOTO_TAG)].map((tag) => ({
      start: start + tag.index,
      end: start + tag.index + tag[0].length,
      tag: tag[0],
    }));
    if (!photos.length) return null;
    const index = Math.max(0, photos.findIndex((photo) => photo.start <= at && at <= photo.end));
    return { row: { start, end, open: match[1] }, photos, index, photo: photos[index], block: blockOf(value, start, end) };
  }
  for (const match of value.matchAll(PHOTO_TAG)) {
    const photo = { start: match.index, end: match.index + match[0].length, tag: match[0] };
    if (photo.start <= at && at <= photo.end) {
      return { row: null, photos: [photo], index: 0, photo, block: blockOf(value, photo.start, photo.end) };
    }
  }
  return null;
};

// Puts photos in at the cursor. If that's in another photo, they go right after it (or its row)
// instead, so they can't end up inside its caption.
export const insertPhotos = (value, at, names) => {
  const { block, caption } = photoBlock(names);
  const found = photoAt(value, at);
  return insertBlock(value, found ? (found.row || found.photo).end : at, block, caption);
};

const rowText = (open, tags) => `${open}\n${tags.map((tag) => `  ${tag}`).join('\n')}\n</photos>`;

// In a row, `size` and `wide` don't apply
const forRow = (tag) => withAttribute(withAttribute(tag, 'size', null), 'wide', null);

// The photos of a block that is exactly one <photo> or one <photos> row, or null
const photosInBlock = (value, block) => {
  const text = value.slice(block.start, block.end).trim();
  const row = text.match(new RegExp(`^(<photos\\b${ATTRIBUTES}\\s*>)([\\s\\S]*?)<\\/photos>$`, 'i'));
  if (row) return { open: row[1], tags: [...row[2].matchAll(PHOTO_TAG)].map((tag) => tag[0]) };
  const single = text.match(new RegExp(`^<photo\\b${ATTRIBUTES}\\s*\\/?>(?:\\s*<\\/photo>)?$`, 'i'));
  return single ? { open: null, tags: [single[0]] } : null;
};

const replaceRange = (value, range, text) => ({
  value: value.slice(0, range.start) + text + value.slice(range.end),
  start: range.start,
  end: range.start,
});

// Moves the photo (or its whole row) past the block above (-1) or below (+1)
export const movePhoto = (value, at, direction) => {
  const found = photoAt(value, at);
  if (!found || !found.block) return null;
  const blocks = blocksOf(value);
  const k = blocks.findIndex((block) => block.start === found.block.start);
  const j = k + direction;
  if (j < 0 || j >= blocks.length) return null;
  const [first, second] = direction < 0 ? [blocks[j], blocks[k]] : [blocks[k], blocks[j]];
  const firstText = value.slice(first.start, first.end);
  const secondText = value.slice(second.start, second.end);
  const between = value.slice(first.end, second.start);
  const moved = direction < 0 ? first.start : first.start + secondText.length + between.length;
  const caret = moved + (found.photo.start - found.block.start);
  return {
    value: value.slice(0, first.start) + secondText + between + firstText + value.slice(second.end),
    start: caret,
    end: caret,
  };
};

// Puts the photo (or its row) side by side with the photo or row right after it
export const joinWithNext = (value, at) => {
  const found = photoAt(value, at);
  if (!found || !found.block) return null;
  const blocks = blocksOf(value);
  const after = blocks[blocks.findIndex((block) => block.start === found.block.start) + 1];
  const next = after && photosInBlock(value, after);
  if (!next) return null;
  const open = found.row ? found.row.open : next.open || '<photos>';
  const tags = [...found.photos.map((photo) => photo.tag), ...next.tags].map(forRow);
  let caret = found.block.start + open.length + 1;
  for (let i = 0; i < found.index; i += 1) caret += 2 + tags[i].length + 1;
  caret += 2;
  return {
    value: value.slice(0, found.block.start) + rowText(open, tags) + value.slice(after.end),
    start: caret,
    end: caret,
  };
};

// Takes the photo out of its row, keeping the order: the first photo goes above the row, any
// other below it. A row left with one photo becomes a single photo.
export const takeOutOfRow = (value, at) => {
  const found = photoAt(value, at);
  if (!found || !found.row || !found.block) return null;
  const rest = found.photos.filter((photo, i) => i !== found.index).map((photo) => photo.tag);
  const remaining = rest.length === 1 ? rest[0] : rowText(found.row.open, rest);
  const first = found.index === 0;
  const text = first ? `${found.photo.tag}\n\n${remaining}` : `${remaining}\n\n${found.photo.tag}`;
  const caret = found.block.start + (first ? 0 : remaining.length + 2);
  return { value: value.slice(0, found.block.start) + text + value.slice(found.block.end), start: caret, end: caret };
};

// Swaps the photo with its neighbour in the row: left (-1) or right (+1)
export const shiftInRow = (value, at, direction) => {
  const found = photoAt(value, at);
  if (!found || !found.row) return null;
  const j = found.index + direction;
  if (j < 0 || j >= found.photos.length) return null;
  const [a, b] = direction < 0 ? [found.photos[j], found.photos[found.index]] : [found.photos[found.index], found.photos[j]];
  const caret = direction < 0 ? a.start : a.start + b.tag.length + (b.start - a.end);
  return {
    value: value.slice(0, a.start) + b.tag + value.slice(a.end, b.start) + a.tag + value.slice(b.end),
    start: caret,
    end: caret,
  };
};

// A single photo's size: auto (from its shape), small, medium, full or wide
export const setPhotoSize = (value, at, size) => {
  const found = photoAt(value, at);
  if (!found || found.row) return null;
  const sized = withAttribute(found.photo.tag, 'size', SIZES.includes(size) ? size : null);
  return replaceRange(value, found.photo, withAttribute(sized, 'wide', size === 'wide' ? true : null));
};

// A row's width: wide (the default: it may be wider than the text) or narrow (inside the text column)
export const setRowWidth = (value, at, narrow) => {
  const found = photoAt(value, at);
  if (!found || !found.row) return null;
  const open = withAttribute(found.row.open, 'narrow', narrow ? true : null);
  const caret = found.photo.start + (open.length - found.row.open.length);
  return {
    value: value.slice(0, found.row.start) + open + value.slice(found.row.start + found.row.open.length),
    start: caret,
    end: caret,
  };
};

export const setCaption = (value, at, caption) => {
  const found = photoAt(value, at);
  return found ? replaceRange(value, found.photo, withAttribute(found.photo.tag, 'caption', caption)) : null;
};

// Takes the photo out of the text (its file stays in the post's folder)
export const removeFromPost = (value, at) => {
  const found = photoAt(value, at);
  if (!found) return null;
  if (found.row) {
    const rest = found.photos.filter((photo, i) => i !== found.index).map((photo) => photo.tag);
    if (rest.length === 1 && found.block) return replaceRange(value, found.block, rest[0]);
    return replaceRange(value, found.row, rowText(found.row.open, rest));
  }
  if (!found.block) return replaceRange(value, found.photo, '');
  const blocks = blocksOf(value);
  const k = blocks.findIndex((block) => block.start === found.block.start);
  if (blocks[k + 1]) return replaceRange(value, { start: found.block.start, end: blocks[k + 1].start }, '');
  const keep = blocks[k - 1] ? blocks[k - 1].end : found.block.start;
  return { value: value.slice(0, keep) + value.slice(found.block.end), start: keep, end: keep };
};

// What the Photo bar shows for the photo at the cursor, or null if the cursor isn't on one
export const photoAtCursor = (value, at) => {
  const found = photoAt(value, at);
  if (!found) return null;
  const tag = found.photo.tag;
  const caption = attribute(tag, 'caption');
  const size = attribute(tag, 'size');
  return {
    src: String(attribute(tag, 'src') || '').replace(/^\.\//, ''),
    caption: typeof caption === 'string' ? caption.replace(/&quot;/g, '"') : '',
    inRow: Boolean(found.row),
    index: found.index,
    count: found.photos.length,
    size: attribute(tag, 'wide') ? 'wide' : SIZES.includes(size) ? size : 'auto',
    narrow: Boolean(found.row && attribute(found.row.open, 'narrow')),
    canMoveUp: Boolean(movePhoto(value, at, -1)),
    canMoveDown: Boolean(movePhoto(value, at, 1)),
    canJoin: Boolean(joinWithNext(value, at)),
    canTakeOut: Boolean(takeOutOfRow(value, at)),
    canShiftLeft: Boolean(shiftInRow(value, at, -1)),
    canShiftRight: Boolean(shiftInRow(value, at, 1)),
  };
};

// Where the <photo> for a file is in the text. The file name may come from the page, where
// e.g. a .jpeg photo is served as .jpg, so any photo extension matches.
export const findPhoto = (value, fileName) => {
  const base = fileName.replace(/\.[^.]+$/, '');
  const src = new RegExp(`^(?:\\./)?${escapeRegExp(base)}\\.(?:jpe?g|png|gif|webp|heic)$`, 'i');
  for (const match of value.matchAll(PHOTO_TAG)) {
    if (src.test(String(attribute(match[0], 'src') || ''))) return { start: match.index, end: match.index + match[0].length };
  }
  return null;
};

// ---------- Finding text from the preview in the source ----------

const plain = (text) =>
  text
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/…/g, '...')
    .replace(/[–—]/g, '-');

const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Where the text of something clicked in the preview is in the Markdown.
// Looks for three words in a row (Markdown symbols and links may sit between them).
export const findInSource = (source, renderedText) => {
  const words = plain(renderedText)
    .split(/\s+/)
    .map((word) => word.replace(/^[^\w']+|[^\w']+$/g, ''))
    .filter(Boolean);
  const sizes = words.length >= 3 ? [3] : [words.length];
  for (const size of sizes) {
    for (let i = 0; size > 0 && i + size <= Math.min(words.length, 14); i += 1) {
      const pattern = new RegExp(words.slice(i, i + size).map(escapeRegExp).join('[\\W_]+'), 'i');
      const match = pattern.exec(source);
      if (match) return { start: match.index, end: match.index + match[0].length };
    }
  }
  return null;
};
