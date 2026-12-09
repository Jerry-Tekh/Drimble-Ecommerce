import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ApiClientError, apiRequest } from '../../api/client';
import { LoadingSpinner } from '../../components/LoadingSpinner';

interface OrderSummary {
  orderNumber: string;
  status: string;
  currency: 'NGN';
  subtotalKobo: string;
  discountKobo: string;
  shippingKobo: string;
  totalKobo: string;
  createdAt: string;
  items: Array<{
    productName: string;
    variantName: string;
    quantity: number;
    totalKobo: string;
  }>;
  shipments: Array<{
    status: string;
    carrier: string | null;
    trackingNumber: string | null;
  }>;
}

interface OrderDetails extends OrderSummary {
  taxKobo: string;
  shippingAddress: Record<string, unknown>;
  statusHistory: Array<{ status: string; note: string | null; createdAt: string }>;
  shipments: Array<{
    status: string;
    carrier: string | null;
    trackingNumber: string | null;
    trackingUrl: string | null;
    shippedAt: string | null;
    deliveredAt: string | null;
    events: Array<{
      status: string;
      description: string;
      location: string | null;
      occurredAt: string;
    }>;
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

function errorMessage(error: unknown) {
  return error instanceof ApiClientError
    ? error.message
    : 'We could not load your order. Please try again.';
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat('en', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value));
}

function safeTrackingUrl(value: string | null) {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' ? url.toString() : null;
  } catch {
    return null;
  }
}

