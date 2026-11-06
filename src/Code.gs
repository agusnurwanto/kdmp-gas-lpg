/**
 * ==============================================================================
 * SISTEM APLIKASI PENJUALAN GAS LPG KOPERASI DESA MERAH PUTIH (KDMP) DESA GULUN
 * ==============================================================================
 * Backend & Controller Utama (Google Apps Script)
 * 
 * Pengelolaan Database Google Spreadsheet, Router Web App (HTML Service),
 * Router REST API untuk Integrasi MCP Server / Agen AI.
 */

// Konstanta Konfigurasi Default
const CONFIG = {
  APP_NAME: "Sistem Gas LPG - KDMP Desa Gulun",
  DEFAULT_QUOTA_PER_BATCH: 25,
  MONTHLY_QUOTA: 100,
  DEFAULT_PRICE: 20000,
  SHEETS: {
    ANGGOTA: "ANGGOTA",
    BATCH_PENGIRIMAN: "BATCH_PENGIRIMAN",
    ANTRIAN_DISTRIBUSI: "ANTRIAN_DISTRIBUSI",
    PENGECUALIAN_ANTRIAN_LPG: "PENGECUALIAN_ANTRIAN_LPG",
    TRANSAKSI_PENJUALAN: "TRANSAKSI_PENJUALAN",
    PRODUK: "PRODUK",
    BARANG_MASUK: "BARANG_MASUK",
    TRANSAKSI_PRODUK: "TRANSAKSI_PRODUK",
    PESANAN_PRODUK: "PESANAN_PRODUK",
    PENGATURAN: "PENGATURAN"
  }
};

/**
 * Daftar action yang bersifat PUBLIK (tidak memerlukan autentikasi).
 * Action lainnya wajib menyertakan apiKey atau sessionToken yang valid.
 */
const PUBLIC_ACTIONS = [
  "getDashboard",
  "getDashboardSummary",
  "getAppSettings",
  "getBatches",
  "getQueue",
  "getQueueByBatch",
  "getMembers",
  "getMember",
  "getTransactions",
  "getPublicProductPurchaseReport",
  "getPublicProductOrderData",
  "submitPublicProductOrder",
  "loginAdmin"
];

// ==============================================================================
// KEAMANAN: Validasi API Key & Session Token
// ==============================================================================

/**
 * Memvalidasi API Key dari request MCP Server / REST API.
 * API Key disimpan di Script Properties dengan kunci 'API_SECRET_KEY'.
 * Cara setup: Extensions → Apps Script → Project Settings → Script Properties
 *             → Tambah property: API_SECRET_KEY = <random-string-panjang>
 */
function validateApiKey(apiKey) {
  if (!apiKey) return false;
  const props = PropertiesService.getScriptProperties();
  const secretKey = props.getProperty("API_SECRET_KEY");
  if (!secretKey) {
    // Jika belum dikonfigurasi, tampilkan peringatan di log
    console.warn("PERINGATAN KEAMANAN: API_SECRET_KEY belum diatur di Script Properties!");
    return false;
  }
  return String(apiKey).trim() === String(secretKey).trim();
}

/**
 * Memvalidasi session token dari frontend Web App.
 * Catatan kedaluwarsa disimpan di Script Properties; CacheService hanya cache turunan.
 */
function getAdminSessionPropertyKey(token) {
  const digest = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(token).trim());
  const hash = digest.map(function (byte) {
    return (byte + 256).toString(16).slice(-2);
  }).join("");
  return "ADMIN_SESSION_" + hash;
}

function validateSession(token) {
  if (!token) return false;
  try {
    const cleanToken = String(token).trim();
    const props = PropertiesService.getScriptProperties();
    const sessionKey = getAdminSessionPropertyKey(cleanToken);
    const expiresAt = Number(props.getProperty(sessionKey) || 0);
    if (!expiresAt || expiresAt <= Date.now()) {
      props.deleteProperty(sessionKey);
      CacheService.getScriptCache().remove("SESSION_" + cleanToken);
      return false;
    }

    const cache = CacheService.getScriptCache();
    const remainingSeconds = Math.max(1, Math.ceil((expiresAt - Date.now()) / 1000));
      try {
        cache.put("SESSION_" + cleanToken, "ADMIN", Math.min(21600, remainingSeconds));
    } catch (cacheError) {
      console.warn("Cache sesi tidak tersedia; sesi tetap diverifikasi dari Script Properties.", cacheError);
    }
    return true;
  } catch (e) {
    console.error("Gagal memvalidasi sesi admin:", e);
    return false;
  }
}

