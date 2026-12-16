import React, { useMemo, useState } from 'react';
import {
  Avatar,
  Button,
  Dropdown,
  Layout,
  Menu,
  Space,
  Tag,
  Tooltip,
  Typography,
} from 'antd';
import type { MenuProps } from 'antd';
import {
  ApartmentOutlined,
  AppstoreOutlined,
  AuditOutlined,
  CloudUploadOutlined,
  FileSyncOutlined,
  FileTextOutlined,
  FolderOpenOutlined,
  HomeOutlined,
  LogoutOutlined,
  MenuFoldOutlined,
  MenuUnfoldOutlined,
  MessageOutlined,
  SafetyCertificateOutlined,
  SettingOutlined,
  SwapOutlined,
  TeamOutlined,
  UserOutlined,
} from '@ant-design/icons';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';

const { Header, Sider, Content } = Layout;
const { Text } = Typography;

interface AdminMenuItem {
  key: string;
  label: string;
  icon: React.ReactNode;
}

const ADMIN_MENU_ITEMS: AdminMenuItem[] = [
  { key: '/admin/users', label: 'Quản lý người dùng', icon: <TeamOutlined /> },
  { key: '/admin/projects', label: 'Quản lý dự án', icon: <FolderOpenOutlined /> },
  { key: '/admin/permissions', label: 'Phân quyền người dùng', icon: <SafetyCertificateOutlined /> },
  { key: '/admin/navigation', label: 'Phân quyền điều hướng', icon: <ApartmentOutlined /> },
  { key: '/admin/audit-logs', label: 'Nhật ký hoạt động', icon: <AuditOutlined /> },
  { key: '/admin/catalogs', label: 'Danh mục', icon: <AppstoreOutlined /> },
  { key: '/admin/zalo-oa', label: 'Quản lý tài khoản Zalo OA', icon: <MessageOutlined /> },
  { key: '/admin/system-logs', label: 'Nhật ký hệ thống', icon: <FileTextOutlined /> },
  { key: '/admin/settings', label: 'Cấu hình hệ thống', icon: <SettingOutlined /> },
  { key: '/admin/coordinate-converter', label: 'Chuyển đổi hệ tọa độ tệp', icon: <SwapOutlined /> },
  { key: '/admin/upload-tracker', label: 'Theo dõi tải lên', icon: <CloudUploadOutlined /> },
  { key: '/admin/format-converter', label: 'Chuyển đổi định dạng tệp', icon: <FileSyncOutlined /> },
];

