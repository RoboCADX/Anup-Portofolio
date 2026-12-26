# Portfolio setup

Use the existing [Supabase project](https://supabase.com/dashboard/project/sprhjyotvnmqysifqwve), GitHub repository and Vercel project. No new projects are required.

## Environment and email

The workspace's ignored `.env.local` already contains all five supplied settings. Keep that file private and never commit it. The tracked [.env.example](.env.example) contains empty names only. No service-role key, database password, owner password or EmailJS private key belongs in a VITE variable. This implementation uses the Supabase publishable key and the signed-in owner's JWT, with no privileged key.

1. In EmailJS → Email Services, check the service is connected. In Email Templates, open the configured template. Set To Email to `anup.singh125278@marwadiuniversity.ac.in`, From Email to the service's connected sender and Reply-To to `{{email}}`. Set From Name to `{{name}}`. Use a fixed subject such as “Portfolio enquiry”.
2. Use these escaped variables in the message body.

```text
Name — {{name}}
Email — {{email}}

{{message}}
```

3. Save the template. If an origin allowlist is enabled, include `http://127.0.0.1:5173` and `https://anup-portofolio.vercel.app`. Restrict allowed origins in EmailJS where available. Disable automatic replies to arbitrary visitor addresses.
4. Vite and Vercel supply the configuration to the contact endpoint. The API validates input, limits each client to five attempts per minute per server instance and rejects identical submissions for 30 seconds. Its 202 response only authorizes an attempt. The browser sends the three template parameters to [EmailJS](https://www.emailjs.com/docs/rest-api/send/) and requires HTTP 200 with an OK acknowledgement. The provider's public identifiers are visible in that request. API limits alone cannot control direct calls to EmailJS. Check the professional inbox and spam folder, then test Reply to confirm routing.

## Supabase Auth and permanent storage

1. In [Authentication → Sign In / Providers](https://supabase.com/dashboard/project/sprhjyotvnmqysifqwve/auth/providers), keep email/password enabled. Under User Signups turn off **Allow new users to sign up** and **Allow anonymous sign-ins**, then save. See [Auth settings](https://supabase.com/docs/guides/auth/general-configuration).
2. Open [Authentication > Users](https://supabase.com/dashboard/project/sprhjyotvnmqysifqwve/auth/users). Check that the existing account has a confirmed email and UID `240b6aaf-71c8-4a01-ac4d-e8cc74193a87`. Use the same account to sign in. Never enter a password in SQL.
3. Open [the complete migration](supabase/migrations/202612260001_portfolio.sql), select all and copy. In the [SQL Editor](https://supabase.com/dashboard/project/sprhjyotvnmqysifqwve/sql/new) use a new query with the postgres role in this project. Paste the whole file unchanged and click **Run**. It sets the single owner, creates the model table, adds the five approved records once, creates the private bucket and applies RLS. If the account is missing or unconfirmed the transaction stops. Verify the UID and finish email confirmation before rerunning the file.
4. Check the result row. Expect the supplied `owner_uid`, `bucket_private = true`, `models_rls = true` and `published_models = 5` on first setup. The Data API must be enabled for the public schema. The server also verifies the account UID on every privileged request. The dashboard requires a valid active session.
5. In [Storage](https://supabase.com/dashboard/project/sprhjyotvnmqysifqwve/storage/buckets) verify that `portfolio-cad` is **private**. In Table Editor confirm five rows in `public.cad_models`. Anonymous requests should only see published records. Review [database RLS](https://supabase.com/docs/guides/database/postgres/row-level-security) and [Storage policies](https://supabase.com/docs/guides/storage/security/access-control).
6. Sign in at [local /admin](http://127.0.0.1:5173/admin). Select **Copy all to Supabase** or use **Copy to Supabase** for one model. Keep the tab open. Each original, thumbnail and converted GLB is copied to the private bucket and read back for a byte comparison before the database references change. If a transfer stops, reload and copy the remaining bundled items. The records use the existing bundled assets until copied. If the table becomes unavailable the gallery fails closed so hidden records stay private. Keep the database in place after configuration. Prior Git versions and older deployments may still contain previously public STEP originals. Future private uploads stay outside Git.
7. Use **Upload CAD Model** to add a private test item. Verify it is absent in a signed-out browser, publish it without download permission and test the preview, then enable downloads and compare the downloaded original. Sign out and sign back in to check persistence. Localhost and Vercel share this cloud database and bucket. Changes affect both immediately. Signing out closes the current Supabase session. Sign in again after token expiry.

## File limits

Supported storage formats are STEP, STP, STL, OBJ, GLB, GLTF, SLDPRT, SLDASM, SLDDRW, IGES, IGS and DXF. Use trusted files. Select a PNG, JPEG or WebP thumbnail. For 3D viewing provide a standalone GLB 2.0 preview without external resources or extensions. Local Vite also attempts to convert STEP AP214 uploads. A public mesh can be copied. Use simplified previews for protected originals.

The application accepts models up to 4 MB, converted thumbnails up to 2 MB and previews up to 4 MB, with a combined limit of 4.4 MB per save for the [default Vercel function limits](https://vercel.com/docs/functions/limitations). Add a GLB in a later edit if needed. The five bundled models are copied on the server with a 12 MB bucket limit per asset.

## Existing Vercel deployment

In the team that owns **anup-portofolio**, open the project → Settings → Environment Variables. For Production, enter these five names and the matching values from the local file. Paste plain values only. Keep Preview separate from production if you test changes in untrusted branches.

```dotenv
VITE_EMAILJS_SERVICE_ID=
VITE_EMAILJS_TEMPLATE_ID=
VITE_EMAILJS_PUBLIC_KEY=
VITE_SUPABASE_URL=
VITE_SUPABASE_PUBLISHABLE_KEY=
```

Save before deploying the approved code. Environment changes apply to a new deployment. Run `npm test` and `npm run build` locally. Serve with `npm run dev` or `npm run preview` so the API is mounted. After deployment repeat owner and guest checks and verify receipt of one real contact submission.
