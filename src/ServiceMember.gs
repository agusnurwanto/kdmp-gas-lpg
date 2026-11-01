/**
 * ==============================================================================
 * ServiceMember.gs - Layanan Manajemen Data Anggota KDMP Desa Gulun
 * ==============================================================================
 */

/**
 * Mengambil seluruh data anggota dengan opsi filter dan pencarian
 */
function getMemberExitReasonColumn_(sheet) {
  const lastColumn = Math.max(sheet.getLastColumn(), 11);
  const headers = sheet.getRange(1, 1, 1, lastColumn).getValues()[0];
  const index = headers.findIndex(function (header) {
    return String(header || "").trim().toLowerCase() === "alasan_keluar";
  });
  return index === -1 ? 0 : index + 1;
}

function ensureMemberExitReasonColumn_(sheet) {
  const existingColumn = getMemberExitReasonColumn_(sheet);
  if (existingColumn) return existingColumn;
  const column = Math.max(sheet.getLastColumn(), 11) + 1;
  sheet.getRange(1, column).setValue("alasan_keluar");
  return column;
}

function getAllMembers_(options) {
  options = options || {};
  const db = getDatabase();
  const sheet = db.getSheetByName(CONFIG.SHEETS.ANGGOTA);
  const values = sheet.getDataRange().getValues();
  const exitReasonColumn = getMemberExitReasonColumn_(sheet);

  if (values.length <= 1) {
    return [];
  }

  const expectedHeaders = [
    "id_anggota", "no_ktp", "no_kk", "nama_lengkap", "rt_rw", "no_whatsapp",
    "status_aktif", "total_beli_kumulatif", "total_beli_bulan_ini", "tgl_terakhir_beli", "catatan"
  ];
  const headersMatch = expectedHeaders.every(function (header, index) {
    return String(values[0][index] || "").trim().toLowerCase() === header;
  });
  if (!headersMatch) {
    throw new Error("Header sheet ANGGOTA tidak sesuai urutan skema aplikasi. Periksa header kolom tanpa mengubah data anggota.");
  }

  const members = [];
  const search = (options.search || "").toLowerCase().trim();
  const filterStatus = options.status || "";
  const filterUnserved = options.unservedOnly === true || options.unservedOnly === "true";

  for (let i = 1; i < values.length; i++) {
    const row = values[i];
    const member = {
      rowIndex: i + 1,
      id_anggota: String(row[0] || ""),
      no_ktp: String(row[1] || ""),
      no_kk: String(row[2] || ""),
      nama_lengkap: String(row[3] || ""),
      rt_rw: String(row[4] || ""),
      no_whatsapp: String(row[5] || ""),
      status_aktif: String(row[6] || "AKTIF"),
      total_beli_kumulatif: Number(row[7] || 0),
      total_beli_bulan_ini: Number(row[8] || 0),
      tgl_terakhir_beli: row[9] ? Utilities.formatDate(new Date(row[9]), "Asia/Jakarta", "yyyy-MM-dd HH:mm") : "-",
      catatan: String(row[10] || ""),
      alasan_keluar: exitReasonColumn ? String(row[exitReasonColumn - 1] || "") : ""
    };

    if (!member.nama_lengkap) continue;

    // Filter Pencarian Nama / NIK / RT
    if (search) {
      const matchSearch = member.nama_lengkap.toLowerCase().includes(search) ||
                          member.no_ktp.toLowerCase().includes(search) ||
                          member.id_anggota.toLowerCase().includes(search) ||
                          member.rt_rw.toLowerCase().includes(search);
      if (!matchSearch) continue;
    }

    // Filter Status
    if (filterStatus && member.status_aktif !== filterStatus) {
      continue;
    }

    // Filter Hanya yang Belum Terlayani Bulan Ini
    if (filterUnserved && member.total_beli_bulan_ini > 0) {
      continue;
    }
    members.push(member);
  }

  return members.sort(function(a, b) {
    const nameOrder = a.nama_lengkap.toLowerCase().localeCompare(b.nama_lengkap.toLowerCase(), "id");
    return nameOrder || a.id_anggota.localeCompare(b.id_anggota);
  });
}

function getAllMembers(options) {
  const showCumulative = String(getAppSettings().TAMPILKAN_TOTAL_KUMULATIF).toLowerCase() === "true";
  return getAllMembers_(options).map(function (member) {
    const publicMember = {
      id_anggota: member.id_anggota,
      nama_lengkap: member.nama_lengkap,
      rt_rw: member.rt_rw,
      status_aktif: member.status_aktif,
      total_beli_bulan_ini: member.total_beli_bulan_ini,
      tgl_terakhir_beli: member.tgl_terakhir_beli
    };
    if (showCumulative) publicMember.total_beli_kumulatif = member.total_beli_kumulatif;
    return publicMember;
  });
}

