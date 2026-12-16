import { Router, type Response } from 'express';
import multer from 'multer';
import fs from 'node:fs';
import path from 'node:path';
import { v4 as uuid } from 'uuid';
import * as XLSX from 'xlsx';
import { env } from '../../config/env.js';
import { CADASTRAL_LAYERS_63 } from '../../config/cadastralLayers.js';
import { db, hashPassword } from '../../infrastructure/jsonDatabase.js';
import { checkPgReady, pgPool } from '../../infrastructure/pgPool.js';
import {
  broadcastFeatureEvent,
  isFeatureLockedByOther,
  releaseFeatureLock,
} from '../../infrastructure/realtimeHub.js';
import {
  DEFAULT_MAP_CENTER,
  DEFAULT_PROJECT_THUMBNAIL,
  applyResourcesToProject,
  isUuid,
  mapModalitiesToPg,
  mapPgFeatureRow,
  mapPgParcelOwnerRow,
  mapPgProjectRow,
  mapPgShareLinkRow,
  parseOptionalNumber,
  toFiniteNumber,
  toPgDrawingGeometry,
  toSafeUuid,
  type PgDrawingFeatureRow,
  type PgParcelOwnerRow,
  type PgProjectRow,
  type PgResourceRow,
  type PgShareLinkRow,
} from '../../infrastructure/pgMappers.js';
import { authService } from '../../application/authService.js';
import { requireAuth, type AuthenticatedRequest } from '../middleware/authMiddleware.js';
import type {
  CadLayer,
  CadastralFeature,
  GcpPoint,
  MeshLayer,
  OrthoLayer,
  ParcelOwner,
  PointcloudLayer,
  Project,
  ShareLink,
  Vr360Pin,
} from '../../domain/entities.js';

const upload = multer({
  dest: env.UPLOADS_DIR,
  limits: { fileSize: 25 * 1024 * 1024 },
});

export const apiRouter = Router();

const PROJECT_LAYER_KEYS = [
  'orthoLayers',
  'cadLayers',
  'meshLayers',
  'pointcloudLayers',
  'gcps',
  'vr360Pins',
] as const;

type ProjectLayerKey = (typeof PROJECT_LAYER_KEYS)[number];

function isProjectLayerKey(value: string): value is ProjectLayerKey {
  return (PROJECT_LAYER_KEYS as readonly string[]).includes(value);
}

async function isPgAvailable(): Promise<boolean> {
  return Boolean(pgPool) && (await checkPgReady());
}

async function fetchPgProjectById(projectId: string): Promise<Project | null> {
  if (!pgPool || !isUuid(projectId)) return null;
  const projRes = await pgPool.query<PgProjectRow>(
    `SELECT "Id", "Name", "Address", "Avatar", "Background", "Description", "ProjectConfig",
            "IsShareLink", "ProjectType", "GroundControlPoints", "Thumbnail", "DefaultMapView",
            "CreatedOnDate", "Province"
     FROM public."gis_Project"
     WHERE "Id" = $1
     LIMIT 1`,
    [projectId],
  );
  const row = projRes.rows[0];
  if (!row) return null;

  const resRes = await pgPool.query<PgResourceRow>(
    `SELECT "Id", "FileName", "CentralMeridian", "Status", "ResultData", "ProjectId",
            "CreatedAt", "ResourceType", "ObjectHeight", "IsHiddenResource", "CapturedAt"
     FROM public."gis_Resource"
     WHERE "ProjectId" = $1
     ORDER BY "CreatedAt" DESC`,
    [projectId],
  );

  return applyResourcesToProject(mapPgProjectRow(row), resRes.rows);
}

async function fetchPgParcelOwners(projectId: string, q: string, limit: number | null = 200): Promise<ParcelOwner[]> {
  if (!pgPool) return [];
  const conditions: string[] = ['"IsDeleted" = false'];
  const params: unknown[] = [];

  if (projectId) {
    params.push(projectId);
    conditions.push(`"ProjectId" = $${params.length}`);
  }
  if (q) {
    params.push(`%${q}%`);
    const idx = params.length;
    conditions.push(
      `("OwnerName" ILIKE $${idx} OR COALESCE("CitizenId", '') ILIKE $${idx} OR COALESCE("Address", '') ILIKE $${idx} OR COALESCE("SheetNumber", '') ILIKE $${idx} OR COALESCE("ParcelNumber", '') ILIKE $${idx})`,
    );
  }

  const limitClause = limit != null && limit > 0 ? `LIMIT ${Math.floor(limit)}` : '';

  const sql = `
    SELECT "Id", "OwnerName", "CitizenId", "Address", "IsBoundarySigned", "Attachments",
           "ProjectId", "IsDeleted", "CreatedOnDate", "CreatedByUserId", "LastModifiedOnDate",
           "Coordinate", "Area", "CurrentDocumentType", "DetailedAddress", "DocumentArea",
           "LandUse1_Area", "LandUse1_GCN", "LandUse1_KK", "LandUse1_LegalArea",
           "LandUse1_IsSharedUse", "LandUse1_UsageTerm", "LandUseOrgin1",
           "LandUse2_Area", "LandUse2_GCN", "LandUse2_KK", "LandUse2_LegalArea",
           "LandUse2_IsSharedUse", "LandUse2_UsageTerm", "LandUseOrgin2",
           "LegalArea", "OwnerBirthYear", "OwnerCommuneCode", "OwnerDetailedAddress",
           "OwnerDocumentType", "OwnerGender", "OwnerIssueDate", "OwnerIssuePlace",
           "OwnerEthnicity", "OwnerNationality", "OwnerType", "ParcelAddress",
           "ParcelNumber", "PreviousArea", "PreviousParcelNumber", "PreviousSheetNumber",
           "SheetNumber", "TempParcelNumber", "BarCode", "CertificateRegistryDate",
           "CertificateRegistryNumber", "CertificateSigner", "SerialNumber",
           "HouseAddress", "HouseConstructionArea", "HouseFloorArea", "HouseFloorCount",
           "HouseGrade", "HouseStructure", "ConstructionYear", "CoOwners", "Properties"
    FROM public."gis_ParcelOwner"
    WHERE ${conditions.join(' AND ')}
    ORDER BY "CreatedOnDate" DESC
    ${limitClause}`;

  const result = await pgPool.query<PgParcelOwnerRow>(sql, params);
  return result.rows.map(mapPgParcelOwnerRow);
}

/**
 * Appends a new typed layer/GCP/VR360 item with a generated UUID to the given project array.
 */
