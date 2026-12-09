import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ApiClientError, apiRequest, apiUpload } from '../../api/client';
import { LoadingSpinner } from '../../components/LoadingSpinner';

interface AdminCategory {
  id: string;
  name: string;
  slug: string;
  isPublished: boolean;
}

interface AdminMediaAsset {
  id: string;
  secureUrl: string | null;
  format: string | null;
  bytes: number | null;
  status:
    | 'UPLOADING'
    | 'ACTIVE'
    | 'REQUIRES_RECONCILIATION'
    | 'DELETE_PENDING'
    | 'DELETE_FAILED';
  lastErrorCode: string | null;
  createdAt: string;
  usageCount: number;
}

interface AdminProduct {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  brand: string | null;
  status: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
  isFeatured: boolean;
  updatedAt: string;
  priceKobo: string | null;
  images: Array<{ url: string; altText: string }>;
  variants: Array<{
    id: string;
    name: string;
    sku: string;
    priceKobo: string;
    compareAtPriceKobo: string | null;
    currency: string;
  }>;
}

interface AdminProductsResult {
  items: AdminProduct[];
  pagination: {
    page: number;
    pageSize: number;
    totalItems: number;
    totalPages: number;
  };
}

function adminErrorMessage(error: unknown) {
  return error instanceof ApiClientError
    ? error.message
    : 'We could not complete that catalog request.';
}

function nairaToKobo(value: string) {
  const match = value.trim().match(/^(\d{1,14})(?:\.(\d{1,2}))?$/);
  if (!match) {
    return null;
  }
  const amount =
    BigInt(match[1]) * 100n + BigInt((match[2] ?? '').padEnd(2, '0'));
  return amount > 0n ? amount.toString() : null;
}

function priceLabel(priceKobo: string | null) {
  if (!priceKobo) {
    return 'Price not set';
  }
  const amount = BigInt(priceKobo);
  const naira = amount / 100n;
  const kobo = amount % 100n;
  return `₦${new Intl.NumberFormat('en-NG').format(naira)}${
    kobo === 0n ? '' : `.${kobo.toString().padStart(2, '0')}`
  }`;
}

function formatKoboInput(priceKobo: string | null) {
  if (!priceKobo) {
    return '';
  }
  const amount = BigInt(priceKobo);
  const naira = amount / 100n;
  const kobo = amount % 100n;
  return kobo === 0n
    ? naira.toString()
    : `${naira}.${kobo.toString().padStart(2, '0')}`;
}

function slugify(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 200);
}

async function uploadImage(file: File, purpose: 'product' | 'category') {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('purpose', purpose);
  const result = await apiUpload<{ asset: { id: string } }>(
    '/admin/media/uploads',
    formData,
  );
  return result.asset;
}

