import type {
  CadLayer,
  CadastralFeature,
  GcpPoint,
  LandUsePurpose,
  MeshLayer,
  OrthoLayer,
  ParcelOwner,
  PointcloudLayer,
  Project,
  ShareLink,
  User,
  Vr360Pin,
} from '../domain/entities.js';

export const ZERO_UUID = '00000000-0000-0000-0000-000000000000';
export const DEFAULT_PROJECT_THUMBNAIL =
  'https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=800&q=80';
export const DEFAULT_MAP_CENTER = { lat: 20.0685, lng: 106.1025, zoom: 17 };

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value: unknown): value is string {
  return typeof value === 'string' && UUID_REGEX.test(value.trim());
}

export function toSafeUuid(value: unknown): string {
  return isUuid(value) ? value.trim() : ZERO_UUID;
}

export function toFiniteNumber(value: unknown, fallback: number): number {
  if (value === undefined || value === null || value === '') return fallback;
  const num = Number(value);
  return Number.isFinite(num) ? num : fallback;
}

export function parseOptionalNumber(value: unknown): number | undefined {
  if (value === undefined || value === null || value === '') return undefined;
  const num = typeof value === 'number' ? value : Number(String(value).trim().replace(',', '.'));
  return Number.isFinite(num) ? num : undefined;
}

export function safeDate(value: unknown): Date | null {
  if (!value) return null;
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value;
  }
  const str = String(value).trim();
  if (!str || str === '-infinity' || str === 'infinity') return null;
  const parsed = new Date(str);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function toIsoString(value: unknown, fallback = new Date().toISOString()): string {
  return safeDate(value)?.toISOString() ?? fallback;
}

export function toOptionalIsoString(value: unknown): string | undefined {
  return safeDate(value)?.toISOString();
}

export function toViDateString(value: unknown): string {
  const date = safeDate(value);
  return date ? date.toLocaleDateString('vi-VN') : new Date().toLocaleDateString('vi-VN');
}

export function safeJsonObject(value: unknown): Record<string, unknown> {
  if (!value) return {};
  if (typeof value === 'object' && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  if (typeof value === 'string') {
    try {
      const parsed: unknown = JSON.parse(value);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>;
      }
    } catch {
      return {};
    }
  }
  return {};
}

