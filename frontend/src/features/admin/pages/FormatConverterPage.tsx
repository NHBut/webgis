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
  Typography,
  Upload,
  message,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import {
  ClearOutlined,
  DownloadOutlined,
  FileSyncOutlined,
  InboxOutlined,
} from '@ant-design/icons';
import proj4 from 'proj4';
import { vn2000ToWgs84, wgs84ToVn2000 } from '../../../core/utils/vn2000';

const { Title, Text } = Typography;
const { Dragger } = Upload;

type GisFormat = 'GEOJSON' | 'KML' | 'DXF' | 'CSV';

type Position = [number, number] | [number, number, number];

type GeoGeometry =
  | { type: 'Point'; coordinates: Position }
  | { type: 'MultiPoint'; coordinates: Position[] }
  | { type: 'LineString'; coordinates: Position[] }
  | { type: 'MultiLineString'; coordinates: Position[][] }
  | { type: 'Polygon'; coordinates: Position[][] }
  | { type: 'MultiPolygon'; coordinates: Position[][][] }
  | { type: 'GeometryCollection'; geometries: GeoGeometry[] };

interface GeoFeature {
  type: 'Feature';
  id?: string | number;
  properties: Record<string, unknown>;
  geometry: GeoGeometry;
}

interface GeoFeatureCollection {
  type: 'FeatureCollection';
  features: GeoFeature[];
}

interface FeaturePreviewRow {
  key: string;
  index: number;
  name: string;
  geometryType: string;
  sampleWgs84: string;
  sampleVn2000: string;
  propertiesSummary: string;
}

const FORMAT_OPTIONS: Array<{ value: GisFormat; label: string; ext: string; mime: string }> = [
  { value: 'GEOJSON', label: 'GeoJSON (.geojson)', ext: 'geojson', mime: 'application/geo+json;charset=utf-8' },
  { value: 'KML', label: 'KML (.kml)', ext: 'kml', mime: 'application/vnd.google-earth.kml+xml;charset=utf-8' },
  { value: 'DXF', label: 'DXF - VN-2000 (.dxf)', ext: 'dxf', mime: 'application/dxf;charset=utf-8' },
  { value: 'CSV', label: 'CSV (.csv)', ext: 'csv', mime: 'text/csv;charset=utf-8' },
];

const MERIDIAN_OPTIONS = [
  { value: 105, label: '105°00\' (EPSG:3405)' },
  { value: 105.5, label: '105°30\'' },
  { value: 105.75, label: '105°45\'' },
  { value: 106, label: '106°00\'' },
  { value: 107.75, label: '107°45\'' },
];

function buildVn2000Proj4(meridian: number): string {
  return `+proj=tmerc +lat_0=0 +lon_0=${meridian} +k=0.9999 +x_0=500000 +y_0=0 +ellps=WGS84 +towgs84=-191.90441429,-39.30318279,-111.45032835,-0.00928836,0.01975479,-0.00427372,0.252906278 +units=m +no_defs`;
}

function wgsToVn(lng: number, lat: number, meridian: number): { x: number; y: number } {
  if (meridian === 105) {
    return wgs84ToVn2000(lng, lat);
  }
  const [easting, northing] = proj4('EPSG:4326', buildVn2000Proj4(meridian), [lng, lat]);
  return {
    x: Number(northing.toFixed(3)),
    y: Number(easting.toFixed(3)),
  };
}

function vnToWgs(x: number, y: number, meridian: number): { lng: number; lat: number } {
  if (meridian === 105) {
    const res = vn2000ToWgs84(x, y);
    return { lng: Number(res.lng.toFixed(7)), lat: Number(res.lat.toFixed(7)) };
  }
  const [lng, lat] = proj4(buildVn2000Proj4(meridian), 'EPSG:4326', [y, x]);
  return { lng: Number(lng.toFixed(7)), lat: Number(lat.toFixed(7)) };
}

function detectFormatFromName(name: string): GisFormat {
  const lower = name.toLowerCase();
  if (lower.endsWith('.kml')) return 'KML';
  if (lower.endsWith('.dxf')) return 'DXF';
  if (lower.endsWith('.csv')) return 'CSV';
  return 'GEOJSON';
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function extractFirstPosition(geometry: GeoGeometry): Position | null {
  switch (geometry.type) {
    case 'Point':
      return geometry.coordinates;
    case 'MultiPoint':
    case 'LineString':
      return geometry.coordinates[0] ?? null;
    case 'MultiLineString':
    case 'Polygon':
      return geometry.coordinates[0]?.[0] ?? null;
    case 'MultiPolygon':
      return geometry.coordinates[0]?.[0]?.[0] ?? null;
    case 'GeometryCollection':
      for (const g of geometry.geometries) {
        const pos = extractFirstPosition(g);
        if (pos) return pos;
      }
      return null;
  }
}

// --- GeoJSON Parser & Serializer ---

function parseGeoJson(text: string): GeoFeatureCollection {
  const parsed = JSON.parse(text) as Record<string, unknown>;
  if (!parsed || typeof parsed !== 'object' || !parsed.type) {
    throw new Error('Tệp GeoJSON không hợp lệ.');
  }

  if (parsed.type === 'FeatureCollection' && Array.isArray(parsed.features)) {
    const features: GeoFeature[] = parsed.features
      .filter((f): f is Record<string, unknown> => Boolean(f && typeof f === 'object' && (f as Record<string, unknown>).geometry))
      .map((f, idx) => ({
        type: 'Feature',
        id: (f.id as string | number | undefined) ?? idx + 1,
        properties: ((f.properties && typeof f.properties === 'object' ? f.properties : {}) as Record<string, unknown>),
        geometry: f.geometry as GeoGeometry,
      }));
    return { type: 'FeatureCollection', features };
  }

  if (parsed.type === 'Feature' && parsed.geometry) {
    return {
      type: 'FeatureCollection',
      features: [
        {
          type: 'Feature',
          id: (parsed.id as string | number | undefined) ?? 1,
          properties: ((parsed.properties && typeof parsed.properties === 'object' ? parsed.properties : {}) as Record<string, unknown>),
          geometry: parsed.geometry as GeoGeometry,
        },
      ],
    };
  }

  return {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        id: 1,
        properties: {},
        geometry: parsed as unknown as GeoGeometry,
      },
    ],
  };
}

