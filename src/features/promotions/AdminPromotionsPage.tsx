import { useEffect, useState, type FormEvent } from 'react';
import { ApiClientError, apiRequest } from '../../api/client';
import { LoadingSpinner } from '../../components/LoadingSpinner';

interface Promotion {
  id: string;
  code: string;
  type: 'PERCENTAGE' | 'FIXED_AMOUNT';
  valueKobo: string | null;
  valueBasisPoints: number | null;
  minimumOrderKobo: string | null;
  maximumDiscountKobo: string | null;
  usageLimit: number | null;
  perCustomerLimit: number | null;
  usedCount: number;
  startsAt: string | null;
  endsAt: string | null;
  isActive: boolean;
}

function toKobo(value: FormDataEntryValue | null) {
  const amount = String(value ?? '').trim();
  if (!amount) return null;
  if (!/^(?:0|[1-9]\d{0,15})(?:\.\d{1,2})?$/.test(amount)) {
    throw new Error('Enter a valid NGN amount with up to two decimal places.');
  }
  const [naira = '0', fraction = ''] = amount.split('.');
  return (BigInt(naira) * 100n + BigInt(fraction.padEnd(2, '0') || '0')).toString();
}

function toBasisPoints(value: FormDataEntryValue | null) {
  const percent = String(value ?? '').trim();
  if (!/^(?:0|[1-9]\d{0,2})(?:\.\d{1,2})?$/.test(percent)) {
    throw new Error('Enter a percentage from 0.01 to 100.00.');
  }
  const [whole = '0', fraction = ''] = percent.split('.');
  const basisPoints = Number(whole) * 100 + Number(fraction.padEnd(2, '0') || '0');
  if (basisPoints < 1 || basisPoints > 10_000) {
    throw new Error('Enter a percentage from 0.01 to 100.00.');
  }
  return basisPoints;
}

function formatKobo(value: string | null) {
  if (value === null) return '—';
  const amount = BigInt(value);
  return `₦${new Intl.NumberFormat('en-NG').format(amount / 100n)}${amount % 100n ? `.${(amount % 100n).toString().padStart(2, '0')}` : ''}`;
}

function safeError(error: unknown) {
  return error instanceof ApiClientError || error instanceof Error
    ? error.message
    : 'The promotion could not be updated.';
}