export const AdminLayout: React.FC = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(false);

  const selectedKey = useMemo(() => {
    const found = ADMIN_MENU_ITEMS.find((item) => location.pathname.startsWith(item.key));
    return found ? found.key : '/admin/users';
  }, [location.pathname]);

  const currentTitle = useMemo(() => {
    return ADMIN_MENU_ITEMS.find((item) => item.key === selectedKey)?.label ?? 'Quản trị hệ thống';
  }, [selectedKey]);

  const menuItems: MenuProps['items'] = ADMIN_MENU_ITEMS.map((item) => ({
    key: item.key,
    icon: item.icon,
    label: item.label,
    onClick: () => navigate(item.key),
  }));

  const handleLogout = () => {
    logout();
    navigate('/vi/auth/login');
  };

  return (
    <Layout style={{ minHeight: '100vh', background: '#f2f5f9' }}>
      <Sider
        collapsible
        collapsed={collapsed}
        trigger={null}
        width={260}
        theme="light"
        style={{
          borderRight: '1px solid #e5e9f0',
          boxShadow: '2px 0 8px rgba(15, 23, 42, 0.03)',
          position: 'sticky',
          top: 0,
          height: '100vh',
          overflowY: 'auto',
        }}
      >
        <div
          onClick={() => navigate('/admin/users')}
          style={{
            height: 64,
            display: 'flex',
            alignItems: 'center',
            justifyContent: collapsed ? 'center' : 'flex-start',
            padding: collapsed ? '0 12px' : '0 20px',
            borderBottom: '1px solid #e5e9f0',
            cursor: 'pointer',
            gap: 10,
          }}
        >
          <span className="brand-heading" style={{ fontSize: 24, fontWeight: 700, color: '#14171a' }}>
            3<span style={{ color: '#d9232e' }}>dg</span>
          </span>
          {!collapsed && (
            <Tag
              color="#d9232e"
              style={{
                margin: 0,
                fontWeight: 700,
                fontSize: 11,
                letterSpacing: 0.8,
                borderRadius: 4,
              }}
            >
              ADMIN
            </Tag>
          )}
        </div>

        <Menu
          mode="inline"
          selectedKeys={[selectedKey]}
          items={menuItems}
          style={{ borderInlineEnd: 'none', padding: '10px 4px' }}
        />
      </Sider>

      <Layout style={{ background: '#f2f5f9', minWidth: 0 }}>
        <Header
          style={{
            height: 64,
            background: '#ffffff',
            borderBottom: '1px solid #e5e9f0',
            padding: '0 24px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            position: 'sticky',
            top: 0,
            zIndex: 100,
            minWidth: 0,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, minWidth: 0, flex: 1 }}>
            <Button
              type="text"
              icon={collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
              onClick={() => setCollapsed((prev) => !prev)}
              style={{ fontSize: 16, flexShrink: 0 }}
            />
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0, flex: 1 }}>
              <span
                style={{
                  width: 4,
                  height: 18,
                  borderRadius: 2,
                  background: '#d9232e',
                  display: 'inline-block',
                  flexShrink: 0,
                }}
              />
              <Text
                strong
                style={{
                  fontSize: 16,
                  color: '#14171a',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                {currentTitle}
              </Text>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexShrink: 0, minWidth: 0 }}>
            <Button
              icon={<HomeOutlined />}
              onClick={() => navigate('/vi')}
              style={{ borderColor: '#d9232e', color: '#d9232e', fontWeight: 500, flexShrink: 0 }}
            >
              Về trang chủ (/vi)
            </Button>

            <Tooltip title="Theo dõi tải lên">
              <Button
                type={selectedKey === '/admin/upload-tracker' ? 'primary' : 'default'}
                shape="circle"
                icon={<CloudUploadOutlined />}
                onClick={() => navigate('/admin/upload-tracker')}
                aria-label="Theo dõi tải lên"
                style={{ flexShrink: 0 }}
              />
            </Tooltip>

            <Dropdown
              menu={{
                items: [
                  {
                    key: 'user-info',
                    icon: <UserOutlined />,
                    label: `${user?.fullName ?? user?.username ?? 'Admin'} (${user?.role ?? 'admin'})`,
                    disabled: true,
                  },
                  { type: 'divider' },
                  {
                    key: 'home',
                    icon: <HomeOutlined />,
                    label: 'Về trang chủ (/vi)',
                    onClick: () => navigate('/vi'),
                  },
                  {
                    key: 'logout',
                    icon: <LogoutOutlined />,
                    label: 'Đăng xuất',
                    danger: true,
                    onClick: handleLogout,
                  },
                ],
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  cursor: 'pointer',
                  padding: '4px 8px',
                  borderRadius: 8,
                  minWidth: 0,
                  maxWidth: 220,
                }}
              >
                <Avatar style={{ background: '#d9232e', flexShrink: 0 }}>
                  {(user?.fullName ?? user?.username ?? 'A').charAt(0).toUpperCase()}
                </Avatar>
                <div style={{ lineHeight: 1.25, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
                  <Text
                    strong
                    style={{
                      fontSize: 13,
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                  >
                    {user?.fullName ?? user?.username ?? 'Quản trị viên'}
                  </Text>
                  <Text
                    type="secondary"
                    style={{
                      fontSize: 11,
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                  >
                    {user?.email ?? user?.username ?? ''}
                  </Text>
                </div>
              </div>
            </Dropdown>

            <Button
              danger
              type="text"
              icon={<LogoutOutlined />}
              onClick={handleLogout}
              title="Đăng xuất"
              style={{ flexShrink: 0 }}
            >
              Đăng xuất
            </Button>
          </div>
        </Header>

        <Content style={{ padding: 24, minHeight: 'calc(100vh - 64px)' }}>
          <Outlet />
        </Content>
      </Layout>
    </Layout>
  );
};
