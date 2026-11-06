/**
 * ==============================================================================
 * Api.gs - REST API Router untuk Integrasi MCP Server & AI Agent
 * ==============================================================================
 */

/**
 * Memproses permintaan API GET
 * - Action publik: tidak butuh auth (getDashboard, getBatches, getQueue, dll.)
 * - Action admin GET: wajib apiKey
 */
function handleApiGet(params) {
  const action = params.action || params.api;
  let result = {};

  // Action publik — boleh diakses siapa saja (read-only, tanpa data sensitif)
  switch (action) {
    case "getDashboard":
    case "getDashboardSummary":
      result = getDashboardSummary();
      return ContentService.createTextOutput(JSON.stringify(result))
        .setMimeType(ContentService.MimeType.JSON);

    case "getAppSettings":
      result = getAppSettings();
      return ContentService.createTextOutput(JSON.stringify(result))
        .setMimeType(ContentService.MimeType.JSON);

    case "getPublicProductOrderData":
      result = getPublicProductOrderData(params.id_produk || params.productId, {});
      return ContentService.createTextOutput(JSON.stringify(result))
        .setMimeType(ContentService.MimeType.JSON);

    case "getPublicProductPurchaseReport":
      result = getPublicProductPurchaseReport(params.id_produk || params.productId);
      return ContentService.createTextOutput(JSON.stringify(result))
        .setMimeType(ContentService.MimeType.JSON);

    case "getBatches":
      result = { success: true, data: getAllBatches() };
      return ContentService.createTextOutput(JSON.stringify(result))
        .setMimeType(ContentService.MimeType.JSON);

    case "getQueue":
    case "getQueueByBatch":
      if (!params.batchId) {
        result = { success: false, message: "Parameter 'batchId' diperlukan." };
      } else {
        // Data antrian publik: tampilkan nama & no urut, TANPA no WA & NIK
        const rawQueue = getQueueByBatch(params.batchId, params.sessionToken);
        result = {
          success: true,
          batchId: params.batchId,
          data: rawQueue.map(function(item) {
            return {
              id_batch: item.id_batch,
              no_urut: item.no_urut,
              nama_anggota_penerima: item.nama_anggota_penerima,
              rt_rw_penerima: item.rt_rw_penerima,
              jumlah_tabung: item.jumlah_tabung,
              is_historical_import: item.is_historical_import,
              status_antrian: item.status_antrian,
              waktu_ambil: item.waktu_ambil
            };
          })
        };
      }
      return ContentService.createTextOutput(JSON.stringify(result))
        .setMimeType(ContentService.MimeType.JSON);

    case "getMember": {
      // Hanya boleh dengan apiKey — data anggota bersifat sensitif (NIK, no WA)
      if (!validateApiKey(params.apiKey)) {
        return ContentService.createTextOutput(JSON.stringify(unauthorizedResponse()))
          .setMimeType(ContentService.MimeType.JSON);
      }
      const member = getMemberById_(params.id || params.memberId || params.query);
      result = member
        ? { success: true, data: member }
        : { success: false, message: "Anggota tidak ditemukan." };
      return ContentService.createTextOutput(JSON.stringify(result))
        .setMimeType(ContentService.MimeType.JSON);
    }

    case "getMembers":
      // Data anggota lengkap (termasuk NIK & WA) — wajib apiKey
      if (!validateApiKey(params.apiKey)) {
        return ContentService.createTextOutput(JSON.stringify(unauthorizedResponse()))
          .setMimeType(ContentService.MimeType.JSON);
      }
      result = {
        success: true,
        data: getAllMembers_({
          search: params.search,
          status: params.status,
          unservedOnly: params.unservedOnly
        })
      };
      return ContentService.createTextOutput(JSON.stringify(result))
        .setMimeType(ContentService.MimeType.JSON);

    case "getTransactions":
      // Riwayat transaksi — wajib apiKey
      if (!validateApiKey(params.apiKey)) {
        return ContentService.createTextOutput(JSON.stringify(unauthorizedResponse()))
          .setMimeType(ContentService.MimeType.JSON);
      }
      result = { success: true, data: getAllTransactions(Number(params.limit) || 50, params) };
      return ContentService.createTextOutput(JSON.stringify(result))
        .setMimeType(ContentService.MimeType.JSON);

    default:
      result = {
        success: false,
        message: `Action '${action}' tidak dikenali. Endpoint API siap digunakan untuk MCP Server.`
      };
      return ContentService.createTextOutput(JSON.stringify(result))
        .setMimeType(ContentService.MimeType.JSON);
  }
}