function serializeGeoJson(fc: GeoFeatureCollection): string {
  return JSON.stringify(fc, null, 2);
}

// --- KML Parser & Serializer ---

function parseKmlCoords(raw: string): Position[] {
  return raw
    .trim()
    .split(/\s+/)
    .map((token) => {
      const parts = token.split(',').map((n) => Number(n));
      if (parts.length >= 2 && Number.isFinite(parts[0]) && Number.isFinite(parts[1])) {
        return parts.length >= 3 && Number.isFinite(parts[2])
          ? ([parts[0], parts[1], parts[2]] as Position)
          : ([parts[0], parts[1]] as Position);
      }
      return null;
    })
    .filter((p): p is Position => p !== null);
}

function parseKmlGeometryElement(el: Element): GeoGeometry | null {
  const tag = el.localName;
  if (tag === 'Point') {
    const coordEl = el.getElementsByTagNameNS('*', 'coordinates')[0] ?? el.getElementsByTagName('coordinates')[0];
    const pts = coordEl ? parseKmlCoords(coordEl.textContent ?? '') : [];
    return pts[0] ? { type: 'Point', coordinates: pts[0] } : null;
  }

  if (tag === 'LineString') {
    const coordEl = el.getElementsByTagNameNS('*', 'coordinates')[0] ?? el.getElementsByTagName('coordinates')[0];
    const pts = coordEl ? parseKmlCoords(coordEl.textContent ?? '') : [];
    return pts.length >= 2 ? { type: 'LineString', coordinates: pts } : null;
  }

  if (tag === 'Polygon') {
    const rings: Position[][] = [];
    const outerEls = Array.from(el.getElementsByTagNameNS('*', 'outerBoundaryIs'));
    const innerEls = Array.from(el.getElementsByTagNameNS('*', 'innerBoundaryIs'));
    for (const boundary of [...outerEls, ...innerEls]) {
      const coordEl = boundary.getElementsByTagNameNS('*', 'coordinates')[0] ?? boundary.getElementsByTagName('coordinates')[0];
      const pts = coordEl ? parseKmlCoords(coordEl.textContent ?? '') : [];
      if (pts.length >= 3) {
        const first = pts[0];
        const last = pts[pts.length - 1];
        if (first[0] !== last[0] || first[1] !== last[1]) {
          pts.push(first);
        }
        rings.push(pts);
      }
    }
    return rings.length > 0 ? { type: 'Polygon', coordinates: rings } : null;
  }

  if (tag === 'MultiGeometry') {
    const children = Array.from(el.children)
      .map(parseKmlGeometryElement)
      .filter((g): g is GeoGeometry => g !== null);
    if (children.length === 0) return null;
    if (children.length === 1) return children[0];
    return { type: 'GeometryCollection', geometries: children };
  }

  return null;
}

function parseKml(text: string): GeoFeatureCollection {
  const parser = new DOMParser();
  const doc = parser.parseFromString(text, 'text/xml');
  if (doc.getElementsByTagName('parsererror').length > 0) {
    throw new Error('Tệp KML không hợp lệ (lỗi cú pháp XML).');
  }

  const placemarks = Array.from(doc.getElementsByTagNameNS('*', 'Placemark'));
  const features: GeoFeature[] = [];

  for (let i = 0; i < placemarks.length; i += 1) {
    const pm = placemarks[i];
    const props: Record<string, unknown> = {};
    const nameEl = Array.from(pm.children).find((c) => c.localName === 'name');
    const descEl = Array.from(pm.children).find((c) => c.localName === 'description');
    if (nameEl?.textContent?.trim()) props.name = nameEl.textContent.trim();
    if (descEl?.textContent?.trim()) props.description = descEl.textContent.trim();

    for (const dataEl of Array.from(pm.getElementsByTagNameNS('*', 'Data'))) {
      const key = dataEl.getAttribute('name');
      const valEl = dataEl.getElementsByTagNameNS('*', 'value')[0];
      if (key && valEl) props[key] = valEl.textContent?.trim() ?? '';
    }
    for (const simpleEl of Array.from(pm.getElementsByTagNameNS('*', 'SimpleData'))) {
      const key = simpleEl.getAttribute('name');
      if (key) props[key] = simpleEl.textContent?.trim() ?? '';
    }

    const geomEl = Array.from(pm.children).find((c) =>
      ['Point', 'LineString', 'Polygon', 'MultiGeometry'].includes(c.localName),
    );
    const geometry = geomEl ? parseKmlGeometryElement(geomEl) : null;
    if (geometry) {
      features.push({ type: 'Feature', id: i + 1, properties: props, geometry });
    }
  }

  return { type: 'FeatureCollection', features };
}

