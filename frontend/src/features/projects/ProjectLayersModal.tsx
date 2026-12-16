import React, { useState } from 'react';
import {
  Button,
  Col,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Row,
  Select,
  Table,
  Tabs,
  Tag,
  Typography,
  message,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { DeleteOutlined, PlusOutlined } from '@ant-design/icons';
import { api } from '../../core/api/client';
import type {
  CadLayer,
  GcpPoint,
  MeshLayer,
  OrthoLayer,
  PointcloudLayer,
  Project,
  Vr360Pin,
} from '../../core/types';

const { Text } = Typography;

export type ProjectLayerType =
  | 'orthoLayers'
  | 'cadLayers'
  | 'meshLayers'
  | 'pointcloudLayers'
  | 'gcps'
  | 'vr360Pins';

interface Props {
  project: Project;
  open: boolean;
  onClose: () => void;
  onRefresh: () => Promise<void>;
}

interface TabSectionProps<T extends { id: string }> {
  projectId: string;
  layerType: ProjectLayerType;
  dataSource: T[];
  columns: ColumnsType<T>;
  initialValues?: Record<string, unknown>;
  transformValues?: (values: Record<string, unknown>) => Record<string, unknown>;
  onRefresh: () => Promise<void>;
  emptyText: string;
  children: React.ReactNode;
}

function formatToday(): string {
  const now = new Date();
  const dd = String(now.getDate()).padStart(2, '0');
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const yyyy = now.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

function extractErrorMessage(err: unknown, fallback: string): string {
  const maybeAxios = err as { response?: { data?: { message?: string } } };
  return maybeAxios?.response?.data?.message || fallback;
}

function LayerTabSection<T extends { id: string }>({
  projectId,
  layerType,
  dataSource,
  columns,
  initialValues,
  transformValues,
  onRefresh,
  emptyText,
  children,
}: TabSectionProps<T>) {
  const [form] = Form.useForm();
  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const handleAdd = async (values: Record<string, unknown>) => {
    setSubmitting(true);
    try {
      const payload = transformValues ? transformValues(values) : values;
      await api.post(`/projects/${projectId}/layers/${layerType}`, payload);
      message.success('Đã thêm dữ liệu vào dự án.');
      form.resetFields();
      await onRefresh();
    } catch (err) {
      message.error(extractErrorMessage(err, 'Không thể thêm lớp dữ liệu.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (layerId: string) => {
    setDeletingId(layerId);
    try {
      await api.delete(`/projects/${projectId}/layers/${layerType}/${layerId}`);
      message.success('Đã xóa lớp dữ liệu.');
      await onRefresh();
    } catch (err) {
      message.error(extractErrorMessage(err, 'Không thể xóa lớp dữ liệu.'));
    } finally {
      setDeletingId(null);
    }
  };

  const mergedColumns: ColumnsType<T> = [
    ...columns,
    {
      title: 'Thao tác',
      key: 'actions',
      width: 84,
      align: 'center',
      render: (_value, record) => (
        <Popconfirm
          title="Xóa dữ liệu này?"
          okText="Xóa"
          cancelText="Hủy"
          okButtonProps={{ danger: true }}
          onConfirm={() => handleDelete(record.id)}
        >
          <Button
            size="small"
            danger
            icon={<DeleteOutlined />}
            loading={deletingId === record.id}
            aria-label="Xóa lớp"
          />
        </Popconfirm>
      ),
    },
  ];

  return (
    <div>
      <Form
        form={form}
        layout="vertical"
        initialValues={initialValues}
        onFinish={handleAdd}
        style={{
          background: '#f8fafc',
          padding: '12px 14px 4px',
          borderRadius: 8,
          border: '1px solid #e5e9f0',
          marginBottom: 14,
        }}
      >
        <Row gutter={12} align="bottom">
          {children}
          <Col xs={24} sm={6} md={4}>
            <Form.Item>
              <Button
                type="primary"
                htmlType="submit"
                icon={<PlusOutlined />}
                loading={submitting}
                block
                className="btn-gradient-primary"
              >
                Thêm mới
              </Button>
            </Form.Item>
          </Col>
        </Row>
      </Form>

      <Table<T>
        rowKey="id"
        size="small"
        dataSource={dataSource}
        columns={mergedColumns}
        pagination={false}
        scroll={{ y: 260 }}
        locale={{ emptyText }}
      />
    </div>
  );
}

export const ProjectLayersModal: React.FC<Props> = ({ project, open, onClose, onRefresh }) => {
  const today = formatToday();

  const orthoColumns: ColumnsType<OrthoLayer> = [
    { title: 'Tên lớp ảnh', dataIndex: 'name', key: 'name', ellipsis: true },
    { title: 'Ngày chụp', dataIndex: 'date', key: 'date', width: 115 },
    {
      title: 'Tile URL',
      dataIndex: 'tileUrl',
      key: 'tileUrl',
      ellipsis: true,
      render: (url: string) => (
        <Text code style={{ fontSize: 11 }}>
          {url || '—'}
        </Text>
      ),
    },
  ];

  const cadColumns: ColumnsType<CadLayer> = [
    { title: 'Tên bản vẽ', dataIndex: 'name', key: 'name', ellipsis: true },
    {
      title: 'Định dạng',
      dataIndex: 'format',
      key: 'format',
      width: 110,
      render: (fmt: CadLayer['format']) => <Tag color="blue">{fmt}</Tag>,
    },
    { title: 'Ngày cập nhật', dataIndex: 'date', key: 'date', width: 120 },
  ];

  const meshColumns: ColumnsType<MeshLayer> = [
    { title: 'Tên lớp 3D Mesh', dataIndex: 'name', key: 'name', ellipsis: true },
    { title: 'Ngày tạo', dataIndex: 'date', key: 'date', width: 115 },
    {
      title: 'Tileset URL',
      dataIndex: 'tilesetUrl',
      key: 'tilesetUrl',
      ellipsis: true,
      render: (url: string) => (
        <Text code style={{ fontSize: 11 }}>
          {url || '—'}
        </Text>
      ),
    },
  ];

  const pointcloudColumns: ColumnsType<PointcloudLayer> = [
    { title: 'Tên lớp Pointcloud', dataIndex: 'name', key: 'name', ellipsis: true },
    { title: 'Ngày quét', dataIndex: 'date', key: 'date', width: 115 },
    {
      title: 'Tileset URL',
      dataIndex: 'tilesetUrl',
      key: 'tilesetUrl',
      ellipsis: true,
      render: (url: string) => (
        <Text code style={{ fontSize: 11 }}>
          {url || '—'}
        </Text>
      ),
    },
  ];

  const gcpColumns: ColumnsType<GcpPoint> = [
    { title: 'Tên điểm', dataIndex: 'name', key: 'name', width: 110 },
    { title: 'Nhóm', dataIndex: 'groupName', key: 'groupName', width: 130, ellipsis: true },
    { title: 'Kinh tuyến', dataIndex: 'meridian', key: 'meridian', width: 95 },
    { title: 'X (m)', dataIndex: 'x', key: 'x', width: 115, render: (v: number) => Number(v).toFixed(2) },
    { title: 'Y (m)', dataIndex: 'y', key: 'y', width: 110, render: (v: number) => Number(v).toFixed(2) },
    { title: 'Z (m)', dataIndex: 'z', key: 'z', width: 80, render: (v: number) => Number(v).toFixed(2) },
  ];

  const vr360Columns: ColumnsType<Vr360Pin> = [
    { title: 'Tiêu đề', dataIndex: 'title', key: 'title', ellipsis: true },
    { title: 'Lat', dataIndex: 'lat', key: 'lat', width: 100, render: (v: number) => Number(v).toFixed(5) },
    { title: 'Lng', dataIndex: 'lng', key: 'lng', width: 105, render: (v: number) => Number(v).toFixed(5) },
    {
      title: 'Panorama URL',
      dataIndex: 'panoramaUrl',
      key: 'panoramaUrl',
      ellipsis: true,
      render: (url: string) => (
        <Text code style={{ fontSize: 11 }}>
          {url || '—'}
        </Text>
      ),
    },
  ];

  return (
    <Modal
      title={`Quản lý dữ liệu dự án — ${project.name}`}
      open={open}
      onCancel={onClose}
      width={940}
      destroyOnClose={false}
      footer={[
        <Button key="close" onClick={onClose}>
          Đóng
        </Button>,
      ]}
    >
      <Tabs
        defaultActiveKey="orthoLayers"
        items={[
          {
            key: 'orthoLayers',
            label: `Ảnh trực giao (2D) (${project.orthoLayers.length})`,
            children: (
              <LayerTabSection<OrthoLayer>
                projectId={project.id}
                layerType="orthoLayers"
                dataSource={project.orthoLayers}
                columns={orthoColumns}
                initialValues={{ date: today, visible: true, opacity: 0.9 }}
                transformValues={(v) => ({
                  name: String(v.name ?? '').trim(),
                  date: String(v.date ?? today).trim(),
                  tileUrl: String(v.tileUrl ?? '').trim(),
                  visible: true,
                  opacity: 0.9,
                })}
                onRefresh={onRefresh}
                emptyText="Chưa có ảnh trực giao nào."
              >
                <Col xs={24} sm={12} md={7}>
                  <Form.Item name="name" label="Tên lớp ảnh" rules={[{ required: true, message: 'Nhập tên lớp' }]}>
                    <Input placeholder="VD: ortho_binh_minh.tif" />
                  </Form.Item>
                </Col>
                <Col xs={24} sm={12} md={4}>
                  <Form.Item name="date" label="Ngày chụp" rules={[{ required: true, message: 'Nhập ngày' }]}>
                    <Input placeholder="DD/MM/YYYY" />
                  </Form.Item>
                </Col>
                <Col xs={24} sm={18} md={9}>
                  <Form.Item name="tileUrl" label="Tile URL (XYZ)" rules={[{ required: true, message: 'Nhập Tile URL' }]}>
                    <Input placeholder="https://.../tiles/{z}/{x}/{y}.png" />
                  </Form.Item>
                </Col>
              </LayerTabSection>
            ),
          },
          {
            key: 'cadLayers',
            label: `Bản vẽ CAD (${project.cadLayers.length})`,
            children: (
              <LayerTabSection<CadLayer>
                projectId={project.id}
                layerType="cadLayers"
                dataSource={project.cadLayers}
                columns={cadColumns}
                initialValues={{ date: today, format: 'DXF' }}
                transformValues={(v) => ({
                  name: String(v.name ?? '').trim(),
                  date: String(v.date ?? today).trim(),
                  format: v.format ?? 'DXF',
                  visible: true,
                  projectionMode: 'drape',
                  heightOffset: 0,
                })}
                onRefresh={onRefresh}
                emptyText="Chưa có bản vẽ CAD nào."
              >
                <Col xs={24} sm={12} md={10}>
                  <Form.Item name="name" label="Tên bản vẽ CAD" rules={[{ required: true, message: 'Nhập tên bản vẽ' }]}>
                    <Input placeholder="VD: RG_DIA_CHINH_2026" />
                  </Form.Item>
                </Col>
                <Col xs={24} sm={12} md={5}>
                  <Form.Item name="date" label="Ngày cập nhật" rules={[{ required: true, message: 'Nhập ngày' }]}>
                    <Input placeholder="DD/MM/YYYY" />
                  </Form.Item>
                </Col>
                <Col xs={24} sm={18} md={5}>
                  <Form.Item name="format" label="Định dạng" rules={[{ required: true, message: 'Chọn định dạng' }]}>
                    <Select
                      options={[
                        { value: 'DXF', label: 'DXF' },
                        { value: 'DGN', label: 'DGN' },
                        { value: 'DWG', label: 'DWG' },
                        { value: 'GEOJSON', label: 'GEOJSON' },
                      ]}
                    />
                  </Form.Item>
                </Col>
              </LayerTabSection>
            ),
          },
          {
            key: 'meshLayers',
            label: `3D Mesh (${project.meshLayers.length})`,
            children: (
              <LayerTabSection<MeshLayer>
                projectId={project.id}
                layerType="meshLayers"
                dataSource={project.meshLayers}
                columns={meshColumns}
                initialValues={{ date: today }}
                transformValues={(v) => ({
                  name: String(v.name ?? '').trim(),
                  date: String(v.date ?? today).trim(),
                  tilesetUrl: String(v.tilesetUrl ?? '').trim(),
                  visible: true,
                  elevationOffset: 0,
                })}
                onRefresh={onRefresh}
                emptyText="Chưa có lớp 3D Mesh nào."
              >
                <Col xs={24} sm={12} md={7}>
                  <Form.Item name="name" label="Tên lớp 3D Mesh" rules={[{ required: true, message: 'Nhập tên lớp' }]}>
                    <Input placeholder="VD: mesh_lod19.zip" />
                  </Form.Item>
                </Col>
                <Col xs={24} sm={12} md={4}>
                  <Form.Item name="date" label="Ngày tạo" rules={[{ required: true, message: 'Nhập ngày' }]}>
                    <Input placeholder="DD/MM/YYYY" />
                  </Form.Item>
                </Col>
                <Col xs={24} sm={18} md={9}>
                  <Form.Item name="tilesetUrl" label="Tileset URL (3D Tiles)">
                    <Input placeholder="https://.../tileset.json" />
                  </Form.Item>
                </Col>
              </LayerTabSection>
            ),
          },
          {
            key: 'pointcloudLayers',
            label: `Pointcloud (${project.pointcloudLayers.length})`,
            children: (
              <LayerTabSection<PointcloudLayer>
                projectId={project.id}
                layerType="pointcloudLayers"
                dataSource={project.pointcloudLayers}
                columns={pointcloudColumns}
                initialValues={{ date: today }}
                transformValues={(v) => ({
                  name: String(v.name ?? '').trim(),
                  date: String(v.date ?? today).trim(),
                  tilesetUrl: String(v.tilesetUrl ?? '').trim(),
                  visible: true,
                  pointCount: 0,
                })}
                onRefresh={onRefresh}
                emptyText="Chưa có lớp Pointcloud nào."
              >
                <Col xs={24} sm={12} md={7}>
                  <Form.Item name="name" label="Tên lớp Pointcloud" rules={[{ required: true, message: 'Nhập tên lớp' }]}>
                    <Input placeholder="VD: lidar_cloud_01.las" />
                  </Form.Item>
                </Col>
                <Col xs={24} sm={12} md={4}>
                  <Form.Item name="date" label="Ngày quét" rules={[{ required: true, message: 'Nhập ngày' }]}>
                    <Input placeholder="DD/MM/YYYY" />
                  </Form.Item>
                </Col>
                <Col xs={24} sm={18} md={9}>
                  <Form.Item name="tilesetUrl" label="Tileset URL">
                    <Input placeholder="https://.../pointcloud/tileset.json" />
                  </Form.Item>
                </Col>
              </LayerTabSection>
            ),
          },
          {
            key: 'gcps',
            label: `Điểm khống chế (GCP) (${project.gcps.length})`,
            children: (
              <LayerTabSection<GcpPoint>
                projectId={project.id}
                layerType="gcps"
                dataSource={project.gcps}
                columns={gcpColumns}
                initialValues={{ groupName: 'Nhóm mặc định', meridian: project.meridian || '105-0', z: 0 }}
                transformValues={(v) => ({
                  name: String(v.name ?? '').trim(),
                  groupName: String(v.groupName ?? 'Nhóm mặc định').trim(),
                  meridian: String(v.meridian ?? project.meridian).trim(),
                  x: Number(v.x ?? 0),
                  y: Number(v.y ?? 0),
                  z: Number(v.z ?? 0),
                  createdAt: `${today} ${new Date().toTimeString().slice(0, 5)}`,
                })}
                onRefresh={onRefresh}
                emptyText="Chưa có điểm khống chế nào."
              >
                <Col xs={24} sm={8} md={4}>
                  <Form.Item name="name" label="Tên điểm" rules={[{ required: true, message: 'Nhập tên' }]}>
                    <Input placeholder="GCP-03" />
                  </Form.Item>
                </Col>
                <Col xs={24} sm={8} md={4}>
                  <Form.Item name="groupName" label="Nhóm" rules={[{ required: true, message: 'Nhập nhóm' }]}>
                    <Input placeholder="Nhóm mặc định" />
                  </Form.Item>
                </Col>
                <Col xs={24} sm={8} md={3}>
                  <Form.Item name="meridian" label="Kinh tuyến" rules={[{ required: true, message: 'Nhập kinh tuyến' }]}>
                    <Input placeholder="105-0" />
                  </Form.Item>
                </Col>
                <Col xs={24} sm={8} md={3}>
                  <Form.Item name="x" label="X (m)" rules={[{ required: true, message: 'Nhập X' }]}>
                    <InputNumber style={{ width: '100%' }} placeholder="2219845" />
                  </Form.Item>
                </Col>
                <Col xs={24} sm={8} md={3}>
                  <Form.Item name="y" label="Y (m)" rules={[{ required: true, message: 'Nhập Y' }]}>
                    <InputNumber style={{ width: '100%' }} placeholder="615312" />
                  </Form.Item>
                </Col>
                <Col xs={24} sm={8} md={3}>
                  <Form.Item name="z" label="Z (m)" rules={[{ required: true, message: 'Nhập Z' }]}>
                    <InputNumber style={{ width: '100%' }} step={0.1} placeholder="3.2" />
                  </Form.Item>
                </Col>
              </LayerTabSection>
            ),
          },
          {
            key: 'vr360Pins',
            label: `Ghim VR360 (${project.vr360Pins.length})`,
            children: (
              <LayerTabSection<Vr360Pin>
                projectId={project.id}
                layerType="vr360Pins"
                dataSource={project.vr360Pins}
                columns={vr360Columns}
                initialValues={{ lat: project.center.lat, lng: project.center.lng }}
                transformValues={(v) => ({
                  title: String(v.title ?? '').trim(),
                  lat: Number(v.lat ?? project.center.lat),
                  lng: Number(v.lng ?? project.center.lng),
                  panoramaUrl: String(v.panoramaUrl ?? '').trim(),
                  capturedAt: today,
                })}
                onRefresh={onRefresh}
                emptyText="Chưa có ghim VR360 nào."
              >
                <Col xs={24} sm={12} md={6}>
                  <Form.Item name="title" label="Tiêu đề VR360" rules={[{ required: true, message: 'Nhập tiêu đề' }]}>
                    <Input placeholder="VD: Ngã tư trung tâm" />
                  </Form.Item>
                </Col>
                <Col xs={12} sm={6} md={3}>
                  <Form.Item name="lat" label="Lat" rules={[{ required: true, message: 'Nhập Lat' }]}>
                    <InputNumber style={{ width: '100%' }} step={0.0001} />
                  </Form.Item>
                </Col>
                <Col xs={12} sm={6} md={3}>
                  <Form.Item name="lng" label="Lng" rules={[{ required: true, message: 'Nhập Lng' }]}>
                    <InputNumber style={{ width: '100%' }} step={0.0001} />
                  </Form.Item>
                </Col>
                <Col xs={24} sm={18} md={8}>
                  <Form.Item name="panoramaUrl" label="Panorama URL" rules={[{ required: true, message: 'Nhập Panorama URL' }]}>
                    <Input placeholder="https://.../panorama-360.jpg" />
                  </Form.Item>
                </Col>
              </LayerTabSection>
            ),
          },
        ]}
      />
    </Modal>
  );
};
