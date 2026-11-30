// Splits a line of text from gatsby-config.js into plain text and formatted parts:
//   [words](https://…)   a link
//   **words**            bold
//   _words_              italic. Only after a space, a "(" or the start of the line, so
//                        snake_case words and a *_* face are left alone.
// Formatting can be nested, e.g. _see [this](https://…)_ (components/rich-text handles that).

const LINK = /\[([^\]]+)\]\(([^)\s]+)\)/g;
const FORMAT = /\*\*(\S(?:[^*]*?\S)?)\*\*|(^|[\s(])_(\S(?:[^_]*?\S)?)_(?!\w)/g;
// Links are set aside behind this marker first, so underscores in their addresses
// can't be mistaken for italics
const MARK = '\u0000';
const HIDDEN_LINK = new RegExp(`${MARK}(\\d+)${MARK}`, 'g');

export const parseInline = (text) => {
  const links = [];
  const hidden = text.replace(LINK, (link) => `${MARK}${links.push(link) - 1}${MARK}`);
  const restore = (part) => part.replace(HIDDEN_LINK, (marker, index) => links[index]);

  const parts = [];
  // Plain text, with any links in it put back as link parts
  const addText = (part) => {
    let last = 0;
    for (const marker of part.matchAll(HIDDEN_LINK)) {
      if (marker.index > last) parts.push({ type: 'text', text: part.slice(last, marker.index) });
      const [, linkText, href] = links[marker[1]].match(/^\[([^\]]+)\]\(([^)\s]+)\)$/);
      parts.push({ type: 'link', text: linkText, href });
      last = marker.index + marker[0].length;
    }
    if (last < part.length) parts.push({ type: 'text', text: part.slice(last) });
  };

  let last = 0;
  for (const match of hidden.matchAll(FORMAT)) {
    const [whole, bold, before = '', italic] = match;
    // An italic match starts with the space or "(" before it, which stays plain text
    const start = match.index + (italic !== undefined ? before.length : 0);
    if (start > last) addText(hidden.slice(last, start));
    parts.push(bold !== undefined ? { type: 'bold', text: restore(bold) } : { type: 'italic', text: restore(italic) });
    last = match.index + whole.length;
  }
  if (last < hidden.length) addText(hidden.slice(last));
  return parts;
};