function serializeKmlGeometry(geometry: GeoGeometry): string {
  const fmtPos = (p: Position) => (p.length > 2 ? `${p[0]},${p[1]},${p[2]}` : `${p[0]},${p[1]}`);

  switch (geometry.type) {
    case 'Point':
      return `<Point><coordinates>${fmtPos(geometry.coordinates)}</coordinates></Point>`;
    case 'MultiPoint':
      return `<MultiGeometry>${geometry.coordinates
        .map((p) => `<Point><coordinates>${fmtPos(p)}</coordinates></Point>`)
        .join('')}</MultiGeometry>`;
    case 'LineString':
      return `<LineString><coordinates>${geometry.coordinates.map(fmtPos).join(' ')}</coordinates></LineString>`;
    case 'MultiLineString':
      return `<MultiGeometry>${geometry.coordinates
        .map((line) => `<LineString><coordinates>${line.map(fmtPos).join(' ')}</coordinates></LineString>`)
        .join('')}</MultiGeometry>`;
    case 'Polygon': {
      const [outer, ...inners] = geometry.coordinates;
      const outerXml = outer
        ? `<outerBoundaryIs><LinearRing><coordinates>${outer.map(fmtPos).join(' ')}</coordinates></LinearRing></outerBoundaryIs>`
        : '';
      const innerXml = inners
        .map(
          (ring) =>
            `<innerBoundaryIs><LinearRing><coordinates>${ring.map(fmtPos).join(' ')}</coordinates></LinearRing></innerBoundaryIs>`,
        )
        .join('');
      return `<Polygon>${outerXml}${innerXml}</Polygon>`;
    }
    case 'MultiPolygon':
      return `<MultiGeometry>${geometry.coordinates
        .map((poly) => serializeKmlGeometry({ type: 'Polygon', coordinates: poly }))
        .join('')}</MultiGeometry>`;
    case 'GeometryCollection':
      return `<MultiGeometry>${geometry.geometries.map(serializeKmlGeometry).join('')}</MultiGeometry>`;
  }
}

