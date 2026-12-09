import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { CatalogProductPage } from '../../api/contracts.ts';
import {
  CatalogState,
  CategorySection,
  useResource,
} from '../catalog/CatalogPages';
import { NewsletterSignup } from './Newsletter';

export interface HomepageSection {
  key: string;
  title: string;
  eyebrow: string;
  body: string;
  imageUrl: string | null;
  imageAlt: string;
  ctaLabel: string;
  ctaHref: string;
  secondaryCtaLabel: string;
  secondaryCtaHref: string;
  items: string[];
  position: number;
}

function ContentAction({
  href,
  children,
  className,
}: {
  href: string;
  children: ReactNode;
  className: string;
}) {
  if (href.startsWith('https://')) {
    return (
      <a className={className} href={href} rel="noopener noreferrer">
        {children}
      </a>
    );
  }
  return (
    <Link className={className} to={href}>
      {children}
    </Link>
  );
}

interface HomepageReview {
  id: string;
  rating: number;
  title: string | null;
  body: string | null;
  verifiedPurchase: boolean;
  product: { name: string; slug: string };
}

export function Homepage({ sections = [] }: { sections?: HomepageSection[] }) {
  const featured = useResource<CatalogProductPage>(
    '/products?featuredOnly=true&pageSize=4',
  );
  const newArrivals = useResource<CatalogProductPage>(
    '/products?sort=newest&pageSize=4',
  );
  const bestSellers = useResource<CatalogProductPage>(
    '/products?sort=best_selling&pageSize=4',
  );
  const reviews = useResource<{ items: HomepageReview[] }>(
    '/content/homepage-reviews',
  );
  const sectionsByKey = new Map(sections.map((item) => [item.key, item]));
  const getSection = (key: string) => sectionsByKey.get(key);
  const hero = getSection('hero');
  const trust = getSection('trust') ?? getSection('service-information');
  const campaigns = sections
    .filter((item) => item.key.startsWith('campaign-'))
    .slice(0, 2);
  const reviewItems = reviews.status === 'success' ? reviews.data.items : [];
  const blocks: Array<{ position: number; key: string; content: ReactNode }> =
    [];

  if (hero) {
    blocks.push({
      position: hero.position,
      key: 'hero',
      content: (
        <section
          className={`home-hero${hero.imageUrl ? '' : ' home-hero--no-image'}`}
        >
          <div className="home-hero__copy">
            {hero.eyebrow && <p className="eyebrow">{hero.eyebrow}</p>}
            <h1>{hero.title}</h1>
            {hero.body && (
              <p className="home-hero__description">{hero.body}</p>
            )}
            {hero.ctaLabel && hero.ctaHref && (
              <ContentAction
                className="button button--primary"
                href={hero.ctaHref}
              >
                {hero.ctaLabel}
              </ContentAction>
            )}
            {hero.secondaryCtaLabel && hero.secondaryCtaHref && (
              <ContentAction
                className="button button--outline"
                href={hero.secondaryCtaHref}
              >
                {hero.secondaryCtaLabel}
              </ContentAction>
            )}
          </div>
          {hero.imageUrl && (
            <div className="home-hero__visual">
              <img
                alt={hero.imageAlt || ''}
                className="home-hero__image"
                fetchPriority="high"
                src={hero.imageUrl}
              />
            </div>
          )}
        </section>
      ),
    });
  }

  if (trust?.items?.length) {
    blocks.push({
      position: trust.position,
      key: 'trust',
      content: (
        <section className="home-trust-section" aria-label={trust.title}>
          <div className="home-trust-section__heading">
            {trust.eyebrow && <p className="eyebrow">{trust.eyebrow}</p>}
            <h2>{trust.title}</h2>
            {trust.body && <p>{trust.body}</p>}
          </div>
          <ul>
            {trust.items.map((item) => (
              <li key={item}>
                <span className="home-trust-section__icon" aria-hidden="true">
                  <svg viewBox="0 0 24 24" focusable="false">
                    <path d="m12 3.5 1.9 5.6 5.6 2.9-5.6 1.9-1.9 5.6-1.9-5.6L4.5 12l5.6-2.9L12 3.5Z" />
                  </svg>
                </span>
                {item}
              </li>
            ))}
          </ul>
        </section>
      ),
    });
  }

  const categories = getSection('featured-categories');
  blocks.push({
    position: categories?.position ?? 20,
    key: 'categories',
    content: (
      <section className="store-section store-section--categories">
        <div className="section-heading">
          <div>
            {categories?.eyebrow && (
              <p className="eyebrow">{categories.eyebrow}</p>
            )}
            <h2>{categories?.title || 'Shop by collection'}</h2>
            {categories?.body && <p>{categories.body}</p>}
          </div>
          <Link className="text-link" to="/shop">
            View all
          </Link>
        </div>
        <CategorySection />
      </section>
    ),
  });

  const featuredContent = getSection('featured-products');
  blocks.push({
    position: featuredContent?.position ?? 30,
    key: 'featured',
    content: (
      <section className="store-section store-section--products">
        <div className="section-heading">
          <div>
            {featuredContent?.eyebrow && (
              <p className="eyebrow">{featuredContent.eyebrow}</p>
            )}
            <h2>{featuredContent?.title || 'Featured products'}</h2>
            {featuredContent?.body && <p>{featuredContent.body}</p>}
          </div>
          <Link className="text-link" to="/shop?featuredOnly=true">
            View all
          </Link>
        </div>
        <CatalogState
          emptyTitle="No featured products are published yet."
          resource={featured}
        />
      </section>
    ),
  });

  if (campaigns.length) {
    blocks.push({
      position: Math.min(...campaigns.map((campaign) => campaign.position)),
      key: 'campaigns',
      content: (
        <section
          className={`home-campaign-grid${campaigns.length === 1 ? ' home-campaign-grid--single' : ''}`}
          aria-label="Store campaigns"
        >
          {campaigns.map((campaign) => (
            <article className="home-campaign-card" key={campaign.key}>
              <div className="home-campaign-card__copy">
                {campaign.eyebrow && (
                  <p className="eyebrow">{campaign.eyebrow}</p>
                )}
                <h2>{campaign.title}</h2>
                <p>{campaign.body}</p>
                {campaign.ctaLabel && campaign.ctaHref && (
                  <ContentAction
                    className="button button--primary"
                    href={campaign.ctaHref}
                  >
                    {campaign.ctaLabel}
                  </ContentAction>
                )}
              </div>
              {campaign.imageUrl && (
                <img
                  alt={campaign.imageAlt}
                  loading="lazy"
                  src={campaign.imageUrl}
                />
              )}
            </article>
          ))}
        </section>
      ),
    });
  }

  const bestSellerContent = getSection('best-sellers');
  blocks.push({
    position: bestSellerContent?.position ?? 50,
    key: 'best-sellers',
    content: (
      <section className="store-section store-section--products">
        <div className="section-heading">
          <div>
            {bestSellerContent?.eyebrow && (
              <p className="eyebrow">{bestSellerContent.eyebrow}</p>
            )}
            <h2>{bestSellerContent?.title || 'Best sellers'}</h2>
            {bestSellerContent?.body && <p>{bestSellerContent.body}</p>}
          </div>
          <Link className="text-link" to="/shop?sort=best_selling">
            View all
          </Link>
        </div>
        <CatalogState
          emptyTitle="Best sellers will appear as customers complete purchases."
          resource={bestSellers}
        />
      </section>
    ),
  });

  const arrivals = getSection('new-arrivals');
  blocks.push({
    position: arrivals?.position ?? 60,
    key: 'new-arrivals',
    content: (
      <section className="store-section store-section--products">
        <div className="section-heading">
          <div>
            {arrivals?.eyebrow && <p className="eyebrow">{arrivals.eyebrow}</p>}
            <h2>{arrivals?.title || 'New arrivals'}</h2>
            {arrivals?.body && <p>{arrivals.body}</p>}
          </div>
          <Link className="text-link" to="/shop?sort=newest">
            View all
          </Link>
        </div>
        <CatalogState
          emptyTitle="New arrivals will appear when products are published."
          resource={newArrivals}
        />
      </section>
    ),
  });

  if (reviewItems.length) {
    const reviewContent = getSection('testimonials');
    blocks.push({
      position: reviewContent?.position ?? 70,
      key: 'testimonials',
      content: (
        <section className="store-section home-testimonials">
          <div className="section-heading">
            <div>
              {reviewContent?.eyebrow && (
                <p className="eyebrow">{reviewContent.eyebrow}</p>
              )}
              <h2>{reviewContent?.title || 'What customers say'}</h2>
              {reviewContent?.body && <p>{reviewContent.body}</p>}
            </div>
          </div>
          <div className="home-testimonials__grid">
            {reviewItems.map((review) => (
              <article className="home-testimonial" key={review.id}>
                <div
                  className="home-testimonial__stars"
                  aria-label={`${review.rating} out of 5 stars`}
                >
                  {'★'.repeat(review.rating)}
                  {'☆'.repeat(5 - review.rating)}
                </div>
                {review.title && <h3>{review.title}</h3>}
                {review.body && <blockquote>{review.body}</blockquote>}
                <p>
                  <Link
                    to={`/products/${encodeURIComponent(review.product.slug)}`}
                  >
                    {review.product.name}
                  </Link>
                  {review.verifiedPurchase && <span> · Verified purchase</span>}
                </p>
              </article>
            ))}
          </div>
        </section>
      ),
    });
  }

  const newsletter = getSection('newsletter');
  blocks.push({
    position: newsletter?.position ?? 80,
    key: 'newsletter',
    content: (
      <section className="store-section">
        <NewsletterSignup
          title={newsletter?.title}
          body={newsletter?.body || undefined}
        />
      </section>
    ),
  });

  blocks.sort((left, right) => left.position - right.position);
  return (
    <main className="home-page">
      {blocks.map((block) => (
        <div className="home-page__block" key={block.key}>
          {block.content}
        </div>
      ))}
    </main>
  );
}