export function AdminPromotionsPage() {
  const [items, setItems] = useState<Promotion[]>([]);
  const [refresh, setRefresh] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [type, setType] = useState<Promotion['type']>('PERCENTAGE');

  useEffect(() => {
    let active = true;
    setLoading(true);
    apiRequest<{ items: Promotion[] }>('/admin/promotions')
      .then((result) => {
        if (active) {
          setItems(result.items);
          setError('');
        }
      })
      .catch((requestError: unknown) => {
        if (active) setError(safeError(requestError));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [refresh]);

  async function createPromotion(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    setBusy(true);
    setError('');
    setFeedback('');
    try {
      const localDate = (key: string) => {
        const value = String(data.get(key) ?? '');
        return value ? new Date(value).toISOString() : null;
      };
      const limit = (key: string) => {
        const value = String(data.get(key) ?? '').trim();
        return value ? Number(value) : null;
      };
      await apiRequest('/admin/promotions', {
        method: 'POST',
        body: {
          code: data.get('code'),
          type,
          valueKobo: type === 'FIXED_AMOUNT' ? toKobo(data.get('valueKobo')) : null,
          valueBasisPoints: type === 'PERCENTAGE' ? toBasisPoints(data.get('valuePercent')) : null,
          minimumOrderKobo: toKobo(data.get('minimumOrder')),
          maximumDiscountKobo: toKobo(data.get('maximumDiscount')),
          usageLimit: limit('usageLimit'),
          perCustomerLimit: limit('perCustomerLimit'),
          startsAt: localDate('startsAt'),
          endsAt: localDate('endsAt'),
          isActive: false,
        },
      });
      form.reset();
      setType('PERCENTAGE');
      setFeedback('Promotion created inactive. Review it below before activating.');
      setRefresh((value) => value + 1);
    } catch (requestError) {
      setError(safeError(requestError));
    } finally {
      setBusy(false);
    }
  }

  async function togglePromotion(item: Promotion) {
    setBusy(true);
    setError('');
    setFeedback('');
    try {
      await apiRequest(`/admin/promotions/${encodeURIComponent(item.id)}`, {
        method: 'PATCH', body: { isActive: !item.isActive },
      });
      setFeedback(`${item.code} ${item.isActive ? 'paused' : 'activated'}.`);
      setRefresh((value) => value + 1);
    } catch (requestError) {
      setError(safeError(requestError));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="admin-shipping-page admin-promotions-page">
      <p className="eyebrow">Store settings</p>
      <h1>Promotions</h1>
      <p className="admin-shipping-intro">Create coupon codes and control eligibility, dates, and usage limits. New promotions start inactive.</p>
      {error && <p className="auth-feedback auth-feedback--error" role="alert">{error}</p>}
      {feedback && <p className="auth-feedback" role="status">{feedback}</p>}
      <section className="admin-promotion-panel">
        <h2>Create a promotion</h2>
        <form className="admin-shipping-form" onSubmit={(event) => void createPromotion(event)}>
          <label>Coupon code<input name="code" required minLength={3} maxLength={64} pattern="[A-Za-z0-9_-]+" /></label>
          <label>Discount type<select value={type} onChange={(event) => setType(event.target.value as Promotion['type'])}><option value="PERCENTAGE">Percentage</option><option value="FIXED_AMOUNT">Fixed NGN amount</option></select></label>
          {type === 'PERCENTAGE' ? <label>Discount percent<input name="valuePercent" type="number" min="0.01" max="100" step="0.01" required /></label> : <label>Discount amount (NGN)<input name="valueKobo" inputMode="decimal" required /></label>}
          <label>Minimum order (NGN)<input name="minimumOrder" inputMode="decimal" /></label>
          <label>Maximum discount (NGN)<input name="maximumDiscount" inputMode="decimal" /></label>
          <label>Total uses<input name="usageLimit" type="number" min="1" max="10000000" step="1" /></label>
          <label>Uses per customer<input name="perCustomerLimit" type="number" min="1" max="10000000" step="1" /></label>
          <label>Starts at<input name="startsAt" type="datetime-local" /></label>
          <label>Ends at<input name="endsAt" type="datetime-local" /></label>
          <button className="button button--primary" disabled={busy} aria-busy={busy} type="submit">{busy ? 'Saving…' : 'Create inactive promotion'}</button>
        </form>
      </section>
      <section className="admin-shipping-zones" aria-label="Existing promotions">
        <h2>Existing promotions</h2>
        {loading && <LoadingSpinner label="Loading promotions" size="compact" />}
        {!loading && items.length === 0 && <p>No promotions have been created.</p>}
        {items.map((item) => <article className="admin-promotion-card" key={item.id}>
          <div className="admin-shipping-zone__heading"><div><h3>{item.code}</h3><p>{item.type === 'PERCENTAGE' ? `${((item.valueBasisPoints ?? 0) / 100).toFixed(2)}% off` : `${formatKobo(item.valueKobo)} off`} · {item.usedCount}{item.usageLimit === null ? '' : ` / ${item.usageLimit}`} uses</p></div>
            <button className="button button--secondary" disabled={busy} aria-busy={busy} onClick={() => void togglePromotion(item)} type="button">{item.isActive ? 'Pause' : 'Activate'}</button>
          </div>
          <p>Minimum: {formatKobo(item.minimumOrderKobo)} · Maximum discount: {formatKobo(item.maximumDiscountKobo)} · Per customer: {item.perCustomerLimit ?? 'unlimited'}</p>
          <p>{item.startsAt ? new Date(item.startsAt).toLocaleString() : 'No start date'} – {item.endsAt ? new Date(item.endsAt).toLocaleString() : 'No end date'} · {item.isActive ? 'Active' : 'Inactive'}</p>
        </article>)}
      </section>
    </main>
  );
}