function appendProjectLayer(project: Project, type: ProjectLayerKey, body: Record<string, unknown>) {
  const id = uuid();
  const nowIso = new Date().toISOString();
  const todayVi = new Date().toLocaleDateString('vi-VN');

  switch (type) {
    case 'orthoLayers': {
      const item: OrthoLayer = {
        ...body,
        id,
        name: String(body.name ?? 'Lớp ảnh trực giao mới'),
        date: String(body.date ?? todayVi),
        tileUrl: String(body.tileUrl ?? ''),
        visible: body.visible !== undefined ? Boolean(body.visible) : true,
        opacity: toFiniteNumber(body.opacity, 1),
      };
      project.orthoLayers.push(item);
      return item;
    }
    case 'cadLayers': {
      const rawFormat = String(body.format ?? 'DXF').toUpperCase();
      const format: CadLayer['format'] =
        rawFormat === 'DXF' || rawFormat === 'DGN' || rawFormat === 'DWG' || rawFormat === 'GEOJSON'
          ? rawFormat
          : 'DXF';
      const projectionMode: CadLayer['projectionMode'] =
        body.projectionMode === 'flat' || body.projectionMode === 'drape' ? body.projectionMode : 'drape';
      const item: CadLayer = {
        ...body,
        id,
        name: String(body.name ?? 'Lớp CAD mới'),
        date: String(body.date ?? todayVi),
        format,
        visible: body.visible !== undefined ? Boolean(body.visible) : true,
        heightOffset: toFiniteNumber(body.heightOffset, 0),
        projectionMode,
      };
      project.cadLayers.push(item);
      return item;
    }
    case 'meshLayers': {
      const item: MeshLayer = {
        ...body,
        id,
        name: String(body.name ?? 'Lớp 3D Mesh mới'),
        date: String(body.date ?? todayVi),
        tilesetUrl: String(body.tilesetUrl ?? ''),
        visible: body.visible !== undefined ? Boolean(body.visible) : true,
        elevationOffset: toFiniteNumber(body.elevationOffset, 0),
      };
      project.meshLayers.push(item);
      return item;
    }
    case 'pointcloudLayers': {
      const item: PointcloudLayer = {
        ...body,
        id,
        name: String(body.name ?? 'Lớp Pointcloud mới'),
        date: String(body.date ?? todayVi),
        tilesetUrl: String(body.tilesetUrl ?? ''),
        visible: body.visible !== undefined ? Boolean(body.visible) : true,
        pointCount: toFiniteNumber(body.pointCount, 0),
      };
      project.pointcloudLayers.push(item);
      return item;
    }
    case 'gcps': {
      const item: GcpPoint = {
        ...body,
        id,
        groupName: String(body.groupName ?? 'Nhóm GCP'),
        name: String(body.name ?? 'GCP mới'),
        meridian: String(body.meridian ?? project.meridian ?? '105-0'),
        x: toFiniteNumber(body.x, 0),
        y: toFiniteNumber(body.y, 0),
        z: toFiniteNumber(body.z, 0),
        createdAt: String(body.createdAt ?? nowIso),
      };
      project.gcps.push(item);
      return item;
    }
    case 'vr360Pins': {
      const item: Vr360Pin = {
        ...body,
        id,
        title: String(body.title ?? 'Điểm VR360 mới'),
        lat: toFiniteNumber(body.lat, project.center.lat),
        lng: toFiniteNumber(body.lng, project.center.lng),
        panoramaUrl: String(body.panoramaUrl ?? ''),
        capturedAt: String(body.capturedAt ?? nowIso),
      };
      project.vr360Pins.push(item);
      return item;
    }
  }
}

interface ResolvedShareLink {
  link: ShareLink;
  plainPassword?: string;
}

async function resolveActiveShareLink(token: string, res: Response): Promise<ResolvedShareLink | null> {
  if ((await isPgAvailable()) && pgPool) {
    const result = await pgPool.query<PgShareLinkRow>(
      `SELECT "Id", "Name", "Token", "PlainTextPsw", "PasswordHash", "StartDate",
              "IsRevoked", "EndDate", "ProjectId", "CreatedOnDate", "DefaultMapView", "ShareScope"
       FROM public."gis_ShareLink"
       WHERE "Token" = $1 AND "IsRevoked" = false
       LIMIT 1`,
      [token],
    );
    const row = result.rows[0];
    if (row) {
      const link = mapPgShareLinkRow(row);
      if (link.expiresAt && new Date(link.expiresAt).getTime() < Date.now()) {
        res.status(410).json({ message: 'Liên kết chia sẻ đã hết hạn.' });
        return null;
      }
      return { link, plainPassword: row.PlainTextPsw ?? undefined };
    }
  }

  const link = db.get().shareLinks.find((s) => s.token === token && s.active);
  if (!link) {
    res.status(404).json({ message: 'Liên kết chia sẻ không tồn tại hoặc đã bị thu hồi.' });
    return null;
  }
  if (link.expiresAt && new Date(link.expiresAt).getTime() < Date.now()) {
    res.status(410).json({ message: 'Liên kết chia sẻ đã hết hạn.' });
    return null;
  }
  return { link };
}

function validateSharePassword(resolved: ResolvedShareLink, rawPassword: unknown): boolean {
  const { link, plainPassword } = resolved;
  if (!link.passwordProtected && !link.passwordHash && !plainPassword) {
    return true;
  }
  if (rawPassword === undefined || rawPassword === null || String(rawPassword) === '') {
    return false;
  }
  const input = String(rawPassword);
  if (plainPassword && plainPassword === input) {
    return true;
  }
  if (link.passwordHash) {
    const hashed = hashPassword(input);
    return link.passwordHash === input || link.passwordHash.toLowerCase() === hashed.toLowerCase();
  }
  return false;
}

function sendServerError(res: Response, err: unknown, fallbackMessage: string) {
  console.error('[API Error]', err);
  res.status(500).json({ message: fallbackMessage });
}

// ==================== AUTHENTICATION ====================
apiRouter.get('/authentication/captcha', (_req, res) => {
  res.json(authService.createCaptcha());
});

apiRouter.post('/authentication/login', async (req, res) => {
  try {
    const { username, password, captchaId, captchaCode } = req.body ?? {};
    const result = await authService.login(
      String(username ?? ''),
      String(password ?? ''),
      String(captchaId ?? ''),
      String(captchaCode ?? ''),
    );
    res.json(result);
  } catch (err) {
    res.status(400).json({ message: err instanceof Error ? err.message : 'Đăng nhập thất bại.' });
  }
});

apiRouter.post('/authentication/register', (req, res) => {
  try {
    const { username, password, fullName, email } = req.body ?? {};
    const user = authService.register(
      String(username ?? ''),
      String(password ?? ''),
      String(fullName ?? ''),
      String(email ?? ''),
    );
    res.status(201).json(user);
  } catch (err) {
    res.status(400).json({ message: err instanceof Error ? err.message : 'Đăng ký thất bại.' });
  }
});

apiRouter.get('/authentication/me', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const user = await authService.getUserById(req.user!.userId);
    if (!user) {
      res.status(404).json({ message: 'Không tìm thấy người dùng.' });
      return;
    }
    res.json(user);
  } catch (err) {
    sendServerError(res, err, 'Không thể lấy thông tin người dùng.');
  }
});

apiRouter.post('/authentication/change-password', requireAuth, (req: AuthenticatedRequest, res) => {
  try {
    const { oldPassword, newPassword } = req.body ?? {};
    res.json(authService.changePassword(req.user!.userId, String(oldPassword ?? ''), String(newPassword ?? '')));
  } catch (err) {
    res.status(400).json({ message: err instanceof Error ? err.message : 'Đổi mật khẩu thất bại.' });
  }
});

// ==================== CADASTRAL 63 LAYERS ====================
apiRouter.get('/cadastral-layers', (_req, res) => {
  res.json({ items: CADASTRAL_LAYERS_63 });
});

