import React, { useState } from 'react';
import { Avatar, Button, Card, Col, Dropdown, Form, Input, Modal, Row, Tag, Typography, message } from 'antd';
import {
  ApartmentOutlined,
  AreaChartOutlined,
  ArrowRightOutlined,
  BorderOutlined,
  CompassOutlined,
  DeploymentUnitOutlined,
  HistoryOutlined,
  KeyOutlined,
  LogoutOutlined,
  NumberOutlined,
  RadarChartOutlined,
  SafetyCertificateOutlined,
  SettingOutlined,
  UserOutlined,
} from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { api } from '../../core/api/client';

const { Title, Text } = Typography;

export interface SpatialModule {
  key: string;
  title: string;
  description: string;
  path: string;
  icon: React.ReactNode;
}

export const SPATIAL_MODULES: SpatialModule[] = [
  {
    key: 'geodetic',
    title: 'Trắc địa số',
    description: 'Quản lý dữ liệu không gian & bản đồ 3D',
    path: '/vi/geodetic',
    icon: <CompassOutlined />,
  },
  {
    key: 'timelapse',
    title: 'Timelapse',
    description: 'Theo dõi & phân tích hình ảnh theo thời gian',
    path: '/vi/geodetic?module=timelapse',
    icon: <HistoryOutlined />,
  },
  {
    key: 'saban',
    title: 'Sa bàn ảo',
    description: 'Khám phá dự án với mô hình 3D tương tác',
    path: '/vi/geodetic?module=saban',
    icon: <DeploymentUnitOutlined />,
  },
  {
    key: 'dothi',
    title: 'Quản lý đô thị',
    description: 'Theo dõi hạ tầng & quy hoạch đô thị 3D',
    path: '/vi/geodetic?module=dothi',
    icon: <ApartmentOutlined />,
  },
  {
    key: 'rung',
    title: 'Sinh khối rừng',
    description: 'Phân tích độ cao tán & sinh khối lâm nghiệp',
    path: '/vi/geodetic?module=rung',
    icon: <AreaChartOutlined />,
  },
  {
    key: 'diahinh',
    title: 'Bản đồ địa hình',
    description: 'Dữ liệu DEM, đường đồng mức & phân tích độ dốc',
    path: '/vi/geodetic?module=diahinh',
    icon: <RadarChartOutlined />,
  },
  {
    key: 'xaphuong',
    title: 'Bản đồ xã phường',
    description: 'Dữ liệu hành chính & ranh giới địa chính xã/phường',
    path: '/vi/geodetic?module=xaphuong',
    icon: <BorderOutlined />,
  },
  {
    key: 'sonha',
    title: 'Đánh số nhà',
    description: 'Quản lý địa chỉ số & gắn biển số nhà trên bản đồ',
    path: '/vi/geodetic?module=sonha',
    icon: <NumberOutlined />,
  },
];

const MODULE_GRADIENTS: Record<string, string> = {
  geodetic: 'linear-gradient(135deg, #0f172a 0%, #d9232e 100%)',
  timelapse: 'linear-gradient(135deg, #1e293b 0%, #0284c7 100%)',
  saban: 'linear-gradient(135deg, #0f172a 0%, #4f46e5 100%)',
  dothi: 'linear-gradient(135deg, #1e293b 0%, #0d9488 100%)',
  rung: 'linear-gradient(135deg, #14532d 0%, #16a34a 100%)',
  diahinh: 'linear-gradient(135deg, #0f172a 0%, #ea580c 100%)',
  xaphuong: 'linear-gradient(135deg, #1e293b 0%, #9333ea 100%)',
  sonha: 'linear-gradient(135deg, #0f172a 0%, #e11d48 100%)',
};

interface ModuleCardProps {
  title: string;
  description: string;
  icon: React.ReactNode;
  iconGradient: string;
  badge?: string;
  onClick: () => void;
}

