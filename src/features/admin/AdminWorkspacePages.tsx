import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { ApiClientError, apiRequest, apiUpload } from '../../api/client';

function message(error: unknown) {
  return error instanceof ApiClientError
    ? error.message
    : 'The request could not be completed.';
}

export function AdminCustomersPage() {
  const [query, setQuery] = useState('');
  const [items, setItems] = useState<
    Array<{
      id: string;
      email: string;
      status: string;
      emailVerifiedAt: string | null;
      createdAt: string;
      ordersCount: number;
    }>
  >([]);
  const [error, setError] = useState('');
  const load = useCallback(
    () =>
      apiRequest<{ items: typeof items }>(
        `/admin/customers?q=${encodeURIComponent(query)}&pageSize=50`,
      )
        .then(({ items: rows }) => {
          setItems(rows);
          setError('');
        })
        .catch((reason: unknown) => setError(message(reason))),
    [query],
  );
  useEffect(() => {
    void load();
  }, [load]);
  return (
    <section className="admin-page">
      <div className="dashboard-page-heading">
        <div>
          <p className="eyebrow">Customer accounts</p>
          <h1>Customers</h1>
          <p>Verified customer records, account status and order counts.</p>
        </div>
        <label className="table-search">
          Search email
          <input
            onChange={(event) => setQuery(event.target.value)}
            type="search"
            value={query}
          />
        </label>
      </div>
      {error && (
        <p className="dashboard-alert" role="alert">
          {error}
        </p>
      )}
      <div className="dashboard-panel responsive-table">
        <table>
          <thead>
            <tr>
              <th>Email</th>
              <th>Status</th>
              <th>Verified</th>
              <th>Orders</th>
              <th>Joined</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr key={item.id}>
                <td>{item.email}</td>
                <td>{item.status.replaceAll('_', ' ')}</td>
                <td>
                  {item.emailVerifiedAt
                    ? new Date(item.emailVerifiedAt).toLocaleDateString()
                    : 'Not verified'}
                </td>
                <td>{item.ordersCount}</td>
                <td>{new Date(item.createdAt).toLocaleDateString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!items.length && !error && (
          <p className="dashboard-empty">No customer accounts found.</p>
        )}
      </div>
    </section>
  );
}

interface InventoryRow {
  variantId: string;
  sku: string;
  variant: string;
  product: string;
  onHand: number;
  reserved: number;
  available: number;
  updatedAt: string;
}
interface Movement {
  quantityDelta: number;
  resultingOnHand: number;
  reason: string;
  createdAt: string;
  actor: { email: string } | null;
}

