import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Button,
  Card,
  Form,
  Input,
  Modal,
  Space,
  Table,
  Tabs,
  Tag,
  Typography,
  message,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import {
  EditOutlined,
  ReloadOutlined,
  SearchOutlined,
  SettingOutlined,
} from '@ant-design/icons';
import {
  adminApi,
  formatViDateTime,
  type BsdKeyValue,
  type BsdParameter,
} from '../adminApi';

const { Title, Text } = Typography;

type EditTarget =
  | { type: 'parameter'; record: BsdParameter }
  | { type: 'keyValue'; record: BsdKeyValue };

export const SystemSettingsAdminPage: React.FC = () => {
  const [parameters, setParameters] = useState<BsdParameter[]>([]);
  const [keyValues, setKeyValues] = useState<BsdKeyValue[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);

  const [editTarget, setEditTarget] = useState<EditTarget | null>(null);
  const [saving, setSaving] = useState(false);
  const [form] = Form.useForm();

  const fetchSettings = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminApi.getSettings();
      setParameters(res.parameters);
      setKeyValues(res.keyValues);
    } catch {
      message.error('Không thể tải cấu hình hệ thống.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSettings();
  }, [fetchSettings]);

  const filteredParameters = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return parameters;
    return parameters.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.value.toLowerCase().includes(q) ||
        (p.description ?? '').toLowerCase().includes(q),
    );
  }, [parameters, search]);

  const filteredKeyValues = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return keyValues;
    return keyValues.filter(
      (kv) =>
        kv.key.toLowerCase().includes(q) ||
        kv.value.toLowerCase().includes(q) ||
        (kv.description ?? '').toLowerCase().includes(q),
    );
  }, [keyValues, search]);

  const openEditParameter = (record: BsdParameter) => {
    setEditTarget({ type: 'parameter', record });
    form.setFieldsValue({
      nameOrKey: record.name,
      value: record.value,
      description: record.description ?? '',
    });
  };

  const openEditKeyValue = (record: BsdKeyValue) => {
    setEditTarget({ type: 'keyValue', record });
    form.setFieldsValue({
      nameOrKey: record.key,
      value: record.value,
      description: record.description ?? '',
    });
  };

  const handleSave = async (values: { value: string; description?: string }) => {
    if (!editTarget) return;
    setSaving(true);
    try {
      if (editTarget.type === 'parameter') {
        const updated = await adminApi.updateParameter(editTarget.record.id, {
          value: values.value,
          description: values.description,
        });
        setParameters((prev) =>
          prev.map((item) => (item.id === editTarget.record.id ? { ...item, ...updated } : item)),
        );
        message.success(`Đã cập nhật tham số "${editTarget.record.name}".`);
      } else {
        const kvId = editTarget.record.key || editTarget.record.id;
        const updated = await adminApi.updateKeyValue(kvId, {
          value: values.value,
          description: values.description,
        });
        setKeyValues((prev) =>
          prev.map((item) =>
            (item.key || item.id) === kvId ? { ...item, ...updated } : item,
          ),
        );
        message.success(`Đã cập nhật cấu hình "${editTarget.record.key}".`);
      }
      setEditTarget(null);
      form.resetFields();
    } catch (err: any) {
      message.error(err?.response?.data?.message ?? 'Cập nhật cấu hình thất bại.');
    } finally {
      setSaving(false);
    }
  };

  const parameterColumns: ColumnsType<BsdParameter> = [
    {
      title: 'Tên tham số',
      dataIndex: 'name',
      key: 'name',
      width: 240,
      ellipsis: true,
      render: (val: string) => (
        <Text code ellipsis={{ tooltip: val }} style={{ maxWidth: 220 }}>
          {val}
        </Text>
      ),
    },
    {
      title: 'Giá trị',
      dataIndex: 'value',
      key: 'value',
      width: 240,
      ellipsis: true,
      render: (val: string) => (
        <Text strong ellipsis={{ tooltip: val }} style={{ maxWidth: 220 }}>
          {val}
        </Text>
      ),
    },
    {
      title: 'Kiểu dữ liệu',
      dataIndex: 'dataType',
      key: 'dataType',
      width: 120,
      render: (val?: string) => <Tag>{val || 'STRING'}</Tag>,
    },
    {
      title: 'Nhóm',
      dataIndex: 'groupName',
      key: 'groupName',
      width: 150,
      render: (val?: string) => <Tag color="blue">{val || 'Hệ thống'}</Tag>,
    },
    {
      title: 'Mô tả',
      dataIndex: 'description',
      key: 'description',
      width: 240,
      ellipsis: true,
      render: (val?: string) => val || '—',
    },
    {
      title: 'Cập nhật',
      dataIndex: 'lastModifiedOnDate',
      key: 'lastModifiedOnDate',
      width: 155,
      render: (val?: string) => formatViDateTime(val),
    },
    {
      title: 'Thao tác',
      key: 'actions',
      width: 100,
      render: (_: unknown, record) => (
        <Button
          size="small"
          icon={<EditOutlined />}
          onClick={() => openEditParameter(record)}
        >
          Sửa
        </Button>
      ),
    },
  ];

  const keyValueColumns: ColumnsType<BsdKeyValue> = [
    {
      title: 'Khóa (Key)',
      dataIndex: 'key',
      key: 'key',
      width: 250,
      ellipsis: true,
      render: (val: string) => (
        <Text code ellipsis={{ tooltip: val }} style={{ maxWidth: 230 }}>
          {val}
        </Text>
      ),
    },
    {
      title: 'Giá trị (Value)',
      dataIndex: 'value',
      key: 'value',
      width: 260,
      ellipsis: true,
      render: (val: string, r) => (
        <Text strong ellipsis={{ tooltip: r.isEncrypted ? 'Đã mã hóa' : val }} style={{ maxWidth: 240 }}>
          {r.isEncrypted ? '••••••••' : val}
        </Text>
      ),
    },
    {
      title: 'Phân nhóm',
      dataIndex: 'category',
      key: 'category',
      width: 150,
      render: (val?: string) => <Tag color="red">{val || 'Chung'}</Tag>,
    },
    {
      title: 'Mô tả',
      dataIndex: 'description',
      key: 'description',
      width: 240,
      ellipsis: true,
      render: (val?: string) => val || '—',
    },
    {
      title: 'Cập nhật',
      dataIndex: 'lastModifiedOnDate',
      key: 'lastModifiedOnDate',
      width: 155,
      render: (val?: string) => formatViDateTime(val),
    },
    {
      title: 'Thao tác',
      key: 'actions',
      width: 100,
      render: (_: unknown, record) => (
        <Button
          size="small"
          icon={<EditOutlined />}
          onClick={() => openEditKeyValue(record)}
        >
          Sửa
        </Button>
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
          marginBottom: 12,
        }}
      >
        <div>
          <Title level={4} style={{ margin: 0 }}>
            <Space>
              <SettingOutlined style={{ color: '#d9232e' }} />
              <span>Cấu hình hệ thống</span>
            </Space>
          </Title>
          <Text type="secondary">
            Quản lý tham số vận hành (bsd_Parameter) và cặp khóa cấu hình (bsd_Key_Value)
          </Text>
        </div>
        <Space wrap>
          <Input
            allowClear
            placeholder="Tìm theo tên, khóa, giá trị, mô tả..."
            prefix={<SearchOutlined style={{ color: '#94a3b8' }} />}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ width: 280 }}
          />
          <Button icon={<ReloadOutlined />} onClick={fetchSettings} loading={loading}>
            Làm mới
          </Button>
        </Space>
      </div>

      <Tabs
        items={[
          {
            key: 'parameters',
            label: `Tham số hệ thống (bsd_Parameter) (${filteredParameters.length})`,
            children: (
              <Table<BsdParameter>
                rowKey="id"
                loading={loading}
                columns={parameterColumns}
                dataSource={filteredParameters}
                scroll={{ x: 'max-content' }}
                pagination={{ pageSize: 15, showSizeChanger: true }}
              />
            ),
          },
          {
            key: 'keyValues',
            label: `Cấu hình Key-Value (bsd_Key_Value) (${filteredKeyValues.length})`,
            children: (
              <Table<BsdKeyValue>
                rowKey={(record) => record.key || record.id}
                loading={loading}
                columns={keyValueColumns}
                dataSource={filteredKeyValues}
                scroll={{ x: 'max-content' }}
                pagination={{ pageSize: 15, showSizeChanger: true }}
              />
            ),
          },
        ]}
      />

      <Modal
        title={
          editTarget?.type === 'parameter'
            ? `Chỉnh sửa tham số: ${editTarget.record.name}`
            : `Chỉnh sửa cấu hình: ${editTarget?.record.key ?? ''}`
        }
        open={Boolean(editTarget)}
        onCancel={() => setEditTarget(null)}
        onOk={() => form.submit()}
        confirmLoading={saving}
        okText="Lưu cấu hình"
        cancelText="Hủy"
        destroyOnClose
      >
        <Form form={form} layout="vertical" onFinish={handleSave}>
          <Form.Item name="nameOrKey" label="Tên tham số / Khóa">
            <Input disabled />
          </Form.Item>
          <Form.Item
            name="value"
            label="Giá trị"
            rules={[{ required: true, message: 'Vui lòng nhập giá trị' }]}
          >
            <Input.TextArea rows={3} placeholder="Nhập giá trị cấu hình..." />
          </Form.Item>
          <Form.Item name="description" label="Mô tả">
            <Input.TextArea rows={2} placeholder="Mô tả ý nghĩa cấu hình..." />
          </Form.Item>
        </Form>
      </Modal>
    </Card>
  );
};
