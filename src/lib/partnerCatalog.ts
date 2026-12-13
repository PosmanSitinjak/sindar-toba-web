export type PartnerBookingKind =
  | "umkm"
  | "kuliner"
  | "rental_mobil"
  | "rental_motor"
  | "wisata"
  | "homestay"
  | "aktivitas";

export type CatalogSelectionMode = "multi" | "single";

export interface PartnerCatalogItem {
  id: string;
  name: string;
  description: string;
  price: number;
  unit: string;
  tag?: string;
  badgeColor?: "emerald" | "amber" | "rose" | "slate";
  supportsDuration?: boolean;
  durationLabel?: string; // e.g., "Hari", "Malam", "Jam"
  minDuration?: number;
  maxDuration?: number;
}

export interface PartnerCatalogMeta {
  kind: PartnerBookingKind;
  selectionMode: CatalogSelectionMode;
  sectionBadge: string;
  sectionTitle: string;
  sectionSubtitle: string;
  dateLabel: string;
  quantityLabel: string;
  unitNoun: string;
  supportsDuration?: boolean;
  durationLabel?: string;
  supportsServiceType?: boolean; // e.g., Makan di Tempat / Bawa Pulang for kuliner
  supportsTourismAddons?: boolean;
}

export interface PartnerCatalogResolved {
  meta: PartnerCatalogMeta;
  items: PartnerCatalogItem[];
}

export function inferBookingKind(params: {
  id?: string;
  prdGroup?: string;
  category?: string;
  title?: string;
}): PartnerBookingKind {
  const id = (params.id || "").toLowerCase();
  const prdGroup = (params.prdGroup || "").toLowerCase();
  const category = (params.category || "").toLowerCase();
  const title = (params.title || "").toLowerCase();

  if (
    id === "traveltoba-silangit" ||
    title.includes("sewa mobil") ||
    title.includes("rental mobil") ||
    category.includes("mobil") ||
    category.includes("rental mobil")
  ) {
    return "rental_mobil";
  }
  if (
    id.includes("rental") ||
    title.includes("rental motor") ||
    title.includes("sewa motor") ||
    category.includes("motor")
  ) {
    return "rental_motor";
  }
  if (
    prdGroup === "umkm" ||
    category.includes("umkm") ||
    category.includes("kriya") ||
    category.includes("kerajinan") ||
    category.includes("ulos")
  ) {
    return "umkm";
  }
  if (
    prdGroup === "kuliner" ||
    category.includes("kuliner") ||
    category.includes("resto") ||
    category.includes("kopi")
  ) {
    return "kuliner";
  }
  if (
    prdGroup === "homestay" ||
    category.includes("homestay") ||
    category.includes("villa") ||
    category.includes("penginapan")
  ) {
    return "homestay";
  }
  if (
    prdGroup === "destinasi" ||
    category.includes("geosite") ||
    category.includes("warisan budaya") ||
    category.includes("wisata")
  ) {
    return "wisata";
  }
  return "aktivitas";
}

export function buildKindMeta(kind: PartnerBookingKind): PartnerCatalogMeta {
  switch (kind) {
    case "umkm":
      return {
        kind,
        selectionMode: "multi",
        sectionBadge: "Katalog Produk UMKM",
        sectionTitle: "Pilih Produk & Jumlah Pesanan",
        sectionSubtitle:
          "Pilih produk lokal pilihan Anda dari pengrajin dan koperasi SINDAR TOBA, atur jumlahnya, lalu lanjutkan ke pembayaran.",
        dateLabel: "Tanggal Ambil / Pengiriman",
        quantityLabel: "Total Produk",
        unitNoun: "Produk",
        supportsTourismAddons: false,
      };
    case "kuliner":
      return {
        kind,
        selectionMode: "multi",
        sectionBadge: "Daftar Menu Restoran & Kedai",
        sectionTitle: "Pilih Menu Makanan & Minuman",
        sectionSubtitle:
          "Tentukan menu makanan dan minuman khas Danau Toba yang ingin Anda pesan beserta jumlah porsinya.",
        dateLabel: "Tanggal Pesanan / Kunjungan",
        quantityLabel: "Total Pesanan",
        unitNoun: "Menu",
        supportsServiceType: true,
        supportsTourismAddons: false,
      };
    case "rental_mobil":
      return {
        kind,
        selectionMode: "single",
        sectionBadge: "Armada & Layanan Transportasi",
        sectionTitle: "Pilih Jenis Mobil atau Layanan Rute",
        sectionSubtitle:
          "Pilih jenis armada dengan pengemudi lokal berpengalaman, tentukan tanggal mulai sewa, dan atur durasi pemakaian.",
        dateLabel: "Tanggal Mulai Sewa",
        quantityLabel: "Jumlah Armada",
        unitNoun: "Unit",
        supportsDuration: true,
        durationLabel: "Durasi Sewa (Hari)",
        supportsTourismAddons: false,
      };
    case "rental_motor":
      return {
        kind,
        selectionMode: "single",
        sectionBadge: "Pilihan Armada Motor & Sepeda",
        sectionTitle: "Pilih Jenis Kendaraan & Durasi Sewa",
        sectionSubtitle:
          "Pilih unit kendaraan yang sesuai kebutuhan eksplorasi Samosir, lalu tentukan tanggal dan lama sewa.",
        dateLabel: "Tanggal Mulai Sewa",
        quantityLabel: "Jumlah Unit",
        unitNoun: "Unit",
        supportsDuration: true,
        durationLabel: "Durasi Sewa",
        supportsTourismAddons: false,
      };
    case "wisata":
      return {
        kind,
        selectionMode: "single",
        sectionBadge: "Tiket & Paket Kunjungan Wisata",
        sectionTitle: "Pilih Tiket Masuk atau Paket Wisata",
        sectionSubtitle:
          "Pilih jenis tiket masuk atau paket wisata yang sesuai, lalu atur jumlah pengunjung dan tanggal kunjungan Anda.",
        dateLabel: "Tanggal Kunjungan",
        quantityLabel: "Jumlah Pengunjung",
        unitNoun: "Tiket",
        supportsTourismAddons: true,
      };
    case "homestay":
      return {
        kind,
        selectionMode: "single",
        sectionBadge: "Pilihan Kamar & Paket Menginap",
        sectionTitle: "Pilih Tipe Kamar atau Paket Homestay",
        sectionSubtitle:
          "Pilih tipe kamar atau paket menginap warga, atur tanggal check-in, dan tentukan lama menginap.",
        dateLabel: "Tanggal Check-in",
        quantityLabel: "Jumlah Kamar / Tamu",
        unitNoun: "Unit",
        supportsDuration: true,
        durationLabel: "Durasi Menginap (Malam)",
        supportsTourismAddons: true,
      };
    case "aktivitas":
    default:
      return {
        kind: "aktivitas",
        selectionMode: "single",
        sectionBadge: "Paket Wisata & Layanan Aktivitas",
        sectionTitle: "Pilih Paket Aktivitas atau Rute Tur",
        sectionSubtitle:
          "Pilih paket perjalanan, pemandu, atau wahana air Danau Toba, lalu tentukan tanggal dan jumlah peserta.",
        dateLabel: "Tanggal Aktivitas",
        quantityLabel: "Jumlah Peserta / Paket",
        unitNoun: "Paket",
        supportsTourismAddons: true,
      };
  }
}

