import React from 'react';

// A titled section: the title in the left column, the content in the text column
// (see `grid-cols-page` in tailwind.config.js). Stacked on small screens.
const classes = {
  wrapper: 'block pt-12 md:grid md:grid-cols-page md:gap-x-20',
  title: 'pb-6 md:p-0',
  heading:
    'font-light tracking-widest text-sm text-secondary leading-normal uppercase',
  content: 'text-lg text-secondary font-light',
};

const Section = ({ title, children }) => {
  return (
    <div className={classes.wrapper}>
      <div className={classes.title}>
        <h2 className={classes.heading}>{title}</h2>
      </div>
      <div className={classes.content}>{children}</div>
    </div>
  );
};

export default Section;