function getReportMembers() {
  const showCumulative = String(getAppSettings().TAMPILKAN_TOTAL_KUMULATIF).toLowerCase() === "true";
  const exemptionReasons = getQueueExemptionReasons_();
  return getAllMembers_().map(function (member) {
    const hasExemption = Object.prototype.hasOwnProperty.call(exemptionReasons, member.id_anggota);
    const reportMember = {
      id_anggota: member.id_anggota,
      nama_lengkap: member.nama_lengkap,
      rt_rw: member.rt_rw,
      status_aktif: member.status_aktif,
      alasan_keluar: member.alasan_keluar,
      total_beli_bulan_ini: member.total_beli_bulan_ini,
      tgl_terakhir_beli: member.tgl_terakhir_beli,
      is_pengecualian_antrian: hasExemption,
      alasan_tidak_membeli: hasExemption && member.total_beli_bulan_ini === 0
        ? exemptionReasons[member.id_anggota]
        : ""
    };
    if (showCumulative) reportMember.total_beli_kumulatif = member.total_beli_kumulatif;
    return reportMember;
  });
}

function getAdminMembers(sessionToken) {
  if (!validateSession(sessionToken)) {
    throw new Error("Unauthorized: Sesi admin tidak valid atau sudah kedaluwarsa.");
  }
  const exemptionReasons = getQueueExemptionReasons_();
  return getAllMembers_().map(function (member) {
    const hasExemption = Object.prototype.hasOwnProperty.call(exemptionReasons, member.id_anggota);
    return Object.assign({}, member, {
      is_pengecualian_antrian: hasExemption,
      alasan_tidak_membeli: hasExemption && member.total_beli_bulan_ini === 0
        ? exemptionReasons[member.id_anggota]
        : ""
    });
  });
}

function getQueueExemptionSheet_(createIfMissing) {
  const db = getDatabase();
  let sheet = db.getSheetByName(CONFIG.SHEETS.PENGECUALIAN_ANTRIAN_LPG);
  if (!sheet) {
    if (createIfMissing === false) return null;
    sheet = db.insertSheet(CONFIG.SHEETS.PENGECUALIAN_ANTRIAN_LPG);
  }

  const headers = ["id_anggota", "alasan", "dibuat_pada", "diperbarui_pada"];
  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, headers.length).setValues([headers])
      .setFontWeight("bold").setBackground("#7C3AED").setFontColor("#FFFFFF");
    sheet.setFrozenRows(1);
  } else {
    const existingHeaders = sheet.getRange(1, 1, 1, headers.length).getValues()[0]
      .map(function (header) { return String(header || "").trim(); });
    if (headers.some(function (header, index) { return existingHeaders[index] !== header; })) {
      throw new Error("Header sheet PENGECUALIAN_ANTRIAN_LPG tidak sesuai skema aplikasi.");
    }
  }
  return sheet;
}

function getQueueExemptionReasons_() {
  const sheet = getQueueExemptionSheet_(false);
  if (!sheet) return {};
  const lastRow = sheet.getLastRow();
  const reasons = {};
  if (lastRow <= 1) return reasons;

  sheet.getRange(2, 1, lastRow - 1, 2).getValues().forEach(function (row) {
    const memberId = String(row[0] || "").trim();
    if (memberId) reasons[memberId] = String(row[1] || "");
  });
  return reasons;
}

function assertQueueExemptionAdmin_(data) {
  data = data || {};
  if (!validateSession(data.sessionToken) && !validateApiKey(data.apiKey)) {
    throw new Error("Unauthorized: Sesi admin tidak valid atau sudah kedaluwarsa.");
  }
}

function getQueueExemptionRow_(sheet, memberId) {
  const lastRow = sheet.getLastRow();
  if (lastRow <= 1) return 0;
  const ids = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
  for (let i = 0; i < ids.length; i++) {
    if (String(ids[i][0] || "").trim() === memberId) return i + 2;
  }
  return 0;
}

function getQueueExemptionMember_(memberId) {
  const cleanId = String(memberId || "").trim();
  if (!cleanId) throw new Error("Pilih anggota yang akan dikecualikan.");
  const member = getAllMembers_().find(function (item) { return item.id_anggota === cleanId; });
  if (!member) throw new Error("Anggota yang dipilih tidak ditemukan di master anggota.");
  return member;
}

