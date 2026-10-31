// Isolated PostgreSQL tests using exact function definitions exported from the live DB.
// Install @electric-sql/pglite in a temporary directory; pass its module path and exports directory.
const { PGlite } = require(process.argv[2]);
const fs = require('node:fs');
const definitions = process.argv[3];
(async () => {
  const db = new PGlite();
  await db.exec(`
    create schema auth;
    create function auth.uid() returns uuid language sql as $$ select '00000000-0000-4000-8000-000000000010'::uuid $$;
    create function auth.role() returns text language sql as $$ select 'service_role'::text $$;
    create table companies(id uuid primary key,name text,is_demo boolean default false,is_internal boolean default false,billing_exempt boolean default false,stripe_subscription_id text,subscription_status text,subscription_source text,lifecycle_state text,requires_payment_method boolean,billing_block_after timestamptz,billing_notice_sent_at timestamptz,billing_grace_started_at timestamptz,payment_status text,exploitatievergunning_nummer text);
    create table user_roles(user_id uuid,role text,company_id uuid);
    create table drivers(id uuid,user_id uuid,company_id uuid,bestuurderspasnummer text);
    create function has_role(uuid,text) returns boolean language sql as $$select false$$;
    create function get_user_company_id(uuid) returns uuid language sql as $$select null::uuid$$;
    create table rides(id uuid,company_id uuid,ride_status text,driver_id uuid,vehicle_id uuid,ritnummer text,start_time timestamptz,start_lat float8,start_lng float8,chiron_status text);
    create table chiron_outbox(id uuid,company_id uuid,ride_id uuid,ritnummer text,message_type text,payload jsonb,broncreatiedatum timestamptz);
    create table company_api_credentials(company_id uuid,provider text,is_active boolean,environment text);
    create table vehicles(id uuid,nummerplaat text);
    create table assignments(driver_id uuid,vehicle_id uuid,is_active boolean);
  `);
  for (const file of ['gate.sql', 'refresh.sql', 'admin_set.sql', 'ride_gate.sql', 'chiron_gate.sql', 'start.sql', 'confirm.sql']) await db.exec(fs.readFileSync(`${definitions}/${file}`, 'utf8'));
  await db.exec(fs.readFileSync(`${__dirname}/billing_gate.sql`, 'utf8'));
  await db.exec(fs.readFileSync(`${__dirname}/billing_admin_deadline.sql`, 'utf8'));
  await db.exec(fs.readFileSync(`${__dirname}/billing_grace_refresh.sql`, 'utf8'));
  console.log('Billing eligibility, automatic grace, reset and extension-only rules passed');
  await db.exec(`
    insert into companies(id,subscription_source,lifecycle_state,requires_payment_method,billing_grace_started_at,billing_block_after) values ('00000000-0000-4000-8000-000000000001','manual','cancelled',false,now()-interval '14 days',now());
    insert into drivers(id,user_id,company_id) values ('00000000-0000-4000-8000-000000000020','00000000-0000-4000-8000-000000000010','00000000-0000-4000-8000-000000000001');
    insert into rides(id,company_id,ride_status,driver_id) values ('00000000-0000-4000-8000-000000000030','00000000-0000-4000-8000-000000000001','assigned','00000000-0000-4000-8000-000000000020');
    create trigger enforce_ride_billing_gate before insert or update of ride_status on rides for each row execute function enforce_ride_billing_gate();
  `);
  async function blocked(sql) { try { await db.exec(sql); throw Error('Expected BILLING_BLOCKED'); } catch (e) { if (e.message !== 'BILLING_BLOCKED') throw e; } }
  await blocked("insert into rides(company_id,ride_status) values ('00000000-0000-4000-8000-000000000001','assigned')");
  await blocked("select start_ride('00000000-0000-4000-8000-000000000030',now(),51,3,false)");
  await blocked("select start_ride('00000000-0000-4000-8000-000000000030',now()-interval '1 minute',51,3,true)");
  await db.exec("select _chiron_ride_gate(r,false,false) from rides r; update rides set ride_status='arrived'; update rides set ride_status='completed';");
  console.log('INSERT and online/offline start blocked; completion authorization and arrived/completed updates allowed');
  await db.exec("insert into company_api_credentials values ('00000000-0000-4000-8000-000000000001','chiron',true,'production'); update drivers set bestuurderspasnummer='TESTPASS'; insert into vehicles values ('00000000-0000-4000-8000-000000000040','1TEST123'); insert into assignments values ('00000000-0000-4000-8000-000000000020','00000000-0000-4000-8000-000000000040',true); update companies set billing_grace_started_at=now(),billing_block_after=null,exploitatievergunning_nummer='TEST-PERMIT'; insert into rides(id,company_id,ride_status,driver_id) values ('00000000-0000-4000-8000-000000000031','00000000-0000-4000-8000-000000000001','assigned','00000000-0000-4000-8000-000000000020'); select start_ride('00000000-0000-4000-8000-000000000031',now(),51,3,false); update rides set ride_status='arrived' where id='00000000-0000-4000-8000-000000000031'; update rides set ride_status='completed' where id='00000000-0000-4000-8000-000000000031';");
  console.log('During grace with deadline: ride INSERT, start, arrival and completion allowed');
  const snapshot = `${definitions}/companies.json`;
  if (fs.existsSync(snapshot)) {
    await db.exec('drop trigger enforce_ride_billing_gate on rides; delete from companies;');
    for (const c of JSON.parse(fs.readFileSync(snapshot, 'utf8'))) {
      const columns = Object.keys(c);
      await db.query(`insert into companies(${columns.join(',')}) values (${columns.map((_, i) => '$' + (i + 1)).join(',')})`, Object.values(c));
    }
    console.log('Current companies evaluated by exact gate:', JSON.stringify((await db.query("select name,billing_gate_status(id) gate from companies where billing_gate_status(id)->>'state'<>'ok' order by name")).rows));
  }
  await db.close();
})().catch(e => { console.error(e.message); process.exitCode = 1; });