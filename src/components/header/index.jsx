import { Link } from 'gatsby';
import { StaticImage } from 'gatsby-plugin-image';
import React, { useState } from 'react';

// The full header: large photo, name, description and links.
const classes = {
  wrapper: 'block mb-6 md:flex',
  imageWrapper: 'w-full max-w-150',
  image: 'rounded-full transform transition-all duration-150 hover:scale-105',
  contentWrapper: 'flex-none pt-6 md:pt-1 md:flex-1 md:pl-20',
  name: 'text-5xl text-ink font-bold leading-tight tracking-[-0.02em] hover:text-accent',
  description: 'mt-6 text-secondary',
  list: 'mt-6 uppercase tracking-wider',
  item: 'inline list-none pr-4',
  link: 'inline-block py-2 font-semibold text-xs text-secondary hover:text-accent',
  external: 'ml-0.5 opacity-60',
  modal: 'fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center z-50',
  modalImage: 'max-w-md max-h-screen rounded-full',
};

// The compact header on post pages: small photo, name and links on one line.
// On wide screens the name lines up with the post, and the photo sits just left of it
// (16px away, as on phones), at the right edge of the left column and the gap.
const compactClasses = {
  wrapper: 'flex items-center lg:grid lg:grid-cols-page lg:gap-x-20',
  imageWrapper: 'block flex-none w-[52px] lg:justify-self-end lg:translate-x-16',
  contentWrapper: 'pl-4 lg:pl-0',
  name: 'text-xl text-ink font-bold leading-tight tracking-[-0.02em] hover:text-accent',
  list: 'mt-0.5 uppercase tracking-wider',
  item: 'inline list-none pr-3.5',
  link: 'inline-block py-0.5 font-semibold text-xs text-secondary hover:text-accent',
};

const Header = ({ metadata = {}, isHome = false, compact = false }) => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const { name, description, email, linkedin, github, research } = metadata;

  const links = [
    email && { label: 'Email', href: `mailto:${email}` },
    linkedin && { label: 'LinkedIn', href: linkedin },
    github && { label: 'GitHub', href: github },
    research && { label: 'Research', href: research },
  ].filter(Boolean);

  // Links that leave the site get a small ↗
  const linkList = (c) => (
    <ul className={c.list}>
      {links.map(({ label, href }) => (
        <li key={label} className={c.item}>
          <a className={c.link} href={href}>
            {label}
            {href.startsWith('http') && (
              <span aria-hidden="true" className={classes.external}>
                ↗
              </span>
            )}
          </a>
        </li>
      ))}
      <li className={c.item}>
        <Link className={c.link} to="/blog">
          Blog
        </Link>
      </li>
    </ul>
  );

  if (compact) {
    // The post title is the page's main heading here, so the name isn't an <h1>.
    return (
      <div className={compactClasses.wrapper}>
        <Link to="/" className={compactClasses.imageWrapper}>
          <StaticImage
            className={classes.image}
            src="../../images/andreas.jpg"
            alt={name}
            placeholder="dominantColor"
            width={52}
          />
        </Link>
        <div className={compactClasses.contentWrapper}>
          <p className={compactClasses.name}>
            <Link to="/">{name}</Link>
          </p>
          {linkList(compactClasses)}
        </div>
      </div>
    );
  }

  return (
    <div className={classes.wrapper}>
      {/* On the home page, clicking the photo opens a larger version */}
      <div
        className={classes.imageWrapper}
        onClick={isHome ? () => setIsModalOpen(true) : undefined}
      >
        <Link to="/">
          <StaticImage
            className={classes.image}
            src="../../images/andreas.jpg"
            alt={name}
            placeholder="dominantColor"
            width={150}
          />
        </Link>
      </div>

      {isModalOpen && (
        <div className={classes.modal} onClick={() => setIsModalOpen(false)}>
          <StaticImage
            className={classes.modalImage}
            src="../../images/andreas.jpg"
            alt={name}
            placeholder="dominantColor"
            width={448}
          />
        </div>
      )}

      <div className={classes.contentWrapper}>
        <h1 className={classes.name}>
          <Link to="/">{name}</Link>
        </h1>
        <p className={classes.description}>{description}</p>
        {linkList(classes)}
      </div>
    </div>
  );
};

export default Header;
