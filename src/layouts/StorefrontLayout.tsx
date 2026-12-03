import { useEffect, useState, type FormEvent } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { apiRequest } from '../api/client';

interface PublicPageLink {
  slug: string;
  title: string;
}

interface StorefrontSettings {
  name: string | null;
  supportEmail: string | null;
  currency: string;
}

export function StorefrontLayout() {
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const navigate = useNavigate();
  const [pages, setPages] = useState<PublicPageLink[]>([]);
  const [storeSettings, setStoreSettings] = useState<StorefrontSettings | null>(
    null,
  );

  useEffect(() => {
    let active = true;
    Promise.all([
      apiRequest<{ items: PublicPageLink[] }>('/content/pages'),
      apiRequest<{ settings: StorefrontSettings }>('/content/storefront'),
    ])
      .then(([pageResult, settingsResult]) => {
        if (!active) return;
        setPages(pageResult.items);
        setStoreSettings(settingsResult.settings);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  const storeName = storeSettings?.name?.trim() || 'NovaTrend';

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const query = searchTerm.trim();
    navigate(query ? `/shop?q=${encodeURIComponent(query)}` : '/shop');
    setSearchOpen(false);
  }

  return (
    <>
      <div className="announcement">
        <span>Thoughtful finds for everyday life.</span>
        <span className="announcement__separator" aria-hidden="true">
          |
        </span>
        <span>Prices shown in Nigerian naira</span>
      </div>
      <header className="site-header">
        <Link className="wordmark" to="/" aria-label={`${storeName} home`}>
          {storeName}
        </Link>
        <nav className="primary-nav" aria-label="Main navigation">
          <NavLink end to="/">
            Home
          </NavLink>
          <NavLink to="/shop">Shop</NavLink>
          <NavLink to="/shop?sort=newest">New arrivals</NavLink>
        </nav>
        <div className="header-actions" aria-label="Store actions">
          <button
            aria-label="Search"
            aria-expanded={searchOpen}
            className="icon-button"
            onClick={() => setSearchOpen((open) => !open)}
            type="button"
          >
            <SearchIcon />
          </button>
          <Link aria-label="Account" className="icon-button" to="/account">
            <AccountIcon />
          </Link>
          <Link aria-label="Shopping bag" className="icon-button" to="/cart">
            <BagIcon />
          </Link>
        </div>
      </header>
      {searchOpen && (
        <form className="site-search" onSubmit={submitSearch} role="search">
          <label className="visually-hidden" htmlFor="store-search">
            Search products
          </label>
          <input
            autoFocus
            id="store-search"
            onChange={(event) => setSearchTerm(event.target.value)}
            placeholder="Search products"
            type="search"
            value={searchTerm}
          />
          <button className="button button--primary" type="submit">
            Search
          </button>
        </form>
      )}
      <Outlet />
      <footer className="site-footer">
        <div className="site-footer__main">
          <div>
            <Link className="wordmark wordmark--footer" to="/">
              {storeName}
            </Link>
            <p>Thoughtful finds for everyday life.</p>
          </div>
          <div className="site-footer__links">
            <Link to="/shop">Shop all</Link>
            <Link to="/account">My account</Link>
            <Link to="/cart">Shopping bag</Link>
          </div>
          <div className="site-footer__links" aria-label="Store information">
            <strong>Information</strong>
            {pages.map((page) => (
              <Link
                key={page.slug}
                to={`/pages/${encodeURIComponent(page.slug)}`}
              >
                {page.title}
              </Link>
            ))}
            {storeSettings?.supportEmail && (
              <a href={`mailto:${storeSettings.supportEmail}`}>
                Contact support
              </a>
            )}
          </div>
        </div>
        <div className="site-footer__bottom">
          <span>© {new Date().getFullYear()} NovaTrend</span>
          <span>{storeSettings?.currency ?? 'NGN'} · Single-vendor store</span>
        </div>
      </footer>
    </>
  );
}

function SearchIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24">
      <circle cx="10.8" cy="10.8" r="6.8" />
      <path d="m16 16 5 5" />
    </svg>
  );
}

function AccountIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24">
      <circle cx="12" cy="8" r="3.5" />
      <path d="M4.7 20a7.3 7.3 0 0 1 14.6 0" />
    </svg>
  );
}

function BagIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24">
      <path d="M5 8h14l1 13H4L5 8Z" />
      <path d="M9 9V6a3 3 0 0 1 6 0v3" />
    </svg>
  );
}
