import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import {
  Link,
  useNavigate,
  useParams,
  useSearchParams,
} from 'react-router-dom';
import type {
  CatalogCategory,
  CatalogProduct,
  CatalogProductPage,
  CustomerCart,
} from '../../api/contracts.ts';
import { ApiClientError, apiRequest } from '../../api/client';
import { LoadingSpinner } from '../../components/LoadingSpinner';

export type Resource<T> =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'success'; data: T };

interface CartPricingQuote {
  currency: 'NGN';
  subtotalKobo: string;
  discountKobo: string;
  shippingKobo: string | null;
  taxKobo: string | null;
  totalKobo: string | null;
  checkoutAvailable: boolean;
  blockers: string[];
  coupon: { id: string; code: string; discountKobo: string } | null;
  shippingOptions: Array<{
    id: string;
    name: string;
    description: string | null;
    feeKobo: string;
    estimatedMinDays: number | null;
    estimatedMaxDays: number | null;
  }>;
}

export function useResource<T>(path: string): Resource<T> {
  const [resource, setResource] = useState<Resource<T>>({ status: 'loading' });

  useEffect(() => {
    let active = true;
    setResource({ status: 'loading' });
    apiRequest<T>(path)
      .then((data) => {
        if (active) {
          setResource({ status: 'success', data });
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setResource({
            status: 'error',
            message:
              error instanceof ApiClientError && error.status < 500
                ? error.message
                : 'We could not load the catalog. Please try again.',
          });
        }
      });

    return () => {
      active = false;
    };
  }, [path]);

  return resource;
}

function formatPrice(priceKobo: string) {
  const amount = BigInt(priceKobo);
  const naira = amount / 100n;
  const kobo = amount % 100n;
  const formattedNaira = new Intl.NumberFormat('en-NG').format(naira);
  return `₦${formattedNaira}${kobo === 0n ? '' : `.${kobo.toString().padStart(2, '0')}`}`;
}