export function OrdersPage() {
  const [orders, setOrders] = useState<OrderSummary[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    apiRequest<{
      items: OrderSummary[];
      pagination: { totalPages: number };
    }>(`/orders?page=${page}&pageSize=20`)
      .then((result) => {
        if (active) {
          setOrders(result.items);
          setTotalPages(result.pagination.totalPages);
          setError('');
        }
      })
      .catch((requestError: unknown) => {
        if (active) setError(errorMessage(requestError));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [page]);

  return (
    <main className="orders-page">
      <p className="eyebrow">Your account</p>
      <h1>Order history</h1>
      {loading && <LoadingSpinner label="Loading your orders" size="compact" />}
      {error && (
        <p className="auth-feedback auth-feedback--error" role="alert">
          {error}
        </p>
      )}
      {!loading && !error && orders.length === 0 && (
        <section className="orders-empty">
          <h2>No orders yet.</h2>
          <p>Your confirmed orders will appear here.</p>
          <Link className="button button--primary" to="/shop">
            Explore the collection
          </Link>
        </section>
      )}
      <div className="orders-list">
        {orders.map((order) => (
          <article className="orders-card" key={order.orderNumber}>
            <div className="orders-card__heading">
              <div>
                <p className="eyebrow">Order {order.orderNumber}</p>
                <p>{formatDate(order.createdAt)}</p>
              </div>
              <span className="orders-status">{order.status.replaceAll('_', ' ')}</span>
            </div>
            <div className="orders-card__items">
              {order.items.map((item, index) => (
                <p key={`${item.productName}-${item.variantName}-${index}`}>
                  {item.productName} · {item.variantName} × {item.quantity}
                </p>
              ))}
            </div>
            <div className="orders-card__footer">
              <strong>{formatPrice(order.totalKobo)}</strong>
              <Link to={`/account/orders/${encodeURIComponent(order.orderNumber)}`}>
                View order
              </Link>
            </div>
          </article>
        ))}
      </div>
      {totalPages > 1 && (
        <nav aria-label="Order pages" className="orders-pagination">
          <button
            className="button button--outline"
            disabled={page <= 1 || loading}
            aria-busy={loading}
            onClick={() => setPage((current) => current - 1)}
            type="button"
          >
            Previous
          </button>
          <span>
            Page {page} of {totalPages}
          </span>
          <button
            className="button button--outline"
            disabled={page >= totalPages || loading}
            aria-busy={loading}
            onClick={() => setPage((current) => current + 1)}
            type="button"
          >
            Next
          </button>
        </nav>
      )}
    </main>
  );
}

export function OrderDetailsPage() {
  const { orderNumber = '' } = useParams();
  const [order, setOrder] = useState<OrderDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setOrder(null);
    setError('');
    apiRequest<{ order: OrderDetails }>(
      `/orders/${encodeURIComponent(orderNumber)}`,
    )
      .then((result) => {
        if (active) setOrder(result.order);
      })
      .catch((requestError: unknown) => {
        if (active) setError(errorMessage(requestError));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [orderNumber]);

  if (loading) {
    return (
      <LoadingSpinner label="Loading order details" size="page" />
    );
  }
  if (!order) {
    return (
      <main className="page-message">
        <p className="eyebrow">Order details</p>
        <h1>We could not load this order.</h1>
        {error && (
          <p className="auth-feedback auth-feedback--error" role="alert">
            {error}
          </p>
        )}
        <Link className="button button--primary" to="/account/orders">
          Back to order history
        </Link>
      </main>
    );
  }

  const shippingAddress = order.shippingAddress;
  return (
    <main className="orders-page">
      <Link className="orders-back-link" to="/account/orders">
        ← Order history
      </Link>
      <p className="eyebrow">Order {order.orderNumber}</p>
      <h1>{order.status.replaceAll('_', ' ')}</h1>
      <p className="orders-date">Placed {formatDate(order.createdAt)}</p>
      <div className="order-detail-grid">
        <section className="orders-card">
          <h2>Items</h2>
          {order.items.map((item, index) => (
            <div
              className="cart-summary__row"
              key={`${item.productName}-${item.variantName}-${index}`}
            >
              <span>
                {item.productName} · {item.variantName} × {item.quantity}
              </span>
              <strong>{formatPrice(item.totalKobo)}</strong>
            </div>
          ))}
          <div className="cart-summary__row">
            <span>Subtotal</span>
            <strong>{formatPrice(order.subtotalKobo)}</strong>
          </div>
          {BigInt(order.discountKobo) > 0n && (
            <div className="cart-summary__row">
              <span>Discount</span>
              <strong>-{formatPrice(order.discountKobo)}</strong>
            </div>
          )}
          <div className="cart-summary__row">
            <span>Delivery</span>
            <strong>{formatPrice(order.shippingKobo)}</strong>
          </div>
          <div className="cart-summary__row checkout-summary__total">
            <span>Total</span>
            <strong>{formatPrice(order.totalKobo)}</strong>
          </div>
        </section>
        <section className="orders-card">
          <h2>Delivery address</h2>
          {['recipientName', 'phone', 'addressLine1', 'addressLine2', 'city', 'stateOrRegion', 'postalCode', 'countryCode'].map(
            (key) => {
              const value = shippingAddress[key];
              return typeof value === 'string' && value ? (
                <p key={key}>{value}</p>
              ) : null;
            },
          )}
          <h2>Order updates</h2>
          {order.statusHistory.map((history, index) => (
            <p className="order-history-event" key={`${history.createdAt}-${index}`}>
              <strong>{history.status.replaceAll('_', ' ')}</strong>
              <span>{formatDate(history.createdAt)}</span>
              {history.note && <span>{history.note}</span>}
            </p>
          ))}
        </section>
      </div>
      {order.shipments.map((shipment, index) => {
        const trackingUrl = safeTrackingUrl(shipment.trackingUrl);
        return (
          <section className="orders-card shipment-card" key={`${shipment.status}-${index}`}>
            <h2>Delivery tracking</h2>
            <p>Status: {shipment.status.replaceAll('_', ' ')}</p>
            {shipment.carrier && <p>Carrier: {shipment.carrier}</p>}
            {shipment.trackingNumber && (
              <p>Tracking number: {shipment.trackingNumber}</p>
            )}
            {trackingUrl && (
              <a href={trackingUrl} rel="noreferrer" target="_blank">
                Track shipment
              </a>
            )}
            {shipment.events.map((event, eventIndex) => (
              <p className="order-history-event" key={`${event.occurredAt}-${eventIndex}`}>
                <strong>{event.description}</strong>
                <span>{formatDate(event.occurredAt)}</span>
                {event.location && <span>{event.location}</span>}
              </p>
            ))}
          </section>
        );
      })}
    </main>
  );
}
