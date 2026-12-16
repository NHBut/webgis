import React, { useCallback, useEffect, useState } from 'react';
import {
  Button,
  Card,
  Input,
  Select,
  Space,
  Table,
  Tag,
  Typography,
  message,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { ReloadOutlined, SearchOutlined } from '@ant-design/icons';
import {
  adminApi,
  formatViDateTime,
  type AdminAuditLog,
} from '../adminApi';

const { Title, Text } = Typography;

const ACTION_COLORS: Record<string, string> = {
  CREATE: 'success',
  UPDATE: 'processing',
  DELETE: 'error',
  VIEW: 'default',
  DOWNLOAD: 'cyan',
  SHARE: 'purple',
  UPLOAD: 'geekblue',
};

export const AuditLogsAdminPage: React.FC = () => {
  const [logs, setLogs] = useState<AdminAuditLog[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [search, setSearch] = useState('');
  const [actionFilter, setActionFilter] = useState<string | undefined>(undefined);
  const [loading, setLoading] = useState(false);

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminApi.getAuditLogs({
        q: search.trim() || undefined,
        action: actionFilter || undefined,
        page,
        pageSize,
      });
      setLogs(res.items);
      setTotal(res.total);
    } catch {
      message.error('Không thể tải nhật ký hoạt động.');
    } finally {
      setLoading(false);
    }
  }, [search, actionFilter, page, pageSize]);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  const columns: ColumnsType<AdminAuditLog> = [
    {
      title: 'Thời gian',
      dataIndex: 'createdOnDate',
      key: 'createdOnDate',
      width: 170,
      render: (val: string) => formatViDateTime(val),
    },
    {
      title: 'Người thực hiện',
      key: 'user',
      width: 190,
      render: (_: unknown, r) => (
        <div>
          <Text strong>{r.fullName || r.userName || 'Hệ thống'}</Text>
          {r.userName && r.fullName && (
            <div>
              <Text type="secondary" style={{ fontSize: 12 }}>
                @{r.userName}
              </Text>
            </div>
          )}
        </div>
      ),
    },
    {
      title: 'Hành động',
      dataIndex: 'action',
      key: 'action',
      width: 130,
      render: (val: string) => {
        const upper = (val || '').toUpperCase();
        const color = ACTION_COLORS[upper] ?? 'blue';
        return <Tag color={color}>{val}</Tag>;
      },
    },
    {
      title: 'Dự án',
      dataIndex: 'projectName',
      key: 'projectName',
      width: 210,
      render: (val?: string, r?: AdminAuditLog) => val || r?.projectId || '—',
    },
    {
      title: 'Tài nguyên',
      dataIndex: 'resourceName',
      key: 'resourceName',
      width: 210,
      render: (val?: string, r?: AdminAuditLog) => val || r?.resourceId || '—',
    },
    {
      title: 'Địa chỉ IP',
      dataIndex: 'ipAddress',
      key: 'ipAddress',
      width: 135,
      render: (val?: string) => (val ? <Text code>{val}</Text> : '—'),
    },
    {
      title: 'Chi tiết',
      dataIndex: 'details',
      key: 'details',
      render: (val?: string) => val || '—',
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
            Nhật ký hoạt động (Audit Resource)
          </Title>
          <Text type="secondary">
            Theo dõi lịch sử truy cập, chỉnh sửa và chia sẻ tài nguyên dự án (gis_LogAuditResource)
          </Text>
        </div>
        <Space wrap>
          <Input
            allowClear
            placeholder="Tìm theo người dùng, dự án, tài nguyên..."
            prefix={<SearchOutlined style={{ color: '#94a3b8' }} />}
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            onPressEnter={fetchLogs}
            style={{ width: 290 }}
          />
          <Select
            allowClear
            placeholder="Loại hành động"
            value={actionFilter}
            onChange={(val) => {
              setActionFilter(val);
              setPage(1);
            }}
            style={{ width: 160 }}
            options={[
              { label: 'Xem (VIEW)', value: 'VIEW' },
              { label: 'Tạo mới (CREATE)', value: 'CREATE' },
              { label: 'Cập nhật (UPDATE)', value: 'UPDATE' },
              { label: 'Xóa (DELETE)', value: 'DELETE' },
              { label: 'Tải lên (UPLOAD)', value: 'UPLOAD' },
              { label: 'Tải xuống (DOWNLOAD)', value: 'DOWNLOAD' },
              { label: 'Chia sẻ (SHARE)', value: 'SHARE' },
            ]}
          />
          <Button icon={<ReloadOutlined />} onClick={fetchLogs} loading={loading}>
            Làm mới
          </Button>
        </Space>
      </div>

      <Table<AdminAuditLog>
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={logs}
        scroll={{ x: 1120 }}
        pagination={{
          current: page,
          pageSize,
          total,
          showSizeChanger: true,
          showTotal: (t) => `Tổng ${t} bản ghi`,
          onChange: (nextPage, nextSize) => {
            setPage(nextPage);
            setPageSize(nextSize);
          },
        }}
      />
    </Card>
  );
};