function formatPriceInput(priceKobo: string | null) {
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

function priceInputToKobo(value: string) {
  if (!value.trim()) {
    return '';
  }
  const match = value.trim().match(/^(\d+)(?:\.(\d{1,2}))?$/);
  if (!match) {
    return null;
  }
  const wholeNaira = BigInt(match[1]);
  const fractionalKobo = BigInt((match[2] ?? '').padEnd(2, '0'));
  return (wholeNaira * 100n + fractionalKobo).toString();
}

function ProductCard({
  product,
}: {
  product: CatalogProductPage['items'][number];
}) {
  return (
    <article className="product-card">
      <Link
        className="product-card__image-link"
        to={`/products/${encodeURIComponent(product.slug)}`}
      >
        {product.imageUrl ? (
          <img
            alt={product.imageAlt ?? product.name}
            className="product-card__image"
            loading="lazy"
            src={product.imageUrl}
          />
        ) : (
          <span aria-hidden="true" className="product-card__image-placeholder">
            N
          </span>
        )}
        {!product.inStock && (
          <span className="product-card__badge">Currently unavailable</span>
        )}
      </Link>
      <div className="product-card__details">
        {product.brand && (
          <p className="product-card__brand">{product.brand}</p>
        )}
        <Link
          className="product-card__name"
          to={`/products/${encodeURIComponent(product.slug)}`}
        >
          {product.name}
        </Link>
        <p className="product-card__price">{formatPrice(product.priceKobo)}</p>
      </div>
    </article>
  );
}

export function CatalogState({
  resource,
  emptyTitle,
  emptyAction,
}: {
  resource: Resource<CatalogProductPage>;
  emptyTitle: string;
  emptyAction?: { label: string; href: string };
}) {
  if (resource.status === 'loading') {
    return (
      <LoadingSpinner label="Loading products" />
    );
  }
  if (resource.status === 'error') {
    return (
      <p className="catalog-state catalog-state--error" role="alert">
        {resource.message}
      </p>
    );
  }
  if (resource.data.items.length === 0) {
    return (
      <div className="catalog-state">
        <p>{emptyTitle}</p>
        {emptyAction && (
          <Link className="button button--outline" to={emptyAction.href}>
            {emptyAction.label}
          </Link>
        )}
      </div>
    );
  }
  return (
    <div className="product-grid">
      {resource.data.items.map((product) => (
        <ProductCard key={product.slug} product={product} />
      ))}
    </div>
  );
}

export function CategorySection() {
  const resource = useResource<{ items: CatalogCategory[] }>('/categories');
  const carouselRef = useRef<HTMLDivElement>(null);
  const [activeCategoryIndex, setActiveCategoryIndex] = useState(0);
  const categoryCount = resource.status === 'success' ? resource.data.items.length : 0;

  useEffect(() => {
    const carousel = carouselRef.current;
    if (!carousel) return;

    function updateActiveCategory() {
      const element = carouselRef.current;
      if (!element) return;
      const cards = Array.from(element.children);
      if (cards.length === 0) return;

      if (element.scrollLeft + element.clientWidth >= element.scrollWidth - 2) {
        setActiveCategoryIndex(cards.length - 1);
        return;
      }

      const current = cards.reduce(
        (closest, card, index) => {
          const left = card.getBoundingClientRect().left - element.getBoundingClientRect().left + element.scrollLeft;
          const distance = Math.abs(left - element.scrollLeft);
          return distance < closest.distance ? { index, distance } : closest;
        },
        { index: 0, distance: Number.POSITIVE_INFINITY },
      );
      setActiveCategoryIndex(current.index);
    }

    carousel.addEventListener('scroll', updateActiveCategory, { passive: true });
    updateActiveCategory();
    return () => carousel.removeEventListener('scroll', updateActiveCategory);
  }, [categoryCount]);

  function scrollToCategory(index: number) {
    const carousel = carouselRef.current;
    const card = carousel?.children.item(index);
    if (!carousel || !(card instanceof HTMLElement)) return;
    const left = card.getBoundingClientRect().left - carousel.getBoundingClientRect().left + carousel.scrollLeft;
    carousel.scrollTo({ left, behavior: 'smooth' });
    setActiveCategoryIndex(index);
  }

  if (resource.status === 'loading') {
    return (
      <LoadingSpinner label="Loading collections" />
    );
  }
  if (resource.status === 'error') {
    return (
      <p className="catalog-state catalog-state--error" role="alert">
        {resource.message}
      </p>
    );
  }
  if (resource.data.items.length === 0) {
    return <p className="catalog-state">No collections have been published yet.</p>;
  }

  return (
    <div className="category-carousel">
      <div
        ref={carouselRef}
        className="category-grid"
        role="region"
        aria-label="Shop by category. Scroll horizontally to see more categories."
        tabIndex={0}
      >
        {resource.data.items.map((category, index) => (
          <Link
            className={`category-card category-card--${(index % 4) + 1}`}
            key={category.slug}
            to={`/shop?category=${encodeURIComponent(category.slug)}`}
          >
            {category.imageUrl ? (
              <img
                alt=""
                className="category-card__image"
                loading="lazy"
                src={category.imageUrl}
              />
            ) : (
              <span
                aria-hidden="true"
                className="category-card__image-placeholder"
              >
                {category.name.slice(0, 1)}
              </span>
            )}
            <span className="category-card__label">
              <span>{category.name}</span>
            </span>
          </Link>
        ))}
      </div>
      {resource.data.items.length > 1 && (
        <div className="category-carousel__pagination" role="group" aria-label="Choose a category">
          {resource.data.items.map((category, index) => (
            <button
              aria-label={`Show ${category.name}`}
              aria-current={activeCategoryIndex === index ? 'step' : undefined}
              className="category-carousel__dot"
              key={category.slug}
              onClick={() => scrollToCategory(index)}
              type="button"
            />
          ))}
        </div>
      )}
    </div>
  );
}

export function ShopPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const sortMode = searchParams.get('sort');
  const collectionMode =
    sortMode === 'best_selling'
      ? 'best-sellers'
      : sortMode === 'newest'
        ? 'new-arrivals'
        : 'all-products';
  const query = searchParams.toString();
  const page = Number(searchParams.get('page') ?? '1');
  const minimumPriceParam = searchParams.get('minPriceKobo');
  const maximumPriceParam = searchParams.get('maxPriceKobo');
  const brandParam = searchParams.get('brand') ?? '';
  const categories = useResource<{ items: CatalogCategory[] }>('/categories');
  const [minimumPrice, setMinimumPrice] = useState(() =>
    formatPriceInput(minimumPriceParam),
  );
  const [maximumPrice, setMaximumPrice] = useState(() =>
    formatPriceInput(maximumPriceParam),
  );
  const [brand, setBrand] = useState(brandParam);
  const [filterError, setFilterError] = useState('');
  const resource = useResource<CatalogProductPage>(
    `/products${query ? `?${query}` : ''}`,
  );

  useEffect(() => {
    setMinimumPrice(formatPriceInput(minimumPriceParam));
    setMaximumPrice(formatPriceInput(maximumPriceParam));
    setBrand(brandParam);
  }, [brandParam, maximumPriceParam, minimumPriceParam]);

  function updateSearchParam(key: string, value: string) {
    const next = new URLSearchParams(searchParams);
    if (value) {
      next.set(key, value);
    } else {
      next.delete(key);
    }
    if (key !== 'page') {
      next.delete('page');
    }
    setSearchParams(next);
  }

  function submitFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const minKobo = priceInputToKobo(minimumPrice);
    const maxKobo = priceInputToKobo(maximumPrice);
    if (minKobo === null || maxKobo === null) {
      setFilterError('Enter prices using up to two decimal places.');
      return;
    }
    if (minKobo && maxKobo && BigInt(minKobo) > BigInt(maxKobo)) {
      setFilterError('Maximum price must be greater than or equal to minimum.');
      return;
    }

    const next = new URLSearchParams(searchParams);
    for (const [key, value] of [
      ['minPriceKobo', minKobo],
      ['maxPriceKobo', maxKobo],
      ['brand', brand.trim()],
    ]) {
      if (value) {
        next.set(key, value);
      } else {
        next.delete(key);
      }
    }
    next.delete('page');
    setFilterError('');
    setSearchParams(next);
  }

  return (
    <main className={`catalog-page catalog-page--${collectionMode}`}>
      <div className="catalog-page__heading">
        <div>
          <p className="eyebrow">
            {collectionMode === 'best-sellers'
              ? 'Customer favourites'
              : collectionMode === 'new-arrivals'
                ? 'Just added to the store'
                : 'Browse the collection'}
          </p>
          <h1>
            {searchParams.get('q')
              ? 'Search results'
              : collectionMode === 'best-sellers'
                ? 'Best sellers'
                : collectionMode === 'new-arrivals'
                  ? 'New arrivals'
                  : 'Products'}
          </h1>
          {!searchParams.get('q') && (
            <p className="catalog-page__intro">
              {collectionMode === 'best-sellers'
                ? 'Explore products ranked by completed customer orders.'
                : collectionMode === 'new-arrivals'
                  ? 'See the latest products added to the collection.'
                  : 'Find something useful for your home, work, and everyday life.'}
            </p>
          )}
          {searchParams.get('q') && (
            <p className="catalog-page__query">
              Results for “{searchParams.get('q')}”
            </p>
          )}
        </div>
        <label className="sort-control">
          <span>Sort by</span>
          <select
            onChange={(event) => updateSearchParam('sort', event.target.value)}
            value={sortMode ?? 'newest'}
          >
            <option value="best_selling">Best selling</option>
            <option value="newest">Newest</option>
            <option value="price_asc">Price: low to high</option>
            <option value="price_desc">Price: high to low</option>
            <option value="name_asc">Name: A to Z</option>
          </select>
        </label>
      </div>
      <form className="catalog-filters" onSubmit={submitFilters}>
        <label>
          <span>Collection</span>
          <select
            onChange={(event) =>
              updateSearchParam('category', event.target.value)
            }
            value={searchParams.get('category') ?? ''}
          >
            <option value="">All collections</option>
            {categories.status === 'success' &&
              categories.data.items.map((category) => (
                <option key={category.slug} value={category.slug}>
                  {category.name}
                </option>
              ))}
          </select>
        </label>
        <label>
          <span>Brand</span>
          <input
            autoComplete="off"
            onChange={(event) => setBrand(event.target.value)}
            placeholder="Any brand"
            type="text"
            value={brand}
          />
        </label>
        <label>
          <span>Min price (₦)</span>
          <input
            inputMode="decimal"
            onChange={(event) => setMinimumPrice(event.target.value)}
            placeholder="0"
            type="text"
            value={minimumPrice}
          />
        </label>
        <label>
          <span>Max price (₦)</span>
          <input
            inputMode="decimal"
            onChange={(event) => setMaximumPrice(event.target.value)}
            placeholder="Any"
            type="text"
            value={maximumPrice}
          />
        </label>
        <button className="button button--outline" type="submit">
          Apply filters
        </button>
      </form>
      {filterError && (
        <p className="filter-error" role="alert">
          {filterError}
        </p>
      )}
      {resource.status === 'success' && (
        <p className="catalog-page__result-count" aria-live="polite">
          {resource.data.pagination.totalItems === 1
            ? '1 product'
            : `${resource.data.pagination.totalItems} products`}
        </p>
      )}
      <CatalogState
        emptyTitle={
          collectionMode === 'best-sellers'
            ? 'Best sellers will appear here as completed orders build sales rankings. Explore all products in the meantime.'
            : collectionMode === 'new-arrivals'
              ? 'There are no new arrivals to show right now. Check back soon or browse all products.'
              : 'No products match this collection yet.'
        }
        emptyAction={
          collectionMode === 'best-sellers' ||
          collectionMode === 'new-arrivals'
            ? { label: 'Browse all products', href: '/shop' }
            : undefined
        }
        resource={resource}
      />
      {resource.status === 'success' &&
        resource.data.pagination.totalPages > 1 && (
          <nav className="pagination" aria-label="Product pages">
            <button
              className="button button--outline"
              disabled={page <= 1}
              onClick={() => updateSearchParam('page', String(page - 1))}
              type="button"
            >
              Previous
            </button>
            <span>
              Page {resource.data.pagination.page} of{' '}
              {resource.data.pagination.totalPages}
            </span>
            <button
              className="button button--outline"
              disabled={page >= resource.data.pagination.totalPages}
              onClick={() => updateSearchParam('page', String(page + 1))}
              type="button"
            >
              Next
            </button>
          </nav>
        )}
    </main>
  );
}

