import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Badge,
  Button,
  Card,
  Col,
  Empty,
  Form,
  Input,
  InputNumber,
  List,
  Modal,
  Popconfirm,
  Row,
  Space,
  Switch,
  Table,
  Tag,
  Tooltip,
  Typography,
  message,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import {
  AppstoreOutlined,
  DeleteOutlined,
  EditOutlined,
  PlusOutlined,
  ReloadOutlined,
  SearchOutlined,
} from '@ant-design/icons';
import {
  adminApi,
  type CodeType,
  type CodeTypeItem,
} from '../adminApi';

const { Title, Text } = Typography;

export const CatalogsAdminPage: React.FC = () => {
  const [codeTypes, setCodeTypes] = useState<CodeType[]>([]);
  const [selectedCodeTypeId, setSelectedCodeTypeId] = useState<string>('');
  const [typeSearch, setTypeSearch] = useState('');
  const [typesLoading, setTypesLoading] = useState(false);

  const [items, setItems] = useState<CodeTypeItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);
  const [itemSearch, setItemSearch] = useState('');
  const [itemsLoading, setItemsLoading] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<CodeTypeItem | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [form] = Form.useForm();

  const fetchCatalogs = useCallback(async () => {
    setTypesLoading(true);
    try {
      const list = await adminApi.getCatalogs();
      setCodeTypes(list);
      if (list.length > 0 && (!selectedCodeTypeId || !list.some((c) => c.id === selectedCodeTypeId))) {
        setSelectedCodeTypeId(list[0].id);
      }
    } catch {
      message.error('Không thể tải danh sách loại danh mục.');
    } finally {
      setTypesLoading(false);
    }
  }, [selectedCodeTypeId]);

  const fetchItems = useCallback(async () => {
    if (!selectedCodeTypeId) {
      setItems([]);
      setTotal(0);
      return;
    }
    setItemsLoading(true);
    try {
      const res = await adminApi.getCatalogItems(selectedCodeTypeId, {
        q: itemSearch.trim() || undefined,
        page,
        pageSize,
      });
      setItems(res.items);
      setTotal(res.total);
    } catch {
      message.error('Không thể tải chi tiết danh mục.');
    } finally {
      setItemsLoading(false);
    }
  }, [selectedCodeTypeId, itemSearch, page, pageSize]);

  useEffect(() => {
    fetchCatalogs();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    fetchItems();
  }, [fetchItems]);

  const filteredCodeTypes = useMemo(() => {
    const q = typeSearch.trim().toLowerCase();
    if (!q) return codeTypes;
    return codeTypes.filter(
      (ct) =>
        ct.title.toLowerCase().includes(q) ||
        ct.code.toLowerCase().includes(q),
    );
  }, [codeTypes, typeSearch]);

  const selectedCodeType = useMemo(
    () => codeTypes.find((c) => c.id === selectedCodeTypeId) ?? null,
    [codeTypes, selectedCodeTypeId],
  );

  const openCreateModal = () => {
    setEditingItem(null);
    form.resetFields();
    form.setFieldsValue({ isActive: true, order: items.length + 1 });
    setModalOpen(true);
  };

  const openEditModal = (record: CodeTypeItem) => {
    setEditingItem(record);
    form.setFieldsValue({
      code: record.code,
      title: record.title,
      value: record.value,
      description: record.description,
      order: record.order ?? 0,
      isActive: record.isActive,
    });
    setModalOpen(true);
  };

  const handleSaveItem = async (values: Record<string, unknown>) => {
    if (!selectedCodeTypeId) return;
    setSubmitting(true);
    try {
      const payload = {
        code: String(values.code ?? ''),
        title: String(values.title ?? ''),
        value: values.value ? String(values.value) : undefined,
        description: values.description ? String(values.description) : undefined,
        order: values.order !== undefined ? Number(values.order) : 0,
        isActive: Boolean(values.isActive),
      };
      if (editingItem) {
        await adminApi.updateCatalogItem(editingItem.id, payload);
        message.success('Cập nhật mục danh mục thành công.');
      } else {
        await adminApi.createCatalogItem(selectedCodeTypeId, payload);
        message.success('Thêm mục danh mục thành công.');
      }
      setModalOpen(false);
      form.resetFields();
      fetchItems();
    } catch (err: any) {
      message.error(err?.response?.data?.message ?? 'Lưu mục danh mục thất bại.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteItem = async (record: CodeTypeItem) => {
    try {
      await adminApi.deleteCatalogItem(record.id);
      message.success(`Đã xóa "${record.title}".`);
      fetchItems();
    } catch (err: any) {
      message.error(err?.response?.data?.message ?? 'Không thể xóa mục danh mục.');
    }
  };

  const columns: ColumnsType<CodeTypeItem> = [
    {
      title: 'Thứ tự',
      dataIndex: 'order',
      key: 'order',
      width: 80,
      render: (val?: number) => val ?? 0,
    },
    {
      title: 'Mã (Code)',
      dataIndex: 'code',
      key: 'code',
      width: 150,
      render: (val: string) => (
        <Tag color="red" style={{ whiteSpace: 'nowrap', margin: 0 }}>
          {val}
        </Tag>
      ),
    },
    {
      title: 'Tên hiển thị',
      dataIndex: 'title',
      key: 'title',
      width: 220,
      ellipsis: true,
      render: (val: string) => <Text strong>{val}</Text>,
    },
    {
      title: 'Giá trị',
      dataIndex: 'value',
      key: 'value',
      width: 150,
      ellipsis: true,
      render: (val?: string) => val || '—',
    },
    {
      title: 'Mô tả',
      dataIndex: 'description',
      key: 'description',
      width: 220,
      ellipsis: true,
      render: (val?: string) => val || '—',
    },
    {
      title: 'Trạng thái',
      dataIndex: 'isActive',
      key: 'isActive',
      width: 120,
      render: (active: boolean) =>
        active ? <Tag color="success">Đang dùng</Tag> : <Tag>Ngừng dùng</Tag>,
    },
    {
      title: 'Thao tác',
      key: 'actions',
      width: 110,
      render: (_: unknown, record) => (
        <Space size={4}>
          <Tooltip title="Chỉnh sửa">
            <Button
              size="small"
              icon={<EditOutlined />}
              onClick={() => openEditModal(record)}
            />
          </Tooltip>
          <Tooltip title="Xóa">
            <Popconfirm
              title={`Xóa mục "${record.title}"?`}
              onConfirm={() => handleDeleteItem(record)}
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
    <Row gutter={[16, 16]}>
      <Col xs={24} md={9} lg={9} xl={7}>
        <Card
          title={
            <Space size={6}>
              <AppstoreOutlined style={{ color: '#d9232e' }} />
              <span>Loại danh mục ({codeTypes.length})</span>
            </Space>
          }
          extra={
            <Button size="small" icon={<ReloadOutlined />} onClick={fetchCatalogs} loading={typesLoading} />
          }
          bordered={false}
          style={{ borderRadius: 12, boxShadow: '0 2px 8px rgba(15, 23, 42, 0.04)' }}
        >
          <Input
            allowClear
            placeholder="Tìm loại danh mục..."
            prefix={<SearchOutlined />}
            value={typeSearch}
            onChange={(e) => setTypeSearch(e.target.value)}
            style={{ marginBottom: 12 }}
          />
          {filteredCodeTypes.length === 0 ? (
            <Empty description="Không có loại danh mục" />
          ) : (
            <List
              loading={typesLoading}
              dataSource={filteredCodeTypes}
              style={{ maxHeight: 620, overflowY: 'auto' }}
              renderItem={(ct) => {
                const active = ct.id === selectedCodeTypeId;
                return (
                  <List.Item
                    onClick={() => {
                      setSelectedCodeTypeId(ct.id);
                      setPage(1);
                    }}
                    style={{
                      cursor: 'pointer',
                      padding: '10px 12px',
                      borderRadius: 8,
                      marginBottom: 6,
                      background: active ? '#fff1f2' : '#ffffff',
                      border: active ? '1px solid #d9232e' : '1px solid #f0f0f0',
                    }}
                  >
                    <div style={{ width: '100%' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <Text strong style={{ color: active ? '#d9232e' : '#14171a' }}>
                          {ct.title}
                        </Text>
                        {ct.itemCount !== undefined && (
                          <Badge
                            count={ct.itemCount}
                            showZero
                            style={{ backgroundColor: active ? '#d9232e' : '#94a3b8' }}
                          />
                        )}
                      </div>
                      <Text
                        type="secondary"
                        ellipsis={{ tooltip: ct.code }}
                        style={{ fontSize: 12, display: 'block', whiteSpace: 'nowrap' }}
                      >
                        {ct.code}
                      </Text>
                    </div>
                  </List.Item>
                );
              }}
            />
          )}
        </Card>
      </Col>

      <Col xs={24} md={15} lg={15} xl={17}>
        <Card
          bordered={false}
          style={{ borderRadius: 12, boxShadow: '0 2px 8px rgba(15, 23, 42, 0.04)' }}
          title={
            <div style={{ minWidth: 0 }}>
              <Title level={5} style={{ margin: 0, whiteSpace: 'normal' }}>
                {selectedCodeType
                  ? `Giá trị danh mục: ${selectedCodeType.title} (${selectedCodeType.code})`
                  : 'Chọn loại danh mục'}
              </Title>
              {selectedCodeType?.description && (
                <Text type="secondary" style={{ fontSize: 12 }}>
                  {selectedCodeType.description}
                </Text>
              )}
            </div>
          }
          extra={
            <Space>
              <Button icon={<ReloadOutlined />} onClick={fetchItems} loading={itemsLoading} />
              <Button
                type="primary"
                icon={<PlusOutlined />}
                disabled={!selectedCodeTypeId}
                onClick={openCreateModal}
              >
                Thêm mục
              </Button>
            </Space>
          }
        >
          <div style={{ marginBottom: 14 }}>
            <Input
              allowClear
              placeholder="Tìm mã, tên..."
              prefix={<SearchOutlined />}
              value={itemSearch}
              onChange={(e) => {
                setItemSearch(e.target.value);
                setPage(1);
              }}
              style={{ maxWidth: 320 }}
            />
          </div>
          {!selectedCodeTypeId ? (
            <Empty description="Vui lòng chọn loại danh mục bên trái" />
          ) : (
            <Table<CodeTypeItem>
              rowKey="id"
              loading={itemsLoading}
              columns={columns}
              dataSource={items}
              scroll={{ x: 'max-content' }}
              pagination={{
                current: page,
                pageSize,
                total,
                showSizeChanger: true,
                showTotal: (t) => `Tổng ${t} mục`,
                onChange: (nextPage, nextSize) => {
                  setPage(nextPage);
                  setPageSize(nextSize);
                },
              }}
            />
          )}
        </Card>
      </Col>

      <Modal
        title={editingItem ? `Chỉnh sửa mục: ${editingItem.title}` : 'Thêm mục danh mục'}
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        onOk={() => form.submit()}
        confirmLoading={submitting}
        okText={editingItem ? 'Cập nhật' : 'Thêm mới'}
        cancelText="Hủy"
        destroyOnClose
      >
        <Form form={form} layout="vertical" onFinish={handleSaveItem}>
          <Form.Item
            name="code"
            label="Mã (Code)"
            rules={[{ required: true, message: 'Vui lòng nhập mã' }]}
          >
            <Input placeholder="vd: ODT, CLN..." />
          </Form.Item>
          <Form.Item
            name="title"
            label="Tên hiển thị"
            rules={[{ required: true, message: 'Vui lòng nhập tên hiển thị' }]}
          >
            <Input placeholder="vd: Đất ở tại đô thị" />
          </Form.Item>
          <Form.Item name="value" label="Giá trị (Value)">
            <Input placeholder="Giá trị mở rộng (tùy chọn)" />
          </Form.Item>
          <Form.Item name="description" label="Mô tả">
            <Input.TextArea rows={2} placeholder="Ghi chú mô tả..." />
          </Form.Item>
          <Row gutter={12}>
            <Col span={12}>
              <Form.Item name="order" label="Thứ tự hiển thị">
                <InputNumber min={0} style={{ width: '100%' }} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="isActive" label="Trạng thái kích hoạt" valuePropName="checked">
                <Switch checkedChildren="Bật" unCheckedChildren="Tắt" />
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Modal>
    </Row>
  );
};
