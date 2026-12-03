export interface ApiErrorResponse {
  error: {
    code: string;
    message: string;
    requestId?: string;
  };
}

export interface CatalogCategory {
  slug: string;
  name: string;
  description: string | null;
  imageUrl: string | null;
}

export interface CatalogProductCard {
  slug: string;
  name: string;
  brand: string | null;
  imageUrl: string | null;
  imageAlt: string | null;
  priceKobo: string;
  compareAtPriceKobo: string | null;
  currency: 'NGN';
  inStock: boolean;
}

export interface CatalogProduct extends CatalogProductCard {
  description: string | null;
  images: Array<{ url: string; altText: string }>;
  variants: Array<{
    id: string;
    name: string;
    priceKobo: string;
    compareAtPriceKobo: string | null;
    attributes: Record<string, string> | null;
    inStock: boolean;
  }>;
  categories: Array<{ slug: string; name: string }>;
}

export interface CatalogProductPage {
  items: CatalogProductCard[];
  pagination: {
    page: number;
    pageSize: number;
    totalItems: number;
    totalPages: number;
  };
}

export interface CustomerCart {
  items: Array<{
    variantId: string;
    variantName: string;
    sku: string;
    productName: string;
    productSlug: string;
    imageUrl: string | null;
    imageAlt: string | null;
    quantity: number;
    priceKobo: string;
    lineTotalKobo: string;
    currency: 'NGN';
    availableQuantity: number;
    purchasable: boolean;
    quantityAvailable: boolean;
  }>;
  subtotalKobo: string;
  currency: 'NGN';
}