export function ProductPage() {
  const { slug = '' } = useParams();
  const resource = useResource<{ product: CatalogProduct }>(
    `/products/${encodeURIComponent(slug)}`,
  );
  const [selectedVariantId, setSelectedVariantId] = useState('');
  const [cartBusy, setCartBusy] = useState(false);
  const [cartFeedback, setCartFeedback] = useState('');
  const [wishlistBusy, setWishlistBusy] = useState(false);
  const [wishlistFeedback, setWishlistFeedback] = useState('');

  if (resource.status === 'loading') {
    return (
      <LoadingSpinner label="Loading product" size="page" />
    );
  }
  if (resource.status === 'error') {
    return (
      <main className="catalog-state catalog-state--error" role="alert">
        {resource.message}
      </main>
    );
  }

  const { product } = resource.data;
  const selectedVariant =
    product.variants.find((variant) => variant.id === selectedVariantId) ??
    product.variants[0];

  async function addSelectedVariantToCart() {
    setCartBusy(true);
    setCartFeedback('');
    try {
      const result = await apiRequest<{ cart: CustomerCart }>('/cart/items', {
        method: 'POST',
        body: { variantId: selectedVariant.id, quantity: 1 },
      });
      window.dispatchEvent(new CustomEvent('cart:updated', { detail: result.cart }));
      window.dispatchEvent(new Event('cart:added'));
      setCartFeedback('Added to your shopping bag.');
    } catch (error) {
      setCartFeedback(
        error instanceof ApiClientError && error.status === 401
          ? 'Sign in to add products to your shopping bag.'
          : error instanceof ApiClientError
            ? error.message
            : 'We could not update your shopping bag. Please try again.',
      );
    } finally {
      setCartBusy(false);
    }
  }

  async function saveSelectedVariant() {
    setWishlistBusy(true);
    setWishlistFeedback('');
    try {
      await apiRequest('/account/wishlist', {
        method: 'POST',
        body: { variantId: selectedVariant.id },
      });
      setWishlistFeedback('Saved to your wishlist.');
    } catch (error) {
      setWishlistFeedback(
        error instanceof ApiClientError && error.status === 401
          ? 'Sign in to save this product.'
          : error instanceof ApiClientError
            ? error.message
            : 'We could not update your wishlist. Please try again.',
      );
    } finally {
      setWishlistBusy(false);
    }
  }

  return (
    <main className="product-page">
      <nav className="breadcrumbs" aria-label="Breadcrumb">
        <Link to="/">Home</Link>
        <span aria-hidden="true">/</span>
        <Link to="/shop">Shop</Link>
        <span aria-hidden="true">/</span>
        <span>{product.name}</span>
      </nav>
      <div className="product-detail">
        <div
          className={`product-detail__gallery${product.images.length <= 1 ? ' product-detail__gallery--single' : ''}`}
        >
          {product.images.length > 0 ? (
            product.images.map((image) => (
              <img
                alt={image.altText}
                className="product-detail__image"
                key={image.url}
                src={image.url}
              />
            ))
          ) : (
            <div
              className="product-detail__image-placeholder"
              aria-hidden="true"
            >
              N
            </div>
          )}
        </div>
        <div className="product-detail__copy">
          {product.brand && <p className="eyebrow">{product.brand}</p>}
          <h1>{product.name}</h1>
          <p className="product-detail__price">
            {formatPrice(selectedVariant.priceKobo)}
          </p>
          {product.description && (
            <p className="product-detail__description">{product.description}</p>
          )}
          {product.variants.length > 1 && (
            <fieldset className="variant-picker">
              <legend>Choose an option</legend>
              {product.variants.map((variant) => (
                <label key={variant.id}>
                  <input
                    checked={selectedVariant.id === variant.id}
                    name="product-variant"
                    onChange={() => setSelectedVariantId(variant.id)}
                    type="radio"
                  />
                  <span>{variant.name}</span>
                  {!variant.inStock && (
                    <span className="variant-picker__unavailable">
                      Out of stock
                    </span>
                  )}
                </label>
              ))}
            </fieldset>
          )}
          <p
            className={
              selectedVariant.inStock
                ? 'stock-message'
                : 'stock-message stock-message--unavailable'
            }
          >
            {selectedVariant.inStock ? 'Available' : 'Currently unavailable'}
          </p>
          <button
            className="button button--primary"
            disabled={!selectedVariant.inStock || cartBusy}
            aria-busy={cartBusy}
            onClick={() => void addSelectedVariantToCart()}
            type="button"
          >
            {cartBusy ? 'Adding…' : 'Add to bag'}
          </button>
          <button
            className="button button--outline product-wishlist-button"
            disabled={wishlistBusy}
            aria-busy={wishlistBusy}
            onClick={() => void saveSelectedVariant()}
            type="button"
          >
            {wishlistBusy ? 'Saving…' : 'Save to wishlist'}
          </button>
          {cartFeedback && (
            <p className="cart-feedback" role="status">
              {cartFeedback}
              {cartFeedback.startsWith('Added') && (
                <>
                  {' '}
                  <Link to="/cart">View bag</Link>
                </>
              )}
              {cartFeedback.startsWith('Sign in') && (
                <>
                  {' '}
                  <Link to="/login">Sign in</Link>
                </>
              )}
            </p>
          )}
          {wishlistFeedback && (
            <p className="cart-feedback" role="status">
              {wishlistFeedback}
              {wishlistFeedback.startsWith('Saved') && (
                <>
                  {' '}
                  <Link to="/account/wishlist">View wishlist</Link>
                </>
              )}
              {wishlistFeedback.startsWith('Sign in') && (
                <>
                  {' '}
                  <Link to="/login">Sign in</Link>
                </>
              )}
            </p>
          )}
          <p className="product-detail__note">
            Adding a product does not reserve stock. Availability and totals are
            checked again before checkout.
          </p>
        </div>
      </div>
    </main>
  );
}

