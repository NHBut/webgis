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
          height: 54,
          background: '#14171a',
          color: '#ffffff',
          padding: '0 16px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          borderBottom: '1px solid #2d3748',
          flexShrink: 0,
        }}
      >
        <Space size={14}>
          <Button
            type="text"
            icon={<ArrowLeftOutlined style={{ color: '#fff' }} />}
            onClick={() => navigate('/vi/geodetic')}
          />
          <Text strong style={{ color: '#ffffff', fontSize: 15 }}>
            {project.name}
          </Text>
        </Space>

        <Space size={6}>
          {TABS.map((t) => {
            const active = activeTab === t.key;
            return (
              <Button
                key={t.key}
                type={active ? 'primary' : 'text'}
                danger={active}
                size="middle"
                style={{ color: active ? '#fff' : '#cbd5e1', fontWeight: 600 }}
                onClick={() =>
                  navigate(
                    `/vi/geodetic/projects/${project.id}/${t.key}?lng=${camera.lng.toFixed(6)}&lat=${camera.lat.toFixed(6)}&zoom=${Math.round(camera.zoom)}`,
                  )
                }
              >
                {t.label}
              </Button>
            );
          })}
        </Space>

        <Space size={8}>
          <Button
            icon={<DatabaseOutlined />}
            onClick={() => setLayersOpen(true)}
            style={{ background: '#262b33', color: '#fff', borderColor: '#3a424e' }}
          >
            Dữ liệu dự án
          </Button>
          <Button
            icon={<ShareAltOutlined />}
            onClick={() => setShareOpen(true)}
            style={{ background: '#262b33', color: '#fff', borderColor: '#3a424e' }}
          >
            Chia sẻ dự án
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
