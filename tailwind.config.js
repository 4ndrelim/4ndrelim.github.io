module.exports = {
  content: [
    './src/**/*.{js,jsx,ts,tsx}',
  ],
  theme: {
    extend: {
      screens: {
        xs: '480px',
      },
      // Page colours. Each one is a CSS variable set in src/css/index.css, so the
      // page can be Cream by day and Linen in the evening (see gatsby-ssr.js).
      colors: {
        page: 'var(--color-page)', // background
        ink: 'var(--color-ink)', // names, titles, headings
        body: 'var(--color-body)', // post text
        secondary: 'var(--color-secondary)', // descriptions, labels, header links
        muted: 'var(--color-muted)', // dates and other small print
        line: 'var(--color-line)', // borders
        dots: 'var(--color-dots)', // dot pattern
        accent: 'var(--color-accent)', // clay: active tab, links in posts, hovers
        'accent-soft': 'var(--color-accent-soft)', // underline of links in posts
      },
      // The site's two columns: a 150px left column (photo, section titles, post date)
      // and the text column, at most 700px wide. Use with gap-x-20 (80px between them).
      gridTemplateColumns: {
        page: '150px minmax(0, 700px)',
      },
      maxWidth: {
        // Width of the left column (profile photo, section titles)
        150: '150px',
        // Width of the text column
        text: '700px',
      },
      // The photo viewer fades in (components/lightbox)
      keyframes: {
        'fade-in': { from: { opacity: '0' } },
      },
      animation: {
        'fade-in': 'fade-in 180ms ease-out',
      },
    },
  },
  plugins: [],
};