const PARTNER_CATALOG_BY_ID: Record<string, PartnerCatalogItem[]> = {
  // =========================================================================
  // 1. HOMESTAY DESA WISATA & PENGINAPAN LOKAL (10 MITRA)
  // =========================================================================
  "homestay-amir-hakim-hariara": [
    {
      id: "hsm-amir-orang",
      name: "Menginap di Rumah Bolon + Sarapan Lokal",
      description: "Tarif per orang/malam di rumah adat Batak keluarga Samsudin Sitanggang, termasuk sarapan pagi.",
      price: 100000,
      unit: "orang/malam",
      tag: "Termasuk Sarapan",
      supportsDuration: true,
      durationLabel: "Malam",
    },
    {
      id: "hsm-amir-rombongan",
      name: "Paket Rombongan Rumah Bolon (5 Orang)",
      description: "Paket menginap rombongan keluarga atau teman (kapasitas hingga 15 orang di lokasi).",
      price: 475000,
      unit: "paket/malam",
      tag: "Hemat Rombongan",
      supportsDuration: true,
      durationLabel: "Malam",
    },
  ],
  "homestay-sopo-simarmata": [
    {
      id: "hsm-sopo-orang",
      name: "Kamar Rumah Sopo Tradisional + Sarapan",
      description: "Pengalaman menginap di arsitektur Sopo tradisional Batak Desa Hariara Pohan.",
      price: 100000,
      unit: "orang/malam",
      tag: "Termasuk Sarapan",
      supportsDuration: true,
      durationLabel: "Malam",
    },
    {
      id: "hsm-sopo-keluarga",
      name: "Paket 1 Unit Sopo (Hingga 4 Tamu)",
      description: "Sewa satu area Sopo keluarga lengkap sarapan dan pendampingan wisata desa adat.",
      price: 380000,
      unit: "unit/malam",
      tag: "Keluarga",
      supportsDuration: true,
      durationLabel: "Malam",
    },
  ],
  "homestay-rumah-bolon-huta-tinggi": [
    {
      id: "hsm-huta-kamar",
      name: "Kamar Rumah Bolon Desa Wisata Huta Tinggi",
      description: "Kamar homestay adat berlatar Gunung Pusuk Buhit lengkap dengan sarapan lokal.",
      price: 200000,
      unit: "kamar/malam",
      tag: "Desa Wisata ADWI",
      supportsDuration: true,
      durationLabel: "Malam",
    },
    {
      id: "hsm-huta-edukasi",
      name: "Paket Menginap + Edukasi Dali ni Horbo",
      description: "Kamar Rumah Bolon plus sesi wisata edukasi memerah susu kerbau & pembuatan keju Batak.",
      price: 300000,
      unit: "paket/malam",
      tag: "Rekomendasi",
      supportsDuration: true,
      durationLabel: "Malam",
    },
  ],
  "romlan-guesthouse-tuktuk": [
    {
      id: "hsm-romlan-std",
      name: "Kamar Standar Tepi Danau",
      description: "Kamar nyaman beratap tradisional Batak dengan akses pantai danau privat & pinjam kano gratis.",
      price: 150000,
      unit: "kamar/malam",
      tag: "Gratis Kano",
      supportsDuration: true,
      durationLabel: "Malam",
    },
    {
      id: "hsm-romlan-dlx",
      name: "Kamar Lakefront Balkon / Keluarga",
      description: "Kamar menghadap langsung Danau Toba dengan akses Wi-Fi dan restoran Tuktuk Siadong.",
      price: 400000,
      unit: "kamar/malam",
      tag: "View Danau",
      supportsDuration: true,
      durationLabel: "Malam",
    },
  ],
  "ecovillage-silimalombu": [
    {
      id: "hsm-eco-pondok",
      name: "Pondok Ecovillage Organik + Buffet Kebun",
      description: "Penginapan zero-waste tepi danau termasuk sajian buffet organik hasil kebun komunitas.",
      price: 255000,
      unit: "orang/malam",
      tag: "Organik & Zero-Waste",
      supportsDuration: true,
      durationLabel: "Malam",
    },
    {
      id: "hsm-eco-retreat",
      name: "Kamar Lakefront Retreat + Workshop Herbal",
      description: "Menginap lengkap yoga pagi, tur kebun botani, dan workshop teh herbal / minyak kemiri.",
      price: 567500,
      unit: "paket/malam",
      tag: "Paket Lengkap",
      supportsDuration: true,
      durationLabel: "Malam",
    },
  ],
  "hasian-homestay-meat": [
    {
      id: "hsm-hasian-kamar",
      name: "Kamar Keluarga (Kapasitas 3 Orang)",
      description: "Homestay warga di lembah pesisir Desa Wisata Meat dekat sentra penenun ulos.",
      price: 300000,
      unit: "kamar/malam",
      tag: "Desa Wisata Meat",
      supportsDuration: true,
      durationLabel: "Malam",
    },
  ],
  "homestay-pinus-taman-eden": [
    {
      id: "hsm-eden-kamar",
      name: "Kamar Keluarga Hutan Pinus Taman Eden 100",
      description: "Penginapan bernuansa hutan pinus dekat Air Terjun 7 Tingkat dan Kafe Shacky House.",
      price: 350000,
      unit: "kamar/malam",
      tag: "Incl. Akses Kawasan",
      supportsDuration: true,
      durationLabel: "Malam",
    },
  ],
  "homestay-sigapiton-toba": [
    {
      id: "hsm-sigapiton-std",
      name: "Kamar Homestay Warga Lembah Sigapiton",
      description: "Kamar nyaman rumah warga dengan suasana pedesaan tenang dan akses pantai danau.",
      price: 150000,
      unit: "kamar/malam",
      tag: "Lembah Hijau",
      supportsDuration: true,
      durationLabel: "Malam",
    },
    {
      id: "hsm-sigapiton-tur",
      name: "Kamar Keluarga + Tur Edukasi Desa Wisata",
      description: "Kamar berkapasitas lebih luas lengkap pendampingan jelajah desa wisata Sigapiton.",
      price: 350000,
      unit: "paket/malam",
      tag: "Termasuk Tur Desa",
      supportsDuration: true,
      durationLabel: "Malam",
    },
  ],
  "homestay-dolok-pottas-humbahas": [
    {
      id: "hsm-pottas-kamar",
      name: "Kamar Homestay 3×4m + Sarapan Pagi",
      description: "Spring bed, kipas angin, TV, perlengkapan mandi, sarapan pagi dekat jalur sunrise Dolok Pottas.",
      price: 150000,
      unit: "kamar/malam",
      tag: "Termasuk Sarapan",
      supportsDuration: true,
      durationLabel: "Malam",
    },
  ],
  "homestay-silalahi-iii-dairi": [
    {
      id: "hsm-silalahi-kamar",
      name: "Kamar Penginapan Pesisir Tao Silalahi",
      description: "Akomodasi desa wisata tepi danau jernih Tao Silalahi dilengkapi Wi-Fi, TV, dan area berkemah.",
      price: 350000,
      unit: "kamar/malam",
      tag: "Tepi Danau",
      supportsDuration: true,
      durationLabel: "Malam",
    },
  ],

  // =========================================================================
  // 2. UMKM KRIYA & OLEH-OLEH KHAS (10 MITRA)
  // =========================================================================
  "ulos-harungguan-samosir": [
    {
      id: "umk-harungguan-dompet",
      name: "Dompet & Aksesori Etnik Motif Ulos",
      description: "Kerajinan tangan etnik motif ulos buatan kelompok pengrajin Samosir.",
      price: 50000,
      unit: "pcs",
      tag: "Suvenir Favorit",
    },
    {
      id: "umk-harungguan-peci",
      name: "Peci / Tas Slempang Motif Ulos",
      description: "Produk diversifikasi fashion ulos praktis untuk dipakai harian atau oleh-oleh.",
      price: 150000,
      unit: "pcs",
      tag: "Fashion Etnik",
    },
    {
      id: "umk-harungguan-kemeja",
      name: "Kemeja / Kebaya Motif Ulos",
      description: "Busana modern beraksen kain ulos binaan daerah Samosir.",
      price: 300000,
      unit: "potong",
      tag: "Karya Pengrajin",
    },
    {
      id: "umk-harungguan-kain",
      name: "Kain Ulos Adat Tradisional",
      description: "Kain ulos tenun adat Samosir koleksi pengrajin Ulos Harungguan.",
      price: 500000,
      unit: "lembar",
      tag: "Tenun Adat",
    },
  ],
  "kampung-ulos-huta-raja": [
    {
      id: "umk-hutaraja-selendang",
      name: "Selendang Tenun Gedogan Huta Raja",
      description: "Selendang tenun tangan asli karya penenun Kampung Ulos Huta Raja.",
      price: 75000,
      unit: "lembar",
      tag: "Terlaris",
    },
    {
      id: "umk-hutaraja-workshop",
      name: "Sesi Belajar Menenun Ulos + Kenang-kenangan",
      description: "Workshop edukasi merajut langsung dengan alat tenun gedogan bersama penenun lokal.",
      price: 150000,
      unit: "sesi/orang",
      tag: "Edukasi Budaya",
    },
    {
      id: "umk-hutaraja-sibolang",
      name: "Kain Ulos Sibolang / Ragidup Pilihan",
      description: "Kain ulos adat autentik ditenun langsung di pelataran Rumah Bolon Samosir.",
      price: 500000,
      unit: "lembar",
      tag: "Warisan Adat",
    },
  ],
  "dame-ulos-tarutung": [
    {
      id: "umk-dame-suvenir",
      name: "Aksesori & Suvenir Tenun Ulos KKI",
      description: "Suvenir kriya tenun ringan kurasi Karya Kreatif Indonesia (KKI) asal Tarutung.",
      price: 30000,
      unit: "pcs",
      tag: "Kurasi KKI",
    },
    {
      id: "umk-dame-selendang",
      name: "Selendang Ulos Tenun Tarutung",
      description: "Selendang tenun halus motif khas Batak Toba buatan pengrajin Dame Ulos.",
      price: 150000,
      unit: "lembar",
      tag: "Favorit Wisatawan",
    },
    {
      id: "umk-dame-pengantin",
      name: "Ulos Tenun Tangan Penuh / Adat",
      description: "Kain ulos tenun tangan penuh kualitas premium untuk acara adat dan koleksi.",
      price: 450000,
      unit: "lembar",
      tag: "Premium",
    },
  ],
  "sitalbak-kopi-lintong": [
    {
      id: "umk-lintong-cup",
      name: "Seduh & Cupping Kopi Arabika Lintong",
      description: "Nikmati sajian seduh segar biji Arabika dataran tinggi Humbang Hasundutan di kedai koperasi.",
      price: 35000,
      unit: "cup/sesi",
      tag: "Kedai Koperasi",
    },
    {
      id: "umk-lintong-250g",
      name: "Kopi Arabika Lintong Kemasan 250g",
      description: "Pilihan biji sangrai (roasted bean) atau bubuk halus kemasan praktis 250 gram.",
      price: 55000,
      unit: "kemasan",
      tag: "Terlaris",
    },
    {
      id: "umk-lintong-1kg",
      name: "Kopi Arabika Lintong Kemasan 1 kg",
      description: "Kemasan ekonomis 1 kilogram langsung dari Koperasi Kopi Lintong Humbahas.",
      price: 280000,
      unit: "kemasan 1kg",
      tag: "Oleh-Oleh Besar",
    },
  ],
  "poda-coffee-dairi-chocolate": [
    {
      id: "umk-poda-cup",
      name: "Minuman Seduh Poda Coffee Sidikalang",
      description: "Seduhan kopi Sidikalang olahan lokal langsung dari gerai Poda Agro.",
      price: 10000,
      unit: "cup",
      tag: "Kopi Lokal",
    },
    {
      id: "umk-poda-choco",
      name: "Dairi Chocolate Artisan Bar",
      description: "Cokelat artisan pertama Kabupaten Dairi yang cocok menjadi oleh-oleh khas.",
      price: 25000,
      unit: "batang",
      tag: "Cokelat Dairi",
    },
    {
      id: "umk-poda-pack",
      name: "Kopi Sidikalang Kemasan Oleh-Oleh 200g",
      description: "Bubuk kopi Sidikalang pilihan dalam kemasan kedap udara tahan perjalanan.",
      price: 35000,
      unit: "kemasan",
      tag: "Tahan Lama",
    },
  ],
  "kopi-hutapaung-samosir": [
    {
      id: "umk-hutapaung-bubuk",
      name: "Kopi Hutapaung Bubuk Kemasan 200g",
      description: "Kopi lokal Pulau Samosir olahan UD. Indokopi Halomoan Jaya binaan KKI.",
      price: 75000,
      unit: "kemasan",
      tag: "Halal & KKI",
    },
    {
      id: "umk-hutapaung-bean",
      name: "Kopi Hutapaung Roasted Bean 250g",
      description: "Biji kopi sangrai utuh khas Samosir kemasan 250 gram beraroma kuat.",
      price: 90000,
      unit: "kemasan",
      tag: "Whole Bean",
    },
  ],
  "batikta-balige": [
    {
      id: "umk-batikta-kemeja",
      name: "Kemeja Batik Cap Motif Gorga Batak",
      description: "Kemeja etnik modern bermotif ukiran Gorga Batak produksi sentra Batikta Balige.",
      price: 150000,
      unit: "potong",
      tag: "Halal · Fashion",
    },
    {
      id: "umk-batikta-outer",
      name: "Dress / Outer Tenun Ulos Kontemporer",
      description: "Perpaduan kain tenun ulos dan potongan busana modern siap pakai.",
      price: 300000,
      unit: "potong",
      tag: "Best Seller",
    },
    {
      id: "umk-batikta-jaket",
      name: "Jaket Etnik Gorga & Ulos Premium",
      description: "Jaket etnik berkarakter dengan detail tenun ulos & batik tulis Gorga Balige.",
      price: 500000,
      unit: "potong",
      tag: "Eksklusif",
    },
  ],
  "boan-oleh-oleh-toba": [
    {
      id: "umk-boan-camilan",
      name: "Sasagun / Tipa-tipa / Kacang Pesta",
      description: "Camilan tradisional khas Toba dalam kemasan praktis siap bawa ke Bandara Silangit.",
      price: 15000,
      unit: "kemasan",
      tag: "Halal · Favorit",
    },
    {
      id: "umk-boan-kopi",
      name: "Kopi Toba Kemasan Oleh-Oleh BOAN",
      description: "Kopi lokal pilihan UMKM Toba dalam kemasan modern oleh-oleh Balige.",
      price: 45000,
      unit: "kemasan",
      tag: "Oleh-Oleh Toba",
    },
    {
      id: "umk-boan-bolu",
      name: "Bolu Gulung Hutanta Khas Balige",
      description: "Bolu lembut signature oleh-oleh BOAN Balige dengan cita rasa autentik.",
      price: 75000,
      unit: "kotak",
      tag: "Terlaris",
    },
  ],
  "kacang-rondam-ud-lambok": [
    {
      id: "umk-rondam-250",
      name: "Kacang Rondam Sangrai Pasir 250g",
      description: "Camilan legendaris Pangururan Samosir yang disangrai pasir secara tradisional.",
      price: 15000,
      unit: "bungkus",
      tag: "Halal · Asli Samosir",
    },
    {
      id: "umk-rondam-500",
      name: "Kacang Rondam Kemasan Besar 500g",
      description: "Ukuran lebih puas untuk dinikmati bersama keluarga di perjalanan.",
      price: 30000,
      unit: "bungkus",
      tag: "Hemat",
    },
    {
      id: "umk-rondam-paket",
      name: "Paket Oleh-Oleh 5 Bungkus Kacang Rondam",
      description: "Paket bundling 5 bungkus rapi siap dijadikan buah tangan dari Pulau Samosir.",
      price: 75000,
      unit: "paket",
      tag: "Paket Keluarga",
    },
  ],
  "food-mora-toba-andaliman": [
    {
      id: "umk-mora-sambal",
      name: "Sambal Andaliman Botolan Khas Batak",
      description: "Sambal rempah andaliman kemasan botol tersegel rapat dan tahan perjalanan jauh.",
      price: 25000,
      unit: "botol",
      tag: "Halal · Bestseller",
    },
    {
      id: "umk-mora-teri",
      name: "Teri Andaliman & Kacang Garing Toba",
      description: "Lauk & taburan praktis renyah dengan sensasi getir andaliman asli Porsea.",
      price: 35000,
      unit: "kemasan",
      tag: "Siap Santap",
    },
    {
      id: "umk-mora-bundle",
      name: "Paket Duet Sambal + Teri Andaliman",
      description: "Kombinasi favorit oleh-oleh kuliner praktis khas Toba produksi Food Mora.",
      price: 50000,
      unit: "paket",
      tag: "Hemat",
    },
  ],

  // =========================================================================
  // 3. RESTORAN & KULINER KHAS (10 MITRA)
  // =========================================================================
  "pizza-andaliman-balige": [
    {
      id: "kul-pizza-slice",
      name: "Pizza Andaliman Personal / Loyang Kecil",
      description: "Pizza tipis renyah dengan racikan bumbu rempah andaliman khas Batak.",
      price: 35000,
      unit: "porsi",
      tag: "Halal · Signature",
      badgeColor: "emerald",
    },
    {
      id: "kul-pizza-whole",
      name: "Pizza Andaliman Loyang Utuh (8 Potong)",
      description: "Ukuran loyang penuh untuk disantap beramai-ramai bersama keluarga atau teman.",
      price: 65000,
      unit: "loyang",
      tag: "Halal · Sharing",
      badgeColor: "emerald",
    },
    {
      id: "kul-pizza-ayam",
      name: "Ayam Bakar / Penyet Bumbu Andaliman + Nasi",
      description: "Menu pendamping favorit dengan sambal andaliman segar khas Balige.",
      price: 45000,
      unit: "porsi",
      tag: "Halal",
      badgeColor: "emerald",
    },
    {
      id: "kul-pizza-drink",
      name: "Minuman Segar (Es Teh / Jus Markisa Toba)",
      description: "Minuman penyegar pendamping sajian Pizza Andaliman.",
      price: 15000,
      unit: "gelas",
      tag: "Minuman",
    },
  ],
  "hutanta-coffee-balige": [
    {
      id: "kul-hutanta-kopi",
      name: "Kopi Toba Single Origin (Hot / Iced)",
      description: "Seduhan kopi Toba roasting sendiri oleh roastery lokal Hutanta Coffee Balige.",
      price: 25000,
      unit: "cup",
      tag: "Halal · Roastery",
      badgeColor: "emerald",
    },
    {
      id: "kul-hutanta-jamu",
      name: "Jamu Tradisional Daun Bangun-bangun",
      description: "Racikan minuman rempah sehat tradisional khas masyarakat Batak.",
      price: 20000,
      unit: "gelas",
      tag: "Herbal Khas",
    },
    {
      id: "kul-hutanta-piztak",
      name: "Piztak / Camilan Hangat Hutanta",
      description: "Hidangan pendamping ngopi sore di ruang estetik Balige.",
      price: 35000,
      unit: "porsi",
      tag: "Favorit",
    },
    {
      id: "kul-hutanta-steak",
      name: "Steak Andaliman Khas Hutanta",
      description: "Sajian utama unggulan berpadu saus lada getir andaliman aromatik.",
      price: 50000,
      unit: "porsi",
      tag: "Menu Utama",
    },
  ],
  "wisata-bagot-pangururan": [
    {
      id: "kul-bagot-nira",
      name: "Air Nira Segar (Bagot) Langsung dari Pohon",
      description: "Minuman nira enau segar alami khas Parlondut Pangururan.",
      price: 5000,
      unit: "gelas",
      tag: "Segar Alami",
    },
    {
      id: "kul-bagot-bolu",
      name: "Bolu Nira Khas Desa Parlondut",
      description: "Kue bolu rumahan dengan manis karamel alami nira enau.",
      price: 15000,
      unit: "porsi",
      tag: "Camilan Desa",
    },
    {
      id: "kul-bagot-napinadar",
      name: "Ayam Napinadar Bumbu Andaliman Otentik",
      description: "Hidangan khas Batak bumbu andaliman dan rempah bakar tradisional.",
      price: 30000,
      unit: "porsi",
      tag: "Menu Andalan",
    },
    {
      id: "kul-bagot-tiket",
      name: "Paket Kunjungan Kebun Bagot + 1 Gelas Nira",
      description: "Tiket masuk kawasan warung desa sekaligus menikmati segelas bagot segar.",
      price: 10000,
      unit: "orang",
      tag: "Wisata Desa",
    },
  ],
  "rm-panca-balige": [
    {
      id: "kul-panca-arsik",
      name: "Nasi + Ikan Mas Arsik Khas Balige",
      description: "Ikan mas dimasak bumbu kuning asam cekala & andaliman hingga meresap.",
      price: 35000,
      unit: "porsi",
      tag: "Khas Toba",
    },
    {
      id: "kul-panca-dali",
      name: "Dali ni Horbo (Keju Susu Kerbau Toba)",
      description: "Sajian tradisional susu kerbau rebus pendamping makan siang di RM Panca.",
      price: 25000,
      unit: "porsi",
      tag: "Tradisional",
    },
    {
      id: "kul-panca-bpk",
      name: "Paket Nasi BPK / Saksang (Non-Halal)",
      description: "Babi Panggang Karo atau Saksang lengkap sambal andaliman segar & daun ubi.",
      price: 50000,
      unit: "porsi",
      tag: "Non-Halal",
      badgeColor: "rose",
    },
    {
      id: "kul-panca-minum",
      name: "Teh Manis Panas / Dingin",
      description: "Minuman pendamping santapan rumah makan Batak.",
      price: 8000,
      unit: "gelas",
      tag: "Minuman",
    },
  ],
  "rm-lomak-tuktuk": [
    {
      id: "kul-lomak-bagor",
      name: "Porsi BaGor Sambal Andaliman (Non-Halal)",
      description: "Menu andalan RM Lomak Tuktuk dengan racikan sambal andaliman khas Samosir.",
      price: 35000,
      unit: "porsi",
      tag: "Non-Halal · Andalan",
      badgeColor: "rose",
    },
    {
      id: "kul-lomak-paket",
      name: "Paket Komplit Nasi + BaGor + Sup Hangat (Non-Halal)",
      description: "Paket lengkap makan siang atau malam di jalur lingkar Tuktuk Siadong.",
      price: 50000,
      unit: "paket",
      tag: "Non-Halal",
      badgeColor: "rose",
    },
    {
      id: "kul-lomak-sayur",
      name: "Daun Ubi Tumbuk & Kuah Kaldu Hangat",
      description: "Pelengkap sayuran rumahan Batak di meja makan RM Lomak.",
      price: 25000,
      unit: "porsi",
      tag: "Pendamping",
    },
    {
      id: "kul-lomak-minum",
      name: "Kopi Tubruk / Teh Hangat",
      description: "Minuman hangat untuk menemani suasana santai di Tuktuk.",
      price: 10000,
      unit: "gelas",
      tag: "Minuman",
    },
  ],
  "vhi-vhi-resto-tongging": [
    {
      id: "kul-vhivhi-nila",
      name: "Nila Bakar Sambal Matah Terapung + Nasi",
      description: "Ikan nila segar Teluk Tongging dibakar sambal matah di atas restoran apung tepi danau.",
      price: 75000,
      unit: "porsi",
      tag: "Halal · Best Seller",
      badgeColor: "emerald",
    },
    {
      id: "kul-vhivhi-gurami",
      name: "Gurami Arsik / Bakar Spesial Tongging",
      description: "Gurami segar pilihan dengan pilihan bumbu arsik atau bakar khas Vhi Vhi Resto.",
      price: 95000,
      unit: "porsi",
      tag: "Halal · Ikan Danau",
      badgeColor: "emerald",
    },
    {
      id: "kul-vhivhi-lobster",
      name: "Hidangan Lobster / Hasil Danau Pilihan",
      description: "Olahan spesial hasil perairan Danau Toba langsung di Teluk Tongging.",
      price: 95000,
      unit: "porsi",
      tag: "Halal · Spesial",
      badgeColor: "emerald",
    },
    {
      id: "kul-vhivhi-minum",
      name: "Es Jeruk / Teh Manis Hangat",
      description: "Minuman segar menikmati panorama Teluk Tongging.",
      price: 12000,
      unit: "gelas",
      tag: "Minuman",
    },
  ],
  "piltik-coffee-siborongborong": [
    {
      id: "kul-piltik-kopi",
      name: "Kopi Spesialti Dataran Tinggi Siborong-Borong",
      description: "Seduhan kopi arabika spesialti Tapanuli Utara dekat Bandara Silangit.",
      price: 25000,
      unit: "cup",
      tag: "Halal · Spesialti",
      badgeColor: "emerald",
    },
    {
      id: "kul-piltik-camilan",
      name: "Camilan & Roti Panggang Kedai Piltik",
      description: "Snack hangat pendamping kopi pagi maupun sore.",
      price: 15000,
      unit: "porsi",
      tag: "Halal · Snack",
    },
    {
      id: "kul-piltik-makan",
      name: "Hidangan Utama Dapur Piltik",
      description: "Menu makan hangat pengisi tenaga sebelum atau sesudah penerbangan Silangit.",
      price: 48000,
      unit: "porsi",
      tag: "Halal · Menu Utama",
    },
    {
      id: "kul-piltik-stay",
      name: "Kamar Coffee Farmstay Piltik (1 Malam)",
      description: "Menginap di kamar homestay asri kawasan kebun kopi Piltik Siborong-Borong.",
      price: 350000,
      unit: "malam",
      tag: "Farmstay",
      supportsDuration: true,
      durationLabel: "Malam",
    },
  ],
  "batak-kopi-doloksanggul": [
    {
      id: "kul-batak-manual",
      name: "Seduhan Kopi Arabika Doloksanggul",
      description: "Sajian kopi single origin dataran tinggi Humbang Hasundutan.",
      price: 12000,
      unit: "cup",
      tag: "Halal · Single Origin",
      badgeColor: "emerald",
    },
    {
      id: "kul-batak-susu",
      name: "Kopi Susu Gula Aren Lokal",
      description: "Perpaduan kopi arabika lokal dengan gula aren murni yang seimbang.",
      price: 25000,
      unit: "cup",
      tag: "Halal · Favorit",
    },
    {
      id: "kul-batak-pack",
      name: "Kemasan Kopi Bubuk / Biji Oleh-Oleh",
      description: "Bawa pulang cita rasa kopi dataran tinggi Doloksanggul dalam kemasan praktis.",
      price: 85000,
      unit: "kemasan",
      tag: "Oleh-Oleh",
    },
  ],
  "tepi-coffee-pangururan": [
    {
      id: "kul-tepi-kopi",
      name: "Kopi Spesialti Racikan Tepi Coffee",
      description: "Kopi spesialti racikan barista lokal di pusat Pangururan dekat Waterfront.",
      price: 20000,
      unit: "cup",
      tag: "Halal · Barista Lokal",
      badgeColor: "emerald",
    },
    {
      id: "kul-tepi-pastry",
      name: "Homemade Tiramisu & Pastry Kedai",
      description: "Pastry segar buatan sendiri, termasuk tiramisu favorit pengunjung.",
      price: 28000,
      unit: "porsi",
      tag: "Homemade",
    },
    {
      id: "kul-tepi-pasta",
      name: "Pasta / Fish and Chips Hangat",
      description: "Menu makan santai dari siang hingga malam di kawasan Waterfront Pangururan.",
      price: 45000,
      unit: "porsi",
      tag: "Halal · Menu Utama",
    },
  ],
  "palito-coffee-resto-pangururan": [
    {
      id: "kul-palito-kopi",
      name: "Kopi Lokal Samosir (Saji Hangat / Dingin)",
      description: "Sajian kopi lokal pilihan untuk bersantai sore hingga malam di Pasar Pangururan.",
      price: 25000,
      unit: "cup",
      tag: "Halal · Nongkrong",
    },
    {
      id: "kul-palito-makan",
      name: "Sajian Masakan Tradisional Batak",
      description: "Porsi hidangan tradisional khas Batak olahan dapur Palito Coffee & Resto.",
      price: 45000,
      unit: "porsi",
      tag: "Kuliner Batak",
    },
    {
      id: "kul-palito-paket",
      name: "Paket Santap Malam & Kopi Berdua",
      description: "Menu makanan utama plus minuman kopi/teh hangat untuk santap malam.",
      price: 75000,
      unit: "paket",
      tag: "Hemat",
    },
  ],

  // =========================================================================
  // 4. TEMPAT WISATA ALAM & BUDAYA (10 DESTINASI)
  // =========================================================================
  "bukit-holbung": [
    {
      id: "wis-holbung-masuk",
      name: "Tiket Masuk Wisatawan Savana 360°",
      description: "Akses jalur trekking puncak Bukit Holbung untuk menikmati sunrise, sunset, dan foto kaldera.",
      price: 5000,
      unit: "orang",
      tag: "Tiket Reguler",
    },
    {
      id: "wis-holbung-camping",
      name: "Tiket Masuk + Izin Area Camping Bukit",
      description: "Tiket masuk kawasan plus izin mendirikan tenda berkemah di bukit savana.",
      price: 15000,
      unit: "orang",
      tag: "Paket Camping",
    },
  ],
  "bukit-sibea-bea": [
    {
      id: "wis-sibeabea-kaki",
      name: "Tiket Masuk Pejalan Kaki",
      description: "Tiket perorangan bagi pejalan kaki menuju area pandang Patung Yesus Sibea-bea.",
      price: 5000,
      unit: "orang",
      tag: "Pejalan Kaki",
    },
    {
      id: "wis-sibeabea-motor",
      name: "Tiket Masuk Sepeda Motor + Pengendara",
      description: "Akses kendaraan roda dua menyusuri jalan berkelok ikonik Sibea-bea.",
      price: 20000,
      unit: "unit",
      tag: "Kendaraan Motor",
    },
    {
      id: "wis-sibeabea-mobil",
      name: "Tiket Masuk Mobil + Rombongan Penumpang",
      description: "Akses satu unit mobil pribadi beserta penumpang masuk ke area parkir atas Sibea-bea.",
      price: 50000,
      unit: "unit",
      tag: "Kendaraan Mobil",
    },
  ],
  "huta-siallagan": [
    {
      id: "wis-siallagan-anak",
      name: "Tiket Masuk Anak / Pelajar",
      description: "Tiket kunjungan edukasi sejarah Batak kuno dan kompleks Rumah Bolon Ambarita.",
      price: 5000,
      unit: "orang",
      tag: "Pelajar / Anak",
    },
    {
      id: "wis-siallagan-dewasa",
      name: "Tiket Masuk Dewasa (Situs Batu Persidangan)",
      description: "Tiket kunjungan umum ke situs kursi batu persidangan Dinasti Siallagan.",
      price: 10000,
      unit: "orang",
      tag: "Tiket Umum",
    },
  ],
  "desa-tomok": [
    {
      id: "wis-tomok-gratis",
      name: "Kunjungan Kawasan Makam Raja Sidabutar",
      description: "Reservasi akses kunjungan wisata sejarah makam sarkofagus batu Raja Sidabutar.",
      price: 0,
      unit: "kunjungan",
      tag: "Gratis Akses",
    },
    {
      id: "wis-tomok-sigale",
      name: "Paket Pertunjukan Budaya Sigale-gale",
      description: "Tiket pertunjukan tarian tortor & Patung Sigale-gale bersama pengelola budaya Tomok.",
      price: 20000,
      unit: "orang",
      tag: "Atraksi Budaya",
    },
  ],
  "taman-eden-100": [
    {
      id: "wis-eden-reguler",
      name: "Tiket Masuk Ekowisata Taman Eden 100",
      description: "Akses taman konservasi ratusan spesies pohon, penangkaran anggrek, dan jalur alam.",
      price: 10000,
      unit: "orang",
      tag: "Tiket Masuk",
    },
    {
      id: "wis-eden-airterjun",
      name: "Paket Jelajah Air Terjun 7 Tingkat & Anggrek",
      description: "Tiket masuk plus akses area trekking hutan menuju Air Terjun 7 Tingkat.",
      price: 15000,
      unit: "orang",
      tag: "Paket Alam",
    },
  ],
  "air-terjun-efrata": [
    {
      id: "wis-efrata-orang",
      name: "Tiket Masuk Kawasan Air Terjun Efrata",
      description: "Tiket pengunjung pejalan kaki menuju gazebo, jembatan, dan air terjun.",
      price: 8000,
      unit: "orang",
      tag: "Tiket Masuk",
    },
    {
      id: "wis-efrata-motor",
      name: "Paket Tiket Masuk + Parkir Motor",
      description: "Tiket masuk 1 pengunjung beserta retribusi parkir sepeda motor resmi.",
      price: 10000,
      unit: "unit",
      tag: "Motor + Tiket",
    },
    {
      id: "wis-efrata-mobil",
      name: "Paket Tiket Masuk + Parkir Mobil",
      description: "Tiket masuk pengunjung dan area parkir mobil ±150m dari air terjun.",
      price: 13000,
      unit: "unit",
      tag: "Mobil + Tiket",
    },
  ],
  "air-terjun-situmurun": [
    {
      id: "wis-situmurun-kunjungan",
      name: "Reservasi Kunjungan Kawasan Air Terjun",
      description: "Akses perairan air terjun 7 tingkat yang bermuara langsung ke Danau Toba (kapal terpisah).",
      price: 0,
      unit: "kunjungan",
      tag: "Gratis Kawasan",
    },
    {
      id: "wis-situmurun-pelampung",
      name: "Sewa Pelampung Berenang & Fasilitas Dermaga",
      description: "Sewa pelampung keselamatan lokal untuk berenang di sekitar kolam air terjun.",
      price: 15000,
      unit: "orang",
      tag: "Safety Gear",
    },
  ],
  "geosite-sipinsur": [
    {
      id: "wis-sipinsur-anak",
      name: "Tiket Masuk Anak / Retribusi Ringan",
      description: "Akses taman hutan pinus UNESCO Global Geopark untuk pengunjung anak.",
      price: 1000,
      unit: "orang",
      tag: "Anak",
    },
    {
      id: "wis-sipinsur-umum",
      name: "Tiket Masuk Geosite Sipinsur (Umum)",
      description: "Tiket resmi kawasan anjungan pandang Pulau Sibandang dan taman hutan pinus.",
      price: 5000,
      unit: "orang",
      tag: "Tiket Umum",
    },
  ],
  "lembah-bakkara": [
    {
      id: "wis-bakkara-gratis",
      name: "Kunjungan Lembah Bakkara & Aek Sipangolu",
      description: "Reservasi jadwal kunjungan kawasan mata air jernih dan tanah kelahiran Sisingamangaraja XII.",
      price: 0,
      unit: "kunjungan",
      tag: "Gratis Kawasan",
    },
    {
      id: "wis-bakkara-parkir",
      name: "Retribusi Parkir & Kebersihan Kendaraan",
      description: "Kontribusi kebersihan dan parkir kendaraan wisatawan di area peristirahatan lembah.",
      price: 5000,
      unit: "unit",
      tag: "Parkir & Kebersihan",
    },
  ],
  "sipiso-piso": [
    {
      id: "wis-sipiso-anak",
      name: "Tiket Masuk Pelajar / Anak",
      description: "Akses gardu pandang bibir kaldera utara & jalur tangga menuju air terjun 120 meter.",
      price: 5000,
      unit: "orang",
      tag: "Pelajar / Anak",
    },
    {
      id: "wis-sipiso-dewasa",
      name: "Tiket Masuk Wisatawan Dewasa",
      description: "Tiket masuk kawasan Air Terjun Sipiso-piso dan panorama Teluk Tongging.",
      price: 10000,
      unit: "orang",
      tag: "Tiket Umum",
    },
  ],

  // =========================================================================
  // 5. RENTAL MOBIL, MOTOR, KAPAL, GUIDE & AKTIVITAS (10 MITRA)
  // =========================================================================
  "traveltoba-silangit": [
    {
      id: "car-avanza",
      name: "Toyota Avanza + Driver Lokal (MPV)",
      description: "Kapasitas nyaman hingga 6 penumpang + bagasi, cocok untuk keluarga jelajah Danau Toba.",
      price: 400000,
      unit: "hari",
      tag: "Terlaris · +Driver",
      supportsDuration: true,
      durationLabel: "Hari",
    },
    {
      id: "car-innova",
      name: "Toyota Innova Reborn + Driver Lokal",
      description: "Kabin lega dan suspensi empuk (maks. 7 penumpang) untuk rute jauh keliling Samosir & Tongging.",
      price: 650000,
      unit: "hari",
      tag: "Nyaman · +Driver",
      supportsDuration: true,
      durationLabel: "Hari",
    },
    {
      id: "car-hiace",
      name: "Toyota Hiace Commuter (Rombongan)",
      description: "Armada minibus kapasitas hingga 14 penumpang lengkap dengan driver lokal berpengalaman.",
      price: 1100000,
      unit: "hari",
      tag: "Rombongan · 14 Seat",
      supportsDuration: true,
      durationLabel: "Hari",
    },
    {
      id: "car-airport",
      name: "Antar-Jemput Bandara Silangit (DTB)",
      description: "Drop/pickup langsung dari Bandara Silangit menuju Balige, Parapat, atau area Samosir.",
      price: 400000,
      unit: "rute",
      tag: "Airport Transfer",
      supportsDuration: false,
    },
  ],
  "annas-rental-tuktuk": [
    {
      id: "mtr-annas-matic",
      name: "Motor Matic Harian + 2 Helm & Jas Hujan",
      description: "Motor matic terawat siap jelajah lingkar Pulau Samosir dari kawasan Tuktuk Siadong.",
      price: 80000,
      unit: "hari",
      tag: "Include 2 Helm",
      supportsDuration: true,
      durationLabel: "Hari",
    },
    {
      id: "mtr-annas-premium",
      name: "Motor CC Besar / Touring Samosir",
      description: "Unit bertenaga lebih besar untuk rute menanjak seperti Bukit Holbung & Sibea-bea.",
      price: 120000,
      unit: "hari",
      tag: "Tenaga Ekstra",
      supportsDuration: true,
      durationLabel: "Hari",
    },
    {
      id: "mtr-annas-sepeda",
      name: "Sepeda Kayuh Santai Keliling Tuktuk",
      description: "Sewa sepeda santai menikmati semenanjung Tuktuk (Rp 7.000/jam).",
      price: 7000,
      unit: "jam",
      tag: "Per Jam",
      supportsDuration: true,
      durationLabel: "Jam",
    },
  ],
  "sidabutar-rental-tomok": [
    {
      id: "mtr-sidabutar-matic",
      name: "Motor Matic Standard (Pelabuhan Tomok)",
      description: "Langsung serah terima unit di area kedatangan Pelabuhan Tomok lengkap helm & jas hujan.",
      price: 80000,
      unit: "hari",
      tag: "Dekat Pelabuhan",
      supportsDuration: true,
      durationLabel: "Hari",
    },
    {
      id: "mtr-sidabutar-touring",
      name: "Motor Matic Besar / Premium",
      description: "Nyaman berboncengan jarak jauh keliling Tomok, Ambarita, hingga Pangururan.",
      price: 120000,
      unit: "hari",
      tag: "Premium",
      supportsDuration: true,
      durationLabel: "Hari",
    },
  ],
  "sabas-rental-nainggolan": [
    {
      id: "mtr-sabas-matic",
      name: "Motor Matic Harian (Nainggolan)",
      description: "Melayani eksplorasi sisi selatan Pulau Samosir melalui jalan lingkar Nainggolan.",
      price: 80000,
      unit: "hari",
      tag: "Samosir Selatan",
      supportsDuration: true,
      durationLabel: "Hari",
    },
    {
      id: "mtr-sabas-touring",
      name: "Motor Touring / Matic Besar",
      description: "Siap untuk rute perbukitan dan akses pantai selatan Samosir.",
      price: 120000,
      unit: "hari",
      tag: "Rute Bukit",
      supportsDuration: true,
      durationLabel: "Hari",
    },
  ],
  "pravda-boat-danau-toba": [
    {
      id: "boat-pravda-batugantung",
      name: "Charter Kapal Kayu — Rute Batu Gantung",
      description: "Kapal wisata kapasitas 20–50 penumpang rute Parapat – Tebing Batu Gantung PP.",
      price: 900000,
      unit: "charter",
      tag: "Rute Singkat",
    },
    {
      id: "boat-pravda-tomok",
      name: "Charter Kapal Kayu — Batu Gantung + Tomok/Ambarita",
      description: "Pelayaran setengah hari mengunjungi tebing Batu Gantung serta desa wisata Samosir.",
      price: 1600000,
      unit: "charter",
      tag: "Paling Populer",
    },
    {
      id: "boat-pravda-fullday",
      name: "Charter Kapal Full Day Keliling Samosir",
      description: "Paket rombongan sehari penuh menyusuri destinasi perairan Danau Toba.",
      price: 6000000,
      unit: "charter",
      tag: "Full Day · Grup",
    },
  ],
  "speedboat-lake-toba-999": [
    {
      id: "sb-999-batugantung",
      name: "Speedboat Privat — Rute Batu Gantung",
      description: "Speedboat kapasitas 4–15 orang lengkap pelampung keselamatan & nahkoda.",
      price: 1000000,
      unit: "rute",
      tag: "Privat 4–15 Orang",
    },
    {
      id: "sb-999-situmurun",
      name: "Speedboat Privat — Air Terjun Situmurun & Batu Gantung",
      description: "Rute favorit menuju Air Terjun 7 Tingkat Situmurun langsung dari Parapat.",
      price: 2500000,
      unit: "rute",
      tag: "Rute Favorit",
    },
    {
      id: "sb-999-komplit",
      name: "Speedboat Privat — Paket Lengkap Tomok & Situmurun",
      description: "Eksplorasi penuh pulau, air terjun danau, dan spot foto kaldera dengan waktu fleksibel.",
      price: 4500000,
      unit: "rute",
      tag: "Full Trip",
    },
  ],
  "boatria-kayak-sup": [
    {
      id: "ws-boatria-kayak-single",
      name: "Sewa Kayak Single / Stand Up Paddleboard (SUP)",
      description: "Nikmati ketenangan air Danau Toba secara privat selama 1 jam per sesi.",
      price: 100000,
      unit: "jam",
      tag: "Parapat / Tuktuk",
      supportsDuration: true,
      durationLabel: "Jam",
    },
    {
      id: "ws-boatria-kayak-double",
      name: "Sewa Kayak Double (Berdua)",
      description: "Kayak tandem untuk pasangan atau teman lengkap dayung & pelampung.",
      price: 150000,
      unit: "jam",
      tag: "Berdua",
      supportsDuration: true,
      durationLabel: "Jam",
    },
    {
      id: "ws-boatria-banana",
      name: "Wahana Seru Banana Boat Rombongan",
      description: "Satu sesi keseruan di atas air Danau Toba untuk grup teman/keluarga.",
      price: 300000,
      unit: "sesi",
      tag: "Wahana Grup",
    },
  ],
  "guide-pusuk-buhit-lorista": [
    {
      id: "gd-lorista-dayhike",
      name: "Reservasi Guide Pendakian Pusuk Buhit (1 Hari)",
      description: "Pendampingan pemandu lokal resmi Lorista Limbong jalur Desa Limbong (tarif konfirmasi paket di pos/web).",
      price: 150000,
      unit: "grup/sesi",
      tag: "Guide Lokal",
    },
    {
      id: "gd-lorista-camp",
      name: "Paket Camping + Sewa Tenda & Kompor",
      description: "Termasuk jasa pemandu sunrise summit serta perlengkapan berkemah di jalur Pusuk Buhit.",
      price: 250000,
      unit: "paket",
      tag: "Incl. Alat Camp",
    },
  ],
  "guide-pusuk-buhit-manogu": [
    {
      id: "gd-manogu-trek",
      name: "Jasa Pemandu Trekking Budaya Pusuk Buhit",
      description: "Pendampingan pendakian jalur bersejarah masyarakat Batak bersama Manogu Sinaga.",
      price: 150000,
      unit: "paket",
      tag: "Jalur Budaya",
    },
    {
      id: "gd-manogu-camp",
      name: "Paket Camping Sunrise + Perlengkapan Lengkap",
      description: "Pemandu sekaligus penyewaan tenda dan peralatan camping untuk bermalam di puncak.",
      price: 250000,
      unit: "paket",
      tag: "Sunrise Camp",
    },
  ],
  "edukasi-huta-tinggi-dali": [
    {
      id: "edu-huta-half",
      name: "Paket Edukasi Setengah Hari (Susu Kerbau & Dali ni Horbo)",
      description: "Praktek memerah susu kerbau, membuat keju tradisional Batak, & tur Rumah Bolon.",
      price: 200000,
      unit: "orang",
      tag: "Desa Wisata ADWI",
    },
    {
      id: "edu-huta-2d1n",
      name: "Paket Edukasi + Menginap Rumah Bolon (2D1N)",
      description: "Paket lengkap wisata edukasi budaya sekaligus menginap di Homestay Huta Tinggi.",
      price: 300000,
      unit: "orang",
      tag: "2D1N Lengkap",
    },
  ],
};

