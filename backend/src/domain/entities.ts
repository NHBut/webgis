export interface User {
  id: string;
  username: string;
  passwordHash: string;
  fullName: string;
  email: string;
  role: 'admin' | 'editor' | 'viewer';
  createdAt: string;
}

export interface OrthoLayer {
  id: string;
  name: string;
  date: string;
  tileUrl: string;
  visible: boolean;
  opacity: number;
}

export interface CadLayer {
  id: string;
  name: string;
  date: string;
  format: 'DXF' | 'DGN' | 'DWG' | 'GEOJSON';
  visible: boolean;
  heightOffset?: number;
  projectionMode?: 'flat' | 'drape';
}

export interface MeshLayer {
  id: string;
  name: string;
  date: string;
  tilesetUrl: string;
  visible: boolean;
  elevationOffset: number;
}

export interface PointcloudLayer {
  id: string;
  name: string;
  date: string;
  tilesetUrl: string;
  visible: boolean;
  pointCount: number;
}

export interface GcpPoint {
  id: string;
  groupName: string;
  name: string;
  meridian: string;
  x: number;
  y: number;
  z: number;
  createdAt: string;
}

export interface Vr360Pin {
  id: string;
  title: string;
  lat: number;
  lng: number;
  panoramaUrl: string;
  capturedAt: string;
}

export interface Project {
  id: string;
  name: string;
  description: string;
  tags: string[];
  modalities: Array<'2D' | '3D' | 'Pointcloud' | 'VR360'>;
  thumbnailUrl: string;
  center: { lat: number; lng: number; zoom: number };
  meridian: string; // e.g. "105-0"
  shareEnabled: boolean;
  orthoLayers: OrthoLayer[];
  cadLayers: CadLayer[];
  meshLayers: MeshLayer[];
  pointcloudLayers: PointcloudLayer[];
  gcps: GcpPoint[];
  vr360Pins: Vr360Pin[];
  createdAt: string;
  createdBy: string;
}

export interface CadastralFeature {
  id: string;
  projectId: string;
  layerId: number; // 1..63
  groupName: string;
  geometryType: 'Point' | 'LineString' | 'Polygon';
  coordinates: any; // GeoJSON coordinates [lng, lat]
  source: 'drawn' | 'imported';
  properties: {
    soTo?: string;
    soThua?: string;
    maLoaiDat?: string;
    nhanHienThi?: string;
    tiLe?: string;
    ghiChu?: string;
    areaM2?: number;
    perimeterM?: number;
  };
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface LandUsePurpose {
  mdsdKk?: string;
  mdsdGcn?: string;
  dienTich?: number;
  dienTichPhapLy?: number;
  suDungChung?: boolean;
  thoiHanSuDung?: string;
  nguonGocSuDung?: string;
}

export interface ParcelOwner {
  id: string;
  projectId: string;
  lat: number;
  lng: number;
  signingStatus: 'unsigned' | 'signed';
  signedAt?: string;
  signatureDataUrl?: string;
  // Tab 1: Chủ sở hữu
  owner: {
    nguoiKhaiBao?: string;
    namSinhNkb?: string;
    quanHeChuHo?: string;
    soGiayToNkb?: string;
    diaChiNkb?: string;
    maXa?: string;
    doiTuongSuDung?: string;
    hoTenChuHo: string;
    namSinh?: string;
    gioiTinh?: string;
    loaiGiayTo?: string;
    cccd: string;
    ngayCap?: string;
    noiCap?: string;
    danToc?: string;
    quocTich?: string;
    diaChiChiTiet?: string;
    diaChi: string;
    dongSoHuu?: {
      hoTen?: string;
      namSinh?: string;
      gioiTinh?: string;
      cccd?: string;
      ngayCap?: string;
      noiCap?: string;
      inHoOngBa?: boolean;
    };
  };
  // Tab 2: Thửa đất
  parcel: {
    soTo?: string;
    soThua?: string;
    soThuaTam?: string;
    dienTich?: number;
    dienTichPhapLy?: number;
    diaChiChiTiet?: string;
    diaChi?: string;
    ghiChu?: string;
    loaiGiayToHienCo?: string;
    dienTichTrenGiayTo?: number;
    thayDoiRanhGioi?: string;
    tranhChap?: string;
    loaiHinhBienDong?: string;
    dienTichTrongQuyHoach?: number;
    dienTichNgoaiQuyHoach?: number;
    mucDichSuDung: LandUsePurpose[];
  };
  // Tab 3: Đơn đăng ký
  application: {
    maDon?: string;
    loaiDon?: string;
    ngayDangKy?: string;
    dotDangKy?: string;
    duDieuKien?: boolean;
    ghiChuDon?: string;
  };
  // Tab 4: Giấy chứng nhận
  certificate: {
    loaiGcn?: string;
    maVach?: string;
    soHieuGiay?: string;
    canCuPhapLy?: string;
    donViCap?: string;
    soVaoSo?: string;
    soHoSoGoc?: string;
    ngayVaoSoDiaChinh?: string;
    ngayVaoSo?: string;
    nguoiKyGcn?: string;
    ghiChuTrang2?: string;
  };
  // Tab 5: Thông tin cũ
  oldInfo: {
    soToCu?: string;
    soThuaCu?: string;
    dienTichCu?: number;
    chuSoHuuCu?: string;
    dongSoHuuCu?: string;
  };
  // Tab 6: Nhà
  house: {
    diaChiNha?: string;
    soNha?: string;
    dienTichSan?: number;
    dienTichSanPhu?: number;
    dienTichXayDung?: number;
    loaiNha?: string;
    loaiCapNha?: string;
    ketCau?: string;
    soTang?: number;
    namXayDung?: number;
    nguonGocHinhThanh?: string;
  };
  // Tab 7: Rừng
  forest: {
    tieuKhu?: string;
    khoanh?: string;
    soHieuLo?: string;
    loaiDatRung?: string;
    loaiCay?: string;
  };
  // Tab 8: Nghĩa vụ tài chính
  financial: {
    loaiNghiaVu?: string;
    tongSoTien?: number;
    daHoanThanh?: boolean;
    loaiCheDoMienGiam?: string;
    mucDoMienGiam?: string;
    soVanBanMienGiam?: string;
    loaiCheDoNo?: string;
    soTienNo?: number;
    soQuyetDinhNo?: string;
  };
  // Tab 9: Tệp đính kèm
  attachments: Array<{
    id: string;
    category: 'cccd_owner' | 'cccd_coowner' | 'so_do' | 'nguoi_khai_bao' | 'bien_ban_giap_ranh' | 'khac';
    fileName: string;
    url: string;
    uploadedAt: string;
  }>;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface ShareLink {
  id: string;
  token: string;
  projectId: string;
  name: string;
  scopes: Array<'2d' | '3d' | 'pointcloud'>;
  passwordProtected: boolean;
  passwordHash?: string;
  expiresAt?: string;
  useCurrentCamera: boolean;
  camera?: { lat: number; lng: number; zoom: number };
  active: boolean;
  createdAt: string;
}

export interface DatabaseSchema {
  users: User[];
  projects: Project[];
  features: CadastralFeature[];
  parcelOwners: ParcelOwner[];
  shareLinks: ShareLink[];
}
