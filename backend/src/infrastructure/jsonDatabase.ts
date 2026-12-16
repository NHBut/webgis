import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { env } from '../config/env.js';
import type { DatabaseSchema } from '../domain/entities.js';

export function hashPassword(plain: string): string {
  return crypto.createHash('sha256').update(plain).digest('hex');
}

function createSeedData(): DatabaseSchema {
  const now = new Date().toISOString();
  const projectId = 'proj-binh-minh-nb';

  return {
    users: [
      {
        id: 'user-vdcd-nb',
        username: 'vdcdninhbinh',
        passwordHash: hashPassword('123456'),
        fullName: 'VDCD Ninh Bình',
        email: 'vdcdninhbinh@geotwin.vn',
        role: 'admin',
        createdAt: now,
      },
      {
        id: 'user-admin',
        username: 'admin',
        passwordHash: hashPassword('admin123'),
        fullName: 'Quản trị viên Hệ thống',
        email: 'admin@geotwin.vn',
        role: 'admin',
        createdAt: now,
      },
    ],
    projects: [
      {
        id: projectId,
        name: 'Bình Minh - Ninh Bình',
        description: 'Dự án đo vẽ bản đồ địa chính 2D/3D, ảnh trực giao UAV, đám mây điểm LiDAR và quy chủ đất xã Bình Minh, Kim Sơn, Ninh Bình.',
        tags: ['Ninh Bình', 'Kim Sơn', 'UAV', 'Địa chính'],
        modalities: ['2D', '3D', 'Pointcloud', 'VR360'],
        thumbnailUrl: 'https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=800&q=80',
        center: { lat: 20.0685, lng: 106.1025, zoom: 17 },
        meridian: '105-0',
        shareEnabled: true,
        orthoLayers: [
          {
            id: 'ortho-1',
            name: '20260704_ninh_binh_transparent_mosaic_group1.tif',
            date: '04/07/2026',
            tileUrl: 'https://mt1.google.com/vt/lyrs=s&x={x}&y={y}&z={z}',
            visible: true,
            opacity: 0.9,
          },
          {
            id: 'ortho-2',
            name: '20260619_binh_minh_uav_orthophoto_v2.tif',
            date: '19/06/2026',
            tileUrl: 'https://mt1.google.com/vt/lyrs=y&x={x}&y={y}&z={z}',
            visible: false,
            opacity: 0.85,
          },
        ],
        cadLayers: [
          { id: 'cad-1', name: '20260629 RG DIA CHINH', date: '29/06/2026', format: 'DXF', visible: true, projectionMode: 'drape', heightOffset: 0 },
          { id: 'cad-2', name: '20260625 HIEN TRANG GIAO THONG', date: '25/06/2026', format: 'DGN', visible: true, projectionMode: 'flat', heightOffset: 0 },
          { id: 'cad-3', name: '20260620 QUY HOACH SU DUNG DAT', date: '20/06/2026', format: 'DWG', visible: false, projectionMode: 'drape', heightOffset: 0.5 },
        ],
        meshLayers: [
          {
            id: 'mesh-1',
            name: 'binh_minh_3d_mesh_lod19.zip',
            date: '04/07/2026',
            tilesetUrl: '',
            visible: true,
            elevationOffset: 0,
          },
          {
            id: 'mesh-2',
            name: 'khu_dan_cu_trung_tam_mesh.zip',
            date: '28/06/2026',
            tilesetUrl: '',
            visible: true,
            elevationOffset: 0,
          },
        ],
        pointcloudLayers: [
          {
            id: 'pc-1',
            name: 'binh_minh_lidar_densified_01.las',
            date: '01/07/2026',
            tilesetUrl: '',
            visible: true,
            pointCount: 14500000,
          },
          {
            id: 'pc-2',
            name: 'binh_minh_forestry_canopy.las',
            date: '22/06/2026',
            tilesetUrl: '',
            visible: false,
            pointCount: 8200000,
          },
        ],
        gcps: [
          { id: 'gcp-1', groupName: 'Nhóm mặc định', name: 'GCP-NB-01', meridian: '105-0', x: 2219845.12, y: 615312.45, z: 3.42, createdAt: '19/05/2026 17:23' },
          { id: 'gcp-2', groupName: 'Nhóm mặc định', name: 'GCP-NB-02', meridian: '105-0', x: 2219920.88, y: 615488.19, z: 3.18, createdAt: '19/05/2026 17:25' },
        ],
        vr360Pins: [
          {
            id: 'vr-1',
            title: 'Ngã tư trung tâm xã Bình Minh (VR360)',
            lat: 20.0688,
            lng: 106.1021,
            panoramaUrl: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=1600&q=80',
            capturedAt: '19/05/2026',
          },
          {
            id: 'vr-2',
            title: 'Khu vực quy hoạch mở rộng phía Đông (VR360)',
            lat: 20.0681,
            lng: 106.1034,
            panoramaUrl: 'https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?auto=format&fit=crop&w=1600&q=80',
            capturedAt: '19/05/2026',
          },
        ],
        createdAt: '2026-05-19T10:00:00.000Z',
        createdBy: 'VDCD Ninh Bình',
      },
    ],
    features: [
      {
        id: 'feat-parcel-1',
        projectId,
        layerId: 10,
        groupName: 'Nhóm 81',
        geometryType: 'Polygon',
        coordinates: [
          [
            [106.1018, 20.0682],
            [106.1024, 20.0682],
            [106.1024, 20.0687],
            [106.1018, 20.0687],
            [106.1018, 20.0682],
          ],
        ],
        source: 'imported',
        properties: {
          soTo: '12',
          soThua: '81',
          maLoaiDat: 'ONT',
          nhanHienThi: '81 / 348.5 / ONT',
          tiLe: '1:500',
          ghiChu: 'Thửa đất ở nông thôn hiện trạng ổn định',
          areaM2: 348.5,
          perimeterM: 76.2,
        },
        createdBy: 'VDCD Ninh Bình',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'feat-parcel-2',
        projectId,
        layerId: 10,
        groupName: 'Nhóm 82',
        geometryType: 'Polygon',
        coordinates: [
          [
            [106.1024, 20.0682],
            [106.1030, 20.0682],
            [106.1030, 20.0687],
            [106.1024, 20.0687],
            [106.1024, 20.0682],
          ],
        ],
        source: 'imported',
        properties: {
          soTo: '12',
          soThua: '82',
          maLoaiDat: 'CLN',
          nhanHienThi: '82 / 352.0 / CLN',
          tiLe: '1:500',
          ghiChu: 'Đất trồng cây lâu năm liền kề',
          areaM2: 352.0,
          perimeterM: 76.8,
        },
        createdBy: 'VDCD Ninh Bình',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'feat-wall-1',
        projectId,
        layerId: 14,
        groupName: 'Công trình 81',
        geometryType: 'Polygon',
        coordinates: [
          [
            [106.10195, 20.06835],
            [106.10225, 20.06835],
            [106.10225, 20.06855],
            [106.10195, 20.06855],
            [106.10195, 20.06835],
          ],
        ],
        source: 'drawn',
        properties: {
          soTo: '12',
          soThua: '81',
          maLoaiDat: 'ONT',
          nhanHienThi: 'Nhà 2 tầng',
          tiLe: '1:500',
          areaM2: 72.4,
          perimeterM: 34.8,
        },
        createdBy: 'VDCD Ninh Bình',
        createdAt: now,
        updatedAt: now,
      },
    ],
    parcelOwners: [
      {
        id: 'owner-1',
        projectId,
        lat: 20.06845,
        lng: 106.1021,
        signingStatus: 'unsigned',
        owner: {
          hoTenChuHo: 'Nguyễn Văn Minh',
          namSinh: '1978',
          gioiTinh: 'Nam',
          loaiGiayTo: 'CCCD',
          cccd: '037078001234',
          ngayCap: '2021-08-15',
          noiCap: 'Cục CSQLHC về TTXH',
          danToc: 'Kinh',
          quocTich: 'Việt Nam',
          maXa: '14620',
          doiTuongSuDung: 'Hộ gia đình, cá nhân (GDC)',
          diaChiChiTiet: 'Xóm 4, xã Bình Minh',
          diaChi: 'Xã Bình Minh, Huyện Kim Sơn, Tỉnh Ninh Bình',
          dongSoHuu: {
            hoTen: 'Trần Thị Hoa',
            namSinh: '1980',
            gioiTinh: 'Nữ',
            cccd: '037180005678',
            inHoOngBa: true,
          },
        },
        parcel: {
          soTo: '12',
          soThua: '81',
          dienTich: 348.5,
          dienTichPhapLy: 348.5,
          diaChi: 'Xã Bình Minh, Huyện Kim Sơn, Tỉnh Ninh Bình',
          loaiGiayToHienCo: 'GCN QSDĐ',
          tranhChap: 'Không',
          mucDichSuDung: [
            {
              mdsdKk: 'ONT',
              mdsdGcn: 'ONT',
              dienTich: 200,
              dienTichPhapLy: 200,
              suDungChung: false,
              thoiHanSuDung: 'Lâu dài',
              nguonGocSuDung: 'Công nhận QSDĐ như giao đất có thu tiền',
            },
            {
              mdsdKk: 'CLN',
              mdsdGcn: 'CLN',
              dienTich: 148.5,
              dienTichPhapLy: 148.5,
              suDungChung: false,
              thoiHanSuDung: '2064',
              nguonGocSuDung: 'Công nhận QSDĐ như giao đất không thu tiền',
            },
          ],
        },
        application: {
          maDon: 'DDK-2026-0081',
          loaiDon: 'Cấp đổi GCN',
          ngayDangKy: '2026-06-10',
          dotDangKy: 'Đợt 1 - 2026',
          duDieuKien: true,
        },
        certificate: {
          loaiGcn: 'GCN QSDĐ, QSHNO và tài sản khác gắn liền với đất',
          soHieuGiay: 'DE 458912',
          soVaoSo: 'CH 00412',
          donViCap: 'UBND huyện Kim Sơn',
          ngayVaoSo: '2018-04-20',
        },
        oldInfo: {
          soToCu: '08',
          soThuaCu: '142',
          dienTichCu: 345.0,
          chuSoHuuCu: 'Nguyễn Văn Minh',
        },
        house: {
          soNha: '14',
          diaChiNha: 'Xóm 4, xã Bình Minh',
          dienTichXayDung: 72.4,
          dienTichSan: 144.8,
          loaiNha: 'Nhà ở riêng lẻ',
          loaiCapNha: 'Cấp III',
          ketCau: 'Bê tông cốt thép',
          soTang: 2,
          namXayDung: 2019,
        },
        forest: {},
        financial: {
          loaiNghiaVu: 'Thuế sử dụng đất phi nông nghiệp',
          tongSoTien: 0,
          daHoanThanh: true,
        },
        attachments: [],
        createdBy: 'VDCD Ninh Bình',
        createdAt: now,
        updatedAt: now,
      },
    ],
    shareLinks: [
      {
        id: 'share-1',
        token: 'bm-nb-demo-2026',
        projectId,
        name: 'Liên kết nghiệm thu nội bộ Bình Minh',
        scopes: ['2d', '3d', 'pointcloud'],
        passwordProtected: false,
        useCurrentCamera: true,
        camera: { lat: 20.0685, lng: 106.1025, zoom: 17 },
        active: true,
        createdAt: now,
      },
    ],
  };
}

class JsonDatabase {
  private readonly filePath: string;
  private data: DatabaseSchema;

  constructor() {
    fs.mkdirSync(env.DATA_DIR, { recursive: true });
    fs.mkdirSync(env.UPLOADS_DIR, { recursive: true });
    this.filePath = path.join(env.DATA_DIR, 'db.json');
    this.data = this.load();
  }

  private load(): DatabaseSchema {
    if (fs.existsSync(this.filePath)) {
      try {
        const raw = fs.readFileSync(this.filePath, 'utf-8');
        return JSON.parse(raw) as DatabaseSchema;
      } catch {
        // fall back to seed
      }
    }
    const seed = createSeedData();
    fs.writeFileSync(this.filePath, JSON.stringify(seed, null, 2), 'utf-8');
    return seed;
  }

  public get(): DatabaseSchema {
    return this.data;
  }

  public save(): void {
    fs.writeFileSync(this.filePath, JSON.stringify(this.data, null, 2), 'utf-8');
  }
}

export const db = new JsonDatabase();
