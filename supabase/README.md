# Database of the site

- `migrations/20261218000000_portfolio.sql`: everything the site needs (tables, security rules, image storage).
  For a real (cloud) project, paste it once into **Supabase → SQL Editor → Run**. It can be run again safely.
- `config.jsonc`, `seed.sql`: only used by the local test database (`npm run db:start`, needs Docker).

Administrators are managed in the SQL Editor, for accounts that already exist in Authentication → Users:

```sql
select public.add_admin('name@example.com');
select public.remove_admin('name@example.com');
```

Who can do what is checked by `npm run test:security`.