function serializeKml(fc: GeoFeatureCollection): string {
  const placemarks = fc.features
    .map((f, idx) => {
      const name = String(f.properties.name ?? f.properties.Name ?? f.id ?? `Feature ${idx + 1}`);
      const desc = f.properties.description ? `<description>${escapeXml(String(f.properties.description))}</description>` : '';
      const extraEntries = Object.entries(f.properties).filter(
        ([k, v]) => k !== 'name' && k !== 'Name' && k !== 'description' && v !== undefined && v !== null,
      );
      const extendedData =
        extraEntries.length > 0
          ? `<ExtendedData>${extraEntries
              .map(([k, v]) => `<Data name="${escapeXml(k)}"><value>${escapeXml(String(v))}</value></Data>`)
              .join('')}</ExtendedData>`
          : '';
      return `    <Placemark>\n      <name>${escapeXml(name)}</name>${desc ? `\n      ${desc}` : ''}${
        extendedData ? `\n      ${extendedData}` : ''
      }\n      ${serializeKmlGeometry(f.geometry)}\n    </Placemark>`;
    })
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>\n<kml xmlns="http://www.opengis.net/kml/2.2">\n  <Document>\n    <name>GeoTwin Export</name>\n${placemarks}\n  </Document>\n</kml>`;
}

// --- DXF (VN-2000) Parser & Serializer ---

interface DxfPair {
  code: number;
  value: string;
}

function parseDxfPairs(text: string): DxfPair[] {
  const lines = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
  const pairs: DxfPair[] = [];
  for (let i = 0; i + 1 < lines.length; i += 2) {
    const code = Number(lines[i].trim());
    const value = lines[i + 1].trim();
    if (Number.isFinite(code)) {
      pairs.push({ code, value });
    }
  }
  return pairs;
}

function parseDxf(text: string, meridian: number): GeoFeatureCollection {
  const pairs = parseDxfPairs(text);
  const features: GeoFeature[] = [];

  const hasSection = pairs.some((p) => p.code === 0 && p.value.toUpperCase() === 'SECTION');
  let inEntities = !hasSection;
  let i = 0;

  while (i < pairs.length) {
    const cur = pairs[i];
    if (cur.code === 0 && cur.value.toUpperCase() === 'SECTION') {
      const next = pairs[i + 1];
      if (next && next.code === 2 && next.value.toUpperCase() === 'ENTITIES') {
        inEntities = true;
        i += 2;
        continue;
      }
    }
    if (cur.code === 0 && cur.value.toUpperCase() === 'ENDSEC') {
      inEntities = false;
      i += 1;
      continue;
    }

    if (!inEntities || cur.code !== 0) {
      i += 1;
      continue;
    }

    const entityType = cur.value.toUpperCase();
    i += 1;

    if (entityType === 'POINT') {
      let layer = '0';
      let easting = NaN;
      let northing = NaN;
      while (i < pairs.length && pairs[i].code !== 0) {
        const { code, value } = pairs[i];
        if (code === 8) layer = value;
        else if (code === 10) easting = Number(value);
        else if (code === 20) northing = Number(value);
        i += 1;
      }
      if (Number.isFinite(easting) && Number.isFinite(northing)) {
        const wgs = vnToWgs(northing, easting, meridian);
        features.push({
          type: 'Feature',
          id: features.length + 1,
          properties: { layer, entityType: 'POINT' },
          geometry: { type: 'Point', coordinates: [wgs.lng, wgs.lat] },
        });
      }
      continue;
    }

    if (entityType === 'LINE') {
      let layer = '0';
      let x1 = NaN;
      let y1 = NaN;
      let x2 = NaN;
      let y2 = NaN;
      while (i < pairs.length && pairs[i].code !== 0) {
        const { code, value } = pairs[i];
        if (code === 8) layer = value;
        else if (code === 10) x1 = Number(value);
        else if (code === 20) y1 = Number(value);
        else if (code === 11) x2 = Number(value);
        else if (code === 21) y2 = Number(value);
        i += 1;
      }
      if ([x1, y1, x2, y2].every(Number.isFinite)) {
        const p1 = vnToWgs(y1, x1, meridian);
        const p2 = vnToWgs(y2, x2, meridian);
        features.push({
          type: 'Feature',
          id: features.length + 1,
          properties: { layer, entityType: 'LINE' },
          geometry: {
            type: 'LineString',
            coordinates: [
              [p1.lng, p1.lat],
              [p2.lng, p2.lat],
            ],
          },
        });
      }
      continue;
    }

    if (entityType === 'LWPOLYLINE') {
      let layer = '0';
      let closed = false;
      const pts: Position[] = [];
      let pendingX: number | null = null;
      while (i < pairs.length && pairs[i].code !== 0) {
        const { code, value } = pairs[i];
        if (code === 8) layer = value;
        else if (code === 70) closed = (Number(value) & 1) === 1;
        else if (code === 10) pendingX = Number(value);
        else if (code === 20 && pendingX !== null) {
          const northing = Number(value);
          if (Number.isFinite(pendingX) && Number.isFinite(northing)) {
            const wgs = vnToWgs(northing, pendingX, meridian);
            pts.push([wgs.lng, wgs.lat]);
          }
          pendingX = null;
        }
        i += 1;
      }
      if (pts.length >= 2) {
        if (closed && pts.length >= 3) {
          const first = pts[0];
          const last = pts[pts.length - 1];
          const ring =
            first[0] === last[0] && first[1] === last[1] ? pts : [...pts, first];
          features.push({
            type: 'Feature',
            id: features.length + 1,
            properties: { layer, entityType: 'LWPOLYLINE' },
            geometry: { type: 'Polygon', coordinates: [ring] },
          });
        } else {
          features.push({
            type: 'Feature',
            id: features.length + 1,
            properties: { layer, entityType: 'LWPOLYLINE' },
            geometry: { type: 'LineString', coordinates: pts },
          });
        }
      }
      continue;
    }

    if (entityType === 'POLYLINE') {
      let layer = '0';
      let closed = false;
      const pts: Position[] = [];
      while (i < pairs.length && !(pairs[i].code === 0 && pairs[i].value.toUpperCase() === 'SEQEND')) {
        if (pairs[i].code === 0 && pairs[i].value.toUpperCase() === 'VERTEX') {
          i += 1;
          let vx = NaN;
          let vy = NaN;
          while (i < pairs.length && pairs[i].code !== 0) {
            if (pairs[i].code === 10) vx = Number(pairs[i].value);
            else if (pairs[i].code === 20) vy = Number(pairs[i].value);
            i += 1;
          }
          if (Number.isFinite(vx) && Number.isFinite(vy)) {
            const wgs = vnToWgs(vy, vx, meridian);
            pts.push([wgs.lng, wgs.lat]);
          }
          continue;
        }
        if (pairs[i].code === 8) layer = pairs[i].value;
        else if (pairs[i].code === 70) closed = (Number(pairs[i].value) & 1) === 1;
        i += 1;
      }
      if (i < pairs.length && pairs[i].code === 0 && pairs[i].value.toUpperCase() === 'SEQEND') {
        i += 1;
      }
      if (pts.length >= 2) {
        if (closed && pts.length >= 3) {
          const first = pts[0];
          const last = pts[pts.length - 1];
          const ring =
            first[0] === last[0] && first[1] === last[1] ? pts : [...pts, first];
          features.push({
            type: 'Feature',
            id: features.length + 1,
            properties: { layer, entityType: 'POLYLINE' },
            geometry: { type: 'Polygon', coordinates: [ring] },
          });
        } else {
          features.push({
            type: 'Feature',
            id: features.length + 1,
            properties: { layer, entityType: 'POLYLINE' },
            geometry: { type: 'LineString', coordinates: pts },
          });
        }
      }
    }
  }

  return { type: 'FeatureCollection', features };
}

function serializeDxf(fc: GeoFeatureCollection, meridian: number): string {
  const lines: string[] = ['0', 'SECTION', '2', 'ENTITIES'];

  const emitLwPolyline = (pts: Position[], layer: string, closed: boolean) => {
    const cleanPts =
      closed && pts.length > 1 && pts[0][0] === pts[pts.length - 1][0] && pts[0][1] === pts[pts.length - 1][1]
        ? pts.slice(0, -1)
        : pts;
    if (cleanPts.length < 2) return;
    lines.push('0', 'LWPOLYLINE', '8', layer, '90', String(cleanPts.length), '70', closed ? '1' : '0');
    for (const p of cleanPts) {
      const vn = wgsToVn(p[0], p[1], meridian);
      lines.push('10', String(vn.y), '20', String(vn.x));
    }
  };

  const emitGeometry = (geom: GeoGeometry, layer: string) => {
    switch (geom.type) {
      case 'Point': {
        const vn = wgsToVn(geom.coordinates[0], geom.coordinates[1], meridian);
        lines.push('0', 'POINT', '8', layer, '10', String(vn.y), '20', String(vn.x));
        break;
      }
      case 'MultiPoint':
        for (const pt of geom.coordinates) {
          const vn = wgsToVn(pt[0], pt[1], meridian);
          lines.push('0', 'POINT', '8', layer, '10', String(vn.y), '20', String(vn.x));
        }
        break;
      case 'LineString':
        emitLwPolyline(geom.coordinates, layer, false);
        break;
      case 'MultiLineString':
        for (const line of geom.coordinates) emitLwPolyline(line, layer, false);
        break;
      case 'Polygon':
        for (const ring of geom.coordinates) emitLwPolyline(ring, layer, true);
        break;
      case 'MultiPolygon':
        for (const poly of geom.coordinates) {
          for (const ring of poly) emitLwPolyline(ring, layer, true);
        }
        break;
      case 'GeometryCollection':
        for (const sub of geom.geometries) emitGeometry(sub, layer);
        break;
    }
  };

  for (const feature of fc.features) {
    const layerRaw = String(feature.properties.layer ?? feature.properties.layerId ?? 'GEOTWIN_EXPORT');
    const layer = layerRaw.replace(/\s+/g, '_').slice(0, 64) || 'GEOTWIN_EXPORT';
    emitGeometry(feature.geometry, layer);
  }

  lines.push('0', 'ENDSEC', '0', 'EOF');
  return lines.join('\n');
}

// --- CSV (with WKT / Coordinates) Parser & Serializer ---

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

function escapeCsvCell(val: string, delimiter = ','): string {
  if (val.includes(delimiter) || val.includes('"') || val.includes('\n')) {
    return `"${val.replace(/"/g, '""')}"`;
  }
  return val;
}

