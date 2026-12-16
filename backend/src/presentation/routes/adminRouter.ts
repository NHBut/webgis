import fs from 'node:fs';
import path from 'node:path';
import { Router, type NextFunction, type Response } from 'express';
import multer from 'multer';
import type { Pool } from 'pg';
import { v4 as uuid } from 'uuid';
import { env } from '../../config/env.js';
import { hashPassword } from '../../infrastructure/jsonDatabase.js';
import { checkPgReady, pgPool } from '../../infrastructure/pgPool.js';
import { ZERO_UUID, isUuid, toSafeUuid } from '../../infrastructure/pgMappers.js';
import { requireAuth, type AuthenticatedRequest } from '../middleware/authMiddleware.js';

const ADMIN_ALLOWED_USERNAMES = new Set(['admin', 'vdcdninhbinh']);

function requireAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const role = String(req.user?.role ?? '').toLowerCase();
  const username = String(req.user?.username ?? '').trim().toLowerCase();

  if (role.includes('admin') || ADMIN_ALLOWED_USERNAMES.has(username)) {
    next();
    return;
  }

  res.status(403).json({ message: 'Bạn không có quyền truy cập trang quản trị' });
}

const resourceUploadStorage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    fs.mkdirSync(env.UPLOADS_DIR, { recursive: true });
    cb(null, env.UPLOADS_DIR);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const safeExt = /^[.a-z0-9_-]{1,16}$/i.test(ext) ? ext : '';
    cb(null, `${Date.now()}-${uuid()}${safeExt}`);
  },
});

const uploadResourceMiddleware = multer({
  storage: resourceUploadStorage,
  limits: { fileSize: 500 * 1024 * 1024 },
});

function handleResourceFileUpload(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  uploadResourceMiddleware.single('file')(req, res, (err: unknown) => {
    if (!err) {
      next();
      return;
    }
    const message = err instanceof Error ? err.message : 'Tải tệp lên thất bại.';
    res.status(400).json({ message });
  });
}

function removeFileQuietly(filePath?: string): void {
  if (!filePath) return;
  fs.promises.unlink(filePath).catch(() => undefined);
}

function inferResourceTypeFromExt(fileName: string): string {
  const ext = path.extname(fileName).toLowerCase();
  if (ext === '.dxf') return 'DXF';
  if (ext === '.dwg') return 'DWG';
  if (ext === '.dgn') return 'DGN';
  if (ext === '.kml' || ext === '.kmz') return 'KML';
  if (ext === '.shp' || ext === '.geojson' || ext === '.json') return 'SHP';
  if (ext === '.tif' || ext === '.tiff') return 'TRUC_GIAO';
  if (ext === '.las' || ext === '.laz') return 'PC';
  if (ext === '.zip') return '3D_MESH';
  return 'OTHER';
}

export const adminRouter = Router();

adminRouter.use(requireAuth);
adminRouter.use(requireAdmin);

const USER_PUBLIC_COLUMNS = `
  "Id", "ParentUserId", "LoginName", "Name", "Roles", "Level", "Address",
  "Avatar", "Phone", "Email", "CreatedOnDate", "LastLoginDate", "LastActiveDate",
  "LastModifiedDate", "IsLocked", "IsActivated", "RoleListCode", "ListService",
  "IdentityCard", "GroupKey", "IsCommuneOfficer", "IsPoliceOfficer",
  "WorkPosition", "RequirePasswordChange"
`;

interface PaginationParams {
  page: number;
  pageSize: number;
  offset: number;
  search: string;
}

function parsePagination(query: Record<string, unknown>, defaultPageSize = 20): PaginationParams {
  const rawPage = Number.parseInt(String(query.page ?? '1'), 10);
  const rawPageSize = Number.parseInt(String(query.pageSize ?? String(defaultPageSize)), 10);
  const page = Number.isFinite(rawPage) && rawPage > 0 ? rawPage : 1;
  const pageSize = Number.isFinite(rawPageSize) && rawPageSize > 0 ? Math.min(rawPageSize, 200) : defaultPageSize;
  const search = String(query.search ?? query.q ?? '').trim();
  return {
    page,
    pageSize,
    offset: (page - 1) * pageSize,
    search,
  };
}

async function requirePgPool(res: Response): Promise<Pool | null> {
  if (!pgPool || !(await checkPgReady())) {
    res.status(503).json({ message: 'Cơ sở dữ liệu PostgreSQL chưa sẵn sàng.' });
    return null;
  }
  return pgPool;
}

function validateUuidParam(id: string, res: Response, label = 'ID'): boolean {
  if (!isUuid(id)) {
    res.status(400).json({ message: `${label} không hợp lệ.` });
    return false;
  }
  return true;
}

function sendServerError(res: Response, err: unknown, fallbackMessage: string): void {
  console.error('[Admin API Error]', err);
  res.status(500).json({ message: fallbackMessage });
}

function asObject(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

function toStringArray(value: unknown): string[] | null {
  if (Array.isArray(value)) {
    return value.map((item) => String(item).trim()).filter(Boolean);
  }
  if (typeof value === 'string') {
    return value
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);
  }
  return null;
}

function pickValue<T = unknown>(body: Record<string, unknown>, ...keys: string[]): T | undefined {
  for (const key of keys) {
    if (body[key] !== undefined) {
      return body[key] as T;
    }
  }
  return undefined;
}

// ==================== USERS (gis_System_User) ====================