/**
 * Memproses permintaan API POST dari MCP Server atau Webhook.
 * Semua action write wajib menyertakan apiKey (MCP/REST) atau sessionToken (frontend).
 * Action publik tanpa auth: loginAdmin dan pemesanan produk publik.
 */
function handleApiPost(data) {
  const action = data.action;

  // ── Action Publik (tidak butuh auth) ─────────────────────────────────────
  switch (action) {
    case "loginAdmin":
      return loginAdmin(data.pin);

    case "getDashboardSummary":
      return getDashboardSummary();

    case "getAppSettings":
      return getAppSettings();

    case "getQueueByBatch":
      return { success: true, data: getQueueByBatch(data.batchId, data.sessionToken) };

    case "getAllMembers":
      // Tanpa auth: kembalikan data tanpa info sensitif (no WA, NIK disembunyikan)
      if (!isAuthorized(data)) {
        return { success: true, data: getAllMembers(data.options) };
      }
      // Dengan auth: kembalikan data lengkap
      return { success: true, data: getAllMembers_(data.options) };

    case "getPublicProductOrderData":
      return getPublicProductOrderData(data.id_produk, {
        sessionToken: data.sessionToken,
        includeCompleted: data.includeCompleted === true || String(data.includeCompleted || "").toLowerCase() === "true"
      });

    case "getPublicProductPurchaseReport":
      return getPublicProductPurchaseReport(data.id_produk || data.productId);

    case "submitPublicProductOrder":
      return submitPublicProductOrder(data);
  }

  // ── Semua action berikut WAJIB autentikasi ────────────────────────────────
  if (!isAuthorized(data)) {
    return unauthorizedResponse();
  }

  switch (action) {
    case "setupDatabase":
      return setupDatabase(data.spreadsheetId, data);

    case "importReferenceMembers":
      return importMembersFromReference(data.sheetName || "template_simkopdes", data);

    case "createBatch":
      return createBatch(data.tglJadwal, data.waktuKirim, data.jumlahStok, data);

    case "generateBatchQueue":
      return generateBatchQueue(data.batchId, data.quotaLimit, data);

    case "swapQueuePosition":
      return swapQueuePosition(data.queueId1, data.queueId2, data);

    case "replaceQueueMember":
      return replaceQueueMember(data.queueId, data.newMemberId, data.reason, data);

    case "replaceQueueMembersBulk":
      return replaceQueueMembersBulk(data.batchId, data.mappings, data.reason, data);

    case "updateQueueItemsBulk":
      return updateQueueItemsBulk(data.batchId, data.mappings, data);

    case "createDatabaseBackup":
      return createDatabaseBackup(data);

    case "restoreDatabaseBackup":
      return restoreDatabaseBackup(data.backup, data);

    case "cancelOrSkipQueue":
      return cancelOrSkipQueue(data.queueId, data.reason, data);

    case "confirmPickupAndPayment":
      return confirmPickupAndPayment(data);

    case "addMember":
      return addMember(data);

    case "updateMember":
      return updateMember(data.memberId, data);

    case "getQueueExemptions":
      return { success: true, data: getQueueExemptions(data) };

    case "addQueueExemption":
      return addQueueExemption(data);

    case "updateQueueExemption":
      return updateQueueExemption(data);

    case "deleteQueueExemption":
      return deleteQueueExemption(data);

    case "resetMonthlyQuota":
      return resetMonthlyQuota(data);

    case "changeAdminPin":
      return changeAdminPin(data.oldPin, data.newPin, data);

    case "recordWaSent":
      return recordWaSent(data.queueId, data);

    case "getProductManagementData":
      return getProductManagementData(data);

    case "updatePublicProductOrder":
      return updatePublicProductOrder(data);

    case "saveProduct":
      return saveProduct(data);

    case "deleteProduct":
      return deleteProduct(data);

    case "recordProductStockIn":
      return recordProductStockIn(data);

    case "recordProductSale":
      return recordProductSale(data);

    case "logoutAdmin":
      return logoutAdmin(data);

    default:
      return {
        success: false,
        message: `Action '${action}' tidak dikenali di handleApiPost.`
      };
  }
}