// ==================== PROJECTS ====================
apiRouter.get('/projects', requireAuth, async (req, res) => {
  try {
    const q = String(req.query.q ?? '').trim();
    const modality = String(req.query.modality ?? '').trim();

    if ((await isPgAvailable()) && pgPool) {
      const conditions: string[] = [];
      const params: unknown[] = [];

      if (q) {
        params.push(`%${q}%`);
        const idx = params.length;
        conditions.push(`("Name" ILIKE $${idx} OR COALESCE("Description", '') ILIKE $${idx})`);
      }

      if (modality && modality !== 'ALL') {
        if (modality === 'VR360') {
          params.push(['VR 360', 'VR360']);
          conditions.push(`"ProjectType" && $${params.length}::text[]`);
        } else if (modality === 'Pointcloud') {
          params.push(['PC', 'Pointcloud', 'POINTCLOUD', 'POINT_CLOUD']);
          const idx = params.length;
          conditions.push(
            `("ProjectType" && $${idx}::text[] OR EXISTS (SELECT 1 FROM public."gis_Resource" r WHERE r."ProjectId" = p."Id" AND UPPER(COALESCE(r."ResourceType", '')) IN ('PC', 'POINTCLOUD')))`,
          );
        } else {
          params.push([modality]);
          conditions.push(`"ProjectType" && $${params.length}::text[]`);
        }
      }

      const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
      const result = await pgPool.query<PgProjectRow>(
        `SELECT p."Id", p."Name", p."Address", p."Avatar", p."Background", p."Description",
                p."ProjectConfig", p."IsShareLink", p."ProjectType", p."GroundControlPoints",
                p."Thumbnail", p."DefaultMapView", p."CreatedOnDate", p."Province"
         FROM public."gis_Project" p
         ${whereClause}
         ORDER BY p."CreatedOnDate" DESC
         LIMIT 50`,
        params,
      );

      const items = result.rows.map(mapPgProjectRow);
      res.json({ items, total: items.length });
      return;
    }

    const qLower = q.toLowerCase();
    let items = [...db.get().projects];

    if (qLower) {
      items = items.filter(
        (p) =>
          p.name.toLowerCase().includes(qLower) ||
          p.description.toLowerCase().includes(qLower) ||
          p.tags.some((t) => t.toLowerCase().includes(qLower)),
      );
    }
    if (modality && modality !== 'ALL') {
      items = items.filter((p) => p.modalities.includes(modality as Project['modalities'][number]));
    }

    res.json({ items, total: items.length });
  } catch (err) {
    sendServerError(res, err, 'Không thể tải danh sách dự án.');
  }
});

apiRouter.get('/projects/:projectId', requireAuth, async (req, res) => {
  try {
    const projectId = String(req.params.projectId);

    if ((await isPgAvailable()) && isUuid(projectId)) {
      const pgProject = await fetchPgProjectById(projectId);
      if (pgProject) {
        res.json(pgProject);
        return;
      }
    }

    const project = db.get().projects.find((p) => p.id === projectId);
    if (!project) {
      res.status(404).json({ message: 'Không tìm thấy dự án.' });
      return;
    }
    res.json(project);
  } catch (err) {
    sendServerError(res, err, 'Không thể tải thông tin dự án.');
  }
});

apiRouter.post('/projects', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const body = req.body ?? {};
    const project: Project = {
      id: uuid(),
      name: String(body.name ?? 'Dự án mới'),
      description: String(body.description ?? ''),
      tags: Array.isArray(body.tags) ? body.tags.map(String).filter(Boolean) : [],
      modalities:
        Array.isArray(body.modalities) && body.modalities.length > 0
          ? body.modalities
          : ['2D', '3D', 'Pointcloud', 'VR360'],
      thumbnailUrl: String(body.thumbnailUrl ?? DEFAULT_PROJECT_THUMBNAIL),
      center: body.center ?? { ...DEFAULT_MAP_CENTER },
      meridian: String(body.meridian ?? '105-0'),
      shareEnabled: true,
      orthoLayers: [],
      cadLayers: [],
      meshLayers: [],
      pointcloudLayers: [],
      gcps: [],
      vr360Pins: [],
      createdAt: new Date().toISOString(),
      createdBy: req.user?.fullName ?? 'System',
    };

    if ((await isPgAvailable()) && pgPool) {
      const defaultMapView = {
        zoom: project.center.zoom,
        Location: { Alt: 0, Lat: project.center.lat, Lon: project.center.lng },
      };
      const projectConfig = {
        meridian: project.meridian,
        tags: project.tags,
        createdBy: project.createdBy,
      };
      await pgPool.query(
        `INSERT INTO public."gis_Project" (
           "Id", "Name", "Status", "CreatedOnDate", "Description", "ProjectConfig",
           "IsShareLink", "ProjectType", "WaterHeight", "OffsetHeight", "Thumbnail",
           "DefaultMapView", "IsDownload", "Province"
         ) VALUES ($1, $2, 1, $3, $4, $5::jsonb, $6, $7::text[], 0.0, 0.0, $8, $9::jsonb, false, $10)`,
        [
          project.id,
          project.name,
          new Date(project.createdAt),
          project.description,
          JSON.stringify(projectConfig),
          project.shareEnabled,
          mapModalitiesToPg(project.modalities),
          project.thumbnailUrl,
          JSON.stringify(defaultMapView),
          project.tags[0] ?? null,
        ],
      );
      res.status(201).json(project);
      return;
    }

    db.get().projects.unshift(project);
    db.save();
    res.status(201).json(project);
  } catch (err) {
    sendServerError(res, err, 'Không thể tạo dự án mới.');
  }
});

apiRouter.patch('/projects/:projectId', requireAuth, async (req, res) => {
  try {
    const projectId = String(req.params.projectId);
    const body = req.body ?? {};

    if ((await isPgAvailable()) && pgPool && isUuid(projectId)) {
      const existing = await fetchPgProjectById(projectId);
      if (existing) {
        const merged: Project = { ...existing, ...body, id: existing.id };
        const defaultMapView = {
          zoom: merged.center.zoom,
          Location: { Alt: 0, Lat: merged.center.lat, Lon: merged.center.lng },
        };
        await pgPool.query(
          `UPDATE public."gis_Project"
           SET "Name" = $2, "Description" = $3, "IsShareLink" = $4,
               "Thumbnail" = $5, "DefaultMapView" = $6::jsonb, "ProjectType" = $7::text[]
           WHERE "Id" = $1`,
          [
            projectId,
            merged.name,
            merged.description,
            merged.shareEnabled,
            merged.thumbnailUrl,
            JSON.stringify(defaultMapView),
            mapModalitiesToPg(merged.modalities),
          ],
        );
        res.json(merged);
        return;
      }
    }

    const project = db.get().projects.find((p) => p.id === projectId);
    if (!project) {
      res.status(404).json({ message: 'Không tìm thấy dự án.' });
      return;
    }
    Object.assign(project, body);
    db.save();
    res.json(project);
  } catch (err) {
    sendServerError(res, err, 'Không thể cập nhật dự án.');
  }
});

apiRouter.delete('/projects/:projectId', requireAuth, async (req, res) => {
  try {
    const projectId = String(req.params.projectId);

    if ((await isPgAvailable()) && pgPool && isUuid(projectId)) {
      const result = await pgPool.query(`DELETE FROM public."gis_Project" WHERE "Id" = $1`, [projectId]);
      if ((result.rowCount ?? 0) > 0) {
        res.json({ success: true });
        return;
      }
    }

    const store = db.get();
    const idx = store.projects.findIndex((p) => p.id === projectId);
    if (idx === -1) {
      res.status(404).json({ message: 'Không tìm thấy dự án.' });
      return;
    }
    store.projects.splice(idx, 1);
    db.save();
    res.json({ success: true });
  } catch (err) {
    sendServerError(res, err, 'Không thể xóa dự án.');
  }
});

