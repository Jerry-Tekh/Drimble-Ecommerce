import { useEffect, useState, type FormEvent } from 'react';
import { ApiClientError, apiRequest } from '../../api/client';
import { LoadingSpinner } from '../../components/LoadingSpinner';

interface AdminOrder {
  id: string;
  orderNumber: string;
  status: string;
  currency: 'NGN';
  totalKobo: string;
  customerEmail: string;
  createdAt: string;
  paymentAttempts: Array<{ status: string }>;
  shipments: Array<{
    id: string;
    status: string;
    carrier: string | null;
    trackingNumber: string | null;
  }>;
}

function formatPrice(priceKobo: string) {
  const amount = BigInt(priceKobo);
  const naira = amount / 100n;
  const kobo = amount % 100n;
  return `₦${new Intl.NumberFormat('en-NG').format(naira)}${
    kobo === 0n ? '' : `.${kobo.toString().padStart(2, '0')}`
  }`;
}

function safeError(error: unknown) {
  return error instanceof ApiClientError
    ? error.message
    : 'The order action could not be completed.';
}

export function AdminOrdersPage() {
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [refresh, setRefresh] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busyOrder, setBusyOrder] = useState('');
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    const query = new URLSearchParams({ page: '1', pageSize: '50' });
    if (statusFilter) query.set('status', statusFilter);
    setLoading(true);
    apiRequest<{ items: AdminOrder[] }>(`/admin/orders?${query}`)
      .then((result) => {
        if (active) {
          setOrders(result.items);
          setError('');
        }
      })
      .catch((requestError: unknown) => {
        if (active) setError(safeError(requestError));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [statusFilter, refresh]);

  async function markProcessing(orderNumber: string) {
    setBusyOrder(orderNumber);
    setFeedback('');
    setError('');
    try {
      await apiRequest(`/admin/orders/${encodeURIComponent(orderNumber)}/processing`, {
        method: 'POST',
      });
      setFeedback(`Order ${orderNumber} is being prepared.`);
      setRefresh((current) => current + 1);
    } catch (requestError) {
      setError(safeError(requestError));
    } finally {
      setBusyOrder('');
    }
  }

  async function dispatchShipment(
    event: FormEvent<HTMLFormElement>,
    orderNumber: string,
  ) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setBusyOrder(orderNumber);
    setFeedback('');
    setError('');
    try {
      await apiRequest(`/admin/orders/${encodeURIComponent(orderNumber)}/shipments`, {
        method: 'POST',
        body: {
          carrier: data.get('carrier'),
          trackingNumber: data.get('trackingNumber'),
          trackingUrl: data.get('trackingUrl') || undefined,
          location: data.get('location') || undefined,
        },
      });
      setFeedback(`Shipment for ${orderNumber} was recorded.`);
      setRefresh((current) => current + 1);
    } catch (requestError) {
      setError(safeError(requestError));
    } finally {
      setBusyOrder('');
    }
  }

  async function updateShipment(
    event: FormEvent<HTMLFormElement>,
    orderNumber: string,
    shipmentId: string,
  ) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setBusyOrder(orderNumber);
    setFeedback('');
    setError('');
    try {
      await apiRequest(
        `/admin/orders/${encodeURIComponent(orderNumber)}/shipments/${encodeURIComponent(shipmentId)}/status`,
        {
          method: 'PATCH',
          body: {
            status: data.get('status'),
            description: data.get('description'),
            location: data.get('location') || undefined,
          },
        },
      );
      setFeedback(`Shipment status for ${orderNumber} was updated.`);
      setRefresh((current) => current + 1);
    } catch (requestError) {
      setError(safeError(requestError));
    } finally {
      setBusyOrder('');
    }
  }

  return (
    <main className="admin-orders-page">
      <p className="eyebrow">Store operations</p>
      <h1>Orders and fulfillment</h1>
      <label className="admin-orders-filter">
        Filter by order status
        <select
          onChange={(event) => setStatusFilter(event.target.value)}
          value={statusFilter}
        >
          <option value="">All orders</option>
          <option value="PENDING_PAYMENT">Pending payment</option>
          <option value="CONFIRMED">Confirmed</option>
          <option value="PROCESSING">Processing</option>
          <option value="COMPLETED">Completed</option>
          <option value="CANCELLED">Cancelled</option>
        </select>
      </label>
      {feedback && <p className="auth-feedback">{feedback}</p>}
      {error && (
        <p className="auth-feedback auth-feedback--error" role="alert">
          {error}
        </p>
      )}
      {loading && <LoadingSpinner label="Loading orders" size="compact" />}
      {!loading && !error && orders.length === 0 && (
        <p className="catalog-state">No orders match this filter.</p>
      )}
      <div className="admin-orders-list">
        {orders.map((order) => {
          const shipment = order.shipments[0];
          return (
            <article className="admin-order-card" key={order.id}>
              <div className="admin-order-card__heading">
                <div>
                  <p className="eyebrow">{order.orderNumber}</p>
                  <p>{order.customerEmail}</p>
                </div>
                <strong>{formatPrice(order.totalKobo)}</strong>
              </div>
              <p>
                Order: {order.status.replaceAll('_', ' ')} · Payment:{' '}
                {order.paymentAttempts[0]?.status.replaceAll('_', ' ') ?? 'N/A'}
              </p>
              {order.status === 'CONFIRMED' && (
                <button
                  className="button button--primary"
                  disabled={busyOrder === order.orderNumber} aria-busy={busyOrder === order.orderNumber}
                  onClick={() => void markProcessing(order.orderNumber)}
                  type="button"
                >
                  Prepare order
                </button>
              )}
              {order.status === 'PROCESSING' && !shipment && (
                <form
                  className="admin-order-form"
                  onSubmit={(event) => void dispatchShipment(event, order.orderNumber)}
                >
                  <label>
                    Carrier
                    <input maxLength={120} name="carrier" required />
                  </label>
                  <label>
                    Tracking number
                    <input maxLength={160} name="trackingNumber" required />
                  </label>
                  <label>
                    Tracking URL (HTTPS only)
                    <input maxLength={2048} name="trackingUrl" type="url" />
                  </label>
                  <label>
                    Dispatch location (optional)
                    <input maxLength={200} name="location" />
                  </label>
                  <button
                    className="button button--primary"
                    disabled={busyOrder === order.orderNumber} aria-busy={busyOrder === order.orderNumber}
                    type="submit"
                  >
                    Record dispatch
                  </button>
                </form>
              )}
              {order.status === 'PROCESSING' && shipment && (
                <form
                  className="admin-order-form"
                  onSubmit={(event) =>
                    void updateShipment(event, order.orderNumber, shipment.id)
                  }
                >
                  <p>
                    {shipment.carrier} · {shipment.trackingNumber} ·{' '}
                    {shipment.status.replaceAll('_', ' ')}
                  </p>
                  <label>
                    New shipment status
                    <select defaultValue="" name="status" required>
                      <option value="">Choose status</option>
                      {shipment.status === 'SHIPPED' && (
                        <>
                          <option value="IN_TRANSIT">In transit</option>
                          <option value="FAILED_DELIVERY">Failed delivery</option>
                        </>
                      )}
                      {shipment.status === 'IN_TRANSIT' && (
                        <>
                          <option value="DELIVERED">Delivered</option>
                          <option value="FAILED_DELIVERY">Failed delivery</option>
                        </>
                      )}
                      {shipment.status === 'FAILED_DELIVERY' && (
                        <option value="IN_TRANSIT">Redelivery in transit</option>
                      )}
                    </select>
                  </label>
                  <label>
                    Update description
                    <input maxLength={500} name="description" required />
                  </label>
                  <label>
                    Location (optional)
                    <input maxLength={200} name="location" />
                  </label>
                  <button
                    className="button button--outline"
                    disabled={busyOrder === order.orderNumber} aria-busy={busyOrder === order.orderNumber}
                    type="submit"
                  >
                    Update shipment
                  </button>
                </form>
              )}
            </article>
          );
        })}
      </div>
    </main>
  );
}
