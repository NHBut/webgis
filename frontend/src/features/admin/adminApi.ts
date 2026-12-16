import { api } from '../../core/api/client';

export interface PaginatedResult<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export interface AdminUser {
  id: string;
  userName: string;
  name: string;
  email: string;
  phoneNumber?: string;
  isLockedOut: boolean;
  role: string;
  roleIds: string[];
  roles: Array<{ id: string; name: string; code?: string }>;
  avatarUrl?: string;
  department?: string;
  position?: string;
  listService?: string[];
  createdOnDate?: string;
  lastActivityDate?: string;
}

export interface CreateAdminUserPayload {
  userName: string;
  name: string;
  email: string;
  phoneNumber?: string;
  password: string;
  role?: string;
  roleIds?: string[];
  isLockedOut?: boolean;
  department?: string;
  position?: string;
}

export interface UpdateAdminUserPayload {
  userName?: string;
  name?: string;
  email?: string;
  phoneNumber?: string;
  role?: string;
  roleIds?: string[];
  isLockedOut?: boolean;
  department?: string;
  position?: string;
}

export interface AdminProject {
  id: string;
  name: string;
  address?: string;
  province?: string;
  description?: string;
  projectType?: string;
  meridian?: string;
  isShareLink?: boolean;
  thumbnail?: string;
  parentId?: string | null;
  resourceCount?: number;
  tags?: string[];
  modalities?: string[];
  createdOnDate?: string;
  createdBy?: string;
}

export interface AdminProjectPayload {
  name: string;
  address?: string;
  province?: string;
  description?: string;
  projectType?: string;
  meridian?: string;
  isShareLink?: boolean;
  parentId?: string | null;
  tags?: string[];
  modalities?: string[];
}

export interface AdminProjectResourceItem {
  id: string;
  name: string;
  fileName?: string;
  resourceType?: string;
  status?: string;
  url?: string;
  centralMeridian?: string;
  objectHeight?: number;
  pointCount?: number;
  storage?: number;
  errorMessage?: string;
  createdAt?: string;
  extra?: Record<string, unknown>;
}

export interface AdminProjectPermission {
  id: string;
  userId?: string;
  loginName: string;
  fullName: string;
  email?: string;
  phone?: string;
  role: string;
  permission?: string;
  createdAt?: string;
}

export interface AssignProjectUserPayload {
  userId: string;
  role: string;
}

export interface AdminProjectResources {
  project?: AdminProject;
  resources: AdminProjectResourceItem[];
  tiles2d: AdminProjectResourceItem[];
  mesh3d: AdminProjectResourceItem[];
  pointclouds: AdminProjectResourceItem[];
  cadLayers: AdminProjectResourceItem[];
  parcelOwners: Array<{
    id: string;
    ownerName: string;
    citizenId?: string;
    address?: string;
    parcelNumber?: string;
    sheetNumber?: string;
    area?: number;
    isBoundarySigned?: boolean;
    createdOnDate?: string;
  }>;
  resourceGroups: Array<{
    id: string;
    name: string;
    code?: string;
    description?: string;
    resourceCount?: number;
    createdAt?: string;
  }>;
  projectPermissions: Array<{
    id: string;
    subjectName: string;
    subjectType?: string;
    roleName: string;
    permissions?: string[];
    grantedAt?: string;
  }>;
}

export interface AdminProjectStats {
  tiles2dCount: number;
  mesh3dCount: number;
  pointcloudCount: number;
  cadCount: number;
  drawingFeaturesCount: number;
  parcelOwnersCount: number;
  signedParcelsCount: number;
  resourceGroupsCount: number;
  permissionsCount: number;
  totalResources: number;
}

export interface AdminRole {
  id: string;
  name: string;
  code: string;
  description?: string;
  isSystem?: boolean;
}

export interface AdminRight {
  id: string;
  code: string;
  name: string;
  groupName: string;
  description?: string;
}

export interface PermissionsMatrixResponse {
  roles: AdminRole[];
  rights: AdminRight[];
  roleRights: Record<string, string[]>;
}

export interface AdminNavigationItem {
  id: string;
  code: string;
  name: string;
  url?: string;
  icon?: string;
  parentId?: string | null;
  order?: number;
  module?: string;
  children?: AdminNavigationItem[];
}

export interface NavigationPermissionsResponse {
  roles: AdminRole[];
  items: AdminNavigationItem[];
  roleNavigations: Record<string, string[]>;
}

export interface AdminAuditLog {
  id: string;
  projectId?: string;
  projectName?: string;
  resourceId?: string;
  resourceName?: string;
  action: string;
  actionType?: string;
  userId?: string;
  userName?: string;
  fullName?: string;
  ipAddress?: string;
  details?: string;
  createdOnDate: string;
}

export interface CodeType {
  id: string;
  code: string;
  title: string;
  description?: string;
  icon?: string;
  order?: number;
  isActive?: boolean;
  itemCount?: number;
}

export interface CodeTypeItem {
  id: string;
  codeTypeId: string;
  code: string;
  title: string;
  value?: string;
  description?: string;
  parentId?: string | null;
  order?: number;
  isActive: boolean;
}

export interface CatalogItemPayload {
  code: string;
  title: string;
  value?: string;
  description?: string;
  order?: number;
  isActive?: boolean;
}

export interface ZaloOaAccount {
  id: string;
  oaId?: string;
  oaName?: string;
  zaloUserId?: string;
  displayName: string;
  fullName?: string;
  phoneNumber?: string;
  position?: string;
  department?: string;
  province?: string;
  commune?: string;
  avatarUrl?: string;
  status?: string;
  isActive: boolean;
  isVerified?: boolean;
  linkedUserName?: string;
  lastSyncedAt?: string;
  createdOnDate?: string;
}

export type SystemLogCategory = 'ALL' | 'SYSTEM' | 'SECURITY' | 'DATA' | 'ERROR';

export interface AdminSystemLog {
  id: string;
  category: string;
  level: string;
  source?: string;
  message: string;
  action?: string;
  userName?: string;
  ipAddress?: string;
  requestPath?: string;
  statusCode?: number;
  stackTrace?: string;
  createdOnDate: string;
}

export interface BsdParameter {
  id: string;
  name: string;
  value: string;
  description?: string;
  dataType?: string;
  groupName?: string;
  isSystem?: boolean;
  lastModifiedOnDate?: string;
}

export interface BsdKeyValue {
  id: string;
  key: string;
  value: string;
  description?: string;
  category?: string;
  isEncrypted?: boolean;
  lastModifiedOnDate?: string;
}

export interface SystemSettingsResponse {
  parameters: BsdParameter[];
  keyValues: BsdKeyValue[];
}

export type UploadJobStatus = 'COMPLETED' | 'PROCESSING' | 'PENDING' | 'FAILED';