apiRouter.post('/projects/:projectId/layers/:type', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const layerType = String(req.params.type);
    const projectId = String(req.params.projectId);
    if (!isProjectLayerKey(layerType)) {
      res.status(400).json({ message: 'Loại lớp dữ liệu không hợp lệ.' });
      return;
    }

    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;

    if ((await isPgAvailable()) && pgPool && isUuid(projectId)) {
      const project = await fetchPgProjectById(projectId);
      if (project) {
        const item = appendProjectLayer(project, layerType, body);

        if (layerType === 'gcps') {
          await pgPool.query(
            `UPDATE public."gis_Project" SET "GroundControlPoints" = $2::jsonb WHERE "Id" = $1`,
            [projectId, JSON.stringify(project.gcps)],
          );
        } else {
          const resourceTypeMap: Record<Exclude<ProjectLayerKey, 'gcps'>, string> = {
            orthoLayers: 'TRUC_GIAO',
            cadLayers: String((item as CadLayer).format ?? 'DXF'),
            meshLayers: '3D_MESH',
            pointcloudLayers: 'PC',
            vr360Pins: 'VR360',
          };
          const resourceType = resourceTypeMap[layerType];
          const resultData: Record<string, unknown> = { Status: 'FINISHED' };
          let fileName = '';
          let objectHeight = 0;

          if (layerType === 'orthoLayers') {
            const ortho = item as OrthoLayer;
            fileName = ortho.name;
            resultData.PathSegment = ortho.tileUrl;
            resultData.Opacity = ortho.opacity;
          } else if (layerType === 'cadLayers') {
            const cad = item as CadLayer;
            fileName = cad.name;
            objectHeight = cad.heightOffset ?? 0;
            resultData.projectionMode = cad.projectionMode ?? 'drape';
          } else if (layerType === 'meshLayers') {
            const mesh = item as MeshLayer;
            fileName = mesh.name;
            objectHeight = mesh.elevationOffset;
            resultData.PathSegment = mesh.tilesetUrl;
          } else if (layerType === 'pointcloudLayers') {
            const pc = item as PointcloudLayer;
            fileName = pc.name;
            resultData.PathSegment = pc.tilesetUrl;
            resultData.PointCount = pc.pointCount;
          } else if (layerType === 'vr360Pins') {
            const pin = item as Vr360Pin;
            fileName = pin.title;
            resultData.PathSegment = pin.panoramaUrl;
            resultData.GPSInfo = { latitude: pin.lat, longitude: pin.lng };
          }

          await pgPool.query(
            `INSERT INTO public."gis_Resource" (
               "Id", "FileName", "CentralMeridian", "Status", "ResultData", "ProjectId",
               "CreatedAt", "ResourceType", "Storage", "ObjectHeight", "IsAllowEditable",
               "IsHiddenResource", "CreatedByUser", "ObjectEast", "ObjectNorth", "CapturedAt"
             ) VALUES ($1, $2, $3, 4, $4, $5, NOW(), $6, 0.0, $7, false, false, $8, 0.0, 0.0, NOW())`,
            [
              item.id,
              fileName,
              project.meridian,
              JSON.stringify(resultData),
              projectId,
              resourceType,
              objectHeight,
              req.user?.fullName ?? 'System',
            ],
          );
        }

        res.status(201).json(item);
        return;
      }
    }

    const project = db.get().projects.find((p) => p.id === projectId);
    if (!project) {
      res.status(404).json({ message: 'Không tìm thấy dự án.' });
      return;
    }

    const item = appendProjectLayer(project, layerType, body);
    db.save();
    res.status(201).json(item);
  } catch (err) {
    sendServerError(res, err, 'Không thể thêm lớp dữ liệu.');
  }
});

apiRouter.delete('/projects/:projectId/layers/:type/:layerId', requireAuth, async (req, res) => {
  try {
    const layerType = String(req.params.type);
    const projectId = String(req.params.projectId);
    const layerId = String(req.params.layerId);
    if (!isProjectLayerKey(layerType)) {
      res.status(400).json({ message: 'Loại lớp dữ liệu không hợp lệ.' });
      return;
    }

    if ((await isPgAvailable()) && pgPool && isUuid(projectId)) {
      if (layerType === 'gcps') {
        const project = await fetchPgProjectById(projectId);
        if (project) {
          const nextGcps = project.gcps.filter((g) => g.id !== layerId);
          if (nextGcps.length !== project.gcps.length) {
            await pgPool.query(
              `UPDATE public."gis_Project" SET "GroundControlPoints" = $2::jsonb WHERE "Id" = $1`,
              [projectId, JSON.stringify(nextGcps)],
            );
            res.json({ success: true });
            return;
          }
        }
      } else if (isUuid(layerId)) {
        const result = await pgPool.query(
          `DELETE FROM public."gis_Resource" WHERE "Id" = $1 AND "ProjectId" = $2`,
          [layerId, projectId],
        );
        if ((result.rowCount ?? 0) > 0) {
          res.json({ success: true });
          return;
        }
      }
    }

    const project = db.get().projects.find((p) => p.id === projectId);
    if (!project) {
      res.status(404).json({ message: 'Không tìm thấy dự án.' });
      return;
    }

    const items: Array<{ id: string }> = project[layerType];
    const idx = items.findIndex((item) => item.id === layerId);
    if (idx === -1) {
      res.status(404).json({ message: 'Không tìm thấy lớp dữ liệu.' });
      return;
    }
    items.splice(idx, 1);
    db.save();
    res.json({ success: true });
  } catch (err) {
    sendServerError(res, err, 'Không thể xóa lớp dữ liệu.');
  }
});

// ==================== CADASTRAL FEATURES (63-LAYER EDITOR) ====================
apiRouter.get('/projects/:projectId/features', requireAuth, async (req, res) => {
  try {
    const projectId = String(req.params.projectId);

    if ((await isPgAvailable()) && pgPool && isUuid(projectId)) {
      const result = await pgPool.query<PgDrawingFeatureRow>(
        `SELECT "Id", "ProjectId", "Name", "Geometry", "Properties", "CreatedOnDate",
                "CreatedByUserId", "LastModifiedOnDate", "LastModifiedByUserId", "ViewType", "LayerId"
         FROM public."gis_DrawingFeature"
         WHERE "ProjectId" = $1
         ORDER BY "CreatedOnDate" ASC
         LIMIT 500`,
        [projectId],
      );
      const items = result.rows.map(mapPgFeatureRow);
      res.json({ items, total: items.length });
      return;
    }

    const items = db.get().features.filter((f) => f.projectId === projectId);
    res.json({ items, total: items.length });
  } catch (err) {
    sendServerError(res, err, 'Không thể tải danh sách đối tượng bản vẽ.');
  }
});

apiRouter.post('/projects/:projectId/features', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const projectId = String(req.params.projectId);
    const now = new Date().toISOString();
    const body = req.body ?? {};
    const feature: CadastralFeature = {
      id: uuid(),
      projectId,
      layerId: Number(body.layerId ?? 10),
      groupName: String(body.groupName ?? `Nhóm ${Math.floor(Math.random() * 900 + 100)}`),
      geometryType: body.geometryType ?? 'Polygon',
      coordinates: body.coordinates ?? [],
      source: body.source ?? 'drawn',
      properties: body.properties ?? {},
      createdBy: req.user?.fullName ?? 'User',
      createdAt: now,
      updatedAt: now,
    };

    if ((await isPgAvailable()) && pgPool && isUuid(projectId)) {
      const pgGeometry = toPgDrawingGeometry(feature.geometryType, feature.coordinates);
      const pgProperties = {
        ...feature.properties,
        source: feature.source,
        createdBy: feature.createdBy,
      };
      const userUuid = toSafeUuid(req.user?.userId);
      const result = await pgPool.query<PgDrawingFeatureRow>(
        `INSERT INTO public."gis_DrawingFeature" (
           "Id", "ProjectId", "Name", "Geometry", "Properties",
           "CreatedOnDate", "CreatedByUserId", "LastModifiedOnDate", "LastModifiedByUserId",
           "ViewType", "LayerId"
         ) VALUES ($1, $2, $3, $4::jsonb, $5::jsonb, $6, $7, $8, $9, '2D', $10)
         RETURNING *`,
        [
          feature.id,
          projectId,
          feature.groupName,
          JSON.stringify(pgGeometry),
          JSON.stringify(pgProperties),
          new Date(now),
          userUuid,
          new Date(now),
          userUuid,
          feature.layerId,
        ],
      );
      const created = result.rows[0] ? mapPgFeatureRow(result.rows[0]) : feature;
      broadcastFeatureEvent(projectId, 'feature:created', created);
      res.status(201).json(created);
      return;
    }

    db.get().features.push(feature);
    db.save();
    broadcastFeatureEvent(projectId, 'feature:created', feature);
    res.status(201).json(feature);
  } catch (err) {
    sendServerError(res, err, 'Không thể tạo đối tượng bản vẽ.');
  }
});