export function AdminInventoryPage() {
  const [query, setQuery] = useState('');
  const [items, setItems] = useState<InventoryRow[]>([]);
  const [movements, setMovements] = useState<Record<string, Movement[]>>({});
  const [error, setError] = useState('');
  const [messageText, setMessageText] = useState('');
  const [busyId, setBusyId] = useState('');
  const load = useCallback(
    () =>
      apiRequest<{ items: InventoryRow[] }>(
        `/admin/inventory?q=${encodeURIComponent(query)}&pageSize=50`,
      )
        .then(({ items: rows }) => {
          setItems(rows);
          setError('');
        })
        .catch((reason: unknown) => setError(message(reason))),
    [query],
  );
  useEffect(() => {
    void load();
  }, [load]);
  async function adjust(event: FormEvent<HTMLFormElement>, item: InventoryRow) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const delta = Number(form.get('delta'));
    const reason = String(form.get('reason') ?? '').trim();
    setBusyId(item.variantId);
    setError('');
    setMessageText('');
    try {
      await apiRequest('/admin/inventory/adjustments', {
        method: 'POST',
        body: { variantId: item.variantId, delta, reason },
      });
      setMessageText(`Stock updated for ${item.sku}.`);
      formElement.reset();
      await load();
    } catch (reasonError) {
      setError(message(reasonError));
    } finally {
      setBusyId('');
    }
  }
  async function showMovements(variantId: string) {
    try {
      const result = await apiRequest<{ items: Movement[] }>(
        `/admin/inventory/${encodeURIComponent(variantId)}/movements`,
      );
      setMovements((current) => ({ ...current, [variantId]: result.items }));
    } catch (reason) {
      setError(message(reason));
    }
  }
  return (
    <section className="admin-page">
      <div className="dashboard-page-heading">
        <div>
          <p className="eyebrow">Stock control</p>
          <h1>Inventory</h1>
          <p>
            Adjustments are ledgered with the acting staff account and reason.
          </p>
        </div>
        <label className="table-search">
          Find SKU or product
          <input
            onChange={(event) => setQuery(event.target.value)}
            type="search"
            value={query}
          />
        </label>
      </div>
      {error && (
        <p className="dashboard-alert" role="alert">
          {error}
        </p>
      )}
      {messageText && (
        <p className="dashboard-success" role="status">
          {messageText}
        </p>
      )}
      <div className="inventory-list">
        {items.map((item) => (
          <article
            className="dashboard-panel inventory-card"
            key={item.variantId}
          >
            <div className="inventory-card__title">
              <div>
                <p className="eyebrow">{item.sku}</p>
                <h2>{item.product}</h2>
                <p>{item.variant}</p>
              </div>
              <span className="status-pill">{item.available} available</span>
            </div>
            <div className="inventory-counts">
              <span>
                On hand <strong>{item.onHand}</strong>
              </span>
              <span>
                Reserved <strong>{item.reserved}</strong>
              </span>
            </div>
            <form
              className="inventory-adjust-form"
              onSubmit={(event) => void adjust(event, item)}
            >
              <label>
                Change
                <input name="delta" required step="1" type="number" />
              </label>
              <label>
                Reason
                <input
                  maxLength={240}
                  minLength={8}
                  name="reason"
                  placeholder="e.g. New stock received"
                  required
                />
              </label>
              <button
                className="button button--primary"
                disabled={busyId === item.variantId}
                type="submit"
              >
                {busyId === item.variantId ? 'Saving…' : 'Adjust stock'}
              </button>
            </form>
            <button
              className="text-button"
              onClick={() => void showMovements(item.variantId)}
              type="button"
            >
              Load movement history
            </button>
            {movements[item.variantId] && (
              <div className="movement-list">
                {movements[item.variantId].map((movement, index) => (
                  <p key={`${movement.createdAt}-${index}`}>
                    <strong>
                      {movement.quantityDelta > 0 ? '+' : ''}
                      {movement.quantityDelta}
                    </strong>{' '}
                    · {movement.reason} · {movement.actor?.email ?? 'System'} ·{' '}
                    {new Date(movement.createdAt).toLocaleString()}
                  </p>
                ))}
                {!movements[item.variantId].length && (
                  <p>No movement history yet.</p>
                )}
              </div>
            )}
          </article>
        ))}
        {!items.length && !error && (
          <p className="dashboard-empty">
            No inventory records found. Create a product variant before
            receiving stock.
          </p>
        )}
      </div>
    </section>
  );
}

interface PaymentRow {
  reference: string;
  amountKobo: string;
  currency: string;
  status: string;
  provider: string;
  createdAt: string;
  lastVerifiedAt: string | null;
  order: { orderNumber: string; customerEmail: string };
}
interface RefundRow {
  reference: string;
  amountKobo: string;
  currency: string;
  status: string;
  reason: string;
  createdAt: string;
  paymentAttempt: {
    reference: string;
    order: { orderNumber: string; customerEmail: string };
  };
  initiatedBy: { email: string };
  approvedBy: { email: string } | null;
}

function formatAmount(value: string) {
  const amount = BigInt(value);
  const whole = amount / 100n;
  const fraction = amount % 100n;
  return `₦${new Intl.NumberFormat('en-NG').format(whole)}${fraction ? `.${fraction.toString().padStart(2, '0')}` : ''}`;
}

