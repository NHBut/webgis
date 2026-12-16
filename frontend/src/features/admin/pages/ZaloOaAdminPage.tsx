import React, { useCallback, useEffect, useState } from 'react';
import {
  Avatar,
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
import {
  CheckCircleOutlined,
  MessageOutlined,
  ReloadOutlined,
  SearchOutlined,
} from '@ant-design/icons';
import {
  adminApi,
  formatViDateTime,
  type ZaloOaAccount,
} from '../adminApi';

const { Title, Text } = Typography;

export const ZaloOaAdminPage: React.FC = () => {
  const [accounts, setAccounts] = useState<ZaloOaAccount[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string | undefined>(undefined);
  const [loading, setLoading] = useState(false);

  const fetchAccounts = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminApi.getZaloOaAccounts({
        q: search.trim() || undefined,
        status: statusFilter || undefined,
        page,
        pageSize,
      });
      setAccounts(res.items);
      setTotal(res.total);
    } catch {
      message.error('Không thể tải danh sách tài khoản Zalo OA.');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, page, pageSize]);

  useEffect(() => {
    fetchAccounts();
  }, [fetchAccounts]);

  const columns: ColumnsType<ZaloOaAccount> = [
    {
      title: 'Cán bộ / Tài khoản Zalo',
      key: 'account',
      width: 260,
      render: (_: unknown, r) => (
        <Space>
          <Avatar src={r.avatarUrl} style={{ background: '#0068ff' }} icon={<MessageOutlined />}>
            {r.displayName?.charAt(0)?.toUpperCase()}
          </Avatar>
          <div>
            <Space size={6}>
              <Text strong>{r.fullName || r.displayName}</Text>
              {r.isVerified && (
                <CheckCircleOutlined style={{ color: '#16a34a' }} title="Đã xác thực" />
              )}
            </Space>
            {r.zaloUserId && (
              <div>
                <Text type="secondary" style={{ fontSize: 12 }}>
                  Zalo ID: {r.zaloUserId}
                </Text>
              </div>
            )}
          </div>
        </Space>
      ),
    },
    {
      title: 'Số điện thoại',
      dataIndex: 'phoneNumber',
      key: 'phoneNumber',
      width: 140,
      render: (val?: string) => val || '—',
    },
    {
      title: 'Đơn vị / Chức vụ',
      key: 'department',
      width: 210,
      render: (_: unknown, r) => (
        <div>
          <div>{r.department || '—'}</div>
          {r.position && (
            <Text type="secondary" style={{ fontSize: 12 }}>
              {r.position}
            </Text>
          )}
        </div>
      ),
    },
    {
      title: 'Địa bàn quản lý',
      key: 'area',
      width: 190,
      render: (_: unknown, r) => {
        const parts = [r.commune, r.province].filter(Boolean);
        return parts.length > 0 ? parts.join(', ') : '—';
      },
    },
    {
      title: 'Tài khoản liên kết',
      dataIndex: 'linkedUserName',
      key: 'linkedUserName',
      width: 160,
      render: (val?: string) => (val ? <Tag color="blue">@{val}</Tag> : '—'),
    },
    {
      title: 'Trạng thái',
      key: 'status',
      width: 135,
      render: (_: unknown, r) =>
        r.isActive ? (
          <Tag color="success">{r.status || 'Đang hoạt động'}</Tag>
        ) : (
          <Tag color="default">{r.status || 'Ngừng hoạt động'}</Tag>
        ),
    },
    {
      title: 'Đồng bộ gần nhất',
      dataIndex: 'lastSyncedAt',
      key: 'lastSyncedAt',
      width: 165,
      render: (val?: string, r?: ZaloOaAccount) => formatViDateTime(val || r?.createdOnDate),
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
            Quản lý tài khoản Zalo OA &amp; Cán bộ địa chính
          </Title>
          <Text type="secondary">
            Danh sách tài khoản Zalo Official Account và cán bộ kết nối quy chủ đất
          </Text>
        </div>
        <Space wrap>
          <Input
            allowClear
            placeholder="Tìm theo tên, SĐT, Zalo ID, địa bàn..."
            prefix={<SearchOutlined style={{ color: '#94a3b8' }} />}
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            onPressEnter={fetchAccounts}
            style={{ width: 290 }}
          />
          <Select
            allowClear
            placeholder="Trạng thái"
            value={statusFilter}
            onChange={(val) => {
              setStatusFilter(val);
              setPage(1);
            }}
            style={{ width: 160 }}
            options={[
              { label: 'Hoạt động', value: 'ACTIVE' },
              { label: 'Ngừng hoạt động', value: 'INACTIVE' },
            ]}
          />
          <Button icon={<ReloadOutlined />} onClick={fetchAccounts} loading={loading}>
            Làm mới
          </Button>
        </Space>
      </div>

      <Table<ZaloOaAccount>
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={accounts}
        scroll={{ x: 1120 }}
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
    </Card>
  );
};
