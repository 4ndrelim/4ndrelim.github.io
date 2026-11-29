import React from 'react';

import Section from '../section';
import SummaryItem from '../summary-item';

// A titled section listing items (projects, experience, skills or posts).
// Each item has a `name`, a `description` and an optional `link`. Items can also
// have a `date` (shown on the right of the name) and a `meta` line (shown above it).
// Pass `internal` when the links point to pages on this site (e.g. blog posts).
// Anything passed as children is shown after the list.
const SectionList = ({ title, items, internal = false, children }) => (
  <Section title={title}>
    {items.map((item) => (
      <SummaryItem
        key={item.link || item.name}
        name={item.name}
        description={item.description}
        link={item.link}
        internal={internal}
        meta={item.meta}
        date={item.date}
      />
    ))}
    {children}
  </Section>
);

// Turns a blog post from a GraphQL query into a SectionList item, with a line
// like "Dec 2025 · 12 min read" above the title.
// Drafts only ever appear in `npm run develop`, where they're labelled.
export const postToItem = ({ fields, frontmatter, timeToRead }) => ({
  name: frontmatter.draft ? `${frontmatter.title} (draft)` : frontmatter.title,
  description: frontmatter.description,
  link: fields.slug,
  meta: `${frontmatter.date} · ${timeToRead} min read`,
});

export default SectionList;