export function AdminCatalogPage() {
  const [products, setProducts] = useState<AdminProductsResult | null>(null);
  const [categories, setCategories] = useState<AdminCategory[]>([]);
  const [mediaAssets, setMediaAssets] = useState<AdminMediaAsset[]>([]);
  const [loading, setLoading] = useState(true);
  const [accessBlocked, setAccessBlocked] = useState(false);
  const [busyProduct, setBusyProduct] = useState<string | null>(null);
  const [busyCategory, setBusyCategory] = useState(false);
  const [busyMediaAsset, setBusyMediaAsset] = useState<string | null>(null);
  const [feedback, setFeedback] = useState('');
  const [isError, setIsError] = useState(false);

  const loadCatalog = useCallback(async () => {
    setLoading(true);
    try {
      const [productResult, categoryResult, mediaResult] = await Promise.all([
        apiRequest<AdminProductsResult>('/admin/catalog/products'),
        apiRequest<{ items: AdminCategory[] }>('/admin/catalog/categories'),
        apiRequest<{ items: AdminMediaAsset[] }>('/admin/media'),
      ]);
      setProducts(productResult);
      setCategories(categoryResult.items);
      setMediaAssets(mediaResult.items);
      setIsError(false);
      setAccessBlocked(false);
    } catch (error) {
      setFeedback(adminErrorMessage(error));
      setIsError(true);
      setAccessBlocked(
        error instanceof ApiClientError &&
          (error.status === 401 || error.status === 403),
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCatalog();
  }, [loadCatalog]);

  async function submitProduct(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    const name = String(formData.get('name') ?? '').trim();
    const priceKobo = nairaToKobo(String(formData.get('priceNaira') ?? ''));
    if (!priceKobo) {
      setFeedback('Enter a valid product price in naira.');
      setIsError(true);
      return;
    }

    const categoryIds = formData
      .getAll('categoryIds')
      .map(String)
      .filter(Boolean);
    const imageFile = formData.get('imageFile');
    setBusyProduct('new');
    setFeedback('');
    setIsError(false);
    let uploadedAssetId: string | undefined;
    let productCreated = false;
    try {
      const images: Array<{
        mediaAssetId: string;
        altText: string;
        sortOrder: number;
      }> = [];
      if (imageFile instanceof File && imageFile.size > 0) {
        const asset = await uploadImage(imageFile, 'product');
        uploadedAssetId = asset.id;
        images.push({
          mediaAssetId: asset.id,
          altText: String(formData.get('imageAlt') || name).trim(),
          sortOrder: 0,
        });
      }
      await apiRequest('/admin/catalog/products', {
        method: 'POST',
        body: {
          name,
          slug: slugify(String(formData.get('slug') || name)),
          description: String(formData.get('description') ?? '').trim(),
          brand: String(formData.get('brand') ?? '').trim(),
          isFeatured: formData.get('isFeatured') === 'on',
          categoryIds,
          images,
          variants: [
            {
              name: String(formData.get('variantName') || 'Standard').trim(),
              sku: String(formData.get('sku') ?? '').trim(),
              priceKobo,
            },
          ],
        },
      });
      productCreated = true;
      form.reset();
      setFeedback(
        'Draft product created. Add inventory, then publish when ready.',
      );
      setIsError(false);
      await loadCatalog();
    } catch (error) {
      let message = adminErrorMessage(error);
      if (uploadedAssetId && !productCreated) {
        try {
          await apiRequest(`/admin/media/${encodeURIComponent(uploadedAssetId)}`, {
            method: 'DELETE',
          });
        } catch (cleanupError) {
          message += ` Image cleanup failed: ${adminErrorMessage(cleanupError)} Asset ${uploadedAssetId} may need reconciliation.`;
        }
      }
      setFeedback(message);
      setIsError(true);
    } finally {
      setBusyProduct(null);
    }
  }

  async function changeProductStatus(
    product: AdminProduct,
    action: 'publish' | 'archive',
  ) {
    if (
      action === 'archive' &&
      !window.confirm(
        `Archive "${product.name}"? It will disappear from the storefront.`,
      )
    ) {
      return;
    }

    setBusyProduct(product.id);
    setFeedback('');
    setIsError(false);
    try {
      await apiRequest(
        `/admin/catalog/products/${encodeURIComponent(product.id)}/${action}`,
        { method: 'POST' },
      );
      setFeedback(
        action === 'publish'
          ? 'Product published to the public catalog.'
          : 'Product archived and removed from the public catalog.',
      );
      await loadCatalog();
    } catch (error) {
      setFeedback(adminErrorMessage(error));
      setIsError(true);
    } finally {
      setBusyProduct(null);
    }
  }

  async function submitCategory(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    const name = String(formData.get('name') ?? '').trim();
    const imageFile = formData.get('imageFile');
    setBusyCategory(true);
    setFeedback('');
    setIsError(false);
    let uploadedAssetId: string | undefined;
    let categoryCreated = false;
    try {
      let imageAssetId: string | undefined;
      if (imageFile instanceof File && imageFile.size > 0) {
        const asset = await uploadImage(imageFile, 'category');
        uploadedAssetId = asset.id;
        imageAssetId = asset.id;
      }
      await apiRequest('/admin/catalog/categories', {
        method: 'POST',
        body: {
          name,
          slug: slugify(String(formData.get('slug') || name)).slice(0, 160),
          description: String(formData.get('description') ?? '').trim(),
          imageAssetId,
          sortOrder: 0,
        },
      });
      categoryCreated = true;
      form.reset();
      setFeedback('Draft category created. Publish it when ready.');
      await loadCatalog();
    } catch (error) {
      let message = adminErrorMessage(error);
      if (uploadedAssetId && !categoryCreated) {
        try {
          await apiRequest(`/admin/media/${encodeURIComponent(uploadedAssetId)}`, {
            method: 'DELETE',
          });
        } catch (cleanupError) {
          message += ` Image cleanup failed: ${adminErrorMessage(cleanupError)} Asset ${uploadedAssetId} may need reconciliation.`;
        }
      }
      setFeedback(message);
      setIsError(true);
    } finally {
      setBusyCategory(false);
    }
  }

  async function submitProductUpdate(
    event: FormEvent<HTMLFormElement>,
    product: AdminProduct,
  ) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    setBusyProduct(product.id);
    setFeedback('');
    setIsError(false);
    try {
      await apiRequest(
        `/admin/catalog/products/${encodeURIComponent(product.id)}`,
        {
          method: 'PATCH',
          body: {
            name: String(formData.get('name') ?? '').trim(),
            description:
              String(formData.get('description') ?? '').trim() || null,
            brand: String(formData.get('brand') ?? '').trim() || null,
            isFeatured: formData.get('isFeatured') === 'on',
          },
        },
      );
      setFeedback('Product details updated.');
      await loadCatalog();
    } catch (error) {
      setFeedback(adminErrorMessage(error));
      setIsError(true);
    } finally {
      setBusyProduct(null);
    }
  }

  async function submitVariantUpdate(
    event: FormEvent<HTMLFormElement>,
    product: AdminProduct,
    variantId: string,
  ) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const priceKobo = nairaToKobo(String(formData.get('priceNaira') ?? ''));
    const compareAtInput = String(formData.get('compareAtPriceNaira') ?? '');
    const compareAtPriceKobo = compareAtInput
      ? nairaToKobo(compareAtInput)
      : null;
    if (!priceKobo || (compareAtInput && !compareAtPriceKobo)) {
      setFeedback('Enter valid variant prices in naira.');
      setIsError(true);
      return;
    }

    setBusyProduct(product.id);
    setFeedback('');
    setIsError(false);
    try {
      await apiRequest(
        `/admin/catalog/products/${encodeURIComponent(product.id)}/variants/${encodeURIComponent(variantId)}`,
        {
          method: 'PATCH',
          body: {
            name: String(formData.get('name') ?? '').trim(),
            sku: String(formData.get('sku') ?? '').trim(),
            priceKobo,
            compareAtPriceKobo,
          },
        },
      );
      setFeedback('Product variant updated.');
      await loadCatalog();
    } catch (error) {
      setFeedback(adminErrorMessage(error));
      setIsError(true);
    } finally {
      setBusyProduct(null);
    }
  }

  async function changeCategoryStatus(
    category: AdminCategory,
    action: 'publish' | 'unpublish',
  ) {
    setBusyCategory(true);
    setFeedback('');
    setIsError(false);
    try {
      await apiRequest(
        `/admin/catalog/categories/${encodeURIComponent(category.id)}/${action}`,
        { method: 'POST' },
      );
      setFeedback(
        action === 'publish' ? 'Category published.' : 'Category unpublished.',
      );
      await loadCatalog();
    } catch (error) {
      setFeedback(adminErrorMessage(error));
      setIsError(true);
    } finally {
      setBusyCategory(false);
    }
  }

  async function deleteUnusedMediaAsset(asset: AdminMediaAsset) {
    if (
      asset.usageCount > 0 ||
      !window.confirm('Delete this unused image from Cloudinary?')
    ) {
      return;
    }

    setBusyMediaAsset(asset.id);
    setFeedback('');
    setIsError(false);
    try {
      await apiRequest(`/admin/media/${encodeURIComponent(asset.id)}`, {
        method: 'DELETE',
      });
      setFeedback('Unused image deleted from Cloudinary.');
      await loadCatalog();
    } catch (error) {
      setFeedback(adminErrorMessage(error));
      setIsError(true);
    } finally {
      setBusyMediaAsset(null);
    }
  }

  if (accessBlocked) {
    return (
      <main className="admin-catalog-page">
        <p className="eyebrow">Store administration</p>
        <h1>Catalog access required</h1>
        <p className="catalog-state catalog-state--error" role="alert">
          {feedback}
        </p>
        <Link className="button button--primary" to="/login">
          Sign in to continue
        </Link>
      </main>
    );
  }

  return (
    <main className="admin-catalog-page">
      <div className="catalog-page__heading">
        <div>
          <p className="eyebrow">Store administration</p>
          <h1>Product catalog</h1>
          <p className="catalog-page__query">
            Manage product details and publication. New products start as drafts
            with zero stock.
          </p>
        </div>
        <Link className="text-link" to="/account">
          My account
        </Link>
      </div>

      {feedback && (
        <p
          className={`auth-feedback${isError ? ' auth-feedback--error' : ''}`}
          role={isError ? 'alert' : 'status'}
        >
          {feedback}
        </p>
      )}

      <section className="admin-catalog-card">
        <p className="eyebrow">Create a product</p>
        <h2>Start with a draft</h2>
        <form className="admin-product-form" onSubmit={submitProduct}>
          <label>
            Product name
            <input autoComplete="off" maxLength={180} name="name" required />
          </label>
          <label>
            URL slug
            <input
              autoComplete="off"
              maxLength={200}
              name="slug"
              placeholder="Generated from product name"
            />
          </label>
          <label>
            Brand
            <input autoComplete="organization" maxLength={120} name="brand" />
          </label>
          <label>
            Variant name
            <input
              defaultValue="Standard"
              maxLength={120}
              name="variantName"
              required
            />
          </label>
          <label>
            SKU
            <input
              autoComplete="off"
              maxLength={100}
              name="sku"
              pattern="[A-Za-z0-9._-]+"
              required
            />
          </label>
          <label>
            Price (₦)
            <input
              inputMode="decimal"
              maxLength={17}
              name="priceNaira"
              placeholder="85000"
              required
            />
          </label>
          <label className="admin-product-form__wide">
            Description
            <textarea maxLength={20000} name="description" rows={3} />
          </label>
          <label className="admin-product-form__wide">
            Product image
            <input
              accept="image/jpeg,image/png,image/webp"
              name="imageFile"
              type="file"
            />
            <span className="field-hint">
              JPEG, PNG, or WebP; maximum size 5 MB. Images are stored in
              Cloudinary, not on the application server.
            </span>
          </label>
          <label className="admin-product-form__wide">
            Image description
            <input maxLength={240} name="imageAlt" />
          </label>
          <fieldset className="admin-category-picker admin-product-form__wide">
            <legend>Categories</legend>
            {categories.length === 0 ? (
              <p className="field-hint">
                Create a category first, or save this as an uncategorized draft.
              </p>
            ) : (
              <div>
                {categories.map((category) => (
                  <label key={category.id}>
                    <input
                      name="categoryIds"
                      type="checkbox"
                      value={category.id}
                    />
                    <span>{category.name}</span>
                    {!category.isPublished && (
                      <span className="field-hint">Draft</span>
                    )}
                  </label>
                ))}
              </div>
            )}
          </fieldset>
          <label className="admin-product-form__checkbox admin-product-form__wide">
            <input name="isFeatured" type="checkbox" />
            <span>Feature this product on the homepage</span>
          </label>
          <button
            className="button button--primary admin-product-form__wide"
            disabled={busyProduct === 'new'} aria-busy={busyProduct === 'new'}
            type="submit"
          >
            {busyProduct === 'new' ? 'Saving…' : 'Create draft product'}
          </button>
        </form>
      </section>

      <section className="admin-catalog-card">
        <p className="eyebrow">Collections</p>
        <h2>Manage categories</h2>
        <form className="admin-category-form" onSubmit={submitCategory}>
          <label>
            Category name
            <input maxLength={120} name="name" required />
          </label>
          <label>
            URL slug
            <input
              maxLength={160}
              name="slug"
              placeholder="Generated from category name"
            />
          </label>
          <label>
            Category image
            <input
              accept="image/jpeg,image/png,image/webp"
              name="imageFile"
              type="file"
            />
            <span className="field-hint">JPEG, PNG, or WebP; maximum 5 MB.</span>
          </label>
          <label className="admin-category-form__wide">
            Description
            <textarea maxLength={4000} name="description" rows={2} />
          </label>
          <button
            className="button button--outline"
            disabled={busyCategory} aria-busy={busyCategory}
            type="submit"
          >
            Create draft category
          </button>
        </form>
        {categories.length > 0 && (
          <div className="admin-category-list">
            {categories.map((category) => (
              <div className="admin-category-row" key={category.id}>
                <span>{category.name}</span>
                <span
                  className={
                    category.isPublished
                      ? 'admin-product-status admin-product-status--published'
                      : 'admin-product-status admin-product-status--draft'
                  }
                >
                  {category.isPublished ? 'published' : 'draft'}
                </span>
                <button
                  className="text-button"
                  disabled={busyCategory} aria-busy={busyCategory}
                  onClick={() =>
                    void changeCategoryStatus(
                      category,
                      category.isPublished ? 'unpublish' : 'publish',
                    )
                  }
                  type="button"
                >
                  {category.isPublished ? 'Unpublish' : 'Publish'}
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="admin-catalog-card">
        <p className="eyebrow">Cloudinary media</p>
        <h2>Uploaded images</h2>
        {mediaAssets.length === 0 ? (
          <p className="field-hint">No uploaded images yet.</p>
        ) : (
          <div className="admin-category-list">
            {mediaAssets.map((asset) => (
              <div className="admin-category-row" key={asset.id}>
                {asset.secureUrl ? (
                  <img
                    alt=""
                    className="admin-product-row__image"
                    src={asset.secureUrl}
                  />
                ) : (
                  <span className="admin-product-status admin-product-status--draft">
                    No preview
                  </span>
                )}
                <span>
                  {asset.format?.toUpperCase() ?? 'Pending'} ·{' '}
                  {asset.usageCount} use{asset.usageCount === 1 ? '' : 's'}
                </span>
                <span className="admin-product-status admin-product-status--draft">
                  {asset.status.toLowerCase().replace(/_/g, ' ')}
                </span>
                {asset.usageCount === 0 &&
                  ['ACTIVE', 'DELETE_PENDING', 'DELETE_FAILED'].includes(
                    asset.status,
                  ) && (
                    <button
                      className="text-button"
                      disabled={busyMediaAsset === asset.id} aria-busy={busyMediaAsset === asset.id}
                      onClick={() => void deleteUnusedMediaAsset(asset)}
                      type="button"
                    >
                      {asset.status === 'ACTIVE'
                        ? 'Delete unused'
                        : 'Retry cleanup'}
                    </button>
                  )}
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="admin-products-section">
        <div className="section-heading">
          <div>
            <p className="eyebrow">All products</p>
            <h2>Catalog inventory</h2>
          </div>
          <button
            className="button button--outline"
            disabled={loading}
            aria-busy={loading}
            onClick={() => void loadCatalog()}
            type="button"
          >
            Refresh
          </button>
        </div>
        {loading && <LoadingSpinner label="Loading catalog" size="compact" />}
        {!loading && isError && !products && (
          <div className="catalog-state catalog-state--error">
            {feedback}
            <p>Check that your account has catalog permissions.</p>
          </div>
        )}
        {!loading && products?.items.length === 0 && (
          <p className="catalog-state">
            No products yet. Create a draft above to start your catalog.
          </p>
        )}
        {!loading && products && products.items.length > 0 && (
          <div className="admin-products-list">
            {products.items.map((product) => (
              <article className="admin-product-row" key={product.id}>
                {product.images[0]?.url ? (
                  <img
                    alt={product.images[0].altText}
                    className="admin-product-row__image"
                    src={product.images[0].url}
                  />
                ) : (
                  <div
                    className="admin-product-row__image admin-product-row__placeholder"
                    aria-hidden="true"
                  >
                    N
                  </div>
                )}
                <div className="admin-product-row__copy">
                  <h3>{product.name}</h3>
                  <p>
                    {product.brand || 'No brand'} · {product.slug}
                  </p>
                  <p>{priceLabel(product.priceKobo)}</p>
                  <details
                    className="admin-product-edit"
                    key={`${product.id}-${product.updatedAt}`}
                  >
                    <summary>Edit product and variants</summary>
                    <form
                      className="admin-product-edit__form"
                      onSubmit={(event) =>
                        void submitProductUpdate(event, product)
                      }
                    >
                      <label>
                        Product name
                        <input
                          defaultValue={product.name}
                          maxLength={180}
                          name="name"
                          required
                        />
                      </label>
                      <label>
                        Brand
                        <input
                          defaultValue={product.brand ?? ''}
                          maxLength={120}
                          name="brand"
                        />
                      </label>
                      <label className="admin-product-edit__wide">
                        Description
                        <textarea
                          defaultValue={product.description ?? ''}
                          maxLength={20000}
                          name="description"
                          rows={3}
                        />
                      </label>
                      <label className="admin-product-edit__checkbox">
                        <input
                          defaultChecked={product.isFeatured}
                          name="isFeatured"
                          type="checkbox"
                        />
                        <span>Feature on homepage</span>
                      </label>
                      <button
                        className="button button--outline"
                        disabled={busyProduct === product.id} aria-busy={busyProduct === product.id}
                        type="submit"
                      >
                        Save product details
                      </button>
                    </form>
                    {product.variants.map((variant) => (
                      <form
                        className="admin-variant-edit"
                        key={variant.id}
                        onSubmit={(event) =>
                          void submitVariantUpdate(event, product, variant.id)
                        }
                      >
                        <p>
                          Variant · {variant.sku} · {variant.currency}
                        </p>
                        <label>
                          Variant name
                          <input
                            defaultValue={variant.name}
                            maxLength={120}
                            name="name"
                            required
                          />
                        </label>
                        <label>
                          SKU
                          <input
                            defaultValue={variant.sku}
                            maxLength={100}
                            name="sku"
                            pattern="[A-Za-z0-9._-]+"
                            required
                          />
                        </label>
                        <label>
                          Price (₦)
                          <input
                            defaultValue={formatKoboInput(variant.priceKobo)}
                            inputMode="decimal"
                            name="priceNaira"
                            required
                          />
                        </label>
                        <label>
                          Compare-at price (₦)
                          <input
                            defaultValue={formatKoboInput(
                              variant.compareAtPriceKobo,
                            )}
                            inputMode="decimal"
                            name="compareAtPriceNaira"
                          />
                        </label>
                        <button
                          className="button button--outline admin-variant-edit__submit"
                          disabled={busyProduct === product.id} aria-busy={busyProduct === product.id}
                          type="submit"
                        >
                          Save variant
                        </button>
                      </form>
                    ))}
                    {product.variants.length === 0 && (
                      <p className="field-hint">
                        No active variant is available to edit.
                      </p>
                    )}
                  </details>
                </div>
                <span
                  className={`admin-product-status admin-product-status--${product.status.toLowerCase()}`}
                >
                  {product.status.toLowerCase()}
                </span>
                <div className="admin-product-row__actions">
                  {product.status !== 'PUBLISHED' && (
                    <button
                      className="text-button"
                      disabled={busyProduct === product.id} aria-busy={busyProduct === product.id}
                      onClick={() =>
                        void changeProductStatus(product, 'publish')
                      }
                      type="button"
                    >
                      Publish
                    </button>
                  )}
                  {product.status !== 'ARCHIVED' && (
                    <button
                      className="text-button text-button--muted"
                      disabled={busyProduct === product.id} aria-busy={busyProduct === product.id}
                      onClick={() =>
                        void changeProductStatus(product, 'archive')
                      }
                      type="button"
                    >
                      Archive
                    </button>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
