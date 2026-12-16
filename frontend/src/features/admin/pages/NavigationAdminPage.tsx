import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Button,
  Card,
  Empty,
  Select,
  Space,
  Spin,
  Tag,
  Tree,
  Typography,
  message,
} from 'antd';
import type { DataNode } from 'antd/es/tree';
import {
  ApartmentOutlined,
  CheckSquareOutlined,
  ReloadOutlined,
  SaveOutlined,
} from '@ant-design/icons';
import {
  adminApi,
  type AdminNavigationItem,
  type AdminRole,
} from '../adminApi';

const { Title, Text } = Typography;

function buildNavTree(items: AdminNavigationItem[]): AdminNavigationItem[] {
  const hasNested = items.some((i) => Array.isArray(i.children) && i.children.length > 0);
  if (hasNested) return items;

  const byId = new Map<string, AdminNavigationItem & { children: AdminNavigationItem[] }>();
  for (const item of items) {
    byId.set(item.id, { ...item, children: [] });
  }
  const roots: AdminNavigationItem[] = [];
  for (const item of items) {
    const node = byId.get(item.id)!;
    if (item.parentId && byId.has(item.parentId)) {
      byId.get(item.parentId)!.children.push(node);
    } else {
      roots.push(node);
    }
  }
  return roots;
}

function collectAllIds(items: AdminNavigationItem[]): string[] {
  const ids: string[] = [];
  const walk = (nodes: AdminNavigationItem[]) => {
    for (const node of nodes) {
      ids.push(node.id);
      if (node.children?.length) walk(node.children);
    }
  };
  walk(items);
  return ids;
}

export const NavigationAdminPage: React.FC = () => {
  const [roles, setRoles] = useState<AdminRole[]>([]);
  const [navItems, setNavItems] = useState<AdminNavigationItem[]>([]);
  const [roleNavMap, setRoleNavMap] = useState<Record<string, string[]>>({});
  const [selectedRoleId, setSelectedRoleId] = useState<string>('');
  const [checkedKeys, setCheckedKeys] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const loadNavigation = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminApi.getNavigation();
      setRoles(res.roles);
      setNavItems(res.items);
      setRoleNavMap(res.roleNavigations);
      if (res.roles.length > 0) {
        const nextRole =
          selectedRoleId && res.roles.some((r) => r.id === selectedRoleId)
            ? selectedRoleId
            : res.roles[0].id;
        setSelectedRoleId(nextRole);
        setCheckedKeys(res.roleNavigations[nextRole] ?? []);
      }
    } catch {
      message.error('Không thể tải cấu hình phân quyền điều hướng.');
    } finally {
      setLoading(false);
    }
  }, [selectedRoleId]);

  useEffect(() => {
    loadNavigation();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const nestedItems = useMemo(() => buildNavTree(navItems), [navItems]);
  const allNavIds = useMemo(() => collectAllIds(nestedItems), [nestedItems]);

  const treeData: DataNode[] = useMemo(() => {
    const toDataNode = (node: AdminNavigationItem): DataNode => ({
      key: node.id,
      title: (
        <Space size={8}>
          <Text strong>{node.name}</Text>
          {node.code && <Tag style={{ fontSize: 11 }}>{node.code}</Tag>}
          {node.url && (
            <Text type="secondary" style={{ fontSize: 12 }}>
              {node.url}
            </Text>
          )}
        </Space>
      ),
      children: node.children?.map(toDataNode),
    });
    return nestedItems.map(toDataNode);
  }, [nestedItems]);

  const handleRoleChange = (roleId: string) => {
    setSelectedRoleId(roleId);
    setCheckedKeys(roleNavMap[roleId] ?? []);
  };

  const handleSave = async () => {
    if (!selectedRoleId) return;
    setSaving(true);
    try {
      await adminApi.updateRoleNavigation(selectedRoleId, checkedKeys);
      setRoleNavMap((prev) => ({ ...prev, [selectedRoleId]: checkedKeys }));
      message.success('Đã lưu phân quyền điều hướng.');
    } catch (err: any) {
      message.error(err?.response?.data?.message ?? 'Lưu phân quyền điều hướng thất bại.');
    } finally {
      setSaving(false);
    }
  };

  const selectedRole = roles.find((r) => r.id === selectedRoleId);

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
            Phân quyền điều hướng
          </Title>
          <Text type="secondary">
            Cấu hình menu và đường dẫn được phép truy cập theo từng vai trò
          </Text>
        </div>
        <Space wrap>
          <Select
            placeholder="Chọn vai trò"
            value={selectedRoleId || undefined}
            onChange={handleRoleChange}
            style={{ width: 240 }}
            options={roles.map((r) => ({
              label: `${r.name} (${r.code})`,
              value: r.id,
            }))}
          />
          <Button
            icon={<CheckSquareOutlined />}
            onClick={() =>
              setCheckedKeys(
                checkedKeys.length === allNavIds.length ? [] : allNavIds,
              )
            }
            disabled={allNavIds.length === 0}
          >
            {checkedKeys.length === allNavIds.length ? 'Bỏ chọn tất cả' : 'Chọn tất cả'}
          </Button>
          <Button icon={<ReloadOutlined />} onClick={loadNavigation} loading={loading}>
            Làm mới
          </Button>
          <Button
            type="primary"
            icon={<SaveOutlined />}
            loading={saving}
            disabled={!selectedRoleId}
            onClick={handleSave}
          >
            Lưu điều hướng
          </Button>
        </Space>
      </div>

      <Spin spinning={loading}>
        {selectedRole && (
          <div
            style={{
              padding: '10px 14px',
              background: '#fafafa',
              borderRadius: 8,
              border: '1px solid #f0f0f0',
              marginBottom: 16,
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}
          >
            <Space>
              <ApartmentOutlined style={{ color: '#d9232e' }} />
              <Text>
                Vai trò đang chọn: <Text strong>{selectedRole.name}</Text>
              </Text>
            </Space>
            <Tag color="red">
              Đã chọn {checkedKeys.length}/{allNavIds.length} mục điều hướng
            </Tag>
          </div>
        )}

        {treeData.length === 0 ? (
          <Empty description="Chưa có dữ liệu điều hướng" style={{ padding: '40px 0' }} />
        ) : (
          <div
            style={{
              padding: 16,
              border: '1px solid #e5e9f0',
              borderRadius: 10,
              background: '#ffffff',
            }}
          >
            <Tree
              checkable
              checkStrictly
              defaultExpandAll
              treeData={treeData}
              checkedKeys={checkedKeys}
              onCheck={(keys) => {
                const normalized = Array.isArray(keys) ? keys : keys.checked;
                setCheckedKeys(normalized.map(String));
              }}
            />
          </div>
        )}
      </Spin>
    </Card>
  );
};
