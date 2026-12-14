import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from 'react';
import {
  Link,
  Navigate,
  Outlet,
  useLocation,
  useNavigate,
} from 'react-router-dom';
import { ApiClientError, apiRequest } from '../../api/client';
import { LoadingSpinner } from '../../components/LoadingSpinner';
import { canAccessAdmin, DashboardShell } from '../dashboard/DashboardShell';

interface SignedInUser {
  id: string;
  email: string;
  emailVerifiedAt: string | null;
  roles: string[];
  permissions: string[];
}

type AdminNavigationLink =
  | { label: string; to: string; group: string; any: string[]; all?: never }
  | { label: string; to: string; group: string; all: string[]; any?: never };

const adminLinks: AdminNavigationLink[] = [
  { label: 'Overview', to: '/admin', group: 'Workspace', any: ['analytics.read'] },
  { label: 'Products & media', to: '/admin/products', group: 'Catalog', any: ['products.read'] },
  { label: 'Inventory', to: '/admin/inventory', group: 'Catalog', any: ['inventory.read'] },
  { label: 'Orders', to: '/admin/orders', group: 'Sales & fulfillment', any: ['orders.read'] },
  { label: 'Shipping', to: '/admin/shipping', group: 'Sales & fulfillment', any: ['settings.manage'] },
  { label: 'Promotions', to: '/admin/promotions', group: 'Sales & fulfillment', any: ['promotions.manage'] },
  { label: 'Payments', to: '/admin/payments', group: 'Sales & fulfillment', any: ['payments.read'] },
  { label: 'Refunds', to: '/admin/refunds', group: 'Sales & fulfillment', any: ['payments.read'] },
  { label: 'Customers', to: '/admin/customers', group: 'Customers', any: ['customers.read'] },
  { label: 'Review moderation', to: '/admin/reviews', group: 'Customers', any: ['content.manage'] },
  {
    label: 'Homepage content',
    to: '/admin/homepage-content',
    group: 'Storefront',
    any: ['content.manage'],
  },
  { label: 'Content pages', to: '/admin/content', group: 'Storefront', any: ['content.manage'] },
  { label: 'Newsletter', to: '/admin/newsletter', group: 'Storefront', any: ['content.manage'] },
  { label: 'Store settings', to: '/admin/settings', group: 'Administration', any: ['settings.manage'] },
  {
    label: 'Staff & roles',
    to: '/admin/team',
    group: 'Administration',
    all: ['staff.manage', 'roles.manage'],
  },
  { label: 'Audit history', to: '/admin/audit', group: 'Administration', any: ['analytics.read'] },
];

function feedback(error: unknown) {
  return error instanceof ApiClientError
    ? error.message
    : 'We could not load this information. Please try again.';
}

export function AdminLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const [user, setUser] = useState<SignedInUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    apiRequest<{ user: SignedInUser }>('/auth/me')
      .then(({ user: signedIn }) => {
        if (active) setUser(signedIn);
      })
      .catch((reason: unknown) => {
        if (active) setError(feedback(reason));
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
      setError(feedback(reason));
    }
  }

  if (loading)
    return (
      <LoadingSpinner label="Checking staff access" size="page" />
    );
  if (!user)
    return (
      <main className="dashboard-message">
        <p className="eyebrow">Staff sign in</p>
        <h1>Sign in to continue.</h1>
        <p>{error}</p>
        <Link className="button button--primary" to="/login">
          Sign in
        </Link>
      </main>
    );
  const canOpenAdmin = canAccessAdmin(user.roles, user.permissions);
  if (!canOpenAdmin)
    return (
      <main className="dashboard-message">
        <p className="eyebrow">Staff area</p>
        <h1>You don’t have staff access.</h1>
        <p>This account does not have permissions for the admin area.</p>
        <Link to="/account">Return to your account</Link>
      </main>
    );

  const allowedLinks = adminLinks.filter((link) =>
    link.any
      ? link.any.some((permission) => user.permissions.includes(permission))
      : link.all?.every((permission) => user.permissions.includes(permission)),
  );
  const requestedLink = adminLinks.find(
    ({ to }) =>
      location.pathname === to ||
      (to !== '/admin' && location.pathname.startsWith(`${to}/`)),
  );
  const defaultAdminPath = allowedLinks[0]?.to ?? '/account';
  if (
    (location.pathname === '/admin' &&
      !user.permissions.includes('analytics.read')) ||
    (requestedLink && !allowedLinks.some(({ to }) => to === requestedLink.to))
  ) {
    return <Navigate replace to={defaultAdminPath} />;
  }

  return (
    <DashboardShell
      area="admin"
      user={user}
      navigation={adminLinks}
      onSignOut={() => void signOut()}
      error={error}
    >
      <Outlet context={{ user }} />
    </DashboardShell>
  );
}

