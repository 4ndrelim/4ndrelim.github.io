import React from 'react';

// Picks the page colour before the page appears, so it never flashes the wrong one:
// Cream from 7am to 6pm, Linen in the evening and at night, by the visitor's own clock.
// The colours themselves are in src/css/index.css. Without JavaScript the page stays Cream.
const setTone = `(function () {
  var hour = new Date().getHours();
  document.documentElement.setAttribute('data-tone', hour >= 7 && hour < 18 ? 'cream' : 'linen');
})();`;

export const onRenderBody = ({ setHeadComponents }) => {
  setHeadComponents([
    <script key="tone" dangerouslySetInnerHTML={{ __html: setTone }} />,
  ]);
};
