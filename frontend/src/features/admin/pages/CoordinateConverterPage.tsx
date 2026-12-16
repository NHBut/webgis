import React, { useCallback, useMemo, useState } from 'react';
import {
  Alert,
  Button,
  Card,
  Col,
  Empty,
  Row,
  Select,
  Space,
  Statistic,
  Table,
  Tag,
  Tooltip,
  Typography,
  Upload,
  message,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import {
  ClearOutlined,
  DownloadOutlined,
  FileTextOutlined,
  InboxOutlined,
  SwapOutlined,
} from '@ant-design/icons';
import proj4 from 'proj4';
import { vn2000ToWgs84, wgs84ToVn2000 } from '../../../core/utils/vn2000';

const { Title, Text } = Typography;
const { Dragger } = Upload;

type CrsType = 'VN2000' | 'WGS84';
type FileKind = 'geojson' | 'csv';

interface MeridianOption {
  value: number;
  label: string;
}

const MERIDIAN_OPTIONS: MeridianOption[] = [
  { value: 105, label: '105°00\' (105°)' },
  { value: 105.5, label: '105°30\' (105.5°)' },
  { value: 105.75, label: '105°45\' (105.75°)' },
  { value: 106, label: '106°00\' (106°)' },
  { value: 107.75, label: '107°45\' (107.75°)' },
];

const CRS_OPTIONS: Array<{ value: CrsType; label: string }> = [
  { value: 'VN2000', label: 'VN-2000 (EPSG:3405)' },
  { value: 'WGS84', label: 'WGS84 (EPSG:4326)' },
];

interface CoordinatePreviewRow {
  key: string;
  index: number;
  label: string;
  sourceX: number;
  sourceY: number;
  targetX: number;
  targetY: number;
}

interface ParsedCsvData {
  headers: string[];
  rows: string[][];
  delimiter: string;
}

function buildVn2000Proj4(meridian: number): string {
  return `+proj=tmerc +lat_0=0 +lon_0=${meridian} +k=0.9999 +x_0=500000 +y_0=0 +ellps=WGS84 +towgs84=-191.90441429,-39.30318279,-111.45032835,-0.00928836,0.01975479,-0.00427372,0.252906278 +units=m +no_defs`;
}

function convertPoint(
  val1: number,
  val2: number,
  sourceCrs: CrsType,
  targetCrs: CrsType,
  meridian: number,
): { out1: number; out2: number } {
  if (sourceCrs === targetCrs) {
    return { out1: val1, out2: val2 };
  }

  if (sourceCrs === 'WGS84' && targetCrs === 'VN2000') {
    // GeoJSON/WGS84 convention: val1 = lng, val2 = lat -> VN-2000: X = Northing, Y = Easting
    if (meridian === 105) {
      const vn = wgs84ToVn2000(val1, val2);
      return { out1: vn.x, out2: vn.y };
    }
    const [easting, northing] = proj4('EPSG:4326', buildVn2000Proj4(meridian), [val1, val2]);
    return {
      out1: Number(northing.toFixed(3)),
      out2: Number(easting.toFixed(3)),
    };
  }

  // VN2000 -> WGS84: val1 = X (Northing), val2 = Y (Easting) -> out1 = lng, out2 = lat
  if (meridian === 105) {
    const wgs = vn2000ToWgs84(val1, val2);
    return {
      out1: Number(wgs.lng.toFixed(7)),
      out2: Number(wgs.lat.toFixed(7)),
    };
  }
  const [lng, lat] = proj4(buildVn2000Proj4(meridian), 'EPSG:4326', [val2, val1]);
  return {
    out1: Number(lng.toFixed(7)),
    out2: Number(lat.toFixed(7)),
  };
}

function detectDelimiter(headerLine: string): string {
  const candidates = [',', ';', '\t'];
  let best = ',';
  let maxCount = -1;
  for (const delim of candidates) {
    const count = headerLine.split(delim).length;
    if (count > maxCount) {
      maxCount = count;
      best = delim;
    }
  }
  return best;
}

function splitCsvLine(line: string, delimiter: string): string[] {
  const cells: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      cells.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
}

function escapeCsvCell(val: string, delimiter: string): string {
  if (val.includes(delimiter) || val.includes('"') || val.includes('\n')) {
    return `"${val.replace(/"/g, '""')}"`;
  }
  return val;
}

function parseCsvText(text: string): ParsedCsvData {
  const cleanText = text.replace(/^\uFEFF/, '');
  const lines = cleanText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) {
    throw new Error('Tệp CSV cần ít nhất 1 dòng tiêu đề và 1 dòng dữ liệu.');
  }
  const delimiter = detectDelimiter(lines[0]);
  const headers = splitCsvLine(lines[0], delimiter);
  const rows = lines.slice(1).map((line) => splitCsvLine(line, delimiter));
  return { headers, rows, delimiter };
}

