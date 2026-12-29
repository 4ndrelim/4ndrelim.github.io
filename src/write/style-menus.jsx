import React, { useEffect, useRef, useState } from 'react';

// The Colour and Font menus in Write mode's toolbar. They only pick a value: the text is
// changed by text-style.js.

// What each colour is for. The values are set at the top of src/css/index.css, so changing
// one there changes it in every post.
const COLOURS = [
  ['var(--color-thoughts)', 'Ink blue: personal thoughts'],
  ['var(--color-conversation)', 'Mauve: conversations'],
  ['var(--color-aside)', 'Teal: text in dropdowns, big quotes'],
  ['var(--color-quote)', 'Slate grey: quotes from elsewhere, side notes'],
  ['var(--color-accent)', 'Clay: questions (also the colour of links)'],
  ['var(--color-caption)', 'Warm umber: photo captions (added to them automatically)'],
];

// Fonts readers already have, so nothing is downloaded. Each lists fallbacks for other devices.
const FONTS = [
  ['Serif', "Georgia, 'Times New Roman', serif"],
  ['Elegant', "Palatino, 'Palatino Linotype', 'Book Antiqua', serif"],
  ['Helvetica', "'Helvetica Neue', Arial, sans-serif"],
  ['Typewriter', "'Courier New', Courier, monospace"],
  ['Handwritten', "'Bradley Hand', 'Segoe Print', 'Comic Sans MS', cursive"],
];

// Your own colours are remembered in this browser, latest first
const RECENT_KEY = 'write-recent-colours';
const MOST_RECENT = 6;

const readRecent = () => {
  try {
    const saved = JSON.parse(window.localStorage.getItem(RECENT_KEY));
    return Array.isArray(saved) ? saved.filter((each) => typeof each === 'string').slice(0, MOST_RECENT) : [];
  } catch (error) {
    return [];
  }
};

const same = (a, b) => a.toLowerCase() === b.toLowerCase();

const classes = {
  button: 'flex items-center gap-1.5 rounded border border-line px-2.5 py-1 hover:border-accent hover:text-accent',
  menu: 'absolute left-0 top-full z-20 mt-1 rounded-lg border border-line bg-page p-3 shadow-lg',
  label: 'mb-1.5 text-[0.7rem] uppercase tracking-[0.12em] text-muted',
  swatches: 'mb-3 flex gap-1.5',
  swatch: 'h-7 w-7 rounded-full border border-line outline-offset-2 hover:outline hover:outline-1 hover:outline-accent',
  chosen: 'outline outline-2 outline-accent',
  row: 'block w-full rounded px-2 py-1 text-left hover:bg-line',
  input: 'w-24 rounded border border-line bg-transparent px-2 py-1 focus:border-accent focus:outline-none',
  small: 'rounded border border-line px-2 py-1 hover:border-accent hover:text-accent disabled:opacity-40',
};

// Keeps the text selected (and the selection visible) while a menu button is clicked
const keepSelection = (event) => event.preventDefault();

const Menu = ({ label, title, children }) => {
  const [open, setOpen] = useState(false);
  const box = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const close = () => setOpen(false);
    const onPointer = (event) => !box.current?.contains(event.target) && close();
    const onKey = (event) => event.key === 'Escape' && close();
    // Clicks in the preview (an iframe) don't reach this page, but they take the focus
    const onBlur = () => setTimeout(() => document.activeElement?.tagName === 'IFRAME' && close());
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    window.addEventListener('blur', onBlur);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('blur', onBlur);
    };
  }, [open]);

  return (
    <div ref={box} className="relative">
      <button type="button" className={classes.button} title={title} aria-expanded={open} onMouseDown={keepSelection} onClick={() => setOpen(!open)}>
        {label}
        <span aria-hidden="true" className="text-[0.6rem]">
          ▼
        </span>
      </button>
      {open && <div className={classes.menu}>{children(() => setOpen(false))}</div>}
    </div>
  );
};