apiRouter.put('/projects/:projectId/features/:featureId', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const projectId = String(req.params.projectId);
    const featureId = String(req.params.featureId);
    const lock = isFeatureLockedByOther(projectId, featureId, req.user?.userId ?? '');
    if (lock) {
      res.status(423).json({
        message: `Đối tượng đang được chỉnh sửa bởi ${lock.fullName}`,
        lock,
      });
      return;
    }
    const body = req.body ?? {};
    const now = new Date().toISOString();

    if ((await isPgAvailable()) && pgPool && isUuid(projectId) && isUuid(featureId)) {
      const existingRes = await pgPool.query<PgDrawingFeatureRow>(
        `SELECT "Id", "ProjectId", "Name", "Geometry", "Properties", "CreatedOnDate",
                "CreatedByUserId", "LastModifiedOnDate", "LastModifiedByUserId", "ViewType", "LayerId"
         FROM public."gis_DrawingFeature"
         WHERE "Id" = $1 AND "ProjectId" = $2
         LIMIT 1`,
        [featureId, projectId],
      );
      const existingRow = existingRes.rows[0];
      if (!existingRow) {
        res.status(404).json({ message: 'Không tìm thấy đối tượng.' });
        return;
      }

      const existing = mapPgFeatureRow(existingRow);
      const merged: CadastralFeature = {
        ...existing,
        ...body,
        id: existing.id,
        projectId: existing.projectId,
        properties: body.properties ? { ...existing.properties, ...body.properties } : existing.properties,
        updatedAt: now,
      };
      const pgGeometry = toPgDrawingGeometry(merged.geometryType, merged.coordinates);
      const pgProperties = {
        ...merged.properties,
        source: merged.source,
        createdBy: merged.createdBy,
      };

      const updateRes = await pgPool.query<PgDrawingFeatureRow>(
        `UPDATE public."gis_DrawingFeature"
         SET "Name" = $3,
             "Geometry" = $4::jsonb,
             "Properties" = $5::jsonb,
             "LastModifiedOnDate" = $6,
             "LastModifiedByUserId" = $7,
             "LayerId" = $8
         WHERE "Id" = $1 AND "ProjectId" = $2
         RETURNING *`,
        [
          featureId,
          projectId,
          merged.groupName,
          JSON.stringify(pgGeometry),
          JSON.stringify(pgProperties),
          new Date(now),
          toSafeUuid(req.user?.userId),
          toFiniteNumber(merged.layerId, existing.layerId),
        ],
      );

      const updated = updateRes.rows[0] ? mapPgFeatureRow(updateRes.rows[0]) : merged;
      broadcastFeatureEvent(projectId, 'feature:updated', updated);
      res.json(updated);
      return;
    }

    const feat = db.get().features.find((f) => f.id === featureId && f.projectId === projectId);
    if (!feat) {
      res.status(404).json({ message: 'Không tìm thấy đối tượng.' });
      return;
    }
    Object.assign(feat, body, { updatedAt: now });
    db.save();
    broadcastFeatureEvent(projectId, 'feature:updated', feat);
    res.json(feat);
  } catch (err) {
    sendServerError(res, err, 'Không thể cập nhật đối tượng bản vẽ.');
  }
});

apiRouter.delete('/projects/:projectId/features/:featureId', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const projectId = String(req.params.projectId);
    const featureId = String(req.params.featureId);
    const lock = isFeatureLockedByOther(projectId, featureId, req.user?.userId ?? '');
    if (lock) {
      res.status(423).json({
        message: `Đối tượng đang được chỉnh sửa bởi ${lock.fullName}`,
        lock,
      });
      return;
    }

    if ((await isPgAvailable()) && pgPool && isUuid(projectId) && isUuid(featureId)) {
      const result = await pgPool.query(
        `DELETE FROM public."gis_DrawingFeature" WHERE "Id" = $1 AND "ProjectId" = $2`,
        [featureId, projectId],
      );
      if ((result.rowCount ?? 0) === 0) {
        res.status(404).json({ message: 'Không tìm thấy đối tượng.' });
        return;
      }
      releaseFeatureLock(projectId, featureId);
      broadcastFeatureEvent(projectId, 'feature:deleted', { id: featureId, featureId, projectId });
      res.json({ success: true });
      return;
    }

    const store = db.get();
    const idx = store.features.findIndex((f) => f.id === featureId && f.projectId === projectId);
    if (idx === -1) {
      res.status(404).json({ message: 'Không tìm thấy đối tượng.' });
      return;
    }
    store.features.splice(idx, 1);
    db.save();
    releaseFeatureLock(projectId, featureId);
    broadcastFeatureEvent(projectId, 'feature:deleted', { id: featureId, featureId, projectId });
    res.json({ success: true });
  } catch (err) {
    sendServerError(res, err, 'Không thể xóa đối tượng bản vẽ.');
  }
});

apiRouter.delete('/projects/:projectId/features', requireAuth, async (req, res) => {
  try {
    const projectId = String(req.params.projectId);

    if ((await isPgAvailable()) && pgPool && isUuid(projectId)) {
      await pgPool.query(`DELETE FROM public."gis_DrawingFeature" WHERE "ProjectId" = $1`, [projectId]);
      res.json({ success: true });
      return;
    }

    const store = db.get();
    store.features = store.features.filter((f) => f.projectId !== projectId);
    db.save();
    res.json({ success: true });
  } catch (err) {
    sendServerError(res, err, 'Không thể xóa các đối tượng bản vẽ.');
  }
});

// ==================== PARCEL OWNERS (QUY CHỦ ĐẤT) ====================
apiRouter.get('/parcel-owners', requireAuth, async (req, res) => {
  try {
    const projectId = String(req.query.projectId ?? '').trim();
    const q = String(req.query.q ?? '').trim();

    if ((await isPgAvailable()) && (!projectId || isUuid(projectId))) {
      const items = await fetchPgParcelOwners(projectId, q);
      res.json({ items, total: items.length });
      return;
    }

    const qLower = q.toLowerCase();
    let items = db.get().parcelOwners;
    if (projectId) items = items.filter((o) => o.projectId === projectId);
    if (qLower) {
      items = items.filter(
        (o) =>
          o.owner.hoTenChuHo.toLowerCase().includes(qLower) ||
          o.owner.cccd.toLowerCase().includes(qLower) ||
          o.owner.diaChi.toLowerCase().includes(qLower) ||
          (o.parcel.soTo ?? '').toLowerCase().includes(qLower) ||
          (o.parcel.soThua ?? '').toLowerCase().includes(qLower),
      );
    }
    res.json({ items, total: items.length });
  } catch (err) {
    sendServerError(res, err, 'Không thể tải danh sách hồ sơ chủ thửa.');
  }
});