function guessCsvColumns(
  headers: string[],
  sourceCrs: CrsType,
): { col1: number; col2: number } {
  const normalized = headers.map((h) => h.toLowerCase().trim());

  const findIndex = (patterns: string[]) =>
    normalized.findIndex((h) => patterns.some((p) => h === p || h.includes(p)));

  if (sourceCrs === 'WGS84') {
    const lngIdx = findIndex(['lng', 'lon', 'longitude', 'kinh_do', 'kinhdo', 'x']);
    const latIdx = findIndex(['lat', 'latitude', 'vi_do', 'vido', 'y']);
    if (lngIdx !== -1 && latIdx !== -1 && lngIdx !== latIdx) {
      return { col1: lngIdx, col2: latIdx };
    }
  } else {
    const xIdx = findIndex(['vn2000_x', 'northing', 'bac', 'x']);
    const yIdx = findIndex(['vn2000_y', 'easting', 'dong', 'y']);
    if (xIdx !== -1 && yIdx !== -1 && xIdx !== yIdx) {
      return { col1: xIdx, col2: yIdx };
    }
  }

  return { col1: 0, col2: headers.length > 1 ? 1 : 0 };
}

function transformGeoJsonCoords(
  coords: unknown,
  label: string,
  sourceCrs: CrsType,
  targetCrs: CrsType,
  meridian: number,
  previewRows: CoordinatePreviewRow[],
): unknown {
  if (!Array.isArray(coords) || coords.length === 0) return coords;

  if (typeof coords[0] === 'number' && typeof coords[1] === 'number') {
    const src1 = coords[0];
    const src2 = coords[1];
    const { out1, out2 } = convertPoint(src1, src2, sourceCrs, targetCrs, meridian);
    previewRows.push({
      key: `pt-${previewRows.length}`,
      index: previewRows.length + 1,
      label,
      sourceX: src1,
      sourceY: src2,
      targetX: out1,
      targetY: out2,
    });
    return coords.length > 2 ? [out1, out2, ...coords.slice(2)] : [out1, out2];
  }

  return coords.map((child) =>
    transformGeoJsonCoords(child, label, sourceCrs, targetCrs, meridian, previewRows),
  );
}

function transformGeometry(
  geometry: Record<string, unknown>,
  label: string,
  sourceCrs: CrsType,
  targetCrs: CrsType,
  meridian: number,
  previewRows: CoordinatePreviewRow[],
): Record<string, unknown> {
  if (geometry.type === 'GeometryCollection' && Array.isArray(geometry.geometries)) {
    return {
      ...geometry,
      geometries: geometry.geometries.map((g, idx) =>
        g && typeof g === 'object'
          ? transformGeometry(
              g as Record<string, unknown>,
              `${label} #${idx + 1}`,
              sourceCrs,
              targetCrs,
              meridian,
              previewRows,
            )
          : g,
      ),
    };
  }

  if (geometry.coordinates !== undefined) {
    return {
      ...geometry,
      coordinates: transformGeoJsonCoords(
        geometry.coordinates,
        label,
        sourceCrs,
        targetCrs,
        meridian,
        previewRows,
      ),
    };
  }

  return geometry;
}

