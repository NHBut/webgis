import React, { useEffect, useState } from 'react';
import {
  Avatar,
  Button,
  Card,
  Dropdown,
  Empty,
  Form,
  Input,
  Layout,
  Menu,
  Modal,
  Pagination,
  Select,
  Space,
  Tag,
  Tooltip,
  Typography,
  message,
} from 'antd';
import {
  HomeOutlined,
  LogoutOutlined,
  MenuFoldOutlined,
  MenuUnfoldOutlined,
  PlusOutlined,
  SearchOutlined,
} from '@ant-design/icons';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../../core/api/client';
import type { Project } from '../../core/types';
import { useAuth } from '../auth/AuthContext';
import { SPATIAL_MODULES } from '../portal/PortalHubPage';

const { Header, Sider, Content } = Layout;
const { Title, Text } = Typography;

const PAGE_SIZE = 12;

const MODALITIES = [
  { key: 'ALL', label: 'Tất cả' },
  { key: '2D', label: '2D' },
  { key: '3D', label: '3D' },
  { key: 'Pointcloud', label: 'Pointcloud' },
  { key: 'VR360', label: 'VR360' },
] as const;

interface QuickJumpDef {
  key: string;
  label: string;
  modality: Project['modalities'][number];
  tooltip: string;
  buildUrl: (project: Project, coords: string) => string;
}

const QUICK_JUMPS: QuickJumpDef[] = [
  {
    key: '2d',
    label: '2D',
    modality: '2D',
    tooltip: 'Xem bản đồ 2D Tiles',
    buildUrl: (p, coords) => `/vi/geodetic/projects/${p.id}/tiles${coords}`,
  },
  {
    key: '3d',
    label: '3D',
    modality: '3D',
    tooltip: 'Xem mô hình 3D Mesh',
    buildUrl: (p, coords) => `/vi/geodetic/projects/${p.id}/3d-mesh${coords}`,
  },
  {
    key: 'pc',
    label: 'PC',
    modality: 'Pointcloud',
    tooltip: 'Xem dữ liệu Pointcloud',
    buildUrl: (p, coords) => `/vi/geodetic/projects/${p.id}/pointcloud${coords}`,
  },
  {
    key: 'vr',
    label: 'VR',
    modality: 'VR360',
    tooltip: 'Xem VR360 trên bản đồ',
    buildUrl: (p) =>
      `/vi/geodetic/projects/${p.id}/tiles?vr=1&lng=${p.center.lng}&lat=${p.center.lat}&zoom=${p.center.zoom}`,
  },
];

