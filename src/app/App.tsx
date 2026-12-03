import { Link, Route, Routes } from 'react-router-dom';
import { StorefrontLayout } from '../layouts/StorefrontLayout';
import {
  ForgotPasswordPage,
  LoginPage,
  RegisterPage,
  ResetPasswordPage,
  VerifyEmailPage,
} from '../features/auth/AuthPages';
import { FoundationPage } from '../routes/FoundationPage';
import {
  CartPage,
  ProductPage,
  ShopPage,
} from '../features/catalog/CatalogPages';
import { AdminCatalogPage } from '../features/catalog/AdminCatalogPage';
import {
  CheckoutPage,
  PaymentCallbackPage,
} from '../features/checkout/CheckoutPages';
import { OrderDetailsPage, OrdersPage } from '../features/orders/OrdersPages';
import { AdminOrdersPage } from '../features/orders/AdminOrdersPage';
import { AdminShippingPage } from '../features/shipping/AdminShippingPage';
import { AdminPromotionsPage } from '../features/promotions/AdminPromotionsPage';
import {
  AdminAuditPage,
  AdminDashboardPage,
  AdminLayout,
  AdminTeamPage,
} from '../features/admin/AdminPages';
import {
  CustomerAddressesPage,
  CustomerDashboardLayout,
  CustomerOverviewPage,
  CustomerReviewsPage,
  CustomerSecurityPage,
  CustomerWishlistPage,
} from '../features/customers/CustomerDashboard';
import {
  AdminContentPage,
  AdminCustomersPage,
  AdminInventoryPage,
  AdminPaymentsPage,
  AdminRefundsPage,
  AdminReviewsPage,
  AdminSettingsPage,
  AdminHomepageContentPage,
  AdminNewsletterPage,
} from '../features/admin/AdminWorkspacePages';
import { ContentPage } from '../features/content/ContentPage';
import {
  NewsletterConfirmationPage,
  NewsletterUnsubscribePage,
} from '../features/content/Newsletter';

function NotFoundPage() {
  return (
    <main className="page-message">
      <p className="eyebrow">404</p>
      <h1>We couldn't find that page.</h1>
      <Link className="button button--primary" to="/">
        Back to home
      </Link>
    </main>
  );
}

export function App() {
  return (
    <Routes>
      <Route element={<StorefrontLayout />}>
        <Route index element={<FoundationPage />} />
        <Route path="shop" element={<ShopPage />} />
        <Route path="products/:slug" element={<ProductPage />} />
        <Route path="cart" element={<CartPage />} />
        <Route path="checkout" element={<CheckoutPage />} />
        <Route path="payments/callback" element={<PaymentCallbackPage />} />
        <Route path="pages/:slug" element={<ContentPage />} />
        <Route
          path="newsletter/confirm"
          element={<NewsletterConfirmationPage />}
        />
        <Route
          path="newsletter/unsubscribe"
          element={<NewsletterUnsubscribePage />}
        />
        <Route path="login" element={<LoginPage />} />
        <Route path="register" element={<RegisterPage />} />
        <Route path="forgot-password" element={<ForgotPasswordPage />} />
        <Route path="verify-email" element={<VerifyEmailPage />} />
        <Route path="reset-password" element={<ResetPasswordPage />} />
        <Route path="account" element={<CustomerDashboardLayout />}>
          <Route index element={<CustomerOverviewPage />} />
          <Route path="orders" element={<OrdersPage />} />
          <Route path="orders/:orderNumber" element={<OrderDetailsPage />} />
          <Route path="addresses" element={<CustomerAddressesPage />} />
          <Route path="wishlist" element={<CustomerWishlistPage />} />
          <Route path="reviews" element={<CustomerReviewsPage />} />
          <Route path="security" element={<CustomerSecurityPage />} />
        </Route>
        <Route path="*" element={<NotFoundPage />} />
      </Route>
      <Route path="admin" element={<AdminLayout />}>
        <Route index element={<AdminDashboardPage />} />
        <Route path="products" element={<AdminCatalogPage />} />
        <Route path="orders" element={<AdminOrdersPage />} />
        <Route path="shipping" element={<AdminShippingPage />} />
        <Route path="promotions" element={<AdminPromotionsPage />} />
        <Route path="inventory" element={<AdminInventoryPage />} />
        <Route path="payments" element={<AdminPaymentsPage />} />
        <Route path="refunds" element={<AdminRefundsPage />} />
        <Route path="customers" element={<AdminCustomersPage />} />
        <Route path="reviews" element={<AdminReviewsPage />} />
        <Route path="content" element={<AdminContentPage />} />
        <Route path="homepage-content" element={<AdminHomepageContentPage />} />
        <Route path="newsletter" element={<AdminNewsletterPage />} />
        <Route path="settings" element={<AdminSettingsPage />} />
        <Route path="team" element={<AdminTeamPage />} />
        <Route path="audit" element={<AdminAuditPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
