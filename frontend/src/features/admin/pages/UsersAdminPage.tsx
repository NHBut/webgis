import React, { useCallback, useEffect, useState } from 'react';
import {
  Button,
  Card,
  Form,
  Input,
  Modal,
  Popconfirm,
  Select,
  Space,
  Table,
  Tag,
  Tooltip,
  Typography,
  message,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import {
  DeleteOutlined,
  EditOutlined,
  KeyOutlined,
  LockOutlined,
  PlusOutlined,
  ReloadOutlined,
  SearchOutlined,
  UnlockOutlined,
} from '@ant-design/icons';
import {
  adminApi,
  formatViDateTime,
  type AdminRole,
  type AdminUser,
} from '../adminApi';

const { Title, Text } = Typography;

const ROLE_COLOR_MAP: Record<string, string> = {
  admin: 'red',
  editor: 'blue',
  viewer: 'default',
};

export const UsersAdminPage: React.FC = () => {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [roles, setRoles] = useState<AdminRole[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<string | undefined>(undefined);
  const [loading, setLoading] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<AdminUser | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [form] = Form.useForm();

  const [pwdModalOpen, setPwdModalOpen] = useState(false);
  const [pwdTargetUser, setPwdTargetUser] = useState<AdminUser | null>(null);
  const [pwdSubmitting, setPwdSubmitting] = useState(false);
  const [pwdForm] = Form.useForm();

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminApi.getUsers({
        q: search.trim() || undefined,
        role: roleFilter || undefined,
        page,
        pageSize,
      });
      setUsers(res.items);
      setTotal(res.total);
    } catch {
      message.error('Không thể tải danh sách người dùng.');
    } finally {
      setLoading(false);
    }
  }, [search, roleFilter, page, pageSize]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  useEffect(() => {
    adminApi
      .getPermissions()
      .then((res) => setRoles(res.roles))
      .catch(() => {
        // Fallback if roles endpoint isn't needed for basic role dropdown
      });
  }, []);

  const openCreateModal = () => {
    setEditingUser(null);
    form.resetFields();
    form.setFieldsValue({ role: 'editor', isLockedOut: false });
    setModalOpen(true);
  };

  const openEditModal = (record: AdminUser) => {
    setEditingUser(record);
    form.setFieldsValue({
      userName: record.userName,
      name: record.name,
      email: record.email,
      phoneNumber: record.phoneNumber,
      role: record.role,
      roleIds: record.roleIds,
      department: record.department,
      position: record.position,
      isLockedOut: record.isLockedOut,
    });
    setModalOpen(true);
  };

  const handleSaveUser = async (values: Record<string, unknown>) => {
    setSubmitting(true);
    try {
      if (editingUser) {
        await adminApi.updateUser(editingUser.id, {
          name: String(values.name ?? ''),
          email: String(values.email ?? ''),
          phoneNumber: values.phoneNumber ? String(values.phoneNumber) : undefined,
          role: values.role ? String(values.role) : undefined,
          roleIds: Array.isArray(values.roleIds) ? (values.roleIds as string[]) : undefined,
          department: values.department ? String(values.department) : undefined,
          position: values.position ? String(values.position) : undefined,
        });
        message.success('Cập nhật người dùng thành công.');
      } else {
        await adminApi.createUser({
          userName: String(values.userName ?? ''),
          name: String(values.name ?? ''),
          email: String(values.email ?? ''),
          phoneNumber: values.phoneNumber ? String(values.phoneNumber) : undefined,
          password: String(values.password ?? ''),
          role: values.role ? String(values.role) : 'editor',
          roleIds: Array.isArray(values.roleIds) ? (values.roleIds as string[]) : undefined,
          department: values.department ? String(values.department) : undefined,
          position: values.position ? String(values.position) : undefined,
        });
        message.success('Tạo người dùng mới thành công.');
      }
      setModalOpen(false);
      form.resetFields();
      fetchUsers();
    } catch (err: any) {
      message.error(err?.response?.data?.message ?? 'Lưu người dùng thất bại.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleLock = async (record: AdminUser) => {
    try {
      await adminApi.toggleUserLock(record.id);
      message.success(
        record.isLockedOut
          ? `Đã mở khóa tài khoản ${record.userName}.`
          : `Đã khóa tài khoản ${record.userName}.`,
      );
      fetchUsers();
    } catch (err: any) {
      message.error(err?.response?.data?.message ?? 'Không thể thay đổi trạng thái khóa.');
    }
  };

  const handleDelete = async (record: AdminUser) => {
    try {
      await adminApi.deleteUser(record.id);
      message.success(`Đã xóa người dùng ${record.userName}.`);
      fetchUsers();
    } catch (err: any) {
      message.error(err?.response?.data?.message ?? 'Không thể xóa người dùng.');
    }
  };

  const openResetPwdModal = (record: AdminUser) => {
    setPwdTargetUser(record);
    pwdForm.resetFields();
    setPwdModalOpen(true);
  };

  const handleResetPassword = async (values: { newPassword: string }) => {
    if (!pwdTargetUser) return;
    setPwdSubmitting(true);
    try {
      await adminApi.resetUserPassword(pwdTargetUser.id, values.newPassword);
      message.success(`Đã đặt lại mật khẩu cho ${pwdTargetUser.userName}.`);
      setPwdModalOpen(false);
      pwdForm.resetFields();
    } catch (err: any) {
      message.error(err?.response?.data?.message ?? 'Đặt lại mật khẩu thất bại.');
    } finally {
      setPwdSubmitting(false);
    }
  };

  const roleOptions =
    roles.length > 0
      ? roles.map((r) => ({ label: r.name, value: r.code || r.id }))
      : [
          { label: 'Quản trị (admin)', value: 'admin' },
          { label: 'Biên tập viên (editor)', value: 'editor' },
          { label: 'Người xem (viewer)', value: 'viewer' },
        ];

  const columns: ColumnsType<AdminUser> = [
    {
      title: 'STT',
      key: 'stt',
      width: 65,
      align: 'center',
      render: (_: unknown, __: AdminUser, index: number) => (page - 1) * pageSize + index + 1,
    },
    {
      title: 'Tên đăng nhập',
      dataIndex: 'userName',
      key: 'userName',
      width: 160,
      ellipsis: true,
      render: (val: string) => <Text strong>{val}</Text>,
    },
    {
      title: 'Họ và tên',
      dataIndex: 'name',
      key: 'name',
      width: 180,
      ellipsis: true,
    },
    {
      title: 'Email',
      dataIndex: 'email',
      key: 'email',
      width: 220,
      ellipsis: true,
      render: (val: string) => val || '—',
    },
    {
      title: 'Số điện thoại',
      dataIndex: 'phoneNumber',
      key: 'phoneNumber',
      width: 130,
      render: (val?: string) => val || '—',
    },
    {
      title: 'Vai trò',
      dataIndex: 'role',
      key: 'role',
      width: 150,
      render: (_: unknown, record) => {
        if (record.roles && record.roles.length > 0) {
          return (
            <Space size={4} wrap>
              {record.roles.map((r) => (
                <Tag key={r.id || r.name} color={ROLE_COLOR_MAP[r.code?.toLowerCase() ?? ''] ?? 'geekblue'}>
                  {r.name}
                </Tag>
              ))}
            </Space>
          );
        }
        return (
          <Tag color={ROLE_COLOR_MAP[record.role?.toLowerCase()] ?? 'blue'}>
            {record.role || 'viewer'}
          </Tag>
        );
      },
    },
    {
      title: 'Dịch vụ',
      dataIndex: 'listService',
      key: 'listService',
      width: 165,
      render: (services?: string[]) =>
        services && services.length > 0 ? (
          <Space size={4} wrap>
            {services.map((svc) => (
              <Tag key={svc} color="cyan">
                {svc}
              </Tag>
            ))}
          </Space>
        ) : (
          <Text type="secondary">—</Text>
        ),
    },
    {
      title: 'Trạng thái',
      dataIndex: 'isLockedOut',
      key: 'isLockedOut',
      width: 130,
      render: (locked: boolean) =>
        locked ? <Tag color="error">Đã khóa</Tag> : <Tag color="success">Hoạt động</Tag>,
    },
    {
      title: 'Ngày tạo',
      dataIndex: 'createdOnDate',
      key: 'createdOnDate',
      width: 160,
      render: (val?: string) => formatViDateTime(val),
    },
    {
      title: 'Thao tác',
      key: 'actions',
      fixed: 'right',
      width: 190,
      render: (_: unknown, record) => (
        <Space size={4}>
          <Tooltip title="Chỉnh sửa">
            <Button
              size="small"
              icon={<EditOutlined />}
              onClick={() => openEditModal(record)}
            />
          </Tooltip>
          <Tooltip title="Đặt lại mật khẩu">
            <Button
              size="small"
              icon={<KeyOutlined />}
              onClick={() => openResetPwdModal(record)}
            />
          </Tooltip>
          <Tooltip title={record.isLockedOut ? 'Mở khóa tài khoản' : 'Khóa tài khoản'}>
            <Popconfirm
              title={
                record.isLockedOut
                  ? `Mở khóa tài khoản "${record.userName}"?`
                  : `Khóa tài khoản "${record.userName}"?`
              }
              onConfirm={() => handleToggleLock(record)}
              okText="Xác nhận"
              cancelText="Hủy"
            >
              <Button
                size="small"
                icon={record.isLockedOut ? <UnlockOutlined /> : <LockOutlined />}
                danger={!record.isLockedOut}
              />
            </Popconfirm>
          </Tooltip>
          <Tooltip title="Xóa người dùng">
            <Popconfirm
              title={`Xóa vĩnh viễn người dùng "${record.userName}"?`}
              onConfirm={() => handleDelete(record)}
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
            Danh sách người dùng
          </Title>
          <Text type="secondary">
            Quản lý tài khoản, trạng thái khóa, vai trò và đặt lại mật khẩu
          </Text>
        </div>
        <Space wrap>
          <Input
            allowClear
            placeholder="Tìm theo tên đăng nhập, họ tên, email..."
            prefix={<SearchOutlined style={{ color: '#94a3b8' }} />}
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            onPressEnter={fetchUsers}
            style={{ width: 280 }}
          />
          <Select
            allowClear
            placeholder="Lọc vai trò"
            value={roleFilter}
            onChange={(val) => {
              setRoleFilter(val);
              setPage(1);
            }}
            options={roleOptions}
            style={{ width: 170 }}
          />
          <Button icon={<ReloadOutlined />} onClick={fetchUsers} loading={loading}>
            Làm mới
          </Button>
          <Button type="primary" icon={<PlusOutlined />} onClick={openCreateModal}>
            Thêm người dùng
          </Button>
        </Space>
      </div>

      <Table<AdminUser>
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={users}
        scroll={{ x: 'max-content' }}
        pagination={{
          current: page,
          pageSize,
          total,
          showSizeChanger: true,
          showTotal: (t) => `Tổng ${t} tài khoản`,
          onChange: (nextPage, nextSize) => {
            setPage(nextPage);
            setPageSize(nextSize);
          },
        }}
      />

      <Modal
        title={editingUser ? `Chỉnh sửa: ${editingUser.userName}` : 'Thêm người dùng mới'}
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        onOk={() => form.submit()}
        confirmLoading={submitting}
        okText={editingUser ? 'Cập nhật' : 'Tạo mới'}
        cancelText="Hủy"
        destroyOnClose
      >
        <Form form={form} layout="vertical" onFinish={handleSaveUser}>
          <Form.Item
            name="userName"
            label="Tên đăng nhập"
            rules={[{ required: true, message: 'Vui lòng nhập tên đăng nhập' }]}
          >
            <Input disabled={Boolean(editingUser)} placeholder="vd: nguyenvana" />
          </Form.Item>

          <Form.Item
            name="name"
            label="Họ và tên"
            rules={[{ required: true, message: 'Vui lòng nhập họ và tên' }]}
          >
            <Input placeholder="vd: Nguyễn Văn A" />
          </Form.Item>

          <Form.Item
            name="email"
            label="Email"
            rules={[
              { required: true, message: 'Vui lòng nhập email' },
              { type: 'email', message: 'Email không hợp lệ' },
            ]}
          >
            <Input placeholder="vd: user@3dg.vn" />
          </Form.Item>

          <Form.Item name="phoneNumber" label="Số điện thoại">
            <Input placeholder="vd: 0912345678" />
          </Form.Item>

          {!editingUser && (
            <Form.Item
              name="password"
              label="Mật khẩu"
              rules={[
                { required: true, message: 'Vui lòng nhập mật khẩu' },
                { min: 6, message: 'Mật khẩu tối thiểu 6 ký tự' },
              ]}
            >
              <Input.Password placeholder="Nhập mật khẩu khởi tạo" />
            </Form.Item>
          )}

          <Form.Item name="role" label="Vai trò chính">
            <Select options={roleOptions} placeholder="Chọn vai trò" />
          </Form.Item>

          {roles.length > 0 && (
            <Form.Item name="roleIds" label="Nhóm quyền (Roles)">
              <Select
                mode="multiple"
                allowClear
                placeholder="Chọn nhóm quyền"
                options={roles.map((r) => ({ label: r.name, value: r.id }))}
              />
            </Form.Item>
          )}

          <Space style={{ width: '100%' }} size={12}>
            <Form.Item name="department" label="Đơn vị / Phòng ban" style={{ flex: 1 }}>
              <Input placeholder="Phòng Đo đạc" />
            </Form.Item>
            <Form.Item name="position" label="Chức vụ" style={{ flex: 1 }}>
              <Input placeholder="Kỹ sư trắc địa" />
            </Form.Item>
          </Space>
        </Form>
      </Modal>

      <Modal
        title={`Đặt lại mật khẩu: ${pwdTargetUser?.userName ?? ''}`}
        open={pwdModalOpen}
        onCancel={() => setPwdModalOpen(false)}
        onOk={() => pwdForm.submit()}
        confirmLoading={pwdSubmitting}
        okText="Xác nhận đặt lại"
        cancelText="Hủy"
        destroyOnClose
      >
        <Form form={pwdForm} layout="vertical" onFinish={handleResetPassword}>
          <Form.Item
            name="newPassword"
            label="Mật khẩu mới"
            rules={[
              { required: true, message: 'Vui lòng nhập mật khẩu mới' },
              { min: 6, message: 'Tối thiểu 6 ký tự' },
            ]}
          >
            <Input.Password placeholder="Nhập mật khẩu mới" />
          </Form.Item>
          <Form.Item
            name="confirmPassword"
            label="Xác nhận mật khẩu mới"
            dependencies={['newPassword']}
            rules={[
              { required: true, message: 'Vui lòng xác nhận mật khẩu mới' },
              ({ getFieldValue }) => ({
                validator(_, value) {
                  if (!value || getFieldValue('newPassword') === value) {
                    return Promise.resolve();
                  }
                  return Promise.reject(new Error('Mật khẩu xác nhận không khớp'));
                },
              }),
            ]}
          >
            <Input.Password placeholder="Nhập lại mật khẩu mới" />
          </Form.Item>
        </Form>
      </Modal>
    </Card>
  );
};
