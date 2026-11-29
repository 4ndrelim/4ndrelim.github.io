import { graphql } from 'gatsby';
import React, { useEffect, useState } from 'react';

import categories from '../categories';
import CategoryNav from '../components/category-nav';
import Header from '../components/header';
import Layout from '../components/layout';
import SectionList, { postToItem } from '../components/section-list';
import Seo from '../components/seo';

const defaultCategory = categories[0].id;

const categoryFromHash = () => {
  const hash = window.location.hash.slice(1);
  return categories.some(({ id }) => id === hash) ? hash : defaultCategory;
};

const Blog = ({ data }) => {
  // Start on the default tab so the first render matches the pre-built HTML,
  // then switch to the tab named in the URL (e.g. /blog/#tech) in the browser.
  const [activeCategory, setActiveCategory] = useState(defaultCategory);

  useEffect(() => {
    const syncWithHash = () => setActiveCategory(categoryFromHash());
    syncWithHash();
    // Keeps the tabs in sync with the browser's back/forward buttons
    window.addEventListener('hashchange', syncWithHash);
    return () => window.removeEventListener('hashchange', syncWithHash);
  }, []);

  const handleCategoryChange = (category) => {
    setActiveCategory(category);
    window.history.pushState(null, '', `#${category}`);
  };

  const posts = data.allMarkdownRemark.nodes
    .filter((post) => post.fields.category === activeCategory)
    .map(postToItem);

  return (
    <Layout>
      <Header metadata={data.site.siteMetadata} />
      <CategoryNav
        activeCategory={activeCategory}
        onCategoryChange={handleCategoryChange}
      />
      {posts.length > 0 ? (
        <SectionList title="All Blog Posts" items={posts} internal />
      ) : (
        <div className="pt-12 md:grid md:grid-cols-page md:gap-x-20">
          <p className="text-secondary md:col-start-2">
            No posts in this category yet.
          </p>
        </div>
      )}
    </Layout>
  );
};

export default Blog;

export const Head = () => <Seo title="Blog" />;

// $hiddenDrafts is set in gatsby-node.js (onCreatePage)
export const pageQuery = graphql`
  query ($hiddenDrafts: [Boolean]) {
    site {
      siteMetadata {
        name
        description
        email
        github
        linkedin
        research
      }
    }
    allMarkdownRemark(
      filter: { frontmatter: { draft: { nin: $hiddenDrafts } } }
      sort: { frontmatter: { date: DESC } }
    ) {
      nodes {
        fields {
          slug
          category
        }
        timeToRead
        frontmatter {
          title
          description
          date(formatString: "MMM YYYY")
          draft
        }
      }
    }
  }
`;
