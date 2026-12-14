import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ApiClientError, apiRequest } from '../../api/client';
import { LoadingSpinner } from '../../components/LoadingSpinner';
import type { CustomerCart } from '../../api/contracts';
import {
  clearCheckoutSubmissionKeys,
  submitCheckoutIntent,
  type CheckoutResponse,
} from './checkoutSubmission';

interface DeliveryQuote {
  subtotalKobo: string;
  discountKobo: string;
  shippingKobo: string | null;
  totalKobo: string | null;
  shippingOptions: Array<{
    id: string;
    name: string;
    description: string | null;
    feeKobo: string;
    estimatedMinDays: number | null;
    estimatedMaxDays: number | null;
  }>;
}

interface CheckoutAddress {
  recipientName: string;
  phone: string;
  addressLine1: string;
  addressLine2?: string;
  city: string;
  stateOrRegion: string;
  postalCode?: string;
  countryCode: string;
  landmark?: string;
}

interface PaymentResult {
  status: string;
  orderNumber: string;
  reference: string;
  authorizationUrl?: string | null;
}

export function CheckoutAccessPage() {
  const [state, setState] = useState<'loading' | 'signed_in' | 'guest' | 'error'>('loading');
  const [message, setMessage] = useState('');
  useEffect(() => {
    let active = true;
    apiRequest('/auth/me').then(async () => {
      await apiRequest('/cart/merge', { method: 'POST' });
      if (active) setState('signed_in');
    }).catch((error: unknown) => {
      if (!active) return;
      if (error instanceof ApiClientError && error.status === 401) setState('guest');
      else { setMessage(userSafeError(error)); setState('error'); }
    });
    return () => { active = false; };
  }, []);

  if (state === 'signed_in') return <CheckoutPage />;
  if (state === 'loading') return <LoadingSpinner label="Preparing checkout" size="page" />;
  return (
    <main className="page-message checkout-access-page">
      {state === 'guest' && (
        <ol className="shopping-steps" aria-label="Checkout progress">
          <li className="shopping-steps__complete">Shopping bag</li>
          <li aria-current="step">Account</li>
          <li>Delivery</li>
          <li>Payment</li>
        </ol>
      )}
      <p className="eyebrow">Almost there</p>
      <h1>{state === 'guest' ? 'Sign in or create an account to checkout.' : 'Checkout is temporarily unavailable.'}</h1>
      <p className="page-message__description">{state === 'guest' ? 'Your shopping bag is saved. Sign in to continue, or create an account to place your order.' : message}</p>
      {state === 'guest' && <div className="auth-form__actions">
        <Link className="button button--primary" to="/login?returnTo=%2Fcheckout">Sign in</Link>
        <Link className="button button--outline" to="/register?returnTo=%2Fcheckout">Create account</Link>
      </div>}
      <Link to="/cart">Return to your bag</Link>
    </main>
  );
}

function formatPrice(priceKobo: string) {
  const amount = BigInt(priceKobo);
  const naira = amount / 100n;
  const kobo = amount % 100n;
  const formattedNaira = new Intl.NumberFormat('en-NG').format(naira);
  return `₦${formattedNaira}${kobo === 0n ? '' : `.${kobo.toString().padStart(2, '0')}`}`;
}

function userSafeError(error: unknown) {
  return error instanceof ApiClientError
    ? error.message
    : 'We could not complete that request. Please try again.';
}

