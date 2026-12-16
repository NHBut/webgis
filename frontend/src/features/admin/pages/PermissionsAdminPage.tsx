import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Badge,
  Button,
  Card,
  Checkbox,
  Col,
  Empty,
  Input,
  List,
  Row,
  Space,
  Spin,
  Tag,
  Typography,
  message,
} from 'antd';
import {
  ReloadOutlined,
  SafetyCertificateOutlined,
  SaveOutlined,
  SearchOutlined,
} from '@ant-design/icons';
import {
  adminApi,
  type AdminRight,
  type AdminRole,
} from '../adminApi';

const { Title, Text } = Typography;

export const PermissionsAdminPage: React.FC = () => {
  const [roles, setRoles] = useState<AdminRole[]>([]);
  const [rights, setRights] = useState<AdminRight[]>([]);
  const [roleRightsMap, setRoleRightsMap] = useState<Record<string, string[]>>({});
  const [selectedRoleId, setSelectedRoleId] = useState<string>('');
  const [checkedRightIds, setCheckedRightIds] = useState<string[]>([]);
  const [rightSearch, setRightSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const loadPermissions = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminApi.getPermissions();
      setRoles(res.roles);
      setRights(res.rights);
      setRoleRightsMap(res.roleRights);
      if (res.roles.length > 0) {
        const nextRoleId = selectedRoleId && res.roles.some((r) => r.id === selectedRoleId)
          ? selectedRoleId
          : res.roles[0].id;
        setSelectedRoleId(nextRoleId);
        setCheckedRightIds(res.roleRights[nextRoleId] ?? []);
      }
    } catch {
      message.error('Không thể tải dữ liệu phân quyền.');
    } finally {
      setLoading(false);
    }
  }, [selectedRoleId]);

  useEffect(() => {
    loadPermissions();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSelectRole = (roleId: string) => {
    setSelectedRoleId(roleId);
    setCheckedRightIds(roleRightsMap[roleId] ?? []);
  };

  const selectedRole = useMemo(
    () => roles.find((r) => r.id === selectedRoleId) ?? null,
    [roles, selectedRoleId],
  );

  const groupedRights = useMemo(() => {
    const q = rightSearch.trim().toLowerCase();
    const groups = new Map<string, AdminRight[]>();
    for (const right of rights) {
      if (
        q &&
        !right.name.toLowerCase().includes(q) &&
        !right.code.toLowerCase().includes(q) &&
        !right.groupName.toLowerCase().includes(q)
      ) {
        continue;
      }
      const key = right.groupName || 'Chung';
      const list = groups.get(key) ?? [];
      list.push(right);
      groups.set(key, list);
    }
    return Array.from(groups.entries());
  }, [rights, rightSearch]);

  const toggleRight = (rightId: string, checked: boolean) => {
    setCheckedRightIds((prev) =>
      checked ? Array.from(new Set([...prev, rightId])) : prev.filter((id) => id !== rightId),
    );
  };

  const toggleGroup = (groupRights: AdminRight[], checked: boolean) => {
    const groupIds = groupRights.map((r) => r.id);
    setCheckedRightIds((prev) => {
      if (checked) {
        return Array.from(new Set([...prev, ...groupIds]));
      }
      const set = new Set(groupIds);
      return prev.filter((id) => !set.has(id));
    });
  };

  const handleSave = async () => {
    if (!selectedRoleId) return;
    setSaving(true);
    try {
      await adminApi.updateRolePermissions(selectedRoleId, checkedRightIds);
      setRoleRightsMap((prev) => ({ ...prev, [selectedRoleId]: checkedRightIds }));
      message.success(`Đã lưu phân quyền cho vai trò "${selectedRole?.name ?? ''}".`);
    } catch (err: any) {
      message.error(err?.response?.data?.message ?? 'Lưu phân quyền thất bại.');
    } finally {
      setSaving(false);
    }
  };

  const hasChanges = useMemo(() => {
    const original = roleRightsMap[selectedRoleId] ?? [];
    if (original.length !== checkedRightIds.length) return true;
    const origSet = new Set(original);
    return checkedRightIds.some((id) => !origSet.has(id));
  }, [roleRightsMap, selectedRoleId, checkedRightIds]);

  return (
    <Spin spinning={loading}>
      <Row gutter={[16, 16]}>
        <Col xs={24} md={9} lg={9} xl={7}>
          <Card
            title={
              <Space size={6}>
                <SafetyCertificateOutlined style={{ color: '#d9232e' }} />
                <span>Vai trò hệ thống ({roles.length})</span>
              </Space>
            }
            extra={
              <Button size="small" icon={<ReloadOutlined />} onClick={loadPermissions} />
            }
            bordered={false}
            style={{ borderRadius: 12, boxShadow: '0 2px 8px rgba(15, 23, 42, 0.04)' }}
          >
            {roles.length === 0 ? (
              <Empty description="Không có vai trò nào" />
            ) : (
              <List
                dataSource={roles}
                renderItem={(role) => {
                  const active = role.id === selectedRoleId;
                  const count = (roleRightsMap[role.id] ?? []).length;
                  return (
                    <List.Item
                      onClick={() => handleSelectRole(role.id)}
                      style={{
                        cursor: 'pointer',
                        padding: '12px 14px',
                        borderRadius: 8,
                        marginBottom: 6,
                        background: active ? '#fff1f2' : '#ffffff',
                        border: active ? '1px solid #d9232e' : '1px solid #f0f0f0',
                        transition: 'all 0.15s',
                      }}
                    >
                      <div style={{ width: '100%' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <Text strong style={{ color: active ? '#d9232e' : '#14171a' }}>
                            {role.name}
                          </Text>
                          <Badge
                            count={count}
                            showZero
                            style={{ backgroundColor: active ? '#d9232e' : '#94a3b8' }}
                          />
                        </div>
                        <div style={{ marginTop: 4, display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 4 }}>
                          <Tag style={{ fontSize: 11, margin: 0, whiteSpace: 'nowrap' }}>{role.code}</Tag>
                          {role.description && (
                            <Text type="secondary" style={{ fontSize: 12 }}>
                              {role.description}
                            </Text>
                          )}
                        </div>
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
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', minWidth: 0 }}>
                <Title level={5} style={{ margin: 0 }}>
                  Ma trận quyền hạn{selectedRole ? ` — ${selectedRole.name}` : ''}
                </Title>
                {hasChanges && <Tag color="warning">Chưa lưu thay đổi</Tag>}
              </div>
            }
            extra={
              <Button
                type="primary"
                icon={<SaveOutlined />}
                loading={saving}
                disabled={!selectedRoleId}
                onClick={handleSave}
              >
                Lưu phân quyền
              </Button>
            }
          >
            <div style={{ marginBottom: 16 }}>
              <Input
                allowClear
                placeholder="Tìm quyền..."
                prefix={<SearchOutlined />}
                value={rightSearch}
                onChange={(e) => setRightSearch(e.target.value)}
                style={{ maxWidth: 320 }}
              />
            </div>
            {!selectedRoleId ? (
              <Empty description="Vui lòng chọn một vai trò ở danh sách bên trái" />
            ) : groupedRights.length === 0 ? (
              <Empty description="Không tìm thấy quyền phù hợp" />
            ) : (
              <Space direction="vertical" size={16} style={{ width: '100%' }}>
                {groupedRights.map(([groupName, groupRights]) => {
                  const selectedInGroup = groupRights.filter((r) =>
                    checkedRightIds.includes(r.id),
                  ).length;
                  const allChecked = selectedInGroup === groupRights.length;
                  const indeterminate =
                    selectedInGroup > 0 && selectedInGroup < groupRights.length;

                  return (
                    <Card
                      key={groupName}
                      size="small"
                      title={
                        <Checkbox
                          checked={allChecked}
                          indeterminate={indeterminate}
                          onChange={(e) => toggleGroup(groupRights, e.target.checked)}
                        >
                          <Text strong>{groupName}</Text>
                          <Text type="secondary" style={{ marginLeft: 8, fontSize: 12 }}>
                            ({selectedInGroup}/{groupRights.length})
                          </Text>
                        </Checkbox>
                      }
                      style={{ borderColor: '#e5e9f0' }}
                    >
                      <Row gutter={[12, 10]}>
                        {groupRights.map((right) => (
                          <Col xs={24} sm={12} xl={8} key={right.id}>
                            <Checkbox
                              checked={checkedRightIds.includes(right.id)}
                              onChange={(e) => toggleRight(right.id, e.target.checked)}
                              style={{ width: '100%', alignItems: 'flex-start' }}
                            >
                              <div style={{ minWidth: 0, maxWidth: '100%' }}>
                                <div style={{ fontWeight: 500, lineHeight: 1.35 }}>{right.name}</div>
                                <Text
                                  type="secondary"
                                  ellipsis={{ tooltip: right.code }}
                                  style={{ fontSize: 11, display: 'block', maxWidth: 185, whiteSpace: 'nowrap' }}
                                >
                                  {right.code}
                                </Text>
                              </div>
                            </Checkbox>
                          </Col>
                        ))}
                      </Row>
                    </Card>
                  );
                })}
              </Space>
            )}
          </Card>
        </Col>
      </Row>
    </Spin>
  );
};