adminRouter.get('/users', async (req, res) => {
  try {
    const pool = await requirePgPool(res);
    if (!pool) return;

    const { pageSize, offset, search } = parsePagination(req.query as Record<string, unknown>);
    const roleFilter = String(req.query.role ?? '').trim();
    const isLockedOutRaw = req.query.isLockedOut;
    const conditions: string[] = [];
    const params: unknown[] = [];

    if (search) {
      params.push(`%${search}%`);
      const idx = params.length;
      conditions.push(
        `(COALESCE("LoginName", '') ILIKE $${idx} OR COALESCE("Name", '') ILIKE $${idx} OR COALESCE("Email", '') ILIKE $${idx} OR COALESCE("Phone", '') ILIKE $${idx})`,
      );
    }

    if (roleFilter) {
      params.push(roleFilter);
      const idx = params.length;
      conditions.push(
        `(LOWER(COALESCE("Roles", '')) = LOWER($${idx}) OR EXISTS (SELECT 1 FROM unnest(COALESCE("RoleListCode", ARRAY[]::text[])) AS rc WHERE LOWER(rc) = LOWER($${idx})))`,
      );
    }

    if (isLockedOutRaw !== undefined && String(isLockedOutRaw).trim() !== '') {
      const normalizedLocked = String(isLockedOutRaw).trim().toLowerCase();
      if (normalizedLocked === 'true' || normalizedLocked === '1') {
        params.push(true);
        conditions.push(`"IsLocked" = $${params.length}`);
      } else if (normalizedLocked === 'false' || normalizedLocked === '0') {
        params.push(false);
        conditions.push(`"IsLocked" = $${params.length}`);
      }
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const countResult = await pool.query<{ total: number }>(
      `SELECT COUNT(*)::int AS total FROM public."gis_System_User" ${whereClause}`,
      params,
    );
    const total = countResult.rows[0]?.total ?? 0;

    const listParams = [...params, pageSize, offset];
    const dataResult = await pool.query(
      `SELECT ${USER_PUBLIC_COLUMNS}
       FROM public."gis_System_User"
       ${whereClause}
       ORDER BY "CreatedOnDate" DESC
       LIMIT $${listParams.length - 1} OFFSET $${listParams.length}`,
      listParams,
    );

    res.json({ data: dataResult.rows, total });
  } catch (err) {
    sendServerError(res, err, 'Không thể tải danh sách người dùng.');
  }
});

adminRouter.post('/users', async (req, res) => {
  try {
    const pool = await requirePgPool(res);
    if (!pool) return;

    const body = asObject(req.body);
    const loginName = String(pickValue(body, 'LoginName', 'loginName', 'username', 'userName') ?? '').trim();
    const rawPassword = String(pickValue(body, 'Password', 'password', 'PltPwd', 'pltPwd') ?? '').trim();

    if (!loginName) {
      res.status(400).json({ message: 'Tên đăng nhập (LoginName) là bắt buộc.' });
      return;
    }
    if (!rawPassword) {
      res.status(400).json({ message: 'Mật khẩu là bắt buộc.' });
      return;
    }

    const dupCheck = await pool.query<{ Id: string }>(
      `SELECT "Id" FROM public."gis_System_User" WHERE LOWER(COALESCE("LoginName", '')) = LOWER($1) LIMIT 1`,
      [loginName],
    );
    if (dupCheck.rows.length > 0) {
      res.status(409).json({ message: 'Tên đăng nhập đã tồn tại.' });
      return;
    }

    const roleListCode = toStringArray(pickValue(body, 'RoleListCode', 'roleListCode')) ?? [];
    const rolesRaw = pickValue(body, 'Roles', 'roles', 'role');
    const roles =
      rolesRaw !== undefined && String(rolesRaw).trim() !== ''
        ? String(rolesRaw).trim()
        : roleListCode[0] ?? 'USER';

    const storePltPwd = Boolean(pickValue(body, 'usePltPwd', 'storePltPwd'));
    const explicitPltPwd = pickValue<string>(body, 'PltPwd', 'pltPwd');
    const pltPwd = explicitPltPwd ? String(explicitPltPwd) : storePltPwd ? rawPassword : null;
    const hashedPwd = hashPassword(rawPassword);

    const id = uuid();
    const name = String(pickValue(body, 'Name', 'name', 'fullName') ?? loginName).trim();
    const emailRaw = pickValue(body, 'Email', 'email');
    const email = emailRaw ? String(emailRaw).trim() : null;
    const phoneRaw = pickValue(body, 'Phone', 'phone', 'phoneNumber');
    const phone = phoneRaw ? String(phoneRaw).trim() : null;
    const addressRaw = pickValue(body, 'Address', 'address');
    const address = addressRaw ? String(addressRaw).trim() : null;
    const groupKeyRaw = pickValue(body, 'GroupKey', 'groupKey', 'department');
    const groupKey = groupKeyRaw ? String(groupKeyRaw).trim() : null;
    const workPositionRaw = pickValue(body, 'WorkPosition', 'workPosition', 'position');
    const workPosition = workPositionRaw ? String(workPositionRaw).trim() : null;
    const levelRaw = Number(pickValue(body, 'Level', 'level') ?? 1);
    const level = Number.isFinite(levelRaw) ? Math.trunc(levelRaw) : 1;
    const isLocked = Boolean(pickValue(body, 'IsLocked', 'isLocked', 'isLockedOut') ?? false);
    const isActivated = pickValue(body, 'IsActivated', 'isActivated') !== undefined
      ? Boolean(pickValue(body, 'IsActivated', 'isActivated'))
      : true;
    const isPoliceOfficer = Boolean(pickValue(body, 'IsPoliceOfficer', 'isPoliceOfficer') ?? false);
    const isCommuneOfficer = Boolean(pickValue(body, 'IsCommuneOfficer', 'isCommuneOfficer') ?? false);

    const result = await pool.query(
      `INSERT INTO public."gis_System_User" (
         "Id", "LoginName", "Name", "Password", "PltPwd", "Roles", "RoleListCode",
         "Level", "Address", "Phone", "Email", "CreatedOnDate", "LastModifiedDate",
         "IsLocked", "IsActivated", "IsPoliceOfficer", "IsCommuneOfficer",
         "GroupKey", "WorkPosition"
       ) VALUES (
         $1, $2, $3, $4, $5, $6, $7::text[],
         $8, $9, $10, $11, NOW(), NOW(),
         $12, $13, $14, $15,
         $16, $17
       )
       RETURNING ${USER_PUBLIC_COLUMNS}`,
      [
        id,
        loginName,
        name,
        hashedPwd,
        pltPwd,
        roles,
        roleListCode.length > 0 ? roleListCode : [roles],
        level,
        address,
        phone,
        email,
        isLocked,
        isActivated,
        isPoliceOfficer,
        isCommuneOfficer,
        groupKey,
        workPosition,
      ],
    );

    res.status(201).json({
      data: result.rows[0],
      message: 'Tạo người dùng thành công.',
    });
  } catch (err) {
    sendServerError(res, err, 'Không thể tạo người dùng mới.');
  }
});

adminRouter.put('/users/:id', async (req, res) => {
  try {
    const pool = await requirePgPool(res);
    if (!pool) return;

    const id = String(req.params.id);
    if (!validateUuidParam(id, res, 'ID người dùng')) return;

    const body = asObject(req.body);
    const updates: string[] = ['"LastModifiedDate" = NOW()'];
    const params: unknown[] = [id];

    const addField = (column: string, value: unknown, cast = '') => {
      if (value === undefined) return;
      params.push(value);
      updates.push(`"${column}" = $${params.length}${cast}`);
    };

    const loginName = pickValue(body, 'LoginName', 'loginName', 'username', 'userName');
    const name = pickValue(body, 'Name', 'name', 'fullName');
    const email = pickValue(body, 'Email', 'email');
    const phone = pickValue(body, 'Phone', 'phone', 'phoneNumber');
    const roles = pickValue(body, 'Roles', 'roles', 'role');
    const roleListCodeRaw = pickValue(body, 'RoleListCode', 'roleListCode');
    const isLocked = pickValue(body, 'IsLocked', 'isLocked', 'isLockedOut');
    const isActivated = pickValue(body, 'IsActivated', 'isActivated');
    const isPoliceOfficer = pickValue(body, 'IsPoliceOfficer', 'isPoliceOfficer');
    const isCommuneOfficer = pickValue(body, 'IsCommuneOfficer', 'isCommuneOfficer');
    const groupKey = pickValue(body, 'GroupKey', 'groupKey', 'department');
    const workPosition = pickValue(body, 'WorkPosition', 'workPosition', 'position');
    const address = pickValue(body, 'Address', 'address');
    const level = pickValue(body, 'Level', 'level');

    if (loginName !== undefined) addField('LoginName', loginName === null ? null : String(loginName).trim());

    if (name !== undefined) addField('Name', name === null ? null : String(name).trim());
    if (email !== undefined) addField('Email', email === null ? null : String(email).trim());
    if (phone !== undefined) addField('Phone', phone === null ? null : String(phone).trim());
    if (roles !== undefined) addField('Roles', roles === null ? null : String(roles).trim());
    if (roleListCodeRaw !== undefined) {
      addField('RoleListCode', roleListCodeRaw === null ? null : toStringArray(roleListCodeRaw), '::text[]');
    }
    if (isLocked !== undefined) addField('IsLocked', Boolean(isLocked));
    if (isActivated !== undefined) addField('IsActivated', Boolean(isActivated));
    if (isPoliceOfficer !== undefined) addField('IsPoliceOfficer', Boolean(isPoliceOfficer));
    if (isCommuneOfficer !== undefined) addField('IsCommuneOfficer', Boolean(isCommuneOfficer));
    if (groupKey !== undefined) addField('GroupKey', groupKey === null ? null : String(groupKey).trim());
    if (workPosition !== undefined) addField('WorkPosition', workPosition === null ? null : String(workPosition).trim());
    if (address !== undefined) addField('Address', address === null ? null : String(address).trim());
    if (level !== undefined && Number.isFinite(Number(level))) addField('Level', Math.trunc(Number(level)));

    const result = await pool.query(
      `UPDATE public."gis_System_User"
       SET ${updates.join(', ')}
       WHERE "Id" = $1
       RETURNING ${USER_PUBLIC_COLUMNS}`,
      params,
    );

    if (result.rows.length === 0) {
      res.status(404).json({ message: 'Không tìm thấy người dùng.' });
      return;
    }

    res.json({
      data: result.rows[0],
      message: 'Cập nhật người dùng thành công.',
    });
  } catch (err) {
    sendServerError(res, err, 'Không thể cập nhật người dùng.');
  }
});

adminRouter.patch('/users/:id/toggle-lock', async (req, res) => {
  try {
    const pool = await requirePgPool(res);
    if (!pool) return;

    const id = String(req.params.id);
    if (!validateUuidParam(id, res, 'ID người dùng')) return;

    const result = await pool.query<{ IsLocked: boolean }>(
      `UPDATE public."gis_System_User"
       SET "IsLocked" = NOT "IsLocked", "LastModifiedDate" = NOW()
       WHERE "Id" = $1
       RETURNING ${USER_PUBLIC_COLUMNS}`,
      [id],
    );

    if (result.rows.length === 0) {
      res.status(404).json({ message: 'Không tìm thấy người dùng.' });
      return;
    }

    const row = result.rows[0];
    res.json({
      data: row,
      message: row.IsLocked ? 'Đã khóa tài khoản người dùng.' : 'Đã mở khóa tài khoản người dùng.',
    });
  } catch (err) {
    sendServerError(res, err, 'Không thể thay đổi trạng thái khóa tài khoản.');
  }
});

adminRouter.post('/users/:id/reset-password', async (req, res) => {
  try {
    const pool = await requirePgPool(res);
    if (!pool) return;

    const id = String(req.params.id);
    if (!validateUuidParam(id, res, 'ID người dùng')) return;

    const body = asObject(req.body);
    const newPassword = String(
      pickValue(body, 'newPassword', 'password', 'Password', 'PltPwd', 'pltPwd') ?? '',
    ).trim();

    if (!newPassword) {
      res.status(400).json({ message: 'Mật khẩu mới không được để trống.' });
      return;
    }

    const hashed = hashPassword(newPassword);
    const result = await pool.query<{ Id: string }>(
      `UPDATE public."gis_System_User"
       SET "Password" = $2,
           "PltPwd" = NULL,
           "LastPasswordChangedDate" = NOW(),
           "LastModifiedDate" = NOW()
       WHERE "Id" = $1
       RETURNING "Id"`,
      [id, hashed],
    );

    if (result.rows.length === 0) {
      res.status(404).json({ message: 'Không tìm thấy người dùng.' });
      return;
    }

    res.json({
      data: { id },
      message: 'Đặt lại mật khẩu thành công.',
    });
  } catch (err) {
    sendServerError(res, err, 'Không thể đặt lại mật khẩu.');
  }
});

adminRouter.delete('/users/:id', async (req: AuthenticatedRequest, res) => {
  try {
    const pool = await requirePgPool(res);
    if (!pool) return;

    const id = String(req.params.id);
    if (!validateUuidParam(id, res, 'ID người dùng')) return;

    if (req.user?.userId === id) {
      res.status(400).json({ message: 'Không thể tự xóa tài khoản đang đăng nhập.' });
      return;
    }

    const result = await pool.query<{ Id: string }>(
      `DELETE FROM public."gis_System_User" WHERE "Id" = $1 RETURNING "Id"`,
      [id],
    );

    if (result.rows.length === 0) {
      res.status(404).json({ message: 'Không tìm thấy người dùng.' });
      return;
    }

    res.json({
      data: { id },
      message: 'Đã xóa người dùng.',
    });
  } catch (err) {
    sendServerError(res, err, 'Không thể xóa người dùng.');
  }
});

// ==================== PROJECTS & RESOURCES (gis_Project, gis_Resource, gis_ResourceGroup) ====================

adminRouter.get('/projects', async (req, res) => {
  try {
    const pool = await requirePgPool(res);
    if (!pool) return;

    const { pageSize, offset, search } = parsePagination(req.query as Record<string, unknown>);
    const conditions: string[] = [];
    const params: unknown[] = [];

    if (search) {
      params.push(`%${search}%`);
      const idx = params.length;
      conditions.push(
        `(COALESCE(p."Name", '') ILIKE $${idx} OR COALESCE(p."Description", '') ILIKE $${idx} OR COALESCE(p."Address", '') ILIKE $${idx} OR COALESCE(p."Province", '') ILIKE $${idx})`,
      );
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const countResult = await pool.query<{ total: number }>(
      `SELECT COUNT(*)::int AS total FROM public."gis_Project" p ${whereClause}`,
      params,
    );
    const total = countResult.rows[0]?.total ?? 0;

    const listParams = [...params, pageSize, offset];
    const dataResult = await pool.query(
      `SELECT p."Id", p."Name", p."Address", p."Avatar", p."Background", p."Status",
              p."CreatedOnDate", p."Description", p."IsShareLink", p."ProjectType",
              p."WaterHeight", p."OffsetHeight", p."Thumbnail", p."ParentId",
              p."IsDownload", p."Province",
              (SELECT COUNT(*)::int FROM public."gis_Resource" r WHERE r."ProjectId" = p."Id") AS "ResourceCount"
       FROM public."gis_Project" p
       ${whereClause}
       ORDER BY p."CreatedOnDate" DESC
       LIMIT $${listParams.length - 1} OFFSET $${listParams.length}`,
      listParams,
    );

    res.json({ data: dataResult.rows, total });
  } catch (err) {
    sendServerError(res, err, 'Không thể tải danh sách dự án.');
  }
});

adminRouter.post('/projects', async (req, res) => {
  try {
    const pool = await requirePgPool(res);
    if (!pool) return;

    const body = asObject(req.body);
    const name = String(pickValue(body, 'Name', 'name') ?? '').trim();
    if (!name) {
      res.status(400).json({ message: 'Tên dự án là bắt buộc.' });
      return;
    }

    const id = uuid();
    const address = pickValue(body, 'Address', 'address') ? String(pickValue(body, 'Address', 'address')).trim() : null;
    const description = pickValue(body, 'Description', 'description')
      ? String(pickValue(body, 'Description', 'description')).trim()
      : null;
    const province = pickValue(body, 'Province', 'province')
      ? String(pickValue(body, 'Province', 'province')).trim()
      : null;
    const thumbnail = pickValue(body, 'Thumbnail', 'thumbnail', 'thumbnailUrl')
      ? String(pickValue(body, 'Thumbnail', 'thumbnail', 'thumbnailUrl')).trim()
      : null;
    const statusRaw = Number(pickValue(body, 'Status', 'status') ?? 1);
    const status = Number.isFinite(statusRaw) ? Math.trunc(statusRaw) : 1;
    const isShareLink = Boolean(pickValue(body, 'IsShareLink', 'isShareLink') ?? false);
    const isDownload = Boolean(pickValue(body, 'IsDownload', 'isDownload') ?? false);
    const waterHeightRaw = Number(pickValue(body, 'WaterHeight', 'waterHeight') ?? 0);
    const waterHeight = Number.isFinite(waterHeightRaw) ? waterHeightRaw : 0;
    const offsetHeightRaw = Number(pickValue(body, 'OffsetHeight', 'offsetHeight') ?? 0);
    const offsetHeight = Number.isFinite(offsetHeightRaw) ? offsetHeightRaw : 0;
    const projectType = toStringArray(pickValue(body, 'ProjectType', 'projectType')) ?? ['2D', '3D'];
    const parentIdRaw = pickValue(body, 'ParentId', 'parentId');
    const parentIdStr = parentIdRaw !== undefined && parentIdRaw !== null ? String(parentIdRaw).trim() : '';
    if (parentIdStr && !isUuid(parentIdStr)) {
      res.status(400).json({ message: 'ID dự án cha không hợp lệ.' });
      return;
    }
    const parentId = parentIdStr || null;

    const result = await pool.query(
      `INSERT INTO public."gis_Project" (
         "Id", "Name", "Address", "Status", "CreatedOnDate", "Description",
         "IsShareLink", "ProjectType", "WaterHeight", "OffsetHeight",
         "Thumbnail", "ParentId", "IsDownload", "Province"
       ) VALUES ($1, $2, $3, $4, NOW(), $5, $6, $7::text[], $8, $9, $10, $11, $12, $13)
       RETURNING "Id", "Name", "Address", "Status", "CreatedOnDate", "Description",
                 "IsShareLink", "ProjectType", "WaterHeight", "OffsetHeight",
                 "Thumbnail", "ParentId", "IsDownload", "Province"`,
      [
        id,
        name,
        address,
        status,
        description,
        isShareLink,
        projectType,
        waterHeight,
        offsetHeight,
        thumbnail,
        parentId,
        isDownload,
        province,
      ],
    );

    res.status(201).json({
      data: result.rows[0],
      message: 'Tạo dự án thành công.',
    });
  } catch (err) {
    sendServerError(res, err, 'Không thể tạo dự án.');
  }
});

adminRouter.put('/projects/:id', async (req, res) => {
  try {
    const pool = await requirePgPool(res);
    if (!pool) return;

    const id = String(req.params.id);
    if (!validateUuidParam(id, res, 'ID dự án')) return;

    const body = asObject(req.body);
    const updates: string[] = [];
    const params: unknown[] = [id];

    const addField = (column: string, value: unknown, cast = '') => {
      if (value === undefined) return;
      params.push(value);
      updates.push(`"${column}" = $${params.length}${cast}`);
    };

    const name = pickValue(body, 'Name', 'name');
    const address = pickValue(body, 'Address', 'address');
    const description = pickValue(body, 'Description', 'description');
    const province = pickValue(body, 'Province', 'province');
    const thumbnail = pickValue(body, 'Thumbnail', 'thumbnail', 'thumbnailUrl');
    const status = pickValue(body, 'Status', 'status');
    const isShareLink = pickValue(body, 'IsShareLink', 'isShareLink');
    const isDownload = pickValue(body, 'IsDownload', 'isDownload');
    const waterHeight = pickValue(body, 'WaterHeight', 'waterHeight');
    const offsetHeight = pickValue(body, 'OffsetHeight', 'offsetHeight');
    const projectType = pickValue(body, 'ProjectType', 'projectType');
    const parentIdRaw = pickValue(body, 'ParentId', 'parentId');

    if (name !== undefined) addField('Name', name === null ? null : String(name).trim());
    if (address !== undefined) addField('Address', address === null ? null : String(address).trim());
    if (description !== undefined) addField('Description', description === null ? null : String(description).trim());
    if (province !== undefined) addField('Province', province === null ? null : String(province).trim());
    if (thumbnail !== undefined) addField('Thumbnail', thumbnail === null ? null : String(thumbnail).trim());
    if (status !== undefined && Number.isFinite(Number(status))) addField('Status', Math.trunc(Number(status)));
    if (isShareLink !== undefined) addField('IsShareLink', Boolean(isShareLink));
    if (isDownload !== undefined) addField('IsDownload', Boolean(isDownload));
    if (waterHeight !== undefined && Number.isFinite(Number(waterHeight))) addField('WaterHeight', Number(waterHeight));
    if (offsetHeight !== undefined && Number.isFinite(Number(offsetHeight))) addField('OffsetHeight', Number(offsetHeight));
    if (projectType !== undefined) {
      addField('ProjectType', projectType === null ? null : toStringArray(projectType), '::text[]');
    }
    if (parentIdRaw !== undefined) {
      const parentIdStr = parentIdRaw === null ? '' : String(parentIdRaw).trim();
      if (parentIdStr && !isUuid(parentIdStr)) {
        res.status(400).json({ message: 'ID dự án cha không hợp lệ.' });
        return;
      }
      addField('ParentId', parentIdStr || null);
    }

    if (updates.length === 0) {
      res.status(400).json({ message: 'Không có dữ liệu cần cập nhật.' });
      return;
    }

    const result = await pool.query(
      `UPDATE public."gis_Project"
       SET ${updates.join(', ')}
       WHERE "Id" = $1
       RETURNING "Id", "Name", "Address", "Status", "CreatedOnDate", "Description",
                 "IsShareLink", "ProjectType", "WaterHeight", "OffsetHeight",
                 "Thumbnail", "ParentId", "IsDownload", "Province"`,
      params,
    );

    if (result.rows.length === 0) {
      res.status(404).json({ message: 'Không tìm thấy dự án.' });
      return;
    }

    res.json({
      data: result.rows[0],
      message: 'Cập nhật dự án thành công.',
    });
  } catch (err) {
    sendServerError(res, err, 'Không thể cập nhật dự án.');
  }
});

adminRouter.delete('/projects/:id', async (req, res) => {
  try {
    const pool = await requirePgPool(res);
    if (!pool) return;

    const id = String(req.params.id);
    if (!validateUuidParam(id, res, 'ID dự án')) return;

    const result = await pool.query<{ Id: string }>(
      `DELETE FROM public."gis_Project" WHERE "Id" = $1 RETURNING "Id"`,
      [id],
    );

    if (result.rows.length === 0) {
      res.status(404).json({ message: 'Không tìm thấy dự án.' });
      return;
    }

    res.json({
      data: { id },
      message: 'Đã xóa dự án.',
    });
  } catch (err) {
    sendServerError(res, err, 'Không thể xóa dự án.');
  }
});

adminRouter.get('/projects/:id/resources', async (req, res) => {
  try {
    const pool = await requirePgPool(res);
    if (!pool) return;

    const id = String(req.params.id);
    if (!validateUuidParam(id, res, 'ID dự án')) return;

    const [resourcesRes, groupsRes] = await Promise.all([
      pool.query(
        `SELECT "Id", "ProcessId", "FileName", "Prefix", "CentralMeridian", "Status",
                "ResourceType", "Storage", "ObjectHeight", "IsAllowEditable",
                "IsHiddenResource", "CreatedByUser", "GroupId", "CreatedAt",
                "UpdatedAt", "CompletedAt", "CapturedAt", "ErrorMessage"
         FROM public."gis_Resource"
         WHERE "ProjectId" = $1
         ORDER BY "CreatedAt" DESC`,
        [id],
      ),
      pool.query(
        `SELECT "Id", "Name", "ProjectId", "CreatedByUser", "CreatedAt", "UpdatedAt"
         FROM public."gis_ResourceGroup"
         WHERE "ProjectId" = $1
         ORDER BY "CreatedAt" DESC`,
        [id],
      ),
    ]);

    res.json({
      data: {
        resources: resourcesRes.rows,
        groups: groupsRes.rows,
      },
      total: resourcesRes.rows.length,
    });
  } catch (err) {
    sendServerError(res, err, 'Không thể tải danh sách tài nguyên dự án.');
  }
});

adminRouter.post(
  '/projects/:id/resources/upload',
  handleResourceFileUpload,
  async (req: AuthenticatedRequest, res) => {
    const uploadedFile = req.file;
    try {
      const projectId = String(req.params.id);
      if (!validateUuidParam(projectId, res, 'ID dự án')) {
        removeFileQuietly(uploadedFile?.path);
        return;
      }

      if (!uploadedFile) {
        res.status(400).json({ message: 'Vui lòng chọn tệp tải lên.' });
        return;
      }

      const pool = await requirePgPool(res);
      if (!pool) {
        removeFileQuietly(uploadedFile.path);
        return;
      }

      const projCheck = await pool.query<{ Id: string; Name: string | null }>(
        `SELECT "Id", "Name" FROM public."gis_Project" WHERE "Id" = $1 LIMIT 1`,
        [projectId],
      );
      const projectRow = projCheck.rows[0];
      if (!projectRow) {
        removeFileQuietly(uploadedFile.path);
        res.status(404).json({ message: 'Không tìm thấy dự án.' });
        return;
      }

      const body = asObject(req.body);
      const rawType = String(pickValue(body, 'resourceType', 'ResourceType') ?? '').trim();
      const resourceType = rawType ? rawType.toUpperCase() : inferResourceTypeFromExt(uploadedFile.originalname);
      const rawName = String(pickValue(body, 'name', 'Name', 'fileName', 'FileName') ?? '').trim();
      const fileName = rawName || uploadedFile.originalname;
      const prefixRaw = pickValue(body, 'prefix', 'Prefix');
      const prefix = prefixRaw !== undefined && String(prefixRaw).trim() !== '' ? String(prefixRaw).trim() : null;
      const centralMeridianRaw = pickValue(body, 'centralMeridian', 'CentralMeridian');
      const centralMeridian =
        centralMeridianRaw !== undefined && String(centralMeridianRaw).trim() !== ''
          ? String(centralMeridianRaw).trim()
          : null;
      const objectHeightRaw = Number(pickValue(body, 'objectHeight', 'ObjectHeight') ?? 0);
      const objectHeight = Number.isFinite(objectHeightRaw) ? objectHeightRaw : 0;
      const groupIdRaw = String(pickValue(body, 'groupId', 'GroupId') ?? '').trim();
      const groupId = isUuid(groupIdRaw) ? groupIdRaw : null;

      const resourceId = uuid();
      const uploadJobId = uuid();
      const nowIso = new Date().toISOString();
      const storedFileName = path.basename(uploadedFile.path);
      const publicUrl = `/uploads/${storedFileName}`;
      const actorName = req.user?.username ?? req.user?.fullName ?? 'admin';
      const actorId = toSafeUuid(req.user?.userId);
      const extension = path.extname(uploadedFile.originalname).toLowerCase() || null;

      const resultData = JSON.stringify({
        Status: 'FINISHED',
        Id: resourceId,
        PathSegment: publicUrl,
        OriginalName: uploadedFile.originalname,
        Size: uploadedFile.size,
        MimeType: uploadedFile.mimetype,
        CreatedAt: nowIso,
        CreatedBy: actorName,
      });

      const jobStages = JSON.stringify([
        {
          Name: 'Upload',
          Error: null,
          Status: 2,
          StartedAt: nowIso,
          UpdatedAt: nowIso,
          CompletedAt: nowIso,
        },
      ]);

      const client = await pool.connect();
      let insertedResource: Record<string, unknown> | undefined;
      try {
        await client.query('BEGIN');

        const resourceInsert = await client.query<Record<string, unknown>>(
          `INSERT INTO public."gis_Resource" (
             "Id", "FileName", "Prefix", "CentralMeridian", "Status", "ResultData",
             "ProjectId", "CreatedAt", "UpdatedAt", "CompletedAt", "ResourceType",
             "Storage", "ObjectHeight", "IsAllowEditable", "IsHiddenResource",
             "CreatedByUser", "ObjectEast", "ObjectNorth", "GroupId", "CapturedAt"
           ) VALUES (
             $1, $2, $3, $4, 4, $5,
             $6, NOW(), NOW(), NOW(), $7,
             $8, $9, false, false,
             $10, 0.0, 0.0, $11, NOW()
           )
           RETURNING "Id", "ProcessId", "FileName", "Prefix", "CentralMeridian", "Status",
                     "ResultData", "ProjectId", "ResourceType", "Storage", "ObjectHeight",
                     "IsAllowEditable", "IsHiddenResource", "CreatedByUser", "GroupId",
                     "CreatedAt", "UpdatedAt", "CompletedAt", "CapturedAt"`,
          [
            resourceId,
            fileName,
            prefix,
            centralMeridian,
            resultData,
            projectId,
            resourceType,
            uploadedFile.size,
            objectHeight,
            actorName,
            groupId,
          ],
        );
        insertedResource = resourceInsert.rows[0];

        await client.query(
          `INSERT INTO public."gis_ResourceUploadJob" (
             "UploadId", "ProjectId", "ProjectName", "ResourceId", "FileName",
             "Extension", "ResourceType", "TotalSize", "LocalPath", "Prefix",
             "CentralMeridian", "UploadedByUserId", "UploadedByUserName",
             "UploadedByIp", "Phase", "Stages", "CreatedAt", "CompletedAt",
             "UpdatedAt", "CreatedByUser", "Source"
           ) VALUES (
             $1, $2, $3, $4, $5,
             $6, $7, $8, $9, $10,
             $11, $12, $13,
             $14, 3, $15::jsonb, NOW(), NOW(),
             NOW(), $16, 'DIRECT'
           )`,
          [
            uploadJobId,
            projectId,
            projectRow.Name,
            resourceId,
            fileName,
            extension,
            resourceType,
            uploadedFile.size,
            uploadedFile.path,
            prefix,
            centralMeridian,
            actorId,
            actorName,
            req.ip ?? null,
            jobStages,
            actorName,
          ],
        );

        await client.query('COMMIT');
      } catch (txErr) {
        await client.query('ROLLBACK');
        throw txErr;
      } finally {
        client.release();
      }

      res.status(201).json({
        data: {
          ...insertedResource,
          url: publicUrl,
          uploadJobId,
        },
        message: 'Tải lên tài nguyên thành công',
      });
    } catch (err) {
      removeFileQuietly(uploadedFile?.path);
      sendServerError(res, err, 'Không thể tải lên tài nguyên.');
    }
  },
);

adminRouter.get('/projects/:id/stats', async (req, res) => {
  try {
    const pool = await requirePgPool(res);
    if (!pool) return;

    const id = String(req.params.id);
    if (!validateUuidParam(id, res, 'ID dự án')) return;

    const [resourceRes, groupRes, drawingRes, parcelRes, byTypeRes] = await Promise.all([
      pool.query<{ count: number }>(
        `SELECT COUNT(*)::int AS count FROM public."gis_Resource" WHERE "ProjectId" = $1`,
        [id],
      ),
      pool.query<{ count: number }>(
        `SELECT COUNT(*)::int AS count FROM public."gis_ResourceGroup" WHERE "ProjectId" = $1`,
        [id],
      ),
      pool.query<{ count: number }>(
        `SELECT COUNT(*)::int AS count FROM public."gis_DrawingFeature" WHERE "ProjectId" = $1`,
        [id],
      ),
      pool.query<{ count: number }>(
        `SELECT COUNT(*)::int AS count FROM public."gis_ParcelOwner" WHERE "ProjectId" = $1 AND "IsDeleted" = false`,
        [id],
      ),
      pool.query<{ type: string; count: number }>(
        `SELECT COALESCE("ResourceType", 'OTHER') AS type, COUNT(*)::int AS count
         FROM public."gis_Resource"
         WHERE "ProjectId" = $1
         GROUP BY "ResourceType"
         ORDER BY count DESC`,
        [id],
      ),
    ]);

    res.json({
      data: {
        projectId: id,
        resources: resourceRes.rows[0]?.count ?? 0,
        resourceGroups: groupRes.rows[0]?.count ?? 0,
        drawings: drawingRes.rows[0]?.count ?? 0,
        parcels: parcelRes.rows[0]?.count ?? 0,
        resourcesByType: byTypeRes.rows,
      },
    });
  } catch (err) {
    sendServerError(res, err, 'Không thể tải thống kê dự án.');
  }
});

adminRouter.get('/projects/:id/sub-projects', async (req, res) => {
  try {
    const pool = await requirePgPool(res);
    if (!pool) return;

    const id = String(req.params.id);
    if (!validateUuidParam(id, res, 'ID dự án')) return;

    try {
      const result = await pool.query(
        `SELECT p."Id", p."Name", p."Address", p."Avatar", p."Background", p."Status",
                p."CreatedOnDate", p."Description", p."IsShareLink", p."ProjectType",
                p."WaterHeight", p."OffsetHeight", p."Thumbnail", p."ParentId",
                p."IsDownload", p."Province",
                (SELECT COUNT(*)::int FROM public."gis_Resource" r WHERE r."ProjectId" = p."Id") AS "ResourceCount"
         FROM public."gis_Project" p
         WHERE p."ParentId" = $1
         ORDER BY p."CreatedOnDate" DESC`,
        [id],
      );
      res.json({ data: result.rows, total: result.rows.length });
    } catch (queryErr: unknown) {
      // Gracefully return empty list if ParentId column is absent in an older schema
      if ((queryErr as { code?: string })?.code === '42703') {
        res.json({ data: [], total: 0 });
        return;
      }
      throw queryErr;
    }
  } catch (err) {
    sendServerError(res, err, 'Không thể tải danh sách dự án con.');
  }
});

adminRouter.get('/projects/:id/permissions', async (req, res) => {
  try {
    const pool = await requirePgPool(res);
    if (!pool) return;

    const id = String(req.params.id);
    if (!validateUuidParam(id, res, 'ID dự án')) return;

    const result = await pool.query(
      `SELECT pp."Id" AS id,
              pp."GisSystemUserId" AS "userId",
              COALESCE(u."LoginName", pp."Customer", '') AS "loginName",
              COALESCE(u."Name", pp."Customer", u."LoginName", '') AS "fullName",
              COALESCE(u."Email", pp."Email", '') AS email,
              COALESCE(u."Phone", pp."Phone", '') AS phone,
              COALESCE(pp."Role", 'USER') AS role,
              pp."Permission" AS permission,
              pp."ProjectGroupType" AS "projectGroupType",
              pp."CreatedOnDate" AS "createdAt"
       FROM public."gis_Project_Permission" pp
       LEFT JOIN public."gis_System_User" u ON u."Id" = pp."GisSystemUserId"
       WHERE pp."ProjectId" = $1
       ORDER BY pp."CreatedOnDate" DESC`,
      [id],
    );

    res.json({ data: result.rows, total: result.rows.length });
  } catch (err) {
    sendServerError(res, err, 'Không thể tải danh sách phân quyền dự án.');
  }
});

adminRouter.post('/projects/:id/permissions', async (req, res) => {
  try {
    const pool = await requirePgPool(res);
    if (!pool) return;

    const projectId = String(req.params.id);
    if (!validateUuidParam(projectId, res, 'ID dự án')) return;

    const body = asObject(req.body);
    const userId = String(pickValue(body, 'userId', 'GisSystemUserId', 'gisSystemUserId') ?? '').trim();
    if (!validateUuidParam(userId, res, 'ID người dùng')) return;

    const rawRole = String(pickValue(body, 'role', 'Role') ?? 'USER').trim();
    const role = rawRole || 'USER';
    const permissionRaw = pickValue(body, 'permission', 'Permission');
    const permission = permissionRaw !== undefined && permissionRaw !== null ? String(permissionRaw) : null;

    const [projRes, userRes] = await Promise.all([
      pool.query<{ Id: string }>(`SELECT "Id" FROM public."gis_Project" WHERE "Id" = $1 LIMIT 1`, [projectId]),
      pool.query<{
        Id: string;
        LoginName: string | null;
        Name: string | null;
        Email: string | null;
        Phone: string | null;
      }>(
        `SELECT "Id", "LoginName", "Name", "Email", "Phone"
         FROM public."gis_System_User"
         WHERE "Id" = $1
         LIMIT 1`,
        [userId],
      ),
    ]);

    if (projRes.rows.length === 0) {
      res.status(404).json({ message: 'Không tìm thấy dự án.' });
      return;
    }
    const user = userRes.rows[0];
    if (!user) {
      res.status(404).json({ message: 'Không tìm thấy người dùng.' });
      return;
    }

    const existing = await pool.query<{ Id: string }>(
      `SELECT "Id" FROM public."gis_Project_Permission"
       WHERE "ProjectId" = $1 AND "GisSystemUserId" = $2
       LIMIT 1`,
      [projectId, userId],
    );

    let permissionId: string;
    let isUpdate = false;
    if (existing.rows.length > 0) {
      permissionId = existing.rows[0].Id;
      isUpdate = true;
      await pool.query(
        `UPDATE public."gis_Project_Permission"
         SET "Role" = $2,
             "Permission" = COALESCE($3, "Permission"),
             "Customer" = COALESCE($4, "Customer"),
             "Email" = COALESCE($5, "Email"),
             "Phone" = COALESCE($6, "Phone")
         WHERE "Id" = $1`,
        [
          permissionId,
          role,
          permission,
          user.LoginName ?? user.Name ?? null,
          user.Email ?? null,
          user.Phone ?? null,
        ],
      );
    } else {
      permissionId = uuid();
      await pool.query(
        `INSERT INTO public."gis_Project_Permission" (
           "Id", "Customer", "Phone", "Email", "CreatedOnDate",
           "Role", "Permission", "GisSystemUserId", "ProjectId"
         ) VALUES ($1, $2, $3, $4, NOW(), $5, $6, $7, $8)`,
        [
          permissionId,
          user.LoginName ?? user.Name ?? null,
          user.Phone ?? null,
          user.Email ?? null,
          role,
          permission,
          userId,
          projectId,
        ],
      );
    }

    const joined = await pool.query(
      `SELECT pp."Id" AS id,
              pp."GisSystemUserId" AS "userId",
              COALESCE(u."LoginName", pp."Customer", '') AS "loginName",
              COALESCE(u."Name", pp."Customer", u."LoginName", '') AS "fullName",
              COALESCE(u."Email", pp."Email", '') AS email,
              COALESCE(u."Phone", pp."Phone", '') AS phone,
              COALESCE(pp."Role", 'USER') AS role,
              pp."Permission" AS permission,
              pp."CreatedOnDate" AS "createdAt"
       FROM public."gis_Project_Permission" pp
       LEFT JOIN public."gis_System_User" u ON u."Id" = pp."GisSystemUserId"
       WHERE pp."Id" = $1
       LIMIT 1`,
      [permissionId],
    );

    res.status(isUpdate ? 200 : 201).json({
      data: joined.rows[0],
      message: isUpdate ? 'Đã cập nhật vai trò người dùng trong dự án.' : 'Đã gán người dùng vào dự án.',
    });
  } catch (err) {
    sendServerError(res, err, 'Không thể gán người dùng vào dự án.');
  }
});

adminRouter.delete('/projects/:id/permissions/:permissionId', async (req, res) => {
  try {
    const pool = await requirePgPool(res);
    if (!pool) return;

    const projectId = String(req.params.id);
    const permissionId = String(req.params.permissionId);
    if (!validateUuidParam(projectId, res, 'ID dự án')) return;
    if (!validateUuidParam(permissionId, res, 'ID phân quyền')) return;

    const result = await pool.query<{ Id: string }>(
      `DELETE FROM public."gis_Project_Permission"
       WHERE "Id" = $1 AND "ProjectId" = $2
       RETURNING "Id"`,
      [permissionId, projectId],
    );

    if (result.rows.length === 0) {
      res.status(404).json({ message: 'Không tìm thấy phân quyền người dùng trong dự án.' });
      return;
    }

    res.json({
      data: { id: permissionId },
      message: 'Đã gỡ người dùng khỏi dự án.',
    });
  } catch (err) {
    sendServerError(res, err, 'Không thể gỡ người dùng khỏi dự án.');
  }
});

adminRouter.get('/projects/:id/audit-logs', async (req, res) => {
  try {
    const pool = await requirePgPool(res);
    if (!pool) return;

    const projectId = String(req.params.id);
    if (!validateUuidParam(projectId, res, 'ID dự án')) return;

    const { page, pageSize, offset, search } = parsePagination(req.query as Record<string, unknown>);
    const actionFilter = String(req.query.action ?? '').trim();

    const conditions: string[] = [
      `(l."TargetId" = ($1::uuid)::text OR EXISTS (SELECT 1 FROM public."gis_Resource" r WHERE r."ProjectId" = $1::uuid AND l."TargetId" = r."Id"::text))`,
    ];
    const params: unknown[] = [projectId];

    if (search) {
      params.push(`%${search}%`);
      const idx = params.length;
      conditions.push(
        `(COALESCE(l."Action", '') ILIKE $${idx} OR COALESCE(l."TargetId", '') ILIKE $${idx} OR COALESCE(l."CreatedByUserName", '') ILIKE $${idx} OR COALESCE(l."IpAddress", '') ILIKE $${idx} OR COALESCE(l."TargetActorName", '') ILIKE $${idx})`,
      );
    }

    if (actionFilter) {
      params.push(actionFilter);
      conditions.push(`l."Action" = $${params.length}`);
    }

    const whereClause = `WHERE ${conditions.join(' AND ')}`;

    const countResult = await pool.query<{ total: number }>(
      `SELECT COUNT(*)::int AS total FROM public."gis_LogAuditResource" l ${whereClause}`,
      params,
    );
    const total = countResult.rows[0]?.total ?? 0;

    const listParams = [...params, pageSize, offset];
    const dataResult = await pool.query(
      `SELECT l."Id", l."Action", l."TargetId", l."IpAddress", l."CreatedByUserId",
              l."CreatedByUserName", l."TargetActorName", l."CreatedOnDate",
              l."LastModifiedOnDate", l."BeforeData", l."AfterData", l."GPS"
       FROM public."gis_LogAuditResource" l
       ${whereClause}
       ORDER BY l."CreatedOnDate" DESC
       LIMIT $${listParams.length - 1} OFFSET $${listParams.length}`,
      listParams,
    );

    res.json({ data: dataResult.rows, total, page, pageSize });
  } catch (err) {
    sendServerError(res, err, 'Không thể tải nhật ký hoạt động của dự án.');
  }
});

// ==================== PERMISSIONS (ssc_Role, gis_Right, gis_RightMapRole) ====================

adminRouter.get('/permissions', async (_req, res) => {
  try {
    const pool = await requirePgPool(res);
    if (!pool) return;

    const [rolesRes, rightsRes, mappingsRes] = await Promise.all([
      pool.query(
        `SELECT "Id", "Name", "Code", "Description", "IsSystem", "CreatedOnDate", "LastModifiedOnDate"
         FROM public."ssc_Role"
         ORDER BY "Name" ASC`,
      ),
      pool.query(
        `SELECT "Id", "Name", "Code", "Description", "GroupCode", "GroupName",
                "TranslateTitleFunctionName", "TranslateTitleRightName", "IsDefault",
                "CreatedOnDate", "LastModifiedOnDate"
         FROM public."gis_Right"
         ORDER BY COALESCE("GroupName", ''), COALESCE("GroupCode", ''), "Code", "Name"`,
      ),
      pool.query(
        `SELECT "Id", "GisSystemUserId", "RoleCode", "RightCode", "RightId", "RoleId",
                "Discriminator", "CreatedOnDate", "LastModifiedOnDate"
         FROM public."gis_RightMapRole"
         WHERE "RoleId" IS NOT NULL`,
      ),
    ]);

    res.json({
      data: {
        roles: rolesRes.rows,
        rights: rightsRes.rows,
        mappings: mappingsRes.rows,
      },
    });
  } catch (err) {
    sendServerError(res, err, 'Không thể tải cấu hình phân quyền.');
  }
});

adminRouter.put('/permissions/role/:roleId', async (req: AuthenticatedRequest, res) => {
  try {
    const pool = await requirePgPool(res);
    if (!pool) return;

    const roleId = String(req.params.roleId);
    if (!validateUuidParam(roleId, res, 'ID vai trò')) return;

    const body = asObject(req.body);
    const rawRightIds = pickValue<unknown[]>(body, 'rightIds', 'RightIds');
    if (!Array.isArray(rawRightIds)) {
      res.status(400).json({ message: 'Danh sách rightIds phải là một mảng.' });
      return;
    }

    const rightIds = Array.from(new Set(rawRightIds.map(String).filter((id) => isUuid(id))));
    const roleRes = await pool.query<{ Id: string; Code: string }>(
      `SELECT "Id", "Code" FROM public."ssc_Role" WHERE "Id" = $1 LIMIT 1`,
      [roleId],
    );
    const role = roleRes.rows[0];
    if (!role) {
      res.status(404).json({ message: 'Không tìm thấy vai trò.' });
      return;
    }

    const actorId = toSafeUuid(req.user?.userId);
    const actorName = req.user?.fullName ?? req.user?.username ?? 'System';

    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query(`DELETE FROM public."gis_RightMapRole" WHERE "RoleId" = $1`, [roleId]);

      if (rightIds.length > 0) {
        const validRightsRes = await client.query<{ Id: string; Code: string | null }>(
          `SELECT "Id", "Code" FROM public."gis_Right" WHERE "Id" = ANY($1::uuid[])`,
          [rightIds],
        );
        for (const right of validRightsRes.rows) {
          await client.query(
            `INSERT INTO public."gis_RightMapRole" (
               "Id", "RoleCode", "RightCode", "RightId", "RoleId",
               "CreatedByUserId", "CreatedByUserName", "CreatedOnDate", "LastModifiedOnDate", "Discriminator"
             ) VALUES ($1, $2, $3, $4, $5, $6, $7, NOW(), NOW(), 'GROUP')`,
            [uuid(), role.Code, right.Code, right.Id, roleId, actorId, actorName],
          );
        }
      }

      await client.query('COMMIT');
    } catch (txErr) {
      await client.query('ROLLBACK');
      throw txErr;
    } finally {
      client.release();
    }

    res.json({
      data: { roleId, rightIds },
      message: 'Cập nhật phân quyền vai trò thành công.',
    });
  } catch (err) {
    sendServerError(res, err, 'Không thể cập nhật phân quyền vai trò.');
  }
});

// ==================== NAVIGATION (bsd_Navigation, bsd_Navigation_Map_Role) ====================

adminRouter.get('/navigation', async (_req, res) => {
  try {
    const pool = await requirePgPool(res);
    if (!pool) return;

    const [itemsRes, mappingsRes, rolesRes] = await Promise.all([
      pool.query(
        `SELECT "Id", "ParentId", "Code", "Name", "UrlRewrite", "IdPath", "Path",
                "SubUrl", "IconClass", "Status", "Order", "HasChild", "Level",
                "Type", "QueryParams", "IsDefault", "CreatedOnDate", "LastModifiedOnDate"
         FROM public."bsd_Navigation"
         ORDER BY "Order" ASC NULLS LAST, "Level" ASC, "Name" ASC`,
      ),
      pool.query(
        `SELECT "Id", "NavigationId", "RoleId", "FromSubNavigation", "CreatedOnDate", "LastModifiedOnDate"
         FROM public."bsd_Navigation_Map_Role"`,
      ),
      pool.query(
        `SELECT "Id", "Name", "Code", "Description", "IsSystem"
         FROM public."ssc_Role"
         ORDER BY "Name" ASC`,
      ),
    ]);

    res.json({
      data: {
        items: itemsRes.rows,
        roleMappings: mappingsRes.rows,
        roles: rolesRes.rows,
      },
    });
  } catch (err) {
    sendServerError(res, err, 'Không thể tải cấu hình điều hướng.');
  }
});

adminRouter.put('/navigation/role/:roleId', async (req, res) => {
  try {
    const pool = await requirePgPool(res);
    if (!pool) return;

    const roleId = String(req.params.roleId);
    if (!validateUuidParam(roleId, res, 'ID vai trò')) return;

    const body = asObject(req.body);
    const rawNavIds = pickValue<unknown[]>(body, 'navigationIds', 'NavigationIds');
    if (!Array.isArray(rawNavIds)) {
      res.status(400).json({ message: 'Danh sách navigationIds phải là một mảng.' });
      return;
    }

    const navigationIds = Array.from(new Set(rawNavIds.map(String).filter((id) => isUuid(id))));
    const roleCheck = await pool.query<{ Id: string }>(
      `SELECT "Id" FROM public."ssc_Role" WHERE "Id" = $1 LIMIT 1`,
      [roleId],
    );
    if (roleCheck.rows.length === 0) {
      res.status(404).json({ message: 'Không tìm thấy vai trò.' });
      return;
    }

    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query(`DELETE FROM public."bsd_Navigation_Map_Role" WHERE "RoleId" = $1`, [roleId]);

      if (navigationIds.length > 0) {
        const validNavsRes = await client.query<{ Id: string }>(
          `SELECT "Id" FROM public."bsd_Navigation" WHERE "Id" = ANY($1::uuid[])`,
          [navigationIds],
        );
        for (const nav of validNavsRes.rows) {
          await client.query(
            `INSERT INTO public."bsd_Navigation_Map_Role" (
               "NavigationId", "RoleId", "CreatedOnDate", "LastModifiedOnDate"
             ) VALUES ($1, $2, NOW(), NOW())`,
            [nav.Id, roleId],
          );
        }
      }

      await client.query('COMMIT');
    } catch (txErr) {
      await client.query('ROLLBACK');
      throw txErr;
    } finally {
      client.release();
    }

    res.json({
      data: { roleId, navigationIds },
      message: 'Cập nhật phân quyền điều hướng thành công.',
    });
  } catch (err) {
    sendServerError(res, err, 'Không thể cập nhật phân quyền điều hướng.');
  }
});

