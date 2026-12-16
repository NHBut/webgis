export interface User {
  id: string;
  username: string;
  fullName: string;
  email: string;
  role: 'admin' | 'editor' | 'viewer';
}

export interface CadastralLayerDef {
  id: number;
  code: string;
  name: string;
  color: string;
  category: string;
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
  meridian: string;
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
  layerId: number;
  groupName: string;
  geometryType: 'Point' | 'LineString' | 'Polygon';
  coordinates: any;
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

export interface ParcelOwner {
  id: string;
  projectId: string;
  lat: number;
  lng: number;
  signingStatus: 'unsigned' | 'signed';
  signedAt?: string;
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
    mucDichSuDung: Array<{
      mdsdKk?: string;
      mdsdGcn?: string;
      dienTich?: number;
      dienTichPhapLy?: number;
      suDungChung?: boolean;
      thoiHanSuDung?: string;
      nguonGocSuDung?: string;
    }>;
  };
  application: Record<string, any>;
  certificate: Record<string, any>;
  oldInfo: Record<string, any>;
  house: Record<string, any>;
  forest: Record<string, any>;
  financial: Record<string, any>;
  attachments: Array<{
    id: string;
    category: string;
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
  expiresAt?: string;
  useCurrentCamera: boolean;
  camera?: { lat: number; lng: number; zoom: number };
  active: boolean;
  createdAt: string;
}