/** Memvalidasi token admin yang dikirim dari browser. */
function validateAdminSession(token) {
  if (!validateSession(token)) return { success: false, expiresInMs: 0 };
  const expiresAt = Number(PropertiesService.getScriptProperties()
    .getProperty(getAdminSessionPropertyKey(token)) || 0);
  return {
    success: true,
    expiresInMs: Math.max(0, expiresAt - Date.now())
  };
}

/**
 * Memeriksa apakah request memiliki otorisasi yang valid.
 * Menerima API Key (untuk MCP/REST) atau Session Token (untuk frontend).
 */
function isAuthorized(data) {
  if (data.apiKey && validateApiKey(data.apiKey)) return true;
  if (data.sessionToken && validateSession(data.sessionToken)) return true;
  return false;
}

function requireAdminAuthorization_(credentials) {
  const data = typeof credentials === "string" ? { sessionToken: credentials } : (credentials || {});
  if (!validateSession(data.sessionToken) && !validateApiKey(data.apiKey)) {
    throw new Error("Unauthorized: Sesi admin tidak valid atau sudah kedaluwarsa.");
  }
}

/**
 * Membuat respons Unauthorized yang seragam.
 */
function unauthorizedResponse() {
  return {
    success: false,
    message: "Unauthorized: Akses ditolak. Diperlukan API Key atau session login admin yang valid.",
    code: 403
  };
}

/**
 * Endpoint GET Web App (Merender Antarmuka HTML atau memproses API GET)
 */
function doGet(e) {
  try {
    // Jika ada parameter 'api', proses sebagai response JSON untuk MCP/Webhook
    if (e && e.parameter && (e.parameter.api || e.parameter.action)) {
      return handleApiGet(e.parameter);
    }

    // Render Web App Single Page Application
    const template = HtmlService.createTemplateFromFile("views/Index");
    template.appName = CONFIG.APP_NAME;
    
    return template.evaluate()
      .setTitle(CONFIG.APP_NAME)
      .addMetaTag("viewport", "width=device-width, initial-scale=1.0")
      .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
  } catch (error) {
    return HtmlService.createHtmlOutput("<pre>Terjadi Kesalahan: " + error.message + "</pre>");
  }
}

/**
 * Endpoint POST Web App (Menerima permintaan JSON dari MCP Server / Agen AI)
 */
