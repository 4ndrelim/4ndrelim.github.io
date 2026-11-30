// Photos in blog posts.
//
// In a post's index.md, put each photo block on its own lines, with a blank line before and after:
//
//   <photo src="view.jpg" caption="The view from the top" />
//
//   <photos>
//     <photo src="a.jpg" caption="Side by side, same height" />
//     <photo src="b.jpg" />
//   </photos>
//
// Options on <photo>:
//   caption="..."   shown under the photo (may contain <em>, <a> or <br>)
//   alt="..."       description for screen readers (defaults to the caption)
//   wide            wider than the text on wide screens (it grows to the right)
//   size="small"    small | medium | full (default: chosen from the photo's shape)
// Options on <photos>:
//   narrow          keep the row inside the text column (rows are wide by default)
//
// A plain Markdown image on its own line, ![alt](photo.jpg "caption"), becomes a <photo> too.
//
// This plugin is listed twice in gatsby-config.js, around gatsby-remark-images:
//   step "expand" (before) turns the blocks into <figure><img></figure> markup, which
//     gatsby-remark-images then resizes like any other image.
//   step "finish" (after) reads each photo's shape from the resized image, picks its width
//     (landscape photos fill the text column, portraits are narrower, rows share one height)
//     and tells the browser how wide it will be shown, so phones don't download big files.
//     It also fixes two things gatsby-remark-images gets wrong (see `sideways` and `addLink`).

const path = require('path');

const ATTRIBUTE = /([\w-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'))?/g;
const ATTRIBUTES = `((?:\\s+[\\w-]+(?:\\s*=\\s*(?:"[^"]*"|'[^']*'))?)*)`;
const PHOTO = new RegExp(`<photo\\b${ATTRIBUTES}\\s*\\/?>(?:\\s*<\\/photo>)?`, 'g');
const PHOTOS = new RegExp(`<photos\\b${ATTRIBUTES}\\s*>([\\s\\S]*?)<\\/photos>`, 'g');

const parseAttributes = (text) => {
  const attributes = {};
  for (const [, name, double, single] of text.matchAll(ATTRIBUTE)) {
    const value = double !== undefined ? double : single;
    attributes[name.toLowerCase()] = value === undefined ? true : value;
  }
  return attributes;
};

const stripTags = (text) => text.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
const quote = (text) => String(text).replace(/"/g, '&quot;');

const SIZES = ['small', 'medium', 'full'];

const figure = (photo, single) => {
  const classes = ['photo'];
  if (single) classes.push('photo--single');
  if (photo.wide) classes.push('photo--wide');
  if (SIZES.includes(photo.size)) classes.push(`photo--${photo.size}`);
  const caption = typeof photo.caption === 'string' && photo.caption.trim() ? photo.caption.trim() : '';
  const alt = typeof photo.alt === 'string' ? photo.alt : stripTags(caption);
  // data-src: the photo's file, for the finish step (it isn't in the final page)
  return (
    `<figure class="${classes.join(' ')}" data-src="${quote(photo.src)}">` +
    `<img src="${quote(photo.src)}" alt="${quote(alt)}">` +
    (caption ? `<figcaption>${caption}</figcaption>` : '') +
    `</figure>`
  );
};

const expandHtml = (html) =>
  html
    .replace(PHOTOS, (match, rowAttributes, inside) => {
      const row = parseAttributes(rowAttributes);
      const photos = [...inside.matchAll(PHOTO)].map(([, attributes]) => parseAttributes(attributes));
      if (photos.length === 0) return match;
      return `<div class="photos${row.narrow ? ' photos--narrow' : ''}">${photos.map((photo) => figure(photo, false)).join('')}</div>`;
    })
    .replace(PHOTO, (match, attributes) => {
      const photo = parseAttributes(attributes);
      return photo.src ? figure(photo, true) : match;
    });

// Width of the text column, and the most a wide photo or row can be (text column + 230px), in px
const TEXT = 700;
const WIDE = 930;
const GAP = 8;

const FIGURE = /<figure class="(photo[^"]*)"(?: data-src="([^"]*)")?>([\s\S]*?)<\/figure>/g;
const ROW = /<div class="photos([^"]*)">([\s\S]*?)<\/div>/g;