function parseWktPointList(inner: string): Position[] {
  return inner
    .split(',')
    .map((pair) => {
      const nums = pair.trim().split(/\s+/).map(Number);
      if (nums.length >= 2 && Number.isFinite(nums[0]) && Number.isFinite(nums[1])) {
        return nums.length >= 3 && Number.isFinite(nums[2])
          ? ([nums[0], nums[1], nums[2]] as Position)
          : ([nums[0], nums[1]] as Position);
      }
      return null;
    })
    .filter((p): p is Position => p !== null);
}

function splitTopLevelParens(content: string): string[] {
  const groups: string[] = [];
  let depth = 0;
  let start = -1;
  for (let i = 0; i < content.length; i += 1) {
    if (content[i] === '(') {
      if (depth === 0) start = i + 1;
      depth += 1;
    } else if (content[i] === ')') {
      depth -= 1;
      if (depth === 0 && start !== -1) {
        groups.push(content.slice(start, i));
        start = -1;
      }
    }
  }
  return groups;
}

function parseWktGeometry(wkt: string): GeoGeometry | null {
  const cleaned = wkt.trim();
  const match = cleaned.match(/^([A-Z]+)\s*\(([\s\S]*)\)$/i);
  if (!match) return null;
  const type = match[1].toUpperCase();
  const body = match[2].trim();

  if (type === 'POINT') {
    const pts = parseWktPointList(body);
    return pts[0] ? { type: 'Point', coordinates: pts[0] } : null;
  }
  if (type === 'LINESTRING') {
    const pts = parseWktPointList(body);
    return pts.length >= 2 ? { type: 'LineString', coordinates: pts } : null;
  }
  if (type === 'MULTIPOINT') {
    const inner = body.replace(/[()]/g, '');
    const pts = parseWktPointList(inner);
    return pts.length > 0 ? { type: 'MultiPoint', coordinates: pts } : null;
  }
  if (type === 'POLYGON') {
    const rings = splitTopLevelParens(body).map(parseWktPointList).filter((r) => r.length >= 3);
    return rings.length > 0 ? { type: 'Polygon', coordinates: rings } : null;
  }
  if (type === 'MULTILINESTRING') {
    const lines = splitTopLevelParens(body).map(parseWktPointList).filter((l) => l.length >= 2);
    return lines.length > 0 ? { type: 'MultiLineString', coordinates: lines } : null;
  }
  if (type === 'MULTIPOLYGON') {
    const polys = splitTopLevelParens(body)
      .map((polyBody) => splitTopLevelParens(polyBody).map(parseWktPointList).filter((r) => r.length >= 3))
      .filter((p) => p.length > 0);
    return polys.length > 0 ? { type: 'MultiPolygon', coordinates: polys } : null;
  }
  return null;
}