function doPost(e) {
  try {
    let requestData = {};
    if (e.postData && e.postData.contents) {
      try {
        requestData = JSON.parse(e.postData.contents);
      } catch (err) {
        requestData = e.parameter || {};
      }
    } else {
      requestData = e.parameter || {};
    }

    const result = handleApiPost(requestData);
    return ContentService.createTextOutput(JSON.stringify(result))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (error) {
    return ContentService.createTextOutput(JSON.stringify({
      success: false,
      message: "API Error: " + error.message
    })).setMimeType(ContentService.MimeType.JSON);
  }
}

/**
 * Helper untuk menyisipkan konten berkas HTML terpisah (include)
 */
function include(filename) {
  const template = HtmlService.createTemplateFromFile("views/" + filename);
  template.webAppUrl = ScriptApp.getService().getUrl();
  return template.evaluate().getContent();
}

/**
 * Mendapatkan Spreadsheet Database aktif
 */
function getDatabase() {
  const props = PropertiesService.getScriptProperties();
  const customId = props.getProperty("SPREADSHEET_ID");
  
  if (customId) {
    return SpreadsheetApp.openById(customId);
  }
  
  // Jika script terikat langsung (container-bound)
  try {
    const active = SpreadsheetApp.getActiveSpreadsheet();
    if (active) return active;
  } catch (e) {}

  throw new Error("ID Spreadsheet belum disetel. Jalankan setupDatabase_() dari Apps Script Editor atau setel properti 'SPREADSHEET_ID'.");
}

/**
 * Fungsi Setup Inisialisasi Database Google Spreadsheet
 * Membuat sheet tabel jika belum ada dan mengisi konfigurasi awal.
 */
function setupDatabase(spreadsheetId, credentials) {
  requireAdminAuthorization_(credentials);
  return setupDatabase_(spreadsheetId);
}

function setupDatabase_(spreadsheetId) {
  let ss;
  if (spreadsheetId) {
    PropertiesService.getScriptProperties().setProperty("SPREADSHEET_ID", spreadsheetId);
    ss = SpreadsheetApp.openById(spreadsheetId);
  } else {
    try {
      ss = SpreadsheetApp.getActiveSpreadsheet();
    } catch (e) {
      const propId = PropertiesService.getScriptProperties().getProperty("SPREADSHEET_ID");
      if (propId) ss = SpreadsheetApp.openById(propId);
    }
  }

  if (!ss) {
    throw new Error("Harap berikan Spreadsheet ID atau pasang skrip ini di dalam Google Spreadsheet.");
  }

  // 1. Sheet ANGGOTA
  let sheetAnggota = ss.getSheetByName(CONFIG.SHEETS.ANGGOTA);
  if (!sheetAnggota) {
    sheetAnggota = ss.insertSheet(CONFIG.SHEETS.ANGGOTA);
    sheetAnggota.getRange(1, 1, 1, 12).setValues([[
      "id_anggota", "no_ktp", "no_kk", "nama_lengkap", "rt_rw",
      "no_whatsapp", "status_aktif", "total_beli_kumulatif",
      "total_beli_bulan_ini", "tgl_terakhir_beli", "catatan", "alasan_keluar"
    ]]).setFontWeight("bold").setBackground("#DC2626").setFontColor("#FFFFFF");
    sheetAnggota.setFrozenRows(1);
  }
  ensureMemberExitReasonColumn_(sheetAnggota);

  // 2. Sheet BATCH_PENGIRIMAN
  let sheetBatch = ss.getSheetByName(CONFIG.SHEETS.BATCH_PENGIRIMAN);
  if (!sheetBatch) {
    sheetBatch = ss.insertSheet(CONFIG.SHEETS.BATCH_PENGIRIMAN);
    sheetBatch.getRange(1, 1, 1, 8).setValues([[
      "id_batch", "tgl_jadwal", "hari", "waktu_kirim",
      "jumlah_stok", "jumlah_terambil", "sisa_stok", "status_batch"
    ]]).setFontWeight("bold").setBackground("#1E293B").setFontColor("#FFFFFF");
    sheetBatch.setFrozenRows(1);
  }

  // 3. Sheet ANTRIAN_DISTRIBUSI
  let sheetAntrian = ss.getSheetByName(CONFIG.SHEETS.ANTRIAN_DISTRIBUSI);
  if (!sheetAntrian) {
    sheetAntrian = ss.insertSheet(CONFIG.SHEETS.ANTRIAN_DISTRIBUSI);
    sheetAntrian.getRange(1, 1, 1, 14).setValues([[
      "id_antrian", "id_batch", "no_urut", "id_anggota_asli",
      "id_anggota_penerima", "status_antrian", "keterangan_penyesuaian",
      "waktu_generate", "waktu_ambil", "waktu_terakhir_wa",
      "map_atas_nama", "map_diperbarui_pada", "map_anggota_id", "map_nama_snapshot"
    ]]).setFontWeight("bold").setBackground("#0284C7").setFontColor("#FFFFFF");
    sheetAntrian.setFrozenRows(1);
  } else {
    // Pastikan kolom ke-10 (waktu_terakhir_wa) ada jika sheet sudah dibuat sebelumnya
    const lastCol = sheetAntrian.getLastColumn();
    if (lastCol < 10) {
      sheetAntrian.getRange(1, 10).setValue("waktu_terakhir_wa")
        .setFontWeight("bold").setBackground("#0284C7").setFontColor("#FFFFFF");
    }
  }

  getQueueExemptionSheet_();

  // 4. Sheet TRANSAKSI_PENJUALAN
  let sheetTrx = ss.getSheetByName(CONFIG.SHEETS.TRANSAKSI_PENJUALAN);
  if (!sheetTrx) {
    sheetTrx = ss.insertSheet(CONFIG.SHEETS.TRANSAKSI_PENJUALAN);
    sheetTrx.getRange(1, 1, 1, 11).setValues([[
      "id_transaksi", "id_antrian", "id_batch", "id_anggota",
      "tgl_waktu_transaksi", "jumlah_tabung", "harga_per_tabung",
      "total_bayar", "metode_bayar", "nama_pengambil", "petugas_pencatat"
    ]]).setFontWeight("bold").setBackground("#16A34A").setFontColor("#FFFFFF");
    sheetTrx.setFrozenRows(1);
  }

  // 5. Sheet PRODUK
  let sheetProduk = ss.getSheetByName(CONFIG.SHEETS.PRODUK);
  if (!sheetProduk) {
    sheetProduk = ss.insertSheet(CONFIG.SHEETS.PRODUK);
    sheetProduk.getRange(1, 1, 1, 12).setValues([[
      "id_produk", "nama_produk", "kategori", "tipe_produk", "satuan",
      "harga_jual", "stok", "status_aktif", "dibuat_pada", "diperbarui_pada",
      "bisa_dipesan", "maks_pesanan"
    ]]).setFontWeight("bold").setBackground("#0F766E").setFontColor("#FFFFFF");
    sheetProduk.setFrozenRows(1);
  }
  ensureProductOrderMetadata_(sheetProduk);

  // 6. Sheet BARANG_MASUK
  let sheetBarangMasuk = ss.getSheetByName(CONFIG.SHEETS.BARANG_MASUK);
  if (!sheetBarangMasuk) {
    sheetBarangMasuk = ss.insertSheet(CONFIG.SHEETS.BARANG_MASUK);
    sheetBarangMasuk.getRange(1, 1, 1, 10).setValues([[
      "id_barang_masuk", "id_produk", "nama_produk", "tgl_waktu",
      "jumlah", "harga_beli_satuan", "total_beli", "pemasok", "catatan", "petugas"
    ]]).setFontWeight("bold").setBackground("#7C3AED").setFontColor("#FFFFFF");
    sheetBarangMasuk.setFrozenRows(1);
  }

  // 7. Sheet TRANSAKSI_PRODUK
  let sheetTrxProduk = ss.getSheetByName(CONFIG.SHEETS.TRANSAKSI_PRODUK);
  if (!sheetTrxProduk) {
    sheetTrxProduk = ss.insertSheet(CONFIG.SHEETS.TRANSAKSI_PRODUK);
    sheetTrxProduk.getRange(1, 1, 1, 13).setValues([[
      "id_transaksi", "tgl_waktu", "id_produk", "nama_produk", "tipe_produk",
      "jumlah", "harga_satuan", "total_bayar", "metode_bayar", "nama_pembeli", "petugas",
      "jenis_pembeli", "id_anggota"
    ]]).setFontWeight("bold").setBackground("#0891B2").setFontColor("#FFFFFF");
    sheetTrxProduk.setFrozenRows(1);
  }

  // 8. Sheet PESANAN_PRODUK
  let sheetPesananProduk = ss.getSheetByName(CONFIG.SHEETS.PESANAN_PRODUK);
  if (!sheetPesananProduk) {
    sheetPesananProduk = ss.insertSheet(CONFIG.SHEETS.PESANAN_PRODUK);
    sheetPesananProduk.getRange(1, 1, 1, PRODUCT_SHEET_HEADERS.PESANAN_PRODUK.length)
      .setValues([PRODUCT_SHEET_HEADERS.PESANAN_PRODUK])
      .setFontWeight("bold").setBackground("#C2410C").setFontColor("#FFFFFF");
    sheetPesananProduk.setFrozenRows(1);
  }
  getPublicProductOrderSheet_();

  // 9. Sheet PENGATURAN
  let sheetConfig = ss.getSheetByName(CONFIG.SHEETS.PENGATURAN);
  if (!sheetConfig) {
    sheetConfig = ss.insertSheet(CONFIG.SHEETS.PENGATURAN);
    sheetConfig.getRange(1, 1, 1, 2).setValues([["Kunci", "Nilai"]])
      .setFontWeight("bold").setBackground("#64748B").setFontColor("#FFFFFF");
    sheetConfig.getRange(2, 1, 6, 2).setValues([
      ["NAMA_KOPERASI", "Koperasi Desa Merah Putih (KDMP) Desa Gulun"],
      ["KUOTA_PER_BATCH", "25"],
      ["HARGA_PER_TABUNG", "20000"],
      ["ATURAN_ROTASI", "FAIR_PRIORITY_ROUND_ROBIN"],
      ["TAMPILKAN_TOTAL_KUMULATIF", "false"],
      ["ADMIN_PIN", "123456"]
    ]);
  }

  return {
    success: true,
    message: "Struktur database Google Spreadsheet berhasil disiapkan!",
    spreadsheetId: ss.getId(),
    url: ss.getUrl()
  };
}

/**
 * Mendapatkan PIN Admin dari sheet PENGATURAN
 */
function getAdminPin_() {
  const db = getDatabase();
  const sheet = db.getSheetByName(CONFIG.SHEETS.PENGATURAN);
  if (!sheet) return "123456";
  const values = sheet.getDataRange().getValues();
  for (let i = 1; i < values.length; i++) {
    if (String(values[i][0]).toUpperCase() === "ADMIN_PIN") {
      return String(values[i][1]).trim();
    }
  }
  return "123456";
}

/**
 * Mengambil semua pengaturan aplikasi dari sheet PENGATURAN (untuk frontend)
 */
function getAppSettings() {
  const cache = CacheService.getScriptCache();
  const cacheKey = "APP_SETTINGS_PUBLIC_V1";
  const cached = cache.get(cacheKey);
  if (cached) {
    try {
      return JSON.parse(cached);
    } catch (e) {
      cache.remove(cacheKey);
    }
  }

  const defaults = {
    NAMA_KOPERASI: "Koperasi Desa Merah Putih (KDMP) Desa Gulun",
    KUOTA_PER_BATCH: String(CONFIG.DEFAULT_QUOTA_PER_BATCH),
    HARGA_PER_TABUNG: String(CONFIG.DEFAULT_PRICE),
    ATURAN_ROTASI: "FAIR_PRIORITY_ROUND_ROBIN",
    TAMPILKAN_TOTAL_KUMULATIF: "false",
    LOGO_FILE_ID: "",
    LOGO_MIME_TYPE: "",
    LOGO_DATA_URL: ""
  };
  const logoChunks = {};
  try {
    const db = getDatabase();
    const sheet = db.getSheetByName(CONFIG.SHEETS.PENGATURAN);
    if (sheet) {
      const values = sheet.getDataRange().getValues();
      for (let i = 1; i < values.length; i++) {
        const key = String(values[i][0]).trim().toUpperCase();
        const logoChunk = key.match(/^LOGO_BASE64_(\d{4})$/);
        if (logoChunk) {
          logoChunks[Number(logoChunk[1])] = String(values[i][1] || "").trim();
        } else if (key && key !== "ADMIN_PIN") {
          defaults[key] = String(values[i][1]).trim();
        }
      }
    }
  } catch (e) {
    console.error("Gagal membaca pengaturan aplikasi:", e);
  }

  const logoChunkIndexes = Object.keys(logoChunks).map(Number).sort(function (a, b) { return a - b; });
  if (defaults.LOGO_MIME_TYPE && logoChunkIndexes.length) {
    defaults.LOGO_DATA_URL = "data:" + defaults.LOGO_MIME_TYPE + ";base64," +
      logoChunkIndexes.map(function (index) { return logoChunks[index]; }).join("");
  }
  defaults.LOGO_URL = !defaults.LOGO_DATA_URL && defaults.LOGO_FILE_ID
    ? "https://drive.google.com/uc?export=view&id=" + encodeURIComponent(defaults.LOGO_FILE_ID)
    : "";
  try {
    const settingsJson = JSON.stringify(defaults);
    if (settingsJson.length <= 90000) cache.put(cacheKey, settingsJson, 300);
  } catch (e) {
    console.warn("Pengaturan tidak dapat disimpan ke cache server:", e);
  }
  return defaults;
}

/**
 * Simpan identitas koperasi dan logo base64 pada sheet PENGATURAN.
 */
function saveCooperativeSettings(name, logoDataUrl, sessionToken) {
  requireAdminAuthorization_(sessionToken);

  const cooperativeName = String(name || "").trim();
  if (cooperativeName.length < 3 || cooperativeName.length > 100) {
    return { success: false, message: "Nama koperasi harus berisi 3 sampai 100 karakter." };
  }

  const currentSettings = getAppSettings();
  let logoMimeType = currentSettings.LOGO_MIME_TYPE || "";
  let logoBase64 = "";
  if (logoDataUrl) {
    const match = String(logoDataUrl).match(/^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/);
    if (!match) {
      return { success: false, message: "Format logo tidak valid. Gunakan PNG, JPEG, atau WebP." };
    }
    if (match[2].length > 1400000) {
      return { success: false, message: "Ukuran logo melebihi batas 1 MB." };
    }

    const bytes = Utilities.base64Decode(match[2]);
    if (bytes.length > 1024 * 1024) {
      return { success: false, message: "Ukuran logo melebihi batas 1 MB." };
    }
    logoMimeType = match[1];
    logoBase64 = match[2];
  }

  const sheet = getDatabase().getSheetByName(CONFIG.SHEETS.PENGATURAN);
  if (!sheet) throw new Error("Sheet PENGATURAN belum tersedia. Jalankan setupDatabase_() terlebih dahulu.");
  const values = sheet.getDataRange().getValues();
  const rowByKey = {};
  for (let i = 1; i < values.length; i++) {
    const key = String(values[i][0]).trim().toUpperCase();
    if (key) rowByKey[key] = i + 1;
  }

  function setSetting(key, value) {
    if (rowByKey[key]) sheet.getRange(rowByKey[key], 2).setValue(value);
    else {
      sheet.appendRow([key, value]);
      rowByKey[key] = sheet.getLastRow();
    }
  }

  setSetting("NAMA_KOPERASI", cooperativeName);
  if (logoDataUrl) {
    const chunkSize = 40000;
    const chunkCount = Math.ceil(logoBase64.length / chunkSize);
    setSetting("LOGO_MIME_TYPE", logoMimeType);
    setSetting("LOGO_CHUNK_COUNT", String(chunkCount));
    for (let index = 0; index < chunkCount; index++) {
      const chunkKey = "LOGO_BASE64_" + ("0000" + (index + 1)).slice(-4);
      setSetting(chunkKey, logoBase64.slice(index * chunkSize, (index + 1) * chunkSize));
    }

    const obsoleteRows = [];
    Object.keys(rowByKey).forEach(function (key) {
      const match = key.match(/^LOGO_BASE64_(\d{4})$/);
      if (match && Number(match[1]) > chunkCount) obsoleteRows.push(rowByKey[key]);
    });
    if (rowByKey.LOGO_FILE_ID) obsoleteRows.push(rowByKey.LOGO_FILE_ID);
    obsoleteRows.sort(function (a, b) { return b - a; }).forEach(function (rowIndex) {
      sheet.deleteRow(rowIndex);
    });
  }

  CacheService.getScriptCache().remove("APP_SETTINGS_PUBLIC_V1");
  const updatedSettings = getAppSettings();
  return { success: true, message: "Identitas koperasi berhasil disimpan.", settings: updatedSettings };
}

function saveCumulativeVisibilitySetting(showCumulative, sessionToken) {
  requireAdminAuthorization_(sessionToken);
  if (showCumulative !== true && showCumulative !== false && showCumulative !== "true" && showCumulative !== "false") {
    return { success: false, message: "Pilihan tampilan total kumulatif tidak valid." };
  }

  const sheet = getDatabase().getSheetByName(CONFIG.SHEETS.PENGATURAN);
  if (!sheet) throw new Error("Sheet PENGATURAN belum tersedia. Jalankan setupDatabase_() terlebih dahulu.");
  const values = sheet.getDataRange().getValues();
  let settingRow = -1;
  for (let i = 1; i < values.length; i++) {
    if (String(values[i][0]).trim().toUpperCase() === "TAMPILKAN_TOTAL_KUMULATIF") {
      settingRow = i + 1;
      break;
    }
  }
  const settingValue = String(showCumulative) === "true" ? "true" : "false";
  if (settingRow === -1) sheet.appendRow(["TAMPILKAN_TOTAL_KUMULATIF", settingValue]);
  else sheet.getRange(settingRow, 2).setValue(settingValue);

  CacheService.getScriptCache().remove("APP_SETTINGS_PUBLIC_V1");
  return {
    success: true,
    message: "Pengaturan tampilan total kumulatif berhasil disimpan.",
    settings: getAppSettings()
  };
}

/**
 * Autentikasi Login Admin Pengurus. Script Properties menjadi sumber sesi
 * yang tahan terhadap CacheService eviction.
 */
function loginAdmin(pinInput) {
  const currentPin = getAdminPin_();
  const cleanInput = String(pinInput || "").trim();

  if (cleanInput === currentPin) {
    // Buat token unik yang aman menggunakan UUID random
    const token = Utilities.base64Encode(
      Utilities.computeDigest(
        Utilities.DigestAlgorithm.SHA_256,
        "ADMIN_SESSION_" + new Date().getTime() + "_" + Math.random().toString(36)
      )
    ).replace(/[+/=]/g, "").substring(0, 48);

    const sessionTtlSeconds = 8 * 60 * 60;
    const expiresAt = Date.now() + sessionTtlSeconds * 1000;
    const sessionKey = getAdminSessionPropertyKey(token);
    try {
      PropertiesService.getScriptProperties().setProperty(sessionKey, String(expiresAt));
        try {
          CacheService.getScriptCache().put("SESSION_" + token, "ADMIN", 21600);
        } catch (cacheError) {
          console.warn("Cache sesi tidak tersedia; sesi tetap tersimpan.", cacheError);
        }
    } catch (e) {
      PropertiesService.getScriptProperties().deleteProperty(sessionKey);
      console.error("Gagal menyimpan sesi admin:", e);
      return { success: false, message: "Sesi admin tidak dapat dibuat. Silakan coba lagi." };
    }

    return {
      success: true,
      message: "Login Admin berhasil!",
      role: "ADMIN",
      adminName: "Pengurus KDMP Desa Gulun",
      token: token,
      expiresInMs: sessionTtlSeconds * 1000
    };
  }

  return {
    success: false,
    message: "PIN Admin salah. Silakan coba lagi!"
  };
}

/**
 * Logout Admin - mencabut sesi dari Script Properties dan CacheService.
 */
function logoutAdmin(credentials) {
  const data = typeof credentials === "string" ? { sessionToken: credentials } : (credentials || {});
  requireAdminAuthorization_(data);
  const token = data.sessionToken;
  if (!token) throw new Error("Token sesi admin diperlukan untuk keluar.");
  try {
    PropertiesService.getScriptProperties().deleteProperty(getAdminSessionPropertyKey(token));
    const cache = CacheService.getScriptCache();
    cache.remove("SESSION_" + String(token).trim());
  } catch (e) {
    console.error("Gagal menghapus session:", e);
    throw new Error("Sesi admin gagal dicabut. Silakan coba logout kembali.");
  }
  return { success: true, message: "Anda telah keluar dari sesi admin." };
}

/**
 * Mengubah PIN Admin
 */
function changeAdminPin(oldPin, newPin, credentials) {
  requireAdminAuthorization_(credentials);
  const currentPin = getAdminPin_();
  if (String(oldPin).trim() !== currentPin) {
    return { success: false, message: "PIN lama tidak sesuai." };
  }

  if (!newPin || String(newPin).trim().length < 4) {
    return { success: false, message: "PIN baru minimal 4 digit." };
  }

  const db = getDatabase();
  const sheet = db.getSheetByName(CONFIG.SHEETS.PENGATURAN);
  const values = sheet.getDataRange().getValues();
  let found = false;

  for (let i = 1; i < values.length; i++) {
    if (String(values[i][0]).toUpperCase() === "ADMIN_PIN") {
      sheet.getRange(i + 1, 2).setValue(String(newPin).trim());
      found = true;
      break;
    }
  }

  if (!found) {
    sheet.appendRow(["ADMIN_PIN", String(newPin).trim()]);
  }

  return {
    success: true,
    message: "PIN Admin berhasil diperbarui!"
  };
}

/**
 * Mengimpor data anggota dari Spreadsheet Referensi secara AMAN (HANYA MEMBACA, TIDAK MENGUBAH ASLINYA).
 * Menargetkan lembar kerja 'template_simkopdes' sesuai struktur data SIMKOPDES Desa Gulun.
 * @param {string} sessionToken - Token sesi admin dari frontend (parameter ke-2)
 */
function importMembersFromReference(customSheetName, sessionToken) {
  requireAdminAuthorization_(sessionToken);
  const refId = PropertiesService.getScriptProperties().getProperty("REFERENCE_SHEET_ID");
  if (!refId) {
    throw new Error("Script Property REFERENCE_SHEET_ID belum diatur. Tambahkan ID spreadsheet referensi di Project Settings.");
  }
  const sheetName = customSheetName || "template_simkopdes";
  const refSs = SpreadsheetApp.openById(refId);
  
  // 1. Cari sheet bernama 'template_simkopdes'
  let refSheet = refSs.getSheetByName(sheetName);
  if (!refSheet) {
    // Fallback cerdas: cari sheet yang mengandung nama simkopdes atau ambil sheet pertama
    const allSheets = refSs.getSheets();
    refSheet = allSheets.find(s => s.getName().toLowerCase().includes("simkopdes")) || allSheets[0];
  }

  const refData = refSheet.getDataRange().getValues();
  if (refData.length <= 1) {
    return { success: false, message: `Sheet '${refSheet.getName()}' kosong atau tidak terbaca.` };
  }

  // 2. Deteksi index kolom dari header baris pertama
  const headerRow = refData[0].map(h => String(h || "").trim().toLowerCase());
  let nikIdx = headerRow.findIndex(h => h.includes("nik"));
  let namaIdx = headerRow.findIndex(h => h.includes("nama"));
  let phoneIdx = headerRow.findIndex(h => h.includes("phone") || h.includes("hp") || h.includes("wa"));
  let alamatIdx = headerRow.findIndex(h => h.includes("alamat"));
  let pekerjaanIdx = headerRow.findIndex(h => h.includes("pekerjaan"));
  let jkIdx = headerRow.findIndex(h => h.includes("jenis kelamin") || h.includes("kelamin"));
  const exitReasonIdx = headerRow.findIndex(h => h.replace(/\s+/g, " ").includes("alasan keluar"));

  // Default fallback index untuk template_simkopdes jika header berbeda format
  if (nikIdx === -1) nikIdx = 0;
  if (namaIdx === -1) namaIdx = 1;
  if (phoneIdx === -1) phoneIdx = 3;
  if (pekerjaanIdx === -1) pekerjaanIdx = 7;
  if (alamatIdx === -1) alamatIdx = 8;
  if (jkIdx === -1) jkIdx = 4;

  const db = getDatabase();
  const targetSheet = db.getSheetByName(CONFIG.SHEETS.ANGGOTA);
  const exitReasonColumn = ensureMemberExitReasonColumn_(targetSheet);
  
  // 3. Baca baris data anggota yang sudah ada untuk mencegah duplikasi data
  const existingValues = targetSheet.getDataRange().getValues();
  const existingMap = new Map();
  for (let i = 1; i < existingValues.length; i++) {
    const nik = String(existingValues[i][1]).trim();
    const nama = String(existingValues[i][3]).trim().toUpperCase();
    if (nik && nik !== "-") existingMap.set(nik, i + 1);
    if (nama) existingMap.set(nama, i + 1);
  }

  const rowsToAdd = [];
  let totalUpdated = 0;
  let currentCount = existingValues.length - 1;

  // 4. Proses baris data (lewati baris header ke-0)
  for (let r = 1; r < refData.length; r++) {
    const row = refData[r];
    const rawNama = String(row[namaIdx] || "").trim();
    if (!rawNama) continue;

    const rawNik = String(row[nikIdx] || "").trim();
    let rawPhone = String(row[phoneIdx] || "").trim();
    const rawAlamat = String(row[alamatIdx] || "").trim();
    const rawPekerjaan = String(row[pekerjaanIdx] || "").trim();
    const rawJk = String(row[jkIdx] || "").trim();
    const alasanKeluar = exitReasonIdx === -1 ? "" : String(row[exitReasonIdx] || "").trim();

    // Format nomor WhatsApp (tambahkan awalan jika perlu)
    if (rawPhone && rawPhone.startsWith("62")) {
      rawPhone = "+" + rawPhone;
    }

    // Cek duplikasi berdasarkan NIK atau Nama Lengkap
    const existingRow = rawNik && rawNik !== "-" && existingMap.has(rawNik)
      ? existingMap.get(rawNik)
      : existingMap.get(rawNama.toUpperCase());
    if (existingRow) {
      if (alasanKeluar) {
        targetSheet.getRange(existingRow, 7).setValue("NONAKTIF");
        targetSheet.getRange(existingRow, exitReasonColumn).setValue(alasanKeluar);
        totalUpdated++;
      }
      continue;
    }

    currentCount++;
    const memberId = "MBR-" + ("000" + currentCount).slice(-3);

    // Bangun catatan profil tambahan
    let catatanArr = [];
    if (rawPekerjaan) catatanArr.push(`Pekerjaan: ${rawPekerjaan}`);
    if (rawJk) catatanArr.push(`JK: ${rawJk}`);
    catatanArr.push(`Sumber: ${refSheet.getName()}`);

    const memberRow = [
      memberId,
      rawNik || "-",
      "-", // No KK
      rawNama,
      rawAlamat || "-",
      rawPhone || "-",
      alasanKeluar ? "NONAKTIF" : "AKTIF",
      0, // total_beli_kumulatif
      0, // total_beli_bulan_ini
      "", // tgl_terakhir_beli
      catatanArr.join(" | "),
      alasanKeluar
    ];
    while (memberRow.length < exitReasonColumn) memberRow.push("");
    memberRow[exitReasonColumn - 1] = alasanKeluar;
    rowsToAdd.push(memberRow);

    if (rawNik && rawNik !== "-") existingMap.set(rawNik, currentCount + 1);
    existingMap.set(rawNama.toUpperCase(), currentCount + 1);
  }

  if (rowsToAdd.length > 0) {
    targetSheet.getRange(targetSheet.getLastRow() + 1, 1, rowsToAdd.length, exitReasonColumn).setValues(rowsToAdd);
  }

  return {
    success: true,
    message: `Berhasil mengimpor ${rowsToAdd.length} anggota dan memperbarui ${totalUpdated} anggota nonaktif dari sheet '${refSheet.getName()}' Desa Gulun.`,
    sheetSource: refSheet.getName(),
    totalImported: rowsToAdd.length,
    totalUpdated: totalUpdated,
    totalMembersNow: targetSheet.getLastRow() - 1
  };
}
