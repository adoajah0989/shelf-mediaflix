import { db } from '../db/index.ts';
import {
  activityLogs,
  assetModels,
  assets,
  auditItems,
  audits,
  bookingItems,
  bookings,
  categories,
  customFieldDefinitions,
  issues,
  kitItems,
  kits,
  locations,
  reminders,
  stockMovements,
  tags,
  workspaceMembers,
} from '../db/schema.ts';

export async function seedStarterWorkspace(params: {
  workspaceId: number;
  ownerMemberId: number;
  ownerName: string;
  ownerUserId: number;
}) {
  const { workspaceId, ownerMemberId, ownerName, ownerUserId } = params;

  // 1. Additional team members (including non-registered members per PRD §2)
  const insertedMembers = await db
    .insert(workspaceMembers)
    .values([
      {
        workspaceId,
        displayName: 'Raka Pratama',
        email: 'raka.pratama@tim.local',
        role: 'administrator',
        memberType: 'invited',
        department: 'Operasional Studio',
      },
      {
        workspaceId,
        displayName: 'Dina Lestari',
        email: 'dina.lestari@tim.local',
        role: 'manager',
        memberType: 'invited',
        department: 'Produksi Lapangan',
      },
      {
        workspaceId,
        displayName: 'Budi Santoso (Teknisi Lapangan)',
        email: '',
        role: 'base',
        memberType: 'non_registered',
        department: 'Audio & Pencahayaan',
      },
    ])
    .returning();

  const managerMember = insertedMembers[1];
  const nonRegisteredMember = insertedMembers[2];

  // 2. Categories
  const insertedCategories = await db
    .insert(categories)
    .values([
      { workspaceId, name: 'Kamera & Optik', description: 'Kamera sinema, lensa, dan rig', color: '#EF6820' },
      { workspaceId, name: 'Komputasi & IT', description: 'Laptop kerja dan workstation', color: '#2563EB' },
      { workspaceId, name: 'Audio & Mikrofon', description: 'Field recorder dan mikrofon', color: '#059669' },
      { workspaceId, name: 'Pencahayaan', description: 'Lampu LED dan aksesori', color: '#D97706' },
      { workspaceId, name: 'Kabel & Habis Pakai', description: 'Kabel SDI, baterai, dan media penyimpanan', color: '#64748B' },
    ])
    .returning();

  const [catCamera, catIT, catAudio, catLight, catConsumable] = insertedCategories;

  // 3. Tags
  const insertedTags = await db
    .insert(tags)
    .values([
      { workspaceId, name: 'Prioritas Tinggi', color: '#DC2626' },
      { workspaceId, name: 'Lapangan', color: '#0284C7' },
      { workspaceId, name: 'Studio A', color: '#059669' },
      { workspaceId, name: 'Baru Kalibrasi', color: '#7C3AED' },
    ])
    .returning();

  const [tagPriority, tagField, tagStudio] = insertedTags;

  // 4. Locations
  const insertedLocations = await db
    .insert(locations)
    .values([
      { workspaceId, name: 'Gudang Utama Rak A1', address: 'Lantai 1, Ruang Peralatan', notes: 'Rak penyimpanan terkunci akses' },
      { workspaceId, name: 'Studio Produksi Jakarta', address: 'Gedung B, Lantai 3', notes: 'Peralatan siap pakai harian' },
      { workspaceId, name: 'Lemari IT & Workstation', address: 'Lantai 2, Ruang Server', notes: 'Pengawasan suhu 20°C' },
    ])
    .returning();

  const [locWarehouse, locStudio, locIT] = insertedLocations;

  // 5. Asset Models
  const insertedModels = await db
    .insert(assetModels)
    .values([
      {
        workspaceId,
        name: 'Cinema Rig 6K Pro',
        manufacturer: 'Blackmagic / CineRig',
        modelNumber: 'CR-6KP-2026',
        categoryId: catCamera.id,
        notes: 'Kamera utama produksi dokumenter',
      },
      {
        workspaceId,
        name: 'Workstation Pro 16',
        manufacturer: 'Apex Compute',
        modelNumber: 'WP16-M4',
        categoryId: catIT.id,
        notes: 'Laptop editing & DIT',
      },
    ])
    .returning();

  // 6. Custom Field Definitions (covering all 7 types from PRD §3)
  await db.insert(customFieldDefinitions).values([
    { workspaceId, name: 'Kondisi Fisik', fieldType: 'select', options: ['Prima', 'Layak Pakai', 'Perlu Servis'], required: false },
    { workspaceId, name: 'Garansi Berlaku Hingga', fieldType: 'date', options: [], required: false },
    { workspaceId, name: 'Terkalibrasi', fieldType: 'boolean', options: [], required: false },
    { workspaceId, name: 'Biaya Penggantian', fieldType: 'currency', options: [], required: false },
  ]);

  // 7. Assets (Individual + Quantity tracked, using generated studio images)
  const insertedAssets = await db
    .insert(assets)
    .values([
      {
        workspaceId,
        name: 'Kamera Sinema 6K Rig #01',
        assetTag: 'SHF-CAM001',
        serialNumber: 'SN-CR6K-88210',
        trackingType: 'individual',
        quantityTotal: 1,
        quantityAvailable: 1,
        status: 'available',
        categoryId: catCamera.id,
        locationId: locWarehouse.id,
        assetModelId: insertedModels[0].id,
        photoUrl: '/src/assets/images/asset_cinema_camera_1798134476062.jpg',
        description: 'Paket bodi kamera sinema lengkap dengan lensa prime 35mm T1.5, matte box, dan monitor eksternal.',
        purchasePrice: 68500000,
        purchaseDate: '2026-02-14',
        customFields: { 'Kondisi Fisik': 'Prima', Terkalibrasi: true, 'Biaya Penggantian': 72000000 },
        tagIds: [tagPriority.id, tagField.id],
      },
      {
        workspaceId,
        name: 'MacBook Pro Workstation 16"',
        assetTag: 'SHF-LAP002',
        serialNumber: 'SN-MBP16-44192',
        trackingType: 'individual',
        quantityTotal: 1,
        quantityAvailable: 0,
        status: 'in_custody',
        custodyMemberId: nonRegisteredMember.id,
        custodySince: new Date(Date.now() - 1000 * 60 * 60 * 36),
        categoryId: catIT.id,
        locationId: locIT.id,
        assetModelId: insertedModels[1].id,
        photoUrl: '/src/assets/images/asset_laptop_pro_1798134475422.jpg',
        description: 'Laptop workstation untuk ingest data dan color grading lapangan.',
        purchasePrice: 42000000,
        purchaseDate: '2026-04-03',
        customFields: { 'Kondisi Fisik': 'Prima', Terkalibrasi: true },
        tagIds: [tagPriority.id],
      },
      {
        workspaceId,
        name: 'Field Audio Recorder + Shotgun Mic',
        assetTag: 'SHF-AUD003',
        serialNumber: 'SN-MIX6-10934',
        trackingType: 'individual',
        quantityTotal: 1,
        quantityAvailable: 1,
        status: 'available',
        categoryId: catAudio.id,
        locationId: locStudio.id,
        photoUrl: '/src/assets/images/asset_audio_kit_1798134476838.jpg',
        description: 'Perekam audio 6-channel dengan mikrofon shotgun dan windshield bulu.',
        purchasePrice: 18500000,
        purchaseDate: '2026-05-11',
        customFields: { 'Kondisi Fisik': 'Prima', Terkalibrasi: true },
        tagIds: [tagField.id],
      },
      {
        workspaceId,
        name: 'Panel LED Bi-Color Studio 120W',
        assetTag: 'SHF-LGT004',
        serialNumber: 'SN-LED120-5591',
        trackingType: 'individual',
        quantityTotal: 1,
        quantityAvailable: 1,
        status: 'available',
        categoryId: catLight.id,
        locationId: locStudio.id,
        photoUrl: '/src/assets/images/asset_studio_light_1798134474228.jpg',
        description: 'Panel LED bi-color 3200K–5600K lengkap dengan light stand aluminium.',
        purchasePrice: 7400000,
        purchaseDate: '2026-06-19',
        customFields: { 'Kondisi Fisik': 'Layak Pakai', Terkalibrasi: false },
        tagIds: [tagStudio.id],
      },
      {
        workspaceId,
        name: 'Kabel SDI 12G 10 Meter',
        assetTag: 'SHF-CBL005',
        serialNumber: '',
        trackingType: 'quantity',
        quantityTotal: 18,
        quantityAvailable: 14,
        status: 'available',
        categoryId: catConsumable.id,
        locationId: locWarehouse.id,
        photoUrl: '',
        description: 'Kabel video BNC 12G-SDI panjang 10 meter untuk koneksi monitor dan kamera.',
        purchasePrice: 450000,
        purchaseDate: '2026-07-02',
        customFields: { 'Kondisi Fisik': 'Prima' },
        tagIds: [tagStudio.id, tagField.id],
      },
      {
        workspaceId,
        name: 'Baterai V-Mount 150Wh',
        assetTag: 'SHF-BAT006',
        serialNumber: '',
        trackingType: 'quantity',
        quantityTotal: 10,
        quantityAvailable: 8,
        status: 'available',
        categoryId: catConsumable.id,
        locationId: locWarehouse.id,
        photoUrl: '',
        description: 'Baterai cadangan V-Mount kapasitas tinggi untuk kamera dan LED panel.',
        purchasePrice: 2800000,
        purchaseDate: '2026-08-10',
        customFields: { 'Kondisi Fisik': 'Prima' },
        tagIds: [tagField.id],
      },
    ])
    .returning();

  const [camAsset, laptopAsset, audioAsset, lightAsset, cableAsset, batteryAsset] = insertedAssets;

  // 8. Stock movements for quantity assets
  await db.insert(stockMovements).values([
    {
      workspaceId,
      assetId: cableAsset.id,
      movementType: 'initial',
      quantityDelta: 18,
      quantityAfter: 18,
      note: 'Stok awal inventaris studio',
      performedByName: ownerName,
    },
    {
      workspaceId,
      assetId: cableAsset.id,
      movementType: 'checkout',
      quantityDelta: -4,
      quantityAfter: 14,
      note: 'Dipakai di set Studio A',
      performedByName: ownerName,
    },
    {
      workspaceId,
      assetId: batteryAsset.id,
      movementType: 'initial',
      quantityDelta: 10,
      quantityAfter: 10,
      note: 'Pengadaan kuartal 3',
      performedByName: ownerName,
    },
    {
      workspaceId,
      assetId: batteryAsset.id,
      movementType: 'damaged',
      quantityDelta: -2,
      quantityAfter: 8,
      note: '2 unit sel baterai menurun, masuk karantina',
      performedByName: ownerName,
    },
  ]);

  // 9. Kits
  const insertedKits = await db
    .insert(kits)
    .values([
      {
        workspaceId,
        name: 'Paket Dokumenter Lapangan A',
        kitTag: 'KIT-DOC01',
        description: 'Paket lengkap kamera sinema 6K + audio recorder + 2 kabel SDI.',
        locationId: locWarehouse.id,
        status: 'available',
      },
    ])
    .returning();

  await db.insert(kitItems).values([
    { kitId: insertedKits[0].id, assetId: camAsset.id, quantity: 1 },
    { kitId: insertedKits[0].id, assetId: audioAsset.id, quantity: 1 },
    { kitId: insertedKits[0].id, assetId: cableAsset.id, quantity: 2 },
  ]);

  // 10. Bookings (1 ongoing, 1 upcoming reserved)
  const now = new Date();
  const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  const nextWeekStart = new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000);
  const nextWeekEnd = new Date(now.getTime() + 5 * 24 * 60 * 60 * 1000);

  const insertedBookings = await db
    .insert(bookings)
    .values([
      {
        workspaceId,
        title: 'Syuting Profil Perusahaan Bandung',
        status: 'ongoing',
        approvalStatus: 'approved',
        responsibleMemberId: managerMember.id,
        createdByUserId: ownerUserId,
        startDate: yesterday,
        endDate: tomorrow,
        notes: 'Pengambilan gambar outdoor 2 hari.',
      },
      {
        workspaceId,
        title: 'Workshop Pencahayaan Studio B',
        status: 'reserved',
        approvalStatus: 'not_required',
        responsibleMemberId: ownerMemberId,
        createdByUserId: ownerUserId,
        startDate: nextWeekStart,
        endDate: nextWeekEnd,
        notes: 'Persiapan demo panel LED.',
      },
    ])
    .returning();

  await db.insert(bookingItems).values([
    {
      bookingId: insertedBookings[0].id,
      itemType: 'asset',
      assetId: audioAsset.id,
      quantityRequested: 1,
      quantityCheckedOut: 1,
      quantityCheckedIn: 0,
    },
    {
      bookingId: insertedBookings[0].id,
      itemType: 'asset',
      assetId: batteryAsset.id,
      quantityRequested: 4,
      quantityCheckedOut: 4,
      quantityCheckedIn: 1,
    },
    {
      bookingId: insertedBookings[1].id,
      itemType: 'asset',
      assetId: lightAsset.id,
      quantityRequested: 1,
      quantityCheckedOut: 0,
      quantityCheckedIn: 0,
    },
  ]);

  // 11. Active Audit
  const [insertedAudit] = await db
    .insert(audits)
    .values({
      workspaceId,
      title: 'Audit Fisik Akhir Tahun Gudang Utama',
      status: 'active',
      assigneeMemberId: ownerMemberId,
      locationId: locWarehouse.id,
      notes: 'Pastikan seluruh label QR terbaca jelas.',
      startedAt: new Date(now.getTime() - 2 * 60 * 60 * 1000),
    })
    .returning();

  await db.insert(auditItems).values([
    { auditId: insertedAudit.id, assetId: camAsset.id, scanStatus: 'found', scannedAt: now, note: 'Label utuh di casing' },
    { auditId: insertedAudit.id, assetId: cableAsset.id, scanStatus: 'pending', note: '' },
    { auditId: insertedAudit.id, assetId: batteryAsset.id, scanStatus: 'pending', note: '' },
  ]);

  // 12. Reminders & Issues
  await db.insert(reminders).values([
    {
      workspaceId,
      assetId: camAsset.id,
      title: 'Kalibrasi Sensor & Pembersihan Lensa',
      dueDate: new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
      status: 'open',
      assignedMemberId: ownerMemberId,
      notes: 'Jadwalkan ke pusat servis resmi.',
    },
  ]);

  await db.insert(issues).values([
    {
      workspaceId,
      assetId: lightAsset.id,
      reportedByMemberId: managerMember.id,
      title: 'Knob pengunci stand sedikit longgar',
      description: 'Perlu penggantian baut pengunci tripod agar tidak turun saat panel dimiringkan.',
      severity: 'medium',
      status: 'open',
    },
  ]);

  // 13. Activity logs
  await db.insert(activityLogs).values([
    {
      workspaceId,
      entityType: 'workspace',
      entityId: workspaceId,
      action: 'created',
      summary: `Workspace dibuat dengan data awal peralatan studio (${insertedAssets.length} aset).`,
      actorName: ownerName,
      actorUserId: ownerUserId,
    },
    {
      workspaceId,
      entityType: 'custody',
      entityId: laptopAsset.id,
      action: 'assigned',
      summary: `Serah terima MacBook Pro Workstation 16" kepada ${nonRegisteredMember.displayName}.`,
      actorName: ownerName,
      actorUserId: ownerUserId,
    },
  ]);
}
