import React, { useCallback, useEffect, useState } from 'react';
import {
  Button,
  Card,
  Col,
  Input,
  Progress,
  Row,
  Select,
  Space,
  Statistic,
  Table,
  Tag,
  Tooltip,
  Typography,
  message,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import {
  CheckCircleOutlined,
  ClockCircleOutlined,
  CloudUploadOutlined,
  CloseCircleOutlined,
  ReloadOutlined,
  SearchOutlined,
  SyncOutlined,
} from '@ant-design/icons';
import {
  adminApi,
  formatViDateTime,
  type AdminUploadJob,
  type UploadJobStatus,
  type UploadJobsSummary,
} from '../adminApi';

const { Title, Text } = Typography;

const STATUS_META: Record<
  UploadJobStatus,
  { label: string; color: string; progressStatus: 'success' | 'active' | 'normal' | 'exception' }
> = {
  COMPLETED: { label: 'Hoàn thành', color: 'success', progressStatus: 'success' },
  PROCESSING: { label: 'Đang xử lý', color: 'processing', progressStatus: 'active' },
  PENDING: { label: 'Chờ xử lý', color: 'warning', progressStatus: 'normal' },
  FAILED: { label: 'Lỗi', color: 'error', progressStatus: 'exception' },
};

function formatBytes(bytes?: number): string {
  if (bytes === undefined || !Number.isFinite(bytes) || bytes <= 0) return '—';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const idx = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  const value = bytes / 1024 ** idx;
  return `${value.toFixed(idx === 0 ? 0 : 1)} ${units[idx]}`;
}

export const UploadTrackerPage: React.FC = () => {
  const [jobs, setJobs] = useState<AdminUploadJob[]>([]);
  const [summary, setSummary] = useState<UploadJobsSummary>({
    total: 0,
    completed: 0,
    processing: 0,
    pending: 0,
    failed: 0,
  });
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [loading, setLoading] = useState(false);

  const fetchJobs = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminApi.getUploadJobs({
        q: search.trim() || undefined,
        status: statusFilter,
        page,
        pageSize,
      });
      setJobs(res.items);
      setTotal(res.total);
      setSummary(res.summary);
    } catch {
      message.error('Không thể tải danh sách tiến trình tải lên.');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, page, pageSize]);

  useEffect(() => {
    fetchJobs();
  }, [fetchJobs]);

  const columns: ColumnsType<AdminUploadJob> = [
    {
      title: 'Tệp tải lên',
      key: 'fileName',
      width: 270,
      render: (_: unknown, r) => (
        <div>
          <Text strong ellipsis={{ tooltip: r.fileName }} style={{ maxWidth: 240, display: 'block' }}>
            {r.fileName}
          </Text>
          <Space size={6} style={{ marginTop: 2 }}>
            {r.resourceType && <Tag style={{ margin: 0, fontSize: 11 }}>{r.resourceType}</Tag>}
            {r.fileSize ? (
              <Text type="secondary" style={{ fontSize: 12 }}>
                {formatBytes(r.fileSize)}
              </Text>
            ) : null}
          </Space>
        </div>
      ),
    },
    {
      title: 'Dự án',
      dataIndex: 'projectName',
      key: 'projectName',
      width: 200,
      render: (val?: string, r?: AdminUploadJob) => val || r?.projectId || '—',
    },
    {
      title: 'Người tải lên',
      dataIndex: 'userName',
      key: 'userName',
      width: 150,
      render: (val?: string) => val || '—',
    },
    {
      title: 'Tiến độ',
      key: 'progress',
      width: 220,
      render: (_: unknown, r) => {
        const meta = STATUS_META[r.status] ?? STATUS_META.PENDING;
        return (
          <div>
            <Progress
              percent={r.progress}
              size="small"
              status={meta.progressStatus}
              style={{ marginBottom: 2 }}
            />
            {r.stage && (
              <Text type="secondary" style={{ fontSize: 11 }}>
                {r.stage}
              </Text>
            )}
          </div>
        );
      },
    },
    {
      title: 'Trạng thái',
      dataIndex: 'status',
      key: 'status',
      width: 140,
      render: (status: UploadJobStatus, r) => {
        const meta = STATUS_META[status] ?? STATUS_META.PENDING;
        const tag = <Tag color={meta.color}>{meta.label}</Tag>;
        if (r.errorMessage) {
          return <Tooltip title={r.errorMessage}>{tag}</Tooltip>;
        }
        return tag;
      },
    },
    {
      title: 'Thời gian tạo',
      dataIndex: 'createdOnDate',
      key: 'createdOnDate',
      width: 165,
      render: (val?: string) => formatViDateTime(val),
    },
  ];

  return (
    <Space direction="vertical" size={16} style={{ width: '100%' }}>
      <Row gutter={[16, 16]}>
        <Col xs={24} sm={12} lg={4} xl={4} style={{ flex: '1 1 180px' }}>
          <Card bordered={false} style={{ borderRadius: 12, boxShadow: '0 2px 8px rgba(15, 23, 42, 0.04)' }}>
            <Statistic
              title="Tổng tiến trình"
              value={summary.total}
              prefix={<CloudUploadOutlined style={{ color: '#14171a' }} />}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={5} xl={5} style={{ flex: '1 1 180px' }}>
          <Card bordered={false} style={{ borderRadius: 12, boxShadow: '0 2px 8px rgba(15, 23, 42, 0.04)' }}>
            <Statistic
              title="Hoàn thành"
              value={summary.completed}
              valueStyle={{ color: '#52c41a' }}
              prefix={<CheckCircleOutlined />}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={5} xl={5} style={{ flex: '1 1 180px' }}>
          <Card bordered={false} style={{ borderRadius: 12, boxShadow: '0 2px 8px rgba(15, 23, 42, 0.04)' }}>
            <Statistic
              title="Đang xử lý"
              value={summary.processing}
              valueStyle={{ color: '#1677ff' }}
              prefix={<SyncOutlined spin={summary.processing > 0} />}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={5} xl={5} style={{ flex: '1 1 180px' }}>
          <Card bordered={false} style={{ borderRadius: 12, boxShadow: '0 2px 8px rgba(15, 23, 42, 0.04)' }}>
            <Statistic
              title="Chờ xử lý"
              value={summary.pending}
              valueStyle={{ color: '#faad14' }}
              prefix={<ClockCircleOutlined />}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={5} xl={5} style={{ flex: '1 1 180px' }}>
          <Card bordered={false} style={{ borderRadius: 12, boxShadow: '0 2px 8px rgba(15, 23, 42, 0.04)' }}>
            <Statistic
              title="Lỗi"
              value={summary.failed}
              valueStyle={{ color: '#d9232e' }}
              prefix={<CloseCircleOutlined />}
            />
          </Card>
        </Col>
      </Row>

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
              Theo dõi tải lên
            </Title>
            <Text type="secondary">
              Giám sát tiến trình tải lên và xử lý dữ liệu bản đồ, 3D Mesh, Pointcloud
            </Text>
          </div>
          <Space wrap>
            <Input
              allowClear
              placeholder="Tìm tên tệp, dự án..."
              prefix={<SearchOutlined />}
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              style={{ width: 240 }}
            />
            <Select
              value={statusFilter}
              onChange={(val) => {
                setStatusFilter(val);
                setPage(1);
              }}
              style={{ width: 170 }}
              options={[
                { value: 'ALL', label: 'Tất cả trạng thái' },
                { value: 'COMPLETED', label: 'Hoàn thành' },
                { value: 'PROCESSING', label: 'Đang xử lý' },
                { value: 'PENDING', label: 'Chờ xử lý' },
                { value: 'FAILED', label: 'Lỗi' },
              ]}
            />
            <Button icon={<ReloadOutlined />} loading={loading} onClick={fetchJobs}>
              Làm mới
            </Button>
          </Space>
        </div>

        <Table<AdminUploadJob>
          rowKey="id"
          columns={columns}
          dataSource={jobs}
          loading={loading}
          scroll={{ x: 1050 }}
          pagination={{
            current: page,
            pageSize,
            total,
            showSizeChanger: true,
            pageSizeOptions: ['10', '15', '30', '50'],
            showTotal: (t) => `Tổng ${t} tiến trình`,
            onChange: (p, ps) => {
              setPage(p);
              setPageSize(ps);
            },
          }}
        />
      </Card>
    </Space>
  );
};
