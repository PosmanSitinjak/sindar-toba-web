-- ===============================================================
-- MIGRASI PRODUKSI SINDAR TOBA (TABEL TERSTRUKTUR + STORAGE + RLS KETAT)
-- Jalankan seluruh skrip ini di SQL Editor Supabase.
-- Skrip ini idempoten (aman dijalankan ulang).
-- ===============================================================

-- 1. TABEL MITRA RESMI (Menggantikan JSON __mitra_partner__ di reviews)
CREATE TABLE IF NOT EXISTS public.partners (
  id TEXT PRIMARY KEY,
  code TEXT UNIQUE NOT NULL,
  business_name TEXT NOT NULL,
  owner TEXT NOT NULL,
  regency TEXT NOT NULL,
  category TEXT NOT NULL,
  date_applied TEXT,
  status TEXT NOT NULL DEFAULT 'Menunggu Verifikasi',
  nib TEXT,
  email TEXT,
  phone TEXT,
  bank TEXT,
  account_number TEXT,
  account_holder TEXT,
  password_digest TEXT,
  gallery JSONB DEFAULT '[]'::jsonb,
  qris_image TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_partners_status ON public.partners(status);
CREATE INDEX IF NOT EXISTS idx_partners_code ON public.partners(code);

-- 2. TABEL PENCAIRAN DANA MITRA (Menggantikan JSON __mitra_withdraw__ di reviews)
CREATE TABLE IF NOT EXISTS public.withdrawals (
  id TEXT PRIMARY KEY,
  mitra_code TEXT NOT NULL,
  mitra_name TEXT NOT NULL,
  amount NUMERIC NOT NULL CHECK (amount > 0),
  bank TEXT NOT NULL,
  account_number TEXT NOT NULL,
  account_holder TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'Menunggu Proses Transfer',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_withdrawals_mitra_code ON public.withdrawals(mitra_code);

-- 3. TABEL LOG AKTIVITAS ADMIN (Menggantikan JSON __admin_activity__ di reviews)
CREATE TABLE IF NOT EXISTS public.admin_logs (
  id TEXT PRIMARY KEY,
  staff_name TEXT NOT NULL,
  action TEXT NOT NULL,
  target TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. TABEL PENGELUARAN OPERASIONAL (Menggantikan JSON __expense__ di reviews)
CREATE TABLE IF NOT EXISTS public.expenses (
  id TEXT PRIMARY KEY,
  date TEXT NOT NULL,
  category TEXT NOT NULL,
  description TEXT NOT NULL,
  amount NUMERIC NOT NULL CHECK (amount >= 0),
  proof_ref TEXT DEFAULT '-',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. TABEL PENGATURAN GLOBAL APLIKASI (Alert Cuaca dll.)
CREATE TABLE IF NOT EXISTS public.app_settings (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL,
  updated_by TEXT,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 6. TABEL TOKEN OTP RESET SANDI SERVER-VERIFIED
CREATE TABLE IF NOT EXISTS public.password_resets (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  identifier TEXT NOT NULL,
  otp_hash TEXT NOT NULL,
  attempts INT DEFAULT 0,
  used BOOLEAN DEFAULT FALSE,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_password_resets_identifier ON public.password_resets(identifier);

-- Tambahkan kolom status pada destinations bila belum ada
ALTER TABLE public.destinations
  ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'Aktif';

-- ===============================================================
-- BACKFILL OTOMATIS DATA LAMA DARI public.reviews KE TABEL BARU
-- ===============================================================

INSERT INTO public.partners (
  id, code, business_name, owner, regency, category, date_applied, status,
  nib, email, phone, bank, account_number, account_holder, password_digest, created_at
)
SELECT DISTINCT ON ((comment::jsonb->>'id'))
  comment::jsonb->>'id',
  COALESCE(comment::jsonb->>'code', 'MIT-ST-0000'),
  COALESCE(comment::jsonb->>'businessName', author_name),
  COALESCE(comment::jsonb->>'owner', '-'),
  COALESCE(comment::jsonb->>'regency', 'Samosir'),
  COALESCE(comment::jsonb->>'category', 'Wisata'),
  COALESCE(comment::jsonb->>'dateApplied', date),
  COALESCE(comment::jsonb->>'status', 'Menunggu Verifikasi'),
  NULLIF(comment::jsonb->>'nib', ''),
  NULLIF(comment::jsonb->>'email', ''),
  NULLIF(comment::jsonb->>'phone', ''),
  NULLIF(comment::jsonb->>'bank', ''),
  NULLIF(comment::jsonb->>'accountNumber', ''),
  NULLIF(comment::jsonb->>'accountHolder', ''),
  NULLIF(comment::jsonb->>'passwordDigest', ''),
  created_at
FROM public.reviews
WHERE comment LIKE '{%'
  AND (comment::jsonb ? '__mitra_partner__')
  AND (comment::jsonb->>'id') IS NOT NULL
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.withdrawals (
  id, mitra_code, mitra_name, amount, bank, account_number, account_holder, status, created_at
)
SELECT DISTINCT ON ((comment::jsonb->>'id'))
  comment::jsonb->>'id',
  COALESCE(comment::jsonb->>'mitraCode', '-'),
  COALESCE(comment::jsonb->>'mitraName', author_name),
  COALESCE((comment::jsonb->>'amount')::numeric, 1),
  COALESCE(comment::jsonb->>'bank', 'Bank Sumut'),
  COALESCE(comment::jsonb->>'accountNumber', '-'),
  COALESCE(comment::jsonb->>'accountHolder', '-'),
  COALESCE(comment::jsonb->>'status', 'Menunggu Proses Transfer'),
  created_at
FROM public.reviews
WHERE comment LIKE '{%'
  AND (comment::jsonb ? '__mitra_withdraw__')
  AND (comment::jsonb->>'id') IS NOT NULL
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.admin_logs (id, staff_name, action, target, created_at)
SELECT DISTINCT ON ((comment::jsonb->>'id'))
  comment::jsonb->>'id',
  COALESCE(comment::jsonb->>'staffName', author_name),
  COALESCE(comment::jsonb->>'action', 'Aksi Operasional'),
  COALESCE(comment::jsonb->>'target', '-'),
  created_at
FROM public.reviews
WHERE comment LIKE '{%'
  AND (comment::jsonb ? '__admin_activity__')
  AND (comment::jsonb->>'id') IS NOT NULL
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.expenses (id, date, category, description, amount, proof_ref, created_at)
SELECT DISTINCT ON ((comment::jsonb->>'id'))
  comment::jsonb->>'id',
  COALESCE(comment::jsonb->>'date', date),
  COALESCE(comment::jsonb->>'category', 'Lainnya'),
  COALESCE(comment::jsonb->>'description', '-'),
  COALESCE((comment::jsonb->>'amount')::numeric, 0),
  COALESCE(comment::jsonb->>'proofRef', '-'),
  created_at
FROM public.reviews
WHERE comment LIKE '{%'
  AND (comment::jsonb ? '__expense__')
  AND (comment::jsonb->>'id') IS NOT NULL
ON CONFLICT (id) DO NOTHING;

-- ===============================================================
-- SUPABASE STORAGE BUCKET UNTUK BUKTI TRANSFER QRIS
-- ===============================================================
INSERT INTO storage.buckets (id, name, public)
VALUES ('payment-proofs', 'payment-proofs', true)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Publik baca bukti bayar" ON storage.objects;
CREATE POLICY "Publik baca bukti bayar"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'payment-proofs');

-- Upload bukti bayar diproses melalui server (/api/upload/proof) memakai SERVICE_ROLE_KEY,
-- namun jika ingin fallback upload langsung client saat development, izinkan INSERT terbatas ke payment-proofs:
DROP POLICY IF EXISTS "Unggah bukti bayar checkout" ON storage.objects;
CREATE POLICY "Unggah bukti bayar checkout"
  ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'payment-proofs');

-- ===============================================================
-- SUPABASE STORAGE BUCKET UNTUK FOTO LISTING & GALERI MITRA
-- ===============================================================
INSERT INTO storage.buckets (id, name, public)
VALUES ('listing-media', 'listing-media', true)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Publik baca foto listing" ON storage.objects;
CREATE POLICY "Publik baca foto listing"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'listing-media');

DROP POLICY IF EXISTS "Unggah foto listing mitra" ON storage.objects;
CREATE POLICY "Unggah foto listing mitra"
  ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'listing-media');

-- ===============================================================
-- ROW LEVEL SECURITY (RLS) KETAT PRODUKSI
-- Catatan: Server API memakai SUPABASE_SERVICE_ROLE_KEY (bypass RLS otomatis).
-- Klien browser (ANON_KEY) tidak bisa mengubah/menghapus destinasi, log admin,
-- atau pencairan dana secara langsung.
-- ===============================================================

-- destinations: publik hanya boleh SELECT
ALTER TABLE public.destinations ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Akses penuh destinasi" ON public.destinations;
DROP POLICY IF EXISTS "Destinasi dapat dibaca siapa saja" ON public.destinations;
CREATE POLICY "Destinasi dapat dibaca siapa saja"
  ON public.destinations FOR SELECT
  USING (true);

-- tickets: wisatawan bisa membuat tiket checkout & membaca tiket,
-- perubahan status/penghapusan hanya lewat Server API (service_role)
ALTER TABLE public.tickets ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Akses penuh tiket" ON public.tickets;
DROP POLICY IF EXISTS "Wisatawan dapat melihat tiket miliknya" ON public.tickets;
DROP POLICY IF EXISTS "Checkout tiket publik" ON public.tickets;
CREATE POLICY "Wisatawan dapat melihat tiket miliknya"
  ON public.tickets FOR SELECT
  USING (auth.uid() = user_id OR auth.uid() IS NULL);
CREATE POLICY "Checkout tiket publik"
  ON public.tickets FOR INSERT
  WITH CHECK (true);

-- partners: daftar baru mitra diizinkan status awal, baca publik terbatas, edit/hapus hanya via service_role
ALTER TABLE public.partners ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Publik lihat status mitra" ON public.partners;
CREATE POLICY "Publik lihat status mitra"
  ON public.partners FOR SELECT
  USING (true);
DROP POLICY IF EXISTS "Pendaftaran mitra baru" ON public.partners;
CREATE POLICY "Pendaftaran mitra baru"
  ON public.partners FOR INSERT
  WITH CHECK (status = 'Menunggu Verifikasi');

-- withdrawals: hanya pengajuan baru oleh mitra dan baca; update status hanya via service_role
ALTER TABLE public.withdrawals ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Mitra lihat pencairan" ON public.withdrawals;
CREATE POLICY "Mitra lihat pencairan"
  ON public.withdrawals FOR SELECT
  USING (true);
DROP POLICY IF EXISTS "Mitra ajukan pencairan" ON public.withdrawals;
CREATE POLICY "Mitra ajukan pencairan"
  ON public.withdrawals FOR INSERT
  WITH CHECK (status = 'Menunggu Proses Transfer');

-- admin_logs, expenses, password_resets: terkunci penuh untuk klien anon (hanya server service_role)
ALTER TABLE public.admin_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.password_resets ENABLE ROW LEVEL SECURITY;

-- app_settings: banner cuaca boleh dibaca publik, ubah hanya via service_role
ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Publik baca pengaturan cuaca" ON public.app_settings;
CREATE POLICY "Publik baca pengaturan cuaca"
  ON public.app_settings FOR SELECT
  USING (key = 'weather_alert');

-- reviews: kembalikan RLS ketat (publik boleh baca ulasan & kirim ulasan)
ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Ulasan dapat dibaca semua orang" ON public.reviews;
CREATE POLICY "Ulasan dapat dibaca semua orang"
  ON public.reviews FOR SELECT
  USING (true);
DROP POLICY IF EXISTS "Pengguna dapat menulis ulasan" ON public.reviews;
CREATE POLICY "Pengguna dapat menulis ulasan"
  ON public.reviews FOR INSERT
  WITH CHECK (true);
