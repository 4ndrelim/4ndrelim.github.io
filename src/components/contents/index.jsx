import React, { useEffect, useState } from 'react';

// The post's sections, listed in the left column beside the text (wide screens only).
// It reads the headings from the rendered post, stays in view as you scroll,
// highlights the section you're reading, and scrolls to a section when clicked.
// All three heading levels (#, ## and ###) are listed, each indented under its parent.
// Posts with fewer than two sections don't show it.
const classes = {
  nav: 'sticky top-8 text-[13px] leading-[1.45]',
  label: 'mb-2 text-[0.7rem] uppercase tracking-[0.12em] text-muted',
  item: 'block w-full py-[0.2rem] border-l-2 text-left',
  // By how deep the heading is in this post. Whole class names, so Tailwind finds them
  depth: ['pl-[0.6rem]', 'pl-[1.35rem]', 'pl-[2.1rem]'],
  // Top-level headings stand out a little in posts that have smaller ones under them
  parent: 'font-semibold',
  itemIdle: 'border-line text-secondary hover:text-ink',
  itemActive: 'border-accent text-accent',
};

// A section counts as "being read" once its heading is this close to the top of the screen
const READING_LINE = 160;

const Contents = ({ contentRef }) => {
  const [headings, setHeadings] = useState([]);
  const [active, setActive] = useState(-1);

  // Sections are the post's headings. Their depth is counted from the biggest level the post
  // uses, so a post that starts at ## isn't indented.
  useEffect(() => {
    const content = contentRef.current;
    if (!content) return;
    const found = [...content.querySelectorAll('h1, h2, h3')];
    const levels = found.map((element) => Number(element.tagName[1]));
    const top = Math.min(...levels);
    setHeadings(found.length >= 2 ? found.map((element, index) => ({ element, depth: levels[index] - top })) : []);
  }, [contentRef]);

  useEffect(() => {
    if (headings.length === 0) return undefined;
    let frame = 0;
    const update = () => {
      frame = 0;
      let current = -1;
      headings.forEach(({ element }, index) => {
        if (element.getBoundingClientRect().top < READING_LINE) current = index;
      });
      setActive(current);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      cancelAnimationFrame(frame);
    };
  }, [headings]);

  if (headings.length === 0) return null;
  const isNested = headings.some(({ depth }) => depth > 0);

  return (
    <nav className={classes.nav} aria-label="Contents">
      <p className={classes.label}>Contents</p>
      {headings.map(({ element, depth }, index) => (
        <button
          key={index}
          type="button"
          className={`${classes.item} ${classes.depth[depth]} ${
            isNested && depth === 0 ? classes.parent : ''
          } ${index === active ? classes.itemActive : classes.itemIdle}`}
          onClick={() => element.scrollIntoView({ behavior: 'smooth' })}
        >
          {element.textContent}
        </button>
      ))}
    </nav>
  );
};

export default Contents;
