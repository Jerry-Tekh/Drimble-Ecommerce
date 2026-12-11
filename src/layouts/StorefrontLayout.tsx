import { useEffect, useState, type FormEvent } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { apiRequest } from '../api/client';
import type { CustomerCart } from '../api/contracts';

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
  const location = useLocation();
  const [pages, setPages] = useState<PublicPageLink[]>([]);
  const [storeSettings, setStoreSettings] = useState<StorefrontSettings | null>(
    null,
  );
  const [cartCount, setCartCount] = useState(0);
  const [cartNotice, setCartNotice] = useState('');

  function updateCartCount(cart: CustomerCart) {
    setCartCount(cart.items.reduce((total, item) => total + item.quantity, 0));
  }

  useEffect(() => {
    let active = true;
    apiRequest<{ cart: CustomerCart }>('/cart')
      .then(({ cart }) => {
        if (active) updateCartCount(cart);
      })
      .catch(() => undefined);

    function onCartUpdated(event: Event) {
      const cart = (event as CustomEvent<CustomerCart>).detail;
      if (cart) updateCartCount(cart);
    }
    function onCartAdded() {
      setCartNotice('Item added to your bag.');
      window.setTimeout(() => setCartNotice(''), 3500);
    }
    window.addEventListener('cart:updated', onCartUpdated);
    window.addEventListener('cart:added', onCartAdded);
    return () => {
      active = false;
      window.removeEventListener('cart:updated', onCartUpdated);
      window.removeEventListener('cart:added', onCartAdded);
    };
  }, [location.pathname]);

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
  const activeShopSort = new URLSearchParams(location.search).get('sort');

  useEffect(() => {
    setSearchOpen(false);
  }, [location.pathname, location.search]);

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const query = searchTerm.trim();
    navigate(query ? `/shop?q=${encodeURIComponent(query)}` : '/shop');
    setSearchOpen(false);
  }

  return (
    <>
      <div className="announcement" aria-label="Store information">
        <p className="visually-hidden">
          Thoughtful finds for everyday life. Prices shown in Nigerian naira.
        </p>
        <div className="announcement__viewport" aria-hidden="true">
          <div className="announcement__track">
            {[0, 1].map((copy) => (
              <span className="announcement__message" key={copy}>
                <span>Thoughtful finds for everyday life.</span>
                <span className="announcement__separator">•</span>
                <span>Prices shown in Nigerian naira</span>
              </span>
            ))}
          </div>
        </div>
      </div>
      <header className="site-header">
        <Link className="wordmark" to="/" aria-label={`${storeName} home`}>
          <img
            alt=""
            aria-hidden="true"
            className="wordmark__logo"
            src="/assets/logo/drimbleLogo-mark.png"
          />
          <span>{storeName}</span>
        </Link>
        <nav className="primary-nav" aria-label="Main navigation">
          <Link aria-current={location.pathname === '/' ? 'page' : undefined} to="/">
            Home
          </Link>
          <Link
            aria-current={location.pathname === '/shop' && !activeShopSort ? 'page' : undefined}
            to="/shop"
          >
            Shop all
          </Link>
          <Link
            aria-current={location.pathname === '/shop' && activeShopSort === 'best_selling' ? 'page' : undefined}
            to="/shop?sort=best_selling"
          >
            Best sellers
          </Link>
          <Link
            aria-current={location.pathname === '/shop' && activeShopSort === 'newest' ? 'page' : undefined}
            to="/shop?sort=newest"
          >
            New arrivals
          </Link>
        </nav>
        <div className="header-actions" aria-label="Store actions">
          <button
            aria-label="Search"
            aria-expanded={searchOpen}
            aria-controls="store-search-panel"
            className="icon-button"
            onClick={() => setSearchOpen((open) => !open)}
            title="Search products"
            type="button"
          >
            <SearchIcon />
          </button>
          <Link aria-label="Your account" className="icon-button" to="/account">
            <AccountIcon />
          </Link>
          <Link aria-label={`Shopping bag${cartCount ? `, ${cartCount} ${cartCount === 1 ? 'item' : 'items'}` : ''}`} className="icon-button bag-link" to="/cart">
            <BagIcon />
            {cartCount > 0 && <span className="bag-count" aria-hidden="true">{cartCount > 99 ? '99+' : cartCount}</span>}
          </Link>
        </div>
      </header>
      {cartNotice && <div className="cart-toast" role="status" aria-live="polite">{cartNotice} <Link to="/cart">View bag</Link></div>}
      {searchOpen && (
        <form className="site-search" id="store-search-panel" onSubmit={submitSearch} role="search">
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
        <div className="site-footer__feature">
          <div>
            <p className="eyebrow">Thoughtful finds for everyday life</p>
            <h2>Make room for something good.</h2>
            <p>Explore men’s style, home pieces, and everyday technology.</p>
          </div>
          <Link className="button button--light" to="/shop">
            Explore the shop
          </Link>
        </div>
        <div className="site-footer__main">
          <div className="site-footer__brand">
            <Link className="wordmark wordmark--footer" to="/">
              <img
                alt=""
                aria-hidden="true"
                className="wordmark__logo"
                src="/assets/logo/drimbleLogo-mark.png"
              />
              <span>{storeName}</span>
            </Link>
            <p>
              A considered collection of useful, well-chosen finds for your
              everyday life.
            </p>
            <span className="site-footer__market">
              Shopping in {storeSettings?.currency ?? 'NGN'}
            </span>
          </div>
          <nav className="site-footer__column" aria-label="Shop">
            <strong>Shop</strong>
            <Link to="/shop">All products</Link>
            <Link to="/shop?sort=best_selling">Best sellers</Link>
            <Link to="/shop?sort=newest">New arrivals</Link>
            <Link to="/cart">Shopping bag</Link>
          </nav>
          <nav className="site-footer__column" aria-label="Your account">
            <strong>Your account</strong>
            <Link to="/account">My account</Link>
            <Link to="/account/orders">Orders and tracking</Link>
            <Link to="/account/addresses">Saved addresses</Link>
            <Link to="/account/wishlist">Wishlist</Link>
          </nav>
          <nav className="site-footer__column" aria-label="Help and information">
            <strong>Help &amp; information</strong>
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
          </nav>
        </div>
        <div className="site-footer__bottom">
          <span>© {new Date().getFullYear()} {storeName}. All rights reserved.</span>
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