const ModuleCard: React.FC<ModuleCardProps> = ({ title, description, icon, iconGradient, badge, onClick }) => (
  <Card
    hoverable
    onClick={onClick}
    className="geotwin-card-hover"
    style={{
      height: '100%',
      borderRadius: 14,
      border: '1px solid #e2e8f0',
      background: '#ffffff',
      boxShadow: '0 2px 10px rgba(15, 23, 42, 0.03)',
    }}
    styles={{ body: { padding: 24, display: 'flex', flexDirection: 'column', height: '100%' } }}
  >
    <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 18 }}>
      <div
        style={{
          width: 50,
          height: 50,
          borderRadius: 12,
          background: iconGradient,
          color: '#ffffff',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: 22,
          boxShadow: '0 8px 18px rgba(15, 23, 42, 0.14)',
        }}
      >
        {icon}
      </div>
      {badge && (
        <Tag
          color="red"
          style={{
            margin: 0,
            borderRadius: 999,
            fontSize: 11,
            fontWeight: 600,
            padding: '1px 10px',
          }}
        >
          {badge}
        </Tag>
      )}
    </div>

    <Title level={4} style={{ marginTop: 0, marginBottom: 6, fontSize: 17, fontWeight: 700, color: '#0f172a' }}>
      {title}
    </Title>
    <Text type="secondary" style={{ lineHeight: 1.55, fontSize: 13.5, flex: 1 }}>
      {description}
    </Text>

    <div
      style={{
        marginTop: 18,
        paddingTop: 12,
        borderTop: '1px solid #f1f5f9',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        fontSize: 12.5,
        fontWeight: 600,
        color: '#d9232e',
      }}
    >
      <span>Truy cập phân hệ</span>
      <ArrowRightOutlined style={{ fontSize: 12 }} />
    </div>
  </Card>
);