export const CATALOG_TAG_PREFIX = "catalog:";

export function encodeCatalogTag(items: PartnerCatalogItem[]): string {
  const sanitized = (items || [])
    .filter((it) => it && String(it.name || "").trim().length > 0)
    .map((it, idx) => ({
      id: String(it.id || `item-${idx + 1}`),
      name: String(it.name).trim(),
      description: String(it.description || "").trim(),
      price: Math.max(0, Number(it.price) || 0),
      unit: String(it.unit || "item").trim(),
      ...(it.tag ? { tag: String(it.tag).trim() } : {}),
      ...(it.badgeColor ? { badgeColor: it.badgeColor } : {}),
      ...(it.supportsDuration ? { supportsDuration: true } : {}),
      ...(it.durationLabel ? { durationLabel: String(it.durationLabel).trim() } : {}),
    }));
  return `${CATALOG_TAG_PREFIX}${JSON.stringify(sanitized)}`;
}

export function decodeCatalogTags(tags?: unknown): PartnerCatalogItem[] | null {
  if (!Array.isArray(tags)) return null;
  for (const t of tags) {
    if (typeof t === "string" && t.startsWith(CATALOG_TAG_PREFIX)) {
      try {
        const parsed = JSON.parse(t.slice(CATALOG_TAG_PREFIX.length));
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed.map((it: any, idx: number) => ({
            id: String(it.id || `custom-${idx + 1}`),
            name: String(it.name || `Item ${idx + 1}`),
            description: String(it.description || ""),
            price: Math.max(0, Number(it.price) || 0),
            unit: String(it.unit || "item"),
            tag: it.tag ? String(it.tag) : undefined,
            badgeColor: it.badgeColor,
            supportsDuration: Boolean(it.supportsDuration),
            durationLabel: it.durationLabel ? String(it.durationLabel) : undefined,
          }));
        }
      } catch {
        // Ignore malformed catalog tag
      }
    }
  }
  return null;
}

