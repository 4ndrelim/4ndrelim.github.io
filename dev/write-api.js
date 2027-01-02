// The server side of Write mode (http://localhost:8000/write/).
// Only used by `npm run develop` (see `developMiddleware` in gatsby-config.js), never on the live site.
// It lets the /write/ page list, read, save, create and delete posts, and add or remove photos
// in a post's folder, by reading and writing files in content/blog/. Deleting moves things to
// the Trash, so they can be put back. A save never replaces a change made somewhere else (e.g. in
// VS Code): it's refused, and Write mode takes that change in first.
//
// A post is identified by its folder inside content/blog/, e.g. "personal/krabi".
//
// Changes to this file take effect after restarting `npm run develop`.

const { execFileSync } = require('child_process');
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');

const categories = require('../src/categories');

const BLOG = path.join(__dirname, '..', 'content', 'blog');
const CATEGORY_IDS = categories.map((category) => category.id);
const PHOTO = /\.(jpe?g|png|gif|webp)$/i;
const HEIC = /\.(heic|heif)$/i;
// Photos bigger than this (longest side, in px) are scaled down when added, to keep the repo small
const LARGEST_PHOTO = 2400;

const sendJson = (res, status, body) => {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(body));
};

const readBody = (req) =>
  new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', (chunk) => chunks.push(chunk));
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });

// "personal/krabi" → its folder, refusing anything that isn't a post folder in content/blog
const postFolder = (id) => {
  const folder = path.resolve(BLOG, String(id || ''));
  const parts = path.relative(BLOG, folder).split(path.sep);
  if (parts.length !== 2 || parts.some((part) => !part || part === '..')) {
    throw new Error(`Not a post: ${id}`);
  }
  return folder;
};

// A short code for a post's text, different whenever the text is
const versionOf = (text) => crypto.createHash('sha1').update(text).digest('hex');