export interface AdminUploadJob {
  id: string;
  fileName: string;
  fileSize?: number;
  fileType?: string;
  resourceType?: string;
  projectId?: string;
  projectName?: string;
  status: UploadJobStatus;
  progress: number;
  stage?: string;
  errorMessage?: string;
  userName?: string;
  createdOnDate?: string;
  updatedOnDate?: string;
}

export interface UploadJobsSummary {
  total: number;
  completed: number;
  processing: number;
  pending: number;
  failed: number;
}

export interface UploadJobsResponse extends PaginatedResult<AdminUploadJob> {
  summary: UploadJobsSummary;
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function asArray<T = Record<string, unknown>>(value: unknown): T[] {
  return Array.isArray(value) ? (value as T[]) : [];
}

function str(val: unknown, fallback = ''): string {
  if (val === undefined || val === null) return fallback;
  return String(val);
}

function bool(val: unknown, fallback = false): boolean {
  if (typeof val === 'boolean') return val;
  if (val === 1 || val === 'true') return true;
  if (val === 0 || val === 'false') return false;
  return fallback;
}

function num(val: unknown, fallback = 0): number {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  const parsed = Number(val);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function normalizePaginated<T>(
  raw: unknown,
  mapper: (row: Record<string, unknown>) => T,
  fallbackPage = 1,
  fallbackPageSize = 20,
): PaginatedResult<T> {
  if (Array.isArray(raw)) {
    const items = raw.map((r) => mapper(asRecord(r)));
    return { items, total: items.length, page: fallbackPage, pageSize: fallbackPageSize };
  }
  const obj = asRecord(raw);
  const rawList = obj.items ?? obj.data ?? obj.rows ?? obj.results ?? [];
  const items = asArray(rawList).map((r) => mapper(asRecord(r)));
  const total = num(obj.total ?? obj.totalCount ?? obj.count, items.length);
  const page = num(obj.page, fallbackPage);
  const pageSize = num(obj.pageSize ?? obj.limit, fallbackPageSize);
  return { items, total, page, pageSize };
}

function unwrapEnvelope(body: unknown): unknown {
  const rec = asRecord(body);
  return rec.data !== undefined ? rec.data : body;
}

function parseRoleCodes(val: unknown): string[] {
  if (Array.isArray(val)) {
    return val
      .map((item) => {
        if (item && typeof item === 'object') {
          const obj = asRecord(item);
          return str(obj.code ?? obj.Code ?? obj.name ?? obj.Name ?? obj.id ?? obj.Id).trim();
        }
        return str(item).trim();
      })
      .filter(Boolean);
  }
  if (typeof val === 'string') {
    return val
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
  }
  return [];
}

function classifyResourceBucket(resourceType?: string): 'pointclouds' | 'mesh3d' | 'cadLayers' | 'tiles2d' {
  const rt = (resourceType ?? '').toUpperCase();
  if (
    rt.includes('POINTCLOUD') ||
    rt.includes('LAS') ||
    rt.includes('LAZ') ||
    rt.includes('POTREE') ||
    rt === 'PC'
  ) {
    return 'pointclouds';
  }
  if (
    rt.includes('3D') ||
    rt.includes('MESH') ||
    rt.includes('TILESET') ||
    rt.includes('OBJ') ||
    rt.includes('GLTF') ||
    rt.includes('GLB') ||
    rt.includes('B3DM')
  ) {
    return 'mesh3d';
  }
  if (
    rt.includes('CAD') ||
    rt.includes('DXF') ||
    rt.includes('DWG') ||
    rt.includes('GEOJSON') ||
    rt.includes('SHP') ||
    rt.includes('KML') ||
    rt.includes('VECTOR')
  ) {
    return 'cadLayers';
  }
  return 'tiles2d';
}

function mapUser(r: Record<string, unknown>): AdminUser {
  const rolesRaw = r.roles ?? r.Roles;
  let roles: Array<{ id: string; name: string; code?: string }> = [];

  if (Array.isArray(rolesRaw) && rolesRaw.some((item) => item && typeof item === 'object')) {
    roles = rolesRaw.map((role) => {
      const ro = asRecord(role);
      const code = str(ro.code ?? ro.Code);
      const name = str(ro.name ?? ro.Name ?? code);
      return {
        id: str(ro.id ?? ro.Id ?? code ?? name),
        name,
        code: code || undefined,
      };
    });
  } else {
    const roleStrings = Array.from(
      new Set([
        ...parseRoleCodes(r.RoleListCode ?? r.roleListCode),
        ...parseRoleCodes(rolesRaw),
      ]),
    );
    roles = roleStrings.map((code) => ({
      id: code,
      name: code,
      code,
    }));
  }

  const roleIdsRaw = asArray(r.roleIds ?? r.RoleIds ?? r.RoleListCode ?? r.roleListCode)
    .map((x) => str(x))
    .filter(Boolean);
  const roleIds = roleIdsRaw.length > 0 ? roleIdsRaw : roles.map((x) => x.id).filter(Boolean);
  const primaryRole = str(
    r.role ?? r.Role ?? roles[0]?.code ?? roles[0]?.name,
    'viewer',
  );
  return {
    id: str(r.id ?? r.Id),
    userName: str(r.userName ?? r.username ?? r.UserName ?? r.LoginName ?? r.loginName),
    name: str(r.name ?? r.fullName ?? r.Name),
    email: str(r.email ?? r.Email),
    phoneNumber: str(r.phoneNumber ?? r.PhoneNumber ?? r.Phone ?? r.phone) || undefined,
    isLockedOut: bool(r.isLockedOut ?? r.IsLockedOut ?? r.IsLocked ?? r.isLocked, false),
    role: primaryRole,
    roleIds,
    roles,
    avatarUrl: str(r.avatarUrl ?? r.AvatarUrl ?? r.Avatar ?? r.avatar) || undefined,
    department: str(r.department ?? r.Department ?? r.GroupKey ?? r.groupKey) || undefined,
    position: str(r.position ?? r.Position ?? r.WorkPosition ?? r.workPosition) || undefined,
    listService: parseRoleCodes(r.listService ?? r.ListService),
    createdOnDate: str(r.createdOnDate ?? r.CreatedOnDate ?? r.createdAt) || undefined,
    lastActivityDate: str(r.lastActivityDate ?? r.LastActivityDate ?? r.LastActiveDate ?? r.lastActiveDate) || undefined,
  };
}

function mapProject(r: Record<string, unknown>): AdminProject {
  const rawProjectType = r.projectType ?? r.ProjectType;
  const projectType = Array.isArray(rawProjectType)
    ? rawProjectType.map((x) => str(x)).filter(Boolean).join(', ') || 'GEODETIC'
    : str(rawProjectType, 'GEODETIC');
  const modalitiesRaw = r.modalities ?? (Array.isArray(rawProjectType) ? rawProjectType : []);
  const rawResourceCount = r.resourceCount ?? r.ResourceCount;

  return {
    id: str(r.id ?? r.Id),
    name: str(r.name ?? r.Name),
    address: str(r.address ?? r.Address) || undefined,
    province: str(r.province ?? r.Province) || undefined,
    description: str(r.description ?? r.Description) || undefined,
    projectType,
    meridian: str(r.meridian ?? r.Meridian ?? r.centralMeridian, '105-0'),
    isShareLink: bool(r.isShareLink ?? r.IsShareLink ?? r.shareEnabled, false),
    thumbnail: str(r.thumbnail ?? r.Thumbnail ?? r.thumbnailUrl) || undefined,
    parentId: r.parentId || r.ParentId ? str(r.parentId ?? r.ParentId) : null,
    resourceCount:
      rawResourceCount !== undefined && rawResourceCount !== null ? num(rawResourceCount) : undefined,
    tags: asArray(r.tags).map((x) => str(x)),
    modalities: asArray(modalitiesRaw).map((x) => str(x)).filter(Boolean),
    createdOnDate: str(r.createdOnDate ?? r.CreatedOnDate ?? r.createdAt) || undefined,
    createdBy: str(r.createdBy ?? r.CreatedByUserId) || undefined,
  };
}

function normalizeResourceStatus(raw: unknown): string {
  if (raw === 4 || raw === '4') return 'COMPLETED';
  if (raw === 2 || raw === '2') return 'PROCESSING';
  if (raw === 1 || raw === '1' || raw === 0 || raw === '0') return 'PENDING';
  if (raw === 3 || raw === '3') return 'FAILED';
  const s = str(raw, 'COMPLETED').trim().toUpperCase();
  if (!s) return 'COMPLETED';
  if (s === 'FINISHED' || s === 'READY' || s === 'DONE' || s === 'SUCCESS') return 'COMPLETED';
  if (s === 'WAIT_PROCESS' || s === 'WAITING' || s === 'QUEUED') return 'PENDING';
  if (s === 'ERROR') return 'FAILED';
  return s;
}

function mapResourceItem(r: Record<string, unknown>): AdminProjectResourceItem {
  const objHeight = r.objectHeight ?? r.ObjectHeight;
  const ptCount = r.pointCount ?? r.PointCount;
  const storageVal = r.storage ?? r.Storage;
  const storageNum =
    storageVal !== undefined && storageVal !== null && str(storageVal) !== '' ? num(storageVal) : undefined;
  return {
    id: str(r.id ?? r.Id),
    name: str(r.name ?? r.Name ?? r.fileName ?? r.FileName ?? 'Tài nguyên'),
    fileName: str(r.fileName ?? r.FileName) || undefined,
    resourceType: str(r.resourceType ?? r.ResourceType ?? r.type) || undefined,
    status: normalizeResourceStatus(r.status ?? r.Status),
    url: str(r.url ?? r.tileUrl ?? r.tilesetUrl ?? r.filePath ?? r.Prefix ?? r.prefix) || undefined,
    centralMeridian: str(r.centralMeridian ?? r.CentralMeridian ?? r.meridian) || undefined,
    objectHeight: objHeight !== undefined && objHeight !== null ? num(objHeight) : undefined,
    pointCount: ptCount !== undefined && ptCount !== null ? num(ptCount) : undefined,
    storage: storageNum,
    errorMessage: str(r.errorMessage ?? r.ErrorMessage) || undefined,
    createdAt: str(r.createdAt ?? r.CreatedAt ?? r.createdOnDate ?? r.CreatedOnDate ?? r.date) || undefined,
    extra: r,
  };
}

function mapProjectPermission(r: Record<string, unknown>): AdminProjectPermission {
  return {
    id: str(r.id ?? r.Id),
    userId: str(r.userId ?? r.GisSystemUserId ?? r.gisSystemUserId) || undefined,
    loginName: str(r.loginName ?? r.LoginName ?? r.userName ?? r.Customer),
    fullName: str(r.fullName ?? r.FullName ?? r.name ?? r.Name ?? r.loginName ?? r.Customer, 'Thành viên'),
    email: str(r.email ?? r.Email) || undefined,
    phone: str(r.phone ?? r.Phone ?? r.phoneNumber) || undefined,
    role: str(r.role ?? r.Role ?? r.roleName, 'USER'),
    permission: str(r.permission ?? r.Permission) || undefined,
    createdAt: str(r.createdAt ?? r.CreatedAt ?? r.createdOnDate ?? r.CreatedOnDate) || undefined,
  };
}

function mapAuditLog(r: Record<string, unknown>): AdminAuditLog {
  const beforeData = r.BeforeData ?? r.beforeData;
  const afterData = r.AfterData ?? r.afterData;
  const gps = str(r.GPS ?? r.gps);
  const detailParts: string[] = [];
  const explicitDetails = str(r.details ?? r.Details ?? r.description ?? r.Description);
  if (explicitDetails) detailParts.push(explicitDetails);
  if (beforeData !== undefined && beforeData !== null && str(beforeData) !== '') {
    detailParts.push(
      `Trước: ${typeof beforeData === 'string' ? beforeData : JSON.stringify(beforeData)}`,
    );
  }
  if (afterData !== undefined && afterData !== null && str(afterData) !== '') {
    detailParts.push(
      `Sau: ${typeof afterData === 'string' ? afterData : JSON.stringify(afterData)}`,
    );
  }
  if (gps) detailParts.push(`GPS: ${gps}`);

  return {
    id: str(r.id ?? r.Id),
    projectId: str(r.projectId ?? r.ProjectId) || undefined,
    projectName: str(r.projectName ?? r.ProjectName) || undefined,
    resourceId: str(r.resourceId ?? r.ResourceId ?? r.TargetId ?? r.targetId) || undefined,
    resourceName:
      str(r.resourceName ?? r.ResourceName ?? r.TargetActorName ?? r.targetActorName) ||
      undefined,
    action: str(r.action ?? r.Action ?? r.actionType, 'VIEW'),
    actionType: str(r.actionType ?? r.ActionType) || undefined,
    userId: str(r.userId ?? r.UserId ?? r.createdByUserId ?? r.CreatedByUserId) || undefined,
    userName:
      str(r.userName ?? r.UserName ?? r.CreatedByUserName ?? r.createdByUserName) ||
      undefined,
    fullName: str(r.fullName ?? r.FullName ?? r.userFullName) || undefined,
    ipAddress: str(r.ipAddress ?? r.IpAddress) || undefined,
    details: detailParts.join(' | ') || undefined,
    createdOnDate: str(r.createdOnDate ?? r.CreatedOnDate ?? r.createdAt),
  };
}

export const adminApi = {
  // 1. Users
  async getUsers(params?: {
    q?: string;
    page?: number;
    pageSize?: number;
    role?: string;
    isLockedOut?: boolean;
  }): Promise<PaginatedResult<AdminUser>> {
    const res = await api.get('/admin/users', { params });
    return normalizePaginated(res.data, mapUser, params?.page ?? 1, params?.pageSize ?? 10);
  },

  async createUser(payload: CreateAdminUserPayload): Promise<AdminUser> {
    const res = await api.post('/admin/users', payload);
    const data = asRecord(unwrapEnvelope(res.data));
    return mapUser(asRecord(data.user ?? data.item ?? data));
  },

  async updateUser(id: string, payload: UpdateAdminUserPayload): Promise<AdminUser> {
    const res = await api.put(`/admin/users/${id}`, payload);
    const data = asRecord(unwrapEnvelope(res.data));
    return mapUser(asRecord(data.user ?? data.item ?? data));
  },

  async deleteUser(id: string): Promise<void> {
    await api.delete(`/admin/users/${id}`);
  },

  async toggleUserLock(id: string): Promise<AdminUser> {
    const res = await api.patch(`/admin/users/${id}/toggle-lock`);
    const data = asRecord(unwrapEnvelope(res.data));
    return mapUser(asRecord(data.user ?? data.item ?? data));
  },

  async resetUserPassword(id: string, newPassword: string): Promise<void> {
    await api.post(`/admin/users/${id}/reset-password`, { newPassword, password: newPassword });
  },

  // 2. Projects & 8-tab resources
  async getProjects(params?: {
    q?: string;
    page?: number;
    pageSize?: number;
    projectType?: string;
  }): Promise<PaginatedResult<AdminProject>> {
    const res = await api.get('/admin/projects', { params });
    return normalizePaginated(res.data, mapProject, params?.page ?? 1, params?.pageSize ?? 10);
  },

  async createProject(payload: AdminProjectPayload): Promise<AdminProject> {
    const res = await api.post('/admin/projects', payload);
    const data = asRecord(unwrapEnvelope(res.data));
    return mapProject(asRecord(data.project ?? data.item ?? data));
  },

  async updateProject(id: string, payload: Partial<AdminProjectPayload>): Promise<AdminProject> {
    const res = await api.put(`/admin/projects/${id}`, payload);
    const data = asRecord(unwrapEnvelope(res.data));
    return mapProject(asRecord(data.project ?? data.item ?? data));
  },

  async deleteProject(id: string): Promise<void> {
    await api.delete(`/admin/projects/${id}`);
  },

  async getProjectResources(id: string): Promise<AdminProjectResources> {
    const res = await api.get(`/admin/projects/${id}/resources`);
    const raw = asRecord(unwrapEnvelope(res.data));
    const projectRaw = raw.project ? mapProject(asRecord(raw.project)) : undefined;

    const tiles2d = asArray(raw.tiles2d ?? raw.orthoLayers ?? raw.tiles).map((r) =>
      mapResourceItem(asRecord(r)),
    );
    const mesh3d = asArray(raw.mesh3d ?? raw.meshLayers ?? raw.meshes).map((r) =>
      mapResourceItem(asRecord(r)),
    );
    const pointclouds = asArray(raw.pointclouds ?? raw.pointcloudLayers).map((r) =>
      mapResourceItem(asRecord(r)),
    );
    const cadLayers = asArray(raw.cadLayers ?? raw.cad ?? raw.drawingLayers).map((r) =>
      mapResourceItem(asRecord(r)),
    );

    const groupResourceCounts = new Map<string, number>();
    const flatResources: AdminProjectResourceItem[] = [];
    for (const row of asArray(raw.resources)) {
      const rec = asRecord(row);
      const item = mapResourceItem(rec);
      flatResources.push(item);
      const bucket = classifyResourceBucket(item.resourceType);
      if (bucket === 'pointclouds') pointclouds.push(item);
      else if (bucket === 'mesh3d') mesh3d.push(item);
      else if (bucket === 'cadLayers') cadLayers.push(item);
      else tiles2d.push(item);

      const groupId = str(rec.GroupId ?? rec.groupId);
      if (groupId) {
        groupResourceCounts.set(groupId, (groupResourceCounts.get(groupId) ?? 0) + 1);
      }
    }

    const resources =
      flatResources.length > 0
        ? flatResources
        : [...tiles2d, ...mesh3d, ...pointclouds, ...cadLayers];

    return {
      project: projectRaw,
      resources,
      tiles2d,
      mesh3d,
      pointclouds,
      cadLayers,
      parcelOwners: asArray(raw.parcelOwners ?? raw.parcels).map((row) => {
        const r = asRecord(row);
        const ownerObj = asRecord(r.owner);
        const parcelObj = asRecord(r.parcel);
        return {
          id: str(r.id ?? r.Id),
          ownerName: str(r.ownerName ?? r.OwnerName ?? ownerObj.hoTenChuHo, 'Chưa rõ'),
          citizenId: str(r.citizenId ?? r.CitizenId ?? ownerObj.cccd) || undefined,
          address: str(r.address ?? r.Address ?? ownerObj.diaChi) || undefined,
          parcelNumber: str(r.parcelNumber ?? r.ParcelNumber ?? parcelObj.soThua) || undefined,
          sheetNumber: str(r.sheetNumber ?? r.SheetNumber ?? parcelObj.soTo) || undefined,
          area:
            r.area !== undefined || r.Area !== undefined || parcelObj.dienTich !== undefined
              ? num(r.area ?? r.Area ?? parcelObj.dienTich)
              : undefined,
          isBoundarySigned:
            r.isBoundarySigned !== undefined
              ? bool(r.isBoundarySigned)
              : r.signingStatus === 'signed',
          createdOnDate: str(r.createdOnDate ?? r.CreatedOnDate ?? r.createdAt) || undefined,
        };
      }),
      resourceGroups: asArray(raw.resourceGroups ?? raw.groups).map((row) => {
        const r = asRecord(row);
        const groupId = str(r.id ?? r.Id);
        const explicitCount = r.resourceCount ?? r.ResourceCount;
        return {
          id: groupId,
          name: str(r.name ?? r.Name ?? r.groupName, 'Nhóm tài nguyên'),
          code: str(r.code ?? r.Code) || undefined,
          description: str(r.description ?? r.Description) || undefined,
          resourceCount:
            explicitCount !== undefined
              ? num(explicitCount)
              : groupResourceCounts.get(groupId) ?? 0,
          createdAt: str(r.createdAt ?? r.CreatedAt ?? r.createdOnDate ?? r.CreatedOnDate) || undefined,
        };
      }),
      projectPermissions: asArray(raw.projectPermissions ?? raw.permissions ?? raw.members).map(
        (row) => {
          const r = asRecord(row);
          return {
            id: str(r.id ?? r.Id),
            subjectName: str(r.subjectName ?? r.userName ?? r.fullName ?? r.roleName, 'Thành viên'),
            subjectType: str(r.subjectType ?? r.type, 'USER'),
            roleName: str(r.roleName ?? r.role ?? 'Member'),
            permissions: asArray(r.permissions).map((p) => str(p)),
            grantedAt: str(r.grantedAt ?? r.createdOnDate ?? r.CreatedOnDate) || undefined,
          };
        },
      ),
    };
  },

  async getProjectStats(id: string): Promise<AdminProjectStats> {
    const res = await api.get(`/admin/projects/${id}/stats`);
    const raw = asRecord(unwrapEnvelope(res.data));

    let tiles2dCount = num(raw.tiles2dCount ?? raw.orthoCount ?? raw.tilesCount);
    let mesh3dCount = num(raw.mesh3dCount ?? raw.meshCount);
    let pointcloudCount = num(raw.pointcloudCount);
    let cadCount = num(raw.cadCount ?? raw.cadLayersCount);

    const byType = asArray(raw.resourcesByType);
    const hasExplicitBucketCounts =
      raw.tiles2dCount !== undefined ||
      raw.mesh3dCount !== undefined ||
      raw.pointcloudCount !== undefined ||
      raw.cadCount !== undefined;

    if (!hasExplicitBucketCounts && byType.length > 0) {
      for (const entry of byType) {
        const e = asRecord(entry);
        const bucket = classifyResourceBucket(str(e.type ?? e.resourceType ?? e.ResourceType));
        const count = num(e.count);
        if (bucket === 'pointclouds') pointcloudCount += count;
        else if (bucket === 'mesh3d') mesh3dCount += count;
        else if (bucket === 'cadLayers') cadCount += count;
        else tiles2dCount += count;
      }
    }

    return {
      tiles2dCount,
      mesh3dCount,
      pointcloudCount,
      cadCount,
      drawingFeaturesCount: num(raw.drawingFeaturesCount ?? raw.featuresCount ?? raw.drawings),
      parcelOwnersCount: num(raw.parcelOwnersCount ?? raw.parcelsCount ?? raw.parcels),
      signedParcelsCount: num(raw.signedParcelsCount),
      resourceGroupsCount: num(raw.resourceGroupsCount ?? raw.groupsCount ?? raw.resourceGroups),
      permissionsCount: num(raw.permissionsCount ?? raw.membersCount),
      totalResources: num(raw.totalResources ?? raw.resources),
    };
  },

  async uploadProjectResource(
    projectId: string,
    formData: FormData,
  ): Promise<AdminProjectResourceItem> {
    const res = await api.post(`/admin/projects/${projectId}/resources/upload`, formData, {
      timeout: 120000,
    });
    const data = asRecord(unwrapEnvelope(res.data));
    return mapResourceItem(asRecord(data.resource ?? data.item ?? data));
  },

  async getProjectSubProjects(projectId: string): Promise<AdminProject[]> {
    const res = await api.get(`/admin/projects/${projectId}/sub-projects`);
    const payload = unwrapEnvelope(res.data);
    const list = Array.isArray(payload)
      ? payload
      : asArray(asRecord(payload).items ?? asRecord(payload).data ?? payload);
    return list.map((row) => mapProject(asRecord(row)));
  },

  async getProjectPermissions(projectId: string): Promise<AdminProjectPermission[]> {
    const res = await api.get(`/admin/projects/${projectId}/permissions`);
    const payload = unwrapEnvelope(res.data);
    const list = Array.isArray(payload)
      ? payload
      : asArray(asRecord(payload).items ?? asRecord(payload).data ?? payload);
    return list.map((row) => mapProjectPermission(asRecord(row)));
  },

  async assignProjectUser(
    projectId: string,
    payload: AssignProjectUserPayload,
  ): Promise<AdminProjectPermission> {
    const res = await api.post(`/admin/projects/${projectId}/permissions`, payload);
    const data = asRecord(unwrapEnvelope(res.data));
    return mapProjectPermission(asRecord(data.permission ?? data.item ?? data));
  },

  async removeProjectUser(projectId: string, permissionId: string): Promise<void> {
    await api.delete(`/admin/projects/${projectId}/permissions/${permissionId}`);
  },

  async getProjectAuditLogs(
    projectId: string,
    params?: { q?: string; action?: string; page?: number; pageSize?: number },
  ): Promise<PaginatedResult<AdminAuditLog>> {
    const res = await api.get(`/admin/projects/${projectId}/audit-logs`, { params });
    return normalizePaginated(
      res.data,
      mapAuditLog,
      params?.page ?? 1,
      params?.pageSize ?? 20,
    );
  },

  // 3. Permissions
  async getPermissions(): Promise<PermissionsMatrixResponse> {
    const res = await api.get('/admin/permissions');
    const raw = asRecord(unwrapEnvelope(res.data));
    const roles = asArray(raw.roles).map((row) => {
      const r = asRecord(row);
      return {
        id: str(r.id ?? r.Id),
        name: str(r.name ?? r.Name),
        code: str(r.code ?? r.Code ?? r.name ?? r.Name),
        description: str(r.description ?? r.Description) || undefined,
        isSystem: bool(r.isSystem ?? r.IsSystem, false),
      };
    });
    const rights = asArray(raw.rights ?? raw.permissions).map((row) => {
      const r = asRecord(row);
      return {
        id: str(r.id ?? r.Id),
        code: str(r.code ?? r.Code),
        name: str(r.name ?? r.Name),
        groupName: str(
          r.groupName ?? r.GroupName ?? r.module ?? r.Module ?? r.GroupCode ?? r.groupCode,
          'Chung',
        ),
        description: str(r.description ?? r.Description) || undefined,
      };
    });
    const roleRights: Record<string, string[]> = {};
    if (Array.isArray(raw.mappings)) {
      for (const row of raw.mappings) {
        const m = asRecord(row);
        const roleId = str(m.RoleId ?? m.roleId);
        const rightId = str(m.RightId ?? m.rightId);
        if (!roleId || !rightId) continue;
        if (!roleRights[roleId]) roleRights[roleId] = [];
        if (!roleRights[roleId].includes(rightId)) {
          roleRights[roleId].push(rightId);
        }
      }
    } else {
      const rawMap = asRecord(raw.roleRights ?? raw.mappings ?? raw.rolePermissions);
      for (const [k, v] of Object.entries(rawMap)) {
        roleRights[k] = asArray(v).map((x) => str(x));
      }
    }
    return { roles, rights, roleRights };
  },

  async updateRolePermissions(roleId: string, rightIds: string[]): Promise<void> {
    await api.put(`/admin/permissions/role/${roleId}`, { rightIds });
  },

  // 4. Navigation
  async getNavigation(): Promise<NavigationPermissionsResponse> {
    const res = await api.get('/admin/navigation');
    const raw = asRecord(unwrapEnvelope(res.data));
    const roles = asArray(raw.roles).map((row) => {
      const r = asRecord(row);
      return {
        id: str(r.id ?? r.Id),
        name: str(r.name ?? r.Name),
        code: str(r.code ?? r.Code ?? r.name ?? r.Name),
        description: str(r.description ?? r.Description) || undefined,
        isSystem: bool(r.isSystem ?? r.IsSystem, false),
      };
    });
    const mapNav = (row: Record<string, unknown>): AdminNavigationItem => {
      const childrenRaw = asArray(row.children);
      return {
        id: str(row.id ?? row.Id),
        code: str(row.code ?? row.Code),
        name: str(row.name ?? row.Name ?? row.title ?? row.Title),
        url:
          str(
            row.url ??
              row.Url ??
              row.UrlRewrite ??
              row.urlRewrite ??
              row.SubUrl ??
              row.subUrl ??
              row.Path ??
              row.path,
          ) || undefined,
        icon: str(row.icon ?? row.Icon ?? row.IconClass ?? row.iconClass) || undefined,
        parentId: row.parentId || row.ParentId ? str(row.parentId ?? row.ParentId) : null,
        order: row.order !== undefined || row.Order !== undefined ? num(row.order ?? row.Order) : undefined,
        module: str(row.module ?? row.Module ?? row.Type ?? row.type) || undefined,
        children: childrenRaw.length > 0 ? childrenRaw.map((c) => mapNav(asRecord(c))) : undefined,
      };
    };
    const items = asArray(raw.items ?? raw.navigations ?? raw.tree).map((row) =>
      mapNav(asRecord(row)),
    );
    const roleNavigations: Record<string, string[]> = {};
    const mappingsSource = raw.roleMappings ?? raw.mappings;
    if (Array.isArray(mappingsSource)) {
      for (const row of mappingsSource) {
        const m = asRecord(row);
        const roleId = str(m.RoleId ?? m.roleId);
        const navId = str(m.NavigationId ?? m.navigationId);
        if (!roleId || !navId) continue;
        if (!roleNavigations[roleId]) roleNavigations[roleId] = [];
        if (!roleNavigations[roleId].includes(navId)) {
          roleNavigations[roleId].push(navId);
        }
      }
    } else {
      const rawMap = asRecord(raw.roleNavigations ?? mappingsSource);
      for (const [k, v] of Object.entries(rawMap)) {
        roleNavigations[k] = asArray(v).map((x) => str(x));
      }
    }
    return { roles, items, roleNavigations };
  },

  async updateRoleNavigation(roleId: string, navigationIds: string[]): Promise<void> {
    await api.put(`/admin/navigation/role/${roleId}`, { navigationIds });
  },

  // 5. Audit Logs
  async getAuditLogs(params?: {
    q?: string;
    action?: string;
    page?: number;
    pageSize?: number;
  }): Promise<PaginatedResult<AdminAuditLog>> {
    const res = await api.get('/admin/audit-logs', { params });
    return normalizePaginated(
      res.data,
      mapAuditLog,
      params?.page ?? 1,
      params?.pageSize ?? 20,
    );
  },

  // 6. Catalogs
  async getCatalogs(): Promise<CodeType[]> {
    const res = await api.get('/admin/catalogs');
    const payload = unwrapEnvelope(res.data);
    const raw = asRecord(payload);
    const list = Array.isArray(payload) ? payload : (raw.items ?? raw.data ?? []);
    return asArray(list).map((row) => {
      const r = asRecord(row);
      const itemCount = r.itemCount ?? r.ItemCount;
      return {
        id: str(r.id ?? r.Id),
        code: str(r.code ?? r.Code),
        title: str(r.title ?? r.Title ?? r.name ?? r.Name),
        description: str(r.description ?? r.Description) || undefined,
        icon: str(r.icon ?? r.Icon ?? r.IconClass ?? r.iconClass) || undefined,
        order: r.order !== undefined || r.Order !== undefined ? num(r.order ?? r.Order) : undefined,
        isActive: bool(r.isActive ?? r.IsActive, true),
        itemCount: itemCount !== undefined ? num(itemCount) : undefined,
      };
    });
  },

  async getCatalogItems(
    codeTypeId: string,
    params?: { q?: string; page?: number; pageSize?: number },
  ): Promise<PaginatedResult<CodeTypeItem>> {
    const res = await api.get(`/admin/catalogs/${codeTypeId}/items`, { params });
    return normalizePaginated(
      res.data,
      (r) => {
        const orderVal = r.order ?? r.Order ?? r.LineNumber ?? r.lineNumber;
        return {
          id: str(r.id ?? r.Id),
          codeTypeId: str(r.codeTypeId ?? r.CodeTypeId, codeTypeId),
          code: str(r.code ?? r.Code),
          title: str(r.title ?? r.Title ?? r.name ?? r.Name),
          value: str(r.value ?? r.Value) || undefined,
          description: str(r.description ?? r.Description) || undefined,
          parentId: r.parentId || r.ParentId ? str(r.parentId ?? r.ParentId) : null,
          order: orderVal !== undefined && orderVal !== null ? num(orderVal) : undefined,
          isActive: bool(r.isActive ?? r.IsActive, true),
        };
      },
      params?.page ?? 1,
      params?.pageSize ?? 20,
    );
  },

  async createCatalogItem(codeTypeId: string, payload: CatalogItemPayload): Promise<CodeTypeItem> {
    const res = await api.post(`/admin/catalogs/${codeTypeId}/items`, payload);
    const unwrapped = asRecord(unwrapEnvelope(res.data));
    const r = asRecord(unwrapped.item ?? unwrapped);
    return {
      id: str(r.id ?? r.Id),
      codeTypeId: str(r.codeTypeId ?? r.CodeTypeId, codeTypeId),
      code: str(r.code ?? r.Code),
      title: str(r.title ?? r.Title),
      value: str(r.value ?? r.Value) || undefined,
      description: str(r.description ?? r.Description) || undefined,
      order: num(r.order ?? r.Order ?? r.LineNumber ?? r.lineNumber),
      isActive: bool(r.isActive ?? r.IsActive, true),
    };
  },

  async updateCatalogItem(id: string, payload: Partial<CatalogItemPayload>): Promise<CodeTypeItem> {
    const res = await api.put(`/admin/catalogs/items/${id}`, payload);
    const unwrapped = asRecord(unwrapEnvelope(res.data));
    const r = asRecord(unwrapped.item ?? unwrapped);
    return {
      id: str(r.id ?? r.Id, id),
      codeTypeId: str(r.codeTypeId ?? r.CodeTypeId),
      code: str(r.code ?? r.Code),
      title: str(r.title ?? r.Title),
      value: str(r.value ?? r.Value) || undefined,
      description: str(r.description ?? r.Description) || undefined,
      order: num(r.order ?? r.Order ?? r.LineNumber ?? r.lineNumber),
      isActive: bool(r.isActive ?? r.IsActive, true),
    };
  },

  async deleteCatalogItem(id: string): Promise<void> {
    await api.delete(`/admin/catalogs/items/${id}`);
  },

  // 7. Zalo OA
  async getZaloOaAccounts(params?: {
    q?: string;
    page?: number;
    pageSize?: number;
    status?: string;
  }): Promise<PaginatedResult<ZaloOaAccount>> {
    const res = await api.get('/admin/zalo-oa', { params });
    const envelope = asRecord(res.data);
    const payload = unwrapEnvelope(res.data);
    const payloadObj = asRecord(payload);
    const list = Array.isArray(payload) ? payload : asArray(payloadObj.items ?? payloadObj.rows ?? payload);
    const total = num(envelope.total ?? payloadObj.total, list.length);
    const page = num(envelope.page ?? payloadObj.page, params?.page ?? 1);
    const pageSize = num(envelope.pageSize ?? payloadObj.pageSize, params?.pageSize ?? 15);

    const items = list.map((row) => {
      const r = asRecord(row);
      const isActivated = bool(r.isActive ?? r.IsActive ?? r.IsActivated ?? r.isActivated, true);
      const isLocked = bool(r.isLocked ?? r.IsLocked, false);
      const isActive = isActivated && !isLocked;
      return {
        id: str(r.id ?? r.Id),
        oaId: str(r.oaId ?? r.OaId) || undefined,
        oaName: str(r.oaName ?? r.OaName) || undefined,
        zaloUserId: str(r.zaloUserId ?? r.ZaloUserId) || undefined,
        displayName: str(
          r.displayName ?? r.DisplayName ?? r.fullName ?? r.FullName ?? r.name ?? r.Name ?? r.LoginName,
          'Chưa rõ',
        ),
        fullName: str(r.fullName ?? r.FullName ?? r.name ?? r.Name) || undefined,
        phoneNumber: str(r.phoneNumber ?? r.PhoneNumber ?? r.phone ?? r.Phone) || undefined,
        position: str(r.position ?? r.Position ?? r.WorkPosition ?? r.workPosition ?? r.roleName) || undefined,
        department: str(r.department ?? r.Department ?? r.GroupKey ?? r.groupKey ?? r.unitName) || undefined,
        province: str(r.province ?? r.Province) || undefined,
        commune: str(r.commune ?? r.Commune ?? r.ward) || undefined,
        avatarUrl: str(r.avatarUrl ?? r.AvatarUrl ?? r.Avatar ?? r.avatar) || undefined,
        status: str(r.status ?? r.Status, isActive ? 'ACTIVE' : 'INACTIVE'),
        isActive,
        isVerified: bool(r.isVerified ?? r.IsVerified ?? r.IsPoliceOfficer ?? r.isPoliceOfficer, false),
        linkedUserName: str(r.linkedUserName ?? r.userName ?? r.LoginName ?? r.loginName) || undefined,
        lastSyncedAt:
          str(r.lastSyncedAt ?? r.LastSyncedAt ?? r.LastActiveDate ?? r.lastActiveDate ?? r.LastModifiedDate) ||
          undefined,
        createdOnDate: str(r.createdOnDate ?? r.CreatedOnDate ?? r.createdAt) || undefined,
      };
    });

    return { items, total, page, pageSize };
  },

  // 8. System Logs
  async getSystemLogs(params?: {
    q?: string;
    category?: SystemLogCategory | string;
    level?: string;
    page?: number;
    pageSize?: number;
  }): Promise<PaginatedResult<AdminSystemLog>> {
    const res = await api.get('/admin/system-logs', {
      params: {
        ...params,
        category: params?.category === 'ALL' ? undefined : params?.category,
      },
    });
    return normalizePaginated(
      res.data,
      (r) => {
        const actionRaw = str(r.action ?? r.Action);
        const upperAction = actionRaw.toUpperCase();
        const inferredLevel =
          upperAction.includes('FAIL') || upperAction.includes('ERROR')
            ? 'ERROR'
            : upperAction.includes('WARN')
              ? 'WARN'
              : actionRaw || 'INFO';
        const payloadRaw = r.stackTrace ?? r.StackTrace ?? r.Payload ?? r.payload;
        const stackTrace =
          payloadRaw === undefined || payloadRaw === null || payloadRaw === ''
            ? undefined
            : typeof payloadRaw === 'string'
              ? payloadRaw
              : JSON.stringify(payloadRaw, null, 2);

        return {
          id: str(r.id ?? r.Id),
          category: str(r.category ?? r.Category ?? r.LogGroup ?? r.logGroup ?? r.logType, 'SYSTEM').toUpperCase(),
          level: str(r.level ?? r.Level ?? r.severity ?? inferredLevel, 'INFO').toUpperCase(),
          source: str(r.source ?? r.Source ?? r.module ?? actionRaw) || undefined,
          message: str(r.message ?? r.Message ?? r.description, ''),
          action: actionRaw || undefined,
          userName: str(r.userName ?? r.UserName) || undefined,
          ipAddress: str(r.ipAddress ?? r.IpAddress) || undefined,
          requestPath: str(r.requestPath ?? r.RequestPath) || undefined,
          statusCode: r.statusCode !== undefined ? num(r.statusCode) : undefined,
          stackTrace,
          createdOnDate: str(r.createdOnDate ?? r.CreatedOnDate ?? r.createdAt),
        };
      },
      params?.page ?? 1,
      params?.pageSize ?? 20,
    );
  },

  // 9. System Settings
  async getSettings(): Promise<SystemSettingsResponse> {
    const res = await api.get('/admin/settings');
    const data = asRecord(unwrapEnvelope(res.data));
    const parameters = asArray(data.parameters ?? data.bsdParameters).map((row) => {
      const r = asRecord(row);
      return {
        id: str(r.id ?? r.Id),
        name: str(r.name ?? r.Name),
        value: str(r.value ?? r.Value),
        description: str(r.description ?? r.Description) || undefined,
        dataType: str(r.dataType ?? r.DataType, 'STRING'),
        groupName: str(r.groupName ?? r.GroupName ?? r.GroupCode ?? r.groupCode, 'Hệ thống'),
        isSystem: bool(r.isSystem ?? r.IsSystem, false),
        lastModifiedOnDate: str(r.lastModifiedOnDate ?? r.LastModifiedOnDate) || undefined,
      };
    });
    const keyValues = asArray(data.keyValues ?? data.bsdKeyValues).map((row) => {
      const r = asRecord(row);
      const key = str(r.key ?? r.Key);
      return {
        id: str(r.id ?? r.Id ?? r.Key ?? r.key),
        key,
        value: str(r.value ?? r.Value),
        description: str(r.description ?? r.Description) || undefined,
        category: str(r.category ?? r.Category, 'Cấu hình chung'),
        isEncrypted: bool(r.isEncrypted ?? r.IsEncrypted, false),
        lastModifiedOnDate: str(r.lastModifiedOnDate ?? r.LastModifiedOnDate) || undefined,
      };
    });
    return { parameters, keyValues };
  },

  async updateParameter(id: string, payload: { value: string; description?: string }): Promise<BsdParameter> {
    const res = await api.put(`/admin/settings/parameter/${id}`, payload);
    const unwrapped = asRecord(unwrapEnvelope(res.data));
    const r = asRecord(unwrapped.parameter ?? unwrapped);
    return {
      id: str(r.id ?? r.Id, id),
      name: str(r.name ?? r.Name),
      value: str(r.value ?? r.Value, payload.value),
      description: str(r.description ?? r.Description, payload.description ?? '') || undefined,
      dataType: str(r.dataType ?? r.DataType, 'STRING'),
      groupName: str(r.groupName ?? r.GroupName ?? r.GroupCode ?? r.groupCode, 'Hệ thống'),
      isSystem: bool(r.isSystem ?? r.IsSystem, false),
      lastModifiedOnDate: str(r.lastModifiedOnDate ?? r.LastModifiedOnDate) || undefined,
    };
  },

  async updateKeyValue(id: string, payload: { value: string; description?: string }): Promise<BsdKeyValue> {
    const res = await api.put(`/admin/settings/key-value/${encodeURIComponent(id)}`, payload);
    const unwrapped = asRecord(unwrapEnvelope(res.data));
    const r = asRecord(unwrapped.keyValue ?? unwrapped);
    const key = str(r.key ?? r.Key, id);
    return {
      id: str(r.id ?? r.Id ?? r.Key ?? r.key, key),
      key,
      value: str(r.value ?? r.Value, payload.value),
      description: str(r.description ?? r.Description, payload.description ?? '') || undefined,
      category: str(r.category ?? r.Category, 'Cấu hình chung'),
      isEncrypted: bool(r.isEncrypted ?? r.IsEncrypted, false),
      lastModifiedOnDate: str(r.lastModifiedOnDate ?? r.LastModifiedOnDate) || undefined,
    };
  },

  // 10. Upload Jobs
  async getUploadJobs(params?: {
    q?: string;
    status?: string;
    page?: number;
    pageSize?: number;
  }): Promise<UploadJobsResponse> {
    const res = await api.get('/admin/upload-jobs', {
      params: {
        ...params,
        status: params?.status === 'ALL' ? undefined : params?.status,
      },
    });

    const envelope = asRecord(res.data);
    const payload = unwrapEnvelope(res.data);
    const payloadObj = asRecord(payload);

    const normalizeStatus = (rawStatus: unknown): UploadJobStatus => {
      const s = str(rawStatus, 'PENDING').toUpperCase();
      if (s === 'COMPLETED' || s === 'DONE' || s === 'SUCCESS' || s === 'READY') return 'COMPLETED';
      if (s === 'PROCESSING' || s === 'RUNNING' || s === 'IN_PROGRESS' || s === 'UPLOADING') {
        return 'PROCESSING';
      }
      if (s === 'FAILED' || s === 'ERROR' || s === 'CANCELLED') return 'FAILED';
      return 'PENDING';
    };

    const paginated = normalizePaginated(
      payload,
      (r) => {
        const status = normalizeStatus(r.status ?? r.Status);
        const rawProgress = r.progress ?? r.Progress ?? r.percent ?? r.Percent;
        const defaultProgress = status === 'COMPLETED' ? 100 : 0;
        const progress = Math.max(0, Math.min(100, num(rawProgress, defaultProgress)));

        return {
          id: str(r.id ?? r.Id ?? r.jobId ?? r.JobId),
          fileName: str(r.fileName ?? r.FileName ?? r.name ?? r.Name, 'Tệp không tên'),
          fileSize:
            r.fileSize !== undefined || r.FileSize !== undefined || r.size !== undefined
              ? num(r.fileSize ?? r.FileSize ?? r.size)
              : undefined,
          fileType: str(r.fileType ?? r.FileType ?? r.mimeType ?? r.format) || undefined,
          resourceType: str(r.resourceType ?? r.ResourceType ?? r.jobType ?? r.type) || undefined,
          projectId: str(r.projectId ?? r.ProjectId) || undefined,
          projectName: str(r.projectName ?? r.ProjectName) || undefined,
          status,
          progress,
          stage: str(r.stage ?? r.Stage ?? r.message ?? r.Message ?? r.step) || undefined,
          errorMessage: str(r.errorMessage ?? r.ErrorMessage ?? r.error ?? r.Error) || undefined,
          userName: str(r.userName ?? r.UserName ?? r.createdBy ?? r.CreatedBy) || undefined,
          createdOnDate: str(r.createdOnDate ?? r.CreatedOnDate ?? r.createdAt ?? r.CreatedAt) || undefined,
          updatedOnDate:
            str(r.updatedOnDate ?? r.UpdatedOnDate ?? r.updatedAt ?? r.completedAt) || undefined,
        };
      },
      params?.page ?? 1,
      params?.pageSize ?? 15,
    );

    const total = num(
      envelope.total ?? payloadObj.total ?? payloadObj.totalCount,
      paginated.total,
    );
    const rawSummary = asRecord(
      envelope.summary ?? payloadObj.summary ?? payloadObj.stats ?? payloadObj.counts,
    );
    const hasSummary = Object.keys(rawSummary).length > 0;

    const summary: UploadJobsSummary = hasSummary
      ? {
          total: num(rawSummary.total ?? rawSummary.totalJobs, total),
          completed: num(rawSummary.completed ?? rawSummary.done ?? rawSummary.success),
          processing: num(rawSummary.processing ?? rawSummary.running ?? rawSummary.inProgress),
          pending: num(rawSummary.pending ?? rawSummary.queued ?? rawSummary.waiting),
          failed: num(rawSummary.failed ?? rawSummary.error),
        }
      : {
          total,
          completed: paginated.items.filter((i) => i.status === 'COMPLETED').length,
          processing: paginated.items.filter((i) => i.status === 'PROCESSING').length,
          pending: paginated.items.filter((i) => i.status === 'PENDING').length,
          failed: paginated.items.filter((i) => i.status === 'FAILED').length,
        };

    return {
      ...paginated,
      total,
      summary,
    };
  },
};

export function formatViDateTime(value?: string | null): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString('vi-VN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}
