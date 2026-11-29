import React from 'react';

import categories from '../../categories';

// The tabs sit in the text column, right above the list of posts.
const classes = {
  wrapper: 'pt-12 md:grid md:grid-cols-page md:gap-x-20',
  nav: 'flex flex-wrap gap-4 border-b border-line md:col-start-2 md:gap-8',
  navItem: 'pb-2 uppercase tracking-wider font-semibold text-xs cursor-pointer transition-colors whitespace-nowrap',
  navItemActive: 'text-accent border-b-2 border-accent',
  navItemInactive: 'text-secondary hover:text-accent',
};

const CategoryNav = ({ activeCategory, onCategoryChange }) => {
  return (
    <div className={classes.wrapper}>
      <nav className={classes.nav}>
        {categories.map(({ id, label }) => {
          const isActive = activeCategory === id;
          return (
            <button
              key={id}
              onClick={() => onCategoryChange(id)}
              className={`${classes.navItem} ${
                isActive ? classes.navItemActive : classes.navItemInactive
              }`}
              aria-current={isActive ? 'page' : undefined}
            >
              {label}
            </button>
          );
        })}
      </nav>
    </div>
  );
};

export default CategoryNav;
