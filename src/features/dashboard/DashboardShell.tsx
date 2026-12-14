import { Fragment, useEffect, useState, type ReactNode } from 'react';
import {
  FiActivity,
  FiBox,
  FiChevronLeft,
  FiChevronRight,
  FiCreditCard,
  FiFileText,
  FiHeart,
  FiHome,
  FiImage,
  FiMail,
  FiMapPin,
  FiPackage,
  FiRefreshCcw,
  FiSettings,
  FiShield,
  FiShoppingBag,
  FiShoppingCart,
  FiStar,
  FiTag,
  FiTruck,
  FiUser,
  FiUsers,
} from 'react-icons/fi';
import type { IconType } from 'react-icons';
import { Link, NavLink, useLocation } from 'react-router-dom';

export interface DashboardNavigationItem {
  label: string;
  to: string;
  group?: string;
  any?: string[];
  all?: string[];
}

export interface DashboardIdentity {
  email: string;
  name?: string | null;
  roles: string[];
  permissions: string[];
}

const navigationIcons: Record<string, IconType> = {
  Overview: FiHome,
  'Products & media': FiPackage,
  Inventory: FiBox,
  Orders: FiShoppingBag,
  Shipping: FiTruck,
  Promotions: FiTag,
  Payments: FiCreditCard,
  Refunds: FiRefreshCcw,
  Customers: FiUsers,
  'Review moderation': FiStar,
  'Homepage content': FiImage,
  'Content pages': FiFileText,
  Newsletter: FiMail,
  'Store settings': FiSettings,
  'Staff & roles': FiShield,
  'Audit history': FiActivity,
  Account: FiUser,
  Addresses: FiMapPin,
  Wishlist: FiHeart,
};

