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
    description: `Machine learning hobbyist turned researcher. Read papers, build pipelines.`,
    // Optional: Email address
    email: `andrelin@stanford.edu`,
    // Optional: Github account URL
    github: `https://github.com/4ndrelim`,
    // Optional: LinkedIn account URL
    linkedin: `https://www.linkedin.com/in/andre-linhk/`,
    // Optional: Research URL
    research: `https://scholar.google.com/citations?user=8V3uqYAAAAAJ&hl=en`,
    // Content of the About Me section
    about: `Hey! My name is Andre. I did my undergrad in Mathematics & Computer Science at the National University of Singapore (NUS). And i'm currently back in school at Stanford University because there is too much happening right now not to be at the frontier.
      Machine learning is at the intersection of mathematical theory (brutal math courses finally paying off.. *_*) and software engineering. There's no shortage of groundbreaking research in the ML landscape, and I aspire to be among those who turn it into systems in the real world.
      These days i'm mostly interested in high-performance training, inference serving and AI infrastructure. I'm also interested in predicting how models behave as they scale, and when scaling laws break down.
      Beyond academia, I am a casual climber (an occasional diver, and avid backpacker) and I was part of NUS' Mountaineering club and Climbing club. Together with a couple of 𝘸𝘰𝘯𝘥𝘦𝘳𝘧𝘶𝘭𝘭𝘺 𝘧𝘶𝘯-𝘭𝘰𝘷𝘪𝘯𝘨 𝘤𝘶𝘤𝘬𝘰𝘰𝘴, we scaled the Himalayas and it was simply fantastic!`,
    // Optional: List your projects, they must have `name` and `description`. `link` is optional.
    projects: [
      {
        name: 'Emotional Machines',
        description:
          'Researching and building Jarvis.'
      },
      {
        name: 'Personal Research (for fun)',
        description:
          'On the foundation side, looping in transformers. On the agentic side, questioning if coding agents even need indexed search, and when it even pays for itself.'
      }
    ],
    // Optional: notable past projects, shown under "Past Projects" right after "Ongoing".
    // Same fields as `projects`, plus an optional `date` (e.g. '2024'). The section only
    // appears once this list has something in it.
    pastProjects: [
      {
        name: 'Undergrad Final Year Project - PaperDebugger: 𝘞𝘳𝘪𝘵𝘦 𝘉𝘦𝘵𝘵𝘦𝘳, 𝘎𝘦𝘵 𝘈𝘤𝘤𝘦𝘱𝘵𝘦𝘥',
        description:
          `One of the earlier AI Research systems before the current wave.
          A LaTeX-aware academic writing assistant integrated directly into Overleaf. 
          It\'s now fully [open source](https://github.com/PaperDebugger/paperdebugger), because code is no longer a moat and competing against the AI labs wasn\'t wise. (_Also, we got banned by OpenAI during the launch and development phase lol. They never gave a reason. One could only speculate why._)`,
          link: 'https://www.paperdebugger.com/'
        },
      {
        name: 'Machine Learning Research @ XtraComputing Lab, NUS',
        description:
          'I was in Prof. He Bingsheng\'s research group, focusing on distributed ML systems and performance optimization. Fortunate enough to make some [publications](https://scholar.google.com/citations?user=8V3uqYAAAAAJ&hl=en) along the way!',
      },
    ],
    // Optional: List your experience, they must have `name` and `description`. `link` and `date` are optional.
    // `date` is shown on the right of the name, exactly as written here.
    experience: [
      {
        name: 'Incoming QR @ TwoSigma',
        date: 'Pending',
        description: 'If Trump reinstates CPT for F1 students.. Fate still unknown.',
      },
      {
        name: 'Machine Learning Engineer @ TikTok',
        date: 'Jan 2026 - Sep 2026',
        description: 'Optimized LLM inference across the model and serving stack (e.g. KV-cache tuning and speculative decoding) to cut latency and maximize throughput. Also built ML systems that process 20B+ model scores a day, powering a dynamic thresholding system.',
        link: 'https://www.tiktok.com/about?lang=en'
      },
      {
        name: 'Summer Analyst (Quant Dev) @ JPMorganChase',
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
        description: 'Worked on finetuning LLMs using model parallelism techniques to contend with larger models at lower cost. Also learnt to design, build, and deploy ML pipelines in production. I trace my origins here.',
        link: 'https://www.pints.ai/',
      },
      {
        name: 'Machine Learning Intern @ ASTRI (Hong Kong, SAR)',
        date: 'Jun 2024 – Aug 2024',
        description: 'Worked on Quant dev research projects affiliated with QRT (Cube).',
        link: 'https://www.astri.org/',
      },
      {
        name: '(Lead) Teaching Assistant @ School of Computing (NUS)',
        date: 'Aug 2022 – May 2025',
        description: 'TA for CS1010s (Programming Methodology) and CS2040s (Data Structures and Algorithms) and won some teaching excellence awards; Check out the [open-sourced DSA learning resource](https://github.com/4ndrelim/data-structures-and-algorithms/tree/main).',
        link: 'https://www.comp.nus.edu.sg/',
      },
    ],
    // Optional: List your skills, they must have `name` and `description`.
    skills: [
      {
        name: 'Languages (Ordered by proficiency)',
        description:
          'Python, C++, Java, Go',
      },
      {
        name: 'Libraries',
        description: 'PyTorch, TensorFlow, NumPy, Scikit-learn',
      },
      {
        name: 'Notable LLM Frameworks',
        description: 'vLLM, TensorRT, Megatron-LM, DeepSpeed, llama.cpp',
      },
      {
        name: 'Data Processing/Databases',
        description: 'PostgreSQL, Spark, Flink, Kafka',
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
