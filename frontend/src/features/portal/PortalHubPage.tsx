import React, { useState } from 'react';
import { Avatar, Button, Card, Col, Dropdown, Form, Input, Modal, Row, Typography, message } from 'antd';
import {
  ApartmentOutlined,
  AreaChartOutlined,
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

interface ModuleCardProps {
  title: string;
  description: string;
  icon: React.ReactNode;
  iconGradient: string;
  onClick: () => void;
}

const ModuleCard: React.FC<ModuleCardProps> = ({ title, description, icon, iconGradient, onClick }) => (
  <Card
    hoverable
    onClick={onClick}
    style={{
      height: '100%',
      borderRadius: 14,
      border: '1px solid #e2e8f0',
      borderTop: '3px solid #d9232e',
    }}
    styles={{ body: { padding: 24, display: 'flex', flexDirection: 'column', height: '100%' } }}
  >
    <div
      style={{
        width: 52,
        height: 52,
        borderRadius: 12,
        background: iconGradient,
        color: '#fff',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontSize: 24,
        marginBottom: 16,
      }}
    >
      {icon}
    </div>
    <Title level={4} style={{ marginTop: 0, marginBottom: 6 }}>
      {title}
    </Title>
    <Text type="secondary" style={{ lineHeight: 1.55 }}>
      {description}
    </Text>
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
    <div style={{ minHeight: '100vh', background: '#f2f5f9', display: 'flex', flexDirection: 'column' }}>
      <header
        style={{
          height: 64,
          background: '#ffffff',
          borderBottom: '1px solid #e5e9f0',
          padding: '0 28px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span className="brand-heading" style={{ fontSize: 26, fontWeight: 700, color: '#14171a' }}>
            3<span style={{ color: '#d9232e' }}>dg</span>
          </span>
          <span style={{ fontSize: 12, fontWeight: 700, letterSpacing: 1.5, color: '#64748b' }}>PLATFORM</span>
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
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer' }}>
            <Avatar style={{ background: '#d9232e' }}>{user?.fullName?.[0] ?? 'U'}</Avatar>
            <Text strong>{user?.fullName ?? user?.username}</Text>
          </div>
        </Dropdown>
      </header>

      <main style={{ flex: 1, maxWidth: 1280, width: '100%', margin: '0 auto', padding: '44px 24px' }}>
        <Title level={2} style={{ marginBottom: 8 }}>
          Chào mừng trở lại, {user?.fullName}
        </Title>
        <Text type="secondary" style={{ fontSize: 15, display: 'block', marginBottom: 32 }}>
          Chọn phân hệ làm việc trong nền tảng 3DGIS — Digital Twin
        </Text>

        <Row gutter={[20, 20]}>
          {SPATIAL_MODULES.map((mod) => (
            <Col key={mod.key} xs={24} sm={12} md={8} lg={6}>
              <ModuleCard
                title={mod.title}
                description={mod.description}
                icon={mod.icon}
                iconGradient="linear-gradient(135deg, #16181d 0%, #d9232e 100%)"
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
                iconGradient="linear-gradient(135deg, #d9232e 0%, #16181d 100%)"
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