const ratioOf = (inside) => {
  const match = inside.match(/padding-bottom:\s*([\d.]+)%/);
  return match ? 100 / parseFloat(match[1]) : 1.5;
};

// Phone photos are often stored sideways, with a tag saying how to turn them (EXIF orientation
// 5-8 is a quarter turn). gatsby-remark-images measures the stored, unturned shape, so a portrait
// photo gets a landscape box and looks squashed. This finds those photos in a post, with the
// stored width / height of each.
const sideways = async (html, dir) => {
  const found = new Map();
  if (!dir) return found;
  for (const [, , src] of html.matchAll(FIGURE)) {
    if (!src || found.has(src) || !/\.(jpe?g|tiff?|webp)$/i.test(src)) continue;
    try {
      const { width, height, orientation } = await require('sharp')(path.join(dir, src)).metadata();
      if (orientation >= 5 && width && height) found.set(src, width / height);
    } catch (error) {
      // can't read it: leave the photo as gatsby-remark-images made it
    }
  }
  return found;
};

// A sideways photo's real shape is its stored shape turned, so its box (padding-bottom) is fixed.
// (The resized copies are already turned, and their widths in srcset are right.)
const turn = (inside, stored) =>
  inside.replace(/padding-bottom:\s*[\d.]+%/, `padding-bottom: ${(stored * 100).toFixed(4)}%`);

// gatsby-remark-images links each photo to its full-size copy, and the photo viewer opens photos
// through that link. But in a post with a raw-HTML <a> outside a paragraph (e.g. a link inside a
// dropdown), it wrongly decides every HTML photo is already inside a link and adds none.
// This adds the same link it would have: the widest JPEG/PNG copy, around the image.
const addLink = (inside) => {
  if (inside.includes('gatsby-resp-image-link')) return inside;
  const start = inside.match(/<span class="gatsby-resp-image-wrapper"[^>]*>/);
  const pictureEnd = inside.lastIndexOf('</picture>');
  const imgEnd = inside.match(/<img class="gatsby-resp-image-image"[^>]*>/);
  const end = pictureEnd !== -1 ? pictureEnd + '</picture>'.length : imgEnd ? imgEnd.index + imgEnd[0].length : -1;
  if (!start || end === -1) return inside;
  const fallback = inside.match(/<source srcset="([^"]+)"[^>]*type="image\/(?:jpeg|png)"/);
  const copies = (fallback ? fallback[1] : '')
    .split(',')
    .map((entry) => entry.trim().split(/\s+/))
    .filter(([url]) => url)
    .sort((a, b) => parseInt(b[1], 10) - parseInt(a[1], 10));
  const href = copies.length ? copies[0][0] : (inside.match(/<img class="gatsby-resp-image-image" src="([^"]+)"/) || [])[1];
  if (!href) return inside;
  const open = start.index + start[0].length;
  return (
    `${inside.slice(0, open)}<a class="gatsby-resp-image-link" href="${href}" style="display: block" target="_blank" rel="noopener">` +
    `${inside.slice(open, end)}</a>${inside.slice(end)}`
  );
};

// Whether position `at` in the html is inside an <a> (a photo there mustn't get a link of its own)
const insideLink = (html, at) => {
  const before = html.slice(0, at);
  return (before.match(/<a\b/gi) || []).length > (before.match(/<\/a>/gi) || []).length;
};
const shapeOf = (ratio) => (ratio >= 1.15 ? 'landscape' : ratio <= 0.87 ? 'portrait' : 'square');

const finishFigure = (classes, inside, ratio, sizes) =>
  `<figure class="${classes} photo--${shapeOf(ratio)}" style="--ratio: ${ratio.toFixed(3)}">` +
  inside.replace(/\ssizes="[^"]*"/g, ` sizes="${sizes}"`) +
  `</figure>`;