export function CheckoutPage() {
  const [cart, setCart] = useState<CustomerCart | null>(null);
  const [quote, setQuote] = useState<DeliveryQuote | null>(null);
  const [selectedMethod, setSelectedMethod] = useState('');
  const [couponCode, setCouponCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState('');
  const [payment, setPayment] = useState<PaymentResult | null>(null);
  const quoteRequest = useRef(0);

  useEffect(() => {
    let active = true;
    apiRequest<{ cart: CustomerCart }>('/cart')
      .then(async ({ cart: currentCart }) => {
        if (!active) return;
        setCart(currentCart);
        if (currentCart.items.length > 0) return;

        const checkoutKey = sessionStorage.getItem('novatrend.checkout.active');
        if (!checkoutKey) return;
        try {
          const recovery = await apiRequest<{ checkout: CheckoutResponse }>(
            `/checkout/recovery/${encodeURIComponent(checkoutKey)}`,
          );
          if (!active) return;
          let recoveredCheckout = recovery.checkout;
          if (
            recoveredCheckout.paymentStatus === 'PENDING' &&
            !recoveredCheckout.authorizationUrl
          ) {
            const continuation = await apiRequest<{
              checkout: CheckoutResponse;
            }>(`/checkout/recovery/${encodeURIComponent(checkoutKey)}/continue`, {
              method: 'POST',
            });
            recoveredCheckout = continuation.checkout;
          }
          if (!active) return;
          const recoveredPayment: PaymentResult = {
            orderNumber: recoveredCheckout.orderNumber,
            reference: recoveredCheckout.paymentReference,
            status: recoveredCheckout.paymentStatus,
            authorizationUrl: recoveredCheckout.authorizationUrl,
          };
          setPayment(recoveredPayment);
          if (recoveredPayment.authorizationUrl) {
            window.location.assign(recoveredPayment.authorizationUrl);
          }
        } catch (error) {
          if (
            active &&
            (!(error instanceof ApiClientError) || error.status !== 404)
          ) {
            setFeedback(userSafeError(error));
          }
        }
      })
      .catch((error: unknown) => {
        if (active) setFeedback(userSafeError(error));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  function readAddress(form: HTMLFormElement): CheckoutAddress {
    const data = new FormData(form);
    return {
      recipientName: String(data.get('recipientName') ?? '').trim(),
      phone: String(data.get('phone') ?? '').trim(),
      addressLine1: String(data.get('addressLine1') ?? '').trim(),
      addressLine2: String(data.get('addressLine2') ?? '').trim() || undefined,
      city: String(data.get('city') ?? '').trim(),
      stateOrRegion: String(data.get('stateOrRegion') ?? '').trim(),
      postalCode: String(data.get('postalCode') ?? '').trim() || undefined,
      countryCode: String(data.get('countryCode') ?? '').trim().toUpperCase(),
      landmark: String(data.get('landmark') ?? '').trim() || undefined,
    };
  }

  function invalidateQuote() {
    quoteRequest.current += 1;
    setQuote(null);
    setSelectedMethod('');
    setBusy(false);
  }

  async function refreshQuote(
    address: CheckoutAddress,
    shippingMethodId?: string,
    code = couponCode.trim(),
  ) {
    const requestId = quoteRequest.current + 1;
    quoteRequest.current = requestId;
    setBusy(true);
    setFeedback('');
    if (shippingMethodId) {
      setQuote((current) =>
        current ? { ...current, shippingKobo: null, totalKobo: null } : current,
      );
    }
    try {
      const result = await apiRequest<{ quote: DeliveryQuote }>(
        '/pricing/quote',
        {
          method: 'POST',
          body: {
            countryCode: address.countryCode,
            stateCode: address.stateOrRegion,
            shippingMethodId,
            couponCode: code || undefined,
          },
        },
      );
      if (quoteRequest.current === requestId) {
        setQuote(result.quote);
        setSelectedMethod(shippingMethodId ?? '');
      }
    } catch (error) {
      if (quoteRequest.current === requestId) {
        setQuote(null);
        setSelectedMethod('');
        setFeedback(userSafeError(error));
      }
    } finally {
      if (quoteRequest.current === requestId) setBusy(false);
    }
  }

  async function requestQuote(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const address = readAddress(event.currentTarget);
    await refreshQuote(address);
  }

  async function selectShippingMethod(methodId: string) {
    setSelectedMethod(methodId);
    if (!methodId) {
      setQuote((current) =>
        current ? { ...current, shippingKobo: null, totalKobo: null } : current,
      );
      return;
    }
    const form = document.querySelector<HTMLFormElement>('#checkout-address');
    if (form) await refreshQuote(readAddress(form), methodId);
  }

  async function submitCheckout(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!cart) return;
    if (!quote || !selectedMethod || !quote.totalKobo) {
      setFeedback('Choose a delivery method and update the order estimate first.');
      return;
    }
    const form = document.querySelector<HTMLFormElement>('#checkout-address');
    if (!form) return;
    const shippingAddress = readAddress(form);
    const intent = {
      shippingMethodId: selectedMethod,
      couponCode: couponCode.trim() || undefined,
      shippingAddress,
    };
    setBusy(true);
    setFeedback('');
    try {
      const checkout = await submitCheckoutIntent(intent, cart.items);
      const paymentResult: PaymentResult = {
        orderNumber: checkout.orderNumber,
        reference: checkout.paymentReference,
        status: checkout.paymentStatus,
        authorizationUrl: checkout.authorizationUrl,
      };
      setPayment(paymentResult);
      if (paymentResult.authorizationUrl) {
        window.location.assign(paymentResult.authorizationUrl);
      }
    } catch (error) {
      setFeedback(userSafeError(error));
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return (
      <LoadingSpinner label="Loading checkout" size="page" />
    );
  }
  if (!cart) {
    return (
      <main className="page-message">
        <p className="eyebrow">Checkout</p>
        <h1>Your bag could not be loaded.</h1>
        <p className="page-message__description">{feedback}</p>
        <Link className="button button--primary" to="/cart">
          Return to your bag
        </Link>
      </main>
    );
  }
  if (cart.items.length === 0) {
    if (payment) {
      return (
        <main className="page-message">
          <p className="eyebrow">Checkout recovered</p>
          <h1>
            {payment.status === 'SUCCEEDED'
              ? 'Your order is confirmed.'
              : payment.status === 'MANUAL_REVIEW'
                ? 'We are checking your payment.'
                : 'Payment is not confirmed yet.'}
          </h1>
          <p className="page-message__description">
            Order reference: {payment.orderNumber}
          </p>
          {feedback && (
            <p className="auth-feedback auth-feedback--error" role="alert">
              {feedback}
            </p>
          )}
          <Link
            className="button button--primary"
            to={`/payments/callback?reference=${encodeURIComponent(payment.reference)}`}
          >
            Check payment status
          </Link>
        </main>
      );
    }
    return (
      <main className="page-message">
        <p className="eyebrow">Checkout</p>
        <h1>Your bag is empty.</h1>
        {feedback && <p className="page-message__description">{feedback}</p>}
        <Link className="button button--primary" to="/shop">
          Explore the collection
        </Link>
      </main>
    );
  }

  return (
    <main className="checkout-page">
      <p className="eyebrow">Secure checkout</p>
      <h1>Delivery details</h1>
      <p className="checkout-intro">
        Payment is handled securely by Paystack. We never collect card details.
      </p>
      <ol className="shopping-steps" aria-label="Checkout progress">
        <li className="shopping-steps__complete">Shopping bag</li>
        <li className="shopping-steps__complete">Account</li>
        <li aria-current="step">Delivery</li>
        <li>Payment</li>
      </ol>
      {feedback && (
        <p className="auth-feedback auth-feedback--error" role="alert">
          {feedback}
        </p>
      )}
      {payment?.authorizationUrl ? (
        <p className="auth-feedback" role="status">
          Redirecting you to secure payment…
        </p>
      ) : payment ? (
        <div className="auth-feedback" role="status">
          <p>
            Order {payment.orderNumber} is awaiting payment status confirmation.
          </p>
          <Link to={`/payments/callback?reference=${encodeURIComponent(payment.reference)}`}>
            Check payment status
          </Link>
        </div>
      ) : null}
      <div className="checkout-grid">
        <form
          className="auth-form checkout-address"
          id="checkout-address"
          onChange={(event) => {
            const target = event.target;
            if (target instanceof HTMLInputElement) {
              invalidateQuote();
            }
          }}
          onSubmit={requestQuote}
        >
          <label>
            Recipient name
            <input autoComplete="name" name="recipientName" required />
          </label>
          <label>
            Phone
            <input autoComplete="tel" name="phone" required />
          </label>
          <label>
            Address line 1
            <input
              autoComplete="address-line1"
              maxLength={200}
              name="addressLine1"
              required
            />
          </label>
          <label>
            Address line 2
            <input
              autoComplete="address-line2"
              maxLength={200}
              name="addressLine2"
            />
          </label>
          <div className="checkout-address__row">
            <label>
              City
              <input autoComplete="address-level2" name="city" required />
            </label>
            <label>
              State / region
              <input
                autoComplete="address-level1"
                name="stateOrRegion"
                required
              />
            </label>
          </div>
          <div className="checkout-address__row">
            <label>
              Postal code
              <input autoComplete="postal-code" name="postalCode" />
            </label>
            <label>
              Country code (2 letters)
              <input
                autoComplete="off"
                defaultValue="NG"
                maxLength={2}
                name="countryCode"
                pattern="[A-Za-z]{2}"
                title="For Nigeria, enter NG."
                required
              />
            </label>
          </div>
          <label>
            Landmark (optional)
            <input maxLength={200} name="landmark" />
          </label>
          <label>
            Coupon code (optional)
            <input
              autoComplete="off"
              maxLength={64}
              onChange={(event) => {
                setCouponCode(event.target.value);
              }}
              value={couponCode}
            />
          </label>
          <button
            className="button button--outline"
            disabled={busy}
            aria-busy={busy}
            type="submit"
          >
            {busy ? 'Calculating…' : 'Get delivery options'}
          </button>
          {quote && quote.shippingOptions.length === 0 && (
            <p className="checkout-delivery-empty" role="status">
              No delivery methods are available for this location. Check the
              country code and region, or contact us for help.
            </p>
          )}
          {quote && quote.shippingOptions.length > 0 && (
            <>
              <p className="checkout-delivery-hint" role="status">
                Choose a delivery method to see its fee and update your total.
              </p>
              <label>
                Delivery method
                <select
                  disabled={busy}
                  aria-busy={busy}
                  onChange={(event) => void selectShippingMethod(event.target.value)}
                  required
                  value={selectedMethod}
                >
                  <option value="">Choose a delivery method</option>
                  {quote.shippingOptions.map((option) => (
                    <option key={option.id} value={option.id}>
                      {option.name} - {formatPrice(option.feeKobo)}
                      {option.estimatedMinDays !== null &&
                        option.estimatedMaxDays !== null &&
                        ` (${option.estimatedMinDays}-${option.estimatedMaxDays} days)`}
                    </option>
                  ))}
                </select>
              </label>
            </>
          )}
        </form>
        <aside className="checkout-summary">
          <h2>Order summary</h2>
          {cart.items.map((item) => (
            <div className="cart-summary__row" key={item.variantId}>
              <span>
                {item.productName} Ã— {item.quantity}
              </span>
              <strong>{formatPrice(item.lineTotalKobo)}</strong>
            </div>
          ))}
          <div className="cart-summary__row">
            <span>Subtotal</span>
            <strong>{formatPrice(quote?.subtotalKobo ?? cart.subtotalKobo)}</strong>
          </div>
          {quote && BigInt(quote.discountKobo) > 0n && (
            <div className="cart-summary__row">
              <span>Coupon discount</span>
              <strong>-{formatPrice(quote.discountKobo)}</strong>
            </div>
          )}
          {quote?.shippingKobo !== null && quote?.shippingKobo !== undefined && (
            <div className="cart-summary__row">
              <span>Delivery</span>
              <strong>{formatPrice(quote.shippingKobo)}</strong>
            </div>
          )}
          {quote?.totalKobo && (
            <div className="cart-summary__row checkout-summary__total">
              <span>Total</span>
              <strong>{formatPrice(quote.totalKobo)}</strong>
            </div>
          )}
          <form onSubmit={submitCheckout}>
            <button
              className="button button--primary"
              disabled={
                busy ||
                !quote ||
                !selectedMethod ||
                !quote.totalKobo ||
                Boolean(payment)
              }
              aria-busy={busy}
              type="submit"
            >
              {busy ? 'Preparing secure payment…' : 'Continue to Paystack'}
            </button>
          </form>
          <p>Inventory is reserved only after checkout is submitted.</p>
        </aside>
      </div>
    </main>
  );
}

export function PaymentCallbackPage() {
  const [searchParams] = useSearchParams();
  const reference = searchParams.get('reference') ?? '';
  const [result, setResult] = useState<PaymentResult | null>(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  const verifyStarted = useRef('');

  const verifyPayment = useCallback(async () => {
    if (!/^NT[a-f0-9]{32}$/.test(reference)) {
      setError('The payment reference is missing or invalid.');
      setBusy(false);
      return;
    }
    setBusy(true);
    setError('');
    try {
      const response = await apiRequest<{ payment: PaymentResult }>(
        `/payments/${encodeURIComponent(reference)}/verify`,
        { method: 'POST' },
      );
      setResult({ ...response.payment, reference });
      if (response.payment.status === 'SUCCEEDED') {
        clearCheckoutSubmissionKeys();
      }
    } catch (requestError) {
      setError(userSafeError(requestError));
    } finally {
      setBusy(false);
    }
  }, [reference]);

  useEffect(() => {
    if (verifyStarted.current !== reference) {
      verifyStarted.current = reference;
      void verifyPayment();
    }
  }, [reference, verifyPayment]);

  return (
    <main className="page-message">
      <p className="eyebrow">Payment status</p>
      <h1>
        {busy
          ? 'Confirming your payment…'
          : result?.status === 'SUCCEEDED'
            ? 'Your order is confirmed.'
            : result?.status === 'MANUAL_REVIEW'
              ? 'We are checking your payment.'
              : 'Payment is not confirmed yet.'}
      </h1>
      {result?.orderNumber && (
        <p className="page-message__description">
          Order reference: {result.orderNumber}
        </p>
      )}
      {error && (
        <p className="auth-feedback auth-feedback--error" role="alert">
          {error}
        </p>
      )}
      {!busy && result?.status !== 'SUCCEEDED' && (
        <button
          className="button button--outline"
          onClick={() => void verifyPayment()}
          type="button"
        >
          Check again
        </button>
      )}
      <Link className="button button--primary" to="/account">
        Return to my account
      </Link>
    </main>
  );
}
