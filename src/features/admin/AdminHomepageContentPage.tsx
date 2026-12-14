import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { ApiClientError, apiRequest, apiUpload } from '../../api/client.ts';
import { LoadingSpinner } from '../../components/LoadingSpinner';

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

type SectionConfig = {
  label: string;
  description: string;
  image?: boolean;
  primaryCta?: boolean;
  secondaryCta?: boolean;
  items?: boolean;
};

const sectionConfigs: Record<string, SectionConfig> = {
  hero: {
    label: 'Hero banner',
    description:
      'Main homepage introduction with optional image and two actions.',
    image: true,
    primaryCta: true,
    secondaryCta: true,
  },
  trust: {
    label: 'Trust and service information',
    description:
      'A short service introduction and up to eight trust statements.',
    items: true,
  },
  'featured-categories': {
    label: 'Category section heading',
    description:
      'Heading above the published category tiles. Manage the tiles under Products & media.',
  },
  'featured-products': {
    label: 'Featured products heading',
    description: 'Heading above products marked Featured in Products & media.',
  },
  'campaign-primary': {
    label: 'First campaign panel',
    description: 'First promotional panel. Keep claims and offers accurate.',
    image: true,
    primaryCta: true,
  },
  'campaign-secondary': {
    label: 'Second campaign panel',
    description:
      'Second promotional panel. It displays beside the first panel.',
    image: true,
    primaryCta: true,
  },
  'best-sellers': {
    label: 'Best sellers heading',
    description:
      'Heading above sales-ranked products. It may be empty until orders are completed.',
  },
  'new-arrivals': {
    label: 'New arrivals heading',
    description: 'Heading above the newest published products.',
  },
  testimonials: {
    label: 'Customer reviews heading',
    description:
      'Heading above approved customer reviews. Reviews themselves are managed under Review moderation.',
  },
  newsletter: {
    label: 'Newsletter signup',
    description:
      'Newsletter heading and explanation. Signup fields and consent text are part of the form.',
  },
};
const defaultPositions: Record<string, number> = {
  hero: 0,
  trust: 10,
  'featured-categories': 20,
  'featured-products': 30,
  'campaign-primary': 40,
  'campaign-secondary': 40,
  'best-sellers': 50,
  'new-arrivals': 60,
  testimonials: 70,
  newsletter: 80,
};

function message(error: unknown) {
  if (!(error instanceof ApiClientError)) {
    return 'The request could not be completed.';
  }
  const requestId = error.requestId ? ` Request ID: ${error.requestId}.` : '';
  return `${error.message} (HTTP ${error.status}, ${error.code}).${requestId}`;
}

function Field({
  label,
  name,
  value,
  maxLength,
  placeholder,
}: {
  label: string;
  name: string;
  value: string;
  maxLength: number;
  placeholder?: string;
}) {
  return (
    <label>
      {label}
      <input
        defaultValue={value}
        maxLength={maxLength}
        name={name}
        placeholder={placeholder}
      />
    </label>
  );
}