function getQueueExemptions(data) {
  assertQueueExemptionAdmin_(data);
  const sheet = getQueueExemptionSheet_();
  const membersById = {};
  getAllMembers_().forEach(function (member) { membersById[member.id_anggota] = member; });
  const lastRow = sheet.getLastRow();
  if (lastRow <= 1) return [];

  return sheet.getRange(2, 1, lastRow - 1, 2).getValues()
    .filter(function (row) { return String(row[0] || "").trim(); })
    .map(function (row) {
      const memberId = String(row[0]).trim();
      const member = membersById[memberId];
      return {
        id_anggota: memberId,
        nama_lengkap: member ? member.nama_lengkap : "Anggota tidak ditemukan",
        rt_rw: member ? member.rt_rw : "-",
        alasan: String(row[1] || "")
      };
    })
    .sort(function (a, b) {
      return a.nama_lengkap.localeCompare(b.nama_lengkap, "id") || a.id_anggota.localeCompare(b.id_anggota);
    });
}

function addQueueExemption(data) {
  data = data || {};
  assertQueueExemptionAdmin_(data);
  const member = getQueueExemptionMember_(data.id_anggota);
  const reason = String(data.alasan || "").trim();
  if (!reason) throw new Error("Alasan pengecualian wajib diisi.");
  if (reason.length > 500) throw new Error("Alasan pengecualian maksimal 500 karakter.");

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const sheet = getQueueExemptionSheet_();
    if (getQueueExemptionRow_(sheet, member.id_anggota)) {
      throw new Error("Anggota ini sudah terdaftar sebagai pengecualian antrian.");
    }
    const now = new Date();
    sheet.appendRow([member.id_anggota, reason, now, now]);
    return { success: true, message: "Pengecualian antrian untuk " + member.nama_lengkap + " berhasil ditambahkan." };
  } finally {
    lock.releaseLock();
  }
}

function updateQueueExemption(data) {
  data = data || {};
  assertQueueExemptionAdmin_(data);
  const originalId = String(data.id_anggota_lama || "").trim();
  if (!originalId) throw new Error("ID anggota pengecualian tidak valid.");
  const member = getQueueExemptionMember_(data.id_anggota);
  const reason = String(data.alasan || "").trim();
  if (!reason) throw new Error("Alasan pengecualian wajib diisi.");
  if (reason.length > 500) throw new Error("Alasan pengecualian maksimal 500 karakter.");

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const sheet = getQueueExemptionSheet_();
    const rowIndex = getQueueExemptionRow_(sheet, originalId);
    if (!rowIndex) throw new Error("Data pengecualian anggota tidak ditemukan.");
    const duplicateRow = getQueueExemptionRow_(sheet, member.id_anggota);
    if (duplicateRow && duplicateRow !== rowIndex) {
      throw new Error("Anggota ini sudah terdaftar sebagai pengecualian antrian.");
    }
    sheet.getRange(rowIndex, 1, 1, 2).setValues([[member.id_anggota, reason]]);
    sheet.getRange(rowIndex, 4).setValue(new Date());
    return { success: true, message: "Pengecualian antrian untuk " + member.nama_lengkap + " berhasil diperbarui." };
  } finally {
    lock.releaseLock();
  }
}

function deleteQueueExemption(data) {
  data = data || {};
  assertQueueExemptionAdmin_(data);
  const memberId = String(data.id_anggota || "").trim();
  if (!memberId) throw new Error("ID anggota pengecualian tidak valid.");

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const sheet = getQueueExemptionSheet_();
    const rowIndex = getQueueExemptionRow_(sheet, memberId);
    if (!rowIndex) throw new Error("Data pengecualian anggota tidak ditemukan.");
    sheet.deleteRow(rowIndex);
    return { success: true, message: "Pengecualian antrian anggota " + memberId + " berhasil dihapus." };
  } finally {
    lock.releaseLock();
  }
}

/**
 * Mengambil detail satu anggota berdasarkan ID atau NIK
 */
function getMemberById_(memberIdOrNik) {
  if (!memberIdOrNik) return null;
  const members = getAllMembers_();
  const query = String(memberIdOrNik).trim().toLowerCase();
  
  return members.find(m => 
    m.id_anggota.toLowerCase() === query || 
    m.no_ktp.toLowerCase() === query ||
    m.nama_lengkap.toLowerCase() === query
  ) || null;
}

/**
 * Menambahkan anggota baru ke Sheet ANGGOTA
 * @param {Object} data - Data anggota baru. Sertakan data.sessionToken untuk validasi sesi dari frontend.
 */
