import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Button,
  Card,
  Col,
  Descriptions,
  Drawer,
  Empty,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Progress,
  Row,
  Select,
  Space,
  Spin,
  Statistic,
  Switch,
  Table,
  Tabs,
  Tag,
  Tooltip,
  Typography,
  Upload,
  message,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import type { UploadFile } from 'antd/es/upload/interface';
import {
  ApartmentOutlined,
  BarChartOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  CompassOutlined,
  CopyOutlined,
  DeleteOutlined,
  EditOutlined,
  ExclamationCircleOutlined,
  ExportOutlined,
  EyeOutlined,
  FileTextOutlined,
  FolderOpenOutlined,
  HistoryOutlined,
  InboxOutlined,
  InfoCircleOutlined,
  PlusOutlined,
  ReloadOutlined,
  SearchOutlined,
  SyncOutlined,
  TeamOutlined,
  UploadOutlined,
  UserAddOutlined,
} from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import {
  adminApi,
  formatViDateTime,
  type AdminAuditLog,
  type AdminProject,
  type AdminProjectPermission,
  type AdminProjectResourceItem,
  type AdminProjectResources,
  type AdminProjectStats,
  type AdminUser,
} from '../adminApi';

const { Title, Text } = Typography;

const MERIDIAN_OPTIONS = [
  { label: '105°00\' (105-0)', value: '105-0' },
  { label: '105°45\' (105-45)', value: '105-45' },
  { label: '106°00\' (106-0)', value: '106-0' },
  { label: '107°15\' (107-15)', value: '107-15' },
  { label: '107°45\' (107-45)', value: '107-45' },
  { label: '108°00\' (108-0)', value: '108-0' },
];

interface ResourceFilterPill {
  key: string;
  label: string;
  match: (resourceType?: string) => boolean;
}

const RESOURCE_FILTER_PILLS: ResourceFilterPill[] = [
  { key: 'ALL', label: 'Tất cả', match: () => true },
  {
    key: '3D',
    label: '3D',
    match: (rt = '') => {
      const u = rt.toUpperCase();
      return u === '3D_MESH' || u === '3D' || u === 'GLB' || u === 'GLTF' || u === 'B3DM' || u === 'TILESET';
    },
  },
  {
    key: 'SKETCHUP',
    label: 'SketchUp',
    match: (rt = '') => {
      const u = rt.toUpperCase();
      return u === 'SKETCHUP' || u === 'SKP';
    },
  },
  {
    key: 'SHAPEFILE',
    label: 'Shapefile',
    match: (rt = '') => {
      const u = rt.toUpperCase();
      return u === 'SHP' || u === 'SHAPEFILE' || u === 'GEOJSON';
    },
  },
  {
    key: '2D',
    label: '2D',
    match: (rt = '') => {
      const u = rt.toUpperCase();
      return u === 'TRUC_GIAO' || u === '2D' || u === 'ORTHO' || u === 'TIF' || u === 'TIFF';
    },
  },
  {
    key: 'POINTCLOUD',
    label: 'Pointcloud',
    match: (rt = '') => {
      const u = rt.toUpperCase();
      return u === 'PC' || u === 'POINTCLOUD' || u === 'LAS' || u === 'LAZ' || u === 'POTREE';
    },
  },
  {
    key: 'KY_THUAT',
    label: 'Bản vẽ kỹ thuật',
    match: (rt = '') => {
      const u = rt.toUpperCase();
      return u === 'KY_THUAT' || u === 'TECHNICAL' || u === 'CAD';
    },
  },
  {
    key: 'KML',
    label: 'KML/KMZ',
    match: (rt = '') => {
      const u = rt.toUpperCase();
      return u === 'KML' || u === 'KMZ';
    },
  },
  { key: 'DXF', label: 'DXF', match: (rt = '') => rt.toUpperCase() === 'DXF' },
  { key: 'DWG', label: 'DWG', match: (rt = '') => rt.toUpperCase() === 'DWG' },
  { key: 'DGN', label: 'DGN', match: (rt = '') => rt.toUpperCase() === 'DGN' },
  {
    key: 'DEM',
    label: 'DEM',
    match: (rt = '') => {
      const u = rt.toUpperCase();
      return u === 'DEM' || u === 'DTM' || u === 'DSM';
    },
  },
  {
    key: 'VR360',
    label: 'VR360',
    match: (rt = '') => {
      const u = rt.toUpperCase();
      return u === 'VR360' || u === 'PANORAMA';
    },
  },
  { key: 'WMS', label: 'WMS', match: (rt = '') => rt.toUpperCase().startsWith('WMS') },
  { key: 'WFS', label: 'WFS', match: (rt = '') => rt.toUpperCase().startsWith('WFS') },
];

const UPLOAD_RESOURCE_TYPES = [
  { label: '3D (Mesh / 3D Tiles)', value: '3D_MESH' },
  { label: 'SketchUp (.skp / .zip)', value: 'SKETCHUP' },
  { label: 'Shapefile (.shp / .zip)', value: 'SHP' },
  { label: '2D (Ảnh trực giao)', value: 'TRUC_GIAO' },
  { label: 'Pointcloud (.las / .laz)', value: 'PC' },
  { label: 'Bản vẽ kỹ thuật', value: 'KY_THUAT' },
  { label: 'KML / KMZ', value: 'KML' },
  { label: 'DXF', value: 'DXF' },
  { label: 'DWG', value: 'DWG' },
  { label: 'DGN', value: 'DGN' },
  { label: 'DEM (Mô hình số độ cao)', value: 'DEM' },
  { label: 'VR360 (Ảnh toàn cảnh)', value: 'VR360' },
];

const PROJECT_USER_ROLES = [
  { label: 'Quản trị dự án (SUPER_ADMIN)', value: 'SUPER_ADMIN' },
  { label: 'Quản trị khách hàng (CUSTOMER_ADMIN)', value: 'CUSTOMER_ADMIN' },
  { label: 'Người dùng (USER)', value: 'USER' },
];

const ROLE_TAG_COLOR: Record<string, string> = {
  SUPER_ADMIN: 'red',
  CUSTOMER_ADMIN: 'blue',
  USER: 'green',
};

