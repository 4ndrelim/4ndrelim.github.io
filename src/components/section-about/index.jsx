import React from 'react';

import Section from '../section';

// Each line of `about` in gatsby-config.js becomes its own paragraph.
const SectionAbout = ({ about }) => (
  <Section title="About Me">
    <div className="mb-6 space-y-7">
      {about.split('\n').map((paragraph, index) => (
        <p key={index}>{paragraph}</p>
      ))}
    </div>
  </Section>
);

export default SectionAbout;