apiRouter.post('/parcel-owners', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const now = new Date().toISOString();
    const body = req.body ?? {};
    const record: ParcelOwner = {
      id: uuid(),
      projectId: String(body.projectId ?? ''),
      lat: Number(body.lat ?? DEFAULT_MAP_CENTER.lat),
      lng: Number(body.lng ?? DEFAULT_MAP_CENTER.lng),
      signingStatus: body.signingStatus ?? 'unsigned',
      owner: body.owner ?? { hoTenChuHo: 'Chủ thửa mới', cccd: '', diaChi: '' },
      parcel: body.parcel ?? { mucDichSuDung: [] },
      application: body.application ?? {},
      certificate: body.certificate ?? {},
      oldInfo: body.oldInfo ?? {},
      house: body.house ?? {},
      forest: body.forest ?? {},
      financial: body.financial ?? {},
      attachments: Array.isArray(body.attachments) ? body.attachments : [],
      createdBy: req.user?.fullName ?? 'User',
      createdAt: now,
      updatedAt: now,
    };

    if ((await isPgAvailable()) && pgPool && isUuid(record.projectId)) {
      const propsPayload = {
        owner: record.owner,
        parcel: record.parcel,
        application: record.application,
        certificate: record.certificate,
        oldInfo: record.oldInfo,
        house: record.house,
        forest: record.forest,
        financial: record.financial,
        createdBy: record.createdBy,
      };
      await pgPool.query(
        `INSERT INTO public."gis_ParcelOwner" (
           "Id", "OwnerName", "CitizenId", "Address", "IsBoundarySigned", "Attachments",
           "ProjectId", "IsDeleted", "CreatedOnDate", "CreatedByUserId", "LastModifiedOnDate",
           "Coordinate", "Area", "LegalArea", "ParcelAddress", "ParcelNumber", "SheetNumber",
           "Properties"
         ) VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7, false, $8, $9, $10, $11::jsonb, $12, $13, $14, $15, $16, $17::jsonb)`,
        [
          record.id,
          record.owner.hoTenChuHo || 'Chủ thửa mới',
          record.owner.cccd ?? '',
          record.owner.diaChi ?? '',
          record.signingStatus === 'signed',
          JSON.stringify(record.attachments),
          record.projectId,
          new Date(now),
          toSafeUuid(req.user?.userId),
          new Date(now),
          JSON.stringify({ X: record.lng, Y: record.lat, Z: null }),
          record.parcel.dienTich ?? null,
          record.parcel.dienTichPhapLy ?? null,
          record.parcel.diaChi ?? null,
          record.parcel.soThua ?? null,
          record.parcel.soTo ?? null,
          JSON.stringify(propsPayload),
        ],
      );
      res.status(201).json(record);
      return;
    }

    db.get().parcelOwners.unshift(record);
    db.save();
    res.status(201).json(record);
  } catch (err) {
    sendServerError(res, err, 'Không thể tạo hồ sơ chủ thửa.');
  }
});

apiRouter.put('/parcel-owners/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const ownerId = String(req.params.id);
    const body = req.body ?? {};
    const now = new Date().toISOString();

    if ((await isPgAvailable()) && pgPool && isUuid(ownerId)) {
      const existingRes = await pgPool.query<PgParcelOwnerRow>(
        `SELECT * FROM public."gis_ParcelOwner" WHERE "Id" = $1 AND "IsDeleted" = false LIMIT 1`,
        [ownerId],
      );
      const existingRow = existingRes.rows[0];
      if (!existingRow) {
        res.status(404).json({ message: 'Không tìm thấy hồ sơ chủ thửa.' });
        return;
      }

      const existing = mapPgParcelOwnerRow(existingRow);
      const merged: ParcelOwner = { ...existing, ...body, id: existing.id, updatedAt: now };
      const propsPayload = {
        owner: merged.owner,
        parcel: merged.parcel,
        application: merged.application,
        certificate: merged.certificate,
        oldInfo: merged.oldInfo,
        house: merged.house,
        forest: merged.forest,
        financial: merged.financial,
        signedAt: merged.signedAt,
        signatureDataUrl: merged.signatureDataUrl,
        createdBy: merged.createdBy,
      };

      await pgPool.query(
        `UPDATE public."gis_ParcelOwner"
         SET "OwnerName" = $2,
             "CitizenId" = $3,
             "Address" = $4,
             "IsBoundarySigned" = $5,
             "Attachments" = $6::jsonb,
             "LastModifiedOnDate" = $7,
             "ModifiedByUserId" = $8,
             "Coordinate" = $9::jsonb,
             "Area" = $10,
             "LegalArea" = $11,
             "ParcelAddress" = $12,
             "ParcelNumber" = $13,
             "SheetNumber" = $14,
             "Properties" = $15::jsonb
         WHERE "Id" = $1`,
        [
          ownerId,
          merged.owner?.hoTenChuHo ?? existing.owner.hoTenChuHo,
          merged.owner?.cccd ?? '',
          merged.owner?.diaChi ?? '',
          merged.signingStatus === 'signed',
          JSON.stringify(merged.attachments ?? []),
          new Date(now),
          toSafeUuid(req.user?.userId),
          JSON.stringify({ X: merged.lng, Y: merged.lat, Z: null }),
          merged.parcel?.dienTich ?? null,
          merged.parcel?.dienTichPhapLy ?? null,
          merged.parcel?.diaChi ?? null,
          merged.parcel?.soThua ?? null,
          merged.parcel?.soTo ?? null,
          JSON.stringify(propsPayload),
        ],
      );
      res.json(merged);
      return;
    }

    const record = db.get().parcelOwners.find((o) => o.id === ownerId);
    if (!record) {
      res.status(404).json({ message: 'Không tìm thấy hồ sơ chủ thửa.' });
      return;
    }
    Object.assign(record, body, { updatedAt: now });
    db.save();
    res.json(record);
  } catch (err) {
    sendServerError(res, err, 'Không thể cập nhật hồ sơ chủ thửa.');
  }
});

apiRouter.delete('/parcel-owners/:id', requireAuth, async (req, res) => {
  try {
    const ownerId = String(req.params.id);

    if ((await isPgAvailable()) && pgPool && isUuid(ownerId)) {
      const result = await pgPool.query(
        `UPDATE public."gis_ParcelOwner" SET "IsDeleted" = true, "LastModifiedOnDate" = NOW() WHERE "Id" = $1 AND "IsDeleted" = false`,
        [ownerId],
      );
      if ((result.rowCount ?? 0) === 0) {
        res.status(404).json({ message: 'Không tìm thấy hồ sơ chủ thửa.' });
        return;
      }
      res.json({ success: true });
      return;
    }

    const store = db.get();
    const idx = store.parcelOwners.findIndex((o) => o.id === ownerId);
    if (idx === -1) {
      res.status(404).json({ message: 'Không tìm thấy hồ sơ chủ thửa.' });
      return;
    }
    store.parcelOwners.splice(idx, 1);
    db.save();
    res.json({ success: true });
  } catch (err) {
    sendServerError(res, err, 'Không thể xóa hồ sơ chủ thửa.');
  }
});