export function safeJsonArray(value: unknown): unknown[] {
  if (Array.isArray(value)) return value;
  if (typeof value === 'string') {
    try {
      const parsed: unknown = JSON.parse(value);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
}

export function formatMeridian(raw: unknown, fallback = '105-0'): string {
  if (raw === undefined || raw === null || raw === '') return fallback;
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    const deg = Math.trunc(raw);
    const min = Math.round((raw - deg) * 60);
    return `${deg}-${min}`;
  }
  const str = String(raw).trim();
  if (/^\d+(\.\d+)?$/.test(str)) {
    const num = Number(str);
    const deg = Math.trunc(num);
    const min = Math.round((num - deg) * 60);
    return `${deg}-${min}`;
  }
  return str || fallback;
}

export function mapPgUserRole(rolesText: string | null | undefined): User['role'] {
  const upper = String(rolesText ?? '').toUpperCase();
  if (upper.includes('ADMIN')) return 'admin';
  if (upper.includes('VIEW')) return 'viewer';
  return 'editor';
}

export interface PgProjectRow {
  Id: string;
  Name: string | null;
  Address?: string | null;
  Avatar?: string | null;
  Background?: string | null;
  Description: string | null;
  ProjectConfig?: unknown;
  IsShareLink: boolean;
  ProjectType: string[] | null;
  GroundControlPoints: unknown;
  Thumbnail: string | null;
  DefaultMapView: unknown;
  CreatedOnDate: Date | string;
  Province?: string | null;
}

export interface PgResourceRow {
  Id: string;
  FileName: string | null;
  CentralMeridian: string | null;
  Status: number;
  ResultData: string | null;
  ProjectId: string;
  CreatedAt: Date | string;
  ResourceType: string | null;
  ObjectHeight: number;
  IsHiddenResource: boolean;
  CapturedAt: Date | string | null;
}

export interface PgDrawingFeatureRow {
  Id: string;
  ProjectId: string;
  Name: string | null;
  Geometry: unknown;
  Properties: unknown;
  CreatedOnDate: Date | string;
  CreatedByUserId: string;
  LastModifiedOnDate: Date | string | null;
  LastModifiedByUserId: string | null;
  ViewType: string | null;
  LayerId: number;
}

export interface PgParcelOwnerRow {
  Id: string;
  OwnerName: string;
  CitizenId: string | null;
  Address: string | null;
  IsBoundarySigned: boolean;
  Attachments: unknown;
  ProjectId: string;
  IsDeleted: boolean;
  CreatedOnDate: Date | string;
  CreatedByUserId: string;
  LastModifiedOnDate: Date | string | null;
  Coordinate: unknown;
  Area: number | null;
  CurrentDocumentType: string | null;
  DetailedAddress: string | null;
  DocumentArea: number | null;
  LandUse1_Area: number | null;
  LandUse1_GCN: string | null;
  LandUse1_KK: string | null;
  LandUse1_LegalArea: number | null;
  LandUse1_IsSharedUse: boolean | null;
  LandUse1_UsageTerm: string | null;
  LandUseOrgin1: string | null;
  LandUse2_Area: number | null;
  LandUse2_GCN: string | null;
  LandUse2_KK: string | null;
  LandUse2_LegalArea: number | null;
  LandUse2_IsSharedUse: boolean | null;
  LandUse2_UsageTerm: string | null;
  LandUseOrgin2: string | null;
  LegalArea: number | null;
  OwnerBirthYear: number | null;
  OwnerCommuneCode: string | null;
  OwnerDetailedAddress: string | null;
  OwnerDocumentType: string | null;
  OwnerGender: string | null;
  OwnerIssueDate: Date | string | null;
  OwnerIssuePlace: string | null;
  OwnerEthnicity: string | null;
  OwnerNationality: string | null;
  OwnerType: string | null;
  ParcelAddress: string | null;
  ParcelNumber: string | null;
  PreviousArea: string | number | null;
  PreviousParcelNumber: string | null;
  PreviousSheetNumber: string | null;
  SheetNumber: string | null;
  TempParcelNumber: string | null;
  BarCode: string | null;
  CertificateRegistryDate: Date | string | null;
  CertificateRegistryNumber: string | null;
  CertificateSigner: string | null;
  SerialNumber: string | null;
  HouseAddress: string | null;
  HouseConstructionArea: number | null;
  HouseFloorArea: number | null;
  HouseFloorCount: number | null;
  HouseGrade: string | null;
  HouseStructure: string | null;
  ConstructionYear: number | null;
  CoOwners: unknown;
  Properties: unknown;
}

export interface PgShareLinkRow {
  Id: string;
  Name: string | null;
  Token: string | null;
  PlainTextPsw: string | null;
  PasswordHash: string | null;
  StartDate: Date | string | null;
  IsRevoked: boolean;
  EndDate: Date | string | null;
  ProjectId: string;
  CreatedOnDate: Date | string;
  DefaultMapView: unknown;
  ShareScope: string[] | null;
}

export function mapModalitiesFromPg(projectType: unknown): Project['modalities'] {
  const arr = Array.isArray(projectType) ? projectType : [];
  const result = new Set<Project['modalities'][number]>();
  for (const item of arr) {
    const upper = String(item).trim().toUpperCase();
    if (upper === '2D') result.add('2D');
    else if (upper === '3D') result.add('3D');
    else if (upper === 'VR 360' || upper === 'VR360') result.add('VR360');
    else if (upper === 'PC' || upper === 'POINTCLOUD' || upper === 'POINT_CLOUD') result.add('Pointcloud');
  }
  if (result.size === 0) result.add('2D');
  return Array.from(result);
}

export function mapModalitiesToPg(modalities: unknown): string[] {
  const arr = Array.isArray(modalities) ? modalities : ['2D', '3D'];
  return arr.map((m) => (m === 'VR360' ? 'VR 360' : m === 'Pointcloud' ? 'PC' : String(m)));
}

export function mapDefaultMapView(rawView: unknown, projectConfig?: unknown): { lat: number; lng: number; zoom: number } {
  const view = safeJsonObject(rawView);
  const location = safeJsonObject(view.Location ?? view.location);

  if (Object.keys(location).length > 0) {
    const lat = toFiniteNumber(location.Lat ?? location.lat, DEFAULT_MAP_CENTER.lat);
    const lng = toFiniteNumber(location.Lon ?? location.lon ?? location.Lng ?? location.lng, DEFAULT_MAP_CENTER.lng);
    const rawZoom = toFiniteNumber(view.zoom ?? view.Zoom, DEFAULT_MAP_CENTER.zoom);
    return { lat, lng, zoom: rawZoom > 0 ? Math.round(rawZoom) : DEFAULT_MAP_CENTER.zoom };
  }

  if (view.lat !== undefined || view.Lat !== undefined || view.lng !== undefined || view.Lon !== undefined) {
    const lat = toFiniteNumber(view.lat ?? view.Lat, DEFAULT_MAP_CENTER.lat);
    const lng = toFiniteNumber(view.lng ?? view.Lng ?? view.lon ?? view.Lon, DEFAULT_MAP_CENTER.lng);
    const rawZoom = toFiniteNumber(view.zoom ?? view.Zoom, DEFAULT_MAP_CENTER.zoom);
    return { lat, lng, zoom: rawZoom > 0 ? Math.round(rawZoom) : DEFAULT_MAP_CENTER.zoom };
  }

  const config = safeJsonObject(projectConfig);
  const initialCenter = safeJsonObject(config.InitialCenter);
  if (initialCenter.Lat !== undefined || initialCenter.lat !== undefined) {
    return {
      lat: toFiniteNumber(initialCenter.Lat ?? initialCenter.lat, DEFAULT_MAP_CENTER.lat),
      lng: toFiniteNumber(initialCenter.Lon ?? initialCenter.lng ?? initialCenter.Lng, DEFAULT_MAP_CENTER.lng),
      zoom: toFiniteNumber(config.InitialZoom, DEFAULT_MAP_CENTER.zoom) || DEFAULT_MAP_CENTER.zoom,
    };
  }

  return { ...DEFAULT_MAP_CENTER };
}

export function mapGroundControlPoints(rawGcps: unknown, defaultMeridian = '105-0'): GcpPoint[] {
  const items = safeJsonArray(rawGcps);
  const points: GcpPoint[] = [];

  for (let gIdx = 0; gIdx < items.length; gIdx++) {
    const item = items[gIdx];
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;

    // Legacy grouped format: { Id, Name, CentralMeridian, CreatedOnDate, Points: [{ X, Y, Z, Name }] }
    if (Array.isArray(obj.Points)) {
      const groupName = String(obj.Name ?? 'Nhóm mặc định');
      const groupId = String(obj.Id ?? `gcp-grp-${gIdx}`);
      const meridian = formatMeridian(obj.CentralMeridian, defaultMeridian);
      const createdAt = toIsoString(obj.CreatedOnDate);

      obj.Points.forEach((ptRaw, pIdx) => {
        if (!ptRaw || typeof ptRaw !== 'object') return;
        const pt = ptRaw as Record<string, unknown>;
        points.push({
          id: String(pt.Id ?? pt.id ?? `${groupId}-${pIdx}`),
          groupName,
          name: String(pt.Name ?? pt.name ?? `GCP-${pIdx + 1}`),
          meridian,
          x: toFiniteNumber(pt.X ?? pt.x, 0),
          y: toFiniteNumber(pt.Y ?? pt.y, 0),
          z: toFiniteNumber(pt.Z ?? pt.z, 0),
          createdAt,
        });
      });
      continue;
    }

    // Flat GcpPoint format
    if (obj.x !== undefined || obj.X !== undefined) {
      points.push({
        id: String(obj.id ?? obj.Id ?? `gcp-${gIdx}`),
        groupName: String(obj.groupName ?? 'Nhóm mặc định'),
        name: String(obj.name ?? obj.Name ?? `GCP-${gIdx + 1}`),
        meridian: formatMeridian(obj.meridian ?? obj.CentralMeridian, defaultMeridian),
        x: toFiniteNumber(obj.x ?? obj.X, 0),
        y: toFiniteNumber(obj.y ?? obj.Y, 0),
        z: toFiniteNumber(obj.z ?? obj.Z, 0),
        createdAt: toIsoString(obj.createdAt ?? obj.CreatedOnDate),
      });
    }
  }

  return points;
}

export function mapPgProjectRow(row: PgProjectRow): Project {
  const config = safeJsonObject(row.ProjectConfig);
  const gcps = mapGroundControlPoints(row.GroundControlPoints, formatMeridian(config.meridian, '105-0'));
  const meridian =
    typeof config.meridian === 'string' && config.meridian
      ? config.meridian
      : gcps[0]?.meridian ?? '105-0';

  const configTags = Array.isArray(config.tags)
    ? config.tags.map((t) => String(t)).filter(Boolean)
    : [];
  const tags = configTags.length > 0 ? configTags : row.Province ? [row.Province] : [];

  return {
    id: row.Id,
    name: row.Name ?? 'Dự án không tên',
    description: row.Description ?? '',
    tags,
    modalities: mapModalitiesFromPg(row.ProjectType),
    thumbnailUrl: row.Thumbnail || row.Avatar || row.Background || DEFAULT_PROJECT_THUMBNAIL,
    center: mapDefaultMapView(row.DefaultMapView, config),
    meridian,
    shareEnabled: Boolean(row.IsShareLink),
    orthoLayers: [],
    cadLayers: [],
    meshLayers: [],
    pointcloudLayers: [],
    gcps,
    vr360Pins: [],
    createdAt: toIsoString(row.CreatedOnDate),
    createdBy: String(config.createdBy ?? 'System'),
  };
}

export function applyResourcesToProject(project: Project, resources: PgResourceRow[]): Project {
  const orthoLayers: OrthoLayer[] = [];
  const cadLayers: CadLayer[] = [];
  const meshLayers: MeshLayer[] = [];
  const pointcloudLayers: PointcloudLayer[] = [];
  const vr360Pins: Vr360Pin[] = [];
  const hasDefaultCenter =
    project.center.lat === DEFAULT_MAP_CENTER.lat && project.center.lng === DEFAULT_MAP_CENTER.lng;
  let fallbackCenter: { lat: number; lng: number } | null = null;

  for (const res of resources) {
    const rt = String(res.ResourceType ?? '').trim().toUpperCase();
    const rd = safeJsonObject(res.ResultData);
    const dateStr = toViDateString(safeDate(res.CapturedAt) ?? res.CreatedAt);
    const visible = !res.IsHiddenResource;

    if (rt === 'TRUC_GIAO') {
      const tileUrl = String(rd.PathSegment ?? rd.GeoserverUrl ?? rd.Url ?? rd.tileUrl ?? '');
      orthoLayers.push({
        id: res.Id,
        name: res.FileName ?? 'Ảnh trực giao',
        date: dateStr,
        tileUrl,
        visible,
        opacity: toFiniteNumber(rd.Opacity ?? rd.opacity, 0.9),
      });
      if (!fallbackCenter && Array.isArray(rd.Center) && rd.Center.length >= 2) {
        const lat = Number(rd.Center[0]);
        const lng = Number(rd.Center[1]);
        if (Number.isFinite(lat) && Number.isFinite(lng)) {
          fallbackCenter = { lat, lng };
        }
      }
    } else if (rt === 'DXF' || rt === 'DGN' || rt === 'DWG' || rt === 'GEOJSON' || rt === 'KML') {
      const format: CadLayer['format'] = rt === 'KML' ? 'GEOJSON' : rt;
      cadLayers.push({
        id: res.Id,
        name: res.FileName ?? `Bản vẽ ${format}`,
        date: dateStr,
        format,
        visible,
        heightOffset: toFiniteNumber(res.ObjectHeight, 0),
        projectionMode: rd.projectionMode === 'flat' ? 'flat' : 'drape',
      });
    } else if (rt === '3D_MESH') {
      meshLayers.push({
        id: res.Id,
        name: res.FileName ?? 'Lớp 3D Mesh',
        date: dateStr,
        tilesetUrl: String(rd.PathSegment ?? rd.TilesetUrl ?? rd.Url ?? rd.tilesetUrl ?? ''),
        visible,
        elevationOffset: toFiniteNumber(res.ObjectHeight, 0),
      });
    } else if (rt === 'PC' || rt === 'POINTCLOUD') {
      pointcloudLayers.push({
        id: res.Id,
        name: res.FileName ?? 'Lớp Pointcloud',
        date: dateStr,
        tilesetUrl: String(rd.PathSegment ?? rd.TilesetUrl ?? rd.Url ?? rd.tilesetUrl ?? ''),
        visible,
        pointCount: toFiniteNumber(rd.PointCount ?? rd.pointCount, 0),
      });
    } else if (rt === 'VR360') {
      const gps = safeJsonObject(rd.GPSInfo);
      vr360Pins.push({
        id: res.Id,
        title: res.FileName ?? 'Điểm VR360',
        lat: toFiniteNumber(gps.latitude ?? rd.lat, project.center.lat),
        lng: toFiniteNumber(gps.longitude ?? rd.lng, project.center.lng),
        panoramaUrl: String(rd.PathSegment ?? rd.panoramaUrl ?? rd.Url ?? ''),
        capturedAt: dateStr,
      });
    }
  }

  const modalities = new Set(project.modalities);
  if (pointcloudLayers.length > 0) modalities.add('Pointcloud');
  if (vr360Pins.length > 0) modalities.add('VR360');
  if (meshLayers.length > 0) modalities.add('3D');

  return {
    ...project,
    center:
      hasDefaultCenter && fallbackCenter
        ? { lat: fallbackCenter.lat, lng: fallbackCenter.lng, zoom: 17 }
        : project.center,
    modalities: Array.from(modalities),
    orthoLayers,
    cadLayers,
    meshLayers,
    pointcloudLayers,
    vr360Pins,
  };
}

function normalizeLngLatPair(pt: unknown): [number, number] | null {
  if (!Array.isArray(pt) || pt.length < 2) return null;
  const lng = Number(pt[0]);
  const lat = Number(pt[1]);
  if (!Number.isFinite(lng) || !Number.isFinite(lat)) return null;
  return [lng, lat];
}

function normalizeGeometry(rawGeom: unknown): {
  geometryType: CadastralFeature['geometryType'];
  coordinates: unknown;
} {
  const geom = safeJsonObject(rawGeom);
  const rawType = String(geom.Type ?? geom.type ?? 'POLYGON').toUpperCase();
  const rawCoords = geom.Coordinates ?? geom.coordinates;

  if (rawType === 'POINT') {
    if (Array.isArray(rawCoords)) {
      const nested = Array.isArray(rawCoords[0]) ? normalizeLngLatPair(rawCoords[0]) : normalizeLngLatPair(rawCoords);
      return { geometryType: 'Point', coordinates: nested ?? [] };
    }
    return { geometryType: 'Point', coordinates: [] };
  }

  if (rawType === 'LINESTRING') {
    const line = Array.isArray(rawCoords)
      ? rawCoords.map(normalizeLngLatPair).filter((p): p is [number, number] => p !== null)
      : [];
    return { geometryType: 'LineString', coordinates: line };
  }

  // Polygon: geodev3 stores [[lng, lat, z, m], ...], GeoJSON stores [[[lng, lat], ...]].
  if (Array.isArray(rawCoords) && rawCoords.length > 0) {
    if (Array.isArray(rawCoords[0]) && Array.isArray(rawCoords[0][0])) {
      const rings = rawCoords
        .map((ring) =>
          Array.isArray(ring)
            ? ring.map(normalizeLngLatPair).filter((p): p is [number, number] => p !== null)
            : [],
        )
        .filter((ring) => ring.length > 0);
      return { geometryType: 'Polygon', coordinates: rings };
    }
    const singleRing = rawCoords
      .map(normalizeLngLatPair)
      .filter((p): p is [number, number] => p !== null);
    return { geometryType: 'Polygon', coordinates: singleRing.length > 0 ? [singleRing] : [] };
  }

  return { geometryType: 'Polygon', coordinates: [] };
}

export function toPgDrawingGeometry(
  geometryType: CadastralFeature['geometryType'],
  coordinates: unknown,
): Record<string, unknown> {
  if (geometryType === 'Point') {
    const coords = Array.isArray(coordinates)
      ? Array.isArray(coordinates[0])
        ? coordinates
        : [coordinates]
      : [];
    return { Type: 'POINT', Coordinates: coords };
  }
  if (geometryType === 'LineString') {
    return { Type: 'LINESTRING', Coordinates: Array.isArray(coordinates) ? coordinates : [] };
  }
  const ring =
    Array.isArray(coordinates) && Array.isArray(coordinates[0]) && Array.isArray(coordinates[0][0])
      ? coordinates[0]
      : Array.isArray(coordinates)
        ? coordinates
        : [];
  return { Type: 'POLYGON', Coordinates: ring };
}

export function mapPgFeatureRow(row: PgDrawingFeatureRow): CadastralFeature {
  const props = safeJsonObject(row.Properties);
  const { source: rawSource, createdBy: rawCreatedBy, ...restProps } = props;
  const { geometryType, coordinates } = normalizeGeometry(row.Geometry);
  const createdAt = toIsoString(row.CreatedOnDate);

  return {
    id: row.Id,
    projectId: row.ProjectId,
    layerId: toFiniteNumber(row.LayerId, 10),
    groupName: row.Name ?? 'Nhóm mặc định',
    geometryType,
    coordinates,
    source: rawSource === 'imported' || props.imported === true ? 'imported' : 'drawn',
    properties: {
      ...restProps,
      soTo: typeof restProps.soTo === 'string' ? restProps.soTo : undefined,
      soThua: typeof restProps.soThua === 'string' ? restProps.soThua : undefined,
      maLoaiDat: typeof restProps.maLoaiDat === 'string' ? restProps.maLoaiDat : undefined,
      nhanHienThi: typeof restProps.nhanHienThi === 'string' ? restProps.nhanHienThi : undefined,
      tiLe: typeof restProps.tiLe === 'string' ? restProps.tiLe : undefined,
      ghiChu: typeof restProps.ghiChu === 'string' ? restProps.ghiChu : undefined,
      areaM2: parseOptionalNumber(restProps.areaM2),
      perimeterM: parseOptionalNumber(restProps.perimeterM),
    },
    createdBy: String(rawCreatedBy ?? row.CreatedByUserId ?? 'System'),
    createdAt,
    updatedAt: toIsoString(row.LastModifiedOnDate ?? row.CreatedOnDate, createdAt),
  };
}

function pickPropString(propVal: unknown, sqlVal?: string | null): string | undefined {
  if (typeof propVal === 'string' && propVal !== '') return propVal;
  if (typeof propVal === 'number' && Number.isFinite(propVal)) return String(propVal);
  return sqlVal ?? undefined;
}

function pickPropNumber(propVal: unknown, sqlVal?: string | number | null): number | undefined {
  return parseOptionalNumber(propVal) ?? parseOptionalNumber(sqlVal);
}

export function mapPgParcelOwnerRow(row: PgParcelOwnerRow): ParcelOwner {
  const coord = safeJsonObject(row.Coordinate);
  const props = safeJsonObject(row.Properties);
  const createdAt = toIsoString(row.CreatedOnDate);
  const updatedAt = toIsoString(row.LastModifiedOnDate ?? row.CreatedOnDate, createdAt);

  const coOwnersArr = safeJsonArray(row.CoOwners);
  const coOwnerObj =
    coOwnersArr.length > 0 && coOwnersArr[0] && typeof coOwnersArr[0] === 'object'
      ? (coOwnersArr[0] as Record<string, unknown>)
      : safeJsonObject(row.CoOwners);

  const extraOwner = safeJsonObject(props.owner);
  const extraParcel = safeJsonObject(props.parcel);
  const extraCertificate = safeJsonObject(props.certificate);
  const extraOldInfo = safeJsonObject(props.oldInfo);
  const extraHouse = safeJsonObject(props.house);

  const sqlLandUse: LandUsePurpose[] = [];
  if (row.LandUse1_KK || row.LandUse1_GCN || row.LandUse1_Area != null) {
    sqlLandUse.push({
      mdsdKk: row.LandUse1_KK ?? undefined,
      mdsdGcn: row.LandUse1_GCN ?? undefined,
      dienTich: parseOptionalNumber(row.LandUse1_Area),
      dienTichPhapLy: parseOptionalNumber(row.LandUse1_LegalArea),
      suDungChung: row.LandUse1_IsSharedUse ?? undefined,
      thoiHanSuDung: row.LandUse1_UsageTerm ?? undefined,
      nguonGocSuDung: row.LandUseOrgin1 ?? undefined,
    });
  }
  if (row.LandUse2_KK || row.LandUse2_GCN || row.LandUse2_Area != null) {
    sqlLandUse.push({
      mdsdKk: row.LandUse2_KK ?? undefined,
      mdsdGcn: row.LandUse2_GCN ?? undefined,
      dienTich: parseOptionalNumber(row.LandUse2_Area),
      dienTichPhapLy: parseOptionalNumber(row.LandUse2_LegalArea),
      suDungChung: row.LandUse2_IsSharedUse ?? undefined,
      thoiHanSuDung: row.LandUse2_UsageTerm ?? undefined,
      nguonGocSuDung: row.LandUseOrgin2 ?? undefined,
    });
  }

  const propsLandUse = Array.isArray(extraParcel.mucDichSuDung)
    ? (extraParcel.mucDichSuDung as LandUsePurpose[])
    : Array.isArray(props.mucDichSuDung)
      ? (props.mucDichSuDung as LandUsePurpose[])
      : undefined;

  const mucDichSuDung: LandUsePurpose[] =
    propsLandUse && propsLandUse.length > 0
      ? propsLandUse
      : sqlLandUse.length > 0 && !Array.isArray(extraParcel.mucDichSuDung)
        ? sqlLandUse
        : (propsLandUse ?? sqlLandUse);

  const attachments = safeJsonArray(row.Attachments).map((item, idx) => {
    const att = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
    const rawCategory = String(att.category ?? att.Category ?? '').trim() || 'khac';
    return {
      id: String(att.id ?? att.Id ?? `att-${idx}`),
      category: rawCategory as ParcelOwner['attachments'][number]['category'],
      fileName: String(att.fileName ?? att.FileName ?? 'Tệp đính kèm'),
      url: String(att.url ?? att.FilePath ?? ''),
      uploadedAt: toIsoString(att.uploadedAt ?? att.UploadedAt, createdAt),
    };
  });

  const extraCoOwner = safeJsonObject(extraOwner.dongSoHuu);
  const hasCoOwner = Object.keys(extraCoOwner).length > 0 || Object.keys(coOwnerObj).length > 0;

  return {
    id: row.Id,
    projectId: row.ProjectId,
    lat: toFiniteNumber(coord.Y ?? coord.y ?? coord.lat, DEFAULT_MAP_CENTER.lat),
    lng: toFiniteNumber(coord.X ?? coord.x ?? coord.lng, DEFAULT_MAP_CENTER.lng),
    signingStatus: row.IsBoundarySigned ? 'signed' : 'unsigned',
    signedAt: typeof props.signedAt === 'string' ? props.signedAt : undefined,
    signatureDataUrl: typeof props.signatureDataUrl === 'string' ? props.signatureDataUrl : undefined,
    owner: {
      ...extraOwner,
      hoTenChuHo: pickPropString(extraOwner.hoTenChuHo, row.OwnerName) ?? '',
      namSinh: pickPropString(extraOwner.namSinh, row.OwnerBirthYear != null ? String(row.OwnerBirthYear) : undefined),
      gioiTinh: pickPropString(extraOwner.gioiTinh, row.OwnerGender),
      loaiGiayTo: pickPropString(extraOwner.loaiGiayTo, row.OwnerDocumentType),
      cccd: pickPropString(extraOwner.cccd, row.CitizenId) ?? '',
      ngayCap: pickPropString(extraOwner.ngayCap, toOptionalIsoString(row.OwnerIssueDate)),
      noiCap: pickPropString(extraOwner.noiCap, row.OwnerIssuePlace),
      danToc: pickPropString(extraOwner.danToc, row.OwnerEthnicity),
      quocTich: pickPropString(extraOwner.quocTich, row.OwnerNationality),
      maXa: pickPropString(extraOwner.maXa, row.OwnerCommuneCode),
      doiTuongSuDung: pickPropString(extraOwner.doiTuongSuDung, row.OwnerType),
      diaChiChiTiet: pickPropString(extraOwner.diaChiChiTiet, row.OwnerDetailedAddress),
      diaChi: pickPropString(extraOwner.diaChi, row.Address) ?? '',
      dongSoHuu: hasCoOwner
        ? {
            hoTen: pickPropString(
              extraCoOwner.hoTen,
              (coOwnerObj.hoTen ?? coOwnerObj.Name ?? coOwnerObj.FullName) as string | undefined,
            ),
            namSinh: pickPropString(
              extraCoOwner.namSinh,
              (coOwnerObj.namSinh ?? coOwnerObj.BirthYear) as string | undefined,
            ),
            gioiTinh: pickPropString(
              extraCoOwner.gioiTinh,
              (coOwnerObj.gioiTinh ?? coOwnerObj.Gender) as string | undefined,
            ),
            cccd: pickPropString(
              extraCoOwner.cccd,
              (coOwnerObj.cccd ?? coOwnerObj.CitizenId) as string | undefined,
            ),
            ngayCap: pickPropString(
              extraCoOwner.ngayCap,
              (coOwnerObj.ngayCap ?? coOwnerObj.IssueDate) as string | undefined,
            ),
            noiCap: pickPropString(
              extraCoOwner.noiCap,
              (coOwnerObj.noiCap ?? coOwnerObj.IssuePlace) as string | undefined,
            ),
            inHoOngBa:
              extraCoOwner.inHoOngBa !== undefined
                ? Boolean(extraCoOwner.inHoOngBa)
                : Boolean(coOwnerObj.inHoOngBa ?? coOwnerObj.InHoOngBa),
          }
        : undefined,
    },
    parcel: {
      ...extraParcel,
      soTo: pickPropString(extraParcel.soTo, row.SheetNumber),
      soThua: pickPropString(extraParcel.soThua, row.ParcelNumber),
      soThuaTam: pickPropString(extraParcel.soThuaTam, row.TempParcelNumber),
      dienTich: pickPropNumber(extraParcel.dienTich, row.Area),
      dienTichPhapLy: pickPropNumber(extraParcel.dienTichPhapLy, row.LegalArea),
      diaChiChiTiet: pickPropString(extraParcel.diaChiChiTiet, row.DetailedAddress),
      diaChi: pickPropString(extraParcel.diaChi, row.ParcelAddress),
      loaiGiayToHienCo: pickPropString(extraParcel.loaiGiayToHienCo, row.CurrentDocumentType),
      dienTichTrenGiayTo: pickPropNumber(extraParcel.dienTichTrenGiayTo, row.DocumentArea),
      mucDichSuDung,
    },
    application: safeJsonObject(props.application) as ParcelOwner['application'],
    certificate: {
      ...extraCertificate,
      maVach: pickPropString(extraCertificate.maVach, row.BarCode),
      soHieuGiay: pickPropString(extraCertificate.soHieuGiay, row.SerialNumber),
      soVaoSo: pickPropString(extraCertificate.soVaoSo, row.CertificateRegistryNumber),
      ngayVaoSo: pickPropString(extraCertificate.ngayVaoSo, toOptionalIsoString(row.CertificateRegistryDate)),
      nguoiKyGcn: pickPropString(extraCertificate.nguoiKyGcn, row.CertificateSigner),
    },
    oldInfo: {
      ...extraOldInfo,
      soToCu: pickPropString(extraOldInfo.soToCu, row.PreviousSheetNumber),
      soThuaCu: pickPropString(extraOldInfo.soThuaCu, row.PreviousParcelNumber),
      dienTichCu: pickPropNumber(extraOldInfo.dienTichCu, row.PreviousArea),
    },
    house: {
      ...extraHouse,
      diaChiNha: pickPropString(extraHouse.diaChiNha, row.HouseAddress),
      dienTichXayDung: pickPropNumber(extraHouse.dienTichXayDung, row.HouseConstructionArea),
      dienTichSan: pickPropNumber(extraHouse.dienTichSan, row.HouseFloorArea),
      loaiCapNha: pickPropString(extraHouse.loaiCapNha, row.HouseGrade),
      ketCau: pickPropString(extraHouse.ketCau, row.HouseStructure),
      soTang: pickPropNumber(extraHouse.soTang, row.HouseFloorCount),
      namXayDung: pickPropNumber(extraHouse.namXayDung, row.ConstructionYear),
    },
    forest: safeJsonObject(props.forest) as ParcelOwner['forest'],
    financial: safeJsonObject(props.financial) as ParcelOwner['financial'],
    attachments,
    createdBy: String(props.createdBy ?? row.CreatedByUserId ?? 'System'),
    createdAt,
    updatedAt,
  };
}

export function mapShareScopesFromPg(rawScope: unknown): ShareLink['scopes'] {
  const arr = Array.isArray(rawScope) ? rawScope : [];
  const scopes = new Set<ShareLink['scopes'][number]>();
  for (const s of arr) {
    const lower = String(s).trim().toLowerCase();
    if (lower === '2d') scopes.add('2d');
    else if (lower === '3d') scopes.add('3d');
    else if (lower === 'pointcloud' || lower === 'pc') scopes.add('pointcloud');
  }
  return scopes.size > 0 ? Array.from(scopes) : ['2d'];
}

export function mapPgShareLinkRow(row: PgShareLinkRow): ShareLink {
  const camera = row.DefaultMapView ? mapDefaultMapView(row.DefaultMapView) : undefined;
  return {
    id: row.Id,
    token: row.Token ?? row.Id,
    projectId: row.ProjectId,
    name: row.Name ?? 'Liên kết chia sẻ',
    scopes: mapShareScopesFromPg(row.ShareScope),
    passwordProtected: Boolean(row.PasswordHash || row.PlainTextPsw),
    passwordHash: row.PasswordHash ?? undefined,
    expiresAt: toOptionalIsoString(row.EndDate),
    useCurrentCamera: Boolean(row.DefaultMapView),
    camera,
    active: !row.IsRevoked,
    createdAt: toIsoString(row.CreatedOnDate),
  };
}
