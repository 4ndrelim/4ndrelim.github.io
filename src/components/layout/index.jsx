import React from 'react';

const classes = {
  // 20px side margins on phones, 96px from 480px up
  wrapper: 'relative max-w-screen-xl px-5 py-8 xs:p-24',
  // Pages with the compact header (posts) start closer to the top
  compact: 'xs:pt-12',
  outerWrapper: 'relative',
  // The dot pattern on wide screens fills the space right of the text column:
  // 96px page margin + 150px left column + 80px gap + 700px text + 56px = 1082px.
  // So it never sits under text, and it fades out towards the bottom.
  svg: 'hidden fixed right-0 top-[5%] z-0 xl:block dots-fade',
};

const Layout = ({ children, compact = false }) => {
  return (
    <div className={classes.outerWrapper}>
      <svg
        className={classes.svg}
        style={{ width: 'clamp(0px, calc(100vw - 1082px), 404px)' }}
        height="784"
        fill="none"
        aria-hidden="true"
      >
        <defs>
          <pattern
            id="dot-pattern"
            x="0"
            y="0"
            width="20"
            height="20"
            patternUnits="userSpaceOnUse"
          >
            <rect x="0" y="0" width="4" height="4" className="fill-dots" />
          </pattern>
        </defs>
        <rect width="100%" height="784" fill="url(#dot-pattern)" />
      </svg>
      <div
        className={`${classes.wrapper} ${compact ? classes.compact : ''}`}
      >
        {children}
      </div>
    </div>
  );
};

export default Layout;
