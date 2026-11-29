// Blog categories. A post's category is the folder it sits in:
//   content/blog/<category>/<slug>/index.md
// This order is the tab order on /blog/, and the first entry is the default tab.
// Shared by gatsby-node.js (build time) and the blog page (browser).
module.exports = [
  { id: 'personal', label: 'Personal' },
  { id: 'readings', label: 'Readings' },
  { id: 'tech', label: 'Tech' },
];
