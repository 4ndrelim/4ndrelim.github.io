import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';

import StyleMenus from './style-menus';
import {
  DROPDOWN,
  findInSource,
  findPhoto,
  getField,
  insertBlock,
  insertPhotos,
  joinPost,
  joinWithNext,
  link,
  merge,
  movePhoto,
  photoAtCursor,
  readingStats,
  removeFromPost,
  samePlace,
  setCaption,
  setField,
  setLineStart,
  setPhotoSize,
  setRowWidth,
  shiftInRow,
  splitPost,
  takeOutOfRow,
  usesPhoto,
  wrap,
} from './text';
import { styleAt, styleText } from './text-style';

// Write mode: http://localhost:8000/write/ while `npm run develop` is running.
// Pick a post (or start one), edit it on the left, and the real post page on the right
// updates as you type. Changes are saved to content/blog/<category>/<post>/index.md.
// If that file is changed somewhere else (e.g. in VS Code), the change shows up here by itself.
// A post can also be put back to how it was when opened (Revert) or deleted, and photos
// it doesn't use can be removed. Deleting moves things to the Trash.
// The files are read and written by dev/write-api.js. This page is not part of the live site.

const SAVE_AFTER_MS = 700;
const CHECK_EVERY_MS = 2000; // how often to look for changes made to the file somewhere else

// The Photo bar's sizes for a photo on its own (see the photo styles in src/css/index.css)
const SIZE_OPTIONS = [
  ['auto', 'Auto', 'Sized from its shape: landscape fills the text column, portrait is narrower'],
  ['small', 'Small', 'About half the text column'],
  ['medium', 'Medium', 'About two thirds of the text column'],
  ['full', 'Full', 'The whole text column'],
  ['wide', 'Wide', 'Wider than the text on wide screens'],
];

// Shown when a photo is added before the text was clicked, so there's no telling where it should go
const CLICK_FIRST = 'Where should it go? Click that spot in the text, then click the photo below.';

const api = async (route, options = {}) => {
  const response = await fetch(`/__write${route}`, options);
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || `${response.status} ${response.statusText}`);
  return data;
};

const postQuery = (id) => `id=${encodeURIComponent(id)}`;

// Runs tasks one at a time, in the order they were asked for
const inTurn = (turns, task) => {
  const run = turns.current.then(task);
  turns.current = run.catch(() => {});
  return run;
};

// Changes the editor's text to `next` the way typing does, so ⌘Z and ⌘⇧Z undo and redo it
// like anything typed. (Setting the text directly would leave the browser's undo history
// out of step with the text.) Only the part that differs is replaced.
// Returns false if the browser couldn't do it.
const typeIn = (textarea, next) => {
  const current = textarea.value;
  if (current === next) return true;
  let start = 0;
  while (start < current.length && start < next.length && current[start] === next[start]) start += 1;
  let end = 0;
  while (
    end < current.length - start &&
    end < next.length - start &&
    current[current.length - 1 - end] === next[next.length - 1 - end]
  ) {
    end += 1;
  }
  const inserted = next.slice(start, next.length - end);
  textarea.focus();
  textarea.setSelectionRange(start, current.length - end);
  return document.execCommand(inserted ? 'insertText' : 'delete', false, inserted);
};

// Scrolls a textarea so that position `index` is a third of the way down
const scrollToIndex = (textarea, index) => {
  const mirror = document.createElement('div');
  const style = getComputedStyle(textarea);
  for (const prop of ['fontFamily', 'fontSize', 'lineHeight', 'letterSpacing', 'paddingLeft', 'paddingRight', 'borderLeftWidth', 'borderRightWidth']) {
    mirror.style[prop] = style[prop];
  }
  Object.assign(mirror.style, { position: 'absolute', visibility: 'hidden', whiteSpace: 'pre-wrap', overflowWrap: 'break-word', width: `${textarea.clientWidth}px` });
  mirror.textContent = textarea.value.slice(0, index);
  document.body.appendChild(mirror);
  textarea.scrollTop = Math.max(0, mirror.scrollHeight - textarea.clientHeight / 3);
  mirror.remove();
};

