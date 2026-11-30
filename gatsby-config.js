module.exports = {
  // Write mode (http://localhost:8000/write/) reads and saves posts through this,
  // only while `npm run develop` is running. See dev/write-api.js.
  developMiddleware: (app) => require(`./dev/write-api`)(app),
  siteMetadata: {
    // Site URL for when it goes live
    siteUrl: `https://4ndrelim.github.io/`,
    // Your Name
    name: 'Andre Lin',
    // Main Site Title
    title: `Andre Lin | My Simple Site`,
    // Description that goes under your name in main bio
    description: `Aspiring software engineer and machine learning hobbyist — turning paper to pipeline.`,
    // Optional: Email address
    email: `andre_lin@u.nus.edu`,
    // Optional: Github account URL
    github: `https://github.com/4ndrelim`,
    // Optional: LinkedIn account URL
    linkedin: `https://www.linkedin.com/in/andre-linhk/`,
    // Optional: Research URL
    research: `https://scholar.google.com/citations?user=8V3uqYAAAAAJ&hl=en`,
    // Content of the About Me section
    about: `Hey! My name is Andre. I'm a final year undergraduate studying Mathematics & Computer Science at the National University of Singapore (NUS).
      Machine learning is an exciting field at the intersection of mathematical theory (brutal math courses finally paying off.. *_*) and software engineering. There's no shortage of groundbreaking research in the ML landscape, and I desire to be among those who bring these innovations into real-world applications.
      I am now particularly interested in the intricacies of parallelism in training/inference optimization and distributed systems. I aspire to design the infrastructure of next-generation ML systems and pipelines.
      Beyond academia, I am a casual climber (an occasional diver, and avid backpacker) and I am part of the university's Mountaineering club and Climbing club. Together with a couple of 𝘸𝘰𝘯𝘥𝘦𝘳𝘧𝘶𝘭𝘭𝘺 𝘧𝘶𝘯-𝘭𝘰𝘷𝘪𝘯𝘨 𝘤𝘶𝘤𝘬𝘰𝘰𝘴, we scaled the Himalayas and it was simply fantastic!`,
    // Optional: List your projects, they must have `name` and `description`. `link` is optional.
    projects: [
      {
        name: 'PaperDebugger: 𝘞𝘳𝘪𝘵𝘦 𝘉𝘦𝘵𝘵𝘦𝘳, 𝘎𝘦𝘵 𝘈𝘤𝘤𝘦𝘱𝘵𝘦𝘥',
        description:
          'Originally my Final Year Thesis, this work has grown into a self-driven production system: a multi-agent platform integrated with Overleaf for LaTeX-aware debugging and revision. Our work is open source! https://github.com/PaperDebugger/paperdebugger',
        link: 'https://www.paperdebugger.com/'
        },
      {
        name: 'Machine Learning Research @ Xtra Computing, NUS',
        description:
          'Part of Prof He Bingsheng\'s research group, focusing on distributed ML systems and adaptations of the transformer architecture. Fortunate enough to make some publications along the way!',
        link: 'https://scholar.google.com/citations?user=8V3uqYAAAAAJ&hl=en',
      },
      {
        name: 'Data Structures & Algorithms Teaching Resource',
        description:
          'My stint as a lead TA for CS2040s (Discrete Structures \& Algorithms) has convinced several capable and passionate ex-students to join me in developing this teaching resource for future cohorts.',
        link: 'https://github.com/4ndrelim/data-structures-and-algorithms/tree/main',
      },
    ],
    // Optional: List your experience, they must have `name` and `description`. `link` and `date` are optional.
    // `date` is shown on the right of the name, exactly as written here.
    experience: [
      {
        name: 'Software Engineer Intern @ JPMorganChase',
        date: 'Jun 2025 – Aug 2025',
        description: 'The bank was in its Agentic AI phase, so I learnt, built, and extended custom MCP integration and validation logic for backend. My primary work was ensuring equity market data was ready for downstream use.',
        link: 'https://www.jpmorganchase.com/',
      },
      {
        name: 'Software Engineer Intern @ QuantEdge',
        date: 'May 2025 – Jun 2025',
        description: 'Software Engineering meets Quantitative Trading - Learnt how to support the trading team. Taught me zero-tolerance engineering.',
        link: 'https://www.quantedge.com.sg/',
      },
      {
        name: 'Backend Engineer Intern @ Apple',
        date: 'Jan 2025 – May 2025',
        description: 'Gained practical knowledge on system design and was taught what simple, reliable, sustainable, and fault-tolerant systems look like.',
        link: 'https://www.apple.com/',
      },
      {
        name: 'Machine Learning Engineer Intern @ Pints.ai (Singapore)',
        date: 'Aug 2024 – Dec 2024',
        description: 'Worked on finetuning LLMs using data and model parallelism techniques to contend with larger models at lower cost. Also learnt to design, build, and deploy ML pipelines in production. I trace my origins here.',
        link: 'https://www.pints.ai/',
      },
      {
        name: 'Machine Learning Engineer Intern @ ASTRI (Hong Kong, SAR)',
        date: 'Jun 2024 – Aug 2024',
        description: 'Learnt ML production and deployment lifecycle, and worked on Quant Research projects affiliated with QRT.',
        link: 'https://www.astri.org/',
      },
      {
        name: 'School of Computing (NUS)',
        date: 'Aug 2022 – Aug 2024',
        description: 'Teaching Assistant for CS1010s (Programming Methodology in Python) and CS2040s (Data Structures and Algorithms); Won a teaching excellence award!',
        link: 'https://www.comp.nus.edu.sg/',
      },
    ],
    // Optional: List your skills, they must have `name` and `description`.
    skills: [
      {
        name: 'Languages (Ordered by proficiency)',
        description:
          'Python, Java, C++, Go, TypeScript',
      },
      {
        name: 'Libraries',
        description: 'TensorFlow, PyTorch, Scikit-learn, OpenCV, pandas, NumPy',
      },
      {
        name: 'Notable LLM Frameworks',
        description: 'vLLM, llama.cpp, DeepSpeed, Lightning AI, LitGPT, LangChain',
      },
      {
        name: 'Data Processing/Databases',
        description: 'PostgreSQL, Spark, Flink, Kafka',
      },
      {
        name: 'Backend',
        description:
          'Docker, Django, FastAPI, Spring Boot, Express, Nodejs',
      },
    ],
  },
  plugins: [
    `gatsby-plugin-image`,
    {
      resolve: `gatsby-source-filesystem`,
      options: {
        path: `${__dirname}/content/blog`,
        name: `blog`,
      },
    },
    {
      resolve: `gatsby-transformer-remark`,
      options: {
        plugins: [
          // <photo> and <photos> blocks in posts (see plugins/gatsby-remark-photos).
          // It runs before and after gatsby-remark-images.
          {
            resolve: `gatsby-remark-photos`,
            options: { step: `expand` },
          },
          {
            resolve: `gatsby-remark-images`,
            options: {
              // Photos are shown up to 930px wide (rows on wide screens: text column + 230px)
              maxWidth: 930,
              quality: 70,
              withWebp: { quality: 70 },
              // Let transparent images (e.g. diagrams) show the page colour behind them
              backgroundColor: `transparent`,
              // (No wrapperStyle: spacing around photos comes from src/css/index.css)
            },
          },
          {
            resolve: `gatsby-remark-photos`,
            options: { step: `finish` },
          },
          {
            resolve: `gatsby-remark-responsive-iframe`,
            options: {
              wrapperStyle: `margin-bottom: 1.0725rem`,
            },
          },
          `gatsby-remark-prismjs`,
          `gatsby-remark-copy-linked-files`,
          `gatsby-remark-smartypants`,
        ],
      },
    },
    {
      resolve: `gatsby-plugin-sharp`,
      options: {
        defaults: {
          formats: [`auto`, `webp`],
          placeholder: `dominantColor`,
          quality: 80,
        },
      },
    },
    `gatsby-plugin-postcss`,
    {
      resolve: `gatsby-plugin-feed`,
      options: {
        query: `
          {
            site {
              siteMetadata {
                title
                description
                siteUrl
                site_url: siteUrl
              }
            }
          }
        `,
        feeds: [
          {
            serialize: ({ query: { site, allMarkdownRemark } }) => {
              return allMarkdownRemark.edges.map((edge) => {
                return Object.assign({}, edge.node.frontmatter, {
                  description: edge.node.excerpt,
                  date: edge.node.frontmatter.date,
                  url: site.siteMetadata.siteUrl + edge.node.fields.slug,
                  guid: site.siteMetadata.siteUrl + edge.node.fields.slug,
                  custom_elements: [{ 'content:encoded': edge.node.html }],
                });
              });
            },
            query: `
              {
                allMarkdownRemark(
                  filter: { frontmatter: { draft: { ne: true } } }
                  sort: { frontmatter: { date: DESC } }
                ) {
                  edges {
                    node {
                      excerpt
                      html
                      fields { slug }
                      frontmatter {
                        title
                        date
                      }
                    }
                  }
                }
              }
            `,
            output: '/rss.xml',
            title: "Andre Lin's Blog",
          },
        ],
      },
    },
    {
      resolve: `gatsby-plugin-manifest`,
      options: {
        name: `Andre Lin`,
        short_name: `Andre Lin`,
        start_url: `/`,
        background_color: `#fdfcf8`, // Cream, the daytime page colour (src/css/index.css)
        theme_color: `#fdfcf8`, // Tints the browser toolbar on mobile
        display: `minimal-ui`,
        icon: `src/images/icon.png`,
      },
    },
  ],
};
