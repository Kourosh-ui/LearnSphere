# LearnSphere

LearnSphere is a full-stack learning platform with a public catalogue, student learning tools, instructor course authoring, and an administrative workspace. It uses Next.js 16, React 19, Tailwind CSS, Supabase, and one-time Stripe Checkout payments.

## Run locally

Use Node.js 22 or later and npm. To run a local Supabase stack, install and start Docker first.

```sh
npm ci
cp .env.example .env.local
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). With an empty environment file, you can open the public pages and inspect the empty catalogue. Account, course, and payment workflows require the service configuration below.

### Supabase

Choose a hosted Supabase project or create a local stack in this repository.

- **Hosted.** Obtain the project URL, publishable key, and server service-role key from the project’s API settings. Run `npx supabase login`, `npx supabase link --project-ref YOUR_PROJECT_REF`, and `npx supabase db push --include-seed` to apply the migrations and base categories.
- **Local.** Run `npx supabase start`. Use the API URL, publishable or anon key, and service-role key from `npx supabase status`. The CLI applies the migrations and seed to the new local stack. The local email inbox is available at `http://localhost:54324` when the inbox container is enabled.

Set these values in `.env.local` and restart Next.js.

| Variable | Value |
| --- | --- |
| `NEXT_PUBLIC_APP_URL` | The app’s origin, such as `http://localhost:3000` |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase API URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase publishable key or local anon key |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase service-role key, server only |
| `STRIPE_SECRET_KEY` | Stripe test or live secret key, server only |
| `STRIPE_WEBHOOK_SECRET` | Signing secret for this webhook endpoint, server only |
| `DEFAULT_CURRENCY` | `usd` by default. Also supports `eur`, `gbp`, `cad`, `aud`, and `sgd` |
| `CONTACT_EMAIL` | Support address displayed on the Contact page |

In Supabase Authentication URL Configuration, set the Site URL to the app origin and allow `<APP_URL>/auth/callback` plus `<APP_URL>/auth/callback?**` for the query string used in recovery and post-login routing. Keep the default PKCE-compatible confirmation and recovery templates using `{{ .ConfirmationURL }}`. Open email links in the same browser that initiated the request. Configure production SMTP and authentication rate limits in Supabase.

The migrations create buckets and file restrictions. Adjust the project’s maximum file size to match your plan and upload needs. The app checks JPEG, PNG, WebP, MP4, WebM, PDF, plain text, and WebVTT file metadata and signatures. Videos and resources use authorized direct uploads. Video captions can be uploaded as a WebVTT lesson resource of up to 1 MB.

### Roles and sample data

Register and confirm three ordinary accounts for testing. All new accounts receive the student role. Use the Supabase SQL editor as the project operator to grant the first administrator role to a verified account.

```sql
insert into public.user_roles(user_id, role)
select id, 'admin'
from auth.users
where email = 'admin-test@example.com' and email_confirmed_at is not null
on conflict do nothing;
```

Sign in as that administrator and grant instructor access from **Administration → Users**. The student role stays available to instructors and administrators. Manage later instructor grants and suspensions through that interface.

The standard seed creates four categories. To load fictional courses in a disposable environment, optionally upload `supabase/demo/sql-field-notes.txt` to the private `lesson-resources` bucket at `demo/sql-field-notes.txt` before seeding. Run the following in the SQL editor immediately above the contents of `supabase/seed.sql`, replacing the IDs with your verified test accounts.

```sql
select set_config('learnsphere.seed.instructor', 'INSTRUCTOR_UUID', true);
select set_config('learnsphere.seed.student', 'OPTIONAL_STUDENT_UUID', true);
```

Omit the student line to skip the sample enrollment and review. If your SQL editor runs statements in separate sessions, wrap the settings and seed in one `BEGIN` / `COMMIT` transaction. On local Supabase you can use the same SQL through `psql` connected to the CLI’s database URL. Sample courses include public previews and a provider-backed catalogue, and sample reviews are labeled as test data.