const classes = {
  app: 'fixed inset-0 flex flex-col bg-page text-ink text-sm',
  topBar: 'flex h-12 shrink-0 items-center gap-3 border-b border-line px-4',
  button: 'rounded border border-line px-2.5 py-1 hover:border-accent hover:text-accent disabled:opacity-40 disabled:hover:border-line disabled:hover:text-ink',
  activeButton: 'rounded border border-accent px-2.5 py-1 text-accent',
  sidebar: 'w-64 shrink-0 overflow-y-auto border-r border-line p-4',
  categoryLabel: 'mt-5 mb-1 text-[0.7rem] uppercase tracking-[0.12em] text-muted',
  postLink: 'block w-full truncate rounded px-2 py-1 text-left hover:bg-line',
  input: 'w-full rounded border border-line bg-transparent px-2.5 py-1.5 focus:border-accent focus:outline-none',
  label: 'mb-1 block text-[0.7rem] uppercase tracking-[0.12em] text-muted',
  editor: 'flex min-w-0 flex-1 flex-col border-r border-line',
  toolbar: 'flex flex-wrap items-center gap-1.5 border-b border-line px-4 py-2',
  textarea: 'min-h-0 flex-1 resize-none bg-transparent px-5 py-4 text-[15px] leading-7 focus:outline-none',
  photoStrip: 'flex shrink-0 items-center gap-2 overflow-x-auto border-t border-line px-4 py-2',
  photoBar: 'flex shrink-0 flex-wrap items-center gap-x-4 gap-y-2 border-b border-line bg-[var(--color-selection)] px-4 py-2',
  group: 'flex items-center gap-1',
  preview: 'flex min-w-0 flex-[1.15] flex-col',
  muted: 'text-muted',
};