// Roughly how wide a single photo is shown (matches the photo styles in src/css/index.css)
const singleSizes = (classes, ratio) => {
  if (classes.includes('photo--wide')) return `(min-width: 1024px) ${WIDE}px, 100vw`;
  let percent = shapeOf(ratio) === 'landscape' ? 100 : shapeOf(ratio) === 'portrait' ? 62 : 80;
  if (classes.includes('photo--small')) percent = 45;
  if (classes.includes('photo--medium')) percent = 70;
  if (classes.includes('photo--full')) percent = 100;
  return `(min-width: 1024px) ${Math.round((TEXT * percent) / 100)}px, ${percent === 62 ? 85 : percent}vw`;
};

// `turned`: the post's sideways photos (see `sideways`)
const finishHtml = (html, turned = new Map()) => {
  const prepare = (src, inside, linkable) => {
    let content = turned.has(src) ? turn(inside, turned.get(src)) : inside;
    if (linkable) content = addLink(content);
    return { content, ratio: ratioOf(content) };
  };
  return html
    .replace(ROW, (match, rowClasses, inside, offset) => {
      const linkable = !insideLink(html, offset);
      const photos = [...inside.matchAll(FIGURE)].map(([, classes, src, content]) => ({ classes, ...prepare(src, content, linkable) }));
      if (photos.length === 0) return match;
      const total = photos.reduce((sum, photo) => sum + photo.ratio, 0);
      const rowWidth = rowClasses.includes('photos--narrow') ? TEXT : WIDE;
      const finished = photos.map(({ classes, content, ratio }) => {
        const share = ratio / total;
        const sizes = `(min-width: 1024px) ${Math.round((rowWidth - GAP * (photos.length - 1)) * share)}px, ${Math.round(share * 100)}vw`;
        return finishFigure(classes, content, ratio, sizes);
      });
      // --ratios and --count let the styles keep a row of tall photos within the screen height
      return `<div class="photos${rowClasses}" style="--ratios: ${total.toFixed(3)}; --count: ${photos.length}">${finished.join('')}</div>`;
    })
    .replace(FIGURE, (match, classes, src, inside, offset, whole) => {
      const { content, ratio } = prepare(src, inside, !insideLink(whole, offset));
      return finishFigure(classes, content, ratio, singleSizes(classes, ratio));
    });
};

const walk = (node, visit) => {
  if (!node.children) return;
  node.children.forEach((child, index) => {
    visit(child, index, node);
    walk(child, visit);
  });
};

const isOnlyImages = (paragraph) =>
  paragraph.children.some((child) => child.type === 'image') &&
  paragraph.children.every(
    (child) => child.type === 'image' || child.type === 'break' || (child.type === 'text' && !child.value.trim())
  );

module.exports = async ({ markdownAST, markdownNode, getNode }, { step = 'expand' } = {}) => {
  if (step === 'expand') {
    walk(markdownAST, (node, index, parent) => {
      if (node.type === 'html' && /<photos?\b/.test(node.value)) node.value = expandHtml(node.value);
      if (node.type === 'paragraph' && isOnlyImages(node)) {
        const photos = node.children
          .filter((child) => child.type === 'image')
          .map((image) => figure({ src: image.url, alt: image.alt || '', caption: image.title || '' }, true));
        parent.children[index] = { type: 'html', value: photos.join('\n') };
      }
    });
    return markdownAST;
  }
  // The post's folder, where its photo files are
  const file = markdownNode && getNode ? getNode(markdownNode.parent) : null;
  const nodes = [];
  walk(markdownAST, (node) => {
    if (node.type === 'html' && node.value.includes('class="photo')) nodes.push(node);
  });
  for (const node of nodes) node.value = finishHtml(node.value, await sideways(node.value, file && file.dir));
  return markdownAST;
};