const Swatches = ({ colours, current, onPick }) => (
  <div className={classes.swatches}>
    {colours.map(([value, name]) => (
      <button
        key={value}
        type="button"
        title={name}
        aria-label={name}
        className={`${classes.swatch} ${same(value, current) ? classes.chosen : ''}`}
        style={{ backgroundColor: value }}
        onMouseDown={keepSelection}
        onClick={() => onPick(value)}
      />
    ))}
  </div>
);

// `colour` and `font` are what's set at the cursor ('' if nothing).
// `onStyle('color' | 'font-family', value)` styles the selected words (null: back to normal).
const StyleMenus = ({ colour, font, onStyle }) => {
  const [recent, setRecent] = useState(readRecent);
  const [custom, setCustom] = useState('#B4532A');
  const isColour = typeof CSS !== 'undefined' && CSS.supports('color', custom.trim());
  // A remembered colour that's since joined the main list isn't shown twice
  const ownRecent = recent.filter((value) => !COLOURS.some(([each]) => same(each, value)));
  const currentFont = FONTS.find(([, value]) => same(value, font));

  const applyCustom = (close) => {
    const value = custom.trim();
    if (!isColour) return;
    onStyle('color', value);
    close();
    if (COLOURS.some(([each]) => same(each, value))) return;
    const next = [value, ...recent.filter((each) => !same(each, value))].slice(0, MOST_RECENT);
    setRecent(next);
    try {
      window.localStorage.setItem(RECENT_KEY, JSON.stringify(next));
    } catch (error) {
      // not remembered next time, that's all
    }
  };

  return (
    <>
      <Menu
        title="Colour the selected words"
        label={
          <span className="border-b-[3px] px-0.5 font-semibold leading-4" style={{ borderColor: colour || 'var(--color-ink)' }}>
            A
          </span>
        }
      >
        {(close) => {
          const pick = (value) => {
            onStyle('color', value);
            close();
          };
          return (
            <>
              <p className={classes.label}>Your colours</p>
              <Swatches colours={COLOURS} current={colour} onPick={pick} />
              {ownRecent.length > 0 && (
                <>
                  <p className={classes.label}>Recent</p>
                  <Swatches colours={ownRecent.map((value) => [value, value])} current={colour} onPick={pick} />
                </>
              )}
              <p className={classes.label}>Any colour</p>
              <div className="mb-3 flex items-center gap-1.5">
                <input
                  type="color"
                  aria-label="Choose a colour"
                  className="h-7 w-9 cursor-pointer rounded border border-line bg-transparent p-0.5"
                  value={/^#[0-9a-f]{6}$/i.test(custom) ? custom : '#000000'}
                  onChange={(event) => setCustom(event.target.value)}
                />
                <input
                  className={classes.input}
                  aria-label="Colour code or name"
                  title="A colour code like #B4532A, or a name like plum"
                  value={custom}
                  onChange={(event) => setCustom(event.target.value)}
                  onKeyDown={(event) => event.key === 'Enter' && applyCustom(close)}
                />
                <button type="button" className={classes.small} disabled={!isColour} onMouseDown={keepSelection} onClick={() => applyCustom(close)}>
                  Apply
                </button>
              </div>
              <button type="button" className={classes.row} onMouseDown={keepSelection} onClick={() => pick(null)}>
                Normal colour
              </button>
            </>
          );
        }}
      </Menu>

      <Menu title="Change the font of the selected words" label={currentFont ? currentFont[0] : 'Font'}>
        {(close) => (
          <div className="w-40">
            {[['Normal font', null], ...FONTS].map(([name, value]) => (
              <button
                key={name}
                type="button"
                className={`${classes.row} text-base ${value && same(value, font) ? 'text-accent' : ''}`}
                style={value ? { fontFamily: value } : undefined}
                onMouseDown={keepSelection}
                onClick={() => {
                  onStyle('font-family', value);
                  close();
                }}
              >
                {name}
              </button>
            ))}
          </div>
        )}
      </Menu>
    </>
  );
};

export default StyleMenus;