function geometryToWkt(geometry: GeoGeometry): string {
  const fmtPos = (p: Position) => (p.length > 2 ? `${p[0]} ${p[1]} ${p[2]}` : `${p[0]} ${p[1]}`);
  const fmtList = (pts: Position[]) => pts.map(fmtPos).join(', ');

  switch (geometry.type) {
    case 'Point':
      return `POINT (${fmtPos(geometry.coordinates)})`;
    case 'MultiPoint':
      return `MULTIPOINT (${geometry.coordinates.map((p) => `(${fmtPos(p)})`).join(', ')})`;
    case 'LineString':
      return `LINESTRING (${fmtList(geometry.coordinates)})`;
    case 'MultiLineString':
      return `MULTILINESTRING (${geometry.coordinates.map((l) => `(${fmtList(l)})`).join(', ')})`;
    case 'Polygon':
      return `POLYGON (${geometry.coordinates.map((r) => `(${fmtList(r)})`).join(', ')})`;
    case 'MultiPolygon':
      return `MULTIPOLYGON (${geometry.coordinates
        .map((poly) => `(${poly.map((r) => `(${fmtList(r)})`).join(', ')})`)
        .join(', ')})`;
    case 'GeometryCollection':
      return `GEOMETRYCOLLECTION (${geometry.geometries.map(geometryToWkt).join(', ')})`;
  }
}

function parseCsv(text: string, meridian: number): GeoFeatureCollection {
  const clean = text.replace(/^\uFEFF/, '');
  const lines = clean
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) {
    throw new Error('Tệp CSV cần ít nhất 1 dòng tiêu đề và 1 dòng dữ liệu.');
  }

  const delimiter = [',', ';', '\t'].reduce((best, cand) =>
    lines[0].split(cand).length > lines[0].split(best).length ? cand : best,
  ',');

  const headers = splitCsvLine(lines[0], delimiter);
  const lower = headers.map((h) => h.toLowerCase());

  const wktIdx = lower.findIndex((h) => h === 'wkt' || h === 'geometry' || h === 'geom');
  const lngIdx = lower.findIndex((h) => ['lng', 'lon', 'longitude', 'kinh_do', 'kinhdo'].includes(h));
  const latIdx = lower.findIndex((h) => ['lat', 'latitude', 'vi_do', 'vido'].includes(h));
  const vnXIdx = lower.findIndex((h) => ['vn2000_x', 'northing', 'x'].includes(h));
  const vnYIdx = lower.findIndex((h) => ['vn2000_y', 'easting', 'y'].includes(h));

  const features: GeoFeature[] = [];
  const skipCols = new Set(['id', 'geometry_type', 'lng', 'lat', 'vn2000_x', 'vn2000_y', 'wkt']);

  for (let rIdx = 1; rIdx < lines.length; rIdx += 1) {
    const cells = splitCsvLine(lines[rIdx], delimiter);
    const props: Record<string, unknown> = {};
    headers.forEach((h, cIdx) => {
      if (!skipCols.has(h.toLowerCase()) && cells[cIdx] !== undefined && cells[cIdx] !== '') {
        props[h] = cells[cIdx];
      }
    });

    let geometry: GeoGeometry | null = null;
    if (wktIdx !== -1 && cells[wktIdx]) {
      geometry = parseWktGeometry(cells[wktIdx]);
    }
    if (!geometry && lngIdx !== -1 && latIdx !== -1) {
      const lng = Number(cells[lngIdx]);
      const lat = Number(cells[latIdx]);
      if (Number.isFinite(lng) && Number.isFinite(lat)) {
        geometry = { type: 'Point', coordinates: [lng, lat] };
      }
    }
    if (!geometry && vnXIdx !== -1 && vnYIdx !== -1) {
      const val1 = Number(cells[vnXIdx]);
      const val2 = Number(cells[vnYIdx]);
      if (Number.isFinite(val1) && Number.isFinite(val2)) {
        if (Math.abs(val1) <= 180 && Math.abs(val2) <= 90) {
          geometry = { type: 'Point', coordinates: [val1, val2] };
        } else {
          const wgs = vnToWgs(val1, val2, meridian);
          geometry = { type: 'Point', coordinates: [wgs.lng, wgs.lat] };
        }
      }
    }

    if (geometry) {
      features.push({
        type: 'Feature',
        id: rIdx,
        properties: props,
        geometry,
      });
    }
  }

  return { type: 'FeatureCollection', features };
}

function serializeCsv(fc: GeoFeatureCollection, meridian: number): string {
  const extraKeys = Array.from(
    new Set(fc.features.flatMap((f) => Object.keys(f.properties ?? {}))),
  ).filter((k) => !['id', 'geometry_type', 'lng', 'lat', 'vn2000_x', 'vn2000_y', 'wkt'].includes(k));

  const headers = ['id', 'geometry_type', 'lng', 'lat', 'vn2000_x', 'vn2000_y', 'wkt', ...extraKeys];
  const rows = fc.features.map((f, idx) => {
    const first = extractFirstPosition(f.geometry);
    const lng = first ? first[0] : 0;
    const lat = first ? first[1] : 0;
    const vn = first ? wgsToVn(lng, lat, meridian) : { x: 0, y: 0 };
    const base = [
      String(f.id ?? idx + 1),
      f.geometry.type,
      first ? String(lng) : '',
      first ? String(lat) : '',
      first ? String(vn.x) : '',
      first ? String(vn.y) : '',
      geometryToWkt(f.geometry),
    ];
    const extras = extraKeys.map((k) =>
      f.properties[k] !== undefined && f.properties[k] !== null ? String(f.properties[k]) : '',
    );
    return [...base, ...extras].map((c) => escapeCsvCell(c)).join(',');
  });

  return '\uFEFF' + [headers.join(','), ...rows].join('\n');
}