export function AdminHomepageContentPage() {
  const [items, setItems] = useState<HomepageSection[]>([]);
  const [mediaAssets, setMediaAssets] = useState<HomepageMediaAsset[]>([]);
  const [editing, setEditing] = useState<HomepageSection | null>(null);
  const [newKey, setNewKey] = useState('hero');
  const [selectedImageId, setSelectedImageId] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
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
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const activeKey = editing?.key ?? newKey;
  const config = sectionConfigs[activeKey];
  const existingKeys = new Set(items.map((item) => item.key));
  const availableKeys = Object.keys(sectionConfigs).filter(
    (key) => !existingKeys.has(key),
  );

  useEffect(() => {
    if (!editing && existingKeys.has(newKey) && availableKeys[0]) {
      setNewKey(availableKeys[0]);
    }
  }, [availableKeys, editing, existingKeys, newKey]);

  function startNew() {
    const firstAvailable = Object.keys(sectionConfigs).find(
      (key) => !existingKeys.has(key),
    );
    if (!firstAvailable) {
      setError(
        'All supported homepage sections have already been created. Edit an existing section instead.',
      );
      return;
    }
    setEditing(null);
    setNewKey(firstAvailable);
    setSelectedImageId('');
    setError('');
    setSuccess('');
  }

  function editSection(item: HomepageSection) {
    setEditing(item);
    setNewKey(item.key);
    setSelectedImageId(item.imageMediaAssetId ?? '');
    setError('');
    setSuccess('');
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!config) return;
    const data = new FormData(event.currentTarget);
    const key = activeKey;
    const payload = {
      title: String(data.get('title') ?? '').trim(),
      eyebrow: String(data.get('eyebrow') ?? '').trim(),
      body: String(data.get('body') ?? '').trim(),
      imageMediaAssetId: config.image ? selectedImageId || null : null,
      imageAlt: config.image ? String(data.get('imageAlt') ?? '').trim() : '',
      ctaLabel: config.primaryCta
        ? String(data.get('ctaLabel') ?? '').trim()
        : '',
      ctaHref: config.primaryCta
        ? String(data.get('ctaHref') ?? '').trim()
        : '',
      secondaryCtaLabel: config.secondaryCta
        ? String(data.get('secondaryCtaLabel') ?? '').trim()
        : '',
      secondaryCtaHref: config.secondaryCta
        ? String(data.get('secondaryCtaHref') ?? '').trim()
        : '',
      items: config.items
        ? String(data.get('items') ?? '')
            .split('\n')
            .map((item) => item.trim())
            .filter(Boolean)
            .slice(0, 8)
        : [],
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
    setSuccess('Uploading image to Cloudinary…');
    try {
      const purpose =
        activeKey === 'hero'
          ? 'hero'
          : activeKey.startsWith('campaign-')
            ? 'campaign'
            : 'homepage';
      const formData = new FormData();
      formData.append('file', file);
      formData.append('purpose', purpose);
      const result = await apiUpload<{ asset: { id: string } }>(
        '/admin/media/uploads',
        formData,
      );
      setSelectedImageId(result.asset.id);
      await load();
      setSuccess(
        'Image uploaded. Save this section to use it on the homepage.',
      );
    } catch (reason) {
      setSuccess('');
      setError(message(reason));
    } finally {
      setBusy(false);
    }
  }

  const selectedImage = mediaAssets.find(
    (asset) => asset.id === selectedImageId,
  );

  return (
    <section className="admin-page">
      <div className="dashboard-page-heading">
        <div>
          <p className="eyebrow">Storefront content</p>
          <h1>Homepage sections</h1>
          <p>
            Each section has its own fields. Images are stored in Cloudinary.
          </p>
        </div>
        <button
          className="button button--outline"
          disabled={availableKeys.length === 0}
          onClick={startNew}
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
      {loading ? <LoadingSpinner label="Loading homepage content" /> : (
      <div className="admin-grid admin-grid--wide-left">
        <section className="dashboard-panel">
          <h2>Sections</h2>
          {items.map((item) => (
            <article className="role-card" key={item.id}>
              <div className="role-card__heading">
                <strong>{sectionConfigs[item.key]?.label ?? item.title}</strong>
                <span>
                  {item.isPublished ? 'Published' : 'Draft'} · position{' '}
                  {item.position}
                </span>
              </div>
              <p className="dashboard-muted">{item.key}</p>
              <p>{item.title}</p>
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
          {!items.length && !error && (
            <p className="dashboard-empty">
              No homepage sections configured yet.
            </p>
          )}
        </section>

        <form
          className="dashboard-panel dashboard-form"
          key={`${editing?.id ?? 'new'}-${activeKey}`}
          onSubmit={(event) => void save(event)}
        >
          <h2>
            {editing ? `Edit ${config?.label ?? 'section'}` : 'Create section'}
          </h2>
          {editing ? (
            <p className="field-hint">{config?.description}</p>
          ) : (
            <label>
              Section type
              <select
                onChange={(event) => setNewKey(event.target.value)}
                value={newKey}
              >
                {availableKeys.map((key) => (
                  <option key={key} value={key}>
                    {sectionConfigs[key].label}
                  </option>
                ))}
              </select>
              <span className="field-hint">{config?.description}</span>
            </label>
          )}

          <Field
            label="Heading"
            name="title"
            value={editing?.title ?? ''}
            maxLength={180}
          />
          {activeKey !== 'newsletter' && (
            <Field
              label="Eyebrow"
              name="eyebrow"
              value={editing?.eyebrow ?? ''}
              maxLength={100}
              placeholder="Short uppercase label above the heading"
            />
          )}
          <label>
            Text
            <textarea
              defaultValue={editing?.body ?? ''}
              maxLength={4000}
              name="body"
              rows={4}
            />
          </label>

          {config?.image && (
            <>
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
                  disabled={busy} aria-busy={busy}
                  onChange={(event) => {
                    const file = event.currentTarget.files?.[0];
                    if (file) void uploadHomepageImage(file);
                    event.currentTarget.value = '';
                  }}
                  type="file"
                />
                <span className="field-hint">
                  JPEG, PNG, or WebP up to 5 MB. If upload fails, keep the HTTP
                  status, error code, and request ID for support.
                </span>
              </label>
              {selectedImage?.secureUrl && (
                <img
                  className="admin-homepage-image-preview"
                  src={selectedImage.secureUrl}
                  alt="Selected Cloudinary upload preview"
                />
              )}
              <Field
                label="Image alt text"
                name="imageAlt"
                value={editing?.imageAlt ?? ''}
                maxLength={240}
                placeholder="Describe the image for accessibility"
              />
            </>
          )}

          {config?.primaryCta && (
            <div className="admin-form-grid">
              <Field
                label="Primary button label"
                name="ctaLabel"
                value={editing?.ctaLabel ?? ''}
                maxLength={80}
              />
              <Field
                label="Primary link"
                name="ctaHref"
                value={editing?.ctaHref ?? ''}
                maxLength={500}
                placeholder="/shop"
              />
            </div>
          )}
          {config?.secondaryCta && (
            <div className="admin-form-grid">
              <Field
                label="Secondary button label"
                name="secondaryCtaLabel"
                value={editing?.secondaryCtaLabel ?? ''}
                maxLength={80}
              />
              <Field
                label="Secondary link"
                name="secondaryCtaHref"
                value={editing?.secondaryCtaHref ?? ''}
                maxLength={500}
                placeholder="/shop?sort=newest"
              />
            </div>
          )}
          {config?.items && (
            <label>
              Trust and service items (one per line, up to 8)
              <textarea
                defaultValue={editing?.items.join('\n') ?? ''}
                maxLength={1600}
                name="items"
                rows={4}
              />
            </label>
          )}

          <label>
            Display position
            <input
              defaultValue={editing?.position ?? defaultPositions[activeKey]}
              max={1000}
              min={0}
              name="position"
              required
              type="number"
            />
          </label>
          <label className="checkbox-line">
            <input
              defaultChecked={editing?.isPublished ?? true}
              name="isPublished"
              type="checkbox"
            />
            Publish on storefront
          </label>
          <button
            className="button button--primary"
            disabled={busy || (!editing && availableKeys.length === 0)}
            aria-busy={busy}
            type="submit"
          >
            {busy ? 'Please wait…' : 'Save section'}
          </button>
          {editing && availableKeys.length > 0 && (
            <button
              className="button button--outline"
              onClick={startNew}
              type="button"
            >
              Create another section
            </button>
          )}
        </form>
      </div>
      )}
    </section>
  );
}
