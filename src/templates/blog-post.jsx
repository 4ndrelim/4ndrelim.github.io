import { graphql } from 'gatsby';
import React, { useRef } from 'react';

import Contents from '../components/contents';
import Header from '../components/header';
import Layout from '../components/layout';
import ProgressLine from '../components/progress-line';
import Seo from '../components/seo';

// On wide screens (1024px+) a post uses the same two columns as the home page:
// the date and the post's contents on the left, the title and text on the right.
// On smaller screens everything is one column, with the date under the title.
const classes = {
  article: 'mt-10 xs:mt-14 lg:grid lg:grid-cols-page lg:gap-x-20',
  title:
    'text-[2rem] xs:text-[2.5rem] leading-[1.15] tracking-[-0.02em] text-ink font-bold lg:col-start-2 lg:row-start-1 lg:self-baseline',
  meta: 'mt-2 lg:mt-0 lg:col-start-1 lg:row-start-1 lg:self-baseline',
  date: 'text-secondary font-light lg:text-[0.8rem] lg:leading-[1.6] lg:tracking-[0.1em] lg:uppercase',
  draft: 'mt-2 text-xs uppercase tracking-wider font-semibold text-red-600',
  // Starts level with the first line of the post text
  contents: 'hidden lg:block lg:col-start-1 lg:row-start-2 lg:mt-10',
  content: 'mt-8 xs:mt-10 blog-content lg:col-start-2 lg:row-start-2',
};

const BlogPost = ({ data, pageContext }) => {
  const { frontmatter, html } = data.markdownRemark;
  const contentRef = useRef(null);

  return (
    <Layout compact>
      <ProgressLine targetRef={contentRef} />
      <Header metadata={data.site.siteMetadata} compact />
      <article className={classes.article}>
        <h1 className={classes.title}>{frontmatter.title}</h1>
        <div className={classes.meta}>
          <p className={classes.date}>Posted on {frontmatter.date}</p>
          {frontmatter.draft && (
            <p className={classes.draft}>Draft · not shown on the live site</p>
          )}
        </div>
        <aside className={classes.contents}>
          {/* key: start fresh when moving from one post to another */}
          <Contents key={pageContext.slug} contentRef={contentRef} />
        </aside>
        <div
          ref={contentRef}
          className={classes.content}
          dangerouslySetInnerHTML={{ __html: html }}
        />
      </article>
    </Layout>
  );
};

export default BlogPost;

export const Head = ({ data }) => {
  const { frontmatter, excerpt } = data.markdownRemark;
  return (
    <Seo
      title={frontmatter.title}
      description={frontmatter.description || excerpt}
      article
    />
  );
};

export const pageQuery = graphql`
  query BlogPostBySlug($slug: String!) {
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
    markdownRemark(fields: { slug: { eq: $slug } }) {
      excerpt(pruneLength: 160)
      html
      frontmatter {
        title
        description
        date(formatString: "MMMM D, YYYY")
        draft
      }
    }
  }
`;
