const path = require(`path`);
const { createFilePath } = require(`gatsby-source-filesystem`);
const categories = require(`./src/categories`);

const categoryIds = categories.map((category) => category.id);

// Posts with `draft: true` in their frontmatter show up in `npm run develop`
// but are left out of production builds (`npm run build` / `npm run deploy`).
const showDrafts = process.env.NODE_ENV !== `production`;

exports.createPages = async ({ graphql, actions, reporter }) => {
  const result = await graphql(`
    {
      allMarkdownRemark(sort: { frontmatter: { date: DESC } }) {
        nodes {
          id
          fields {
            slug
            category
          }
          frontmatter {
            draft
          }
        }
      }
    }
  `);

  if (result.errors) {
    reporter.panicOnBuild(`Could not load blog posts`, result.errors);
    return;
  }

  // Newest first
  const posts = result.data.allMarkdownRemark.nodes.filter(
    (post) => showDrafts || !post.frontmatter.draft
  );

  posts.forEach((post) => {
    // The end of each post links to the next older and newer post in the same category
    const sameCategory = posts.filter(
      (other) => other.fields.category === post.fields.category
    );
    const index = sameCategory.indexOf(post);
    actions.createPage({
      path: post.fields.slug,
      component: path.resolve(`./src/templates/blog-post.jsx`),
      context: {
        slug: post.fields.slug,
        newerId: index > 0 ? sameCategory[index - 1].id : null,
        olderId: index < sameCategory.length - 1 ? sameCategory[index + 1].id : null,
      },
    });
  });

  // Write mode: write and edit posts in the browser. Only in `npm run develop`,
  // never part of the live site (see dev/write-api.js and src/write/).
  if (showDrafts) {
    actions.createPage({
      path: `/write/`,
      component: path.resolve(`./src/write/index.jsx`),
    });
  }
};

// The home page and /blog/ list posts. Their queries filter on `$hiddenDrafts`,
// so drafts are hidden from those lists in production only.
exports.onCreatePage = ({ page, actions }) => {
  if (![`/`, `/blog/`].includes(page.path) || page.context.hiddenDrafts) return;

  actions.deletePage(page);
  actions.createPage({
    ...page,
    context: { ...page.context, hiddenDrafts: showDrafts ? [] : [true] },
  });
};

// content/blog/<category>/<slug>/index.md is served at /blog/<slug>/
exports.onCreateNode = ({ node, actions, getNode, reporter }) => {
  if (node.internal.type !== `MarkdownRemark`) return;

  const [category, ...rest] = createFilePath({ node, getNode })
    .split(`/`)
    .filter(Boolean);

  if (!categoryIds.includes(category)) {
    reporter.warn(
      `Blog post in "${category}/" is not in a known category (${categoryIds.join(
        `, `
      )}). Treating it as "${categoryIds[0]}". Add new categories in src/categories.js.`
    );
  }

  actions.createNodeField({
    node,
    name: `slug`,
    value: `/blog/${rest.join(`/`)}/`,
  });
  actions.createNodeField({
    node,
    name: `category`,
    value: categoryIds.includes(category) ? category : categoryIds[0],
  });
};

exports.createSchemaCustomization = ({ actions }) => {
  actions.createTypes(`
    type SiteSiteMetadata {
      siteUrl: String
      name: String
      title: String
      description: String
      email: String
      github: String
      linkedin: String
      research: String
      about: String
      projects: [SectionItem]
      pastProjects: [SectionItem]
      experience: [SectionItem]
      skills: [SectionItem]
    }

    type SectionItem {
      name: String!
      description: String!
      link: String
      date: String
    }

    type MarkdownRemark implements Node {
      frontmatter: Frontmatter
      fields: Fields
    }

    type Frontmatter {
      title: String
      description: String
      date: Date @dateformat
      draft: Boolean
    }

    type Fields {
      slug: String
      category: String
    }
  `);
};