// ==================== AUDIT LOGS (gis_LogAuditResource) ====================

adminRouter.get('/audit-logs', async (req, res) => {
  try {
    const pool = await requirePgPool(res);
    if (!pool) return;

    const { pageSize, offset, search } = parsePagination(req.query as Record<string, unknown>);
    const actionFilter = String(req.query.action ?? '').trim();
    const conditions: string[] = [];
    const params: unknown[] = [];

    if (search) {
      params.push(`%${search}%`);
      const idx = params.length;
      conditions.push(
        `(COALESCE("Action", '') ILIKE $${idx} OR COALESCE("TargetId", '') ILIKE $${idx} OR COALESCE("CreatedByUserName", '') ILIKE $${idx} OR COALESCE("IpAddress", '') ILIKE $${idx} OR COALESCE("TargetActorName", '') ILIKE $${idx})`,
      );
    }

    if (actionFilter) {
      params.push(actionFilter);
      conditions.push(`"Action" = $${params.length}`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const countResult = await pool.query<{ total: number }>(
      `SELECT COUNT(*)::int AS total FROM public."gis_LogAuditResource" ${whereClause}`,
      params,
    );
    const total = countResult.rows[0]?.total ?? 0;

    const listParams = [...params, pageSize, offset];
    const dataResult = await pool.query(
      `SELECT "Id", "Action", "TargetId", "IpAddress", "CreatedByUserId",
              "CreatedByUserName", "TargetActorName", "CreatedOnDate",
              "LastModifiedOnDate", "BeforeData", "AfterData", "GPS"
       FROM public."gis_LogAuditResource"
       ${whereClause}
       ORDER BY "CreatedOnDate" DESC
       LIMIT $${listParams.length - 1} OFFSET $${listParams.length}`,
      listParams,
    );

    res.json({ data: dataResult.rows, total });
  } catch (err) {
    sendServerError(res, err, 'Không thể tải nhật ký kiểm toán.');
  }
});

// ==================== CATALOGS (sm_CodeType, sm_CodeType_Item) ====================

adminRouter.get('/catalogs', async (req, res) => {
  try {
    const pool = await requirePgPool(res);
    if (!pool) return;

    const search = String(req.query.search ?? req.query.q ?? '').trim();
    const typeFilter = String(req.query.type ?? '').trim();
    const conditions: string[] = [];
    const params: unknown[] = [];

    if (search) {
      params.push(`%${search}%`);
      const idx = params.length;
      conditions.push(
        `(COALESCE(ct."Title", '') ILIKE $${idx} OR COALESCE(ct."Code", '') ILIKE $${idx} OR COALESCE(ct."Description", '') ILIKE $${idx})`,
      );
    }
    if (typeFilter) {
      params.push(typeFilter);
      conditions.push(`ct."Type" = $${params.length}`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const result = await pool.query(
      `SELECT ct."Id", ct."ParentId", ct."Title", ct."Code", ct."Order", ct."Description",
              ct."Type", ct."TranslationCount", ct."IconClass", ct."CreatedOnDate", ct."LastModifiedOnDate",
              COALESCE(cnt."ItemCount", 0)::int AS "ItemCount"
       FROM public."sm_CodeType" ct
       LEFT JOIN (
         SELECT "CodeTypeId", COUNT(*) AS "ItemCount"
         FROM public."sm_CodeType_Item"
         GROUP BY "CodeTypeId"
       ) cnt ON cnt."CodeTypeId" = ct."Id"
       ${whereClause}
       ORDER BY ct."Order" ASC, ct."Title" ASC`,
      params,
    );

    res.json({ data: result.rows, total: result.rows.length });
  } catch (err) {
    sendServerError(res, err, 'Không thể tải danh sách danh mục.');
  }
});

adminRouter.get('/catalogs/:codeTypeId/items', async (req, res) => {
  try {
    const pool = await requirePgPool(res);
    if (!pool) return;

    const codeTypeId = String(req.params.codeTypeId);
    if (!validateUuidParam(codeTypeId, res, 'ID loại danh mục')) return;

    const result = await pool.query(
      `SELECT "Id", "LineNumber", "Code", "Title", "IconClass", "CodeTypeId",
              "CreatedByUserId", "CreatedByUserName", "LastModifiedByUserId",
              "LastModifiedByUserName", "CreatedOnDate", "LastModifiedOnDate"
       FROM public."sm_CodeType_Item"
       WHERE "CodeTypeId" = $1
       ORDER BY "LineNumber" ASC, "CreatedOnDate" ASC`,
      [codeTypeId],
    );

    res.json({ data: result.rows, total: result.rows.length });
  } catch (err) {
    sendServerError(res, err, 'Không thể tải danh sách mục danh mục.');
  }
});

adminRouter.post('/catalogs/:codeTypeId/items', async (req: AuthenticatedRequest, res) => {
  try {
    const pool = await requirePgPool(res);
    if (!pool) return;

    const codeTypeId = String(req.params.codeTypeId);
    if (!validateUuidParam(codeTypeId, res, 'ID loại danh mục')) return;

    const parentCheck = await pool.query<{ Id: string }>(
      `SELECT "Id" FROM public."sm_CodeType" WHERE "Id" = $1 LIMIT 1`,
      [codeTypeId],
    );
    if (parentCheck.rows.length === 0) {
      res.status(404).json({ message: 'Không tìm thấy loại danh mục.' });
      return;
    }

    const body = asObject(req.body);
    const code = pickValue(body, 'Code', 'code') ? String(pickValue(body, 'Code', 'code')).trim() : null;
    const title = pickValue(body, 'Title', 'title') ? String(pickValue(body, 'Title', 'title')).trim() : null;

    if (!code && !title) {
      res.status(400).json({ message: 'Mã hoặc tiêu đề mục danh mục là bắt buộc.' });
      return;
    }

    const lineNumRaw = Number(pickValue(body, 'LineNumber', 'lineNumber', 'order') ?? 0);
    const lineNumber = Number.isFinite(lineNumRaw) ? Math.trunc(lineNumRaw) : 0;
    const iconClass = pickValue(body, 'IconClass', 'iconClass')
      ? String(pickValue(body, 'IconClass', 'iconClass')).trim()
      : null;

    const actorId = toSafeUuid(req.user?.userId || ZERO_UUID);
    const actorName = req.user?.fullName ?? req.user?.username ?? 'System';

    const result = await pool.query(
      `INSERT INTO public."sm_CodeType_Item" (
         "Id", "LineNumber", "Code", "Title", "IconClass", "CodeTypeId",
         "CreatedByUserId", "CreatedByUserName", "CreatedOnDate", "LastModifiedOnDate"
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW(), NOW())
       RETURNING "Id", "LineNumber", "Code", "Title", "IconClass", "CodeTypeId",
                 "CreatedByUserId", "CreatedByUserName", "CreatedOnDate", "LastModifiedOnDate"`,
      [uuid(), lineNumber, code, title, iconClass, codeTypeId, actorId, actorName],
    );

    res.status(201).json({
      data: result.rows[0],
      message: 'Thêm mục danh mục thành công.',
    });
  } catch (err) {
    sendServerError(res, err, 'Không thể thêm mục danh mục.');
  }
});

adminRouter.put('/catalogs/items/:id', async (req: AuthenticatedRequest, res) => {
  try {
    const pool = await requirePgPool(res);
    if (!pool) return;

    const id = String(req.params.id);
    if (!validateUuidParam(id, res, 'ID mục danh mục')) return;

    const body = asObject(req.body);
    const actorId = toSafeUuid(req.user?.userId || ZERO_UUID);
    const actorName = req.user?.fullName ?? req.user?.username ?? 'System';

    const updates: string[] = [
      '"LastModifiedOnDate" = NOW()',
      '"LastModifiedByUserId" = $2',
      '"LastModifiedByUserName" = $3',
    ];
    const params: unknown[] = [id, actorId, actorName];

    const addField = (column: string, value: unknown) => {
      if (value === undefined) return;
      params.push(value);
      updates.push(`"${column}" = $${params.length}`);
    };

    const code = pickValue(body, 'Code', 'code');
    const title = pickValue(body, 'Title', 'title');
    const iconClass = pickValue(body, 'IconClass', 'iconClass');
    const lineNumber = pickValue(body, 'LineNumber', 'lineNumber', 'order');

    if (code !== undefined) addField('Code', code === null ? null : String(code).trim());
    if (title !== undefined) addField('Title', title === null ? null : String(title).trim());
    if (iconClass !== undefined) addField('IconClass', iconClass === null ? null : String(iconClass).trim());
    if (lineNumber !== undefined && Number.isFinite(Number(lineNumber))) {
      addField('LineNumber', Math.trunc(Number(lineNumber)));
    }

    const result = await pool.query(
      `UPDATE public."sm_CodeType_Item"
       SET ${updates.join(', ')}
       WHERE "Id" = $1
       RETURNING "Id", "LineNumber", "Code", "Title", "IconClass", "CodeTypeId",
                 "CreatedByUserId", "CreatedByUserName", "LastModifiedByUserId",
                 "LastModifiedByUserName", "CreatedOnDate", "LastModifiedOnDate"`,
      params,
    );

    if (result.rows.length === 0) {
      res.status(404).json({ message: 'Không tìm thấy mục danh mục.' });
      return;
    }

    res.json({
      data: result.rows[0],
      message: 'Cập nhật mục danh mục thành công.',
    });
  } catch (err) {
    sendServerError(res, err, 'Không thể cập nhật mục danh mục.');
  }
});

adminRouter.delete('/catalogs/items/:id', async (req, res) => {
  try {
    const pool = await requirePgPool(res);
    if (!pool) return;

    const id = String(req.params.id);
    if (!validateUuidParam(id, res, 'ID mục danh mục')) return;

    const result = await pool.query<{ Id: string }>(
      `DELETE FROM public."sm_CodeType_Item" WHERE "Id" = $1 RETURNING "Id"`,
      [id],
    );

    if (result.rows.length === 0) {
      res.status(404).json({ message: 'Không tìm thấy mục danh mục.' });
      return;
    }

    res.json({
      data: { id },
      message: 'Đã xóa mục danh mục.',
    });
  } catch (err) {
    sendServerError(res, err, 'Không thể xóa mục danh mục.');
  }
});

// ==================== ZALO OA (gis_System_User officers / GroupKey) ====================

adminRouter.get('/zalo-oa', async (req, res) => {
  try {
    const pool = await requirePgPool(res);
    if (!pool) return;

    const { pageSize, offset, search } = parsePagination(req.query as Record<string, unknown>);
    const statusFilter = String(req.query.status ?? '').trim().toUpperCase();
    const baseCondition = `("IsPoliceOfficer" = true OR ("GroupKey" IS NOT NULL AND TRIM("GroupKey") <> ''))`;
    const conditions: string[] = [baseCondition];
    const params: unknown[] = [];

    if (statusFilter === 'ACTIVE') {
      conditions.push(`"IsActivated" = true`);
    } else if (statusFilter === 'INACTIVE') {
      conditions.push(`"IsActivated" = false`);
    }

    if (search) {
      params.push(`%${search}%`);
      const idx = params.length;
      conditions.push(
        `(COALESCE("LoginName", '') ILIKE $${idx} OR COALESCE("Name", '') ILIKE $${idx} OR COALESCE("Phone", '') ILIKE $${idx} OR COALESCE("Email", '') ILIKE $${idx} OR COALESCE("GroupKey", '') ILIKE $${idx} OR COALESCE("WorkPosition", '') ILIKE $${idx})`,
      );
    }

    const whereClause = `WHERE ${conditions.join(' AND ')}`;
    const listParams = [...params, pageSize, offset];

    const [countRes, itemsRes, summaryRes] = await Promise.all([
      pool.query<{ total: number }>(
        `SELECT COUNT(*)::int AS total FROM public."gis_System_User" ${whereClause}`,
        params,
      ),
      pool.query(
        `SELECT ${USER_PUBLIC_COLUMNS}
         FROM public."gis_System_User"
         ${whereClause}
         ORDER BY "IsPoliceOfficer" DESC, "CreatedOnDate" DESC
         LIMIT $${listParams.length - 1} OFFSET $${listParams.length}`,
        listParams,
      ),
      pool.query<{
        totalOfficers: number;
        policeOfficers: number;
        activeOfficers: number;
        distinctGroups: number;
      }>(
        `SELECT
           COUNT(*)::int AS "totalOfficers",
           COUNT(*) FILTER (WHERE "IsPoliceOfficer" = true)::int AS "policeOfficers",
           COUNT(*) FILTER (WHERE "IsActivated" = true AND "IsLocked" = false)::int AS "activeOfficers",
           COUNT(DISTINCT NULLIF(TRIM(COALESCE("GroupKey", '')), ''))::int AS "distinctGroups"
         FROM public."gis_System_User"
         WHERE ${baseCondition}`,
      ),
    ]);

    res.json({
      data: {
        items: itemsRes.rows,
        summary: summaryRes.rows[0] ?? {
          totalOfficers: 0,
          policeOfficers: 0,
          activeOfficers: 0,
          distinctGroups: 0,
        },
      },
      total: countRes.rows[0]?.total ?? 0,
    });
  } catch (err) {
    sendServerError(res, err, 'Không thể tải danh sách cán bộ Zalo OA.');
  }
});

// ==================== SYSTEM LOGS (gis_System_Log) ====================

adminRouter.get('/system-logs', async (req, res) => {
  try {
    const pool = await requirePgPool(res);
    if (!pool) return;

    const { pageSize, offset, search } = parsePagination(req.query as Record<string, unknown>);
    const category = String(req.query.category ?? '').trim();
    const level = String(req.query.level ?? '').trim();

    const conditions: string[] = [];
    const params: unknown[] = [];

    if (category) {
      params.push(category);
      conditions.push(`"LogGroup" = $${params.length}`);
    }

    if (level) {
      if (level.toUpperCase() === 'ERROR') {
        conditions.push(`("Action" ILIKE '%FAIL%' OR "Action" ILIKE '%ERROR%')`);
      } else {
        params.push(level);
        conditions.push(`UPPER("Action") = UPPER($${params.length})`);
      }
    }

    if (search) {
      params.push(`%${search}%`);
      const idx = params.length;
      conditions.push(
        `(COALESCE("LogGroup", '') ILIKE $${idx} OR COALESCE("Action", '') ILIKE $${idx} OR COALESCE("UserName", '') ILIKE $${idx} OR COALESCE("IpAddress", '') ILIKE $${idx} OR COALESCE("RequestPath", '') ILIKE $${idx} OR COALESCE("Message", '') ILIKE $${idx})`,
      );
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const listParams = [...params, pageSize, offset];

    const [countRes, dataRes] = await Promise.all([
      pool.query<{ total: number }>(
        `SELECT COUNT(*)::int AS total FROM public."gis_System_Log" ${whereClause}`,
        params,
      ),
      pool.query(
        `SELECT "Id", "LogGroup", "Action", "UserId", "UserName", "IpAddress",
                "RequestPath", "Message", "BeforeData", "AfterData", "Payload", "CreatedOnDate"
         FROM public."gis_System_Log"
         ${whereClause}
         ORDER BY "CreatedOnDate" DESC
         LIMIT $${listParams.length - 1} OFFSET $${listParams.length}`,
        listParams,
      ),
    ]);

    res.json({ data: dataRes.rows, total: countRes.rows[0]?.total ?? 0 });
  } catch (err) {
    sendServerError(res, err, 'Không thể tải nhật ký hệ thống.');
  }
});

// ==================== SYSTEM SETTINGS (bsd_Parameter, bsd_Key_Value) ====================

adminRouter.get('/settings', async (_req, res) => {
  try {
    const pool = await requirePgPool(res);
    if (!pool) return;

    const [paramsRes, kvRes] = await Promise.all([
      pool.query(
        `SELECT "Id", "Name", "Description", "Value", "IsSystem", "GroupCode",
                "CreatedOnDate", "LastModifiedOnDate"
         FROM public."bsd_Parameter"
         ORDER BY COALESCE("GroupCode", ''), "Name" ASC`,
      ),
      pool.query(
        `SELECT "Key", "Value"
         FROM public."bsd_Key_Value"
         ORDER BY "Key" ASC`,
      ),
    ]);

    res.json({
      data: {
        parameters: paramsRes.rows,
        keyValues: kvRes.rows,
      },
    });
  } catch (err) {
    sendServerError(res, err, 'Không thể tải cấu hình hệ thống.');
  }
});

adminRouter.put('/settings/parameter/:id', async (req: AuthenticatedRequest, res) => {
  try {
    const pool = await requirePgPool(res);
    if (!pool) return;

    const id = String(req.params.id);
    if (!validateUuidParam(id, res, 'ID tham số')) return;

    const body = asObject(req.body);
    const actorId = toSafeUuid(req.user?.userId || ZERO_UUID);
    const updates: string[] = ['"LastModifiedOnDate" = NOW()', '"LastModifiedByUserId" = $2'];
    const params: unknown[] = [id, actorId];

    const value = pickValue(body, 'Value', 'value');
    const description = pickValue(body, 'Description', 'description');
    const groupCode = pickValue(body, 'GroupCode', 'groupCode');

    if (value !== undefined) {
      params.push(value === null ? null : String(value));
      updates.push(`"Value" = $${params.length}`);
    }
    if (description !== undefined) {
      params.push(description === null ? null : String(description));
      updates.push(`"Description" = $${params.length}`);
    }
    if (groupCode !== undefined) {
      params.push(groupCode === null ? null : String(groupCode));
      updates.push(`"GroupCode" = $${params.length}`);
    }

    const result = await pool.query(
      `UPDATE public."bsd_Parameter"
       SET ${updates.join(', ')}
       WHERE "Id" = $1
       RETURNING "Id", "Name", "Description", "Value", "IsSystem", "GroupCode",
                 "CreatedOnDate", "LastModifiedOnDate"`,
      params,
    );

    if (result.rows.length === 0) {
      res.status(404).json({ message: 'Không tìm thấy tham số hệ thống.' });
      return;
    }

    res.json({
      data: result.rows[0],
      message: 'Cập nhật tham số hệ thống thành công.',
    });
  } catch (err) {
    sendServerError(res, err, 'Không thể cập nhật tham số hệ thống.');
  }
});

adminRouter.put('/settings/key-value/:id', async (req, res) => {
  try {
    const pool = await requirePgPool(res);
    if (!pool) return;

    let key = '';
    try {
      key = decodeURIComponent(String(req.params.id)).trim();
    } catch {
      res.status(400).json({ message: 'Khóa cấu hình (Key) không hợp lệ.' });
      return;
    }
    if (!key) {
      res.status(400).json({ message: 'Khóa cấu hình (Key) không hợp lệ.' });
      return;
    }

    const body = asObject(req.body);
    const rawValue = pickValue(body, 'Value', 'value');
    const value = rawValue === undefined || rawValue === null ? null : String(rawValue);

    const result = await pool.query(
      `INSERT INTO public."bsd_Key_Value" ("Key", "Value")
       VALUES ($1, $2)
       ON CONFLICT ("Key") DO UPDATE SET "Value" = EXCLUDED."Value"
       RETURNING "Key", "Value"`,
      [key, value],
    );

    res.json({
      data: result.rows[0],
      message: 'Cập nhật cấu hình key-value thành công.',
    });
  } catch (err) {
    sendServerError(res, err, 'Không thể cập nhật cấu hình key-value.');
  }
});

// ==================== UPLOAD JOBS (gis_ResourceUploadJob) ====================

type UploadJobStatus = 'COMPLETED' | 'PROCESSING' | 'PENDING' | 'FAILED';

interface UploadJobStage {
  Name?: string;
  Status?: number;
  Error?: string | null;
}

interface PgUploadJobRow {
  UploadId: string;
  ProjectId: string;
  ProjectName: string | null;
  ResourceId: string | null;
  FileName: string | null;
  Extension: string | null;
  ResourceType: string | null;
  TotalSize: string | number;
  LocalPath: string | null;
  Prefix: string | null;
  CentralMeridian: string | null;
  UploadedByUserId: string;
  UploadedByUserName: string | null;
  UploadedByIp: string | null;
  Phase: number;
  Error: string | null;
  Stages: UploadJobStage[] | null;
  CreatedAt: Date | string;
  CompletedAt: Date | string | null;
  UpdatedAt: Date | string | null;
  CreatedByUser: string | null;
  Source: string;
}

function mapUploadJobPhase(phase: number): UploadJobStatus {
  if (phase === 3) return 'COMPLETED';
  if (phase === 1 || phase === 2) return 'PROCESSING';
  if (phase >= 4) return 'FAILED';
  return 'PENDING';
}

function extractStageProgress(phase: number, stages: UploadJobStage[] | null): { progress: number; stage?: string } {
  const list = Array.isArray(stages) ? stages : [];
  if (phase === 3) {
    const lastStage = list[list.length - 1]?.Name;
    return { progress: 100, stage: lastStage ?? 'Completed' };
  }
  if (list.length === 0) {
    return { progress: 0, stage: phase === 0 ? 'Pending' : undefined };
  }
  const completedCount = list.filter((s) => s.Status === 2).length;
  const activeStage =
    list.find((s) => s.Status === 1) ??
    list.find((s) => s.Status === 3) ??
    list.find((s) => s.Status === 0) ??
    list[list.length - 1];
  const progress = Math.round((completedCount / list.length) * 100);
  return { progress, stage: activeStage?.Name };
}

adminRouter.get('/upload-jobs', async (req, res) => {
  try {
    const pool = await requirePgPool(res);
    if (!pool) return;

    const { pageSize, offset, search } = parsePagination(req.query as Record<string, unknown>, 15);
    const statusFilter = String(req.query.status ?? '').trim().toUpperCase();

    const conditions: string[] = [];
    const params: unknown[] = [];

    if (search) {
      params.push(`%${search}%`);
      const idx = params.length;
      conditions.push(
        `(COALESCE("FileName", '') ILIKE $${idx} OR COALESCE("ProjectName", '') ILIKE $${idx} OR COALESCE("ResourceType", '') ILIKE $${idx} OR COALESCE("UploadedByUserName", '') ILIKE $${idx} OR COALESCE("CreatedByUser", '') ILIKE $${idx} OR COALESCE("Extension", '') ILIKE $${idx} OR COALESCE("Error", '') ILIKE $${idx} OR COALESCE("Source", '') ILIKE $${idx})`,
      );
    }

    if (statusFilter && statusFilter !== 'ALL') {
      if (statusFilter === 'COMPLETED') {
        conditions.push(`"Phase" = 3`);
      } else if (statusFilter === 'PROCESSING') {
        conditions.push(`"Phase" IN (1, 2)`);
      } else if (statusFilter === 'PENDING') {
        conditions.push(`"Phase" = 0`);
      } else if (statusFilter === 'FAILED') {
        conditions.push(`"Phase" >= 4`);
      }
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const listParams = [...params, pageSize, offset];

    const [summaryRes, countRes, dataRes] = await Promise.all([
      pool.query<{
        total: number;
        completed: number;
        processing: number;
        pending: number;
        failed: number;
      }>(
        `SELECT
           COUNT(*)::int AS total,
           COUNT(*) FILTER (WHERE "Phase" = 3)::int AS completed,
           COUNT(*) FILTER (WHERE "Phase" IN (1, 2))::int AS processing,
           COUNT(*) FILTER (WHERE "Phase" = 0)::int AS pending,
           COUNT(*) FILTER (WHERE "Phase" >= 4)::int AS failed
         FROM public."gis_ResourceUploadJob"`,
      ),
      pool.query<{ total: number }>(
        `SELECT COUNT(*)::int AS total FROM public."gis_ResourceUploadJob" ${whereClause}`,
        params,
      ),
      pool.query<PgUploadJobRow>(
        `SELECT "UploadId", "ProjectId", "ProjectName", "ResourceId", "FileName",
                "Extension", "ResourceType", "TotalSize", "LocalPath", "Prefix",
                "CentralMeridian", "UploadedByUserId", "UploadedByUserName",
                "UploadedByIp", "Phase", "Error", "Stages", "CreatedAt",
                "CompletedAt", "UpdatedAt", "CreatedByUser", "Source"
         FROM public."gis_ResourceUploadJob"
         ${whereClause}
         ORDER BY "CreatedAt" DESC
         LIMIT $${listParams.length - 1} OFFSET $${listParams.length}`,
        listParams,
      ),
    ]);

    const rows = dataRes.rows.map((row) => {
      const status = mapUploadJobPhase(row.Phase);
      const { progress, stage } = extractStageProgress(row.Phase, row.Stages);
      const fileSize = Number(row.TotalSize);
      return {
        id: row.UploadId,
        UploadId: row.UploadId,
        projectId: row.ProjectId,
        projectName: row.ProjectName ?? undefined,
        resourceId: row.ResourceId ?? undefined,
        fileName: row.FileName ?? (row.Source === 'TRANSFER' ? `Transfer (${row.ResourceType ?? 'GIS'})` : 'Tệp không tên'),
        fileSize: Number.isFinite(fileSize) ? fileSize : 0,
        fileType: row.Extension ?? undefined,
        resourceType: row.ResourceType ?? undefined,
        prefix: row.Prefix ?? undefined,
        centralMeridian: row.CentralMeridian ?? undefined,
        status,
        phase: row.Phase,
        progress,
        stage,
        stages: row.Stages ?? [],
        errorMessage: row.Error ?? undefined,
        userName: row.UploadedByUserName ?? row.CreatedByUser ?? undefined,
        source: row.Source,
        createdOnDate: row.CreatedAt,
        updatedOnDate: row.UpdatedAt ?? row.CompletedAt ?? undefined,
        completedAt: row.CompletedAt ?? undefined,
      };
    });

    const summaryRow = summaryRes.rows[0] ?? {
      total: 0,
      completed: 0,
      processing: 0,
      pending: 0,
      failed: 0,
    };

    res.json({
      data: rows,
      total: countRes.rows[0]?.total ?? 0,
      summary: summaryRow,
    });
  } catch (err) {
    sendServerError(res, err, 'Không thể tải danh sách tiến trình tải lên.');
  }
});