export function CartPage() {
  const navigate = useNavigate();
  const [refresh, setRefresh] = useState(0);
  const [busyVariant, setBusyVariant] = useState<string | null>(null);
  const [feedback, setFeedback] = useState('');
  const [quote, setQuote] = useState<CartPricingQuote | null>(null);
  const [quoteError, setQuoteError] = useState('');
  const [quoteBusy, setQuoteBusy] = useState(false);
  const [selectedShippingMethodId, setSelectedShippingMethodId] = useState('');
  const quoteRequestId = useRef(0);
  const resource = useResource<{ cart: CustomerCart }>(
    `/cart?refresh=${refresh}`,
  );

  function invalidateQuote() {
    quoteRequestId.current += 1;
    setQuote(null);
    setQuoteError('');
    setQuoteBusy(false);
    setSelectedShippingMethodId('');
  }

  async function updateQuantity(variantId: string, quantity: number) {
    setBusyVariant(variantId);
    setFeedback('');
    try {
      const result = await apiRequest<{ cart: CustomerCart }>(
        `/cart/items/${encodeURIComponent(variantId)}`,
        { method: 'PATCH', body: { quantity } },
      );
      window.dispatchEvent(new CustomEvent('cart:updated', { detail: result.cart }));
      invalidateQuote();
      setRefresh((value) => value + 1);
    } catch (error) {
      setFeedback(
        error instanceof ApiClientError
          ? error.message
          : 'We could not update your cart. Please try again.',
      );
    } finally {
      setBusyVariant(null);
    }
  }

  async function removeItem(variantId: string) {
    setBusyVariant(variantId);
    setFeedback('');
    try {
      await apiRequest<void>(`/cart/items/${encodeURIComponent(variantId)}`, {
        method: 'DELETE',
      });
      const result = await apiRequest<{ cart: CustomerCart }>('/cart');
      window.dispatchEvent(new CustomEvent('cart:updated', { detail: result.cart }));
      invalidateQuote();
      setRefresh((value) => value + 1);
    } catch (error) {
      setFeedback(
        error instanceof ApiClientError
          ? error.message
          : 'We could not update your cart. Please try again.',
      );
    } finally {
      setBusyVariant(null);
    }
  }

  async function requestQuote(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const requestId = quoteRequestId.current + 1;
    quoteRequestId.current = requestId;
    setQuoteBusy(true);
    setQuoteError('');
    try {
      const result = await apiRequest<{ quote: CartPricingQuote }>(
        '/pricing/quote',
        {
          method: 'POST',
          body: {
            countryCode: String(formData.get('countryCode') ?? ''),
            stateCode:
              String(formData.get('stateCode') ?? '').trim() || undefined,
            shippingMethodId:
              String(formData.get('shippingMethodId') ?? '').trim() ||
              undefined,
            couponCode:
              String(formData.get('couponCode') ?? '').trim() || undefined,
          },
        },
      );
      if (quoteRequestId.current === requestId) {
        setQuote(result.quote);
        const requestedMethodId = String(
          formData.get('shippingMethodId') ?? '',
        ).trim();
        setSelectedShippingMethodId(
          result.quote.shippingOptions.some(
            (option) => option.id === requestedMethodId,
          )
            ? requestedMethodId
            : '',
        );
      }
    } catch (error) {
      if (quoteRequestId.current === requestId) {
        setQuote(null);
        setQuoteError(
          error instanceof ApiClientError
            ? error.message
            : 'We could not calculate delivery and discount options.',
        );
      }
    } finally {
      if (quoteRequestId.current === requestId) {
        setQuoteBusy(false);
      }
    }
  }

  if (resource.status === 'loading') {
    return (
      <LoadingSpinner label="Loading your shopping bag" size="page" />
    );
  }

  if (resource.status === 'error') {
    const needsSignIn =
      resource.status === 'error' &&
      resource.message.toLowerCase().includes('sign in');
    return (
      <main className="page-message">
        <p className="eyebrow">Your bag</p>
        <h1>
          {needsSignIn
            ? 'Sign in to view your bag.'
            : 'Your bag is unavailable.'}
        </h1>
        <p className="page-message__description">{resource.message}</p>
        {needsSignIn ? (
          <Link className="button button--primary" to="/login">
            Sign in
          </Link>
        ) : (
          <button
            className="button button--primary"
            onClick={() => navigate('/shop')}
            type="button"
          >
            Continue browsing
          </button>
        )}
      </main>
    );
  }

  const { cart } = resource.data;

  return (
    <main className="cart-page">
      <div className="catalog-page__heading">
        <div>
          <p className="eyebrow">Your selection</p>
          <h1>Shopping bag</h1>
        </div>
        <Link className="text-link" to="/shop">
          Continue shopping <span aria-hidden="true">→</span>
        </Link>
      </div>
      <ol className="shopping-steps" aria-label="Checkout progress">
        <li aria-current="step">Shopping bag</li>
        <li>Account</li>
        <li>Delivery</li>
        <li>Payment</li>
      </ol>
      {feedback && (
        <p className="filter-error" role="alert">
          {feedback}
        </p>
      )}
      {cart.items.length === 0 ? (
        <div className="cart-empty">
          <h2>Your bag is waiting for something good.</h2>
          <p>Explore the collection and add a few everyday favourites.</p>
          <Link className="button button--primary" to="/shop">
            Explore the collection
          </Link>
        </div>
      ) : (
        <div className="cart-layout">
          <div className="cart-items">
            {cart.items.map((item) => (
              <article className="cart-item" key={item.variantId}>
                {item.imageUrl ? (
                  <img
                    alt={item.imageAlt ?? item.productName}
                    className="cart-item__image"
                    src={item.imageUrl}
                  />
                ) : (
                  <div
                    className="cart-item__image-placeholder"
                    aria-hidden="true"
                  >
                    N
                  </div>
                )}
                <div className="cart-item__details">
                  <Link
                    className="cart-item__name"
                    to={`/products/${encodeURIComponent(item.productSlug)}`}
                  >
                    {item.productName}
                  </Link>
                  <p>{item.variantName}</p>
                  <p>{formatPrice(item.priceKobo)}</p>
                  {!item.quantityAvailable && (
                    <p className="cart-item__warning">
                      Only {item.availableQuantity} currently available. Adjust
                      the quantity to continue.
                    </p>
                  )}
                  {!item.purchasable && (
                    <p className="cart-item__warning">
                      This product is currently unavailable.
                    </p>
                  )}
                  <div className="cart-item__actions">
                    <label>
                      <span className="visually-hidden">
                        Quantity for {item.productName}
                      </span>
                      <select
                        disabled={busyVariant === item.variantId} aria-busy={busyVariant === item.variantId}
                        onChange={(event) =>
                          void updateQuantity(
                            item.variantId,
                            Number(event.target.value),
                          )
                        }
                        value={item.quantity}
                      >
                        {Array.from(
                          {
                            length: Math.min(
                              20,
                              Math.max(
                                item.availableQuantity,
                                item.quantity,
                                1,
                              ),
                            ),
                          },
                          (_, index) => index + 1,
                        ).map((quantity) => (
                          <option key={quantity} value={quantity}>
                            Qty {quantity}
                          </option>
                        ))}
                      </select>
                    </label>
                    <button
                      className="cart-item__remove"
                      disabled={busyVariant === item.variantId} aria-busy={busyVariant === item.variantId}
                      onClick={() => void removeItem(item.variantId)}
                      type="button"
                    >
                      Remove
                    </button>
                  </div>
                </div>
                <p className="cart-item__total">
                  {formatPrice(item.lineTotalKobo)}
                </p>
              </article>
            ))}
          </div>
          <aside className="cart-summary">
            <h2>Order summary</h2>
            <div className="cart-summary__row">
              <span>Subtotal</span>
              <strong>{formatPrice(cart.subtotalKobo)}</strong>
            </div>
            <form className="cart-quote-form" onSubmit={requestQuote}>
              <label>
                Delivery country code (2 letters)
                <input
                  autoComplete="off"
                  maxLength={2}
                  name="countryCode"
                  onChange={invalidateQuote}
                  pattern="[A-Za-z]{2}"
                  placeholder="e.g. NG"
                  required
                />
              </label>
              <label>
                State or region
                <input
                  autoComplete="address-level1"
                  maxLength={120}
                  name="stateCode"
                  onChange={invalidateQuote}
                  placeholder="Optional"
                />
              </label>
              <label>
                Coupon code
                <input
                  autoComplete="off"
                  maxLength={64}
                  name="couponCode"
                  onChange={invalidateQuote}
                  placeholder="Optional"
                />
              </label>
              {quote && (
                <div
                  aria-label="Delivery quote"
                  className="cart-quote-result"
                  role="group"
                >
                  {quote.coupon && (
                    <div className="cart-summary__row">
                      <span>Coupon ({quote.coupon.code})</span>
                      <strong>-{formatPrice(quote.discountKobo)}</strong>
                    </div>
                  )}
                  {quote.shippingOptions.length > 0 ? (
                    <label>
                      Delivery method
                      <select
                        name="shippingMethodId"
                        onChange={(event) => {
                          const methodId = event.target.value;
                          setSelectedShippingMethodId(methodId);
                          setQuote((current) =>
                            current
                              ? {
                                  ...current,
                                  shippingKobo: null,
                                  totalKobo: null,
                                  blockers: methodId
                                    ? ['CHECKOUT_NOT_IMPLEMENTED']
                                    : [
                                        'SHIPPING_METHOD_REQUIRED',
                                        'CHECKOUT_NOT_IMPLEMENTED',
                                      ],
                                }
                              : current,
                          );
                        }}
                        required
                        value={selectedShippingMethodId}
                      >
                        <option value="">Choose a delivery method</option>
                        {quote.shippingOptions.map((option) => (
                          <option key={option.id} value={option.id}>
                            {option.name} — {formatPrice(option.feeKobo)}
                            {option.estimatedMinDays !== null &&
                              option.estimatedMaxDays !== null &&
                              ` (${option.estimatedMinDays}-${option.estimatedMaxDays} days)`}
                          </option>
                        ))}
                      </select>
                    </label>
                  ) : (
                    <p>No configured delivery option covers this address.</p>
                  )}
                  {quote.shippingKobo !== null && (
                    <div className="cart-summary__row">
                      <span>Delivery</span>
                      <strong>{formatPrice(quote.shippingKobo)}</strong>
                    </div>
                  )}
                  {quote.totalKobo !== null && (
                    <div className="cart-summary__row">
                      <span>Estimated total</span>
                      <strong>{formatPrice(quote.totalKobo)}</strong>
                    </div>
                  )}
                  <p>
                    This estimate may change if your bag or delivery details
                    change.
                  </p>
                </div>
              )}
              <button
                className="button button--outline"
                disabled={quoteBusy}
                aria-busy={quoteBusy}
                type="submit"
              >
                {quoteBusy
                  ? 'Calculating…'
                  : selectedShippingMethodId
                    ? 'Update total estimate'
                    : 'Get delivery options'}
              </button>
            </form>
            {quoteError && (
              <p className="filter-error" role="alert">
                {quoteError}
              </p>
            )}
            <Link className="button button--primary" to="/checkout">
              Proceed to checkout
            </Link>
            <span className="cart-summary__note">
              Your cart does not reserve inventory.
            </span>
          </aside>
        </div>
      )}
    </main>
  );
}