interface DashboardData {
  metrics: {
    grossSalesKobo: string;
    successfulRefundsKobo: string;
    netCollectedKobo: string;
    orders: number;
    paidOrders: number;
    averagePaidOrderKobo: string;
    newCustomers14Days: number;
  };
  ordersByStatus: Array<{ status: string; count: number }>;
  salesTrend: Array<{ day: string; amountKobo: string }>;
  recentOrders: Array<{
    orderNumber: string;
    status: string;
    totalKobo: string;
    createdAt: string;
    customerEmail: string;
  }>;
  lowStock: Array<{
    sku: string;
    variant: string;
    product: string;
    onHand: number;
    available: number;
  }>;
}

function naira(kobo: string) {
  const value = BigInt(kobo);
  const whole = new Intl.NumberFormat('en-NG').format(value / 100n);
  const fraction = value % 100n;
  return `₦${whole}${fraction ? `.${fraction.toString().padStart(2, '0')}` : ''}`;
}

export function AdminDashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(() => {
    setLoading(true);
    apiRequest<DashboardData>('/admin/dashboard')
      .then(setData)
      .catch((reason: unknown) => setError(feedback(reason)))
      .finally(() => setLoading(false));
  }, []);
  useEffect(load, [load]);

  if (loading)
    return (
      <section className="admin-page">
        <LoadingSpinner label="Loading live store metrics" />
      </section>
    );
  if (error || !data)
    return (
      <section className="admin-page">
        <p className="eyebrow">Overview</p>
        <h1>Dashboard</h1>
        <p className="dashboard-alert" role="alert">
          {error || 'Dashboard data is unavailable.'}
        </p>
        <button className="button button--outline" onClick={load} type="button">
          Try again
        </button>
      </section>
    );

  const tiles = [
    [
      'Net collected',
      naira(data.metrics.netCollectedKobo),
      'Successful payments less successful refunds',
    ],
    [
      'Paid orders',
      String(data.metrics.paidOrders),
      `${data.metrics.orders} total orders`,
    ],
    [
      'Average paid order',
      naira(data.metrics.averagePaidOrderKobo),
      'Based on successful payment attempts',
    ],
    [
      'New customers',
      String(data.metrics.newCustomers14Days),
      'Created in the last 14 days',
    ],
  ];
  const maxSale = Math.max(
    1,
    ...data.salesTrend.map((item) => Number(item.amountKobo)),
  );

  return (
    <section className="admin-page">
      <div className="dashboard-page-heading">
        <div>
          <p className="eyebrow">Store operations</p>
          <h1>Dashboard</h1>
          <p>
            Live figures from orders, verified payments, refunds and inventory.
          </p>
        </div>
        <button className="button button--outline" onClick={load} type="button">
          Refresh
        </button>
      </div>
      <div className="metric-grid">
        {tiles.map(([label, value, note]) => (
          <article className="metric-card" key={label}>
            <span>{label}</span>
            <strong>{value}</strong>
            <small>{note}</small>
          </article>
        ))}
      </div>
      <div className="admin-grid admin-grid--wide-left">
        <section className="dashboard-panel">
          <div className="dashboard-panel__heading">
            <div>
              <p className="eyebrow">Verified payments</p>
              <h2>Sales trend</h2>
            </div>
            <span className="dashboard-muted">Last 14 days</span>
          </div>
          {data.salesTrend.length ? (
            <div
              className="sales-chart"
              role="img"
              aria-label="Daily verified payment totals for the last 14 days"
            >
              {data.salesTrend.map((point) => (
                <div
                  className="sales-chart__column"
                  key={point.day}
                  title={`${point.day}: ${naira(point.amountKobo)}`}
                >
                  <span
                    style={{
                      height: `${Math.max(5, (Number(point.amountKobo) / maxSale) * 100)}%`,
                    }}
                  />
                  <small>
                    {new Date(`${point.day}T00:00:00`).toLocaleDateString(
                      'en',
                      { day: 'numeric' },
                    )}
                  </small>
                </div>
              ))}
            </div>
          ) : (
            <p className="dashboard-empty">No verified sales in this period.</p>
          )}
        </section>
        <section className="dashboard-panel">
          <div className="dashboard-panel__heading">
            <div>
              <p className="eyebrow">Order queue</p>
              <h2>By status</h2>
            </div>
          </div>
          {data.ordersByStatus.length ? (
            <ul className="dashboard-stat-list">
              {data.ordersByStatus.map((item) => (
                <li key={item.status}>
                  <span>{item.status.replaceAll('_', ' ')}</span>
                  <strong>{item.count}</strong>
                </li>
              ))}
            </ul>
          ) : (
            <p className="dashboard-empty">No orders yet.</p>
          )}
        </section>
      </div>
      <div className="admin-grid">
        <section className="dashboard-panel">
          <div className="dashboard-panel__heading">
            <div>
              <p className="eyebrow">Latest activity</p>
              <h2>Recent orders</h2>
            </div>
            <Link to="/admin/orders">All orders</Link>
          </div>
          {data.recentOrders.length ? (
            <div className="responsive-table">
              <table>
                <thead>
                  <tr>
                    <th>Order</th>
                    <th>Customer</th>
                    <th>Status</th>
                    <th>Total</th>
                  </tr>
                </thead>
                <tbody>
                  {data.recentOrders.map((order) => (
                    <tr key={order.orderNumber}>
                      <td>{order.orderNumber}</td>
                      <td>{order.customerEmail}</td>
                      <td>
                        <span className="status-pill">
                          {order.status.replaceAll('_', ' ')}
                        </span>
                      </td>
                      <td>{naira(order.totalKobo)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="dashboard-empty">
              Orders will appear here when customers place them.
            </p>
          )}
        </section>
        <section className="dashboard-panel">
          <div className="dashboard-panel__heading">
            <div>
              <p className="eyebrow">Stock watch</p>
              <h2>Low inventory</h2>
            </div>
            <Link to="/admin/products">Catalog</Link>
          </div>
          {data.lowStock.length ? (
            <ul className="dashboard-stat-list dashboard-stat-list--stock">
              {data.lowStock.map((item) => (
                <li key={item.sku}>
                  <span>
                    <strong>{item.product}</strong>
                    <small>
                      {item.variant} · {item.sku}
                    </small>
                  </span>
                  <b>{item.available} available</b>
                </li>
              ))}
            </ul>
          ) : (
            <p className="dashboard-empty">
              No items are at or below the low-stock threshold.
            </p>
          )}
        </section>
      </div>
      <p className="dashboard-footnote">
        Gross paid amount: {naira(data.metrics.grossSalesKobo)} · Successful
        refunds: {naira(data.metrics.successfulRefundsKobo)}
      </p>
    </section>
  );
}

interface RoleRecord {
  id: string;
  name: string;
  permissions: string[];
  userCount: number;
  protected: boolean;
}
interface StaffRecord {
  id: string;
  email: string;
  role: { id: string; name: string };
  status: string;
  createdAt: string;
}

export function AdminTeamPage() {
  const [roles, setRoles] = useState<RoleRecord[]>([]);
  const [permissions, setPermissions] = useState<string[]>([]);
  const [staff, setStaff] = useState<StaffRecord[]>([]);
  const [search, setSearch] = useState('');
  const [roleName, setRoleName] = useState('');
  const [editingRole, setEditingRole] = useState<RoleRecord | null>(null);
  const [selectedPermissions, setSelectedPermissions] = useState<string[]>([]);
  const [assignments, setAssignments] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [roleResult, staffResult] = await Promise.all([
        apiRequest<{ roles: RoleRecord[]; availablePermissions: string[] }>(
          '/admin/roles',
        ),
        apiRequest<{ items: StaffRecord[] }>(
          `/admin/staff?q=${encodeURIComponent(search)}&pageSize=50`,
        ),
      ]);
      setRoles(roleResult.roles);
      setPermissions(roleResult.availablePermissions);
      setStaff(staffResult.items);
      const assignableIds = new Set(
        roleResult.roles
          .filter((role) => role.name !== 'Super Admin')
          .map((role) => role.id),
      );
      setAssignments(
        Object.fromEntries(
          staffResult.items.map((person) => [
            person.id,
            assignableIds.has(person.role.id) ? person.role.id : '',
          ]),
        ),
      );
    } catch (reason) {
      setError(feedback(reason));
    } finally {
      setLoading(false);
    }
  }, [search]);
  useEffect(() => {
    void load();
  }, [load]);

  async function createRole(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await apiRequest(
        editingRole
          ? `/admin/roles/${encodeURIComponent(editingRole.id)}`
          : '/admin/roles',
        {
          method: editingRole ? 'PATCH' : 'POST',
          body: { name: roleName, permissions: selectedPermissions },
        },
      );
      setRoleName('');
      setSelectedPermissions([]);
      setMessage(editingRole ? 'Role updated.' : 'Role created.');
      setEditingRole(null);
      await load();
    } catch (reason) {
      setError(feedback(reason));
    } finally {
      setBusy(false);
    }
  }

  async function saveUserRoles(person: StaffRecord) {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await apiRequest(`/admin/staff/${encodeURIComponent(person.id)}/role`, {
        method: 'PUT',
        body: { roleId: assignments[person.id] },
      });
      setMessage(`Roles updated for ${person.email}.`);
      await load();
    } catch (reason) {
      setError(feedback(reason));
    } finally {
      setBusy(false);
    }
  }

  async function deleteRole(role: RoleRecord) {
    if (!window.confirm(`Delete the unused “${role.name}” role?`)) return;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await apiRequest(`/admin/roles/${encodeURIComponent(role.id)}`, {
        method: 'DELETE',
      });
      setMessage(`Role “${role.name}” deleted.`);
      await load();
    } catch (reason) {
      setError(feedback(reason));
    } finally {
      setBusy(false);
    }
  }

  const assignableRoles = useMemo(
    () => roles.filter((role) => role.name !== 'Super Admin'),
    [roles],
  );
  return (
    <section className="admin-page">
      <div className="dashboard-page-heading">
        <div>
          <p className="eyebrow">Access control</p>
          <h1>Staff & roles</h1>
          <p>
            Build least-privilege roles and assign them to verified accounts.
          </p>
        </div>
        <button
          className="button button--outline"
          onClick={() => void load()}
          type="button"
        >
          Refresh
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
      {loading ? (
        <LoadingSpinner label="Loading staff and roles" />
      ) : (
      <>
      <div className="admin-grid admin-grid--wide-left">
        <section className="dashboard-panel">
          <div className="dashboard-panel__heading">
            <div>
              <p className="eyebrow">Existing access</p>
              <h2>Roles</h2>
            </div>
          </div>
          {roles.length ? (
            <div className="role-list">
              {roles.map((role) => (
                <article className="role-card" key={role.id}>
                  <div className="role-card__heading">
                    <strong>{role.name}</strong>
                    <span>{role.userCount} assigned</span>
                  </div>
                  {role.protected ? (
                    <p className="dashboard-muted">Built-in role · protected</p>
                  ) : (
                    <div className="role-card__actions">
                      <button
                        className="text-button"
                        onClick={() => {
                          setEditingRole(role);
                          setRoleName(role.name);
                          setSelectedPermissions(role.permissions);
                        }}
                        type="button"
                      >
                        Edit role and permissions
                      </button>
                      {role.userCount === 0 && (
                        <button
                          className="text-button text-button--danger"
                          disabled={busy} aria-busy={busy}
                          onClick={() => void deleteRole(role)}
                          type="button"
                        >
                          Delete unused role
                        </button>
                      )}
                    </div>
                  )}
                  <div className="permission-chips">
                    {role.permissions.map((permission) => (
                      <span key={permission}>{permission}</span>
                    ))}
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <p className="dashboard-empty">
              No roles found yet. Create the first staff role below.
            </p>
          )}
        </section>
        <section className="dashboard-panel">
          <p className="eyebrow">
            {editingRole ? 'Update staff role' : 'New staff role'}
          </p>
          <h2>{editingRole ? `Edit ${editingRole.name}` : 'Create role'}</h2>
          <form
            className="dashboard-form"
            onSubmit={(event) => void createRole(event)}
          >
            <label>
              Role name
              <input
                maxLength={64}
                onChange={(event) => setRoleName(event.target.value)}
                required
                value={roleName}
              />
            </label>
            <fieldset className="permission-picker">
              <legend>Permissions</legend>
              {permissions.map((permission) => (
                <label key={permission}>
                  <input
                    checked={selectedPermissions.includes(permission)}
                    onChange={(event) =>
                      setSelectedPermissions((current) =>
                        event.target.checked
                          ? [...current, permission]
                          : current.filter((name) => name !== permission),
                      )
                    }
                    type="checkbox"
                  />
                  {permission}
                </label>
              ))}
            </fieldset>
            <button
              className="button button--primary"
              disabled={busy || !selectedPermissions.length}
              aria-busy={busy}
              type="submit"
            >
              {editingRole ? 'Save role' : 'Create role'}
            </button>
            {editingRole && (
              <button
                className="button button--outline"
                onClick={() => {
                  setEditingRole(null);
                  setRoleName('');
                  setSelectedPermissions([]);
                }}
                type="button"
              >
                Cancel editing
              </button>
            )}
          </form>
        </section>
      </div>
      <section className="dashboard-panel dashboard-panel--spaced">
        <div className="dashboard-panel__heading">
          <div>
            <p className="eyebrow">Verified accounts</p>
            <h2>Assign staff roles</h2>
          </div>
          <label className="table-search">
            Find account
            <input
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Email address"
              type="search"
              value={search}
            />
          </label>
        </div>
        {staff.length ? (
          <div className="responsive-table">
            <table>
              <thead>
                <tr>
                  <th>Account</th>
                  <th>Status</th>
                  <th>Role</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {staff.map((person) => (
                  <tr key={person.id}>
                    <td>{person.email}</td>
                    <td>
                      <span className="status-pill">
                        {person.status.replaceAll('_', ' ')}
                      </span>
                    </td>
                    <td>
                      <select
                        aria-label={`Roles for ${person.email}`}
                        onChange={(event) =>
                          setAssignments((current) => ({
                            ...current,
                            [person.id]: event.currentTarget.value,
                          }))
                        }
                        value={assignments[person.id] ?? ''}
                      >
                        <option value="" disabled>Select a staff role</option>
                        {assignableRoles.map((role) => (
                          <option key={role.id} value={role.id}>
                            {role.name}
                          </option>
                        ))}
                      </select>
                      <small className="field-hint">Current role: {person.role.name}. Super Admin assignment is managed separately.</small>
                    </td>
                    <td>
                      <button
                        className="button button--outline"
                        disabled={busy || person.status !== 'ACTIVE'}
                        aria-busy={busy}
                        onClick={() => void saveUserRoles(person)}
                        type="button"
                      >
                        Save role
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="dashboard-empty">
            No matching accounts. Search by the exact email used at
            registration.
          </p>
        )}
      </section>
      </>
      )}
    </section>
  );
}

export function AdminAuditPage() {
  const [items, setItems] = useState<
    Array<{
      id: string;
      action: string;
      targetType: string;
      targetId: string | null;
      createdAt: string;
      actorEmail: string | null;
      metadata: unknown;
    }>
  >([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  useEffect(() => {
    apiRequest<{ items: typeof items }>('/admin/audit?pageSize=50')
      .then(({ items: rows }) => setItems(rows))
      .catch((reason: unknown) => setError(feedback(reason)))
      .finally(() => setLoading(false));
  }, []);
  return (
    <section className="admin-page">
      <p className="eyebrow">Security & operations</p>
      <h1>Audit history</h1>
      <p>Role changes and other recorded administrative actions.</p>
      {error && (
        <p className="dashboard-alert" role="alert">
          {error}
        </p>
      )}
      <div className="dashboard-panel responsive-table">
        {loading ? <LoadingSpinner label="Loading audit history" size="compact" /> : (
        <>
        <table>
          <thead>
            <tr>
              <th>When</th>
              <th>Action</th>
              <th>Actor</th>
              <th>Target</th>
              <th>Details</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr key={item.id}>
                <td>{new Date(item.createdAt).toLocaleString()}</td>
                <td>{item.action}</td>
                <td>{item.actorEmail ?? 'System'}</td>
                <td>
                  {item.targetType}
                  {item.targetId ? ` · ${item.targetId}` : ''}
                </td>
                <td>
                  <code>{JSON.stringify(item.metadata ?? {})}</code>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!items.length && !error && (
          <p className="dashboard-empty">No audit entries yet.</p>
        )}
        </>
        )}
      </div>
    </section>
  );
}
