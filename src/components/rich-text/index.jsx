import React from 'react';

import { parseInline } from './parse';

// Text from gatsby-config.js (the About text, and item names and descriptions) can use a
// little Markdown: [words](https://…) for a link, _words_ for italics, **words** for bold.
// links={false} shows a link's words without the link (for text that's already a link).
const classes = {
  // The same look as links in posts
  link: 'text-accent underline decoration-accent-soft underline-offset-[0.2em] hover:decoration-current',
};

const RichText = ({ text, links = true }) => (
  <>
    {parseInline(text).map((part, index) => {
      if (part.type === 'text') return <React.Fragment key={index}>{part.text}</React.Fragment>;
      if (part.type === 'link') {
        const words = <RichText text={part.text} links={false} />;
        return links ? (
          <a key={index} className={classes.link} href={part.href}>
            {words}
          </a>
        ) : (
          <React.Fragment key={index}>{words}</React.Fragment>
        );
      }
      const Tag = part.type === 'bold' ? 'strong' : 'em';
      return (
        <Tag key={index}>
          <RichText text={part.text} links={links} />
        </Tag>
      );
    })}
  </>
);

export default RichText;
