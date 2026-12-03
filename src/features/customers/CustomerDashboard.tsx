import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { ApiClientError, apiRequest } from '../../api/client';

interface CustomerUser {
  id: string;
  email: string;
  emailVerifiedAt: string | null;
  roles: string[];
  permissions: string[];
}

interface Address {
  id: string;
  label: string;
  recipientName: string;
  phone: string;
  addressLine1: string;
  addressLine2: string | null;
  city: string;
  stateOrRegion: string;
  postalCode: string | null;
  countryCode: string;
  landmark: string | null;
  isDefault: boolean;
}

interface WishlistItem {
  variantId: string;
  variantName: string;
  priceKobo: string;
  productName: string;
  productSlug: string;
  productStatus: string;
  imageUrl: string | null;
  imageAlt: string | null;
  inStock: boolean;
}

function errorText(error: unknown) {
  return error instanceof ApiClientError
    ? error.message
    : 'We could not complete that request.';
}

export function CustomerDashboardLayout() {
  const [user, setUser] = useState<CustomerUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(
    () => localStorage.getItem('customer-sidebar-collapsed') === 'true',
  );
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const navigate = useNavigate();
  useEffect(() => {
    let active = true;
    apiRequest<{ user: CustomerUser }>('/auth/me')
      .then(({ user: account }) => {
        if (active) setUser(account);
      })
      .catch((reason: unknown) => {
        if (active) setError(errorText(reason));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function signOut() {
    try {
      await apiRequest('/auth/logout', { method: 'POST' });
      navigate('/login', { replace: true });
    } catch (reason) {
      setError(errorText(reason));
    }
  }

  if (loading)
    return (
      <main className="dashboard-message" role="status">
        Loading your account…
      </main>
    );
  if (!user)
    return (
      <main className="dashboard-message">
        <p className="eyebrow">Your account</p>
        <h1>Sign in to continue.</h1>
        <p>{error}</p>
        <Link className="button button--primary" to="/login">
          Sign in
        </Link>
      </main>
    );
  return (
    <div
      className={`customer-dashboard${sidebarCollapsed ? ' customer-dashboard--collapsed' : ''}${sidebarOpen ? ' customer-dashboard--mobile-open' : ''}`}
    >
      <div className="customer-dashboard__heading">
        <button
          className="dashboard-mobile-menu"
          onClick={() => setSidebarOpen((open) => !open)}
          type="button"
          aria-expanded={sidebarOpen}
          aria-label={sidebarOpen ? 'Close navigation' : 'Open navigation'}
        >
          ☰
        </button>
        <div>
          <p className="eyebrow">Your NovaTrend account</p>
          <h1>Welcome back</h1>
          <p>{user.email}</p>
        </div>
        <button
          className="button button--outline"
          onClick={() => void signOut()}
          type="button"
        >
          Sign out
        </button>
      </div>
      {error && (
        <p className="dashboard-alert" role="alert">
          {error}
        </p>
      )}
      <div className="customer-dashboard__frame">
        <nav
          className="customer-dashboard__nav"
          aria-label="Account navigation"
        >
          <Link
            className="dashboard-nav__brand"
            to="/account"
            title="NovaTrend account"
          >
            <span className="dashboard-brand__mark">N</span>
            <span className="dashboard-nav__label">
              NovaTrend<small>MY ACCOUNT</small>
            </span>
          </Link>
          <button
            className="dashboard-sidebar-toggle"
            onClick={() =>
              setSidebarCollapsed((collapsed) => {
                localStorage.setItem(
                  'customer-sidebar-collapsed',
                  String(!collapsed),
                );
                return !collapsed;
              })
            }
            type="button"
            aria-expanded={!sidebarCollapsed}
            aria-label={
              sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'
            }
          >
            <span aria-hidden="true">{sidebarCollapsed ? '→' : '←'}</span>
            <span className="dashboard-sidebar-toggle__label">
              {sidebarCollapsed ? 'Expand' : 'Collapse'}
            </span>
          </button>
          <NavLink end to="/account" onClick={() => setSidebarOpen(false)}>
            <span className="dashboard-nav__icon" aria-hidden="true">
              OV
            </span>
            <span className="dashboard-nav__label">Overview</span>
          </NavLink>
          <NavLink to="/account/orders" onClick={() => setSidebarOpen(false)}>
            <span className="dashboard-nav__icon" aria-hidden="true">
              OR
            </span>
            <span className="dashboard-nav__label">Orders</span>
          </NavLink>
          <NavLink
            to="/account/addresses"
            onClick={() => setSidebarOpen(false)}
          >
            <span className="dashboard-nav__icon" aria-hidden="true">
              AD
            </span>
            <span className="dashboard-nav__label">Addresses</span>
          </NavLink>
          <NavLink to="/account/wishlist" onClick={() => setSidebarOpen(false)}>
            <span className="dashboard-nav__icon" aria-hidden="true">
              WL
            </span>
            <span className="dashboard-nav__label">Wishlist</span>
          </NavLink>
          <NavLink to="/account/reviews" onClick={() => setSidebarOpen(false)}>
            <span className="dashboard-nav__icon" aria-hidden="true">
              RV
            </span>
            <span className="dashboard-nav__label">My reviews</span>
          </NavLink>
          <NavLink to="/account/security" onClick={() => setSidebarOpen(false)}>
            <span className="dashboard-nav__icon" aria-hidden="true">
              SE
            </span>
            <span className="dashboard-nav__label">Password & security</span>
          </NavLink>
          {user.permissions.some((permission) =>
            [
              'analytics.read',
              'products.read',
              'orders.read',
              'staff.manage',
              'roles.manage',
              'promotions.manage',
              'settings.manage',
            ].includes(permission),
          ) && (
            <NavLink
              className="customer-dashboard__admin"
              to="/admin"
              onClick={() => setSidebarOpen(false)}
            >
              <span className="dashboard-nav__icon" aria-hidden="true">
                AD
              </span>
              <span className="dashboard-nav__label">Store administration</span>
            </NavLink>
          )}
        </nav>
        <div className="customer-dashboard__content">
          <Outlet context={{ user }} />
        </div>
      </div>
      {sidebarOpen && (
        <button
          className="dashboard-backdrop"
          onClick={() => setSidebarOpen(false)}
          type="button"
          aria-label="Close navigation"
        />
      )}
    </div>
  );
}

export function CustomerOverviewPage() {
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [wishlistCount, setWishlistCount] = useState(0);
  const [orderCount, setOrderCount] = useState(0);
  const [error, setError] = useState('');
  useEffect(() => {
    Promise.all([
      apiRequest<{ items: Address[] }>('/account/addresses'),
      apiRequest<{ items: WishlistItem[] }>('/account/wishlist'),
      apiRequest<{ items: unknown[]; pagination: { totalItems: number } }>(
        '/orders?page=1&pageSize=1',
      ),
    ])
      .then(([addressResult, wishlistResult, orderResult]) => {
        setAddresses(addressResult.items);
        setWishlistCount(wishlistResult.items.length);
        setOrderCount(orderResult.pagination.totalItems);
      })
      .catch((reason: unknown) => setError(errorText(reason)));
  }, []);
  return (
    <section className="customer-account-page">
      <p className="eyebrow">Account overview</p>
      <h2>Your account at a glance</h2>
      {error && (
        <p className="dashboard-alert" role="alert">
          {error}
        </p>
      )}
      <div className="customer-summary-grid">
        <Link className="customer-summary-card" to="/account/orders">
          <span>Recent orders</span>
          <strong>{orderCount}</strong>
          <small>View order history and tracking</small>
        </Link>
        <Link className="customer-summary-card" to="/account/addresses">
          <span>Saved addresses</span>
          <strong>{addresses.length}</strong>
          <small>Manage delivery details</small>
        </Link>
        <Link className="customer-summary-card" to="/account/wishlist">
          <span>Wishlist items</span>
          <strong>{wishlistCount}</strong>
          <small>Keep your favourite finds close</small>
        </Link>
      </div>
      <section className="dashboard-panel account-status-panel">
        <p className="eyebrow">Account status</p>
        <h3>Profile</h3>
        <p>Your email verification and account access are managed securely.</p>
        <Link to="/account/security">Password &amp; active sessions</Link>
      </section>
    </section>
  );
}

const addressFields: Array<{
  key: keyof Omit<Address, 'id' | 'isDefault'>;
  label: string;
  required?: boolean;
}> = [
  { key: 'label', label: 'Address label', required: true },
  { key: 'recipientName', label: 'Recipient name', required: true },
  { key: 'phone', label: 'Phone number', required: true },
  { key: 'addressLine1', label: 'Address line 1', required: true },
  { key: 'addressLine2', label: 'Address line 2' },
  { key: 'city', label: 'City', required: true },
  { key: 'stateOrRegion', label: 'State or region', required: true },
  { key: 'postalCode', label: 'Postal code' },
  { key: 'countryCode', label: 'Country code', required: true },
  { key: 'landmark', label: 'Nearby landmark' },
];

export function CustomerAddressesPage() {
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [editing, setEditing] = useState<Address | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const load = useCallback(async () => {
    setLoading(true);
    try {
      setAddresses(
        (await apiRequest<{ items: Address[] }>('/account/addresses')).items,
      );
      setError('');
    } catch (reason) {
      setError(errorText(reason));
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  async function saveAddress(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const payload: Record<string, string | boolean | null> = {};
    for (const { key } of addressFields)
      payload[key] = String(formData.get(key) ?? '').trim() || null;
    payload.isDefault = formData.get('isDefault') === 'on';
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await apiRequest(
        editing
          ? `/account/addresses/${encodeURIComponent(editing.id)}`
          : '/account/addresses',
        { method: editing ? 'PATCH' : 'POST', body: payload },
      );
      setEditing(null);
      setFormOpen(false);
      setMessage('Address saved.');
      await load();
    } catch (reason) {
      setError(errorText(reason));
    } finally {
      setBusy(false);
    }
  }

  async function removeAddress(address: Address) {
    if (!window.confirm(`Remove the ${address.label} address?`)) return;
    setBusy(true);
    setError('');
    try {
      await apiRequest(`/account/addresses/${encodeURIComponent(address.id)}`, {
        method: 'DELETE',
      });
      setMessage('Address removed.');
      await load();
    } catch (reason) {
      setError(errorText(reason));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="customer-account-page">
      <div className="dashboard-page-heading">
        <div>
          <p className="eyebrow">Delivery details</p>
          <h2>Saved addresses</h2>
          <p>Addresses are private to your account.</p>
        </div>
        <button
          className="button button--outline"
          onClick={() => {
            setEditing(null);
            setFormOpen(true);
          }}
          type="button"
        >
          Add address
        </button>
      </div>
      {error && (
        <p className="dashboard-alert" role="alert">
          {error}
        </p>
      )}
      {message && (
        <p className="dashboard-success" role="status">
          {message}
        </p>
      )}
      <div className="address-grid">
        {addresses.map((address) => (
          <article className="dashboard-panel address-card" key={address.id}>
            <div className="role-card__heading">
              <h3>{address.label}</h3>
              {address.isDefault && (
                <span className="status-pill">Default</span>
              )}
            </div>
            <strong>{address.recipientName}</strong>
            <p>{address.phone}</p>
            <p>
              {address.addressLine1}
              {address.addressLine2 ? `, ${address.addressLine2}` : ''}
            </p>
            <p>
              {address.city}, {address.stateOrRegion} {address.postalCode ?? ''}
            </p>
            <p>
              {address.countryCode}
              {address.landmark ? ` · ${address.landmark}` : ''}
            </p>
            <div className="address-card__actions">
              <button
                className="text-button"
                onClick={() => {
                  setEditing(address);
                  setFormOpen(true);
                }}
                type="button"
              >
                Edit
              </button>
              <button
                className="text-button text-button--danger"
                disabled={busy}
                onClick={() => void removeAddress(address)}
                type="button"
              >
                Remove
              </button>
            </div>
          </article>
        ))}
        {!loading && addresses.length === 0 && (
          <p className="dashboard-empty">
            No saved addresses yet. Add one to speed up checkout.
          </p>
        )}
      </div>
      {loading && <p role="status">Loading addresses…</p>}
      {formOpen || addresses.length === 0 ? (
        <section className="dashboard-panel address-form-panel">
          <p className="eyebrow">
            {editing ? 'Update delivery details' : 'New delivery details'}
          </p>
          <h3>{editing ? 'Edit address' : 'Add an address'}</h3>
          <form
            className="dashboard-form address-form-grid"
            key={editing?.id ?? 'new'}
            onSubmit={(event) => void saveAddress(event)}
          >
            {addressFields.map(({ key, label, required }) => (
              <label key={key}>
                {label}
                <input
                  autoComplete={key === 'phone' ? 'tel' : undefined}
                  defaultValue={
                    editing?.[key] ?? (key === 'countryCode' ? 'NG' : '')
                  }
                  maxLength={key === 'addressLine1' ? 200 : undefined}
                  name={key}
                  required={required}
                />
              </label>
            ))}
            <label className="checkbox-line">
              <input
                defaultChecked={editing?.isDefault ?? addresses.length === 0}
                name="isDefault"
                type="checkbox"
              />
              Make this my default address
            </label>
            <div className="address-form-actions">
              <button
                className="button button--primary"
                disabled={busy}
                type="submit"
              >
                {busy ? 'Saving…' : 'Save address'}
              </button>
              {(editing || addresses.length > 0) && (
                <button
                  className="button button--outline"
                  onClick={() => {
                    setEditing(null);
                    setFormOpen(false);
                  }}
                  type="button"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>
        </section>
      ) : null}
    </section>
  );
}

export function CustomerWishlistPage() {
  const [items, setItems] = useState<WishlistItem[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const load = useCallback(() => {
    setLoading(true);
    apiRequest<{ items: WishlistItem[] }>('/account/wishlist')
      .then(({ items: rows }) => setItems(rows))
      .catch((reason: unknown) => setError(errorText(reason)))
      .finally(() => setLoading(false));
  }, []);
  useEffect(load, [load]);
  async function remove(variantId: string) {
    try {
      await apiRequest(`/account/wishlist/${encodeURIComponent(variantId)}`, {
        method: 'DELETE',
      });
      setItems((current) =>
        current.filter((item) => item.variantId !== variantId),
      );
    } catch (reason) {
      setError(errorText(reason));
    }
  }
  return (
    <section className="customer-account-page">
      <p className="eyebrow">Saved for later</p>
      <h2>Your wishlist</h2>
      {error && (
        <p className="dashboard-alert" role="alert">
          {error}
        </p>
      )}
      {loading && <p role="status">Loading your wishlist…</p>}
      {!loading && !items.length && (
        <div className="dashboard-empty">
          <h3>Your wishlist is waiting.</h3>
          <p>Save items while browsing and come back to them here.</p>
          <Link className="button button--primary" to="/shop">
            Explore the shop
          </Link>
        </div>
      )}
      <div className="wishlist-grid">
        {items.map((item) => (
          <article className="wishlist-card" key={item.variantId}>
            {item.imageUrl ? (
              <Link to={`/products/${encodeURIComponent(item.productSlug)}`}>
                <img
                  alt={item.imageAlt ?? item.productName}
                  src={item.imageUrl}
                />
              </Link>
            ) : (
              <div className="wishlist-card__placeholder">NovaTrend</div>
            )}
            <div className="wishlist-card__body">
              <p className="eyebrow">{item.variantName}</p>
              <h3>
                <Link to={`/products/${encodeURIComponent(item.productSlug)}`}>
                  {item.productName}
                </Link>
              </h3>
              <strong>
                ₦
                {new Intl.NumberFormat('en-NG').format(
                  Number(BigInt(item.priceKobo)) / 100,
                )}
              </strong>
              <span className="dashboard-muted">
                {item.productStatus === 'PUBLISHED' && item.inStock
                  ? 'Available'
                  : 'Currently unavailable'}
              </span>
              <button
                className="text-button text-button--danger"
                onClick={() => void remove(item.variantId)}
                type="button"
              >
                Remove from wishlist
              </button>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

interface EligibleProduct {
  id: string;
  name: string;
  slug: string;
}
interface CustomerReview {
  id: string;
  rating: number;
  title: string | null;
  body: string | null;
  status: string;
  createdAt: string;
  product: { name: string; slug: string };
}

export function CustomerReviewsPage() {
  const [products, setProducts] = useState<EligibleProduct[]>([]);
  const [reviews, setReviews] = useState<CustomerReview[]>([]);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    try {
      const [eligible, ownReviews] = await Promise.all([
        apiRequest<{ items: EligibleProduct[] }>('/account/reviews/eligible'),
        apiRequest<{ items: CustomerReview[] }>('/account/reviews'),
      ]);
      setProducts(eligible.items);
      setReviews(ownReviews.items);
      setError('');
    } catch (reason) {
      setError(errorText(reason));
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    setBusy(true);
    setError('');
    setSuccess('');
    try {
      await apiRequest('/account/reviews', {
        method: 'POST',
        body: {
          productSlug: form.get('productSlug'),
          rating: Number(form.get('rating')),
          title: String(form.get('title') ?? '').trim() || null,
          body: String(form.get('body') ?? '').trim() || null,
        },
      });
      setSuccess('Review submitted for moderation.');
      formElement.reset();
      await load();
    } catch (reason) {
      setError(errorText(reason));
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="customer-account-page">
      <p className="eyebrow">Your feedback</p>
      <h2>My reviews</h2>
      <p>
        Reviews are available for products in paid orders and appear publicly
        after moderation.
      </p>
      {error && (
        <p className="dashboard-alert" role="alert">
          {error}
        </p>
      )}
      {success && (
        <p className="dashboard-success" role="status">
          {success}
        </p>
      )}
      {products.length > 0 && (
        <form
          className="dashboard-panel dashboard-form review-form"
          onSubmit={(event) => void submit(event)}
        >
          <h3>Write a product review</h3>
          <label>
            Purchased product
            <select name="productSlug" required>
              {products.map((product) => (
                <option key={product.id} value={product.slug}>
                  {product.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Rating
            <select name="rating" required>
              <option value="5">5 · Excellent</option>
              <option value="4">4 · Good</option>
              <option value="3">3 · It’s okay</option>
              <option value="2">2 · Disappointed</option>
              <option value="1">1 · Poor</option>
            </select>
          </label>
          <label>
            Title
            <input maxLength={160} name="title" />
          </label>
          <label>
            Your review
            <textarea maxLength={3000} name="body" rows={5} />
          </label>
          <button
            className="button button--primary"
            disabled={busy}
            type="submit"
          >
            {busy ? 'Submitting…' : 'Submit review'}
          </button>
        </form>
      )}
      {!products.length && (
        <p className="dashboard-empty">
          After a paid order, eligible products will appear here for review.
        </p>
      )}
      <div className="review-list">
        {reviews.map((review) => (
          <article className="dashboard-panel review-card" key={review.id}>
            <div className="role-card__heading">
              <h3>{review.product.name}</h3>
              <span>
                {review.rating}/5 · {review.status.replaceAll('_', ' ')}
              </span>
            </div>
            {review.title && <strong>{review.title}</strong>}
            <p>{review.body}</p>
            <small className="dashboard-muted">
              Submitted {new Date(review.createdAt).toLocaleDateString()}
            </small>
          </article>
        ))}
      </div>
    </section>
  );
}

interface ActiveSession {
  id: string;
  createdAt: string;
  expiresAt: string;
  userAgent: string | null;
  current: boolean;
}

export function CustomerSecurityPage() {
  const [sessions, setSessions] = useState<ActiveSession[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const navigate = useNavigate();
  const load = useCallback(
    () =>
      apiRequest<{ sessions: ActiveSession[] }>('/auth/sessions')
        .then(({ sessions: rows }) => {
          setSessions(rows);
          setError('');
        })
        .catch((reason: unknown) => setError(errorText(reason))),
    [],
  );
  useEffect(() => {
    void load();
  }, [load]);
  async function revoke(session: ActiveSession) {
    if (
      !window.confirm(
        session.current ? 'Sign out this device now?' : 'Sign out this device?',
      )
    )
      return;
    setBusy(session.id);
    setError('');
    try {
      await apiRequest(
        `/auth/sessions/${encodeURIComponent(session.id)}/revoke`,
        { method: 'POST' },
      );
      if (session.current) {
        navigate('/login', { replace: true });
        return;
      }
      await load();
    } catch (reason) {
      setError(errorText(reason));
    } finally {
      setBusy('');
    }
  }
  return (
    <section className="customer-account-page">
      <p className="eyebrow">Account protection</p>
      <h2>Password &amp; active sessions</h2>
      <div className="dashboard-panel account-status-panel">
        <h3>Password reset</h3>
        <p>
          Request a secure password reset link sent to your registered email
          address.
        </p>
        <Link to="/forgot-password">Reset password</Link>
      </div>
      {error && (
        <p className="dashboard-alert" role="alert">
          {error}
        </p>
      )}
      <section className="dashboard-panel dashboard-panel--spaced">
        <div className="dashboard-panel__heading">
          <h3>Signed-in devices</h3>
          <button
            className="button button--outline"
            onClick={() => void load()}
            type="button"
          >
            Refresh
          </button>
        </div>
        {sessions.map((session) => (
          <article className="session-row" key={session.id}>
            <div>
              <strong>
                {session.current ? 'This device' : 'Other device'}
              </strong>
              <p>{session.userAgent || 'Browser details unavailable'}</p>
              <small className="dashboard-muted">
                Signed in {new Date(session.createdAt).toLocaleString()} ·
                Expires {new Date(session.expiresAt).toLocaleDateString()}
              </small>
            </div>
            <button
              className="text-button text-button--danger"
              disabled={busy === session.id}
              onClick={() => void revoke(session)}
              type="button"
            >
              {busy === session.id ? 'Signing out…' : 'Sign out'}
            </button>
          </article>
        ))}
        {!sessions.length && (
          <p className="dashboard-empty">No active sessions found.</p>
        )}
      </section>
    </section>
  );
}
