import React, { useEffect, useMemo, useState } from 'react';
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet';
import { DivIcon, LatLngBounds } from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Building2, GraduationCap, MapPin, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import { School } from '../../types/school';
import { schoolService } from '../../services/schoolService';

interface SchoolMapProps {
  searchTerm: string;
}

interface LocationGroup {
  key: string;
  lat: number;
  lng: number;
  schools: School[];
}

const INDIA_CENTER: [number, number] = [22.5937, 78.9629];
const NO_FILTERS = { category: '', state: '', gradeLevels: [], type: '', performanceBand: '', facilities: [] };

const isOdd = (school: School) => school.currentStructure?.toLowerCase().includes('odd');

const hasValidCoordinates = (school: School) => {
  const { lat, lng } = school.coordinates ?? {};
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    !(lat === 0 && lng === 0) &&
    lat >= 6 && lat <= 38 &&
    lng >= 68 && lng <= 98
  );
};

function markerIcon(group: LocationGroup) {
  const oddCount = group.schools.filter(isOdd).length;
  const color =
    oddCount === 0 ? '#059669' : oddCount === group.schools.length ? '#dc2626' : '#d97706';

  if (group.schools.length === 1) {
    return new DivIcon({
      className: '',
      html: `<div style="width:18px;height:18px;border-radius:9999px;background:${color};border:3px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.4)"></div>`,
      iconSize: [18, 18],
      iconAnchor: [9, 9],
      popupAnchor: [0, -10],
    });
  }

  const size = Math.min(52, 30 + Math.log2(group.schools.length) * 5);
  return new DivIcon({
    className: '',
    html: `<div style="width:${size}px;height:${size}px;border-radius:9999px;background:${color};color:#fff;font:600 13px/1 system-ui,sans-serif;display:flex;align-items:center;justify-content:center;border:3px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.35)">${group.schools.length}</div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    popupAnchor: [0, -size / 2],
  });
}

function FitToGroups({ groups }: { groups: LocationGroup[] }) {
  const map = useMap();
  useEffect(() => {
    if (groups.length === 0) return;
    if (groups.length === 1) {
      map.setView([groups[0].lat, groups[0].lng], 10);
      return;
    }
    const bounds = new LatLngBounds(groups.map((g) => [g.lat, g.lng] as [number, number]));
    map.fitBounds(bounds, { padding: [40, 40], maxZoom: 11 });
  }, [groups, map]);
  return null;
}

function SchoolRow({ school }: { school: School }) {
  return (
    <li className="py-2 first:pt-0 last:pb-0">
      <p className="font-semibold text-gray-900 leading-snug">{school.name}</p>
      <p className="text-xs text-gray-500">
        {school.district}, {school.state}
      </p>
      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-gray-600">
        <span className="flex items-center gap-1">
          <Building2 className="h-3.5 w-3.5" />
          <span className={isOdd(school) ? 'text-red-600' : 'text-emerald-600'}>{school.currentStructure}</span>
        </span>
        <span className="flex items-center gap-1">
          <Users className="h-3.5 w-3.5" /> {school.studentCount ?? '—'}
        </span>
        <span className="flex items-center gap-1">
          <GraduationCap className="h-3.5 w-3.5" /> {school.teacherCount ?? '—'}
        </span>
      </div>
      {school.schoolUDISECode && (
        <Link
          to={`/school/detail/${school.schoolUDISECode}`}
          className="mt-1 inline-block text-xs font-medium !text-indigo-600 hover:underline"
        >
          View details →
        </Link>
      )}
    </li>
  );
}

export function SchoolMap({ searchTerm }: SchoolMapProps) {
  const [schools, setSchools] = useState<School[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let stale = false;
    const timer = setTimeout(async () => {
      try {
        setLoading(true);
        setError(null);
        const result = await schoolService.searchSchools(searchTerm, NO_FILTERS, 1, 1000);
        if (!stale) setSchools(result.schools);
      } catch {
        if (!stale) setError('Could not load schools for the map.');
      } finally {
        if (!stale) setLoading(false);
      }
    }, 300);
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [searchTerm]);

  const { groups, unmapped } = useMemo(() => {
    const byLocation = new Map<string, LocationGroup>();
    let missing = 0;
    for (const school of schools) {
      if (!hasValidCoordinates(school)) {
        missing += 1;
        continue;
      }
      const { lat, lng } = school.coordinates;
      const key = `${lat.toFixed(4)},${lng.toFixed(4)}`;
      const group = byLocation.get(key) ?? { key, lat, lng, schools: [] };
      group.schools.push(school);
      byLocation.set(key, group);
    }
    return { groups: [...byLocation.values()], unmapped: missing };
  }, [schools]);

  if (loading) {
    return <div className="bg-white rounded-lg p-6 shadow-md h-[600px] animate-pulse" />;
  }

  return (
    <div className="bg-white rounded-lg p-4 sm:p-6 shadow-md space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
        <p className="flex items-center gap-2 text-gray-600">
          <MapPin className="h-4 w-4 text-indigo-600" />
          <span>
            <strong className="text-gray-900">{schools.length - unmapped}</strong> schools at{' '}
            <strong className="text-gray-900">{groups.length}</strong> locations
            {unmapped > 0 && <span className="text-gray-500"> · {unmapped} without a location</span>}
          </span>
        </p>
        <div className="flex items-center gap-4 text-gray-600">
          <span className="flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-full bg-emerald-600" /> Standard
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-full bg-red-600" /> Odd structure
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-full bg-amber-600" /> Mixed
          </span>
        </div>
      </div>

      {error && <div className="rounded-lg bg-red-50 p-3 text-sm text-red-600">{error}</div>}

      <MapContainer center={INDIA_CENTER} zoom={5} className="h-[600px] rounded-lg z-0" scrollWheelZoom={false}>
        <TileLayer
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        />
        <FitToGroups groups={groups} />
        {groups.map((group) => (
          <Marker key={group.key} position={[group.lat, group.lng]} icon={markerIcon(group)}>
            <Popup maxWidth={320}>
              {group.schools.length > 1 && (
                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-indigo-600">
                  {group.schools.length} schools at this location
                </p>
              )}
              <ul className="max-h-64 overflow-y-auto divide-y divide-gray-100 pr-1">
                {group.schools.map((school) => (
                  <SchoolRow key={school.id} school={school} />
                ))}
              </ul>
            </Popup>
          </Marker>
        ))}
      </MapContainer>
    </div>
  );
}