export const PortalHubPage: React.FC = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [pwdOpen, setPwdOpen] = useState(false);
  const [pwdForm] = Form.useForm();

  const handleChangePwd = async (values: { oldPassword: string; newPassword: string }) => {
    try {
      await api.post('/authentication/change-password', values);
      message.success('Đổi mật khẩu thành công.');
      setPwdOpen(false);
      pwdForm.resetFields();
    } catch (err: any) {
      message.error(err?.response?.data?.message ?? 'Đổi mật khẩu thất bại.');
    }
  };

  return (
    <div style={{ minHeight: '100vh', background: '#f8fafc', display: 'flex', flexDirection: 'column' }}>
      {/* Sleek Sticky Top Navbar */}
      <header
        className="glass-panel"
        style={{
          height: 64,
          position: 'sticky',
          top: 0,
          zIndex: 50,
          borderTop: 'none',
          borderLeft: 'none',
          borderRight: 'none',
          borderBottom: '1px solid #e2e8f0',
          padding: '0 28px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <span className="brand-heading" style={{ fontSize: 25, fontWeight: 800, color: '#0f172a' }}>
            3<span style={{ color: '#d9232e' }}>dg</span>
          </span>
          <span
            style={{
              fontSize: 11,
              fontWeight: 700,
              letterSpacing: '0.12em',
              color: '#475569',
              background: '#f1f5f9',
              padding: '3px 8px',
              borderRadius: 6,
            }}
          >
            PLATFORM
          </span>
          <span
            style={{
              fontSize: 11.5,
              fontWeight: 600,
              color: '#64748b',
              borderLeft: '1px solid #e2e8f0',
              paddingLeft: 12,
            }}
          >
            VN-2000 · EPSG:3405
          </span>
        </div>

        <Dropdown
          menu={{
            items: [
              {
                key: 'profile',
                icon: <UserOutlined />,
                label: 'Thông tin cá nhân',
                onClick: () => message.info(`${user?.fullName} (${user?.username})`),
              },
              {
                key: 'settings',
                icon: <SettingOutlined />,
                label: 'Cài đặt',
                onClick: () => message.info('Hệ thống đang sử dụng hệ tọa độ VN-2000 (EPSG:3405).'),
              },
              { key: 'pwd', icon: <KeyOutlined />, label: 'Đổi mật khẩu', onClick: () => setPwdOpen(true) },
              { type: 'divider' },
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
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              cursor: 'pointer',
              padding: '4px 10px',
              borderRadius: 10,
              border: '1px solid #e2e8f0',
              background: '#ffffff',
            }}
          >
            <Avatar size={32} style={{ background: '#d9232e', fontWeight: 700 }}>
              {(user?.fullName?.[0] ?? user?.username?.[0] ?? 'U').toUpperCase()}
            </Avatar>
            <div style={{ lineHeight: 1.2 }}>
              <Text strong style={{ display: 'block', fontSize: 13, color: '#0f172a' }}>
                {user?.fullName ?? user?.username}
              </Text>
              <Text type="secondary" style={{ fontSize: 11, textTransform: 'uppercase' }}>
                {user?.role ?? 'member'}
              </Text>
            </div>
          </div>
        </Dropdown>
      </header>

      <main style={{ flex: 1, maxWidth: 1280, width: '100%', margin: '0 auto', padding: '28px 24px 48px' }}>
        {/* Compact Dark-Slate Hero Banner */}
        <section
          style={{
            position: 'relative',
            overflow: 'hidden',
            background: '#0b1120',
            borderRadius: 16,
            padding: '28px 32px',
            marginBottom: 28,
            color: '#f8fafc',
            boxShadow: '0 16px 38px rgba(15, 23, 42, 0.14)',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 20,
          }}
        >
          <div
            aria-hidden="true"
            style={{
              position: 'absolute',
              inset: 0,
              background:
                'radial-gradient(circle at 12% 20%, rgba(217, 35, 46, 0.28) 0%, transparent 45%), radial-gradient(circle at 88% 75%, rgba(56, 189, 248, 0.16) 0%, transparent 48%)',
              pointerEvents: 'none',
            }}
          />
          <svg
            aria-hidden="true"
            viewBox="0 0 900 220"
            preserveAspectRatio="none"
            style={{
              position: 'absolute',
              inset: 0,
              width: '100%',
              height: '100%',
              opacity: 0.16,
              pointerEvents: 'none',
            }}
          >
            <path
              d="M0,150 C180,90 360,200 540,120 C700,50 810,130 900,90"
              fill="none"
              stroke="#cbd5e1"
              strokeWidth="1.2"
            />
            <path
              d="M0,185 C200,125 380,220 560,155 C720,95 820,165 900,130"
              fill="none"
              stroke="#d9232e"
              strokeWidth="1.1"
            />
          </svg>

          <div style={{ position: 'relative', zIndex: 1, maxWidth: 680 }}>
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                fontSize: 11,
                fontWeight: 700,
                letterSpacing: '0.1em',
                color: '#fda4af',
                background: 'rgba(217, 35, 46, 0.18)',
                border: '1px solid rgba(217, 35, 46, 0.35)',
                padding: '4px 10px',
                borderRadius: 999,
                marginBottom: 12,
              }}
            >
              NỀN TẢNG BẢN SAO SỐ 3D GIS
            </div>
            <Title level={2} style={{ margin: '0 0 6px 0', color: '#ffffff', fontWeight: 700, fontSize: 28 }}>
              Chào mừng trở lại, {user?.fullName ?? user?.username}
            </Title>
            <Text style={{ fontSize: 14.5, color: '#cbd5e1' }}>
              Chọn phân hệ làm việc trong nền tảng 3DGIS — Digital Twin
            </Text>
          </div>

          <div style={{ position: 'relative', zIndex: 1, display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <Button
              type="primary"
              className="btn-gradient-primary"
              icon={<CompassOutlined />}
              onClick={() => navigate('/vi/geodetic')}
              style={{ height: 42, paddingInline: 18, borderRadius: 10 }}
            >
              Mở Trắc địa số
            </Button>
            {user?.role === 'admin' && (
              <Button
                ghost
                icon={<SafetyCertificateOutlined />}
                onClick={() => navigate('/admin/users')}
                style={{
                  height: 42,
                  paddingInline: 16,
                  borderRadius: 10,
                  color: '#f8fafc',
                  borderColor: 'rgba(255, 255, 255, 0.25)',
                }}
              >
                Quản trị hệ thống
              </Button>
            )}
          </div>
        </section>

        {/* Modules Grid */}
        <Row gutter={[20, 20]}>
          {SPATIAL_MODULES.map((mod) => (
            <Col key={mod.key} xs={24} sm={12} md={8} lg={6}>
              <ModuleCard
                title={mod.title}
                description={mod.description}
                icon={mod.icon}
                iconGradient={MODULE_GRADIENTS[mod.key] ?? 'linear-gradient(135deg, #0f172a 0%, #d9232e 100%)'}
                onClick={() => navigate(mod.path)}
              />
            </Col>
          ))}

          {user?.role === 'admin' && (
            <Col xs={24} sm={12} md={8} lg={6}>
              <ModuleCard
                title="Quản trị hệ thống (Admin)"
                description="Quản lý người dùng, dự án, phân quyền RBAC, điều hướng, danh mục, Zalo OA, nhật ký hoạt động & cấu hình hệ thống."
                icon={<SafetyCertificateOutlined />}
                iconGradient="linear-gradient(135deg, #d9232e 0%, #0f172a 100%)"
                badge="Admin"
                onClick={() => navigate('/admin/users')}
              />
            </Col>
          )}
        </Row>
      </main>

      <Modal title="Đổi mật khẩu" open={pwdOpen} onCancel={() => setPwdOpen(false)} footer={null}>
        <Form form={pwdForm} layout="vertical" onFinish={handleChangePwd}>
          <Form.Item name="oldPassword" label="Mật khẩu hiện tại" rules={[{ required: true }]}>
            <Input.Password />
          </Form.Item>
          <Form.Item name="newPassword" label="Mật khẩu mới" rules={[{ required: true, min: 6 }]}>
            <Input.Password />
          </Form.Item>
          <Button type="primary" htmlType="submit" block className="btn-gradient-primary">
            Cập nhật mật khẩu
          </Button>
        </Form>
      </Modal>
    </div>
  );
};
