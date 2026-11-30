import { Link } from 'gatsby';
import React from 'react';

import RichText from '../rich-text';

const classes = {
  wrapper: 'mb-6',
  // Small line above the name, e.g. "Dec 2025 · 12 min read" for posts
  meta: 'mb-[0.2rem] text-[0.7rem] font-normal uppercase tracking-[0.1em] leading-[1.4] text-muted',
  // Name and date share a line from 640px up; on phones the date goes underneath
  nameRow: 'sm:flex sm:items-baseline sm:justify-between sm:gap-6',
  name: 'font-semibold text-ink pb-1',
  linkedName: 'hover:underline hover:text-accent hover:decoration-accent',
  date: 'pb-1 text-[0.8rem] font-normal text-muted whitespace-nowrap',
  description: 'text-secondary font-light',
};

const SummaryItem = ({ name, description, link, internal = false, meta, date }) => {
  // Names can have _italics_ and **bold** too (see components/rich-text)
  let title = <RichText text={name} links={false} />;
  if (link) {
    title = internal ? <Link to={link}>{title}</Link> : <a href={link}>{title}</a>;
  }

  const heading = (
    <h3 className={`${classes.name} ${link ? classes.linkedName : ''}`}>
      {title}
    </h3>
  );

  return (
    <div className={classes.wrapper}>
      {meta && <p className={classes.meta}>{meta}</p>}
      {date ? (
        <div className={classes.nameRow}>
          {heading}
          <p className={classes.date}>{date}</p>
        </div>
      ) : (
        heading
      )}
      {description && (
        <div className={classes.description}>
          {description.split('\n').map((line, index) => (
            <p key={index}>
              <RichText text={line} />
            </p>
          ))}
        </div>
      )}
    </div>
  );
};

export default SummaryItem;
