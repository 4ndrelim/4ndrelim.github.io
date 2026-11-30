import React, { useEffect, useState } from 'react';

// The post's sections, listed in the left column beside the text (wide screens only).
// It reads the headings from the rendered post, stays in view as you scroll,
// highlights the section you're reading, and scrolls to a section when clicked.
// Posts with fewer than two sections don't show it.
const classes = {
  nav: 'sticky top-8 text-[13px] leading-[1.45]',
  label: 'mb-2 text-[0.7rem] uppercase tracking-[0.12em] text-muted',
  item: 'block w-full py-[0.2rem] pl-[0.6rem] border-l-2 text-left',
  itemIdle: 'border-line text-secondary hover:text-ink',
  itemActive: 'border-accent text-accent',
};

// A section counts as "being read" once its heading is this close to the top of the screen
const READING_LINE = 160;

const Contents = ({ contentRef }) => {
  const [headings, setHeadings] = useState([]);
  const [active, setActive] = useState(-1);

  // Sections are the post's h2 headings (or h2 and h3, if there are fewer than two h2s).
  useEffect(() => {
    const content = contentRef.current;
    if (!content) return;
    let found = [...content.querySelectorAll('h2')];
    if (found.length < 2) found = [...content.querySelectorAll('h2, h3')];
    setHeadings(found.length >= 2 ? found : []);
  }, [contentRef]);

  useEffect(() => {
    if (headings.length === 0) return undefined;
    let frame = 0;
    const update = () => {
      frame = 0;
      let current = -1;
      headings.forEach((heading, index) => {
        if (heading.getBoundingClientRect().top < READING_LINE) current = index;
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

  return (
    <nav className={classes.nav} aria-label="Contents">
      <p className={classes.label}>Contents</p>
      {headings.map((heading, index) => (
        <button
          key={index}
          type="button"
          className={`${classes.item} ${
            index === active ? classes.itemActive : classes.itemIdle
          }`}
          onClick={() => heading.scrollIntoView({ behavior: 'smooth' })}
        >
          {heading.textContent}
        </button>
      ))}
    </nav>
  );
};

export default Contents;
