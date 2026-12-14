import { useEffect, useState, type FormEvent } from 'react';
import { ApiClientError, apiRequest } from '../../api/client';
import { LoadingSpinner } from '../../components/LoadingSpinner';

interface ShippingMethod {
  id: string;
  name: string;
  description: string | null;
  flatRateKobo: string;
  freeShippingThresholdKobo: string | null;
  estimatedMinDays: number | null;
  estimatedMaxDays: number | null;
  isActive: boolean;
}

interface ShippingZone {
  id: string;
  name: string;
  countryCode: string;
  stateCodes: string[];
  isActive: boolean;
  methods: ShippingMethod[];
}

function parseNairaToKobo(value: string) {
  const normalized = value.trim();
  if (!/^(?:0|[1-9]\d{0,15})(?:\.\d{1,2})?$/.test(normalized)) {
    throw new Error('Enter a non-negative NGN amount with up to two decimals.');
  }
  const [whole = '0', fraction = ''] = normalized.split('.');
  return (BigInt(whole) * 100n + BigInt(fraction.padEnd(2, '0') || '0')).toString();
}

function formatKoboInput(value: string | null) {
  if (value === null) return '';
  const amount = BigInt(value);
  return `${amount / 100n}.${(amount % 100n).toString().padStart(2, '0')}`;
}

function safeError(error: unknown) {
  return error instanceof ApiClientError
    ? error.message
    : error instanceof Error
      ? error.message
      : 'The shipping configuration could not be updated.';
}

