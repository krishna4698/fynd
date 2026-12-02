"use client";

import { useEffect, useRef, useState } from "react";
import { Map, Marker, NavigationControl, AttributionControl, setWorkerUrl } from "maplibre-gl";
import type { Coordinates, NearbyUser } from "../../lib/locations";

setWorkerUrl(new URL("maplibre-gl/dist/maplibre-gl-worker.mjs", import.meta.url).toString());

type Props = {
  ownLocation: Coordinates | null;
  searchCenter: Coordinates | null;
  radiusMeters: number;
  users: NearbyUser[];
  selectedId: string | null;
  onSelect: (userId: string) => void;
  onSearch: (center: Coordinates) => void;
};

export default function NearbyMap({ ownLocation, searchCenter, radiusMeters, users, selectedId, onSelect, onSearch }: Props) {
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<Map | null>(null);
  const [mapError, setMapError] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!container.current) return;
    let map: Map;
    try {
      map = new Map({
        container: container.current,
        style: "https://tiles.openfreemap.org/styles/liberty",
        center: [78.96, 20.59], // Overview only, not the user's location.
        zoom: 4,
        attributionControl: false,
      });
    } catch {
      setMapError(true);
      return;
    }
    mapRef.current = map;
    map.addControl(new NavigationControl(), "top-right");
    map.addControl(new AttributionControl({ compact: true }), "bottom-right");
    map.on("load", () => setReady(true));
    map.on("error", () => setMapError(true));
    const observer = new ResizeObserver(() => map.resize());
    observer.observe(container.current);
    return () => {
      observer.disconnect();
      map.remove();
      mapRef.current = null;
    };
  }, []);

  const searchLat = searchCenter?.latitude;
  const searchLng = searchCenter?.longitude;
  useEffect(() => {
    const map = mapRef.current;
    if (!map || searchLat === undefined || searchLng === undefined) return;
    // Fit the selected radius instead of keeping a fixed zoom for every search.
    const latitudeSpan = radiusMeters / 111320;
    const longitudeSpan = latitudeSpan / Math.max(Math.cos(searchLat * Math.PI / 180), 0.01);
    map.fitBounds([
      [searchLng - longitudeSpan, Math.max(-85, Math.min(85, searchLat - latitudeSpan))],
      [searchLng + longitudeSpan, Math.max(-85, Math.min(85, searchLat + latitudeSpan))],
    ], { padding: 60, duration: 0, maxZoom: 16 });
    const element = document.createElement("span");
    element.textContent = "+";
    element.className = "flex size-8 items-center justify-center rounded-full border-2 border-dashed border-teal-800 bg-white text-xl text-teal-800";
    element.title = "Search centre — not your device location";
    const marker = new Marker({ element }).setLngLat([searchLng, searchLat]).addTo(map);
    return () => { marker.remove(); };
  }, [searchLat, searchLng, radiusMeters]);

  const ownLat = ownLocation?.latitude;
  const ownLng = ownLocation?.longitude;
  useEffect(() => {
    const map = mapRef.current;
    if (!map || ownLat === undefined || ownLng === undefined) return;
    const marker = new Marker({ color: "#00685f" }).setLngLat([ownLng, ownLat]).addTo(map);
    marker.getElement().setAttribute("aria-label", "Your saved location");
    return () => { marker.remove(); };
  }, [ownLat, ownLng]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const markers = users.map((user) => {
      const name = user.fullName || user.username;
      const button = document.createElement("button");
      button.type = "button";
      button.className = "flex size-12 items-center justify-center overflow-hidden rounded-full border-[3px] border-white bg-[#00685f] font-bold text-white shadow-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-800";
      if (user.userId === selectedId) button.classList.add("ring-4", "ring-yellow-300");
      button.textContent = name.slice(0, 1).toUpperCase();
      button.setAttribute("aria-label", `View ${name}`);
      button.onclick = () => onSelect(user.userId);
      if (user.photoUrl && /^https?:\/\//i.test(user.photoUrl)) {
        const photo = document.createElement("img");
        photo.src = user.photoUrl;
        photo.alt = "";
        photo.referrerPolicy = "no-referrer";
        photo.className = "size-full object-cover";
        photo.onerror = () => { button.textContent = name.slice(0, 1).toUpperCase(); };
        button.replaceChildren(photo);
      }
      return new Marker({ element: button }).setLngLat([user.longitude, user.latitude]).addTo(map);
    });
    return () => markers.forEach((marker) => marker.remove());
  }, [users, selectedId, onSelect]);

  function searchArea() {
    const center = mapRef.current?.getCenter();
    if (!center) return;
    onSearch({ latitude: center.lat, longitude: ((center.lng + 180) % 360 + 360) % 360 - 180 });
  }

  return <div className="relative h-full min-h-80 bg-[#e9eef7]">
    <div ref={container} aria-label="Nearby people map" className="h-full w-full" />
    <div className="absolute left-4 right-14 top-4 flex flex-wrap gap-2">
      <button type="button" disabled={!ready} onClick={searchArea} className="min-h-11 rounded-full bg-[#00685f] px-5 text-sm font-bold text-white shadow-lg disabled:opacity-50">Search this area</button>
      {ownLocation && <button type="button" aria-label="Search around my saved location" onClick={() => onSearch(ownLocation)} className="min-h-11 rounded-full bg-white px-4 text-sm font-semibold shadow-lg">My saved location</button>}
    </div>
    {mapError && <p role="alert" className="absolute left-4 right-14 top-20 rounded-2xl bg-white p-3 text-sm text-rose-800 shadow">Some map content could not load. Check your connection and reload; the people list remains available.</p>}
    {!ready && !mapError && <p role="status" className="absolute bottom-12 left-4 rounded-xl bg-white p-3 text-sm shadow">Loading map…</p>}
  </div>;
}
