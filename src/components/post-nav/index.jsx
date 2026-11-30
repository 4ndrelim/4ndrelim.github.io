import { Link } from 'gatsby';
import React from 'react';

import categories from '../../categories';

// The end of a post: the next older and newer posts in the same category, and a link back
// to the list of posts (opened on this post's tab). Which posts those are is worked out
// in gatsby-node.js (createPages).
const classes = {
  wrapper: 'mt-14 border-t border-line pt-8',
  pair: 'grid gap-6 sm:grid-cols-2 sm:gap-10',
  link: 'group block',
  // The newer post is on the right, even when it's the only one
  newer: 'text-right sm:col-start-2',
  label: 'mb-1 block text-[0.7rem] uppercase tracking-[0.12em] text-muted',
  title: 'block font-semibold leading-snug text-ink transition-colors group-hover:text-accent',
  all: 'inline-block text-sm text-accent hover:underline',
  allAfterPair: 'mt-10',
};

// Drafts only ever appear in `npm run develop`, where they're labelled
const titleOf = ({ frontmatter }) =>
  frontmatter.draft ? `${frontmatter.title} (draft)` : frontmatter.title;

const PostNav = ({ older, newer, category, className = '' }) => {
  const list = category && category !== categories[0].id ? `/blog/#${category}` : '/blog/';
  const hasPair = Boolean(older || newer);

  return (
    <nav className={`${classes.wrapper} ${className}`} aria-label="More posts">
      {hasPair && (
        <div className={classes.pair}>
          {older && (
            <Link to={older.fields.slug} rel="prev" className={classes.link}>
              <span className={classes.label}>← Older</span>
              <span className={classes.title}>{titleOf(older)}</span>
            </Link>
          )}
          {newer && (
            <Link to={newer.fields.slug} rel="next" className={`${classes.link} ${classes.newer}`}>
              <span className={classes.label}>Newer →</span>
              <span className={classes.title}>{titleOf(newer)}</span>
            </Link>
          )}
        </div>
      )}
      <Link to={list} className={`${classes.all} ${hasPair ? classes.allAfterPair : ''}`}>
        ← All posts
      </Link>
    </nav>
  );
};

export default PostNav;