apiRouter.get('/parcel-owners/export/excel', requireAuth, async (req, res) => {
  try {
    const projectId = String(req.query.projectId ?? '').trim();
    const items =
      (await isPgAvailable()) && (!projectId || isUuid(projectId))
        ? await fetchPgParcelOwners(projectId, '', null)
        : db.get().parcelOwners.filter((o) => !projectId || o.projectId === projectId);

    const rows = items.map((o, i) => ({
      STT: i + 1,
      'Họ tên chủ hộ': o.owner.hoTenChuHo,
      CCCD: o.owner.cccd,
      'Địa chỉ': o.owner.diaChi,
      'Số tờ': o.parcel.soTo ?? '',
      'Số thửa': o.parcel.soThua ?? '',
      'Diện tích (m2)': o.parcel.dienTich ?? 0,
      'Trạng thái ký': o.signingStatus === 'signed' ? 'Đã ký giáp ranh' : 'Chưa ký',
      'Vĩ độ (Lat)': o.lat,
      'Kinh độ (Lng)': o.lng,
    }));
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(rows);
    XLSX.utils.book_append_sheet(wb, ws, 'QuyChuDat');
    const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename="quy-chu-dat.xlsx"');
    res.send(buf);
  } catch (err) {
    sendServerError(res, err, 'Không thể xuất tệp Excel.');
  }
});

apiRouter.post('/parcel-owners/import/excel', requireAuth, upload.single('file'), async (req: AuthenticatedRequest, res) => {
  if (!req.file) {
    res.status(400).json({ message: 'Không có tệp Excel được tải lên.' });
    return;
  }

  const tempFilePath = req.file.path;
  try {
    const workbook = XLSX.readFile(tempFilePath);
    const firstSheetName = workbook.SheetNames[0];
    const sheet = firstSheetName ? workbook.Sheets[firstSheetName] : undefined;
    if (!sheet) {
      res.status(400).json({ message: 'Tệp Excel không có dữ liệu.' });
      return;
    }

    const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });
    const projectId = String(req.body?.projectId ?? req.query.projectId ?? '').trim();
    const pgReady = await isPgAvailable();
    const project =
      pgReady && isUuid(projectId)
        ? await fetchPgProjectById(projectId)
        : projectId
          ? db.get().projects.find((p) => p.id === projectId)
          : undefined;
    const defaultLat = project?.center.lat ?? DEFAULT_MAP_CENTER.lat;
    const defaultLng = project?.center.lng ?? DEFAULT_MAP_CENTER.lng;
    const now = new Date().toISOString();
    const createdBy = req.user?.fullName ?? 'User';

    const items: ParcelOwner[] = [];
    for (const rawRow of rawRows) {
      const row: Record<string, unknown> = {};
      for (const [key, value] of Object.entries(rawRow)) {
        row[key.trim()] = value;
      }

      const hoTenChuHo = String(row['Họ tên chủ hộ'] ?? '').trim();
      const cccd = String(row['CCCD'] ?? '').trim();
      const diaChi = String(row['Địa chỉ'] ?? '').trim();
      const soTo = String(row['Số tờ'] ?? '').trim();
      const soThua = String(row['Số thửa'] ?? '').trim();

      if (!hoTenChuHo && !cccd && !diaChi && !soTo && !soThua) {
        continue;
      }

      const dienTich = parseOptionalNumber(row['Diện tích (m2)']);
      const lat = parseOptionalNumber(row['Vĩ độ (Lat)']) ?? defaultLat;
      const lng = parseOptionalNumber(row['Kinh độ (Lng)']) ?? defaultLng;

      items.push({
        id: uuid(),
        projectId,
        lat,
        lng,
        signingStatus: 'unsigned',
        owner: {
          hoTenChuHo: hoTenChuHo || 'Chủ thửa mới',
          cccd,
          diaChi,
        },
        parcel: {
          soTo: soTo || undefined,
          soThua: soThua || undefined,
          dienTich,
          mucDichSuDung: [],
        },
        application: {},
        certificate: {},
        oldInfo: {},
        house: {},
        forest: {},
        financial: {},
        attachments: [],
        createdBy,
        createdAt: now,
        updatedAt: now,
      });
    }

    if (items.length > 0) {
      if (pgReady && pgPool && isUuid(projectId)) {
        const userUuid = toSafeUuid(req.user?.userId);
        for (const item of items) {
          await pgPool.query(
            `INSERT INTO public."gis_ParcelOwner" (
               "Id", "OwnerName", "CitizenId", "Address", "IsBoundarySigned", "Attachments",
               "ProjectId", "IsDeleted", "CreatedOnDate", "CreatedByUserId", "LastModifiedOnDate",
               "Coordinate", "Area", "ParcelNumber", "SheetNumber"
             ) VALUES ($1, $2, $3, $4, false, '[]'::jsonb, $5, false, $6, $7, $8, $9::jsonb, $10, $11, $12)`,
            [
              item.id,
              item.owner.hoTenChuHo,
              item.owner.cccd,
              item.owner.diaChi,
              projectId,
              new Date(now),
              userUuid,
              new Date(now),
              JSON.stringify({ X: item.lng, Y: item.lat, Z: null }),
              item.parcel.dienTich ?? null,
              item.parcel.soThua ?? null,
              item.parcel.soTo ?? null,
            ],
          );
        }
      } else {
        db.get().parcelOwners.unshift(...items);
        db.save();
      }
    }

    res.status(201).json({ imported: items.length, items });
  } catch {
    res.status(400).json({ message: 'Không thể đọc tệp Excel. Vui lòng kiểm tra định dạng .xlsx.' });
  } finally {
    if (fs.existsSync(tempFilePath)) {
      fs.unlinkSync(tempFilePath);
    }
  }
});

// ==================== SHARE LINKS ====================
apiRouter.get('/projects/:projectId/share-links', requireAuth, async (req, res) => {
  try {
    const projectId = String(req.params.projectId);

    if ((await isPgAvailable()) && pgPool && isUuid(projectId)) {
      const result = await pgPool.query<PgShareLinkRow>(
        `SELECT "Id", "Name", "Token", "PlainTextPsw", "PasswordHash", "StartDate",
                "IsRevoked", "EndDate", "ProjectId", "CreatedOnDate", "DefaultMapView", "ShareScope"
         FROM public."gis_ShareLink"
         WHERE "ProjectId" = $1 AND "IsRevoked" = false
         ORDER BY "CreatedOnDate" DESC`,
        [projectId],
      );
      const items = result.rows.map(mapPgShareLinkRow);
      res.json({ items });
      return;
    }

    const items = db.get().shareLinks.filter((s) => s.projectId === projectId);
    res.json({ items });
  } catch (err) {
    sendServerError(res, err, 'Không thể tải danh sách liên kết chia sẻ.');
  }
});

