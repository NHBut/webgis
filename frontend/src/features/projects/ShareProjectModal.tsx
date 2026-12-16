import React, { useEffect, useState } from 'react';
import { Button, Checkbox, DatePicker, Form, Input, List, Modal, Space, Switch, Tag, Typography, message } from 'antd';
import { CopyOutlined, DeleteOutlined, LockOutlined, PlusOutlined } from '@ant-design/icons';
import { api } from '../../core/api/client';
import type { ShareLink } from '../../core/types';

const { Text } = Typography;

interface Props {
  projectId: string;
  open: boolean;
  onClose: () => void;
  currentCamera: { lat: number; lng: number; zoom: number };
}

export const ShareProjectModal: React.FC<Props> = ({ projectId, open, onClose, currentCamera }) => {
  const [links, setLinks] = useState<ShareLink[]>([]);
  const [createOpen, setCreateOpen] = useState(false);
  const [passwordProtected, setPasswordProtected] = useState(false);
  const [hasExpiry, setHasExpiry] = useState(false);
  const [form] = Form.useForm();

  const loadLinks = async () => {
    try {
      const res = await api.get<{ items: ShareLink[] }>(`/projects/${projectId}/share-links`);
      setLinks(res.data.items);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    if (open) loadLinks();
  }, [open, projectId]);

  const handleCreate = async (values: any) => {
    try {
      await api.post(`/projects/${projectId}/share-links`, {
        name: values.name,
        scopes: values.scopes,
        passwordProtected,
        password: values.password,
        expiresAt: hasExpiry && values.expiresAt ? values.expiresAt.toISOString() : undefined,
        useCurrentCamera: values.useCurrentCamera,
        camera: currentCamera,
      });
      message.success('Đã tạo liên kết chia sẻ!');
      setCreateOpen(false);
      form.resetFields();
      loadLinks();
    } catch {
      message.error('Không thể tạo liên kết chia sẻ.');
    }
  };

  const handleDelete = async (linkId: string) => {
    await api.delete(`/projects/${projectId}/share-links/${linkId}`);
    message.success('Đã xóa liên kết.');
    loadLinks();
  };

  return (
    <>
      <Modal
        title="Chia sẻ dự án"
        open={open}
        onCancel={onClose}
        width={640}
        footer={[
          <Button key="close" onClick={onClose}>
            Đóng
          </Button>,
          <Button key="new" type="primary" icon={<PlusOutlined />} className="btn-gradient-primary" onClick={() => setCreateOpen(true)}>
            Tạo liên kết mới
          </Button>,
        ]}
      >
        <List
          dataSource={links}
          locale={{ emptyText: 'Chưa có liên kết chia sẻ nào.' }}
          renderItem={(item) => {
            const shareUrl = `${window.location.origin}/share/${item.token}`;
            return (
              <List.Item
                actions={[
                  <Button
                    key="copy"
                    size="small"
                    icon={<CopyOutlined />}
                    onClick={() => {
                      navigator.clipboard.writeText(shareUrl);
                      message.success('Đã sao chép liên kết!');
                    }}
                  >
                    Copy
                  </Button>,
                  <Button key="del" size="small" danger icon={<DeleteOutlined />} onClick={() => handleDelete(item.id)} />,
                ]}
              >
                <List.Item.Meta
                  title={
                    <Space>
                      <Text strong>{item.name}</Text>
                      {item.passwordProtected && <Tag icon={<LockOutlined />} color="orange">Mật khẩu</Tag>}
                      <Tag color="green">Đang hoạt động</Tag>
                    </Space>
                  }
                  description={
                    <Space direction="vertical" size={4}>
                      <Text code style={{ fontSize: 12 }}>{shareUrl}</Text>
                      <Space size={4}>
                        {item.scopes.map((s) => (
                          <Tag key={s} color="blue">{s.toUpperCase()}</Tag>
                        ))}
                        {item.expiresAt && <Text type="secondary">Hết hạn: {new Date(item.expiresAt).toLocaleDateString('vi-VN')}</Text>}
                      </Space>
                    </Space>
                  }
                />
              </List.Item>
            );
          }}
        />
      </Modal>

      <Modal title="Tạo liên kết mới" open={createOpen} onCancel={() => setCreateOpen(false)} footer={null}>
        <Form
          form={form}
          layout="vertical"
          onFinish={handleCreate}
          initialValues={{ scopes: ['2d', '3d', 'pointcloud'], useCurrentCamera: true }}
        >
          <Form.Item name="name" label="Tên liên kết" rules={[{ required: true, message: 'Nhập tên liên kết' }]}>
            <Input placeholder="VD: Gửi khách hàng nghiệm thu" />
          </Form.Item>
          <Form.Item name="scopes" label="Phạm vi chia sẻ" rules={[{ required: true }]}>
            <Checkbox.Group
              options={[
                { label: '2D Tiles', value: '2d' },
                { label: '3D Mesh', value: '3d' },
                { label: 'Pointcloud', value: 'pointcloud' },
              ]}
            />
          </Form.Item>
          <Form.Item label="Bảo vệ bằng mật khẩu">
            <Switch checked={passwordProtected} onChange={setPasswordProtected} />
          </Form.Item>
          {passwordProtected && (
            <Form.Item name="password" label="Mật khẩu truy cập" rules={[{ required: true }]}>
              <Input.Password />
            </Form.Item>
          )}
          <Form.Item label="Giới hạn thời gian">
            <Switch checked={hasExpiry} onChange={setHasExpiry} />
          </Form.Item>
          {hasExpiry && (
            <Form.Item name="expiresAt" label="Ngày hết hạn" rules={[{ required: true }]}>
              <DatePicker style={{ width: '100%' }} />
            </Form.Item>
          )}
          <Form.Item name="useCurrentCamera" label="Chia sẻ từ vị trí hiện tại" valuePropName="checked">
            <Switch />
          </Form.Item>
          <Text type="secondary" style={{ display: 'block', marginBottom: 16, fontSize: 12 }}>
            Tọa độ hiện tại: {currentCamera.lat.toFixed(5)}, {currentCamera.lng.toFixed(5)} · Zoom {currentCamera.zoom}
          </Text>
          <Button type="primary" htmlType="submit" block className="btn-gradient-primary">
            Tạo liên kết chia sẻ
          </Button>
        </Form>
      </Modal>
    </>
  );
};