const Write = () => {
  const [posts, setPosts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [id, setId] = useState(null);
  const [head, setHead] = useState('');
  const [body, setBody] = useState('');
  const [status, setStatus] = useState('');
  const [photos, setPhotos] = useState([]);
  const [showPosts, setShowPosts] = useState(true);
  const [newTitle, setNewTitle] = useState('');
  const [newCategory, setNewCategory] = useState('');
  const [device, setDevice] = useState('laptop');
  const [previewKey, setPreviewKey] = useState(0);
  const [cursor, setCursor] = useState(0); // where the cursor is in the text (null until you click in it)
  const [conflict, setConflict] = useState(null); // the file, when it and this page changed the same paragraph
  const [box, setBox] = useState(0); // goes up to start with a fresh text box

  const editorRef = useRef(null);
  const titleRef = useRef(null);
  const previewRef = useRef(null);
  const latest = useRef({ id: null, head: '', body: '' });
  const original = useRef({ head: '', body: '' }); // the post as it was when opened, for Revert
  const synced = useRef({ text: '', version: '' }); // the file when last read or saved here
  const dirty = useRef(false);
  const saveTimer = useRef(0);
  const turns = useRef(Promise.resolve()); // saving and checking the file take turns
  const retries = useRef(0); // preview reloads while a new post's page is being created

  const post = posts.find((p) => p.id === id);
  const { words, minutes } = readingStats(body);

  // ---------- Loading and saving ----------

  const loadPosts = useCallback(async () => {
    const data = await api('/posts');
    setPosts(data.posts);
    setCategories(data.categories);
    setNewCategory((current) => current || data.categories[0]?.id || '');
  }, []);

  const loadPhotos = useCallback(async (postId) => {
    setPhotos((await api(`/photos?${postQuery(postId)}`)).photos);
  }, []);

  // Shows a changed text, with the cursor and scroll position where they were. It gets a fresh
  // text box, so ⌘Z can't take out a change that was made somewhere else.
  const show = useCallback((text) => {
    const { id: postId, body: before } = latest.current;
    const parts = splitPost(text);
    const old = editorRef.current;
    const { selectionStart = 0, selectionEnd = 0, scrollTop = 0 } = old || {};
    const typing = old && document.activeElement === old;
    latest.current = { id: postId, ...parts };
    // flushSync: the new text is on the page before another key can be pressed
    flushSync(() => {
      setHead(parts.head);
      setBody(parts.body);
      setCursor((at) => samePlace(before, parts.body, at));
      if (parts.body !== before) setBox((count) => count + 1);
    });
    const textarea = editorRef.current;
    if (!textarea || textarea === old) return;
    if (typing) textarea.focus({ preventScroll: true });
    textarea.setSelectionRange(samePlace(before, parts.body, selectionStart), samePlace(before, parts.body, selectionEnd));
    textarea.scrollTop = scrollTop;
  }, []);

  // Takes in a file that was changed somewhere else, and keeps what was changed here too. If both
  // changed the same paragraph, it uses the one `keep` says ('mine' or 'theirs'). Without `keep`,
  // it asks (the bar above the text) and gives back false.
  const takeIn = useCallback(
    (file, keep) => {
      const before = synced.current.text;
      const here = joinPost(latest.current.head, latest.current.body);
      const text = merge(before, here, file.text, keep);
      if (text === null) {
        setConflict(file);
        setStatus('Not saved yet');
        return false;
      }
      // Revert should only take back what was changed here
      const opened = joinPost(original.current.head, original.current.body);
      original.current = splitPost(merge(before, opened, file.text, 'theirs'));
      synced.current = file;
      dirty.current = text !== file.text;
      setConflict(null);
      setStatus(text === here ? 'Saved' : 'Picked up changes made outside Write mode');
      if (text !== here) {
        show(text);
        loadPhotos(latest.current.id).catch(() => {});
      }
      return true;
    },
    [show, loadPhotos]
  );

  // Saves what isn't saved yet. Gives back false if it couldn't.
  const save = useCallback(() => {
    clearTimeout(saveTimer.current);
    const put = async () => {
      const { id: postId, head: h, body: b } = latest.current;
      if (!postId || !dirty.current) return true;
      dirty.current = false;
      setStatus('Saving…');
      const text = joinPost(h, b);
      const { version, changed } = await api(`/post?${postQuery(postId)}&version=${synced.current.version || ''}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'text/plain; charset=utf-8' },
        body: text,
      });
      if (changed) {
        // Nothing was saved: the file was changed somewhere else. Take that in, then save again
        dirty.current = true;
        return takeIn(changed) && put();
      }
      synced.current = { text, version };
      setConflict(null);
      setStatus('Saved');
      return true;
    };
    return inTurn(turns, put).catch((error) => {
      dirty.current = true;
      setStatus(`Couldn't save: ${error.message}`);
      return false;
    });
  }, [takeIn]);

  // Looks for changes made to the file somewhere else. While something here isn't saved yet, that's
  // left to save(), which finds the same changes.
  const checkFile = useCallback(
    () =>
      inTurn(turns, async () => {
        const { id: postId } = latest.current;
        if (!postId || dirty.current || document.hidden) return;
        const file = await api(`/post?${postQuery(postId)}`);
        if (latest.current.id === postId && !dirty.current && file.text !== synced.current.text) takeIn(file);
      }).catch(() => {}), // the dev server may be restarting: the next check tries again
    [takeIn]
  );

  useEffect(() => {
    const timer = setInterval(checkFile, CHECK_EVERY_MS);
    window.addEventListener('focus', checkFile);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', checkFile);
    };
  }, [checkFile]);

  const change = (nextHead, nextBody) => {
    latest.current = { ...latest.current, head: nextHead, body: nextBody };
    setHead(nextHead);
    setBody(nextBody);
    dirty.current = true;
    setStatus('Editing…');
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(save, SAVE_AFTER_MS);
  };

  const open = useCallback(
    async (postId) => {
      if (!(await save())) return;
      try {
        const file = await api(`/post?${postQuery(postId)}`);
        const parts = splitPost(file.text);
        latest.current = { id: postId, ...parts };
        original.current = parts;
        synced.current = file;
        dirty.current = false;
        setConflict(null);
        retries.current = 0;
        setId(postId);
        setHead(parts.head);
        setBody(parts.body);
        setCursor(null);
        setStatus('Saved');
        loadPhotos(postId);
        window.history.replaceState(null, '', `/write/?post=${encodeURIComponent(postId)}`);
      } catch (error) {
        setStatus(error.message);
      }
    },
    [save, loadPhotos]
  );

  useEffect(() => {
    loadPosts().catch((error) => setStatus(`Couldn't load posts: ${error.message}`));
    const wanted = new URLSearchParams(window.location.search).get('post');
    // Not if it's open already: this runs again when this file is changed while the page is open
    if (wanted && wanted !== latest.current.id) open(wanted);
    const warn = (event) => {
      if (dirty.current) {
        save();
        event.preventDefault();
        event.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [loadPosts, open, save]);

  const createPost = async (event) => {
    event.preventDefault();
    if (!(await save())) return;
    try {
      const { id: postId } = await api('/new', {
        method: 'POST',
        body: JSON.stringify({ title: newTitle, category: newCategory }),
      });
      setNewTitle('');
      await loadPosts();
      await open(postId);
      setStatus('New draft created. Its preview appears in a few seconds');
      requestAnimationFrame(() => editorRef.current?.focus());
    } catch (error) {
      setStatus(error.message);
    }
  };

  const moveTo = async (category) => {
    if (!(await save())) return;
    try {
      const { id: postId } = await api(`/move?${postQuery(id)}`, { method: 'POST', body: JSON.stringify({ category }) });
      latest.current = { ...latest.current, id: postId }; // anything typed meanwhile is saved in its new place
      await loadPosts();
      await open(postId);
    } catch (error) {
      setStatus(error.message);
    }
  };

  // Moves the open post's folder (its text and photos) to the Trash
  const deletePost = async () => {
    if (!post) return;
    const count = photos.length;
    const contents = count ? `the text and ${count === 1 ? '1 photo' : `${count} photos`}` : 'the text';
    if (!window.confirm(`Delete “${post.title}”?\n\nIts folder (${contents}) goes to the Trash, so you can put it back from there.`)) return;
    if (!(await save())) return;
    const deleting = { ...latest.current };
    latest.current = { id: null, head: '', body: '' }; // nothing left to save
    try {
      await api(`/delete?${postQuery(deleting.id)}`, { method: 'POST' });
      setId(null);
      setHead('');
      setBody('');
      setPhotos([]);
      window.history.replaceState(null, '', '/write/');
      await loadPosts();
      setStatus(`Moved “${post.title}” to the Trash`);
    } catch (error) {
      latest.current = deleting;
      setStatus(`Couldn't delete: ${error.message}`);
    }
  };

  // Replaces the whole post the way typing does, so ⌘Z brings back the text that was there
  const retype = ({ head: h, body: b }) => {
    latest.current = { ...latest.current, head: h };
    if (editorRef.current) typeIn(editorRef.current, b);
    change(h, b);
  };

  // Puts the post back to how it was when it was opened. ⌘Z brings the changes back.
  const revert = () => {
    if (!window.confirm("Put this post back to how it was when you opened it?\n\nPhotos you added stay in its folder. Remove any you don't need with the × on them.")) return;
    retype(original.current);
  };

  // The same paragraph was changed here and in the file: keeps one of the two, 'mine' or 'theirs'.
  // What was changed in other paragraphs is kept either way.
  const choose = (keep) => {
    const here = joinPost(latest.current.head, latest.current.body);
    const theirs = merge(synced.current.text, here, conflict.text, 'theirs');
    takeIn(conflict, 'mine');
    if (keep === 'theirs') retype(splitPost(theirs));
    editorRef.current.focus({ preventScroll: true });
    save();
  };

  // ---------- Editing ----------

  const field = (key) => getField(head, key);
  const setFieldValue = (key, value) => change(setField(head, key, value), body);

  // Runs one of the text.js helpers on the editor's text and selection
  const edit = (helper) => {
    const textarea = editorRef.current;
    if (!textarea) return;
    const result = helper(textarea.value, textarea.selectionStart, textarea.selectionEnd);
    if (!result) return;
    // If the browser can't make the change itself, set the text directly (⌘Z won't undo it then)
    if (!typeIn(textarea, result.value)) change(latest.current.head, result.value);
    const select = () => {
      textarea.focus();
      textarea.setSelectionRange(result.start, result.end);
    };
    select();
    setCursor(result.start);
    requestAnimationFrame(select);
  };

  // Colours the selected words, or changes their font (null: back to normal)
  const applyStyle = (property, css) => {
    const textarea = editorRef.current;
    if (!textarea) return;
    const result = styleText(textarea.value, textarea.selectionStart, textarea.selectionEnd, property, css);
    if (result.problem) setStatus(result.problem);
    else edit(() => result);
  };

  const insert = (block, selectFrom, selectTo) =>
    edit((value, start) => insertBlock(value, start, block, selectFrom, selectTo));

  // Photos go in at the cursor. Without one in the text yet, it asks for a spot instead of guessing.
  const placePhotos = (names) => {
    if (cursor === null && body.trim()) setStatus(CLICK_FIRST);
    else edit((value, start) => insertPhotos(value, start, names));
  };

  const addPhotos = async (files) => {
    const list = [...files].filter((file) => file.type.startsWith('image/') || /\.(jpe?g|png|gif|webp|heic)$/i.test(file.name));
    if (!list.length || !latest.current.id) return;
    setStatus(`Adding ${list.length === 1 ? 'a photo' : `${list.length} photos`}…`);
    const names = [];
    for (const file of list) {
      try {
        const { name } = await api(`/photo?${postQuery(latest.current.id)}&name=${encodeURIComponent(file.name || 'pasted.png')}`, {
          method: 'POST',
          body: file,
        });
        names.push(name);
      } catch (error) {
        setStatus(error.message);
      }
    }
    if (names.length) {
      placePhotos(names);
      loadPhotos(latest.current.id);
    }
  };

  // Moves a photo this post doesn't use to the Trash
  const removePhoto = async (name) => {
    if (!window.confirm(`Move ${name} to the Trash?\n\nIt isn't used in this post.`)) return;
    if (!(await save())) return; // the server checks the saved text
    try {
      await api(`/photo/delete?${postQuery(id)}&name=${encodeURIComponent(name)}`, { method: 'POST' });
      setStatus(`Moved ${name} to the Trash`);
    } catch (error) {
      setStatus(error.message);
    }
    loadPhotos(id);
  };

  const onKeyDown = (event) => {
    if (!(event.metaKey || event.ctrlKey)) return;
    const key = event.key.toLowerCase();
    const actions = {
      b: () => edit((v, s, e) => wrap(v, s, e, '**')),
      i: () => edit((v, s, e) => wrap(v, s, e, '_')),
      k: () => edit(link),
      s: () => save(),
    };
    if (actions[key]) {
      event.preventDefault();
      actions[key]();
    }
  };

  const filesIn = (event) => event.dataTransfer?.files?.length || event.clipboardData?.files?.length;

  // ---------- Preview: the real post page ----------

  // Clicking something in the preview finds it in the editor
  const locate = useCallback((element) => {
    const textarea = editorRef.current;
    if (!textarea) return;
    if (element.matches('article h1')) {
      titleRef.current?.focus();
      return;
    }
    // A photo is found by its file name, which also opens the Photo bar for it
    if (element.matches('figure')) {
      const file = (element.querySelector('img')?.getAttribute('src') || '').split('/').pop().split('?')[0];
      const photo = file && findPhoto(latest.current.body, decodeURIComponent(file));
      if (photo) {
        textarea.focus();
        textarea.setSelectionRange(photo.start, photo.end);
        setCursor(photo.start);
        scrollToIndex(textarea, photo.start);
        return;
      }
    }
    const text = element.matches('figure')
      ? element.querySelector('figcaption')?.textContent || element.querySelector('img')?.getAttribute('alt') || ''
      : element.textContent;
    const found = findInSource(latest.current.body, text);
    if (!found) {
      setStatus("Couldn't find that in the text");
      return;
    }
    textarea.focus();
    textarea.setSelectionRange(found.start, found.end);
    setCursor(found.start);
    scrollToIndex(textarea, found.start);
  }, []);

  const onPreviewLoad = () => {
    const doc = previewRef.current?.contentDocument;
    if (!doc) return;
    // Works for the post even though develop draws it after the page has loaded.
    // It listens first (capture), so clicking a photo finds it instead of opening the
    // photo viewer, which leaves clicks alone once they're marked with preventDefault.
    doc.addEventListener(
      'click',
      (event) => {
        const element = event.target.closest(
          '.blog-content p, .blog-content li, .blog-content h2, .blog-content h3, .blog-content h4, .blog-content blockquote, .blog-content figure, .blog-content summary, article h1'
        );
        if (!element) return;
        if (event.target.closest('a')) event.preventDefault();
        locate(element);
      },
      true
    );
    // A new post's page takes a few seconds to exist: reload the preview until it does
    setTimeout(() => {
      if (previewRef.current?.contentDocument !== doc || doc.querySelector('.blog-content')) return;
      if (retries.current < 20) {
        retries.current += 1;
        setPreviewKey((key) => key + 1);
      }
    }, 2500);
  };

  const used = new Set(photos.filter((name) => usesPhoto(body, name)));
  const changed = head !== original.current.head || body !== original.current.body;

  // ---------- Photo bar: the photo at the cursor ----------

  const photo = id ? photoAtCursor(body, cursor) : null;

  // The colour and font at the cursor, shown on their toolbar buttons
  const colour = useMemo(() => styleAt(body, cursor, 'color'), [body, cursor]);
  const font = useMemo(() => styleAt(body, cursor, 'font-family'), [body, cursor]);

  // A caption is put into the text when you press Enter or leave the box
  const applyCaption = (event) => {
    const caption = event.target.value;
    if (!photo || caption === photo.caption) return;
    const next = event.relatedTarget; // where focus was going, if anywhere
    edit((value, start) => setCaption(value, start, caption));
    if (next && next !== editorRef.current) next.focus();
  };

  // ---------- Layout ----------

  return (
    <div className={classes.app}>
      <header className={classes.topBar}>
        <button type="button" className={classes.button} onClick={() => setShowPosts((show) => !show)}>
          {showPosts ? 'Hide posts' : 'Posts'}
        </button>
        <span className="font-semibold">Write</span>
        <span className={`truncate ${classes.muted}`}>{post ? post.title : 'Pick a post, or start a new one'}</span>
        <span className={`ml-auto shrink-0 ${classes.muted}`}>
          {id && `${status} · ${words.toLocaleString()} words · ${minutes} min read`}
          {!id && status}
        </span>
        {post && (
          <>
            <button type="button" className={classes.button} disabled={!changed} title="Undo every change since you opened this post" onClick={revert}>
              Revert
            </button>
            <button type="button" className={classes.button} title="Move this post and its photos to the Trash" onClick={deletePost}>
              Delete
            </button>
            <a className={classes.button} href={post.slug} target="_blank" rel="noreferrer">
              Open post ↗
            </a>
          </>
        )}
      </header>

      <div className="flex min-h-0 flex-1">
        {showPosts && (
          <aside className={classes.sidebar}>
            <form onSubmit={createPost} className="space-y-2">
              <p className={classes.label}>New post</p>
              <input className={classes.input} placeholder="Title" value={newTitle} onChange={(event) => setNewTitle(event.target.value)} />
              <div className="flex gap-2">
                <select className={classes.input} value={newCategory} onChange={(event) => setNewCategory(event.target.value)}>
                  {categories.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.label}
                    </option>
                  ))}
                </select>
                <button type="submit" className={classes.button} disabled={!newTitle.trim()}>
                  Create
                </button>
              </div>
              <p className={classes.muted}>New posts start as drafts.</p>
            </form>
            {categories.map((category) => (
              <div key={category.id}>
                <p className={classes.categoryLabel}>{category.label}</p>
                {posts
                  .filter((p) => p.category === category.id)
                  .map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => open(p.id)}
                      className={`${classes.postLink} ${p.id === id ? 'text-accent' : ''}`}
                      title={p.title}
                    >
                      {p.title}
                      {p.draft && <span className={`ml-1.5 ${classes.muted}`}>draft</span>}
                    </button>
                  ))}
              </div>
            ))}
          </aside>
        )}

        <section className={classes.editor}>
          {!id ? (
            <div className="m-auto max-w-sm space-y-3 p-8 text-center text-secondary">
              <p className="text-base text-ink">Pick a post on the left, or start a new one.</p>
              <p>
                You write here, and the real post page next to it updates as you type. Everything is saved to the post's
                index.md automatically, and changes made to that file in VS Code show up here.
              </p>
            </div>
          ) : (
            <>
              <div className="grid shrink-0 grid-cols-6 gap-3 border-b border-line px-4 py-3">
                <label className="col-span-6">
                  <span className={classes.label}>Title</span>
                  <input ref={titleRef} className={`${classes.input} text-base font-semibold`} value={field('title')} onChange={(event) => setFieldValue('title', event.target.value)} />
                </label>
                <label className="col-span-6">
                  <span className={classes.label}>Description (shown in post lists)</span>
                  <input className={classes.input} value={field('description')} onChange={(event) => setFieldValue('description', event.target.value)} />
                </label>
                <label className="col-span-2">
                  <span className={classes.label}>Category</span>
                  <select className={classes.input} value={post?.category || id.split('/')[0]} onChange={(event) => moveTo(event.target.value)}>
                    {categories.map((category) => (
                      <option key={category.id} value={category.id}>
                        {category.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="col-span-2">
                  <span className={classes.label}>Date</span>
                  <input
                    type="date"
                    className={classes.input}
                    value={field('date').slice(0, 10)}
                    onChange={(event) => {
                      const time = field('date').includes('T') ? field('date').slice(10) : 'T12:00:00.000Z';
                      if (event.target.value) setFieldValue('date', `${event.target.value}${time}`);
                    }}
                  />
                </label>
                <label className="col-span-2 flex items-end gap-2 pb-1.5">
                  <input type="checkbox" className="h-4 w-4 accent-[#b4532a]" checked={field('draft') === 'true'} onChange={(event) => setFieldValue('draft', event.target.checked)} />
                  <span>Draft (only in develop)</span>
                </label>
              </div>

              <div className={classes.toolbar}>
                <button type="button" className={classes.button} title="Bold (⌘B)" onClick={() => edit((v, s, e) => wrap(v, s, e, '**'))}>
                  <b>B</b>
                </button>
                <button type="button" className={classes.button} title="Italic (⌘I)" onClick={() => edit((v, s, e) => wrap(v, s, e, '_'))}>
                  <i>I</i>
                </button>
                <StyleMenus colour={colour} font={font} onStyle={applyStyle} />
                <button type="button" className={classes.button} title="Section heading: ## (shows in Contents)" onClick={() => edit((v, s) => setLineStart(v, s, '## '))}>
                  Heading
                </button>
                <button type="button" className={classes.button} title="Heading inside a section: ### (shows in Contents, indented)" onClick={() => edit((v, s) => setLineStart(v, s, '### '))}>
                  Subheading
                </button>
                <button type="button" className={classes.button} title="Link (⌘K)" onClick={() => edit(link)}>
                  Link
                </button>
                <button type="button" className={classes.button} title="Quote" onClick={() => edit((v, s) => setLineStart(v, s, '> '))}>
                  Quote
                </button>
                <button type="button" className={classes.button} title="A dropdown readers can open" onClick={() => insert(DROPDOWN, '<details>\n<summary>'.length, '<details>\n<summary>Title'.length)}>
                  Dropdown
                </button>
                <button type="button" className={classes.button} title="A line across the page" onClick={() => insert('---')}>
                  Divider
                </button>
                <span className="mx-1 h-5 w-px bg-line" />
                <label className={`${classes.button} cursor-pointer`} title="Add photos from your computer (or drag them into the text)">
                  Add photos
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    className="hidden"
                    onChange={(event) => {
                      addPhotos(event.target.files);
                      event.target.value = '';
                    }}
                  />
                </label>
              </div>

              {/* Photo bar: shown while the cursor is on a photo (or a photo in the preview was clicked) */}
              {photo && (
                <div className={classes.photoBar} aria-label="Photo">
                  <span className="flex min-w-0 items-center gap-2">
                    <img
                      src={`/__write/thumbnail?${postQuery(id)}&name=${encodeURIComponent(photo.src)}`}
                      alt=""
                      className="h-9 w-9 shrink-0 rounded object-cover"
                    />
                    <span className="min-w-0 truncate" title={photo.src}>
                      <span className="font-semibold">{photo.src}</span>
                      <span className={classes.muted}>
                        {photo.inRow ? ` · ${photo.index + 1} of ${photo.count} side by side` : ' · on its own'}
                      </span>
                    </span>
                  </span>
                  <span className={classes.group}>
                    <button type="button" className={classes.button} disabled={!photo.canMoveUp} title="Move it above the paragraph before it" onClick={() => edit((v, s) => movePhoto(v, s, -1))}>
                      ↑ Up
                    </button>
                    <button type="button" className={classes.button} disabled={!photo.canMoveDown} title="Move it below the paragraph after it" onClick={() => edit((v, s) => movePhoto(v, s, 1))}>
                      ↓ Down
                    </button>
                  </span>
                  <span className={classes.group}>
                    {photo.inRow && (
                      <>
                        <button type="button" className={classes.button} disabled={!photo.canShiftLeft} title="Swap with the photo on its left" onClick={() => edit((v, s) => shiftInRow(v, s, -1))}>
                          ◀
                        </button>
                        <button type="button" className={classes.button} disabled={!photo.canShiftRight} title="Swap with the photo on its right" onClick={() => edit((v, s) => shiftInRow(v, s, 1))}>
                          ▶
                        </button>
                        <button type="button" className={classes.button} disabled={!photo.canTakeOut} title="Show it on its own, just above or below the row" onClick={() => edit(takeOutOfRow)}>
                          Take out of row
                        </button>
                      </>
                    )}
                    <button type="button" className={classes.button} disabled={!photo.canJoin} title="Put it side by side with the photo (or row of photos) right after it" onClick={() => edit(joinWithNext)}>
                      Side by side with next
                    </button>
                  </span>
                  {photo.inRow ? (
                    <span className={classes.group}>
                      <span className={`mr-1 ${classes.muted}`}>Row</span>
                      <button type="button" className={photo.narrow ? classes.button : classes.activeButton} title="Wider than the text on wide screens" onClick={() => edit((v, s) => setRowWidth(v, s, false))}>
                        Wide
                      </button>
                      <button type="button" className={photo.narrow ? classes.activeButton : classes.button} title="Inside the text column" onClick={() => edit((v, s) => setRowWidth(v, s, true))}>
                        Narrow
                      </button>
                    </span>
                  ) : (
                    <span className={classes.group}>
                      <span className={`mr-1 ${classes.muted}`}>Size</span>
                      {SIZE_OPTIONS.map(([size, label, title]) => (
                        <button key={size} type="button" className={photo.size === size ? classes.activeButton : classes.button} title={title} onClick={() => edit((v, s) => setPhotoSize(v, s, size))}>
                          {label}
                        </button>
                      ))}
                    </span>
                  )}
                  <label className="flex min-w-[16rem] flex-1 items-center gap-2">
                    <span className={classes.muted}>Caption</span>
                    <input
                      // A fresh box for each photo
                      key={`${photo.src}-${photo.index}-${photo.inRow}`}
                      className={`${classes.input} bg-page`}
                      defaultValue={photo.caption}
                      placeholder="None (press Enter to apply)"
                      onKeyDown={(event) => {
                        if (event.key === 'Enter') {
                          event.preventDefault();
                          applyCaption(event);
                        }
                      }}
                      onBlur={applyCaption}
                    />
                  </label>
                  <button type="button" className={classes.button} title="Take it out of the text (the file stays in the post's folder)" onClick={() => edit(removeFromPost)}>
                    Remove from post
                  </button>
                </div>
              )}

              {conflict && (
                <div className={classes.photoBar} role="alert">
                  <span className="min-w-0 flex-1">
                    What you just changed here was also changed outside Write mode, so it isn't saved yet.
                  </span>
                  <span className={classes.group}>
                    <button type="button" className={classes.button} title="Saves what you wrote here instead of the other version" onClick={() => choose('mine')}>
                      Keep mine
                    </button>
                    <button type="button" className={classes.button} title="Replaces what you wrote here. ⌘Z brings it back" onClick={() => choose('theirs')}>
                      Use the other version
                    </button>
                  </span>
                </div>
              )}

              {status === CLICK_FIRST && (
                <div className={classes.photoBar} role="status">
                  {CLICK_FIRST}
                </div>
              )}

              <textarea
                // A fresh editor for each post, so ⌘Z never brings back another post's text.
                // Also after a change made somewhere else, so ⌘Z never takes it out.
                key={`${id} ${box}`}
                ref={editorRef}
                className={classes.textarea}
                value={body}
                spellCheck
                placeholder="Start writing. Drag photos in, or paste them."
                onChange={(event) => change(latest.current.head, event.target.value)}
                onSelect={(event) => setCursor(event.target.selectionStart)}
                onKeyDown={onKeyDown}
                onBlur={save}
                onDragOver={(event) => filesIn(event) && event.preventDefault()}
                onDrop={(event) => {
                  if (!filesIn(event)) return;
                  event.preventDefault();
                  addPhotos(event.dataTransfer.files);
                }}
                onPaste={(event) => {
                  if (!filesIn(event)) return;
                  event.preventDefault();
                  addPhotos(event.clipboardData.files);
                }}
              />

              <div className={classes.photoStrip}>
                <span className={`shrink-0 ${classes.muted}`}>
                  {photos.length ? 'Photos in this post (click to add; a dot means not used yet):' : 'No photos yet. Drag some into the text.'}
                </span>
                {photos.map((name) => (
                  <div key={name} className="group relative shrink-0">
                    <button
                      type="button"
                      title={`${name}${used.has(name) ? '' : ' (not used yet)'}`}
                      className="block"
                      onClick={() => placePhotos([name])}
                    >
                      <img src={`/__write/thumbnail?${postQuery(id)}&name=${encodeURIComponent(name)}`} alt={name} loading="lazy" className="h-12 rounded object-cover" />
                    </button>
                    {!used.has(name) && (
                      <>
                        <span className="pointer-events-none absolute right-0.5 top-0.5 h-2 w-2 rounded-full bg-accent transition-opacity group-focus-within:opacity-0 group-hover:opacity-0" />
                        {/* Shows on hover (or keyboard focus): moves the unused photo to the Trash */}
                        <button
                          type="button"
                          aria-label={`Remove ${name}`}
                          title="Move to the Trash (not used in this post)"
                          onClick={() => removePhoto(name)}
                          className="absolute right-0.5 top-0.5 flex h-5 w-5 items-center justify-center rounded-full border border-line bg-page text-[13px] leading-none text-secondary opacity-0 shadow-sm transition-opacity hover:border-accent hover:text-accent focus:opacity-100 group-hover:opacity-100"
                        >
                          ×
                        </button>
                      </>
                    )}
                  </div>
                ))}
              </div>
            </>
          )}
        </section>

        <section className={classes.preview}>
          <div className="flex shrink-0 items-center gap-1.5 border-b border-line px-4 py-2">
            <span className={`mr-2 ${classes.muted}`}>Preview</span>
            {['laptop', 'phone'].map((name) => (
              <button key={name} type="button" className={device === name ? classes.activeButton : classes.button} onClick={() => setDevice(name)}>
                {name === 'laptop' ? 'Laptop' : 'Phone'}
              </button>
            ))}
            <button type="button" className={classes.button} onClick={() => setPreviewKey((key) => key + 1)}>
              Reload
            </button>
            <span className={`ml-auto ${classes.muted}`}>Click anything in the preview to find it in the text</span>
          </div>
          <div className="flex min-h-0 flex-1 justify-center bg-line">
            {post ? (
              <iframe
                key={`${post.slug}-${previewKey}`}
                ref={previewRef}
                title="Preview"
                src={post.slug}
                onLoad={onPreviewLoad}
                className={device === 'phone' ? 'my-4 h-[calc(100%-2rem)] w-[390px] rounded-xl border border-line bg-page shadow' : 'h-full w-full bg-page'}
              />
            ) : (
              <p className={`m-auto ${classes.muted}`}>The post appears here.</p>
            )}
          </div>
        </section>
      </div>
    </div>
  );
};

export default Write;

export const Head = () => (
  <>
    <title>Write · Andre Lin</title>
    <meta name="robots" content="noindex" />
  </>
);
