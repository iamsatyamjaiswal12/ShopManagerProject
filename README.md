# Shop Manager

A React inventory dashboard backed by Supabase Auth and Postgres. Product records and stock adjustments are stored in the database; each stock change is recorded in an immutable movement ledger.

## Requirements

- Node.js 22 or newer
- A Supabase project

## Configure Supabase

1. In Supabase, run `supabase/migrations/202612310001_shop_inventory.sql` in the SQL Editor. The migration enables row-level security and creates the inventory tables and access-controlled RPCs.
2. Create the first user in **Authentication → Users**.
3. Assign that user the administrator role from the SQL Editor:

   ```sql
   insert into public.user_roles (user_id, role)
   select id, 'admin'
   from auth.users
   where email = 'admin@example.com'
   on conflict (user_id) do update set role = excluded.role;
   ```

4. Copy `.env.example` to `.env.local` and set the project URL and **publishable/anon** key from **Project Settings → API**.
5. Add those same values as environment variables in the production hosting provider. Never put a Supabase `service_role` key in this frontend or in a `VITE_*` variable.

The existing Supabase project is used for authentication. Apply and verify the migration in that project before deploying; this repository cannot run it against your database automatically.

## Local development

```bash
npm ci
npm run dev
```

## Production build

```bash
npm run build
npm run preview
```

Deploy the generated `dist/` directory to a static host such as Vercel or Netlify, configured with the two Supabase environment variables. Add the deployed site URL to Supabase **Authentication → URL Configuration** (Site URL and allowed redirect URLs).

## Free frontend preview

Pushing to `main` runs `.github/workflows/pages.yml` and deploys a frontend-only GitHub Pages preview at `https://iamsatyamjaiswal12.github.io/ShopManagerProject/?preview=1`. The preview uses sample data in browser memory only; it is not connected to Supabase and does not save edits.

## Access model

- `admin`: read inventory, adjust stock, and add products.
- `staff`: read inventory and adjust stock.
- Accounts without an `admin` or `staff` row cannot access inventory.
- Stock changes are transactional and logged with the acting user, change, reason, and resulting balance.