export const FormatConverterPage: React.FC = () => {
  const [sourceFormat, setSourceFormat] = useState<GisFormat>('GEOJSON');
  const [targetFormat, setTargetFormat] = useState<GisFormat>('DXF');
  const [meridian, setMeridian] = useState<number>(105);

  const [fileName, setFileName] = useState<string>('');
  const [rawText, setRawText] = useState<string>('');

  const handleFileUpload = useCallback(async (file: File) => {
    const ext = file.name.toLowerCase();
    const supported = ['.geojson', '.json', '.kml', '.dxf', '.csv'].some((s) => ext.endsWith(s));
    if (!supported) {
      message.error('Chỉ hỗ trợ các tệp .geojson, .json, .kml, .dxf, .csv.');
      return Upload.LIST_IGNORE;
    }

    try {
      const text = await file.text();
      const detected = detectFormatFromName(file.name);
      setFileName(file.name);
      setSourceFormat(detected);
      setTargetFormat((prev) => (prev === detected ? (detected === 'GEOJSON' ? 'KML' : 'GEOJSON') : prev));
      setRawText(text);
      message.success(`Đã nạp tệp "${file.name}" (${detected}).`);
    } catch {
      message.error('Không thể đọc nội dung tệp.');
    }
    return false;
  }, []);

  const handleClear = () => {
    setFileName('');
    setRawText('');
  };

  const conversion = useMemo<{
    featureCollection: GeoFeatureCollection | null;
    outputText: string;
    previewRows: FeaturePreviewRow[];
    geometryBreakdown: Record<string, number>;
    error: string | null;
  }>(() => {
    if (!rawText) {
      return {
        featureCollection: null,
        outputText: '',
        previewRows: [],
        geometryBreakdown: {},
        error: null,
      };
    }

    try {
      let fc: GeoFeatureCollection;
      if (sourceFormat === 'GEOJSON') fc = parseGeoJson(rawText);
      else if (sourceFormat === 'KML') fc = parseKml(rawText);
      else if (sourceFormat === 'DXF') fc = parseDxf(rawText, meridian);
      else fc = parseCsv(rawText, meridian);

      let outputText = '';
      if (targetFormat === 'GEOJSON') outputText = serializeGeoJson(fc);
      else if (targetFormat === 'KML') outputText = serializeKml(fc);
      else if (targetFormat === 'DXF') outputText = serializeDxf(fc, meridian);
      else outputText = serializeCsv(fc, meridian);

      const breakdown: Record<string, number> = {};
      const previewRows: FeaturePreviewRow[] = fc.features.map((f, idx) => {
        breakdown[f.geometry.type] = (breakdown[f.geometry.type] ?? 0) + 1;
        const first = extractFirstPosition(f.geometry);
        const vn = first ? wgsToVn(first[0], first[1], meridian) : null;
        const name = String(
          f.properties.name ?? f.properties.Name ?? f.properties.layer ?? `Đối tượng #${idx + 1}`,
        );
        const propEntries = Object.entries(f.properties)
          .slice(0, 3)
          .map(([k, v]) => `${k}: ${String(v)}`)
          .join(' | ');

        return {
          key: `feat-${idx}`,
          index: idx + 1,
          name,
          geometryType: f.geometry.type,
          sampleWgs84: first ? `${first[0].toFixed(6)}, ${first[1].toFixed(6)}` : '—',
          sampleVn2000: vn ? `X: ${vn.x}, Y: ${vn.y}` : '—',
          propertiesSummary: propEntries || '—',
        };
      });

      return {
        featureCollection: fc,
        outputText,
        previewRows,
        geometryBreakdown: breakdown,
        error: null,
      };
    } catch (err) {
      return {
        featureCollection: null,
        outputText: '',
        previewRows: [],
        geometryBreakdown: {},
        error: err instanceof Error ? err.message : 'Lỗi chuyển đổi định dạng tệp.',
      };
    }
  }, [rawText, sourceFormat, targetFormat, meridian]);

  const handleDownload = () => {
    if (!conversion.outputText) return;
    const meta = FORMAT_OPTIONS.find((f) => f.value === targetFormat) ?? FORMAT_OPTIONS[0];
    const baseName = fileName.replace(/\.(geojson|json|kml|dxf|csv)$/i, '') || 'converted';
    const blob = new Blob([conversion.outputText], { type: meta.mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${baseName}.${meta.ext}`;
    a.click();
    URL.revokeObjectURL(url);
    message.success(`Đã chuyển đổi và tải xuống ${baseName}.${meta.ext}`);
  };

  const columns: ColumnsType<FeaturePreviewRow> = [
    {
      title: 'STT',
      dataIndex: 'index',
      key: 'index',
      width: 68,
      align: 'center',
    },
    {
      title: 'Tên / Lớp đối tượng',
      dataIndex: 'name',
      key: 'name',
      width: 200,
      ellipsis: true,
    },
    {
      title: 'Loại hình học',
      dataIndex: 'geometryType',
      key: 'geometryType',
      width: 140,
      render: (val: string) => <Tag color="geekblue">{val}</Tag>,
    },
    {
      title: 'Tọa độ mẫu (WGS84)',
      dataIndex: 'sampleWgs84',
      key: 'sampleWgs84',
      width: 210,
      render: (val: string) => <Text code>{val}</Text>,
    },
    {
      title: 'Tọa độ mẫu (VN-2000)',
      dataIndex: 'sampleVn2000',
      key: 'sampleVn2000',
      width: 230,
      render: (val: string) => <Text code>{val}</Text>,
    },
    {
      title: 'Thuộc tính',
      dataIndex: 'propertiesSummary',
      key: 'propertiesSummary',
      ellipsis: true,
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
              Chuyển đổi định dạng tệp GIS
            </Title>
            <Text type="secondary">
              Chuyển đổi trực tiếp giữa GeoJSON ↔ KML ↔ DXF (VN-2000) ↔ CSV ngay trên trình duyệt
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
              disabled={!conversion.outputText || Boolean(conversion.error)}
              onClick={handleDownload}
            >
              Chuyển đổi & Tải xuống
            </Button>
          </Space>
        </div>

        <Row gutter={[16, 16]} style={{ marginBottom: 20 }}>
          <Col xs={24} md={8}>
            <Text strong style={{ display: 'block', marginBottom: 6 }}>
              Định dạng nguồn
            </Text>
            <Select
              value={sourceFormat}
              onChange={setSourceFormat}
              options={FORMAT_OPTIONS}
              style={{ width: '100%' }}
            />
          </Col>
          <Col xs={24} md={8}>
            <Text strong style={{ display: 'block', marginBottom: 6 }}>
              Định dạng đích
            </Text>
            <Select
              value={targetFormat}
              onChange={setTargetFormat}
              options={FORMAT_OPTIONS}
              style={{ width: '100%' }}
            />
          </Col>
          <Col xs={24} md={8}>
            <Text strong style={{ display: 'block', marginBottom: 6 }}>
              Kinh tuyến trục (cho DXF / CSV VN-2000)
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
          accept=".geojson,.json,.kml,.dxf,.csv"
          multiple={false}
          showUploadList={false}
          beforeUpload={handleFileUpload}
          style={{ borderRadius: 10 }}
        >
          <p className="ant-upload-drag-icon">
            <InboxOutlined style={{ color: '#d9232e' }} />
          </p>
          <p className="ant-upload-text">
            Kéo thả hoặc nhấn để tải tệp (.geojson, .json, .kml, .dxf, .csv)
          </p>
          <p className="ant-upload-hint">
            Tự động nhận diện định dạng nguồn và thống kê số lượng đối tượng (features)
          </p>
        </Dragger>

        {conversion.error && (
          <Alert
            type="error"
            showIcon
            message="Không thể phân tích tệp"
            description={conversion.error}
            style={{ marginTop: 16 }}
          />
        )}
      </Card>

      {fileName && !conversion.error && (
        <Card
          bordered={false}
          style={{ borderRadius: 12, boxShadow: '0 2px 8px rgba(15, 23, 42, 0.04)' }}
        >
          <Row gutter={16} style={{ marginBottom: 16 }}>
            <Col xs={24} sm={8}>
              <Statistic
                title="Số đối tượng (Features)"
                value={conversion.featureCollection?.features.length ?? 0}
                prefix={<FileSyncOutlined style={{ color: '#d9232e' }} />}
                valueStyle={{ color: '#1677ff', fontWeight: 700 }}
              />
            </Col>
            <Col xs={24} sm={8}>
              <div>
                <Text type="secondary" style={{ fontSize: 14, display: 'block', marginBottom: 6 }}>
                  Chuyển đổi
                </Text>
                <Space wrap>
                  <Tag color="blue">{sourceFormat}</Tag>
                  <Text>→</Text>
                  <Tag color="red">{targetFormat}</Tag>
                  <Text type="secondary">({fileName})</Text>
                </Space>
              </div>
            </Col>
            <Col xs={24} sm={8}>
              <div>
                <Text type="secondary" style={{ fontSize: 14, display: 'block', marginBottom: 6 }}>
                  Phân loại hình học
                </Text>
                <Space wrap>
                  {Object.keys(conversion.geometryBreakdown).length === 0 ? (
                    <Text type="secondary">—</Text>
                  ) : (
                    Object.entries(conversion.geometryBreakdown).map(([type, count]) => (
                      <Tag key={type} color="cyan">
                        {type}: {count}
                      </Tag>
                    ))
                  )}
                </Space>
              </div>
            </Col>
          </Row>

          {conversion.previewRows.length === 0 ? (
            <Empty description="Không tìm thấy đối tượng hình học nào trong tệp đầu vào." />
          ) : (
            <Table<FeaturePreviewRow>
              rowKey="key"
              columns={columns}
              dataSource={conversion.previewRows}
              size="small"
              scroll={{ x: 960 }}
              pagination={{
                pageSize: 10,
                showSizeChanger: true,
                pageSizeOptions: ['10', '20', '50', '100'],
                showTotal: (t) => `Tổng ${t} đối tượng`,
              }}
            />
          )}
        </Card>
      )}
    </Space>
  );
};