function getDisplayName(user: DashboardIdentity) {
  const suppliedName = user.name?.trim();
  if (suppliedName) return suppliedName;

  const emailName = user.email.split('@')[0] ?? '';
  const readableName = emailName
    .replace(/[._+-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return readableName
    ? readableName.replace(/\b\p{L}/gu, (letter) => letter.toUpperCase())
    : 'there';
}

export function canAccessAdmin(roles: string[], permissions: string[]) {
  return (
    roles.some((role) => role !== 'Customer') &&
    permissions.some((permission) =>
      [
        'analytics.read',
        'products.read',
        'orders.read',
        'staff.manage',
        'roles.manage',
        'promotions.manage',
        'settings.manage',
        'inventory.read',
        'payments.read',
        'customers.read',
        'content.manage',
      ].includes(permission),
    )
  );
}

export function DashboardShell({
  area,
  user,
  navigation,
  onSignOut,
  error,
  children,
}: {
  area: 'admin' | 'customer';
  user: DashboardIdentity;
  navigation: DashboardNavigationItem[];
  onSignOut: () => void;
  error?: string;
  children: ReactNode;
}) {
  const location = useLocation();
  const storageKey = `${area}-sidebar-collapsed`;
  const [collapsed, setCollapsed] = useState(
    () => localStorage.getItem(storageKey) === 'true',
  );
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!mobileOpen) return;
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') setMobileOpen(false);
    }
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [mobileOpen]);

  function toggleCollapsed() {
    setCollapsed((current) => {
      localStorage.setItem(storageKey, String(!current));
      return !current;
    });
  }

  const visibleLinks = navigation.filter((item) =>
    item.to === '/admin' && !canAccessAdmin(user.roles, user.permissions)
      ? false
      : item.any
        ? item.any.some((permission) => user.permissions.includes(permission))
        : item.all
          ? item.all.every((permission) =>
              user.permissions.includes(permission),
            )
          : true,
  );

  return (
    <div
      className={`dashboard-shell dashboard-shell--admin${collapsed ? ' dashboard-shell--collapsed' : ''}${mobileOpen ? ' dashboard-shell--mobile-open' : ''}`}
      data-dashboard-area={area}
    >
      <header className="dashboard-topbar">
        <button
          className="dashboard-mobile-menu"
          onClick={() => setMobileOpen((open) => !open)}
          type="button"
          aria-expanded={mobileOpen}
          aria-label={mobileOpen ? 'Close navigation' : 'Open navigation'}
        >
          <span
            aria-hidden="true"
            className={`dashboard-menu-icon${mobileOpen ? ' dashboard-menu-icon--open' : ''}`}
          >
            <span />
            <span />
            <span />
          </span>
        </button>
        <Link className="wordmark" to="/">
          <img
            alt=""
            aria-hidden="true"
            className="wordmark__logo"
            src="/assets/logo/drimbleLogo-mark.png"
          />
          <span>NovaTrend</span>
          <small>{area === 'admin' ? ' · Admin' : ' · My account'}</small>
        </Link>
        <div className="dashboard-topbar__actions">
          <div className="dashboard-profile" aria-label={`Hi, welcome ${getDisplayName(user)}`}>
            <span className="dashboard-profile__icon" aria-hidden="true">
              <FiUser aria-hidden="true" />
            </span>
            <span className="dashboard-profile__welcome">
              Hi, welcome <strong>{getDisplayName(user)}</strong>
            </span>
          </div>
          <button
            className="button button--outline"
            onClick={onSignOut}
            type="button"
          >
            Sign out
          </button>
        </div>
      </header>
      <div className="dashboard-frame">
        <nav className="dashboard-nav" aria-label="Dashboard navigation">
          <Link
            className="dashboard-nav__brand"
            to={area === 'admin' ? '/admin' : '/account'}
            title={area === 'admin' ? 'NovaTrend administration' : 'My account'}
          >
            <img
              alt=""
              aria-hidden="true"
              className="dashboard-brand__logo"
              src="/assets/logo/drimbleLogo-mark.png"
            />
            <span className="dashboard-nav__label">
              NovaTrend
              <small>{area === 'admin' ? 'STORE ADMIN' : 'MY ACCOUNT'}</small>
            </span>
          </Link>
          <button
            className="dashboard-sidebar-toggle"
            onClick={toggleCollapsed}
            type="button"
            aria-expanded={!collapsed}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? (
              <FiChevronRight aria-hidden="true" />
            ) : (
              <FiChevronLeft aria-hidden="true" />
            )}
            <span className="dashboard-sidebar-toggle__label">
              {collapsed ? 'Expand' : 'Collapse'}
            </span>
          </button>
          {visibleLinks.map(({ label, to, group }, index) => {
            const NavigationIcon = navigationIcons[label] ?? FiHome;
            return (
              <Fragment key={to}>
                {area === 'admin' && group &&
                  visibleLinks[index - 1]?.group !== group && (
                    <span className="dashboard-nav-caption">{group}</span>
                  )}
                <NavLink
                  end={to === '/admin' || to === '/account'}
                  title={label}
                  to={to}
                  onClick={() => setMobileOpen(false)}
                >
                  <span className="dashboard-nav__icon" aria-hidden="true">
                    <NavigationIcon aria-hidden="true" />
                  </span>
                  <span className="dashboard-nav__label">{label}</span>
                </NavLink>
              </Fragment>
            );
          })}
          {area === 'admin' ? (
            <Link
              className="dashboard-nav__store"
              title="View storefront"
              to="/"
              onClick={() => setMobileOpen(false)}
            >
              <span className="dashboard-nav__icon" aria-hidden="true">
                ↗
              </span>
              <span className="dashboard-nav__label">View storefront</span>
            </Link>
          ) : (
            <Link
              className="dashboard-nav__store"
              title="Continue shopping"
              to="/shop"
              onClick={() => setMobileOpen(false)}
            >
              <span className="dashboard-nav__icon" aria-hidden="true">
                <FiShoppingCart aria-hidden="true" />
              </span>
              <span className="dashboard-nav__label">Continue shopping</span>
            </Link>
          )}
        </nav>
        <main className="dashboard-content">
          {error && (
            <p className="dashboard-alert" role="alert">
              {error}
            </p>
          )}
          {children}
        </main>
      </div>
      {mobileOpen && (
        <button
          className="dashboard-backdrop"
          onClick={() => setMobileOpen(false)}
          type="button"
          aria-label="Close navigation"
        />
      )}
    </div>
  );
}