export function saveLocalCatalogOverride(
  partnerId: string,
  items: PartnerCatalogItem[]
) {
  if (typeof window === "undefined" || !partnerId) return;
  try {
    const raw = JSON.parse(
      localStorage.getItem("sindar_catalog_overrides") || "{}"
    ) as Record<string, PartnerCatalogItem[]>;
    if (items && items.length > 0) {
      raw[partnerId] = items;
    } else {
      delete raw[partnerId];
    }
    localStorage.setItem("sindar_catalog_overrides", JSON.stringify(raw));
    window.dispatchEvent(new Event("sindar_mitra_listing_status_changed"));
  } catch {
    // Ignore localStorage quota/parse issues
  }
}

export function readLocalCatalogOverride(
  partnerId: string
): PartnerCatalogItem[] | null {
  if (typeof window === "undefined" || !partnerId) return null;
  try {
    const raw = JSON.parse(
      localStorage.getItem("sindar_catalog_overrides") || "{}"
    ) as Record<string, PartnerCatalogItem[]>;
    const list = raw[partnerId];
    if (Array.isArray(list) && list.length > 0) {
      return list;
    }
  } catch {
    // Ignore localStorage parse errors
  }
  return null;
}

export function createCatalogItemDraft(
  kind: PartnerBookingKind,
  sequence = 1
): PartnerCatalogItem {
  const uid = `cat-${Date.now().toString().slice(-5)}-${sequence}`;
  switch (kind) {
    case "umkm":
      return {
        id: uid,
        name: "",
        description: "",
        price: 50000,
        unit: "kemasan",
        tag: "Produk UMKM",
      };
    case "kuliner":
      return {
        id: uid,
        name: "",
        description: "",
        price: 30000,
        unit: "porsi",
        tag: "Menu Resto",
      };
    case "rental_mobil":
      return {
        id: uid,
        name: "",
        description: "Sudah termasuk pengemudi lokal berpengalaman.",
        price: 450000,
        unit: "hari",
        tag: "Armada + Driver",
        supportsDuration: true,
        durationLabel: "Hari",
      };
    case "rental_motor":
      return {
        id: uid,
        name: "",
        description: "Termasuk 2 helm dan jas hujan.",
        price: 80000,
        unit: "hari",
        tag: "Include Helm",
        supportsDuration: true,
        durationLabel: "Hari",
      };
    case "wisata":
      return {
        id: uid,
        name: "",
        description: "",
        price: 10000,
        unit: "orang",
        tag: "Tiket Masuk",
      };
    case "homestay":
      return {
        id: uid,
        name: "",
        description: "",
        price: 200000,
        unit: "malam",
        tag: "Kamar Homestay",
        supportsDuration: true,
        durationLabel: "Malam",
      };
    case "aktivitas":
    default:
      return {
        id: uid,
        name: "",
        description: "",
        price: 150000,
        unit: "paket",
        tag: "Paket Layanan",
      };
  }
}

