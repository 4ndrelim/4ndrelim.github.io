import React from 'react';

import RichText from '../rich-text';
import Section from '../section';

// Each line of `about` in gatsby-config.js becomes its own paragraph.
// It can have [links](https://…), _italics_ and **bold** (see components/rich-text).
const SectionAbout = ({ about }) => (
  <Section title="About Me">
    <div className="mb-6 space-y-7">
      {about.split('\n').map((paragraph, index) => (
        <p key={index}>
          <RichText text={paragraph} />
        </p>
      ))}
    </div>
  </Section>
);

export default SectionAbout;