export function AdminShippingPage() {
  const [zones, setZones] = useState<ShippingZone[]>([]);
  const [refresh, setRefresh] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    apiRequest<{ items: ShippingZone[] }>('/admin/shipping')
      .then((result) => {
        if (active) {
          setZones(result.items);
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
  }, [refresh]);

  async function createZone(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    setBusy(true);
    setError('');
    setFeedback('');
    try {
      await apiRequest('/admin/shipping/zones', {
        method: 'POST',
        body: {
          name: data.get('name'),
          countryCode: data.get('countryCode'),
          stateCodes: String(data.get('stateCodes') ?? '')
            .split(',')
            .map((code) => code.trim())
            .filter(Boolean),
          isActive: data.has('isActive'),
        },
      });
      form.reset();
      setFeedback('Delivery zone created.');
      setRefresh((current) => current + 1);
    } catch (requestError) {
      setError(safeError(requestError));
    } finally {
      setBusy(false);
    }
  }

  async function updateZone(
    event: FormEvent<HTMLFormElement>,
    zone: ShippingZone,
  ) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const name = String(data.get('name') ?? '').trim();
    const countryCode = String(data.get('countryCode') ?? '')
      .trim()
      .toUpperCase();
    const stateCodes = String(data.get('stateCodes') ?? '')
      .split(',')
      .map((code) => code.trim())
      .filter(Boolean);
    const isActive = data.has('isActive');
    setBusy(true);
    setError('');
    setFeedback('');
    try {
      await apiRequest(`/admin/shipping/zones/${encodeURIComponent(zone.id)}`, {
        method: 'PATCH',
        body: { name, countryCode, stateCodes, isActive },
      });
      setZones((current) =>
        current.map((item) =>
          item.id === zone.id
            ? { ...item, name, countryCode, stateCodes: stateCodes.map((code) => code.toUpperCase()), isActive }
            : item,
        ),
      );
      setFeedback(`${name} saved.`);
    } catch (requestError) {
      setError(safeError(requestError));
    } finally {
      setBusy(false);
    }
  }

  async function createMethod(
    event: FormEvent<HTMLFormElement>,
    zone: ShippingZone,
  ) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    setBusy(true);
    setError('');
    setFeedback('');
    try {
      const threshold = String(data.get('freeShippingThreshold') ?? '').trim();
      await apiRequest(
        `/admin/shipping/zones/${encodeURIComponent(zone.id)}/methods`,
        {
          method: 'POST',
          body: {
            name: data.get('name'),
            description: data.get('description') || undefined,
            flatRateKobo: parseNairaToKobo(
              String(data.get('flatRate') ?? ''),
            ),
            freeShippingThresholdKobo: threshold
              ? parseNairaToKobo(threshold)
              : null,
            estimatedMinDays: data.get('estimatedMinDays')
              ? Number(data.get('estimatedMinDays'))
              : null,
            estimatedMaxDays: data.get('estimatedMaxDays')
              ? Number(data.get('estimatedMaxDays'))
              : null,
            isActive: data.has('isActive'),
          },
        },
      );
      form.reset();
      setFeedback('Delivery method created.');
      setRefresh((current) => current + 1);
    } catch (requestError) {
      setError(safeError(requestError));
    } finally {
      setBusy(false);
    }
  }

  async function updateMethod(
    event: FormEvent<HTMLFormElement>,
    method: ShippingMethod,
  ) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setBusy(true);
    setError('');
    setFeedback('');
    try {
      const threshold = String(data.get('freeShippingThreshold') ?? '').trim();
      const values = {
        name: String(data.get('name') ?? '').trim(),
        description: String(data.get('description') ?? '').trim() || null,
        flatRateKobo: parseNairaToKobo(String(data.get('flatRate') ?? '')),
        freeShippingThresholdKobo: threshold
          ? parseNairaToKobo(threshold)
          : null,
        estimatedMinDays: data.get('estimatedMinDays')
          ? Number(data.get('estimatedMinDays'))
          : null,
        estimatedMaxDays: data.get('estimatedMaxDays')
          ? Number(data.get('estimatedMaxDays'))
          : null,
        isActive: data.has('isActive'),
      };
      await apiRequest(`/admin/shipping/methods/${encodeURIComponent(method.id)}`, {
        method: 'PATCH',
        body: values,
      });
      setZones((current) =>
        current.map((zone) => ({
          ...zone,
          methods: zone.methods.map((item) =>
            item.id === method.id
              ? {
                  ...item,
                  ...values,
                  flatRateKobo: values.flatRateKobo,
                  freeShippingThresholdKobo: values.freeShippingThresholdKobo,
                }
              : item,
          ),
        })),
      );
      setFeedback(`${values.name} updated.`);
    } catch (requestError) {
      setError(safeError(requestError));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="admin-shipping-page">
      <p className="eyebrow">Store settings</p>
      <h1>Delivery zones and rates</h1>
      <p className="admin-shipping-intro">
        Configure only owner-approved coverage, prices and delivery estimates.
        No rates or delivery regions are pre-filled.
      </p>
      {feedback && <p className="auth-feedback">{feedback}</p>}
      {error && (
        <p className="auth-feedback auth-feedback--error" role="alert">
          {error}
        </p>
      )}
      <section className="admin-catalog-card">
        <p className="eyebrow">New delivery zone</p>
        <form className="admin-shipping-form" onSubmit={createZone}>
          <label>
            Zone name
            <input maxLength={120} name="name" required />
          </label>
          <label>
            Country code
            <input
              defaultValue="NG"
              maxLength={2}
              name="countryCode"
              pattern="[A-Za-z]{2}"
              required
              title="For Nigeria, use NG."
            />
          </label>
          <label className="admin-shipping-form__wide">
            State / region values (comma-separated; leave empty for all in country)
            <input maxLength={1000} name="stateCodes" />
          </label>
          <label className="admin-shipping-checkbox">
            <input name="isActive" type="checkbox" />
            Activate now
          </label>
          <button className="button button--primary" disabled={busy} aria-busy={busy} type="submit">
            Create zone
          </button>
        </form>
      </section>
      {loading && <LoadingSpinner label="Loading shipping configuration" size="compact" />}
      <div className="admin-shipping-zones">
        {zones.map((zone) => (
          <section className="admin-catalog-card" key={zone.id}>
            <div className="admin-shipping-zone__heading">
              <div>
                <p className="eyebrow">{zone.countryCode}</p>
                <h2>{zone.name}</h2>
                <p>
                  {zone.stateCodes.length
                    ? zone.stateCodes.join(', ')
                    : 'All regions in this country'}
                </p>
              </div>
            </div>
            <form
              className="admin-shipping-form"
              onSubmit={(event) => void updateZone(event, zone)}
            >
              <label>
                Zone name
                <input defaultValue={zone.name} maxLength={120} name="name" required />
              </label>
              <label>
                Country code
                <input
                  defaultValue={zone.countryCode}
                  maxLength={2}
                  name="countryCode"
                  pattern="[A-Za-z]{2}"
                  required
                  title="For Nigeria, use NG."
                />
              </label>
              <label className="admin-shipping-form__wide">
                State / region values (comma-separated; leave empty for all in country)
                <input defaultValue={zone.stateCodes.join(', ')} maxLength={1000} name="stateCodes" />
              </label>
              <label className="admin-shipping-checkbox">
                <input defaultChecked={zone.isActive} name="isActive" type="checkbox" />
                Active zone
              </label>
              <button className="button button--outline" disabled={busy} aria-busy={busy} type="submit">
                Save zone
              </button>
            </form>
            <div className="admin-shipping-methods">
              {zone.methods.map((method) => (
                <form
                  className="admin-shipping-method"
                  key={method.id}
                  onSubmit={(event) => void updateMethod(event, method)}
                >
                  <p className="eyebrow">
                    {method.isActive ? 'Active delivery method' : 'Inactive method'}
                  </p>
                  <div className="admin-shipping-form">
                    <label>
                      Method name
                      <input defaultValue={method.name} maxLength={120} name="name" required />
                    </label>
                    <label>
                      Flat rate (NGN)
                      <input
                        defaultValue={formatKoboInput(method.flatRateKobo)}
                        inputMode="decimal"
                        name="flatRate"
                        required
                      />
                    </label>
                    <label>
                      Free shipping threshold (NGN, optional)
                      <input
                        defaultValue={formatKoboInput(method.freeShippingThresholdKobo)}
                        inputMode="decimal"
                        name="freeShippingThreshold"
                      />
                    </label>
                    <label>
                      Minimum days
                      <input
                        defaultValue={method.estimatedMinDays ?? ''}
                        max={365}
                        min={0}
                        name="estimatedMinDays"
                        type="number"
                      />
                    </label>
                    <label>
                      Maximum days
                      <input
                        defaultValue={method.estimatedMaxDays ?? ''}
                        max={365}
                        min={0}
                        name="estimatedMaxDays"
                        type="number"
                      />
                    </label>
                    <label className="admin-shipping-form__wide">
                      Description (optional)
                      <input
                        defaultValue={method.description ?? ''}
                        maxLength={1000}
                        name="description"
                      />
                    </label>
                    <label className="admin-shipping-checkbox">
                      <input
                        defaultChecked={method.isActive}
                        name="isActive"
                        type="checkbox"
                      />
                      Active
                    </label>
                    <button
                      className="button button--outline"
                      disabled={busy} aria-busy={busy}
                      type="submit"
                    >
                      Save method
                    </button>
                  </div>
                </form>
              ))}
            </div>
            <form
              className="admin-shipping-method admin-shipping-form"
              onSubmit={(event) => void createMethod(event, zone)}
            >
              <p className="eyebrow admin-shipping-form__wide">
                Add delivery method
              </p>
              <label>
                Method name
                <input maxLength={120} name="name" required />
              </label>
              <label>
                Flat rate (NGN)
                <input inputMode="decimal" name="flatRate" required />
              </label>
              <label>
                Free shipping threshold (NGN, optional)
                <input inputMode="decimal" name="freeShippingThreshold" />
              </label>
              <label>
                Minimum days
                <input max={365} min={0} name="estimatedMinDays" type="number" />
              </label>
              <label>
                Maximum days
                <input max={365} min={0} name="estimatedMaxDays" type="number" />
              </label>
              <label className="admin-shipping-form__wide">
                Description (optional)
                <input maxLength={1000} name="description" />
              </label>
              <label className="admin-shipping-checkbox">
                <input name="isActive" type="checkbox" />
                Activate now
              </label>
              <button className="button button--primary" disabled={busy} aria-busy={busy} type="submit">
                Add method
              </button>
            </form>
          </section>
        ))}
      </div>
      {!loading && zones.length === 0 && (
        <p className="catalog-state">
          No delivery zones are configured. Add only approved store coverage and rates.
        </p>
      )}
    </main>
  );
}