### Stripe test mode

1. Set a test secret key from the Stripe Dashboard.
2. Run `stripe listen --forward-to localhost:3000/api/webhooks/stripe` using the Stripe CLI and set `STRIPE_WEBHOOK_SECRET` to the signing secret printed by that listener.
3. Make a purchase from the website using Stripe’s test card `4242 4242 4242 4242`, a future expiration date, and any valid test CVC. The order starts pending. A verified webhook marks it paid, creates the enrollment, and removes purchased cart entries.
4. Complete a lesson and submit a quiz. Then request a full refund from **Administration → Payments** and check the updated order and access.

For a hosted app, create a Stripe event destination at `<APP_URL>/api/webhooks/stripe`. Subscribe to `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `checkout.session.expired`, `charge.refunded`, and `refund.updated`. Use the destination’s signing secret for that deployment. Live and test environments use different keys and webhook destinations.

## Deploy on Vercel

1. Push the extracted project to your Git provider and import it into Vercel as a Next.js project. Set the runtime to Node.js 22 or a newer supported release.
2. Apply the Supabase migrations, configure Auth and Storage, and add the variables listed above in Vercel. Set `NEXT_PUBLIC_APP_URL` to the deployment’s canonical HTTPS origin.
3. Configure the Stripe webhook for that deployment. Confirm email delivery, then run a complete purchase, course completion, and refund with Stripe test keys before switching the production environment to live keys.
4. Set the actual support email and review the starter Terms and Privacy pages for your organization before launch.

## Checks

```sh
npm run lint
npm run typecheck
npm test
npx playwright install chromium
npm run test:e2e
npm run build
```

`npm test` verifies webhook signatures and event mapping, then applies the migrations to a disposable PostgreSQL WASM instance with minimal Supabase Auth and Storage fixtures. It tests role boundaries, instructor ownership, course approval and revision, preview access, protected resources, order retries, idempotent fulfillment, assessment grading, attempt limits, certificates, and refunds. Browser tests cover public navigation, responsive layout, anonymous redirects, and form feedback with the service configuration absent. Set `CHROMIUM_EXECUTABLE_PATH` to use a compatible system Chromium. Set `PLAYWRIGHT_BASE_URL` to point the same browser suite at an already running unconfigured app.

This delivery verified the production build, browser tests, and isolated PostgreSQL workflows. Live Supabase email delivery, hosted Storage, Vercel deployment, and real Stripe test-mode transactions require your provider configuration and remain to be verified. The local Supabase image could not unpack within the delivery environment’s Docker storage.

## Implementation notes

- `src/app` holds public routes, protected workspaces, and Route Handlers. `src/actions` holds validated mutations. `src/lib` contains provider clients, authorization, data access, and generated database types.
- Course versions are sealed after approval. Orders and enrollments point to the purchased revision. Existing learners retain that revision when a new draft is reviewed, published, or archived.
- Database functions handle course transitions, grading, order fulfillment, and certificate issuance transactionally. Row-level security controls application reads. Payment fulfillment and signed upload attachment use server-only credentials.
- Course progress counts required lessons. Certificates require any final assessment to be passed. Learners can print certificates or save them as PDF from the browser.
- Catalogue price bands and sort compare amounts in the listed currency. An order contains one currency. Course prices are entered in currency minor units.
- Regenerate Supabase types against a running local stack with `npm run db:types`. The delivered types were generated from the applied PostgreSQL migrations.

## Photography

The bundled photographs are sourced from Unsplash under the [Unsplash License](https://unsplash.com/license). [Learners](https://images.unsplash.com/photo-1522202176988-66273c2fd55f) · [Development](https://images.unsplash.com/photo-1498050108023-c5249f4df085) · [Design](https://images.unsplash.com/photo-1558655146-d09347e92766) · [Data](https://images.unsplash.com/photo-1551288049-bebda4e38f71)
