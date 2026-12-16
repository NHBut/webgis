import proj4 from 'proj4';

// VN-2000 / TM-3 105-00 (Ninh Binh & Northern Vietnam standard, EPSG:3405 compatible)
const VN2000_DEF =
  '+proj=tmerc +lat_0=0 +lon_0=105 +k=0.9999 +x_0=500000 +y_0=0 +ellps=WGS84 +towgs84=-191.90441429,-39.30318279,-111.45032835,-0.00928836,0.01975479,-0.00427372,0.252906278 +units=m +no_defs';

proj4.defs('EPSG:3405', VN2000_DEF);

export function wgs84ToVn2000(lng: number, lat: number): { x: number; y: number } {
  try {
    const [easting, northing] = proj4('EPSG:4326', 'EPSG:3405', [lng, lat]);
    // In Vietnamese surveying convention, X = Northing, Y = Easting
    return {
      x: Number(northing.toFixed(3)),
      y: Number(easting.toFixed(3)),
    };
  } catch {
    return { x: 0, y: 0 };
  }
}

export function vn2000ToWgs84(x: number, y: number): { lng: number; lat: number } {
  try {
    const [lng, lat] = proj4('EPSG:3405', 'EPSG:4326', [y, x]);
    return { lng, lat };
  } catch {
    return { lng: 106.1025, lat: 20.0685 };
  }
}
