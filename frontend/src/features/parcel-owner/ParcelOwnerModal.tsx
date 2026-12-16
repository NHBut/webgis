import React, { useEffect, useState } from 'react';
import { Button, Checkbox, Col, Divider, Form, Input, InputNumber, List, Modal, Row, Select, Space, Switch, Tabs, Tag, Typography, Upload, message } from 'antd';
import { CopyOutlined, DeleteOutlined, EyeOutlined, LinkOutlined, PlusOutlined, QrcodeOutlined, UploadOutlined } from '@ant-design/icons';
import { QRCodeSVG } from 'qrcode.react';
import type { ParcelOwner } from '../../core/types';
import { api } from '../../core/api/client';

const { Text } = Typography;

const ATTACHMENT_CATEGORIES: Array<{
  code: 'cccd_owner' | 'cccd_coowner' | 'so_do' | 'nguoi_khai_bao' | 'bien_ban_giap_ranh' | 'khac';
  label: string;
}> = [
  { code: 'cccd_owner', label: 'Căn cước công dân (Chủ sở hữu)' },
  { code: 'cccd_coowner', label: 'Căn cước công dân (Đồng sở hữu)' },
  { code: 'so_do', label: 'Sổ đỏ / Giấy chứng nhận' },
  { code: 'nguoi_khai_bao', label: 'Giấy tờ người khai báo' },
  { code: 'bien_ban_giap_ranh', label: 'Biên bản ký giáp ranh' },
  { code: 'khac', label: 'Tài liệu khác' },
];

const CATEGORY_LABEL_MAP: Record<string, string> = Object.fromEntries(
  ATTACHMENT_CATEGORIES.map((c) => [c.code, c.label]),
);

interface Props {
  open: boolean;
  record: ParcelOwner | null;
  onClose: () => void;
  onSave: (updated: ParcelOwner) => Promise<void>;
}

