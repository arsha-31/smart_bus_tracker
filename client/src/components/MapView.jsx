import { useEffect, useRef, useState } from 'react';
import {
  MapContainer, TileLayer, Marker, Popup, Polyline,
  useMap, useMapEvents,
} from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

/* ─── Fix Leaflet's broken default icon paths in Vite ─────────────────────── */
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl:       'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl:     'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});

/* ─── Custom bus icon (blue circle + 🚌) ────────────────────────────────────── */
const busIcon = L.divIcon({
  className: '',
  html: `
    <div style="
      width:42px;height:42px;border-radius:50%;
      background:linear-gradient(135deg,#3b82f6,#6366f1);
      border:2px solid #fff;
      display:flex;align-items:center;justify-content:center;
      font-size:20px;
      box-shadow:0 0 12px rgba(59,130,246,0.6);
      cursor:pointer;
    ">🚌</div>`,
  iconSize: [42, 42],
  iconAnchor: [21, 21],
  popupAnchor: [0, -24],
});

/* ─── Custom stop icon (amber dot) ──────────────────────────────────────────── */
const stopIcon = L.divIcon({
  className: '',
  html: `
    <div style="
      width:18px;height:18px;border-radius:50%;
      background:#f59e0b;border:2px solid #fff;
      box-shadow:0 0 6px rgba(245,158,11,0.5);
    "></div>`,
  iconSize: [18, 18],
  iconAnchor: [9, 9],
  popupAnchor: [0, -12],
});

/* ─── Signals when map is ready (replaces removed whenReady prop) ────────── */
const MapReadyHandler = ({ onReady }) => {
  useMapEvents({
    load: () => onReady(),
  });
  // Also call onReady immediately once mounted (map is ready by the time children mount)
  const map = useMap();
  useEffect(() => {
    if (map) onReady();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map]);
  return null;
};

/* ─── Helper: re-center / fit-bounds when buses change ──────────────────────── */
const FitBounds = ({ buses }) => {
  const map = useMap();
  useEffect(() => {
    const valid = buses.filter(b => b.lat != null && b.lng != null);
    if (valid.length === 0) return;
    if (valid.length === 1) {
      map.setView([valid[0].lat, valid[0].lng], 15);
    } else {
      const bounds = L.latLngBounds(valid.map(b => [b.lat, b.lng]));
      map.fitBounds(bounds, { padding: [40, 40] });
    }
  }, [buses, map]);
  return null;
};

/* ─── Force center update ────────────────────────────────────────────────────── */
const SetCenter = ({ center, zoom }) => {
  const map = useMap();
  const prevRef = useRef(null);
  useEffect(() => {
    if (!center) return;
    const key = `${center.lat},${center.lng}`;
    if (key !== prevRef.current) {
      map.setView([center.lat, center.lng], zoom || map.getZoom());
      prevRef.current = key;
    }
  }, [center, zoom, map]);
  return null;
};

/* ─── Dark tile layer URL ────────────────────────────────────────────────────── */
const DARK_TILES = 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png';
const TILE_ATTR  = '&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a> &copy; <a href="https://carto.com/">CARTO</a>';

const defaultCenter = { lat: 28.6139, lng: 77.209 }; // New Delhi

/* ─── MapView Component ──────────────────────────────────────────────────────── */
const MapView = ({
  buses    = [],
  route    = null,
  center   = defaultCenter,
  zoom     = 13,
  height   = '100%',
  onBusClick = null,
}) => {
  const [mapReady, setMapReady] = useState(false);

  /* Route polyline points */
  const routePath = route?.stops
    ?.sort((a, b) => a.order - b.order)
    ?.filter(s => s.lat != null && s.lng != null)
    ?.map(s => [s.lat, s.lng]) || [];

  return (
    <div
      style={{ height, width: '100%', borderRadius: '16px', overflow: 'hidden' }}
      className="border border-white/10"
    >
      <MapContainer
        center={[center?.lat ?? defaultCenter.lat, center?.lng ?? defaultCenter.lng]}
        zoom={zoom}
        style={{ width: '100%', height: '100%' }}
        zoomControl={true}
        attributionControl={true}
      >
        {/* Signals map is mounted and ready */}
        <MapReadyHandler onReady={() => setMapReady(true)} />

        {/* Dark tile layer — no API key needed */}
        <TileLayer url={DARK_TILES} attribution={TILE_ATTR} maxZoom={19} />

        {/* Fit bounds whenever bus list changes */}
        {mapReady && buses.length > 0 && <FitBounds buses={buses} />}

        {/* Follow center prop (e.g. single selected bus) */}
        {mapReady && center && <SetCenter center={center} zoom={zoom} />}

        {/* Route polyline */}
        {routePath.length > 1 && (
          <Polyline
            positions={routePath}
            pathOptions={{ color: '#3b82f6', weight: 4, opacity: 0.75, dashArray: '8 4' }}
          />
        )}

        {/* Route stop markers */}
        {route?.stops?.map((stop, i) =>
          stop.lat != null && stop.lng != null ? (
            <Marker key={stop._id || i} position={[stop.lat, stop.lng]} icon={stopIcon}>
              <Popup>
                <div style={{ background: '#141c35', color: '#f1f5f9', borderRadius: 8, padding: '6px 10px', minWidth: 120, fontSize: 13 }}>
                  <span style={{ color: '#f59e0b', fontWeight: 700 }}>Stop {stop.order}</span><br />
                  {stop.name}
                </div>
              </Popup>
            </Marker>
          ) : null
        )}

        {/* Bus markers */}
        {buses.map(bus =>
          bus.lat != null && bus.lng != null ? (
            <Marker
              key={bus.busId || bus._id}
              position={[bus.lat, bus.lng]}
              icon={busIcon}
              eventHandlers={{
                click: () => onBusClick?.(bus),
              }}
            >
              <Popup>
                <div style={{ background: '#141c35', color: '#f1f5f9', borderRadius: 8, padding: '8px 12px', minWidth: 160, fontSize: 13 }}>
                  <p style={{ fontWeight: 700, marginBottom: 4 }}>🚌 {bus.busNumber || 'Bus'}</p>
                  {bus.driverName && <p style={{ color: '#9ca3af', marginBottom: 2 }}>👤 {bus.driverName}</p>}
                  {bus.speed != null && <p style={{ color: '#93c5fd', marginBottom: 2 }}>⚡ {bus.speed} km/h</p>}
                  {bus.routeName && <p style={{ color: '#fcd34d', marginBottom: 2 }}>🛣 {bus.routeName}</p>}
                  <p style={{ color: '#6b7280', fontSize: 11, marginTop: 4 }}>
                    {Number(bus.lat).toFixed(5)}, {Number(bus.lng).toFixed(5)}
                  </p>
                </div>
              </Popup>
            </Marker>
          ) : null
        )}
      </MapContainer>
    </div>
  );
};

export default MapView;
