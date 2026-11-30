import { graphql, Link } from 'gatsby';
import React from 'react';

import Header from '../components/header';
import Layout from '../components/layout';
import SectionAbout from '../components/section-about';
import SectionList, { postToItem } from '../components/section-list';
import Seo from '../components/seo';

const Index = ({ data }) => {
  const metadata = data.site.siteMetadata;
  const { about, projects, pastProjects, experience, skills } = metadata;
  const posts = data.allMarkdownRemark.nodes.map(postToItem);

  return (
    <Layout>
      <Header metadata={metadata} isHome />
      {about && <SectionAbout about={about} />}
      {projects?.length > 0 && <SectionList title="Ongoing" items={projects} />}
      {pastProjects?.length > 0 && (
        <SectionList title="Past Projects" items={pastProjects} />
      )}
      {experience?.length > 0 && (
        <SectionList title="Experience" items={experience} />
      )}
      {posts.length > 0 && (
        <SectionList title="Latest Posts" items={posts} internal>
          {posts.length >= 5 && (
            <Link className="text-sm text-accent hover:underline" to="/blog">
              View all posts &rarr;
            </Link>
          )}
        </SectionList>
      )}
      {skills?.length > 0 && <SectionList title="Skills" items={skills} />}
    </Layout>
  );
};

export default Index;

export const Head = () => <Seo />;

// $hiddenDrafts is set in gatsby-node.js (onCreatePage)
export const pageQuery = graphql`
  query ($hiddenDrafts: [Boolean]) {
    site {
      siteMetadata {
        name
        description
        about
        email
        github
        linkedin
        research
        projects {
          name
          description
          link
        }
        pastProjects {
          name
          description
          link
          date
        }
        experience {
          name
          date
          description
          link
        }
        skills {
          name
          description
        }
      }
    }
    allMarkdownRemark(
      filter: { frontmatter: { draft: { nin: $hiddenDrafts } } }
      sort: { frontmatter: { date: DESC } }
      limit: 5
    ) {
      nodes {
        fields {
          slug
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