function formatFileSize(bytes?: number): string {
  if (bytes === undefined || bytes === null || !Number.isFinite(bytes) || bytes <= 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

function getStatusMeta(status?: string): { label: string; color: string; bucket: 'completed' | 'processing' | 'pending' | 'failed' } {
  const s = (status ?? '').toUpperCase();
  if (s === 'COMPLETED' || s === 'READY' || s === 'FINISHED' || s === 'DONE') {
    return { label: 'Hoàn thành', color: 'success', bucket: 'completed' };
  }
  if (s === 'PROCESSING' || s === 'RUNNING') {
    return { label: 'Đang xử lý', color: 'processing', bucket: 'processing' };
  }
  if (s === 'FAILED' || s === 'ERROR') {
    return { label: 'Lỗi', color: 'error', bucket: 'failed' };
  }
  return { label: 'Chờ xử lý', color: 'warning', bucket: 'pending' };
}

function isCadResourceType(rt?: string): boolean {
  const u = (rt ?? '').toUpperCase();
  return u === 'DXF' || u === 'DWG' || u === 'DGN' || u === 'KY_THUAT' || u === 'SHP' || u === 'KML';
}

export const ProjectsAdminPage: React.FC = () => {
  const navigate = useNavigate();
  const [projects, setProjects] = useState<AdminProject[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<AdminProject | null>(null);
  const [parentProjectForCreate, setParentProjectForCreate] = useState<AdminProject | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [form] = Form.useForm();

  // Drawer & 6-Tab state
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [selectedProject, setSelectedProject] = useState<AdminProject | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [activeTab, setActiveTab] = useState('resources');

  const [subProjects, setSubProjects] = useState<AdminProject[]>([]);
  const [resources, setResources] = useState<AdminProjectResources | null>(null);
  const [stats, setStats] = useState<AdminProjectStats | null>(null);
  const [resourceFilter, setResourceFilter] = useState('ALL');

  // Upload resource modal
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [uploadingResource, setUploadingResource] = useState(false);
  const [uploadFileList, setUploadFileList] = useState<UploadFile[]>([]);
  const [uploadForm] = Form.useForm();

  // Tab 5: Project users / permissions
  const [projectPermissions, setProjectPermissions] = useState<AdminProjectPermission[]>([]);
  const [permissionsLoading, setPermissionsLoading] = useState(false);
  const [assignModalOpen, setAssignModalOpen] = useState(false);
  const [assignSubmitting, setAssignSubmitting] = useState(false);
  const [allUsers, setAllUsers] = useState<AdminUser[]>([]);
  const [usersLoading, setUsersLoading] = useState(false);
  const [assignForm] = Form.useForm();

  // Tab 6: Project audit logs
  const [auditLogs, setAuditLogs] = useState<AdminAuditLog[]>([]);
  const [auditTotal, setAuditTotal] = useState(0);
  const [auditPage, setAuditPage] = useState(1);
  const [auditPageSize, setAuditPageSize] = useState(10);
  const [auditSearch, setAuditSearch] = useState('');
  const [auditLoading, setAuditLoading] = useState(false);

  const fetchProjects = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminApi.getProjects({
        q: search.trim() || undefined,
        page,
        pageSize,
      });
      setProjects(res.items);
      setTotal(res.total);
    } catch {
      message.error('Không thể tải danh sách dự án.');
    } finally {
      setLoading(false);
    }
  }, [search, page, pageSize]);

  useEffect(() => {
    fetchProjects();
  }, [fetchProjects]);

  const fetchProjectAuditLogs = useCallback(
    async (projectId: string, targetPage = auditPage, targetPageSize = auditPageSize, q = auditSearch) => {
      setAuditLoading(true);
      try {
        const res = await adminApi.getProjectAuditLogs(projectId, {
          q: q.trim() || undefined,
          page: targetPage,
          pageSize: targetPageSize,
        });
        setAuditLogs(res.items);
        setAuditTotal(res.total);
      } catch {
        message.error('Không thể tải nhật ký hoạt động của dự án.');
      } finally {
        setAuditLoading(false);
      }
    },
    [auditPage, auditPageSize, auditSearch],
  );

  const loadProjectDetail = useCallback(
    async (project: AdminProject) => {
      setDetailLoading(true);
      try {
        const [subList, resData, statsData, perms] = await Promise.all([
          adminApi.getProjectSubProjects(project.id),
          adminApi.getProjectResources(project.id),
          adminApi.getProjectStats(project.id),
          adminApi.getProjectPermissions(project.id),
        ]);
        setSubProjects(subList);
        setResources(resData);
        setStats(statsData);
        setProjectPermissions(perms);
      } catch {
        message.error('Không thể tải chi tiết dự án.');
      } finally {
        setDetailLoading(false);
      }
    },
    [],
  );

  const openProjectDetail = async (record: AdminProject) => {
    setSelectedProject(record);
    setActiveTab('resources');
    setResourceFilter('ALL');
    setAuditPage(1);
    setAuditSearch('');
    setDrawerOpen(true);
    await Promise.all([
      loadProjectDetail(record),
      fetchProjectAuditLogs(record.id, 1, auditPageSize, ''),
    ]);
  };

  const openCreateModal = (parentProject: AdminProject | null = null) => {
    setEditingProject(null);
    setParentProjectForCreate(parentProject);
    form.resetFields();
    form.setFieldsValue({
      projectType: 'GEODETIC',
      meridian: parentProject?.meridian || '105-0',
      province: parentProject?.province,
      isShareLink: false,
      modalities: ['2D', '3D', 'Pointcloud', 'VR360'],
    });
    setModalOpen(true);
  };

  const openEditModal = (record: AdminProject) => {
    setEditingProject(record);
    setParentProjectForCreate(null);
    form.setFieldsValue({
      name: record.name,
      address: record.address,
      province: record.province,
      description: record.description,
      projectType: record.projectType || 'GEODETIC',
      meridian: record.meridian || '105-0',
      isShareLink: Boolean(record.isShareLink),
      modalities: record.modalities?.length ? record.modalities : ['2D', '3D'],
    });
    setModalOpen(true);
  };

  const handleSaveProject = async (values: Record<string, unknown>) => {
    setSubmitting(true);
    try {
      const payload = {
        name: String(values.name ?? ''),
        address: values.address ? String(values.address) : undefined,
        province: values.province ? String(values.province) : undefined,
        description: values.description ? String(values.description) : undefined,
        projectType: values.projectType ? String(values.projectType) : 'GEODETIC',
        meridian: values.meridian ? String(values.meridian) : '105-0',
        isShareLink: Boolean(values.isShareLink),
        modalities: Array.isArray(values.modalities) ? (values.modalities as string[]) : undefined,
        parentId: parentProjectForCreate ? parentProjectForCreate.id : undefined,
      };
      if (editingProject) {
        await adminApi.updateProject(editingProject.id, payload);
        message.success('Cập nhật dự án thành công.');
      } else {
        await adminApi.createProject(payload);
        message.success(
          parentProjectForCreate
            ? `Đã tạo dự án con cho "${parentProjectForCreate.name}".`
            : 'Tạo dự án mới thành công.',
        );
      }
      setModalOpen(false);
      form.resetFields();
      setParentProjectForCreate(null);
      fetchProjects();
      if (selectedProject && drawerOpen) {
        const updatedSubs = await adminApi.getProjectSubProjects(selectedProject.id);
        setSubProjects(updatedSubs);
      }
    } catch (err: any) {
      message.error(err?.response?.data?.message ?? 'Lưu dự án thất bại.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteProject = async (record: AdminProject) => {
    try {
      await adminApi.deleteProject(record.id);
      message.success(`Đã xóa dự án "${record.name}".`);
      fetchProjects();
    } catch (err: any) {
      message.error(err?.response?.data?.message ?? 'Không thể xóa dự án.');
    }
  };

  // Upload resource handlers
  const openUploadModal = () => {
    uploadForm.resetFields();
    uploadForm.setFieldsValue({
      resourceType: '3D_MESH',
      centralMeridian: selectedProject?.meridian || '105-0',
      objectHeight: 0,
    });
    setUploadFileList([]);
    setUploadModalOpen(true);
  };

  const handleUploadResource = async (values: Record<string, unknown>) => {
    if (!selectedProject) return;
    const rawFile = uploadFileList[0]?.originFileObj;
    if (!rawFile) {
      message.warning('Vui lòng chọn tệp tài nguyên để tải lên.');
      return;
    }

    setUploadingResource(true);
    try {
      const formData = new FormData();
      formData.append('file', rawFile);
      formData.append('resourceType', String(values.resourceType ?? '3D_MESH'));
      if (values.name && String(values.name).trim()) {
        formData.append('name', String(values.name).trim());
      }
      if (values.centralMeridian && String(values.centralMeridian).trim()) {
        formData.append('centralMeridian', String(values.centralMeridian).trim());
      }
      if (values.objectHeight !== undefined && values.objectHeight !== null) {
        formData.append('objectHeight', String(values.objectHeight));
      }
      if (values.groupId && String(values.groupId).trim()) {
        formData.append('groupId', String(values.groupId).trim());
      }

      await adminApi.uploadProjectResource(selectedProject.id, formData);
      message.success('Tải lên tài nguyên mới thành công.');
      setUploadModalOpen(false);
      uploadForm.resetFields();
      setUploadFileList([]);
      await loadProjectDetail(selectedProject);
      fetchProjects();
    } catch (err: any) {
      message.error(err?.response?.data?.message ?? 'Tải lên tài nguyên thất bại.');
    } finally {
      setUploadingResource(false);
    }
  };

  // Project user permission handlers
  const openAssignUserModal = async () => {
    assignForm.resetFields();
    assignForm.setFieldsValue({ role: 'USER' });
    setAssignModalOpen(true);
    if (allUsers.length === 0) {
      setUsersLoading(true);
      try {
        const res = await adminApi.getUsers({ page: 1, pageSize: 200 });
        setAllUsers(res.items);
      } catch {
        message.error('Không thể tải danh sách người dùng hệ thống.');
      } finally {
        setUsersLoading(false);
      }
    }
  };

  const handleAssignUser = async (values: { userId: string; role: string }) => {
    if (!selectedProject) return;
    setAssignSubmitting(true);
    try {
      await adminApi.assignProjectUser(selectedProject.id, values);
      message.success('Đã gán người dùng vào dự án.');
      setAssignModalOpen(false);
      assignForm.resetFields();
      setPermissionsLoading(true);
      const perms = await adminApi.getProjectPermissions(selectedProject.id);
      setProjectPermissions(perms);
    } catch (err: any) {
      message.error(err?.response?.data?.message ?? 'Không thể gán người dùng.');
    } finally {
      setAssignSubmitting(false);
      setPermissionsLoading(false);
    }
  };

  const handleRemoveProjectUser = async (permissionId: string) => {
    if (!selectedProject) return;
    setPermissionsLoading(true);
    try {
      await adminApi.removeProjectUser(selectedProject.id, permissionId);
      message.success('Đã gỡ người dùng khỏi dự án.');
      const perms = await adminApi.getProjectPermissions(selectedProject.id);
      setProjectPermissions(perms);
    } catch (err: any) {
      message.error(err?.response?.data?.message ?? 'Không thể gỡ người dùng khỏi dự án.');
    } finally {
      setPermissionsLoading(false);
    }
  };

  // Derived data for Tab 2, Tab 3, Tab 4
  const allResources = useMemo(() => resources?.resources ?? [], [resources]);

  const filteredResources = useMemo(() => {
    const activePill = RESOURCE_FILTER_PILLS.find((p) => p.key === resourceFilter);
    if (!activePill || activePill.key === 'ALL') return allResources;
    return allResources.filter((item) => activePill.match(item.resourceType));
  }, [allResources, resourceFilter]);

  const pillCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const pill of RESOURCE_FILTER_PILLS) {
      counts[pill.key] =
        pill.key === 'ALL'
          ? allResources.length
          : allResources.filter((item) => pill.match(item.resourceType)).length;
    }
    return counts;
  }, [allResources]);

  const processingSummary = useMemo(() => {
    let completed = 0;
    let processing = 0;
    let pending = 0;
    let failed = 0;
    const byTypeMap = new Map<
      string,
      { type: string; total: number; completed: number; processing: number; pending: number; failed: number }
    >();

    for (const item of allResources) {
      const meta = getStatusMeta(item.status);
      if (meta.bucket === 'completed') completed += 1;
      else if (meta.bucket === 'processing') processing += 1;
      else if (meta.bucket === 'failed') failed += 1;
      else pending += 1;

      const typeKey = (item.resourceType || 'OTHER').toUpperCase();
      const entry = byTypeMap.get(typeKey) ?? {
        type: typeKey,
        total: 0,
        completed: 0,
        processing: 0,
        pending: 0,
        failed: 0,
      };
      entry.total += 1;
      entry[meta.bucket] += 1;
      byTypeMap.set(typeKey, entry);
    }

    const totalFiles = allResources.length;
    const completionPercent = totalFiles > 0 ? Math.round((completed / totalFiles) * 100) : 0;
    const breakdown = Array.from(byTypeMap.values()).sort((a, b) => b.total - a.total);

    return { totalFiles, completed, processing, pending, failed, completionPercent, breakdown };
  }, [allResources]);

  const quickReport = useMemo(() => {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const sevenDaysAgo = now.getTime() - 7 * 24 * 60 * 60 * 1000;

    let todayCount = 0;
    let weekCount = 0;
    let cadCount = 0;

    for (const item of allResources) {
      if (isCadResourceType(item.resourceType)) {
        cadCount += 1;
      }
      if (item.createdAt) {
        const ts = new Date(item.createdAt).getTime();
        if (Number.isFinite(ts)) {
          if (ts >= startOfToday) todayCount += 1;
          if (ts >= sevenDaysAgo) weekCount += 1;
        }
      }
    }

    const totalResourcesCount = stats?.totalResources || allResources.length;
    const parcelOwnersCount = stats?.parcelOwnersCount ?? resources?.parcelOwners.length ?? 0;
    const typeSummaryLines =
      processingSummary.breakdown.length > 0
        ? processingSummary.breakdown
            .map((b) => `  - ${b.type}: ${b.total} file (Hoàn thành: ${b.completed}, Lỗi: ${b.failed})`)
            .join('\n')
        : '  - Chưa có tài nguyên nào';

    const reportText = [
      `BÁO CÁO NHANH DỰ ÁN: ${selectedProject?.name ?? '—'}`,
      `Mã dự án: ${selectedProject?.id ?? '—'}`,
      `Địa điểm: ${[selectedProject?.address, selectedProject?.province].filter(Boolean).join(', ') || 'Chưa cập nhật'}`,
      `Thời điểm tổng hợp: ${now.toLocaleString('vi-VN')}`,
      '',
      '1. TỔNG HỢP TÀI NGUYÊN:',
      `  - Tải lên hôm nay: ${todayCount} tài nguyên`,
      `  - Tải lên 7 ngày qua: ${weekCount} tài nguyên`,
      `  - Tổng tài nguyên: ${totalResourcesCount} file`,
      `  - Bản vẽ CAD / Vector: ${cadCount} file`,
      `  - Hồ sơ quy chủ đất: ${parcelOwnersCount} hồ sơ`,
      `  - Dự án con: ${subProjects.length} dự án`,
      `  - Thành viên được phân quyền: ${projectPermissions.length} người dùng`,
      '',
      '2. TIẾN ĐỘ XỬ LÝ:',
      `  - Hoàn thành: ${processingSummary.completed}/${processingSummary.totalFiles} (${processingSummary.completionPercent}%)`,
      `  - Đang xử lý: ${processingSummary.processing} | Chờ xử lý: ${processingSummary.pending} | Lỗi: ${processingSummary.failed}`,
      '',
      '3. PHÂN BỔ THEO LOẠI TÀI NGUYÊN:',
      typeSummaryLines,
    ].join('\n');

    return {
      todayCount,
      weekCount,
      totalResourcesCount,
      cadCount,
      parcelOwnersCount,
      reportText,
    };
  }, [
    allResources,
    processingSummary,
    projectPermissions.length,
    resources?.parcelOwners.length,
    selectedProject,
    stats,
    subProjects.length,
  ]);

  const handleCopyReport = async () => {
    try {
      await navigator.clipboard.writeText(quickReport.reportText);
      message.success('Đã sao chép báo cáo nhanh vào clipboard.');
    } catch {
      message.warning('Không thể tự động sao chép, vui lòng bôi đen nội dung để copy.');
    }
  };

  // Columns definitions
  const resourceColumns: ColumnsType<AdminProjectResourceItem> = [
    {
      title: 'STT',
      key: 'stt',
      width: 55,
      align: 'center',
      render: (_: unknown, __: AdminProjectResourceItem, index: number) => index + 1,
    },
    {
      title: 'Tên tài nguyên / File',
      dataIndex: 'name',
      key: 'name',
      render: (val: string, r) => (
        <div>
          <Text strong>{val}</Text>
          {r.fileName && r.fileName !== val && (
            <div>
              <Text type="secondary" style={{ fontSize: 12 }}>
                {r.fileName}
              </Text>
            </div>
          )}
          {r.errorMessage && (
            <div>
              <Text type="danger" style={{ fontSize: 12 }}>
                {r.errorMessage}
              </Text>
            </div>
          )}
        </div>
      ),
    },
    {
      title: 'Loại',
      dataIndex: 'resourceType',
      key: 'resourceType',
      width: 150,
      render: (val?: string) => <Tag color="geekblue">{val || 'OTHER'}</Tag>,
    },
    {
      title: 'Trạng thái',
      dataIndex: 'status',
      key: 'status',
      width: 125,
      render: (val?: string) => {
        const meta = getStatusMeta(val);
        return <Tag color={meta.color}>{meta.label}</Tag>;
      },
    },
    {
      title: 'Dung lượng',
      dataIndex: 'storage',
      key: 'storage',
      width: 110,
      render: (val?: number) => formatFileSize(val),
    },
    {
      title: 'Kinh tuyến trục',
      dataIndex: 'centralMeridian',
      key: 'centralMeridian',
      width: 120,
      render: (val?: string) => val || '—',
    },
    {
      title: 'Ngày tạo',
      dataIndex: 'createdAt',
      key: 'createdAt',
      width: 155,
      render: (val?: string) => formatViDateTime(val),
    },
  ];

  const subProjectColumns: ColumnsType<AdminProject> = [
    {
      title: 'STT',
      key: 'stt',
      width: 55,
      align: 'center',
      render: (_: unknown, __: AdminProject, index: number) => index + 1,
    },
    {
      title: 'Tên dự án con',
      dataIndex: 'name',
      key: 'name',
      render: (val: string, record) => (
        <Space direction="vertical" size={0}>
          <Text
            strong
            style={{ cursor: 'pointer', color: '#d9232e' }}
            onClick={() => openProjectDetail(record)}
          >
            {val}
          </Text>
          {record.address && (
            <Text type="secondary" style={{ fontSize: 12 }}>
              {record.address}
            </Text>
          )}
        </Space>
      ),
    },
    {
      title: 'Tỉnh / Thành phố',
      dataIndex: 'province',
      key: 'province',
      width: 150,
      render: (v?: string) => (v ? <Tag>{v}</Tag> : '—'),
    },
    {
      title: 'Tài nguyên',
      dataIndex: 'resourceCount',
      key: 'resourceCount',
      width: 110,
      align: 'center',
      render: (v?: number) => <Tag color="blue">{v ?? 0} file</Tag>,
    },
    {
      title: 'Ngày tạo',
      dataIndex: 'createdOnDate',
      key: 'createdOnDate',
      width: 160,
      render: (v?: string) => formatViDateTime(v),
    },
    {
      title: 'Thao tác',
      key: 'actions',
      width: 110,
      render: (_: unknown, record) => (
        <Space size={4}>
          <Tooltip title="Mở chi tiết dự án con">
            <Button size="small" icon={<EyeOutlined />} onClick={() => openProjectDetail(record)} />
          </Tooltip>
          <Tooltip title="Mở trên bản đồ">
            <Button
              size="small"
              icon={<CompassOutlined />}
              onClick={() => window.open(`/vi/geodetic/projects/${record.id}/tiles`, '_blank', 'noopener,noreferrer')}
            />
          </Tooltip>
        </Space>
      ),
    },
  ];

  const permissionColumns: ColumnsType<AdminProjectPermission> = [
    {
      title: 'STT',
      key: 'stt',
      width: 55,
      align: 'center',
      render: (_: unknown, __: AdminProjectPermission, index: number) => index + 1,
    },
    {
      title: 'Tên đăng nhập',
      dataIndex: 'loginName',
      key: 'loginName',
      width: 160,
      render: (v: string) => <Text strong>{v || '—'}</Text>,
    },
    {
      title: 'Họ và tên',
      dataIndex: 'fullName',
      key: 'fullName',
      width: 180,
      render: (v: string) => v || '—',
    },
    {
      title: 'Email',
      dataIndex: 'email',
      key: 'email',
      width: 200,
      ellipsis: true,
      render: (v?: string) => v || '—',
    },
    {
      title: 'Số điện thoại',
      dataIndex: 'phone',
      key: 'phone',
      width: 130,
      render: (v?: string) => v || '—',
    },
    {
      title: 'Vai trò',
      dataIndex: 'role',
      key: 'role',
      width: 155,
      render: (role: string) => <Tag color={ROLE_TAG_COLOR[role.toUpperCase()] ?? 'blue'}>{role}</Tag>,
    },
    {
      title: 'Ngày gán',
      dataIndex: 'createdAt',
      key: 'createdAt',
      width: 155,
      render: (v?: string) => formatViDateTime(v),
    },
    {
      title: 'Thao tác',
      key: 'actions',
      width: 90,
      align: 'center',
      render: (_: unknown, record) => (
        <Popconfirm
          title={`Gỡ người dùng "${record.loginName || record.fullName}" khỏi dự án?`}
          onConfirm={() => handleRemoveProjectUser(record.id)}
          okText="Gỡ"
          cancelText="Hủy"
          okButtonProps={{ danger: true }}
        >
          <Button size="small" danger icon={<DeleteOutlined />} />
        </Popconfirm>
      ),
    },
  ];

  const auditColumns: ColumnsType<AdminAuditLog> = [
    {
      title: 'STT',
      key: 'stt',
      width: 55,
      align: 'center',
      render: (_: unknown, __: AdminAuditLog, index: number) =>
        (auditPage - 1) * auditPageSize + index + 1,
    },
    {
      title: 'Thời gian',
      dataIndex: 'createdOnDate',
      key: 'createdOnDate',
      width: 155,
      render: (v: string) => formatViDateTime(v),
    },
    {
      title: 'Người thực hiện',
      dataIndex: 'userName',
      key: 'userName',
      width: 150,
      render: (v?: string, r?: AdminAuditLog) => <Text strong>{v || r?.fullName || 'System'}</Text>,
    },
    {
      title: 'Hành động',
      dataIndex: 'action',
      key: 'action',
      width: 190,
      render: (v: string) => <Tag color="blue">{v}</Tag>,
    },
    {
      title: 'Đối tượng / Chi tiết',
      key: 'details',
      render: (_: unknown, r) => (
        <div>
          {r.resourceName && <div>{r.resourceName}</div>}
          {r.details && (
            <Text type="secondary" style={{ fontSize: 12 }}>
              {r.details}
            </Text>
          )}
          {!r.resourceName && !r.details && <Text type="secondary">—</Text>}
        </div>
      ),
    },
    {
      title: 'Địa chỉ IP',
      dataIndex: 'ipAddress',
      key: 'ipAddress',
      width: 130,
      render: (v?: string) => v || '—',
    },
  ];

  const columns: ColumnsType<AdminProject> = [
    {
      title: 'Tên dự án',
      dataIndex: 'name',
      key: 'name',
      width: 260,
      render: (val: string, record) => (
        <Space direction="vertical" size={2}>
          <Text strong style={{ cursor: 'pointer', color: '#14171a' }} onClick={() => openProjectDetail(record)}>
            {val}
          </Text>
          {record.description && (
            <Text type="secondary" ellipsis style={{ maxWidth: 240, fontSize: 12 }}>
              {record.description}
            </Text>
          )}
        </Space>
      ),
    },
    {
      title: 'Địa chỉ / Tỉnh thành',
      key: 'location',
      width: 220,
      render: (_: unknown, r) => (
        <div>
          <div>{r.address || '—'}</div>
          {r.province && <Tag style={{ marginTop: 4 }}>{r.province}</Tag>}
        </div>
      ),
    },
    {
      title: 'Loại dự án',
      dataIndex: 'projectType',
      key: 'projectType',
      width: 130,
      render: (val?: string) => <Tag color="red">{val || 'GEODETIC'}</Tag>,
    },
    {
      title: 'Chia sẻ công khai',
      dataIndex: 'isShareLink',
      key: 'isShareLink',
      width: 140,
      render: (shared?: boolean) =>
        shared ? <Tag color="success">Đang bật</Tag> : <Tag>Tắt</Tag>,
    },
    {
      title: 'Ngày tạo',
      dataIndex: 'createdOnDate',
      key: 'createdOnDate',
      width: 165,
      render: (val?: string) => formatViDateTime(val),
    },
    {
      title: 'Thao tác',
      key: 'actions',
      fixed: 'right',
      width: 185,
      render: (_: unknown, record) => (
        <Space size={4}>
          <Tooltip title="Xem chi tiết dự án (6 tab)">
            <Button
              size="small"
              type="primary"
              ghost
              icon={<EyeOutlined />}
              onClick={() => openProjectDetail(record)}
            />
          </Tooltip>
          <Tooltip title="Mở trên bản đồ">
            <Button
              size="small"
              icon={<CompassOutlined />}
              onClick={() => navigate(`/vi/geodetic/projects/${record.id}/tiles`)}
            />
          </Tooltip>
          <Tooltip title="Chỉnh sửa">
            <Button
              size="small"
              icon={<EditOutlined />}
              onClick={() => openEditModal(record)}
            />
          </Tooltip>
          <Tooltip title="Xóa dự án">
            <Popconfirm
              title={`Xóa dự án "${record.name}"?`}
              onConfirm={() => handleDeleteProject(record)}
              okText="Xóa"
              cancelText="Hủy"
              okButtonProps={{ danger: true }}
            >
              <Button size="small" danger icon={<DeleteOutlined />} />
            </Popconfirm>
          </Tooltip>
        </Space>
      ),
    },
  ];

  return (
    <Card
      bordered={false}
      style={{ borderRadius: 12, boxShadow: '0 2px 8px rgba(15, 23, 42, 0.04)' }}
    >
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 12,
          marginBottom: 20,
        }}
      >
        <div>
          <Title level={4} style={{ margin: 0 }}>
            Quản lý dự án
          </Title>
          <Text type="secondary">
            Quản lý toàn bộ dự án trắc địa, tài nguyên 2D/3D/Pointcloud/CAD và quy chủ đất
          </Text>
        </div>
        <Space wrap>
          <Input
            allowClear
            placeholder="Tìm theo tên dự án, địa chỉ, tỉnh..."
            prefix={<SearchOutlined style={{ color: '#94a3b8' }} />}
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            onPressEnter={fetchProjects}
            style={{ width: 280 }}
          />
          <Button icon={<ReloadOutlined />} onClick={fetchProjects} loading={loading}>
            Làm mới
          </Button>
          <Button type="primary" icon={<PlusOutlined />} onClick={() => openCreateModal(null)}>
            Thêm dự án
          </Button>
        </Space>
      </div>

      <Table<AdminProject>
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={projects}
        scroll={{ x: 1100 }}
        pagination={{
          current: page,
          pageSize,
          total,
          showSizeChanger: true,
          showTotal: (t) => `Tổng ${t} dự án`,
          onChange: (nextPage, nextSize) => {
            setPage(nextPage);
            setPageSize(nextSize);
          },
        }}
      />

      {/* Create / Edit Project (and Sub-project) Modal */}
      <Modal
        title={
          editingProject
            ? `Cập nhật dự án: ${editingProject.name}`
            : parentProjectForCreate
              ? `Thêm dự án con thuộc "${parentProjectForCreate.name}"`
              : 'Tạo dự án mới'
        }
        open={modalOpen}
        onCancel={() => {
          setModalOpen(false);
          setParentProjectForCreate(null);
        }}
        onOk={() => form.submit()}
        confirmLoading={submitting}
        okText={editingProject ? 'Lưu thay đổi' : 'Tạo dự án'}
        cancelText="Hủy"
        width={620}
        destroyOnClose
      >
        {parentProjectForCreate && (
          <Alert
            type="info"
            showIcon
            style={{ marginBottom: 16 }}
            message={`Dự án cha: ${parentProjectForCreate.name}`}
          />
        )}
        <Form form={form} layout="vertical" onFinish={handleSaveProject}>
          <Form.Item
            name="name"
            label="Tên dự án"
            rules={[{ required: true, message: 'Vui lòng nhập tên dự án' }]}
          >
            <Input placeholder="vd: Đo đạc địa chính xã Hải Hậu" />
          </Form.Item>

          <Row gutter={12}>
            <Col span={12}>
              <Form.Item name="province" label="Tỉnh / Thành phố">
                <Input placeholder="vd: Nam Định" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="projectType" label="Loại dự án">
                <Select
                  options={[
                    { label: 'Trắc địa số (GEODETIC)', value: 'GEODETIC' },
                    { label: 'Địa chính (CADASTRAL)', value: 'CADASTRAL' },
                    { label: 'Hạ tầng đô thị (URBAN)', value: 'URBAN' },
                  ]}
                />
              </Form.Item>
            </Col>
          </Row>

          <Form.Item name="address" label="Địa chỉ chi tiết">
            <Input placeholder="Huyện / Xã / Khu vực đo đạc" />
          </Form.Item>

          <Row gutter={12}>
            <Col span={12}>
              <Form.Item name="meridian" label="Kinh tuyến trục (VN-2000)">
                <Select options={MERIDIAN_OPTIONS} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="isShareLink" label="Cho phép chia sẻ công khai" valuePropName="checked">
                <Switch checkedChildren="Bật" unCheckedChildren="Tắt" />
              </Form.Item>
            </Col>
          </Row>

          <Form.Item name="modalities" label="Phân hệ dữ liệu">
            <Select
              mode="multiple"
              options={[
                { label: '2D Ortho Tiles', value: '2D' },
                { label: '3D Mesh', value: '3D' },
                { label: 'Pointcloud LiDAR', value: 'Pointcloud' },
                { label: 'VR360', value: 'VR360' },
              ]}
            />
          </Form.Item>

          <Form.Item name="description" label="Mô tả">
            <Input.TextArea rows={3} placeholder="Mô tả phạm vi, mục tiêu dự án..." />
          </Form.Item>
        </Form>
      </Modal>

      {/* Project Detail 6-Tab Drawer */}
      <Drawer
        title={
          <Space>
            <FolderOpenOutlined style={{ color: '#d9232e' }} />
            <span>Chi tiết dự án: {selectedProject?.name}</span>
          </Space>
        }
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        width={1140}
        extra={
          selectedProject && (
            <Space>
              <Button
                icon={<ReloadOutlined />}
                onClick={() => {
                  loadProjectDetail(selectedProject);
                  fetchProjectAuditLogs(selectedProject.id, auditPage, auditPageSize, auditSearch);
                }}
              >
                Làm mới
              </Button>
              <Button
                type="primary"
                icon={<ExportOutlined />}
                onClick={() =>
                  window.open(
                    `/vi/geodetic/projects/${selectedProject.id}/tiles`,
                    '_blank',
                    'noopener,noreferrer',
                  )
                }
              >
                Xem dự án trên trang public
              </Button>
            </Space>
          )
        }
      >
        <Spin spinning={detailLoading}>
          <Tabs
            activeKey={activeTab}
            onChange={setActiveTab}
            items={[
              {
                key: 'subprojects',
                label: (
                  <Space size={6}>
                    <ApartmentOutlined />
                    <span>Dự án con ({subProjects.length})</span>
                  </Space>
                ),
                children: (
                  <Space direction="vertical" size={16} style={{ width: '100%' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <Text type="secondary">
                        Danh sách dự án thành phần trực thuộc dự án "{selectedProject?.name}"
                      </Text>
                      <Button
                        type="primary"
                        icon={<PlusOutlined />}
                        onClick={() => openCreateModal(selectedProject)}
                      >
                        + Thêm dự án con
                      </Button>
                    </div>
                    {subProjects.length === 0 ? (
                      <Empty description="Dự án chưa có dự án con nào" style={{ padding: '32px 0' }} />
                    ) : (
                      <Table<AdminProject>
                        rowKey="id"
                        size="small"
                        columns={subProjectColumns}
                        dataSource={subProjects}
                        pagination={{ pageSize: 10 }}
                      />
                    )}
                  </Space>
                ),
              },
              {
                key: 'resources',
                label: (
                  <Space size={6}>
                    <FolderOpenOutlined />
                    <span>Tài nguyên ({allResources.length})</span>
                  </Space>
                ),
                children: (
                  <Space direction="vertical" size={16} style={{ width: '100%' }}>
                    <div
                      style={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        justifyContent: 'space-between',
                        alignItems: 'flex-start',
                        gap: 12,
                      }}
                    >
                      <Space size={[6, 8]} wrap style={{ flex: 1 }}>
                        {RESOURCE_FILTER_PILLS.map((pill) => {
                          const isActive = resourceFilter === pill.key;
                          const count = pillCounts[pill.key] ?? 0;
                          return (
                            <Tag.CheckableTag
                              key={pill.key}
                              checked={isActive}
                              onChange={() => setResourceFilter(pill.key)}
                              style={{
                                padding: '4px 10px',
                                borderRadius: 999,
                                border: isActive ? '1px solid #d9232e' : '1px solid #e2e8f0',
                                background: isActive ? '#d9232e' : '#f8fafc',
                                color: isActive ? '#fff' : '#334155',
                                fontWeight: isActive ? 600 : 400,
                              }}
                            >
                              {pill.label} ({count})
                            </Tag.CheckableTag>
                          );
                        })}
                      </Space>
                      <Button type="primary" icon={<UploadOutlined />} onClick={openUploadModal}>
                        Thêm tài nguyên mới
                      </Button>
                    </div>

                    {filteredResources.length === 0 ? (
                      <Empty
                        description="Không có tài nguyên phù hợp với bộ lọc hiện tại"
                        style={{ padding: '32px 0' }}
                      />
                    ) : (
                      <Table<AdminProjectResourceItem>
                        rowKey="id"
                        size="small"
                        columns={resourceColumns}
                        dataSource={filteredResources}
                        pagination={{ pageSize: 10, showSizeChanger: true }}
                        scroll={{ x: 900 }}
                      />
                    )}
                  </Space>
                ),
              },
              {
                key: 'info',
                label: (
                  <Space size={6}>
                    <InfoCircleOutlined />
                    <span>Thông tin dự án</span>
                  </Space>
                ),
                children: (
                  <Space direction="vertical" size={20} style={{ width: '100%' }}>
                    <Row gutter={[16, 16]}>
                      <Col xs={12} sm={8} md={4}>
                        <Card size="small">
                          <Statistic
                            title="Tổng file"
                            value={processingSummary.totalFiles}
                            prefix={<FileTextOutlined />}
                          />
                        </Card>
                      </Col>
                      <Col xs={12} sm={8} md={5}>
                        <Card size="small">
                          <Statistic
                            title="Hoàn thành"
                            value={processingSummary.completed}
                            valueStyle={{ color: '#16a34a' }}
                            prefix={<CheckCircleOutlined />}
                          />
                        </Card>
                      </Col>
                      <Col xs={12} sm={8} md={5}>
                        <Card size="small">
                          <Statistic
                            title="Đang xử lý"
                            value={processingSummary.processing}
                            valueStyle={{ color: '#2563eb' }}
                            prefix={<SyncOutlined spin={processingSummary.processing > 0} />}
                          />
                        </Card>
                      </Col>
                      <Col xs={12} sm={8} md={5}>
                        <Card size="small">
                          <Statistic
                            title="Chờ xử lý"
                            value={processingSummary.pending}
                            valueStyle={{ color: '#d97706' }}
                            prefix={<ClockCircleOutlined />}
                          />
                        </Card>
                      </Col>
                      <Col xs={12} sm={8} md={5}>
                        <Card size="small">
                          <Statistic
                            title="Lỗi"
                            value={processingSummary.failed}
                            valueStyle={{ color: '#dc2626' }}
                            prefix={<ExclamationCircleOutlined />}
                          />
                        </Card>
                      </Col>
                    </Row>

                    <Card size="small" title="Tiến độ xử lý tổng thể">
                      <Progress
                        percent={processingSummary.completionPercent}
                        status={
                          processingSummary.failed > 0 && processingSummary.completed === 0
                            ? 'exception'
                            : processingSummary.completionPercent === 100
                              ? 'success'
                              : 'active'
                        }
                        strokeColor="#d9232e"
                      />
                      <Text type="secondary" style={{ fontSize: 12 }}>
                        {processingSummary.completed} / {processingSummary.totalFiles} tài nguyên đã xử lý hoàn tất
                      </Text>
                    </Card>

                    <Card size="small" title="Phân bổ theo loại tài nguyên">
                      {processingSummary.breakdown.length === 0 ? (
                        <Empty description="Chưa có dữ liệu tài nguyên" />
                      ) : (
                        <Table
                          rowKey="type"
                          size="small"
                          pagination={false}
                          dataSource={processingSummary.breakdown}
                          columns={[
                            {
                              title: 'Loại tài nguyên',
                              dataIndex: 'type',
                              key: 'type',
                              render: (t: string) => <Tag color="geekblue">{t}</Tag>,
                            },
                            { title: 'Tổng số', dataIndex: 'total', key: 'total', width: 100, align: 'center' },
                            {
                              title: 'Hoàn thành',
                              dataIndex: 'completed',
                              key: 'completed',
                              width: 110,
                              align: 'center',
                              render: (v: number) => <Tag color="success">{v}</Tag>,
                            },
                            {
                              title: 'Đang xử lý',
                              dataIndex: 'processing',
                              key: 'processing',
                              width: 110,
                              align: 'center',
                              render: (v: number) => <Tag color="processing">{v}</Tag>,
                            },
                            {
                              title: 'Chờ xử lý',
                              dataIndex: 'pending',
                              key: 'pending',
                              width: 110,
                              align: 'center',
                              render: (v: number) => <Tag color="warning">{v}</Tag>,
                            },
                            {
                              title: 'Lỗi',
                              dataIndex: 'failed',
                              key: 'failed',
                              width: 90,
                              align: 'center',
                              render: (v: number) => <Tag color="error">{v}</Tag>,
                            },
                          ]}
                        />
                      )}
                    </Card>

                    <Descriptions bordered size="small" column={2} title="Hồ sơ thông tin dự án">
                      <Descriptions.Item label="Mã dự án">
                        <Text code>{selectedProject?.id}</Text>
                      </Descriptions.Item>
                      <Descriptions.Item label="Tên dự án">
                        {selectedProject?.name}
                      </Descriptions.Item>
                      <Descriptions.Item label="Địa chỉ">
                        {selectedProject?.address || '—'}
                      </Descriptions.Item>
                      <Descriptions.Item label="Tỉnh / Thành phố">
                        {selectedProject?.province || '—'}
                      </Descriptions.Item>
                      <Descriptions.Item label="Loại dự án">
                        {selectedProject?.projectType || 'GEODETIC'}
                      </Descriptions.Item>
                      <Descriptions.Item label="Ngày tạo">
                        {formatViDateTime(selectedProject?.createdOnDate)}
                      </Descriptions.Item>
                      <Descriptions.Item label="Mô tả" span={2}>
                        {selectedProject?.description || 'Chưa có mô tả'}
                      </Descriptions.Item>
                    </Descriptions>
                  </Space>
                ),
              },
              {
                key: 'report',
                label: (
                  <Space size={6}>
                    <BarChartOutlined />
                    <span>Báo cáo nhanh</span>
                  </Space>
                ),
                children: (
                  <Space direction="vertical" size={20} style={{ width: '100%' }}>
                    <Row gutter={[16, 16]}>
                      <Col xs={12} sm={8} md={4}>
                        <Card size="small">
                          <Statistic
                            title="Hôm nay"
                            value={quickReport.todayCount}
                            valueStyle={{ color: '#d9232e' }}
                          />
                        </Card>
                      </Col>
                      <Col xs={12} sm={8} md={5}>
                        <Card size="small">
                          <Statistic title="Tuần này" value={quickReport.weekCount} />
                        </Card>
                      </Col>
                      <Col xs={12} sm={8} md={5}>
                        <Card size="small">
                          <Statistic title="Tổng tài nguyên" value={quickReport.totalResourcesCount} />
                        </Card>
                      </Col>
                      <Col xs={12} sm={8} md={5}>
                        <Card size="small">
                          <Statistic title="Bản vẽ CAD" value={quickReport.cadCount} />
                        </Card>
                      </Col>
                      <Col xs={12} sm={8} md={5}>
                        <Card size="small">
                          <Statistic title="Quy chủ đất" value={quickReport.parcelOwnersCount} />
                        </Card>
                      </Col>
                    </Row>

                    <Card
                      size="small"
                      title="Tóm tắt báo cáo tổng hợp"
                      extra={
                        <Button size="small" icon={<CopyOutlined />} onClick={handleCopyReport}>
                          Sao chép báo cáo
                        </Button>
                      }
                    >
                      <pre
                        style={{
                          margin: 0,
                          padding: 14,
                          background: '#f8fafc',
                          border: '1px solid #e2e8f0',
                          borderRadius: 8,
                          fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
                          fontSize: 13,
                          lineHeight: 1.6,
                          whiteSpace: 'pre-wrap',
                          color: '#1e293b',
                        }}
                      >
                        {quickReport.reportText}
                      </pre>
                    </Card>
                  </Space>
                ),
              },
              {
                key: 'users',
                label: (
                  <Space size={6}>
                    <TeamOutlined />
                    <span>Người dùng ({projectPermissions.length})</span>
                  </Space>
                ),
                children: (
                  <Space direction="vertical" size={16} style={{ width: '100%' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <Text type="secondary">
                        Danh sách người dùng được phân quyền truy cập và thao tác trên dự án
                      </Text>
                      <Button type="primary" icon={<UserAddOutlined />} onClick={openAssignUserModal}>
                        Gán người dùng
                      </Button>
                    </div>
                    {projectPermissions.length === 0 ? (
                      <Empty description="Chưa có người dùng nào được gán vào dự án" style={{ padding: '32px 0' }} />
                    ) : (
                      <Table<AdminProjectPermission>
                        rowKey="id"
                        size="small"
                        loading={permissionsLoading}
                        columns={permissionColumns}
                        dataSource={projectPermissions}
                        pagination={{ pageSize: 10 }}
                        scroll={{ x: 900 }}
                      />
                    )}
                  </Space>
                ),
              },
              {
                key: 'audit',
                label: (
                  <Space size={6}>
                    <HistoryOutlined />
                    <span>Nhật ký hoạt động ({auditTotal})</span>
                  </Space>
                ),
                children: (
                  <Space direction="vertical" size={16} style={{ width: '100%' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
                      <Input
                        allowClear
                        placeholder="Tìm theo người thực hiện, hành động, IP..."
                        prefix={<SearchOutlined style={{ color: '#94a3b8' }} />}
                        value={auditSearch}
                        onChange={(e) => setAuditSearch(e.target.value)}
                        onPressEnter={() => {
                          if (!selectedProject) return;
                          setAuditPage(1);
                          fetchProjectAuditLogs(selectedProject.id, 1, auditPageSize, auditSearch);
                        }}
                        style={{ width: 320 }}
                      />
                      <Button
                        icon={<ReloadOutlined />}
                        loading={auditLoading}
                        onClick={() =>
                          selectedProject &&
                          fetchProjectAuditLogs(selectedProject.id, auditPage, auditPageSize, auditSearch)
                        }
                      >
                        Làm mới nhật ký
                      </Button>
                    </div>
                    <Table<AdminAuditLog>
                      rowKey="id"
                      size="small"
                      loading={auditLoading}
                      columns={auditColumns}
                      dataSource={auditLogs}
                      scroll={{ x: 860 }}
                      pagination={{
                        current: auditPage,
                        pageSize: auditPageSize,
                        total: auditTotal,
                        showSizeChanger: true,
                        showTotal: (t) => `Tổng ${t} nhật ký`,
                        onChange: (nextPage, nextSize) => {
                          setAuditPage(nextPage);
                          setAuditPageSize(nextSize);
                          if (selectedProject) {
                            fetchProjectAuditLogs(selectedProject.id, nextPage, nextSize, auditSearch);
                          }
                        },
                      }}
                    />
                  </Space>
                ),
              },
            ]}
          />
        </Spin>
      </Drawer>

      {/* Upload Resource Modal */}
      <Modal
        title={`Thêm tài nguyên mới — ${selectedProject?.name ?? ''}`}
        open={uploadModalOpen}
        onCancel={() => setUploadModalOpen(false)}
        onOk={() => uploadForm.submit()}
        confirmLoading={uploadingResource}
        okText="Tải lên"
        cancelText="Hủy"
        width={600}
        destroyOnClose
      >
        <Form form={uploadForm} layout="vertical" onFinish={handleUploadResource}>
          <Form.Item
            name="resourceType"
            label="Loại tài nguyên"
            rules={[{ required: true, message: 'Vui lòng chọn loại tài nguyên' }]}
          >
            <Select options={UPLOAD_RESOURCE_TYPES} placeholder="Chọn loại tài nguyên" />
          </Form.Item>

          <Form.Item name="name" label="Tên hiển thị (tùy chọn)">
            <Input placeholder="Mặc định lấy theo tên tệp tải lên" />
          </Form.Item>

          <Row gutter={12}>
            <Col span={12}>
              <Form.Item name="centralMeridian" label="Kinh tuyến trục (VN-2000)">
                <Select allowClear options={MERIDIAN_OPTIONS} placeholder="Chọn kinh tuyến trục" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="objectHeight" label="Cao độ / Độ cao vật thể (m)">
                <InputNumber style={{ width: '100%' }} step={0.1} placeholder="0" />
              </Form.Item>
            </Col>
          </Row>

          {resources && resources.resourceGroups.length > 0 && (
            <Form.Item name="groupId" label="Nhóm tài nguyên (tùy chọn)">
              <Select
                allowClear
                placeholder="Chọn nhóm tài nguyên"
                options={resources.resourceGroups.map((g) => ({ label: g.name, value: g.id }))}
              />
            </Form.Item>
          )}

          <Form.Item label="Tệp tài nguyên" required>
            <Upload.Dragger
              maxCount={1}
              fileList={uploadFileList}
              beforeUpload={() => false}
              onChange={({ fileList }) => setUploadFileList(fileList.slice(-1))}
            >
              <p className="ant-upload-drag-icon">
                <InboxOutlined />
              </p>
              <p className="ant-upload-text">Nhấp hoặc kéo thả tệp vào khu vực này để tải lên</p>
              <p className="ant-upload-hint">
                Hỗ trợ 3D Mesh (.zip), Pointcloud (.las/.laz), CAD (.dxf/.dwg/.dgn), GeoTIFF, Shapefile, KML/KMZ (tối đa 500MB)
              </p>
            </Upload.Dragger>
          </Form.Item>
        </Form>
      </Modal>

      {/* Assign User to Project Modal */}
      <Modal
        title={`Gán người dùng vào dự án — ${selectedProject?.name ?? ''}`}
        open={assignModalOpen}
        onCancel={() => setAssignModalOpen(false)}
        onOk={() => assignForm.submit()}
        confirmLoading={assignSubmitting}
        okText="Xác nhận gán"
        cancelText="Hủy"
        width={520}
        destroyOnClose
      >
        <Form form={assignForm} layout="vertical" onFinish={handleAssignUser}>
          <Form.Item
            name="userId"
            label="Chọn người dùng"
            rules={[{ required: true, message: 'Vui lòng chọn người dùng' }]}
          >
            <Select
              showSearch
              loading={usersLoading}
              placeholder="Tìm theo tên đăng nhập, họ tên hoặc email..."
              optionFilterProp="label"
              options={allUsers.map((u) => ({
                value: u.id,
                label: `${u.userName} — ${u.name}${u.email ? ` (${u.email})` : ''}`,
              }))}
            />
          </Form.Item>

          <Form.Item
            name="role"
            label="Vai trò trong dự án"
            rules={[{ required: true, message: 'Vui lòng chọn vai trò' }]}
          >
            <Select options={PROJECT_USER_ROLES} placeholder="Chọn vai trò" />
          </Form.Item>
        </Form>
      </Modal>
    </Card>
  );
};
