// Run with: node supabase/tests/company_select_migrations.cjs <path to @electric-sql/pglite>
// Replays the exact attribution migrations against an isolated database, never production.
const { PGlite } = require(process.argv[2]);
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '../..');
(async () => {
  const db = new PGlite();
  await db.exec(`
    CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
    CREATE SCHEMA auth;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$ SELECT nullif(current_setting('test.uid', true), '')::uuid $$;
    CREATE TABLE public.user_roles(user_id uuid, role text, company_id uuid);
    CREATE FUNCTION public.has_role(uuid,text) RETURNS boolean LANGUAGE sql AS $$ SELECT false $$;
    CREATE TABLE public.companies(id uuid PRIMARY KEY, name text, manager_id uuid);
    GRANT SELECT ON public.companies TO anon, authenticated;
    ALTER TABLE public.companies ENABLE ROW LEVEL SECURITY;
    CREATE POLICY own_company ON public.companies FOR SELECT USING (manager_id = auth.uid());
    INSERT INTO public.companies VALUES
      ('00000000-0000-4000-8000-000000000001','Own company','00000000-0000-4000-8000-000000000010'),
      ('00000000-0000-4000-8000-000000000002','Other company','00000000-0000-4000-8000-000000000020');
  `);
  for (const name of ['0004_company_signup_attribution.sql','0005_isolate_company_signup_attribution.sql','0006_restrict_signup_attribution_grants.sql']) {
    await db.exec(fs.readFileSync(path.join(root, 'drizzle/migrations', name), 'utf8'));
  }
  assert.equal((await db.query("SELECT has_table_privilege('authenticated','public.companies','SELECT') AS allowed")).rows[0].allowed, false, 'Historical revoke must reproduce');
  const files = fs.readdirSync(path.join(root, 'drizzle/migrations')).filter(n => /^\d+_restore_company_select_access\.sql$/.test(n));
  assert.equal(files.length, 1);
  await db.exec(fs.readFileSync(path.join(root, 'drizzle/migrations', files[0]), 'utf8'));
  for (const role of ['anon','authenticated']) {
    assert.equal((await db.query(`SELECT has_table_privilege('${role}','public.companies','SELECT') AS allowed`)).rows[0].allowed, true);
  }
  assert.equal((await db.query("SELECT has_table_privilege('anon','public.company_signup_attribution','SELECT') AS allowed")).rows[0].allowed, false);
  assert.equal((await db.query("SELECT has_table_privilege('authenticated','public.company_signup_attribution','INSERT') AS allowed")).rows[0].allowed, false);
  await db.exec("SET ROLE authenticated; SELECT set_config('test.uid','00000000-0000-4000-8000-000000000010',false);");
  assert.deepEqual((await db.query('SELECT * FROM public.companies')).rows.map(r => r.name), ['Own company'], 'Wildcard reads work and other companies remain isolated');
  await db.exec("RESET ROLE; SET ROLE anon; SELECT set_config('test.uid','',false);");
  assert.equal((await db.query('SELECT * FROM public.companies')).rows.length, 0, 'Anonymous role has no company rows');
  await db.close();
  console.log('Migration replay: historical failure reproduced, SELECT restored, RLS and attribution grants preserved');
})().catch(e => { console.error(e.message); process.exitCode = 1; });