function addMember(data) {
  // Validasi sesi jika ada sessionToken dalam data (dikirim dari frontend)
  if (data.sessionToken !== undefined && !validateSession(data.sessionToken)) {
    return { success: false, message: "Unauthorized: Sesi admin tidak valid atau sudah kedaluwarsa.", code: 403 };
  }
  if (!data.nama_lengkap) {
    throw new Error("Nama lengkap anggota wajib diisi.");
  }

  const db = getDatabase();
  const sheet = db.getSheetByName(CONFIG.SHEETS.ANGGOTA);
  const lastRow = sheet.getLastRow();
  const exitReasonColumn = ensureMemberExitReasonColumn_(sheet);
  
  const newId = "MBR-" + ("000" + lastRow).slice(-3);
  const rowData = [
    newId,
    data.no_ktp || "-",
    data.no_kk || "-",
    data.nama_lengkap.trim(),
    data.rt_rw || "-",
    data.no_whatsapp || "-",
    data.status_aktif || "AKTIF",
    0, // total_beli_kumulatif
    0, // total_beli_bulan_ini
    "", // tgl_terakhir_beli
    data.catatan || "Ditambahkan manual",
    data.alasan_keluar || ""
  ];
  while (rowData.length < exitReasonColumn) rowData.push("");
  rowData[exitReasonColumn - 1] = data.alasan_keluar || "";

  sheet.getRange(lastRow + 1, 1, 1, exitReasonColumn).setValues([rowData]);

  return {
    success: true,
    message: `Anggota ${data.nama_lengkap} (${newId}) berhasil didaftarkan!`,
    memberId: newId
  };
}

/**
 * Memperbarui data anggota
 * @param {Object} data - Data update. Sertakan data.sessionToken untuk validasi sesi dari frontend.
 */
function updateMember(memberId, data) {
  // Validasi sesi jika ada sessionToken dalam data (dikirim dari frontend)
  if (data.sessionToken !== undefined && !validateSession(data.sessionToken)) {
    return { success: false, message: "Unauthorized: Sesi admin tidak valid atau sudah kedaluwarsa.", code: 403 };
  }
  const db = getDatabase();
  const sheet = db.getSheetByName(CONFIG.SHEETS.ANGGOTA);
  const values = sheet.getDataRange().getValues();

  for (let i = 1; i < values.length; i++) {
    if (values[i][0] === memberId) {
      const rowIndex = i + 1;
      if (data.nama_lengkap !== undefined) sheet.getRange(rowIndex, 4).setValue(data.nama_lengkap);
      if (data.rt_rw !== undefined) sheet.getRange(rowIndex, 5).setValue(data.rt_rw);
      if (data.no_whatsapp !== undefined) sheet.getRange(rowIndex, 6).setValue(data.no_whatsapp);
      if (data.status_aktif !== undefined) sheet.getRange(rowIndex, 7).setValue(data.status_aktif);
      if (data.catatan !== undefined) sheet.getRange(rowIndex, 11).setValue(data.catatan);
      if (data.alasan_keluar !== undefined) {
        const exitReasonColumn = ensureMemberExitReasonColumn_(sheet);
        sheet.getRange(rowIndex, exitReasonColumn).setValue(data.alasan_keluar);
      }

      return {
        success: true,
        message: `Data anggota ${memberId} berhasil diperbarui.`
      };
    }
  }

  throw new Error(`Anggota dengan ID ${memberId} tidak ditemukan.`);
}

/**
 * Me-reset kuota bulanan anggota (total_beli_bulan_ini = 0) saat pergantian bulan baru
 * @param {string} sessionToken - Token sesi admin dari frontend
 */
function resetMonthlyQuota(sessionToken) {
  if (sessionToken !== undefined && !validateSession(sessionToken)) {
    return { success: false, message: "Unauthorized: Sesi admin tidak valid atau sudah kedaluwarsa.", code: 403 };
  }
  const db = getDatabase();
  const sheet = db.getSheetByName(CONFIG.SHEETS.ANGGOTA);
  const lastRow = sheet.getLastRow();
  
  if (lastRow <= 1) return { success: true, message: "Tidak ada data anggota untuk di-reset." };

  const range = sheet.getRange(2, 9, lastRow - 1, 1);
  const zeros = new Array(lastRow - 1).fill([0]);
  range.setValues(zeros);

  return {
    success: true,
    message: `Kuota bulanan untuk ${lastRow - 1} anggota berhasil di-reset untuk bulan baru!`
  };
}
