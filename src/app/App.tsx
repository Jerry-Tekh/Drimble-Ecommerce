import { Link, Route, Routes } from 'react-router-dom';
import { StorefrontLayout } from '../layouts/StorefrontLayout';
import {
  AccountPage,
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
import {
  OrderDetailsPage,
  OrdersPage,
} from '../features/orders/OrdersPages';
import { AdminOrdersPage } from '../features/orders/AdminOrdersPage';
import { AdminShippingPage } from '../features/shipping/AdminShippingPage';
import { AdminPromotionsPage } from '../features/promotions/AdminPromotionsPage';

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
        <Route path="admin/products" element={<AdminCatalogPage />} />
        <Route path="admin/orders" element={<AdminOrdersPage />} />
        <Route path="admin/shipping" element={<AdminShippingPage />} />
        <Route path="admin/promotions" element={<AdminPromotionsPage />} />
        <Route path="login" element={<LoginPage />} />
        <Route path="register" element={<RegisterPage />} />
        <Route path="forgot-password" element={<ForgotPasswordPage />} />
        <Route path="verify-email" element={<VerifyEmailPage />} />
        <Route path="reset-password" element={<ResetPasswordPage />} />
        <Route path="account" element={<AccountPage />} />
        <Route path="account/orders" element={<OrdersPage />} />
        <Route path="account/orders/:orderNumber" element={<OrderDetailsPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
