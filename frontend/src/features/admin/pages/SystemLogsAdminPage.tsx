import React, { useCallback, useEffect, useState } from 'react';
import {
  Button,
  Card,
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
  EyeOutlined,
  ReloadOutlined,
  SearchOutlined,
} from '@ant-design/icons';
import {
  adminApi,
  formatViDateTime,
  type AdminSystemLog,
  type SystemLogCategory,
} from '../adminApi';

const { Title, Text } = Typography;

const CATEGORY_TABS: Array<{ key: SystemLogCategory; label: string }> = [
  { key: 'ALL', label: 'Tất cả' },
  { key: 'SYSTEM', label: 'Hệ thống' },
  { key: 'SECURITY', label: 'Bảo mật' },
  { key: 'DATA', label: 'Dữ liệu' },
  { key: 'ERROR', label: 'Lỗi' },
];

const LEVEL_COLORS: Record<string, string> = {
  INFO: 'blue',
  WARN: 'warning',
  WARNING: 'warning',
  ERROR: 'error',
  CRITICAL: 'magenta',
  DEBUG: 'default',
};

const CATEGORY_LABELS: Record<string, { label: string; color: string }> = {
  SYSTEM: { label: 'Hệ thống', color: 'geekblue' },
  SECURITY: { label: 'Bảo mật', color: 'purple' },
  DATA: { label: 'Dữ liệu', color: 'cyan' },
  ERROR: { label: 'Lỗi', color: 'red' },
};

export const SystemLogsAdminPage: React.FC = () => {
  const [category, setCategory] = useState<SystemLogCategory>('ALL');
  const [logs, setLogs] = useState<AdminSystemLog[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [detailLog, setDetailLog] = useState<AdminSystemLog | null>(null);

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminApi.getSystemLogs({
        q: search.trim() || undefined,
        category,
        page,
        pageSize,
      });
      setLogs(res.items);
      setTotal(res.total);
    } catch {
      message.error('Không thể tải nhật ký hệ thống.');
    } finally {
      setLoading(false);
    }
  }, [category, search, page, pageSize]);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  const columns: ColumnsType<AdminSystemLog> = [
    {
      title: 'Thời gian',
      dataIndex: 'createdOnDate',
      key: 'createdOnDate',
      width: 170,
      render: (val: string) => formatViDateTime(val),
    },
    {
      title: 'Phân loại',
      dataIndex: 'category',
      key: 'category',
      width: 120,
      render: (val: string) => {
        const meta = CATEGORY_LABELS[val?.toUpperCase()] ?? { label: val, color: 'default' };
        return <Tag color={meta.color}>{meta.label}</Tag>;
      },
    },
    {
      title: 'Mức độ',
      dataIndex: 'level',
      key: 'level',
      width: 105,
      render: (val: string) => (
        <Tag color={LEVEL_COLORS[val?.toUpperCase()] ?? 'default'}>{val || 'INFO'}</Tag>
      ),
    },
    {
      title: 'Nguồn / Module',
      dataIndex: 'source',
      key: 'source',
      width: 160,
      render: (val?: string) => val || '—',
    },
    {
      title: 'Nội dung',
      dataIndex: 'message',
      key: 'message',
      render: (val: string) => (
        <Text ellipsis={{ tooltip: val }} style={{ maxWidth: 420 }}>
          {val}
        </Text>
      ),
    },
    {
      title: 'Người dùng / IP',
      key: 'actor',
      width: 180,
      render: (_: unknown, r) => (
        <div>
          <div>{r.userName || 'System'}</div>
          {r.ipAddress && (
            <Text type="secondary" style={{ fontSize: 11 }}>
              {r.ipAddress}
            </Text>
          )}
        </div>
      ),
    },
    {
      title: 'Chi tiết',
      key: 'detail',
      width: 85,
      render: (_: unknown, r) => (
        <Button size="small" icon={<EyeOutlined />} onClick={() => setDetailLog(r)} />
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
          marginBottom: 8,
        }}
      >
        <div>
          <Title level={4} style={{ margin: 0 }}>
            Nhật ký hệ thống
          </Title>
          <Text type="secondary">
            Giám sát sự kiện hệ thống, bảo mật, thao tác dữ liệu và lỗi ứng dụng
          </Text>
        </div>
        <Space wrap>
          <Input
            allowClear
            placeholder="Tìm theo nội dung, module, người dùng..."
            prefix={<SearchOutlined style={{ color: '#94a3b8' }} />}
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            onPressEnter={fetchLogs}
            style={{ width: 290 }}
          />
          <Button icon={<ReloadOutlined />} onClick={fetchLogs} loading={loading}>
            Làm mới
          </Button>
        </Space>
      </div>

      <Tabs
        activeKey={category}
        onChange={(key) => {
          setCategory(key as SystemLogCategory);
          setPage(1);
        }}
        items={CATEGORY_TABS.map((tab) => ({
          key: tab.key,
          label: tab.label,
        }))}
      />

      <Table<AdminSystemLog>
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={logs}
        scroll={{ x: 1080 }}
        pagination={{
          current: page,
          pageSize,
          total,
          showSizeChanger: true,
          showTotal: (t) => `Tổng ${t} dòng log`,
          onChange: (nextPage, nextSize) => {
            setPage(nextPage);
            setPageSize(nextSize);
          },
        }}
      />

      <Modal
        title="Chi tiết nhật ký hệ thống"
        open={Boolean(detailLog)}
        onCancel={() => setDetailLog(null)}
        footer={[
          <Button key="close" onClick={() => setDetailLog(null)}>
            Đóng
          </Button>,
        ]}
        width={680}
      >
        {detailLog && (
          <Space direction="vertical" size={10} style={{ width: '100%' }}>
            <div>
              <Text type="secondary">Thời gian: </Text>
              <Text strong>{formatViDateTime(detailLog.createdOnDate)}</Text>
            </div>
            <div>
              <Text type="secondary">Phân loại / Mức độ: </Text>
              <Tag>{detailLog.category}</Tag>
              <Tag color={LEVEL_COLORS[detailLog.level] ?? 'default'}>{detailLog.level}</Tag>
            </div>
            {detailLog.requestPath && (
              <div>
                <Text type="secondary">Đường dẫn: </Text>
                <Text code>{detailLog.requestPath}</Text>
                {detailLog.statusCode && <Tag style={{ marginLeft: 8 }}>{detailLog.statusCode}</Tag>}
              </div>
            )}
            <div>
              <Text type="secondary">Thông điệp:</Text>
              <div
                style={{
                  marginTop: 4,
                  padding: 10,
                  background: '#f8fafc',
                  borderRadius: 6,
                  border: '1px solid #e2e8f0',
                }}
              >
                {detailLog.message}
              </div>
            </div>
            {detailLog.stackTrace && (
              <div>
                <Text type="secondary">Stack Trace:</Text>
                <pre
                  style={{
                    marginTop: 4,
                    padding: 10,
                    background: '#0f172a',
                    color: '#e2e8f0',
                    borderRadius: 6,
                    maxHeight: 260,
                    overflow: 'auto',
                    fontSize: 12,
                  }}
                >
                  {detailLog.stackTrace}
                </pre>
              </div>
            )}
          </Space>
        )}
      </Modal>
    </Card>
  );
};