export const GeodeticProjectsPage: React.FC = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [collapsed, setCollapsed] = useState(true);
  const [projects, setProjects] = useState<Project[]>([]);
  const [search, setSearch] = useState('');
  const [modality, setModality] = useState<string>('ALL');
  const [currentPage, setCurrentPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [brokenThumbs, setBrokenThumbs] = useState<Record<string, boolean>>({});
  const [form] = Form.useForm();

  const moduleParam = searchParams.get('module');
  const activeModule = SPATIAL_MODULES.find((m) => m.key === moduleParam) ?? SPATIAL_MODULES[0];

  const fetchProjects = async () => {
    setLoading(true);
    try {
      const res = await api.get<{ items: Project[] }>('/projects', {
        params: {
          q: search.trim() || undefined,
          modality: modality === 'ALL' ? undefined : modality,
        },
      });
      setProjects(res.data.items);
      setCurrentPage(1);
    } catch {
      message.error('Không thể tải danh sách dự án.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProjects();
  }, [modality]);

  const handleCreate = async (values: any) => {
    try {
      await api.post('/projects', {
        name: values.name,
        description: values.description,
        meridian: values.meridian || '105-0',
        modalities: values.modalities || ['2D', '3D', 'Pointcloud', 'VR360'],
        tags: values.tags ? String(values.tags).split(',').map((s) => s.trim()) : [],
      });
      message.success('Tạo dự án thành công!');
      setCreateOpen(false);
      form.resetFields();
      fetchProjects();
    } catch {
      message.error('Không thể tạo dự án.');
    }
  };

  const sidebarItems = [
    {
      key: 'home',
      icon: <HomeOutlined />,
      label: 'Trang chủ',
      title: 'Trang chủ',
      onClick: () => navigate('/vi'),
    },
    ...SPATIAL_MODULES.map((mod) => ({
      key: mod.key,
      icon: mod.icon,
      label: mod.title,
      title: mod.title,
      onClick: () => navigate(mod.path),
    })),
  ];

  const pagedProjects = projects.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  return (
    <Layout style={{ minHeight: '100vh', background: '#f8fafc' }}>
      <Sider
        collapsible
        collapsed={collapsed}
        collapsedWidth={72}
        width={232}
        trigger={null}
        theme="dark"
        className="geotwin-dark-sider geotwin-dark-scroll"
        style={{
          background: '#0f172a',
          borderRight: '1px solid rgba(255, 255, 255, 0.06)',
          position: 'sticky',
          top: 0,
          height: '100vh',
          overflowY: 'auto',
        }}
      >
        <div
          style={{
            height: 64,
            display: 'flex',
            alignItems: 'center',
            justifyContent: collapsed ? 'center' : 'flex-start',
            padding: collapsed ? '0 12px' : '0 20px',
            borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
            cursor: 'pointer',
            gap: 10,
          }}
          onClick={() => navigate('/vi')}
          title="Về trang chủ 3dg"
        >
          <span className="brand-heading" style={{ fontSize: 24, fontWeight: 800, color: '#ffffff' }}>
            3<span style={{ color: '#d9232e' }}>dg</span>
          </span>
          {!collapsed && (
            <span style={{ fontSize: 10.5, fontWeight: 700, letterSpacing: '0.14em', color: '#94a3b8' }}>
              3DGIS
            </span>
          )}
        </div>
        <Menu
          theme="dark"
          mode="inline"
          selectedKeys={[activeModule.key]}
          items={sidebarItems}
          style={{ borderInlineEnd: 'none', padding: '12px 0' }}
        />
      </Sider>

      <Layout style={{ background: '#f8fafc', minWidth: 0 }}>
        <Header
          style={{
            height: 64,
            background: '#ffffff',
            borderBottom: '1px solid #e2e8f0',
            boxShadow: '0 1px 3px rgba(15, 23, 42, 0.03)',
            padding: '0 24px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            position: 'sticky',
            top: 0,
            zIndex: 40,
          }}
        >
          <Space size={12}>
            <Button
              type="text"
              icon={collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
              onClick={() => setCollapsed(!collapsed)}
              style={{ color: '#334155', fontSize: 16 }}
            />
            <span
              style={{
                width: 4,
                height: 18,
                borderRadius: 2,
                background: '#d9232e',
                display: 'inline-block',
              }}
            />
            <Title level={4} style={{ margin: 0, fontWeight: 700, color: '#0f172a', fontSize: 17 }}>
              {activeModule.title}
            </Title>
            <Tag
              style={{
                margin: 0,
                borderRadius: 999,
                background: '#f1f5f9',
                border: '1px solid #e2e8f0',
                color: '#475569',
                fontWeight: 600,
              }}
            >
              {projects.length} dự án
            </Tag>
          </Space>

          <Dropdown
            menu={{
              items: [
                {
                  key: 'logout',
                  icon: <LogoutOutlined />,
                  label: 'Đăng xuất',
                  danger: true,
                  onClick: () => {
                    logout();
                    navigate('/vi/auth/login');
                  },
                },
              ],
            }}
          >
            <Space
              style={{
                cursor: 'pointer',
                padding: '4px 10px',
                borderRadius: 10,
                border: '1px solid #e2e8f0',
                background: '#ffffff',
              }}
            >
              <Avatar size={30} style={{ background: '#d9232e', fontWeight: 700 }}>
                {(user?.fullName?.[0] ?? user?.username?.[0] ?? 'U').toUpperCase()}
              </Avatar>
              <Text strong style={{ fontSize: 13, color: '#0f172a' }}>
                {user?.fullName ?? user?.username}
              </Text>
            </Space>
          </Dropdown>
        </Header>

        <Content style={{ padding: 24, background: '#f8fafc' }}>
          {/* Refined Filter & Search Bar */}
          <div
            style={{
              background: '#ffffff',
              border: '1px solid #e2e8f0',
              borderRadius: 14,
              padding: '16px 18px',
              marginBottom: 24,
              boxShadow: '0 2px 10px rgba(15, 23, 42, 0.03)',
            }}
          >
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                gap: 12,
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: 14,
              }}
            >
              <Space wrap>
                <Input
                  placeholder="Tìm kiếm dự án theo tên, mô tả, hoặc tag..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  onPressEnter={fetchProjects}
                  style={{ width: 340, maxWidth: '100%' }}
                  prefix={<SearchOutlined style={{ color: '#94a3b8' }} />}
                  allowClear
                />
                <Button type="primary" danger onClick={fetchProjects} style={{ borderRadius: 10 }}>
                  Tìm kiếm
                </Button>
              </Space>

              <Button
                type="primary"
                icon={<PlusOutlined />}
                className="btn-gradient-primary"
                onClick={() => setCreateOpen(true)}
                style={{ borderRadius: 10 }}
              >
                Tạo dự án mới
              </Button>
            </div>

            {/* Resource-type filter pills */}
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              <Text type="secondary" style={{ fontSize: 12, fontWeight: 600, marginRight: 4 }}>
                Định dạng:
              </Text>
              {MODALITIES.map((m) => {
                const active = modality === m.key;
                return (
                  <Button
                    key={m.key}
                    size="small"
                    type={active ? 'primary' : 'default'}
                    danger={active}
                    shape="round"
                    onClick={() => setModality(m.key)}
                    style={
                      active
                        ? {
                            background: '#d9232e',
                            borderColor: '#d9232e',
                            fontWeight: 600,
                            paddingInline: 14,
                            height: 30,
                          }
                        : {
                            borderColor: '#e2e8f0',
                            background: '#f8fafc',
                            color: '#475569',
                            fontWeight: 500,
                            paddingInline: 14,
                            height: 30,
                          }
                    }
                  >
                    {m.label}
                  </Button>
                );
              })}
            </div>
          </div>

          {/* Project Grid */}
          {pagedProjects.length === 0 && !loading ? (
            <div
              style={{
                background: '#ffffff',
                border: '1px solid #e2e8f0',
                borderRadius: 14,
                padding: 48,
              }}
            >
              <Empty description="Không tìm thấy dự án nào" />
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: 20 }}>
              {pagedProjects.map((p) => {
                const coords = `?lng=${p.center.lng}&lat=${p.center.lat}&zoom=${p.center.zoom}`;
                const showImg = Boolean(p.thumbnailUrl) && !brokenThumbs[p.id];
                return (
                  <Card
                    key={p.id}
                    hoverable
                    className="geotwin-card-hover"
                    onClick={() => navigate(`/vi/geodetic/projects/${p.id}/tiles${coords}`)}
                    style={{
                      borderRadius: 14,
                      overflow: 'hidden',
                      cursor: 'pointer',
                      border: '1px solid #e2e8f0',
                      background: '#ffffff',
                    }}
                    styles={{ body: { padding: '16px 18px 18px' } }}
                    cover={
                      <div
                        style={{
                          aspectRatio: '16 / 9',
                          position: 'relative',
                          overflow: 'hidden',
                          background: 'linear-gradient(135deg, #0b1120 0%, #1e293b 60%, #450a0a 100%)',
                        }}
                      >
                        {/* Topographic SVG Backdrop */}
                        <svg
                          aria-hidden="true"
                          viewBox="0 0 400 225"
                          preserveAspectRatio="none"
                          style={{
                            position: 'absolute',
                            inset: 0,
                            width: '100%',
                            height: '100%',
                            opacity: 0.28,
                          }}
                        >
                          <path
                            d="M0,130 C90,80 170,170 260,110 C320,70 360,120 400,90"
                            fill="none"
                            stroke="#94a3b8"
                            strokeWidth="1.2"
                          />
                          <path
                            d="M0,165 C110,120 190,195 290,145 C340,120 375,155 400,140"
                            fill="none"
                            stroke="#d9232e"
                            strokeWidth="1.2"
                          />
                          <circle cx="310" cy="70" r="46" fill="none" stroke="#cbd5e1" strokeWidth="0.8" strokeDasharray="3 4" />
                        </svg>

                        {showImg && (
                          <img
                            src={p.thumbnailUrl}
                            alt={p.name}
                            onError={() => setBrokenThumbs((prev) => ({ ...prev, [p.id]: true }))}
                            style={{
                              position: 'relative',
                              width: '100%',
                              height: '100%',
                              objectFit: 'cover',
                              display: 'block',
                            }}
                          />
                        )}

                        <div
                          style={{
                            position: 'absolute',
                            inset: 0,
                            background: 'linear-gradient(180deg, rgba(15,23,42,0.18) 0%, rgba(15,23,42,0.62) 100%)',
                            pointerEvents: 'none',
                          }}
                        />

                        <div style={{ position: 'absolute', top: 10, left: 10, right: 10, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                          <Tag
                            style={{
                              margin: 0,
                              background: 'rgba(15, 23, 42, 0.78)',
                              backdropFilter: 'blur(6px)',
                              border: '1px solid rgba(255, 255, 255, 0.16)',
                              color: '#f8fafc',
                              fontWeight: 600,
                              fontSize: 11,
                              borderRadius: 999,
                            }}
                          >
                            VN-2000 ({p.meridian})
                          </Tag>

                          <Tag
                            style={{
                              margin: 0,
                              background: 'rgba(217, 35, 46, 0.9)',
                              border: 'none',
                              color: '#ffffff',
                              fontWeight: 700,
                              fontSize: 10.5,
                              borderRadius: 999,
                            }}
                          >
                            {p.modalities?.length ?? 0} lớp dữ liệu
                          </Tag>
                        </div>
                      </div>
                    }
                  >
                    <Text
                      type="secondary"
                      style={{
                        fontSize: 11,
                        fontWeight: 700,
                        letterSpacing: '0.05em',
                        color: '#64748b',
                      }}
                    >
                      NGÀY TẠO {new Date(p.createdAt).toLocaleDateString('vi-VN')}
                    </Text>
                    <Title
                      level={5}
                      style={{
                        marginTop: 4,
                        marginBottom: 6,
                        fontWeight: 700,
                        color: '#0f172a',
                        fontSize: 16,
                      }}
                    >
                      {p.name}
                    </Title>
                    <Text
                      type="secondary"
                      ellipsis={{ tooltip: p.description }}
                      style={{ display: 'block', marginBottom: 14, fontSize: 13 }}
                    >
                      {p.description || 'Dự án dữ liệu không gian 2D/3D'}
                    </Text>

                    <Space size={6} wrap>
                      {QUICK_JUMPS.map((jump) => {
                        const hasModality = p.modalities?.includes(jump.modality);
                        const isPrimary = jump.key === '2d';
                        return (
                          <Tooltip key={jump.key} title={jump.tooltip}>
                            <Button
                              size="small"
                              shape="round"
                              type={isPrimary ? 'primary' : 'default'}
                              danger={isPrimary}
                              style={
                                isPrimary
                                  ? { fontWeight: 700, paddingInline: 11 }
                                  : hasModality
                                    ? {
                                        borderColor: 'rgba(217, 35, 46, 0.45)',
                                        color: '#d9232e',
                                        background: 'rgba(217, 35, 46, 0.05)',
                                        fontWeight: 700,
                                        paddingInline: 11,
                                      }
                                    : {
                                        borderColor: '#e2e8f0',
                                        color: '#64748b',
                                        fontWeight: 600,
                                        paddingInline: 11,
                                      }
                              }
                              onClick={(e) => {
                                e.stopPropagation();
                                navigate(jump.buildUrl(p, coords));
                              }}
                            >
                              {jump.label}
                            </Button>
                          </Tooltip>
                        );
                      })}
                      <Button
                        size="small"
                        shape="round"
                        style={{
                          borderColor: '#cbd5e1',
                          color: '#0f172a',
                          fontWeight: 600,
                          paddingInline: 12,
                        }}
                        onClick={(e) => {
                          e.stopPropagation();
                          navigate(`/vi/geodetic/projects/${p.id}/parcel-owner${coords}`);
                        }}
                      >
                        Quy chủ
                      </Button>
                    </Space>
                  </Card>
                );
              })}
            </div>
          )}

          <div
            style={{
              marginTop: 24,
              display: 'flex',
              flexWrap: 'wrap',
              gap: 12,
              justifyContent: 'space-between',
              alignItems: 'center',
            }}
          >
            <Text type="secondary" style={{ fontSize: 13 }}>
              Hiển thị {String(pagedProjects.length).padStart(2, '0')} / {projects.length} dự án
            </Text>
            <Pagination
              current={currentPage}
              total={projects.length}
              pageSize={PAGE_SIZE}
              showSizeChanger={false}
              onChange={(page) => setCurrentPage(page)}
            />
          </div>
        </Content>
      </Layout>

      <Modal title="Tạo dự án Trắc địa số mới" open={createOpen} onCancel={() => setCreateOpen(false)} footer={null}>
        <Form form={form} layout="vertical" onFinish={handleCreate} initialValues={{ meridian: '105-0', modalities: ['2D', '3D', 'Pointcloud', 'VR360'] }}>
          <Form.Item name="name" label="Tên dự án" rules={[{ required: true, message: 'Nhập tên dự án' }]}>
            <Input placeholder="VD: Xã Gia Vân - Ninh Bình" />
          </Form.Item>
          <Form.Item name="description" label="Mô tả">
            <Input.TextArea rows={3} />
          </Form.Item>
          <Form.Item name="meridian" label="Kinh tuyến trục VN-2000">
            <Select
              options={[
                { value: '105-0', label: '105°00\' (Ninh Bình, Hà Nội, Nam Định)' },
                { value: '105-45', label: '105°45\' (TP.HCM, Đồng Nai)' },
                { value: '107-45', label: '107°45\' (Đà Nẵng, Quảng Nam)' },
              ]}
            />
          </Form.Item>
          <Form.Item name="tags" label="Tags (ngăn cách bằng dấu phẩy)">
            <Input placeholder="Ninh Bình, UAV, Địa chính" />
          </Form.Item>
          <Button type="primary" htmlType="submit" block className="btn-gradient-primary">
            Tạo dự án
          </Button>
        </Form>
      </Modal>
    </Layout>
  );
};