export function AdminPaymentsPage() {
  const [items, setItems] = useState<PaymentRow[]>([]);
  const [error, setError] = useState('');
  useEffect(() => {
    apiRequest<{ items: PaymentRow[] }>('/admin/payments?pageSize=50')
      .then(({ items: rows }) => setItems(rows))
      .catch((reason: unknown) => setError(message(reason)));
  }, []);
  return (
    <section className="admin-page">
      <p className="eyebrow">Finance</p>
      <h1>Payments</h1>
      <p>
        Provider attempts and server-verified payment statuses. This page is
        read-only.
      </p>
      {error && (
        <p className="dashboard-alert" role="alert">
          {error}
        </p>
      )}
      <div className="dashboard-panel responsive-table">
        <table>
          <thead>
            <tr>
              <th>Reference</th>
              <th>Order</th>
              <th>Customer</th>
              <th>Amount</th>
              <th>Status</th>
              <th>Verified</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr key={item.reference}>
                <td>{item.reference}</td>
                <td>{item.order.orderNumber}</td>
                <td>{item.order.customerEmail}</td>
                <td>{formatAmount(item.amountKobo)}</td>
                <td>
                  <span className="status-pill">
                    {item.status.replaceAll('_', ' ')}
                  </span>
                </td>
                <td>
                  {item.lastVerifiedAt
                    ? new Date(item.lastVerifiedAt).toLocaleString()
                    : 'Not verified'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!items.length && !error && (
          <p className="dashboard-empty">No payment attempts found.</p>
        )}
      </div>
    </section>
  );
}

export function AdminRefundsPage() {
  const [items, setItems] = useState<RefundRow[]>([]);
  const [error, setError] = useState('');
  useEffect(() => {
    apiRequest<{ items: RefundRow[] }>('/admin/refunds?pageSize=50')
      .then(({ items: rows }) => setItems(rows))
      .catch((reason: unknown) => setError(message(reason)));
  }, []);
  return (
    <section className="admin-page">
      <p className="eyebrow">Finance</p>
      <h1>Refund records</h1>
      <p>
        Refund history from the database. Refund initiation is not enabled in
        this application yet.
      </p>
      {error && (
        <p className="dashboard-alert" role="alert">
          {error}
        </p>
      )}
      <div className="dashboard-panel responsive-table">
        <table>
          <thead>
            <tr>
              <th>Refund</th>
              <th>Order</th>
              <th>Customer</th>
              <th>Amount</th>
              <th>Status</th>
              <th>Reason</th>
              <th>Initiated by</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr key={item.reference}>
                <td>{item.reference}</td>
                <td>{item.paymentAttempt.order.orderNumber}</td>
                <td>{item.paymentAttempt.order.customerEmail}</td>
                <td>{formatAmount(item.amountKobo)}</td>
                <td>{item.status.replaceAll('_', ' ')}</td>
                <td>{item.reason}</td>
                <td>{item.initiatedBy.email}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!items.length && !error && (
          <p className="dashboard-empty">No refund records found.</p>
        )}
      </div>
    </section>
  );
}

interface ReviewRow {
  id: string;
  rating: number;
  title: string | null;
  body: string | null;
  status: string;
  verifiedPurchase: boolean;
  createdAt: string;
  product: { name: string; slug: string };
  user: { email: string };
}

