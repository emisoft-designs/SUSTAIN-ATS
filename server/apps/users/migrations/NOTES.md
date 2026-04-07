# =============================================================================
# server/apps/users/migrations/NOTES.md
# =============================================================================
"""
MIGRATION NOTES FOR SUPABASE INTEGRATION
-----------------------------------------

1. Run:  python manage.py makemigrations users
   This adds the `supabase_uid` field to Account.

2. Run:  python manage.py migrate
   This applies migrations to your Supabase Postgres.

3. Enable pgvector in Supabase:
   Go to Supabase Dashboard → SQL Editor and run:
       CREATE EXTENSION IF NOT EXISTS vector;
   Then run Django migrations for candidates and jobs apps which create
   the VectorField columns and HNSW indexes.

4. In Supabase Dashboard → Auth settings:
   - Enable email/password sign-in
   - Set JWT expiry to 3600 (1 hour) or your preference
   - Configure your site URL and redirect URLs
   - Optionally disable email confirmation for development

5. Get your JWT secret:
   Supabase Dashboard → Project Settings → API → JWT Settings → JWT Secret
   Copy this into your .env as SUPABASE_JWT_SECRET

6. Connection string:
   Supabase Dashboard → Project Settings → Database → Connection string
   Choose URI format, Session mode (port 5432).
   Copy into your .env as DATABASE_URL.
"""