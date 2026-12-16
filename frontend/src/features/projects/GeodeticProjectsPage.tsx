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
    <Layout style={{ minHeight: '100vh' }}>
      <Sider
        collapsible
        collapsed={collapsed}
        collapsedWidth={68}
        width={220}
        trigger={null}
        theme="light"
        style={{ borderRight: '1px solid #e5e9f0' }}
      >
        <div
          style={{
            height: 64,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            borderBottom: '1px solid #e5e9f0',
            cursor: 'pointer',
          }}
          onClick={() => navigate('/vi')}
          title="Về trang chủ 3dg"
        >
          <span className="brand-heading" style={{ fontSize: 24, fontWeight: 700, color: '#14171a' }}>
            3<span style={{ color: '#d9232e' }}>dg</span>
          </span>
        </div>
        <Menu mode="inline" selectedKeys={[activeModule.key]} items={sidebarItems} style={{ borderInlineEnd: 'none' }} />
      </Sider>

      <Layout>
        <Header
          style={{
            background: '#ffffff',
            borderBottom: '1px solid #e5e9f0',
            padding: '0 24px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <Space>
            <Button
              type="text"
              icon={collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
              onClick={() => setCollapsed(!collapsed)}
            />
            <Title level={4} style={{ margin: 0 }}>
              {activeModule.title}
            </Title>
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
            <Space style={{ cursor: 'pointer' }}>
              <Avatar style={{ background: '#d9232e' }}>{user?.fullName?.[0] ?? 'U'}</Avatar>
              <Text strong>{user?.fullName}</Text>
            </Space>
          </Dropdown>
        </Header>

        <Content style={{ padding: 24, background: '#f2f5f9' }}>
          {/* Search + Create */}
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: 12,
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: 16,
            }}
          >
            <Space wrap>
              <Input
                placeholder="Tìm kiếm dự án theo tên, mô tả, hoặc tag..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onPressEnter={fetchProjects}
                style={{ width: 340 }}
                prefix={<SearchOutlined />}
                allowClear
              />
              <Button type="primary" danger onClick={fetchProjects}>
                Tìm kiếm
              </Button>
            </Space>

            <Button type="primary" icon={<PlusOutlined />} className="btn-gradient-primary" onClick={() => setCreateOpen(true)}>
              Tạo dự án mới
            </Button>
          </div>

          {/* Resource-type filter pills */}
          <div style={{ display: 'flex', gap: 8, marginBottom: 24, flexWrap: 'wrap' }}>
            {MODALITIES.map((m) => {
              const active = modality === m.key;
              return (
                <Button
                  key={m.key}
                  type={active ? 'primary' : 'default'}
                  danger={active}
                  shape="round"
                  onClick={() => setModality(m.key)}
                  style={
                    active
                      ? { background: '#d9232e', borderColor: '#d9232e', fontWeight: 600 }
                      : { borderColor: '#d0d7e2', color: '#475569' }
                  }
                >
                  {m.label}
                </Button>
              );
            })}
          </div>

          {/* Project Grid */}
          {pagedProjects.length === 0 && !loading ? (
            <Empty description="Không tìm thấy dự án nào" />
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: 20 }}>
              {pagedProjects.map((p) => {
                const coords = `?lng=${p.center.lng}&lat=${p.center.lat}&zoom=${p.center.zoom}`;
                return (
                  <Card
                    key={p.id}
                    hoverable
                    onClick={() => navigate(`/vi/geodetic/projects/${p.id}/tiles${coords}`)}
                    style={{ borderRadius: 12, overflow: 'hidden', cursor: 'pointer' }}
                    cover={
                      <div style={{ height: 185, position: 'relative', overflow: 'hidden' }}>
                        <img
                          src={p.thumbnailUrl}
                          alt={p.name}
                          style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                        />
                        <div style={{ position: 'absolute', top: 10, left: 10, display: 'flex', gap: 6 }}>
                          <Tag color="red">VN-2000 ({p.meridian})</Tag>
                        </div>
                      </div>
                    }
                  >
                    <Text type="secondary" style={{ fontSize: 11, fontWeight: 600 }}>
                      NGÀY TẠO {new Date(p.createdAt).toLocaleDateString('vi-VN')}
                    </Text>
                    <Title level={5} style={{ marginTop: 4, marginBottom: 8 }}>
                      {p.name}
                    </Title>
                    <Text type="secondary" ellipsis={{ tooltip: p.description }} style={{ display: 'block', marginBottom: 14 }}>
                      {p.description || 'Dự án dữ liệu không gian 2D/3D'}
                    </Text>

                    <Space size={6} wrap>
                      {QUICK_JUMPS.map((jump) => {
                        const hasModality = p.modalities?.includes(jump.modality);
                        return (
                          <Tooltip key={jump.key} title={jump.tooltip}>
                            <Button
                              size="small"
                              type={jump.key === '2d' ? 'primary' : 'default'}
                              danger={jump.key === '2d'}
                              style={
                                jump.key !== '2d' && hasModality
                                  ? { borderColor: '#d9232e', color: '#d9232e', fontWeight: 600 }
                                  : { fontWeight: 600 }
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

          <div style={{ marginTop: 24, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text type="secondary">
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