export const ParcelOwnerModal: React.FC<Props> = ({ open, record, onClose, onSave }) => {
  const [form] = Form.useForm();
  const [attachments, setAttachments] = useState<ParcelOwner['attachments']>([]);
  const [saving, setSaving] = useState(false);
  const [uploadingCategory, setUploadingCategory] = useState<string | null>(null);

  useEffect(() => {
    if (open && record) {
      form.resetFields();
      form.setFieldsValue({
        ...record,
        parcel: {
          ...record.parcel,
          mucDichSuDung: Array.isArray(record.parcel?.mucDichSuDung) ? record.parcel.mucDichSuDung : [],
        },
      });
      setAttachments(Array.isArray(record.attachments) ? record.attachments : []);
      setUploadingCategory(null);
    }
  }, [open, record, form]);

  const handleOk = async () => {
    if (!record || saving) return;
    let values: Partial<ParcelOwner> & { other?: Record<string, unknown> };
    try {
      await form.validateFields();
      values = form.getFieldsValue(true) as Partial<ParcelOwner> & { other?: Record<string, unknown> };
    } catch {
      return;
    }

    const recordWithOther = record as ParcelOwner & { other?: Record<string, unknown> };
    const mergedParcelMucDich = Array.isArray(values.parcel?.mucDichSuDung)
      ? values.parcel.mucDichSuDung
      : Array.isArray(record.parcel?.mucDichSuDung)
        ? record.parcel.mucDichSuDung
        : [];

    const payload: ParcelOwner & { other?: Record<string, unknown> } = {
      ...record,
      ...values,
      owner: {
        ...record.owner,
        ...values.owner,
        dongSoHuu:
          record.owner?.dongSoHuu || values.owner?.dongSoHuu
            ? { ...record.owner?.dongSoHuu, ...values.owner?.dongSoHuu }
            : undefined,
      },
      parcel: {
        ...record.parcel,
        ...values.parcel,
        mucDichSuDung: mergedParcelMucDich,
      },
      application: { ...record.application, ...values.application },
      certificate: { ...record.certificate, ...values.certificate },
      oldInfo: { ...record.oldInfo, ...values.oldInfo },
      house: { ...record.house, ...values.house },
      forest: { ...record.forest, ...values.forest },
      financial: { ...record.financial, ...values.financial },
      attachments,
    };

    if (recordWithOther.other || values.other) {
      payload.other = { ...recordWithOther.other, ...values.other };
    }

    setSaving(true);
    try {
      await onSave(payload);
      onClose();
    } catch {
      // Error toast is handled by caller onSave
    } finally {
      setSaving(false);
    }
  };

  if (!record) return null;

  const qrSignUrl = `${window.location.origin}/sign-boundary/${record.id}`;

  return (
    <Modal
      title={`Hồ sơ Quy chủ đất — ${record.owner.hoTenChuHo}`}
      open={open}
      onCancel={onClose}
      onOk={handleOk}
      confirmLoading={saving}
      cancelButtonProps={{ disabled: saving }}
      maskClosable={!saving}
      okText="Lưu hồ sơ"
      cancelText="Hủy"
      width={920}
    >
      <Form form={form} layout="vertical" size="small">
        <Tabs
          items={[
            {
              key: '1',
              label: 'Chủ sở hữu',
              children: (
                <Row gutter={12}>
                  <Col span={8}>
                    <Form.Item name={['owner', 'hoTenChuHo']} label="Họ và tên chủ hộ" rules={[{ required: true }]}>
                      <Input />
                    </Form.Item>
                  </Col>
                  <Col span={8}>
                    <Form.Item name={['owner', 'cccd']} label="Số CCCD / CMND" rules={[{ required: true }]}>
                      <Input />
                    </Form.Item>
                  </Col>
                  <Col span={4}>
                    <Form.Item name={['owner', 'namSinh']} label="Năm sinh">
                      <Input />
                    </Form.Item>
                  </Col>
                  <Col span={4}>
                    <Form.Item name={['owner', 'gioiTinh']} label="Giới tính">
                      <Select options={[{ value: 'Nam' }, { value: 'Nữ' }]} />
                    </Form.Item>
                  </Col>
                  <Col span={8}>
                    <Form.Item name={['owner', 'doiTuongSuDung']} label="Đối tượng sử dụng">
                      <Input />
                    </Form.Item>
                  </Col>
                  <Col span={8}>
                    <Form.Item name={['owner', 'ngayCap']} label="Ngày cấp">
                      <Input />
                    </Form.Item>
                  </Col>
                  <Col span={8}>
                    <Form.Item name={['owner', 'noiCap']} label="Nơi cấp">
                      <Input />
                    </Form.Item>
                  </Col>
                  <Col span={16}>
                    <Form.Item name={['owner', 'diaChi']} label="Địa chỉ thường trú">
                      <Input />
                    </Form.Item>
                  </Col>
                  <Col span={8}>
                    <Form.Item name={['owner', 'maXa']} label="Mã xã">
                      <Input />
                    </Form.Item>
                  </Col>

                  <Col span={12}>
                    <Form.Item name={['owner', 'dongSoHuu', 'hoTen']} label="Đồng sở hữu (Họ tên)">
                      <Input />
                    </Form.Item>
                  </Col>
                  <Col span={8}>
                    <Form.Item name={['owner', 'dongSoHuu', 'cccd']} label="CCCD Đồng sở hữu">
                      <Input />
                    </Form.Item>
                  </Col>
                  <Col span={4}>
                    <Form.Item name={['owner', 'dongSoHuu', 'inHoOngBa']} label="In hộ ông/bà" valuePropName="checked">
                      <Checkbox />
                    </Form.Item>
                  </Col>

                  <Col span={24}>
                    <div style={{ background: '#f8fafc', padding: 12, borderRadius: 8, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                      <Space direction="vertical" size={4}>
                        <Space>
                          <QrcodeOutlined />
                          <Text strong>Xác nhận ký giáp ranh (QR Code)</Text>
                          <Tag color={record.signingStatus === 'signed' ? 'green' : 'orange'}>
                            {record.signingStatus === 'signed' ? 'Đã ký giáp ranh' : 'Chưa ký giáp ranh'}
                          </Tag>
                        </Space>
                        <Form.Item name="signingStatus" style={{ marginBottom: 0 }}>
                          <Select
                            style={{ width: 200 }}
                            options={[
                              { value: 'unsigned', label: 'Chưa ký giáp ranh' },
                              { value: 'signed', label: 'Đã ký giáp ranh' },
                            ]}
                          />
                        </Form.Item>
                      </Space>
                      <Space align="center" size={12}>
                        <Space direction="vertical" size={6} align="end">
                          <Button
                            size="small"
                            icon={<CopyOutlined />}
                            onClick={async () => {
                              try {
                                await navigator.clipboard.writeText(qrSignUrl);
                                message.success('Đã sao chép link ký giáp ranh.');
                              } catch {
                                message.error('Không thể sao chép liên kết.');
                              }
                            }}
                          >
                            Copy link ký
                          </Button>
                          <Button
                            size="small"
                            type="link"
                            icon={<LinkOutlined />}
                            href={qrSignUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            style={{ padding: 0, height: 'auto' }}
                          >
                            Mở trang ký
                          </Button>
                        </Space>
                        <QRCodeSVG value={qrSignUrl} size={76} />
                      </Space>
                    </div>
                  </Col>
                </Row>
              ),
            },
            {
              key: '2',
              label: 'Thửa đất',
              children: (
                <Row gutter={12}>
                  <Col span={6}><Form.Item name={['parcel', 'soTo']} label="Số tờ"><Input /></Form.Item></Col>
                  <Col span={6}><Form.Item name={['parcel', 'soThua']} label="Số thửa"><Input /></Form.Item></Col>
                  <Col span={6}><Form.Item name={['parcel', 'dienTich']} label="Diện tích (m²)"><InputNumber style={{ width: '100%' }} /></Form.Item></Col>
                  <Col span={6}><Form.Item name={['parcel', 'dienTichPhapLy']} label="Diện tích pháp lý (m²)"><InputNumber style={{ width: '100%' }} /></Form.Item></Col>
                  <Col span={12}><Form.Item name={['parcel', 'loaiGiayToHienCo']} label="Loại giấy tờ hiện có"><Input /></Form.Item></Col>
                  <Col span={12}><Form.Item name={['parcel', 'tranhChap']} label="Tình trạng tranh chấp"><Input /></Form.Item></Col>
                  <Col span={24}>
                    <Divider orientation="left" style={{ margin: '4px 0 12px', fontSize: 13 }}>
                      Mục đích sử dụng đất (tối đa 3 dòng)
                    </Divider>
                    <Form.List name={['parcel', 'mucDichSuDung']}>
                      {(fields, { add, remove }) => (
                        <Space direction="vertical" style={{ width: '100%' }} size={8}>
                          {fields.map(({ key, name, ...restField }, index) => (
                            <Row
                              key={key}
                              gutter={8}
                              align="bottom"
                              style={{ background: '#f8fafc', padding: 8, borderRadius: 8, border: '1px solid #e5e9f0' }}
                            >
                              <Col span={6}>
                                <Form.Item
                                  {...restField}
                                  name={[name, 'mdsdKk']}
                                  label={`MĐSD kê khai #${index + 1}`}
                                  style={{ marginBottom: 0 }}
                                >
                                  <Input placeholder="VD: ODT, CLN..." />
                                </Form.Item>
                              </Col>
                              <Col span={6}>
                                <Form.Item
                                  {...restField}
                                  name={[name, 'mdsdGcn']}
                                  label="MĐSD trên GCN"
                                  style={{ marginBottom: 0 }}
                                >
                                  <Input placeholder="VD: Đất ở tại nông thôn" />
                                </Form.Item>
                              </Col>
                              <Col span={5}>
                                <Form.Item
                                  {...restField}
                                  name={[name, 'dienTich']}
                                  label="Diện tích (m²)"
                                  style={{ marginBottom: 0 }}
                                >
                                  <InputNumber style={{ width: '100%' }} min={0} />
                                </Form.Item>
                              </Col>
                              <Col span={5}>
                                <Form.Item
                                  {...restField}
                                  name={[name, 'thoiHanSuDung']}
                                  label="Thời hạn SD"
                                  style={{ marginBottom: 0 }}
                                >
                                  <Input placeholder="VD: Lâu dài" />
                                </Form.Item>
                              </Col>
                              <Col span={2} style={{ textAlign: 'right' }}>
                                <Button
                                  danger
                                  size="small"
                                  icon={<DeleteOutlined />}
                                  onClick={() => remove(name)}
                                />
                              </Col>
                            </Row>
                          ))}
                          {fields.length < 3 && (
                            <Button
                              type="dashed"
                              block
                              icon={<PlusOutlined />}
                              onClick={() => add({})}
                            >
                              Thêm mục đích sử dụng ({fields.length}/3)
                            </Button>
                          )}
                        </Space>
                      )}
                    </Form.List>
                  </Col>
                  <Col span={24}><Form.Item name={['parcel', 'ghiChu']} label="Ghi chú thửa đất"><Input.TextArea rows={2} /></Form.Item></Col>
                </Row>
              ),
            },
            {
              key: '3',
              label: 'Đơn đăng ký',
              children: (
                <Row gutter={12}>
                  <Col span={8}><Form.Item name={['application', 'maDon']} label="Mã đơn"><Input /></Form.Item></Col>
                  <Col span={8}><Form.Item name={['application', 'loaiDon']} label="Loại đơn"><Input /></Form.Item></Col>
                  <Col span={8}><Form.Item name={['application', 'ngayDangKy']} label="Ngày đăng ký"><Input /></Form.Item></Col>
                  <Col span={8}><Form.Item name={['application', 'dotDangKy']} label="Đợt đăng ký"><Input /></Form.Item></Col>
                  <Col span={8}><Form.Item name={['application', 'duDieuKien']} label="Đủ điều kiện" valuePropName="checked"><Switch /></Form.Item></Col>
                  <Col span={24}><Form.Item name={['application', 'ghiChuDon']} label="Ghi chú đơn"><Input.TextArea rows={2} /></Form.Item></Col>
                </Row>
              ),
            },
            {
              key: '4',
              label: 'Giấy chứng nhận',
              children: (
                <Row gutter={12}>
                  <Col span={12}><Form.Item name={['certificate', 'loaiGcn']} label="Loại giấy chứng nhận"><Input /></Form.Item></Col>
                  <Col span={6}><Form.Item name={['certificate', 'soHieuGiay']} label="Số phát hành"><Input /></Form.Item></Col>
                  <Col span={6}><Form.Item name={['certificate', 'soVaoSo']} label="Số vào sổ"><Input /></Form.Item></Col>
                  <Col span={8}><Form.Item name={['certificate', 'donViCap']} label="Đơn vị cấp"><Input /></Form.Item></Col>
                  <Col span={8}><Form.Item name={['certificate', 'ngayVaoSo']} label="Ngày vào sổ"><Input /></Form.Item></Col>
                  <Col span={8}><Form.Item name={['certificate', 'nguoiKyGcn']} label="Người ký GCN"><Input /></Form.Item></Col>
                </Row>
              ),
            },
            {
              key: '5',
              label: 'Thông tin cũ',
              children: (
                <Row gutter={12}>
                  <Col span={6}><Form.Item name={['oldInfo', 'soToCu']} label="Số tờ cũ"><Input /></Form.Item></Col>
                  <Col span={6}><Form.Item name={['oldInfo', 'soThuaCu']} label="Số thửa cũ"><Input /></Form.Item></Col>
                  <Col span={6}><Form.Item name={['oldInfo', 'dienTichCu']} label="Diện tích cũ (m²)"><InputNumber style={{ width: '100%' }} /></Form.Item></Col>
                  <Col span={12}><Form.Item name={['oldInfo', 'chuSoHuuCu']} label="Chủ sở hữu cũ"><Input /></Form.Item></Col>
                </Row>
              ),
            },
            {
              key: '6',
              label: 'Nhà',
              children: (
                <Row gutter={12}>
                  <Col span={8}><Form.Item name={['house', 'soNha']} label="Số nhà"><Input /></Form.Item></Col>
                  <Col span={16}><Form.Item name={['house', 'diaChiNha']} label="Địa chỉ nhà"><Input /></Form.Item></Col>
                  <Col span={6}><Form.Item name={['house', 'dienTichXayDung']} label="DT xây dựng (m²)"><InputNumber style={{ width: '100%' }} /></Form.Item></Col>
                  <Col span={6}><Form.Item name={['house', 'dienTichSan']} label="DT sàn (m²)"><InputNumber style={{ width: '100%' }} /></Form.Item></Col>
                  <Col span={6}><Form.Item name={['house', 'soTang']} label="Số tầng"><InputNumber style={{ width: '100%' }} /></Form.Item></Col>
                  <Col span={6}><Form.Item name={['house', 'namXayDung']} label="Năm xây dựng"><InputNumber style={{ width: '100%' }} /></Form.Item></Col>
                  <Col span={12}><Form.Item name={['house', 'loaiNha']} label="Loại nhà"><Input /></Form.Item></Col>
                  <Col span={12}><Form.Item name={['house', 'ketCau']} label="Kết cấu"><Input /></Form.Item></Col>
                </Row>
              ),
            },
            {
              key: '7',
              label: 'Rừng',
              children: (
                <Row gutter={12}>
                  <Col span={8}><Form.Item name={['forest', 'tieuKhu']} label="Tiểu khu"><Input /></Form.Item></Col>
                  <Col span={8}><Form.Item name={['forest', 'khoanh']} label="Khoảnh"><Input /></Form.Item></Col>
                  <Col span={8}><Form.Item name={['forest', 'soHieuLo']} label="Số hiệu lô"><Input /></Form.Item></Col>
                  <Col span={12}><Form.Item name={['forest', 'loaiDatRung']} label="Loại đất rừng"><Input /></Form.Item></Col>
                  <Col span={12}><Form.Item name={['forest', 'loaiCay']} label="Loại cây"><Input /></Form.Item></Col>
                </Row>
              ),
            },
            {
              key: '8',
              label: 'Nghĩa vụ tài chính',
              children: (
                <Row gutter={12}>
                  <Col span={12}><Form.Item name={['financial', 'loaiNghiaVu']} label="Loại nghĩa vụ tài chính"><Input /></Form.Item></Col>
                  <Col span={6}><Form.Item name={['financial', 'tongSoTien']} label="Tổng số tiền (VNĐ)"><InputNumber style={{ width: '100%' }} /></Form.Item></Col>
                  <Col span={6}><Form.Item name={['financial', 'daHoanThanh']} label="Đã hoàn thành" valuePropName="checked"><Switch /></Form.Item></Col>
                  <Col span={12}><Form.Item name={['financial', 'loaiCheDoMienGiam']} label="Chế độ miễn giảm"><Input /></Form.Item></Col>
                  <Col span={12}><Form.Item name={['financial', 'soTienNo']} label="Số tiền nợ (VNĐ)"><InputNumber style={{ width: '100%' }} /></Form.Item></Col>
                </Row>
              ),
            },
            {
              key: '9',
              label: 'Tệp đính kèm',
              children: (
                <Space direction="vertical" style={{ width: '100%' }} size={12}>
                  {ATTACHMENT_CATEGORIES.map((cat) => (
                    <div key={cat.code} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: 10, border: '1px solid #e5e9f0', borderRadius: 8 }}>
                      <Text>{cat.label}</Text>
                      <Upload
                        showUploadList={false}
                        disabled={uploadingCategory !== null && uploadingCategory !== cat.code}
                        customRequest={async ({ file, onSuccess, onError }) => {
                          setUploadingCategory(cat.code);
                          try {
                            const fd = new FormData();
                            fd.append('file', file as Blob);
                            const res = await api.post<{ fileName: string; url: string }>('/uploads', fd);
                            const newItem: ParcelOwner['attachments'][number] = {
                              id: Date.now().toString(),
                              category: cat.code,
                              fileName: res.data.fileName,
                              url: res.data.url,
                              uploadedAt: new Date().toISOString(),
                            };
                            setAttachments((prev) => [...prev, newItem]);
                            onSuccess?.(res.data);
                            message.success(`Đã tải lên tệp cho mục "${cat.label}".`);
                          } catch (err: unknown) {
                            message.error('Tải tệp lên thất bại.');
                            onError?.(err instanceof Error ? err : new Error('Upload failed'));
                          } finally {
                            setUploadingCategory(null);
                          }
                        }}
                      >
                        <Button
                          size="small"
                          icon={<UploadOutlined />}
                          loading={uploadingCategory === cat.code}
                          disabled={uploadingCategory !== null && uploadingCategory !== cat.code}
                        >
                          {uploadingCategory === cat.code ? 'Đang tải...' : 'Tải tệp lên'}
                        </Button>
                      </Upload>
                    </div>
                  ))}

                  <Divider orientation="left" style={{ margin: '4px 0', fontSize: 13 }}>
                    Danh sách tệp đã đính kèm ({attachments.length})
                  </Divider>

                  <List
                    size="small"
                    bordered
                    dataSource={attachments}
                    locale={{ emptyText: 'Chưa có tệp đính kèm nào.' }}
                    renderItem={(att) => (
                      <List.Item
                        actions={[
                          <Button
                            key="view"
                            size="small"
                            type="link"
                            icon={<EyeOutlined />}
                            href={att.url}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            Xem
                          </Button>,
                          <Button
                            key="del"
                            size="small"
                            danger
                            icon={<DeleteOutlined />}
                            onClick={() =>
                              setAttachments((prev) => prev.filter((item) => item.id !== att.id))
                            }
                          />,
                        ]}
                      >
                        <List.Item.Meta
                          title={
                            <Space size={6} wrap>
                              <Tag color="blue">{CATEGORY_LABEL_MAP[att.category] ?? att.category}</Tag>
                              <Text strong>{att.fileName}</Text>
                            </Space>
                          }
                          description={
                            <Text type="secondary" style={{ fontSize: 11 }}>
                              Tải lên: {new Date(att.uploadedAt).toLocaleString('vi-VN')}
                            </Text>
                          }
                        />
                      </List.Item>
                    )}
                  />
                </Space>
              ),
            },
          ]}
        />
      </Form>
    </Modal>
  );
};