export function getPartnerCatalog(params: {
  id: string;
  title: string;
  prdGroup?: string;
  category?: string;
  basePrice?: number;
  priceUnit?: string;
  highlights?: string[];
  description?: string;
  halalStatus?: string;
  tags?: unknown;
}): PartnerCatalogResolved {
  const kind = inferBookingKind({
    id: params.id,
    prdGroup: params.prdGroup,
    category: params.category,
    title: params.title,
  });
  const meta = buildKindMeta(kind);

  // 1. Prioritaskan katalog kustom yang sudah disimpan Mitra/Admin di Supabase (`tags`)
  const fromTags = decodeCatalogTags(params.tags);
  if (fromTags && fromTags.length > 0) {
    return { meta, items: fromTags };
  }

  // 2. Cek override lokal (bila baru saja diedit di browser)
  const fromLocal = readLocalCatalogOverride(params.id);
  if (fromLocal && fromLocal.length > 0) {
    return { meta, items: fromLocal };
  }

  // 3. Gunakan katalog riset 50 mitra terkurasi
  const curatedItems = PARTNER_CATALOG_BY_ID[params.id];
  if (curatedItems && curatedItems.length > 0) {
    const items = curatedItems.map((it, idx) => {
      // Respect dynamic partner price override on item 0 if positive and edited in dashboard
      if (
        idx === 0 &&
        typeof params.basePrice === "number" &&
        params.basePrice > 0 &&
        curatedItems[0].price > 0 &&
        params.basePrice !== curatedItems[0].price
      ) {
        return { ...it, price: params.basePrice };
      }
      return it;
    });
    return { meta, items };
  }

  // Fallback builder for custom listings added dynamically without explicit items
  const cleanUnit = (params.priceUnit || "").replace(/^\//, "").trim() || meta.unitNoun.toLowerCase();
  const numericPrice = typeof params.basePrice === "number" && params.basePrice >= 0 ? params.basePrice : 0;
  const tagText =
    params.halalStatus === "halal"
      ? "Halal"
      : params.halalStatus === "non_halal"
      ? "Non-Halal"
      : params.category || "Layanan Mitra";

  const generatedItems: PartnerCatalogItem[] = [
    {
      id: `${params.id}-utama`,
      name: params.title,
      description: params.description || "Layanan resmi mitra terkurasi SINDAR TOBA.",
      price: numericPrice,
      unit: cleanUnit,
      tag: tagText,
      supportsDuration: kind === "rental_mobil" || kind === "rental_motor" || kind === "homestay",
      durationLabel: kind === "homestay" ? "Malam" : "Hari",
    },
  ];

  // If highlights exist and there are extra specs, offer a secondary highlight option only when meaningful
  if (Array.isArray(params.highlights) && params.highlights.length > 1 && kind !== "umkm") {
    generatedItems[0] = {
      ...generatedItems[0],
      description: params.highlights.slice(0, 2).join(" • "),
    };
  }

  return { meta, items: generatedItems };
}
