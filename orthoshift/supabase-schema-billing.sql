-- ═══════════════════════════════════════════════════════════════════════════
--  OrthoShift — Medicaid Billing & Claims schema
--  Run this in the Supabase SQL Editor AFTER the main OrthoShift schema
--  (it depends on the existing `profiles` table for admin-role RLS checks).
-- ═══════════════════════════════════════════════════════════════════════════

-- ─── Helper: is the current user an admin? ──────────────────────────────────
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'admin'
  );
$$;

-- ─── 1. Procedure codes (CDT fee schedule) ──────────────────────────────────
create table if not exists public.procedure_codes (
  code         text primary key,
  description  text        not null,
  category     text        not null default 'orthodontic',  -- diagnostic | orthodontic
  default_fee  numeric(10,2) not null default 0,
  active       boolean     not null default true,
  sort_order   int         not null default 0
);

-- ─── 2. Claims (one per patient / date of service submission) ───────────────
create table if not exists public.claims (
  id              uuid primary key default gen_random_uuid(),
  patient_name    text        not null,
  patient_dob     date,
  medicaid_id     text,
  date_of_service date        not null,
  office_abbr     text,
  provider        text,
  claim_number    text,                     -- payer / clearinghouse reference
  status          text        not null default 'draft',
                  -- draft | submitted | paid | partial | denied | appealed
  submitted_date  date,
  total_billed    numeric(10,2) not null default 0,
  total_paid      numeric(10,2) not null default 0,
  notes           text,
  created_at      timestamptz not null default now(),
  created_by      uuid references public.profiles(id)
);

create index if not exists claims_status_idx on public.claims(status);
create index if not exists claims_dos_idx    on public.claims(date_of_service);

-- ─── 3. Claim line items (one CDT code per row) ─────────────────────────────
create table if not exists public.claim_lines (
  id            uuid primary key default gen_random_uuid(),
  claim_id      uuid not null references public.claims(id) on delete cascade,
  code          text not null references public.procedure_codes(code),
  description   text not null,               -- snapshot at time of billing
  tooth         text,                        -- tooth / quadrant if applicable
  fee           numeric(10,2) not null default 0,   -- amount billed
  allowed       numeric(10,2),                       -- Medicaid allowed amount
  paid          numeric(10,2) not null default 0,    -- amount paid on this line
  status        text not null default 'pending',     -- pending | paid | denied
  denial_reason text
);

create index if not exists claim_lines_claim_idx on public.claim_lines(claim_id);
create index if not exists claim_lines_code_idx  on public.claim_lines(code);

-- ─── 4. Payments / remittances received from Medicaid ───────────────────────
create table if not exists public.payments (
  id          uuid primary key default gen_random_uuid(),
  claim_id    uuid not null references public.claims(id) on delete cascade,
  amount      numeric(10,2) not null default 0,
  paid_date   date not null,
  method      text not null default 'EFT',   -- EFT | Check | Other
  reference   text,                          -- check # / EFT trace / EOB #
  notes       text,
  created_at  timestamptz not null default now(),
  created_by  uuid references public.profiles(id)
);

create index if not exists payments_claim_idx on public.payments(claim_id);

-- ─── Row Level Security ─────────────────────────────────────────────────────
alter table public.procedure_codes enable row level security;
alter table public.claims          enable row level security;
alter table public.claim_lines     enable row level security;
alter table public.payments        enable row level security;

-- Procedure codes: any signed-in user can read; only admins can change.
drop policy if exists codes_read  on public.procedure_codes;
drop policy if exists codes_write on public.procedure_codes;
create policy codes_read  on public.procedure_codes for select to authenticated using (true);
create policy codes_write on public.procedure_codes for all    to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- Claims / lines / payments: admins only (billing is not staff-facing).
drop policy if exists claims_admin       on public.claims;
drop policy if exists claim_lines_admin  on public.claim_lines;
drop policy if exists payments_admin     on public.payments;
create policy claims_admin      on public.claims      for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy claim_lines_admin on public.claim_lines for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy payments_admin    on public.payments    for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- ─── Seed the CDT codes this practice uses ──────────────────────────────────
-- default_fee values are placeholders — edit them in the app's Fee Schedule
-- tab (or here) to match your practice's billed amounts.
insert into public.procedure_codes (code, description, category, default_fee, sort_order) values
  ('D0330', 'Panoramic radiographic image',                                       'diagnostic',   150.00, 10),
  ('D0340', '2D cephalometric radiographic image — acquisition, measurement & analysis', 'diagnostic', 125.00, 20),
  ('D0350', '2D oral/facial photographic image obtained intra-orally or extra-orally',   'diagnostic',  60.00, 30),
  ('D0470', 'Diagnostic casts',                                                    'diagnostic',   90.00, 40),
  ('D8010', 'Limited orthodontic treatment of the primary dentition',             'orthodontic', 1200.00, 50),
  ('D8020', 'Limited orthodontic treatment of the transitional dentition',        'orthodontic', 1500.00, 60),
  ('D8080', 'Comprehensive orthodontic treatment of the adolescent dentition',    'orthodontic', 5500.00, 70),
  ('D8660', 'Pre-orthodontic treatment examination to monitor growth & development','orthodontic',  95.00, 80),
  ('D8670', 'Periodic orthodontic treatment visit',                               'orthodontic',  250.00, 90),
  ('D8680', 'Orthodontic retention — removal of appliances & placement of retainer(s)', 'orthodontic', 650.00, 100)
on conflict (code) do nothing;