export function AdminReviewsPage() {
  const [items, setItems] = useState<ReviewRow[]>([]);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState('');
  const load = useCallback(
    () =>
      apiRequest<{ items: ReviewRow[] }>(
        '/admin/reviews?status=PENDING&pageSize=50',
      )
        .then(({ items: rows }) => setItems(rows))
        .catch((reason: unknown) => setError(message(reason))),
    [],
  );
  useEffect(() => {
    void load();
  }, [load]);
  async function moderate(id: string, status: 'APPROVED' | 'REJECTED') {
    setBusyId(id);
    setError('');
    try {
      await apiRequest(`/admin/reviews/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: { status },
      });
      await load();
    } catch (reason) {
      setError(message(reason));
    } finally {
      setBusyId('');
    }
  }
  return (
    <section className="admin-page">
      <p className="eyebrow">Customer experience</p>
      <h1>Review moderation</h1>
      <p>
        Approve or reject pending product reviews. Every decision is audit
        logged.
      </p>
      {error && (
        <p className="dashboard-alert" role="alert">
          {error}
        </p>
      )}
      <div className="review-list">
        {items.map((item) => (
          <article className="dashboard-panel review-card" key={item.id}>
            <div className="role-card__heading">
              <h2>{item.product.name}</h2>
              <span>
                {item.rating}/5 ·{' '}
                {item.verifiedPurchase ? 'Verified purchase' : 'Unverified'}
              </span>
            </div>
            <p className="dashboard-muted">
              {item.user.email} ·{' '}
              {new Date(item.createdAt).toLocaleDateString()}
            </p>
            {item.title && <h3>{item.title}</h3>}
            <p>{item.body}</p>
            <div className="address-form-actions">
              <button
                className="button button--primary"
                disabled={busyId === item.id}
                onClick={() => void moderate(item.id, 'APPROVED')}
                type="button"
              >
                Approve
              </button>
              <button
                className="button button--outline"
                disabled={busyId === item.id}
                onClick={() => void moderate(item.id, 'REJECTED')}
                type="button"
              >
                Reject
              </button>
            </div>
          </article>
        ))}
        {!items.length && !error && (
          <p className="dashboard-empty">
            No reviews are waiting for moderation.
          </p>
        )}
      </div>
    </section>
  );
}

interface ContentPage {
  id: string;
  slug: string;
  title: string;
  body: string;
  metaTitle: string | null;
  metaDescription: string | null;
  isPublished: boolean;
  updatedAt: string;
}

export function AdminContentPage() {
  const [items, setItems] = useState<ContentPage[]>([]);
  const [editing, setEditing] = useState<ContentPage | null>(null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [busy, setBusy] = useState(false);
  const load = useCallback(
    () =>
      apiRequest<{ items: ContentPage[] }>('/admin/content/pages')
        .then(({ items: rows }) => setItems(rows))
        .catch((reason: unknown) => setError(message(reason))),
    [],
  );
  useEffect(() => {
    void load();
  }, [load]);
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const body = {
      slug: String(form.get('slug') ?? ''),
      title: String(form.get('title') ?? ''),
      body: String(form.get('body') ?? ''),
      metaTitle: String(form.get('metaTitle') ?? '') || null,
      metaDescription: String(form.get('metaDescription') ?? '') || null,
      isPublished: form.get('isPublished') === 'on',
    };
    setBusy(true);
    setError('');
    setSuccess('');
    try {
      await apiRequest(
        editing
          ? `/admin/content/pages/${encodeURIComponent(editing.id)}`
          : '/admin/content/pages',
        { method: editing ? 'PATCH' : 'POST', body },
      );
      setEditing(null);
      setSuccess('Content page saved.');
      await load();
    } catch (reason) {
      setError(message(reason));
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="admin-page">
      <div className="dashboard-page-heading">
        <div>
          <p className="eyebrow">Storefront content</p>
          <h1>Content pages</h1>
          <p>
            Write plain text paragraphs and control publication. Rich HTML is
            not accepted.
          </p>
        </div>
        <button
          className="button button--outline"
          onClick={() => setEditing(null)}
          type="button"
        >
          New page
        </button>
      </div>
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
      <div className="admin-grid admin-grid--wide-left">
        <div className="dashboard-panel">
          <h2>Pages</h2>
          {items.map((page) => (
            <article className="role-card" key={page.id}>
              <div className="role-card__heading">
                <strong>{page.title}</strong>
                <span>{page.isPublished ? 'Published' : 'Draft'}</span>
              </div>
              <p className="dashboard-muted">/pages/{page.slug}</p>
              <button
                className="text-button"
                onClick={() => setEditing(page)}
                type="button"
              >
                Edit page
              </button>
            </article>
          ))}
          {!items.length && (
            <p className="dashboard-empty">No CMS pages yet.</p>
          )}
        </div>
        <form
          className="dashboard-panel dashboard-form"
          key={editing?.id ?? 'new'}
          onSubmit={(event) => void save(event)}
        >
          <h2>{editing ? 'Edit page' : 'Create page'}</h2>
          <label>
            Title
            <input
              defaultValue={editing?.title ?? ''}
              maxLength={180}
              name="title"
              required
            />
          </label>
          <label>
            URL slug
            <input
              defaultValue={editing?.slug ?? ''}
              maxLength={160}
              name="slug"
              pattern="[a-z0-9]+(-[a-z0-9]+)*"
              required
            />
          </label>
          <label>
            Page text
            <textarea
              defaultValue={editing?.body ?? ''}
              maxLength={20000}
              name="body"
              rows={9}
            />
          </label>
          <label>
            SEO title
            <input
              defaultValue={editing?.metaTitle ?? ''}
              maxLength={180}
              name="metaTitle"
            />
          </label>
          <label>
            SEO description
            <textarea
              defaultValue={editing?.metaDescription ?? ''}
              maxLength={320}
              name="metaDescription"
              rows={3}
            />
          </label>
          <label className="checkbox-line">
            <input
              defaultChecked={editing?.isPublished ?? false}
              name="isPublished"
              type="checkbox"
            />
            Publish page
          </label>
          <button
            className="button button--primary"
            disabled={busy}
            type="submit"
          >
            {busy ? 'Saving…' : 'Save page'}
          </button>
          {editing && (
            <button
              className="button button--outline"
              onClick={() => setEditing(null)}
              type="button"
            >
              Cancel editing
            </button>
          )}
        </form>
      </div>
    </section>
  );
}

export function AdminSettingsPage() {
  const [name, setName] = useState('');
  const [supportEmail, setSupportEmail] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  useEffect(() => {
    apiRequest<{
      settings: { name: string | null; supportEmail: string | null };
    }>('/admin/settings')
      .then(({ settings }) => {
        setName(settings.name ?? '');
        setSupportEmail(settings.supportEmail ?? '');
      })
      .catch((reason: unknown) => setError(message(reason)))
      .finally(() => setLoading(false));
  }, []);
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');
    setSuccess('');
    try {
      await apiRequest('/admin/settings', {
        method: 'PATCH',
        body: {
          name: name.trim() || null,
          supportEmail: supportEmail.trim() || null,
        },
      });
      setSuccess('Store settings saved.');
    } catch (reason) {
      setError(message(reason));
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="admin-page">
      <p className="eyebrow">Store operations</p>
      <h1>Store settings</h1>
      <p>Set the public store name and customer support contact.</p>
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
      {loading ? (
        <p role="status">Loading settings…</p>
      ) : (
        <form
          className="dashboard-panel dashboard-form settings-form"
          onSubmit={(event) => void save(event)}
        >
          <label>
            Store name
            <input
              maxLength={160}
              onChange={(event) => setName(event.target.value)}
              value={name}
            />
          </label>
          <label>
            Support email
            <input
              maxLength={320}
              onChange={(event) => setSupportEmail(event.target.value)}
              type="email"
              value={supportEmail}
            />
          </label>
          <p className="dashboard-muted">
            Payment, email and storage secrets remain server environment
            settings and are not displayed here.
          </p>
          <button
            className="button button--primary"
            disabled={busy}
            type="submit"
          >
            {busy ? 'Saving…' : 'Save settings'}
          </button>
        </form>
      )}
    </section>
  );
}

interface HomepageSection {
  id: string;
  key: string;
  title: string;
  eyebrow: string;
  body: string;
  imageMediaAssetId: string | null;
  imageUrl: string | null;
  imageAlt: string;
  ctaLabel: string;
  ctaHref: string;
  secondaryCtaLabel: string;
  secondaryCtaHref: string;
  items: string[];
  position: number;
  isPublished: boolean;
}

interface HomepageMediaAsset {
  id: string;
  secureUrl: string | null;
  status: string;
}

export function AdminHomepageContentPage() {
  const [items, setItems] = useState<HomepageSection[]>([]);
  const [mediaAssets, setMediaAssets] = useState<HomepageMediaAsset[]>([]);
  const [editing, setEditing] = useState<HomepageSection | null>(null);
  const [selectedImageId, setSelectedImageId] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    try {
      const [sectionResult, mediaResult] = await Promise.all([
        apiRequest<{ items: HomepageSection[] }>('/admin/content/homepage'),
        apiRequest<{ items: HomepageMediaAsset[] }>('/admin/media'),
      ]);
      setItems(sectionResult.items);
      setMediaAssets(
        mediaResult.items.filter(
          (asset) => asset.status === 'ACTIVE' && asset.secureUrl,
        ),
      );
      setError('');
    } catch (reason) {
      setError(message(reason));
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const key = String(data.get('key') ?? '').trim();
    const payload = {
      title: String(data.get('title') ?? '').trim(),
      eyebrow: String(data.get('eyebrow') ?? '').trim(),
      body: String(data.get('body') ?? '').trim(),
      imageMediaAssetId: selectedImageId || null,
      imageAlt: String(data.get('imageAlt') ?? '').trim(),
      ctaLabel: String(data.get('ctaLabel') ?? '').trim(),
      ctaHref: String(data.get('ctaHref') ?? '').trim(),
      secondaryCtaLabel: String(data.get('secondaryCtaLabel') ?? '').trim(),
      secondaryCtaHref: String(data.get('secondaryCtaHref') ?? '').trim(),
      items: String(data.get('items') ?? '')
        .split('\n')
        .map((item) => item.trim())
        .filter(Boolean)
        .slice(0, 8),
      position: Number(data.get('position')),
      isPublished: data.get('isPublished') === 'on',
    };
    setBusy(true);
    setError('');
    setSuccess('');
    try {
      await apiRequest(`/admin/content/homepage/${encodeURIComponent(key)}`, {
        method: 'PUT',
        body: payload,
      });
      setEditing(null);
      setSelectedImageId('');
      setSuccess('Homepage section saved.');
      await load();
    } catch (reason) {
      setError(message(reason));
    } finally {
      setBusy(false);
    }
  }

  async function uploadHomepageImage(file: File) {
    setBusy(true);
    setError('');
    try {
      const result = await apiUpload<{ asset: { id: string } }>(
        '/admin/media/uploads',
        (() => {
          const formData = new FormData();
          formData.append('file', file);
          return formData;
        })(),
      );
      setSelectedImageId(result.asset.id);
      await load();
      setSuccess(
        'Image uploaded to Cloudinary. Save the section to publish its use.',
      );
    } catch (reason) {
      setError(message(reason));
    } finally {
      setBusy(false);
    }
  }

  function editSection(item: HomepageSection | null) {
    setEditing(item);
    setSelectedImageId(item?.imageMediaAssetId ?? '');
    setSuccess('');
  }

  return (
    <section className="admin-page">
      <div className="dashboard-page-heading">
        <div>
          <p className="eyebrow">Storefront content</p>
          <h1>Homepage sections</h1>
          <p>
            Manage the homepage hero, campaign panels, service details, and
            section headings. Images upload to Cloudinary and remain linked to
            the media library.
          </p>
        </div>
        <button
          className="button button--outline"
          onClick={() => editSection(null)}
          type="button"
        >
          New section
        </button>
      </div>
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
      <div className="admin-grid admin-grid--wide-left">
        <section className="dashboard-panel">
          <h2>Sections</h2>
          {items.map((item) => (
            <article className="role-card" key={item.id}>
              <div className="role-card__heading">
                <strong>{item.title}</strong>
                <span>
                  {item.isPublished ? 'Published' : 'Draft'} · position{' '}
                  {item.position}
                </span>
              </div>
              <p className="dashboard-muted">{item.key}</p>
              <p>{item.body}</p>
              {item.imageUrl && (
                <img
                  className="admin-homepage-image-preview"
                  src={item.imageUrl}
                  alt={item.imageAlt}
                />
              )}
              <button
                className="text-button"
                onClick={() => editSection(item)}
                type="button"
              >
                Edit section
              </button>
            </article>
          ))}
          {!items.length && (
            <p className="dashboard-empty">
              No homepage sections configured yet.
            </p>
          )}
        </section>
        <form
          className="dashboard-panel dashboard-form"
          key={editing?.id ?? 'new'}
          onSubmit={(event) => void save(event)}
        >
          <h2>{editing ? 'Edit section' : 'Create section'}</h2>
          <p className="field-hint">
            Use keys such as hero, campaign-primary, campaign-secondary, trust,
            featured-products, best-sellers, new-arrivals, testimonials, and
            newsletter.
          </p>
          <label>
            Key
            <input
              defaultValue={editing?.key ?? ''}
              disabled={Boolean(editing)}
              maxLength={80}
              name="key"
              pattern="[a-z0-9]+(-[a-z0-9]+)*"
              required
            />
          </label>
          <label>
            Heading
            <input
              defaultValue={editing?.title ?? ''}
              maxLength={180}
              name="title"
              required
            />
          </label>
          <label>
            Eyebrow
            <input
              defaultValue={editing?.eyebrow ?? ''}
              maxLength={100}
              name="eyebrow"
            />
          </label>
          <label>
            Text
            <textarea
              defaultValue={editing?.body ?? ''}
              maxLength={4000}
              name="body"
              rows={5}
            />
          </label>
          <label>
            Cloudinary image
            <select
              onChange={(event) => setSelectedImageId(event.target.value)}
              value={selectedImageId}
            >
              <option value="">No image</option>
              {mediaAssets.map((asset) => (
                <option key={asset.id} value={asset.id}>
                  {asset.id.slice(0, 8)} · Cloudinary image
                </option>
              ))}
            </select>
          </label>
          <label>
            Upload image to Cloudinary
            <input
              accept="image/jpeg,image/png,image/webp"
              disabled={busy}
              onChange={(event) => {
                const file = event.currentTarget.files?.[0];
                if (file) void uploadHomepageImage(file);
                event.currentTarget.value = '';
              }}
              type="file"
            />
          </label>
          {selectedImageId &&
            mediaAssets.find((asset) => asset.id === selectedImageId)
              ?.secureUrl && (
              <img
                className="admin-homepage-image-preview"
                src={
                  mediaAssets.find((asset) => asset.id === selectedImageId)
                    ?.secureUrl ?? ''
                }
                alt="Selected Cloudinary upload preview"
              />
            )}
          <label>
            Image alt text
            <input
              defaultValue={editing?.imageAlt ?? ''}
              maxLength={240}
              name="imageAlt"
            />
          </label>
          <div className="admin-form-grid">
            <label>
              Primary button label
              <input
                defaultValue={editing?.ctaLabel ?? ''}
                maxLength={80}
                name="ctaLabel"
              />
            </label>
            <label>
              Primary link
              <input
                defaultValue={editing?.ctaHref ?? ''}
                maxLength={500}
                name="ctaHref"
                placeholder="/shop or https://…"
              />
            </label>
            <label>
              Secondary button label
              <input
                defaultValue={editing?.secondaryCtaLabel ?? ''}
                maxLength={80}
                name="secondaryCtaLabel"
              />
            </label>
            <label>
              Secondary link
              <input
                defaultValue={editing?.secondaryCtaHref ?? ''}
                maxLength={500}
                name="secondaryCtaHref"
                placeholder="/shop or https://…"
              />
            </label>
          </div>
          <label>
            Trust and service items (one per line, up to 8)
            <textarea
              defaultValue={editing?.items.join('\n') ?? ''}
              maxLength={1600}
              name="items"
              rows={4}
            />
          </label>
          <label>
            Display position
            <input
              defaultValue={editing?.position ?? items.length}
              max={1000}
              min={0}
              name="position"
              required
              type="number"
            />
          </label>
          <label className="checkbox-line">
            <input
              defaultChecked={editing?.isPublished ?? false}
              name="isPublished"
              type="checkbox"
            />
            Publish on storefront
          </label>
          <button
            className="button button--primary"
            disabled={busy}
            type="submit"
          >
            {busy ? 'Saving…' : 'Save section'}
          </button>
          {editing && (
            <button
              className="button button--outline"
              onClick={() => editSection(null)}
              type="button"
            >
              Cancel editing
            </button>
          )}
        </form>
      </div>
    </section>
  );
}

interface NewsletterSubscriberRow {
  id: string;
  email: string;
  status: 'PENDING' | 'SUBSCRIBED' | 'UNSUBSCRIBED';
  consentedAt: string;
  confirmedAt: string | null;
  unsubscribedAt: string | null;
  createdAt: string;
}

export function AdminNewsletterPage() {
  const [items, setItems] = useState<NewsletterSubscriberRow[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [totalItems, setTotalItems] = useState(0);
  const load = useCallback(() => {
    setLoading(true);
    apiRequest<{
      items: NewsletterSubscriberRow[];
      pagination: { totalItems: number };
    }>('/admin/newsletter/subscribers?pageSize=50')
      .then(({ items: rows, pagination }) => {
        setItems(rows);
        setTotalItems(pagination.totalItems);
        setError('');
      })
      .catch((reason: unknown) => setError(message(reason)))
      .finally(() => setLoading(false));
  }, []);
  useEffect(() => load(), [load]);

  async function downloadSubscribers() {
    setExporting(true);
    setError('');
    let allItems: NewsletterSubscriberRow[] = [];
    try {
      const firstPage = await apiRequest<{
        items: NewsletterSubscriberRow[];
        pagination: { totalPages: number };
      }>('/admin/newsletter/subscribers?page=1&pageSize=50');
      allItems = firstPage.items;
      for (let page = 2; page <= firstPage.pagination.totalPages; page += 1) {
        const result = await apiRequest<{ items: NewsletterSubscriberRow[] }>(
          `/admin/newsletter/subscribers?page=${page}&pageSize=50`,
        );
        allItems.push(...result.items);
      }
    } catch (reason) {
      setError(message(reason));
      setExporting(false);
      return;
    }
    const active = allItems.filter((item) => item.status === 'SUBSCRIBED');
    const csv = [
      'email,consented_at,confirmed_at',
      ...active.map((item) =>
        [item.email, item.consentedAt, item.confirmedAt ?? '']
          .map((value) => `"${value.replaceAll('"', '""')}"`)
          .join(','),
      ),
    ].join('\r\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'novatrend-newsletter-subscribers.csv';
    link.click();
    URL.revokeObjectURL(url);
    setExporting(false);
  }

  return (
    <section className="admin-page">
      <div className="dashboard-page-heading">
        <div>
          <p className="eyebrow">Storefront content</p>
          <h1>Newsletter subscribers</h1>
          <p>
            {totalItems} stored subscriptions. Only confirmed subscribers are
            included in the export.
          </p>
        </div>
        <div className="dashboard-page-heading__actions">
          <button
            className="button button--outline"
            onClick={load}
            type="button"
          >
            Refresh
          </button>
          <button
            className="button button--primary"
            disabled={exporting || totalItems === 0}
            onClick={() => void downloadSubscribers()}
            type="button"
          >
            {exporting ? 'Preparing export…' : 'Export confirmed emails'}
          </button>
        </div>
      </div>
      {error && (
        <p className="dashboard-alert" role="alert">
          {error}
        </p>
      )}
      <div className="dashboard-panel responsive-table">
        <table>
          <thead>
            <tr>
              <th>Email</th>
              <th>Status</th>
              <th>Consent recorded</th>
              <th>Confirmed</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr key={item.id}>
                <td>{item.email}</td>
                <td>
                  <span className="status-pill">
                    {item.status.toLowerCase()}
                  </span>
                </td>
                <td>{new Date(item.consentedAt).toLocaleString()}</td>
                <td>
                  {item.confirmedAt
                    ? new Date(item.confirmedAt).toLocaleString()
                    : '—'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {loading && <p role="status">Loading subscribers…</p>}
        {!loading && items.length === 0 && !error && (
          <p className="dashboard-empty">
            No newsletter signups have been recorded yet.
          </p>
        )}
      </div>
    </section>
  );
}
