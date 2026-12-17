import React, { useEffect, useState } from 'react';
import { Button, Space, Spin, Typography, message } from 'antd';
import { ArrowLeftOutlined, DatabaseOutlined, ShareAltOutlined } from '@ant-design/icons';
import { Outlet, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { api } from '../../core/api/client';
import type { Project } from '../../core/types';
import { ProjectLayersModal } from './ProjectLayersModal';
import { ShareProjectModal } from './ShareProjectModal';

const { Text } = Typography;

export interface WorkspaceOutletContext {
  project: Project;
  refreshProject: () => Promise<void>;
  camera: { lat: number; lng: number; zoom: number };
  setCamera: (cam: { lat: number; lng: number; zoom: number }) => void;
}

const TABS = [
  { key: 'tiles', label: '2D Tiles' },
  { key: '3d-mesh', label: '3D Mesh' },
  { key: 'pointcloud', label: 'Pointcloud' },
  { key: 'parcel-owner', label: 'Quy chủ đất' },
];

export const ProjectWorkspaceLayout: React.FC = () => {
  const { projectId } = useParams<{ projectId: string }>();
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [project, setProject] = useState<Project | null>(null);
  const [shareOpen, setShareOpen] = useState(false);
  const [layersOpen, setLayersOpen] = useState(false);
  const [hoveredTab, setHoveredTab] = useState<string | null>(null);
  const [backHovered, setBackHovered] = useState(false);

  const [camera, setCameraState] = useState({
    lat: Number(searchParams.get('lat') ?? 20.0685),
    lng: Number(searchParams.get('lng') ?? 106.1025),
    zoom: Number(searchParams.get('zoom') ?? 17),
  });

  const refreshProject = async () => {
    if (!projectId) return;
    try {
      const res = await api.get<Project>(`/projects/${projectId}`);
      setProject(res.data);
      if (!searchParams.get('lat')) {
        setCameraState(res.data.center);
      }
    } catch {
      message.error('Không tìm thấy dự án.');
      navigate('/vi/geodetic');
    }
  };

  useEffect(() => {
    refreshProject();
  }, [projectId]);

  const setCamera = (cam: { lat: number; lng: number; zoom: number }) => {
    setCameraState(cam);
    setSearchParams(
      {
        lng: cam.lng.toFixed(6),
        lat: cam.lat.toFixed(6),
        zoom: String(Math.round(cam.zoom)),
      },
      { replace: true },
    );
  };

  const activeTab = TABS.find((t) => location.pathname.endsWith(`/${t.key}`))?.key ?? 'tiles';

  if (!project) {
    return (
      <div style={{ height: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <Spin size="large" tip="Đang tải không gian làm việc..." />
      </div>
    );
  }

  return (
    <div style={{ height: '100vh', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
      {/* Top Workspace Bar */}
      <header
        style={{
          height: 52,
          background: 'linear-gradient(180deg, #0f172a 0%, #111827 100%)',
          color: '#f8fafc',
          padding: '0 14px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
          boxShadow: '0 4px 16px rgba(15, 23, 42, 0.28)',
          position: 'relative',
          zIndex: 20,
          flexShrink: 0,
        }}
      >
        {/* Left: Back Button & Project Breadcrumb */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0, flex: '1 1 0' }}>
          <Button
            type="text"
            size="small"
            aria-label="Quay lại danh sách dự án"
            icon={<ArrowLeftOutlined style={{ color: '#e2e8f0', fontSize: 14 }} />}
            onClick={() => navigate('/vi/geodetic')}
            onMouseEnter={() => setBackHovered(true)}
            onMouseLeave={() => setBackHovered(false)}
            style={{
              width: 32,
              height: 32,
              borderRadius: 8,
              background: backHovered ? 'rgba(255, 255, 255, 0.12)' : 'rgba(255, 255, 255, 0.06)',
              border: '1px solid rgba(255, 255, 255, 0.1)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              transition: 'background 0.18s ease, border-color 0.18s ease',
              flexShrink: 0,
            }}
          />
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
            <Text
              style={{
                color: '#94a3b8',
                fontSize: 12,
                fontWeight: 500,
                letterSpacing: '0.02em',
                whiteSpace: 'nowrap',
              }}
            >
              Dự án
            </Text>
            <span style={{ color: 'rgba(148, 163, 184, 0.45)', fontSize: 12 }}>/</span>
            <Text
              strong
              ellipsis={{ tooltip: project.name }}
              style={{
                color: '#f8fafc',
                fontSize: 14,
                fontWeight: 600,
                letterSpacing: '-0.01em',
                maxWidth: 280,
              }}
            >
              {project.name}
            </Text>
          </div>
        </div>

        {/* Center: Modern Segmented Pill Tabs */}
        <nav
          aria-label="Chế độ xem dự án"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 2,
            padding: 3,
            borderRadius: 999,
            background: 'rgba(255, 255, 255, 0.06)',
            border: '1px solid rgba(255, 255, 255, 0.09)',
            boxShadow: 'inset 0 1px 2px rgba(0, 0, 0, 0.25)',
            flexShrink: 0,
          }}
        >
          {TABS.map((t) => {
            const active = activeTab === t.key;
            const hovered = hoveredTab === t.key;
            return (
              <button
                key={t.key}
                type="button"
                onMouseEnter={() => setHoveredTab(t.key)}
                onMouseLeave={() => setHoveredTab(null)}
                onClick={() =>
                  navigate(
                    `/vi/geodetic/projects/${project.id}/${t.key}?lng=${camera.lng.toFixed(6)}&lat=${camera.lat.toFixed(6)}&zoom=${Math.round(camera.zoom)}`,
                  )
                }
                style={{
                  height: 30,
                  padding: '0 14px',
                  borderRadius: 999,
                  border: 'none',
                  cursor: 'pointer',
                  fontSize: 12.5,
                  fontWeight: 600,
                  letterSpacing: '0.01em',
                  whiteSpace: 'nowrap',
                  color: active ? '#ffffff' : hovered ? '#f8fafc' : '#cbd5e1',
                  background: active
                    ? 'linear-gradient(135deg, #e11d48 0%, #d9232e 100%)'
                    : hovered
                      ? 'rgba(255, 255, 255, 0.08)'
                      : 'transparent',
                  boxShadow: active ? '0 2px 10px rgba(217, 35, 46, 0.42)' : 'none',
                  transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
                }}
              >
                {t.label}
              </button>
            );
          })}
        </nav>

        {/* Right: Data & Share Actions */}
        <Space size={8} style={{ flex: '1 1 0', justifyContent: 'flex-end' }}>
          <Button
            size="small"
            icon={<DatabaseOutlined />}
            onClick={() => setLayersOpen(true)}
            style={{
              height: 32,
              padding: '0 12px',
              borderRadius: 8,
              background: 'rgba(255, 255, 255, 0.07)',
              color: '#e2e8f0',
              borderColor: 'rgba(255, 255, 255, 0.14)',
              fontWeight: 500,
              fontSize: 12.5,
            }}
          >
            Dữ liệu dự án
          </Button>
          <Button
            type="primary"
            size="small"
            icon={<ShareAltOutlined />}
            onClick={() => setShareOpen(true)}
            style={{
              height: 32,
              padding: '0 14px',
              borderRadius: 8,
              background: 'linear-gradient(135deg, #e11d48 0%, #d9232e 100%)',
              borderColor: '#d9232e',
              color: '#ffffff',
              fontWeight: 600,
              fontSize: 12.5,
              boxShadow: '0 2px 10px rgba(217, 35, 46, 0.38)',
            }}
          >
            Chia sẻ
          </Button>
        </Space>
      </header>

      {/* Main Viewport */}
      <div style={{ flex: 1, position: 'relative', overflow: 'hidden' }}>
        <Outlet context={{ project, refreshProject, camera, setCamera } satisfies WorkspaceOutletContext} />
      </div>

      <ShareProjectModal
        projectId={project.id}
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        currentCamera={camera}
      />

      <ProjectLayersModal
        project={project}
        open={layersOpen}
        onClose={() => setLayersOpen(false)}
        onRefresh={refreshProject}
      />
    </div>
  );
};