const field = (text, key) => {
  const match = text.match(new RegExp(`^${key}:\\s*(.*)$`, 'm'));
  if (!match) return '';
  const value = match[1].trim();
  return /^(["']).*\1$/.test(value) ? value.slice(1, -1) : value;
};

const listPosts = () =>
  fs
    .readdirSync(BLOG, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .flatMap((category) =>
      fs
        .readdirSync(path.join(BLOG, category.name), { withFileTypes: true })
        .filter((entry) => entry.isDirectory() && fs.existsSync(path.join(BLOG, category.name, entry.name, 'index.md')))
        .map((entry) => {
          const text = fs.readFileSync(path.join(BLOG, category.name, entry.name, 'index.md'), 'utf8');
          return {
            id: `${category.name}/${entry.name}`,
            category: category.name,
            slug: `/blog/${entry.name}/`,
            title: field(text, 'title') || entry.name,
            date: field(text, 'date'),
            draft: field(text, 'draft') === 'true',
          };
        })
    )
    .sort((a, b) => (a.date < b.date ? 1 : -1));

// "My New Post!" → "my-new-post", unique across all categories (the category isn't in the URL)
const newSlug = (title) => {
  const base =
    title
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'new-post';
  const taken = new Set(listPosts().map((post) => post.id.split('/')[1]));
  let slug = base;
  for (let n = 2; taken.has(slug); n += 1) slug = `${base}-${n}`;
  return slug;
};

// "IMG 1234.JPG" → "img-1234.jpg", not clashing with a photo already in the folder
const photoName = (folder, original) => {
  const ext = path.extname(original).toLowerCase();
  const base =
    path
      .basename(original, path.extname(original))
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'photo';
  let name = `${base}${ext}`;
  for (let n = 2; fs.existsSync(path.join(folder, name)); n += 1) name = `${base}-${n}${ext}`;
  return name;
};

// Scales a huge photo down (and turns it the right way up while at it).
// Photos that are already a sensible size, and GIFs, are saved exactly as they are.
// Uses sharp (installed with gatsby-plugin-sharp); if that fails, the photo is saved as it is.
const preparePhoto = async (buffer, ext) => {
  if (ext === '.gif') return buffer;
  try {
    const sharp = require('sharp');
    const { width = 0, height = 0 } = await sharp(buffer).metadata();
    if (Math.max(width, height) <= LARGEST_PHOTO) return buffer;
    const resized = sharp(buffer).rotate().resize({ width: LARGEST_PHOTO, height: LARGEST_PHOTO, fit: 'inside' });
    return (/jpe?g/.test(ext) ? resized.jpeg({ quality: 88 }) : resized).toBuffer();
  } catch (error) {
    return buffer;
  }
};

// Moves a file or folder to the Trash the way Finder does (so "Put Back" works), using macOS's
// own file manager through a tiny JavaScript for Automation script
const TRASH = `function run(argv) {
  ObjC.import('Foundation');
  const trashed = $();
  const error = $();
  const url = $.NSURL.fileURLWithPath(argv[0]);
  if (!$.NSFileManager.defaultManager.trashItemAtURLResultingItemURLError(url, trashed, error)) {
    throw new Error(ObjC.unwrap(error.localizedDescription));
  }
}`;
const moveToTrash = (file) => {
  if (process.platform !== 'darwin') throw new Error(`Write mode can only delete on a Mac. Delete ${file} yourself`);
  try {
    execFileSync('osascript', ['-l', 'JavaScript', '-e', TRASH, file], { stdio: 'pipe' });
  } catch (error) {
    throw new Error(`Couldn't move it to the Trash: ${String(error.stderr || error.message).trim()}`);
  }
};

// Whether the post's text uses a photo file. The same check as usesPhoto in src/write/text.js
const usesPhoto = (text, name) => {
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(^|["'(/=\\s])${escaped}(?=["')\\s>]|$)`, 'm').test(text);
};

// iPhone photos (HEIC) → JPEG, with macOS's own image converter (sips, what Preview uses).
// The photo you added isn't changed: this converts the copy the browser sent.
const heicToJpeg = (buffer) => {
  if (process.platform !== 'darwin') throw new Error('HEIC photos can only be converted on a Mac. Export them as JPEG first');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'write-heic-'));
  try {
    const input = path.join(dir, 'photo.heic');
    const output = path.join(dir, 'photo.jpg');
    fs.writeFileSync(input, buffer);
    execFileSync('sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', '90', input, '--out', output], { stdio: 'pipe' });
    return fs.readFileSync(output);
  } catch (error) {
    throw new Error(`Couldn't convert the HEIC photo: ${String(error.stderr || error.message).trim()}`);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
};

const routes = {
  'GET /posts': () => ({ posts: listPosts(), categories }),

  'GET /post': ({ query }) => {
    const text = fs.readFileSync(path.join(postFolder(query.id), 'index.md'), 'utf8');
    return { text, version: versionOf(text) };
  },

  // `version` is the version of the file that the new text started from. If the file has changed
  // since, nothing is saved and the changed file is sent back instead.
  'PUT /post': async ({ query, req }) => {
    const file = path.join(postFolder(query.id), 'index.md');
    const text = (await readBody(req)).toString('utf8');
    if (!text.startsWith('---')) throw new Error('A post must start with its --- frontmatter --- block');
    if (query.version && fs.existsSync(file)) {
      const current = fs.readFileSync(file, 'utf8');
      const version = versionOf(current);
      if (version !== query.version) return { changed: { text: current, version } };
    }
    fs.writeFileSync(file, text);
    return { savedAt: new Date().toISOString(), version: versionOf(text) };
  },

  'POST /new': async ({ req }) => {
    const { title = '', category } = JSON.parse((await readBody(req)).toString('utf8') || '{}');
    if (!CATEGORY_IDS.includes(category)) throw new Error(`Unknown category: ${category}`);
    const slug = newSlug(title);
    const folder = path.join(BLOG, category, slug);
    fs.mkdirSync(folder, { recursive: true });
    const text = [
      '---',
      `title: ${JSON.stringify(title.trim() || 'Untitled')}`,
      `date: ${JSON.stringify(new Date().toISOString())}`,
      'description: ""',
      'draft: true',
      '---',
      '',
      '',
    ].join('\n');
    fs.writeFileSync(path.join(folder, 'index.md'), text);
    return { id: `${category}/${slug}` };
  },

  'POST /move': async ({ query, req }) => {
    const folder = postFolder(query.id);
    const { category } = JSON.parse((await readBody(req)).toString('utf8') || '{}');
    if (!CATEGORY_IDS.includes(category)) throw new Error(`Unknown category: ${category}`);
    const target = path.join(BLOG, category, path.basename(folder));
    if (fs.existsSync(target)) throw new Error(`${category} already has a post called ${path.basename(folder)}`);
    fs.renameSync(folder, target);
    return { id: `${category}/${path.basename(folder)}` };
  },

  'GET /photos': ({ query }) => {
    const folder = postFolder(query.id);
    return { photos: fs.readdirSync(folder).filter((name) => PHOTO.test(name)).sort() };
  },

  'POST /photo': async ({ query, req }) => {
    const folder = postFolder(query.id);
    const original = String(query.name || 'photo.jpg');
    const heic = HEIC.test(original);
    if (!PHOTO.test(original) && !heic) throw new Error(`${original}: use a JPG, PNG, GIF, WebP or HEIC photo`);
    let photo = await readBody(req);
    if (heic) photo = heicToJpeg(photo);
    const name = photoName(folder, heic ? original.replace(HEIC, '.jpg') : original);
    fs.writeFileSync(path.join(folder, name), await preparePhoto(photo, path.extname(name)));
    return { name };
  },

  // Moves a photo the post doesn't use to the Trash. One still in the text is refused,
  // because the site couldn't be built without it.
  'POST /photo/delete': ({ query }) => {
    const folder = postFolder(query.id);
    const name = path.basename(String(query.name || ''));
    const file = path.join(folder, name);
    if (!PHOTO.test(name) || !fs.existsSync(file)) throw new Error(`There's no photo called ${name}`);
    if (usesPhoto(fs.readFileSync(path.join(folder, 'index.md'), 'utf8'), name)) {
      throw new Error(`${name} is still in the post. Take it out of the text first`);
    }
    moveToTrash(file);
    return { deleted: name };
  },

  // Moves the whole post folder (its text and photos) to the Trash
  'POST /delete': ({ query }) => {
    const folder = postFolder(query.id);
    if (!fs.existsSync(path.join(folder, 'index.md'))) throw new Error(`There's no post at ${query.id}`);
    moveToTrash(folder);
    return { deleted: query.id };
  },
};

// Small thumbnails for the photo strip in the editor, kept in memory while develop runs
const thumbnails = new Map();
const thumbnail = async (file) => {
  const key = `${file}:${fs.statSync(file).mtimeMs}`;
  if (!thumbnails.has(key)) {
    const sharp = require('sharp');
    thumbnails.set(key, await sharp(file).rotate().resize({ height: 160, withoutEnlargement: true }).jpeg({ quality: 75 }).toBuffer());
  }
  return thumbnails.get(key);
};

module.exports = (app) => {
  app.use('/__write', async (req, res, next) => {
    const url = new URL(req.originalUrl || req.url, 'http://localhost');
    const query = Object.fromEntries(url.searchParams);
    const route = url.pathname.replace(/^\/__write/, '') || '/';
    try {
      // GET /__write/thumbnail?id=…&name=… sends a small copy of a photo
      if (req.method === 'GET' && route === '/thumbnail') {
        const file = path.join(postFolder(query.id), path.basename(String(query.name || '')));
        if (!PHOTO.test(file) || !fs.existsSync(file)) return sendJson(res, 404, { error: 'No such photo' });
        let image;
        try {
          image = await thumbnail(file);
          res.setHeader('Content-Type', 'image/jpeg');
        } catch (error) {
          image = fs.readFileSync(file); // no sharp: send the photo itself
          res.setHeader('Content-Type', `image/${path.extname(file).slice(1).replace('jpg', 'jpeg')}`);
        }
        return res.end(image);
      }
      const handler = routes[`${req.method} ${route}`];
      if (!handler) return next();
      return sendJson(res, 200, await handler({ query, req }));
    } catch (error) {
      return sendJson(res, 400, { error: error.message });
    }
  });
};
