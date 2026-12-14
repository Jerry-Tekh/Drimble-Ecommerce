# Frontend production deployment

The frontend reads `VITE_API_BASE_URL` from its environment. The local
`frontend/.env` points to the deployed Render API:

```text
https://drimble-ecommerce-backend.onrender.com/api/v1
```

`frontend/.env` is git-ignored. Set the same `VITE_API_BASE_URL` in the
frontend hosting provider's build environment for production builds. The
tracked `.env.example` keeps `/api/v1` for proxy-based local development and
does not hardcode the production host. `VITE_API_BASE_URL` is public
configuration bundled into the browser. Never put
database, payment, email, or Cloudinary secrets in a frontend environment
variable. Update the environment value when the API hostname changes.

For a Render static-site deployment, leave the root directory blank because
the frontend repository root is the app root. Use `npm ci && npm run build` as
the build command and `dist` as the publish directory. Set `VITE_API_BASE_URL`
in the hosting provider's build environment; Vite embeds that value when it
builds the site.

The backend must allow the exact deployed frontend origin. Set `APP_ORIGIN` in
the backend Render service to the frontend's origin, including the scheme and
host but no path, for example `https://your-store.example`. This is required for
credentialed browser requests and sign-in cookies. Keep backend credentials
only in the backend service environment.

Local development continues to use `/api/v1`, which Vite proxies to the local
backend at `http://127.0.0.1:5000`.