apiRouter.post('/projects/:projectId/share-links', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const projectId = String(req.params.projectId);
    const body = req.body ?? {};
    const rawPassword = body.passwordProtected && body.password ? String(body.password) : undefined;
    const link: ShareLink = {
      id: uuid(),
      token: uuid().slice(0, 10),
      projectId,
      name: String(body.name ?? 'Liên kết chia sẻ mới'),
      scopes: Array.isArray(body.scopes) && body.scopes.length > 0 ? body.scopes : ['2d'],
      passwordProtected: Boolean(rawPassword),
      passwordHash: rawPassword ? hashPassword(rawPassword) : undefined,
      expiresAt: body.expiresAt ? String(body.expiresAt) : undefined,
      useCurrentCamera: Boolean(body.useCurrentCamera),
      camera: body.camera,
      active: true,
      createdAt: new Date().toISOString(),
    };

    if ((await isPgAvailable()) && pgPool && isUuid(projectId)) {
      const defaultMapView = link.camera
        ? { zoom: link.camera.zoom, Location: { Alt: 0, Lat: link.camera.lat, Lon: link.camera.lng } }
        : null;
      await pgPool.query(
        `INSERT INTO public."gis_ShareLink" (
           "Id", "Name", "Token", "PlainTextPsw", "PasswordHash", "IsRevoked",
           "EndDate", "ProjectId", "CreatedByUserId", "CreatedOnDate",
           "CreatedByUserName", "DefaultMapView", "ShareScope"
         ) VALUES ($1, $2, $3, $4, $5, false, $6, $7, $8, $9, $10, $11::jsonb, $12::text[])`,
        [
          link.id,
          link.name,
          link.token,
          rawPassword ?? null,
          link.passwordHash ?? null,
          link.expiresAt ? new Date(link.expiresAt) : null,
          projectId,
          toSafeUuid(req.user?.userId),
          new Date(link.createdAt),
          req.user?.fullName ?? 'System',
          defaultMapView ? JSON.stringify(defaultMapView) : null,
          link.scopes,
        ],
      );
      res.status(201).json(link);
      return;
    }

    db.get().shareLinks.unshift(link);
    db.save();
    res.status(201).json(link);
  } catch (err) {
    sendServerError(res, err, 'Không thể tạo liên kết chia sẻ.');
  }
});

apiRouter.delete('/projects/:projectId/share-links/:linkId', requireAuth, async (req, res) => {
  try {
    const projectId = String(req.params.projectId);
    const linkId = String(req.params.linkId);

    if ((await isPgAvailable()) && pgPool && isUuid(projectId) && isUuid(linkId)) {
      const result = await pgPool.query(
        `UPDATE public."gis_ShareLink" SET "IsRevoked" = true, "LastModifiedOnDate" = NOW()
         WHERE "Id" = $1 AND "ProjectId" = $2`,
        [linkId, projectId],
      );
      if ((result.rowCount ?? 0) === 0) {
        res.status(404).json({ message: 'Không tìm thấy liên kết.' });
        return;
      }
      res.json({ success: true });
      return;
    }

    const store = db.get();
    const idx = store.shareLinks.findIndex((s) => s.id === linkId && s.projectId === projectId);
    if (idx === -1) {
      res.status(404).json({ message: 'Không tìm thấy liên kết.' });
      return;
    }
    store.shareLinks.splice(idx, 1);
    db.save();
    res.json({ success: true });
  } catch (err) {
    sendServerError(res, err, 'Không thể xóa liên kết chia sẻ.');
  }
});

apiRouter.get('/public/share/:token', async (req, res) => {
  try {
    const resolved = await resolveActiveShareLink(String(req.params.token), res);
    if (!resolved) return;

    const project =
      (await isPgAvailable()) && isUuid(resolved.link.projectId)
        ? await fetchPgProjectById(resolved.link.projectId)
        : db.get().projects.find((p) => p.id === resolved.link.projectId);

    res.json({ link: resolved.link, project: project ?? null });
  } catch (err) {
    sendServerError(res, err, 'Không thể mở liên kết chia sẻ.');
  }
});

apiRouter.post('/public/share/:token/verify', async (req, res) => {
  try {
    const resolved = await resolveActiveShareLink(String(req.params.token), res);
    if (!resolved) return;

    if (!validateSharePassword(resolved, req.body?.password)) {
      res.status(401).json({ message: 'Mật khẩu không đúng.' });
      return;
    }

    const project =
      (await isPgAvailable()) && isUuid(resolved.link.projectId)
        ? await fetchPgProjectById(resolved.link.projectId)
        : db.get().projects.find((p) => p.id === resolved.link.projectId);

    res.json({ valid: true, link: resolved.link, project: project ?? null });
  } catch (err) {
    sendServerError(res, err, 'Không thể xác thực liên kết chia sẻ.');
  }
});

// ==================== PUBLIC BOUNDARY SIGNING ====================
apiRouter.get('/public/sign-boundary/:ownerId', async (req, res) => {
  try {
    const ownerId = String(req.params.ownerId);
    let record: ParcelOwner | undefined;

    if ((await isPgAvailable()) && pgPool && isUuid(ownerId)) {
      const result = await pgPool.query<PgParcelOwnerRow>(
        `SELECT * FROM public."gis_ParcelOwner" WHERE "Id" = $1 AND "IsDeleted" = false LIMIT 1`,
        [ownerId],
      );
      if (result.rows[0]) {
        record = mapPgParcelOwnerRow(result.rows[0]);
      }
    }

    if (!record) {
      record = db.get().parcelOwners.find((o) => o.id === ownerId);
    }

    if (!record) {
      res.status(404).json({ message: 'Không tìm thấy hồ sơ chủ thửa.' });
      return;
    }

    res.json({
      id: record.id,
      owner: {
        hoTenChuHo: record.owner.hoTenChuHo,
        cccd: record.owner.cccd,
        diaChi: record.owner.diaChi,
      },
      parcel: record.parcel,
      signingStatus: record.signingStatus,
      signedAt: record.signedAt,
      signatureDataUrl: record.signatureDataUrl,
    });
  } catch (err) {
    sendServerError(res, err, 'Không thể tải thông tin ký giáp ranh.');
  }
});

apiRouter.post('/public/sign-boundary/:ownerId', async (req, res) => {
  try {
    const ownerId = String(req.params.ownerId);
    const { signatureDataUrl } = req.body ?? {};
    if (typeof signatureDataUrl !== 'string' || !signatureDataUrl.trim()) {
      res.status(400).json({ message: 'Vui lòng cung cấp dữ liệu chữ ký hợp lệ.' });
      return;
    }

    const now = new Date().toISOString();

    if ((await isPgAvailable()) && pgPool && isUuid(ownerId)) {
      const existingRes = await pgPool.query<PgParcelOwnerRow>(
        `SELECT * FROM public."gis_ParcelOwner" WHERE "Id" = $1 AND "IsDeleted" = false LIMIT 1`,
        [ownerId],
      );
      const row = existingRes.rows[0];
      if (row) {
        const record = mapPgParcelOwnerRow(row);
        record.signingStatus = 'signed';
        record.signedAt = now;
        record.signatureDataUrl = signatureDataUrl;
        record.updatedAt = now;

        const nextProps = {
          ...(row.Properties && typeof row.Properties === 'object' ? row.Properties : {}),
          signedAt: now,
          signatureDataUrl,
        };
        await pgPool.query(
          `UPDATE public."gis_ParcelOwner"
           SET "IsBoundarySigned" = true, "LastModifiedOnDate" = $2, "Properties" = $3::jsonb
           WHERE "Id" = $1`,
          [ownerId, new Date(now), JSON.stringify(nextProps)],
        );
        res.json(record);
        return;
      }
    }

    const record = db.get().parcelOwners.find((o) => o.id === ownerId);
    if (!record) {
      res.status(404).json({ message: 'Không tìm thấy hồ sơ chủ thửa.' });
      return;
    }

    record.signingStatus = 'signed';
    record.signedAt = now;
    record.signatureDataUrl = signatureDataUrl;
    record.updatedAt = now;
    db.save();

    res.json(record);
  } catch (err) {
    sendServerError(res, err, 'Không thể lưu chữ ký giáp ranh.');
  }
});

// ==================== FILE UPLOADS ====================
apiRouter.post('/uploads', requireAuth, upload.single('file'), (req, res) => {
  if (!req.file) {
    res.status(400).json({ message: 'Không có tệp được tải lên.' });
    return;
  }
  res.status(201).json({
    fileName: req.file.originalname,
    url: `/uploads/${path.basename(req.file.path)}`,
  });
});
