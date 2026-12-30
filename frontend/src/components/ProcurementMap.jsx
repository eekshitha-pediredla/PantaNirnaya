import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import { useApp } from '../context/AppContext';

export default function ProcurementMap({ centres = [], offers = [], height = '360px' }) {
  const { lang } = useApp();
  const containerRef = useRef(null);
  const mapRef = useRef(null);

  useEffect(() => {
    if (!containerRef.current) return;

    if (!mapRef.current) {
      mapRef.current = L.map(containerRef.current).setView([16.86, 81.92], 9);
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors',
        maxZoom: 18,
      }).addTo(mapRef.current);
    }

    const map = mapRef.current;
    // Clear existing markers
    map.eachLayer((layer) => {
      if (layer instanceof L.CircleMarker || layer instanceof L.Marker) {
        map.removeLayer(layer);
      }
    });

    const bounds = [];

    centres.forEach((c) => {
      if (typeof c.latitude !== 'number' || typeof c.longitude !== 'number') return;
      bounds.push([c.latitude, c.longitude]);
      const color =
        c.operating_status === 'open'
          ? '#237A45'
          : c.operating_status === 'limited'
          ? '#D97706'
          : '#6B7280';

      L.circleMarker([c.latitude, c.longitude], {
        radius: 10,
        fillColor: color,
        color: '#ffffff',
        weight: 3,
        opacity: 1,
        fillOpacity: 0.92,
      })
        .addTo(map)
        .bindPopup(
          `<div style="min-width:180px">
            <strong>${lang === 'te' ? c.name_te || c.name : c.name}</strong><br/>
            <span>${c.village}, ${c.district}</span><br/>
            <span>Status: <b>${c.operating_status}</b></span><br/>
            ${c.contact_phone ? `<span>📞 ${c.contact_phone}</span><br/>` : ''}
            <a target="_blank" rel="noreferrer" href="https://www.google.com/maps/search/?api=1&query=${c.latitude},${c.longitude}" style="color:#237A45;font-weight:700">Open in Maps ↗</a>
          </div>`
        );
    });

    offers.forEach((o) => {
      if (typeof o.latitude !== 'number' || typeof o.longitude !== 'number') return;
      bounds.push([o.latitude, o.longitude]);
      L.circleMarker([o.latitude, o.longitude], {
        radius: 8,
        fillColor: o.is_expired ? '#DC2626' : '#F4C95D',
        color: '#164B32',
        weight: 2,
        opacity: 1,
        fillOpacity: 0.9,
      })
        .addTo(map)
        .bindPopup(
          `<div style="min-width:180px">
            <strong>${lang === 'te' ? o.buyer_name_te || o.buyer_name : o.buyer_name}</strong><br/>
            <span>₹${o.price_per_quintal}/qtl • ${o.distance_km} km</span><br/>
            <span>${o.is_expired ? 'Expired Offer' : o.verification_status}</span>
          </div>`
        );
    });

    if (bounds.length > 0) {
      map.fitBounds(bounds, { padding: [36, 36], maxZoom: 12 });
    }
  }, [centres, offers, lang]);

  useEffect(() => {
    return () => {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, []);

  return (
    <div className="overflow-hidden rounded-3xl border border-brand-green/15 bg-white p-2 shadow-card">
      <div ref={containerRef} style={{ height, width: '100%' }} />
      <div className="flex flex-wrap items-center gap-4 px-3 py-2 text-xs font-semibold text-gray-600">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-full bg-[#237A45]" />
          {lang === 'te' ? 'RBK కేంద్రం (తెరిచి ఉంది - డెమో)' : 'RBK Centre (Open - Demo)'}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-full bg-[#D97706]" />
          {lang === 'te' ? 'పరిమిత సేవ / నిర్ధారించండి' : 'Limited / Verify'}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-full border-2 border-[#164B32] bg-[#F4C95D]" />
          {lang === 'te' ? 'రైస్ మిల్ / బయ్యర్ ఆఫర్' : 'Mill / Buyer Offer'}
        </span>
      </div>
    </div>
  );
}