export const CoordinateConverterPage: React.FC = () => {
  const [sourceCrs, setSourceCrs] = useState<CrsType>('VN2000');
  const [targetCrs, setTargetCrs] = useState<CrsType>('WGS84');
  const [meridian, setMeridian] = useState<number>(105);

  const [fileName, setFileName] = useState<string>('');
  const [fileKind, setFileKind] = useState<FileKind | null>(null);
  const [rawText, setRawText] = useState<string>('');
  const [csvCol1, setCsvCol1] = useState<number>(0);
  const [csvCol2, setCsvCol2] = useState<number>(1);

  const handleSourceCrsChange = (val: CrsType) => {
    setSourceCrs(val);
    setTargetCrs(val === 'VN2000' ? 'WGS84' : 'VN2000');
  };

  const handleTargetCrsChange = (val: CrsType) => {
    setTargetCrs(val);
    setSourceCrs(val === 'VN2000' ? 'WGS84' : 'VN2000');
  };

  const handleSwapCrs = () => {
    setSourceCrs(targetCrs);
    setTargetCrs(sourceCrs);
  };

  const handleFileUpload = useCallback(
    async (file: File) => {
      const lower = file.name.toLowerCase();
      const kind: FileKind | null = lower.endsWith('.csv')
        ? 'csv'
        : lower.endsWith('.geojson') || lower.endsWith('.json')
          ? 'geojson'
          : null;

      if (!kind) {
        message.error('Chỉ hỗ trợ tệp định dạng .geojson, .json hoặc .csv.');
        return Upload.LIST_IGNORE;
      }

      try {
        const text = await file.text();
        if (kind === 'geojson') {
          const parsed = JSON.parse(text);
          if (!parsed || typeof parsed !== 'object' || !parsed.type) {
            throw new Error('Cấu trúc GeoJSON không hợp lệ.');
          }
        } else {
          const csv = parseCsvText(text);
          const guessed = guessCsvColumns(csv.headers, sourceCrs);
          setCsvCol1(guessed.col1);
          setCsvCol2(guessed.col2);
        }

        setFileName(file.name);
        setFileKind(kind);
        setRawText(text);
        message.success(`Đã tải tệp "${file.name}" thành công.`);
      } catch (err) {
        message.error(
          err instanceof Error ? err.message : 'Không thể đọc tệp đầu vào.',
        );
      }
      return false;
    },
    [sourceCrs],
  );

  const handleClear = () => {
    setFileName('');
    setFileKind(null);
    setRawText('');
  };

  const conversionResult = useMemo<{
    previewRows: CoordinatePreviewRow[];
    outputText: string;
    csvHeaders: string[];
    error: string | null;
  }>(() => {
    if (!rawText || !fileKind) {
      return { previewRows: [], outputText: '', csvHeaders: [], error: null };
    }

    try {
      const previewRows: CoordinatePreviewRow[] = [];

      if (fileKind === 'geojson') {
        const parsed = JSON.parse(rawText) as Record<string, unknown>;
        let converted: Record<string, unknown>;

        if (parsed.type === 'FeatureCollection' && Array.isArray(parsed.features)) {
          converted = {
            ...parsed,
            features: parsed.features.map((feat, idx) => {
              const f = feat as Record<string, unknown>;
              const props = (f.properties ?? {}) as Record<string, unknown>;
              const label = String(props.name ?? props.Name ?? props.ten ?? `Feature #${idx + 1}`);
              return {
                ...f,
                geometry:
                  f.geometry && typeof f.geometry === 'object'
                    ? transformGeometry(
                        f.geometry as Record<string, unknown>,
                        label,
                        sourceCrs,
                        targetCrs,
                        meridian,
                        previewRows,
                      )
                    : f.geometry,
              };
            }),
          };
        } else if (parsed.type === 'Feature') {
          const props = (parsed.properties ?? {}) as Record<string, unknown>;
          const label = String(props.name ?? props.Name ?? 'Feature #1');
          converted = {
            ...parsed,
            geometry:
              parsed.geometry && typeof parsed.geometry === 'object'
                ? transformGeometry(
                    parsed.geometry as Record<string, unknown>,
                    label,
                    sourceCrs,
                    targetCrs,
                    meridian,
                    previewRows,
                  )
                : parsed.geometry,
          };
        } else {
          converted = transformGeometry(
            parsed,
            String(parsed.type ?? 'Geometry'),
            sourceCrs,
            targetCrs,
            meridian,
            previewRows,
          );
        }

        return {
          previewRows,
          outputText: JSON.stringify(converted, null, 2),
          csvHeaders: [],
          error: null,
        };
      }

      // CSV conversion
      const csv = parseCsvText(rawText);
      const outCol1Name = targetCrs === 'WGS84' ? 'lng' : 'vn2000_x';
      const outCol2Name = targetCrs === 'WGS84' ? 'lat' : 'vn2000_y';
      const outHeaders = [...csv.headers, outCol1Name, outCol2Name];

      const outRows = csv.rows.map((row, idx) => {
        const raw1 = Number(String(row[csvCol1] ?? '').replace(',', '.'));
        const raw2 = Number(String(row[csvCol2] ?? '').replace(',', '.'));
        if (!Number.isFinite(raw1) || !Number.isFinite(raw2)) {
          return [...row, '', ''];
        }
        const { out1, out2 } = convertPoint(raw1, raw2, sourceCrs, targetCrs, meridian);
        previewRows.push({
          key: `row-${idx}`,
          index: idx + 1,
          label: `Dòng ${idx + 2}`,
          sourceX: raw1,
          sourceY: raw2,
          targetX: out1,
          targetY: out2,
        });
        return [...row, String(out1), String(out2)];
      });

      const csvOutput = [
        outHeaders.map((h) => escapeCsvCell(h, csv.delimiter)).join(csv.delimiter),
        ...outRows.map((r) => r.map((c) => escapeCsvCell(c, csv.delimiter)).join(csv.delimiter)),
      ].join('\n');

      return {
        previewRows,
        outputText: '\uFEFF' + csvOutput,
        csvHeaders: csv.headers,
        error: null,
      };
    } catch (err) {
      return {
        previewRows: [],
        outputText: '',
        csvHeaders: [],
        error: err instanceof Error ? err.message : 'Lỗi chuyển đổi tọa độ.',
      };
    }
  }, [rawText, fileKind, sourceCrs, targetCrs, meridian, csvCol1, csvCol2]);

  const handleDownload = () => {
    if (!conversionResult.outputText || !fileKind) return;
    const baseName = fileName.replace(/\.(geojson|json|csv)$/i, '') || 'converted';
    const suffix = targetCrs.toLowerCase();
    const ext = fileKind === 'csv' ? 'csv' : 'geojson';
    const mimeType =
      fileKind === 'csv' ? 'text/csv;charset=utf-8' : 'application/geo+json;charset=utf-8';

    const blob = new Blob([conversionResult.outputText], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${baseName}_${suffix}.${ext}`;
    a.click();
    URL.revokeObjectURL(url);
    message.success(`Đã tải xuống tệp ${baseName}_${suffix}.${ext}`);
  };

  const columns: ColumnsType<CoordinatePreviewRow> = [
    {
      title: 'STT',
      dataIndex: 'index',
      key: 'index',
      width: 72,
      align: 'center',
    },
    {
      title: 'Đối tượng / Dòng',
      dataIndex: 'label',
      key: 'label',
      width: 180,
      ellipsis: true,
    },
    {
      title: sourceCrs === 'VN2000' ? 'Nguồn VN-2000 X (Bắc)' : 'Nguồn WGS84 Kinh độ (Lng)',
      dataIndex: 'sourceX',
      key: 'sourceX',
      render: (val: number) => <Text code>{val}</Text>,
    },
    {
      title: sourceCrs === 'VN2000' ? 'Nguồn VN-2000 Y (Đông)' : 'Nguồn WGS84 Vĩ độ (Lat)',
      dataIndex: 'sourceY',
      key: 'sourceY',
      render: (val: number) => <Text code>{val}</Text>,
    },
    {
      title: targetCrs === 'VN2000' ? 'Đích VN-2000 X (Bắc)' : 'Đích WGS84 Kinh độ (Lng)',
      dataIndex: 'targetX',
      key: 'targetX',
      render: (val: number) => (
        <Text strong style={{ color: '#d9232e' }}>
          {val}
        </Text>
      ),
    },
    {
      title: targetCrs === 'VN2000' ? 'Đích VN-2000 Y (Đông)' : 'Đích WGS84 Vĩ độ (Lat)',
      dataIndex: 'targetY',
      key: 'targetY',
      render: (val: number) => (
        <Text strong style={{ color: '#1677ff' }}>
          {val}
        </Text>
      ),
    },
  ];

  return (
    <Space direction="vertical" size={16} style={{ width: '100%' }}>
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
              Chuyển đổi hệ tọa độ tệp (VN-2000 ↔ WGS84)
            </Title>
            <Text type="secondary">
              Chuyển đổi tọa độ trực tiếp trên trình duyệt cho tệp GeoJSON, JSON và CSV theo kinh tuyến trục VN-2000
            </Text>
          </div>
          <Space>
            {fileName && (
              <Button icon={<ClearOutlined />} onClick={handleClear}>
                Xóa tệp
              </Button>
            )}
            <Button
              type="primary"
              icon={<DownloadOutlined />}
              disabled={!conversionResult.outputText || Boolean(conversionResult.error)}
              onClick={handleDownload}
            >
              Tải tệp đã chuyển đổi
            </Button>
          </Space>
        </div>

        <Row gutter={[16, 16]} align="bottom" style={{ marginBottom: 20 }}>
          <Col xs={24} md={7}>
            <Text strong style={{ display: 'block', marginBottom: 6 }}>
              Hệ tọa độ nguồn
            </Text>
            <Select
              value={sourceCrs}
              onChange={handleSourceCrsChange}
              options={CRS_OPTIONS}
              style={{ width: '100%' }}
            />
          </Col>
          <Col xs={24} md={2} style={{ textAlign: 'center' }}>
            <Tooltip title="Đảo chiều chuyển đổi">
              <Button
                icon={<SwapOutlined />}
                onClick={handleSwapCrs}
                style={{ width: '100%' }}
              />
            </Tooltip>
          </Col>
          <Col xs={24} md={7}>
            <Text strong style={{ display: 'block', marginBottom: 6 }}>
              Hệ tọa độ đích
            </Text>
            <Select
              value={targetCrs}
              onChange={handleTargetCrsChange}
              options={CRS_OPTIONS}
              style={{ width: '100%' }}
            />
          </Col>
          <Col xs={24} md={8}>
            <Text strong style={{ display: 'block', marginBottom: 6 }}>
              Kinh tuyến trục VN-2000
            </Text>
            <Select
              value={meridian}
              onChange={setMeridian}
              options={MERIDIAN_OPTIONS}
              style={{ width: '100%' }}
            />
          </Col>
        </Row>

        <Dragger
          accept=".geojson,.json,.csv"
          multiple={false}
          showUploadList={false}
          beforeUpload={handleFileUpload}
          style={{ borderRadius: 10 }}
        >
          <p className="ant-upload-drag-icon">
            <InboxOutlined style={{ color: '#d9232e' }} />
          </p>
          <p className="ant-upload-text">
            Kéo thả hoặc nhấn để chọn tệp (.geojson, .json, .csv)
          </p>
          <p className="ant-upload-hint">
            Dữ liệu được xử lý cục bộ trên trình duyệt, không tải lên máy chủ
          </p>
        </Dragger>

        {fileKind === 'csv' && conversionResult.csvHeaders.length > 0 && (
          <Row gutter={16} style={{ marginTop: 16 }}>
            <Col xs={24} sm={12}>
              <Text strong style={{ display: 'block', marginBottom: 6 }}>
                {sourceCrs === 'VN2000'
                  ? 'Cột X (Bắc / Northing) trong CSV'
                  : 'Cột Kinh độ (Lng / X) trong CSV'}
              </Text>
              <Select
                value={csvCol1}
                onChange={setCsvCol1}
                style={{ width: '100%' }}
                options={conversionResult.csvHeaders.map((h, i) => ({
                  value: i,
                  label: `${h || `Cột ${i + 1}`} (#${i + 1})`,
                }))}
              />
            </Col>
            <Col xs={24} sm={12}>
              <Text strong style={{ display: 'block', marginBottom: 6 }}>
                {sourceCrs === 'VN2000'
                  ? 'Cột Y (Đông / Easting) trong CSV'
                  : 'Cột Vĩ độ (Lat / Y) trong CSV'}
              </Text>
              <Select
                value={csvCol2}
                onChange={setCsvCol2}
                style={{ width: '100%' }}
                options={conversionResult.csvHeaders.map((h, i) => ({
                  value: i,
                  label: `${h || `Cột ${i + 1}`} (#${i + 1})`,
                }))}
              />
            </Col>
          </Row>
        )}

        {conversionResult.error && (
          <Alert
            type="error"
            showIcon
            message="Không thể chuyển đổi tệp"
            description={conversionResult.error}
            style={{ marginTop: 16 }}
          />
        )}
      </Card>

      {fileName && !conversionResult.error && (
        <Card
          bordered={false}
          style={{ borderRadius: 12, boxShadow: '0 2px 8px rgba(15, 23, 42, 0.04)' }}
        >
          <Row gutter={16} style={{ marginBottom: 16 }}>
            <Col xs={24} sm={8}>
              <Statistic
                title="Tệp đang xử lý"
                value={fileName}
                prefix={<FileTextOutlined style={{ color: '#d9232e' }} />}
                valueStyle={{ fontSize: 16 }}
              />
            </Col>
            <Col xs={12} sm={8}>
              <Statistic
                title="Số điểm tọa độ đã chuyển đổi"
                value={conversionResult.previewRows.length}
                valueStyle={{ color: '#1677ff', fontWeight: 700 }}
              />
            </Col>
            <Col xs={12} sm={8}>
              <div>
                <Text type="secondary" style={{ fontSize: 14, display: 'block', marginBottom: 6 }}>
                  Chiều chuyển đổi
                </Text>
                <Space wrap>
                  <Tag color="geekblue">{sourceCrs}</Tag>
                  <Text>→</Text>
                  <Tag color="red">{targetCrs}</Tag>
                  <Tag>{meridian}°</Tag>
                </Space>
              </div>
            </Col>
          </Row>

          {conversionResult.previewRows.length === 0 ? (
            <Empty description="Không tìm thấy cặp tọa độ hợp lệ trong tệp." />
          ) : (
            <Table<CoordinatePreviewRow>
              rowKey="key"
              columns={columns}
              dataSource={conversionResult.previewRows}
              size="small"
              scroll={{ x: 840 }}
              pagination={{
                pageSize: 10,
                showSizeChanger: true,
                pageSizeOptions: ['10', '20', '50', '100'],
                showTotal: (t) => `Tổng ${t} điểm tọa độ`,
              }}
            />
          )}
        </Card>
      )}
    </Space>
  );
};
