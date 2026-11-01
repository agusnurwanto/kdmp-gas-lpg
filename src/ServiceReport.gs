/**
 * ==============================================================================
 * ServiceReport.gs - Layanan Laporan, Dashboard, dan Analitik KDMP Desa Gulun
 * ==============================================================================
 */

/**
 * Mengambil ringkasan indikator kinerja utama (KPI) Dashboard
 */
function getDashboardSummary() {
  const members = getReportMembers();
  const batches = getAllBatches();

  const totalMembers = members.length;
  const activeMembers = members.filter(m => m.status_aktif === "AKTIF").length;
  const inactiveMembers = members.filter(m => m.status_aktif !== "AKTIF");
  
  // Anggota tanpa pembelian yang dikecualikan tidak termasuk prioritas antrian.
  const servedMembers = members.filter(m => m.status_aktif === "AKTIF" && m.total_beli_bulan_ini > 0);
  const unservedMembers = members.filter(m =>
    m.status_aktif === "AKTIF" && m.total_beli_bulan_ini === 0 && !m.is_pengecualian_antrian
  );
  const nonBuyingExemptMembers = members.filter(m =>
    m.status_aktif === "AKTIF" && m.total_beli_bulan_ini === 0 && m.is_pengecualian_antrian
  );

  // Total tabung terdistribusi bulan ini
  const totalGasDistributedMonth = members.reduce((sum, m) => sum + (m.total_beli_bulan_ini || 0), 0);
  const monthlyTargetQuota = CONFIG.MONTHLY_QUOTA;
  const remainingMonthlyQuota = Math.max(0, monthlyTargetQuota - totalGasDistributedMonth);

  // Rekap per RT/RW
  const rtRwStats = {};
  members.forEach(m => {
    const key = m.rt_rw || "Lainnya";
    if (!rtRwStats[key]) {
      rtRwStats[key] = { total: 0, served: 0, unserved: 0 };
    }
    rtRwStats[key].total++;
    if (m.total_beli_bulan_ini > 0) {
      rtRwStats[key].served++;
    } else if (!m.is_pengecualian_antrian) {
      rtRwStats[key].unserved++;
    }
  });

  return {
    success: true,
    totalMembers: totalMembers,
    activeMembers: activeMembers,
    inactiveMemberCount: inactiveMembers.length,
    monthlyTargetQuota: monthlyTargetQuota,
    totalGasDistributedMonth: totalGasDistributedMonth,
    remainingMonthlyQuota: remainingMonthlyQuota,
    servedCountMonth: servedMembers.length,
    unservedCountMonth: unservedMembers.length,
    nonBuyingExemptCount: nonBuyingExemptMembers.length,
    fulfillmentPercentage: totalMembers > 0 ? Math.round((servedMembers.length / totalMembers) * 100) : 0,
    quotaFulfillmentPercentage: Math.round((totalGasDistributedMonth / monthlyTargetQuota) * 100),
    recentBatches: batches,  // Semua batch untuk dropdown filter publik
    rtRwBreakdown: rtRwStats
  };
}

/**
 * Mengambil laporan rekapitulasi data anggota untuk ekspor / tampilan tabel
 */
function getMemberReportTable(options) {
  const members = getAllMembers(options);
  return {
    success: true,
    total: members.length,
    data: members
  };
}
