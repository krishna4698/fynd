"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import PersonAvatar from "./person-avatar";
import ProfilePanel from "./profile-panel";
import { useSession } from "../auth/protected-layout";
import { getCurrentLocation } from "../../lib/geolocation";
import { getDefaultRadius, searchRadii } from "../../lib/discovery-preferences";
import {
  getSettings, getMyLocation, getNearbyUsers, updateSettings, saveLocation, locationError,
  type Coordinates, type LocationSettings, type NearbyUser,
} from "../../lib/locations";

const NearbyMap = dynamic(() => import("./nearby-map"), {
  ssr: false,
  loading: () => <p className="p-6">Loading map…</p>,
});
const EMPTY_USERS: NearbyUser[] = [];

export default function ExploreScreen() {
  const session = useSession();
  const locationKey = ["private", session.userId, "locations"] as const;
  const queryClient = useQueryClient();
  const [radiusMeters, setRadiusMeters] = useState(() => getDefaultRadius(session.userId));
  const [searchArea, setSearchArea] = useState<Coordinates | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const settings = useQuery({
    queryKey: [...locationKey, "settings"],
    queryFn: ({ signal }) => getSettings(signal),
    retry: false, gcTime: 0, refetchOnWindowFocus: false,
  });
  const savedLocation = useQuery({
    queryKey: [...locationKey, "me"],
    queryFn: ({ signal }) => getMyLocation(signal),
    retry: false, gcTime: 0, refetchOnWindowFocus: false,
  });

  const location = savedLocation.data;
  const ownLocation = location && new Date(location.expiresAt).getTime() > Date.now()
    ? { latitude: location.latitude, longitude: location.longitude } : null;
  // Panning/searching changes only this centre, never the saved device location.
  const searchCenter = searchArea ?? ownLocation;

  const nearby = useQuery({
    queryKey: [...locationKey, "nearby", searchCenter?.latitude, searchCenter?.longitude, radiusMeters],
    queryFn: ({ signal }) => {
      if (!searchCenter) throw new Error("Choose an area on the map first.");
      return getNearbyUsers(searchCenter, radiusMeters, signal);
    },
    enabled: searchCenter !== null,
    retry: false, gcTime: 0, refetchOnWindowFocus: false,
  });

  const changeSettings = useMutation({
    mutationFn: (patch: Partial<LocationSettings>) => updateSettings(patch),
    retry: false, networkMode: "always",
    onSuccess: (data) => { queryClient.setQueryData([...locationKey, "settings"], data); },
    onSettled: () => { void queryClient.invalidateQueries({ queryKey: [...locationKey, "settings"] }); },
  });

  const captureLocation = useMutation({
    mutationFn: async () => {
      const coordinates = await getCurrentLocation();
      const updated = await updateSettings({ locationUpdatesEnabled: true });
      queryClient.setQueryData([...locationKey, "settings"], updated);
      return saveLocation(coordinates);
    },
    retry: false, networkMode: "always",
    onSuccess: (data) => {
      queryClient.setQueryData([...locationKey, "me"], data);
      setSearchArea({ latitude: data.latitude, longitude: data.longitude });
      setSelectedId(null);
      void queryClient.invalidateQueries({ queryKey: [...locationKey, "nearby"] });
    },
    onSettled: () => {
      // Settings and saving are separate API calls; re-read after partial failures.
      void queryClient.invalidateQueries({ queryKey: [...locationKey, "settings"] });
      void queryClient.invalidateQueries({ queryKey: [...locationKey, "me"] });
    },
  });

  const users = nearby.isError ? EMPTY_USERS : nearby.data?.users ?? EMPTY_USERS;
  const selected = users.find((user) => user.userId === selectedId);
  const busy = captureLocation.isPending || changeSettings.isPending;
  const error = captureLocation.error || changeSettings.error || settings.error || savedLocation.error || nearby.error;

  function searchAt(center: Coordinates) {
    setSearchArea(center);
    setSelectedId(null);
    if (center.latitude === searchCenter?.latitude && center.longitude === searchCenter?.longitude) {
      void nearby.refetch();
    }
  }

const [locationName, setLocationName] = useState("");
useEffect(() => {
  if (location?.latitude == null || location?.longitude == null) return;

  async function getLocationName() {
    try {
      const response = await fetch(
        `https://nominatim.openstreetmap.org/reverse?lat=${location?.latitude}&lon=${location?.longitude}&format=json`
      );

      if (!response.ok) throw new Error("Failed to fetch location");

      const data = await response.json();

      setLocationName(data.display_name);
    } catch (error) {
      console.error(error);
    }
  }

  getLocationName();
}, [location?.latitude, location?.longitude]);

  return <main className="flex min-h-[calc(100dvh-4rem)] flex-col bg-[#f7f9ff] lg:h-dvh lg:min-h-0 lg:overflow-hidden">
    <header className="hidden min-h-16 shrink-0 flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-3 lg:flex lg:px-6">
      <span className="inline-flex items-center gap-2 rounded-full bg-[#edf3ff] px-4 py-2 text-sm font-medium text-[#29443e]">
        <svg className="size-4 text-[#00685f]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="m21 3-7 18-4-7-7-4 18-7Z" /></svg>
         {locationName}
      </span>
      <p className="text-sm text-[#60716c]">Explore a place. Discover its people.</p>
    </header>
    <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
    <aside aria-label="Nearby people" className="order-2 space-y-4 border-r border-slate-100 bg-white p-4 lg:order-1 lg:w-80 lg:shrink-0 lg:overflow-y-auto xl:w-[340px] xl:p-5">
      <header>
        <div className="flex items-center gap-3">
          <h1 className="text-xl font-bold tracking-tight sm:text-2xl">Discover Nearby</h1>
          {nearby.isSuccess && <span className="rounded-full bg-[#a4f3e5] px-2 py-1 text-xs font-semibold text-[#005b52]">{users.length}{nearby.data.truncated ? "+" : ""}</span>}
        </div>
        <p className="mt-2 text-sm leading-6 text-[#60716c]">Move the map and choose “Search this area”. Your saved location stays unchanged.</p>
      </header>

      <div>
        <div className="mb-2 flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-[#60716c]">
          <span>Discovery radius</span><span className="text-[#00685f]">{radiusMeters / 1000} km</span>
        </div>
        <div role="group" aria-label="Discovery radius" className="grid grid-cols-3 gap-1 rounded-2xl bg-[#eff4fd] p-1">
          {searchRadii.map((radius) => <button key={radius} type="button" aria-pressed={radiusMeters === radius}
            onClick={() => { setRadiusMeters(radius); setSelectedId(null); }}
            className="min-h-10 flex-1 rounded-full text-sm font-medium text-[#29443e] transition-colors hover:bg-[#dfe9f5] focus-visible:outline-2 focus-visible:outline-teal-700 aria-pressed:bg-[#00685f] aria-pressed:text-white">{radius / 1000} km</button>)}
        </div>
      </div>
      <div className="flex items-center justify-between gap-3 rounded-2xl bg-[#eff4fd] px-4 py-2">
        <p className="text-xs leading-5 text-[#526863]">{searchCenter ? <>Search centre<br /><span className="font-medium text-[#29443e]">{searchCenter.latitude.toFixed(3)}, {searchCenter.longitude.toFixed(3)}</span></> : "Choose an area on the map"}</p>
        <button type="button" disabled={!searchCenter || nearby.isFetching} onClick={() => void nearby.refetch()} className="min-h-11 rounded-full px-2 text-sm font-semibold text-[#00685f] disabled:opacity-50">Refresh</button>
      </div>

      <details id="location-sharing" className="scroll-mt-24 rounded-2xl border border-slate-100 bg-[#fafcfe] px-4 py-2">
        <summary className="cursor-pointer py-2 text-sm font-semibold text-[#00685f]">My location & sharing</summary>
        <div className="mt-3 space-y-4">
          <p className="text-sm leading-relaxed text-slate-600">“Use my location” enables updates and saves your current coordinates once. If discovery is already on, other users can see the updated location.</p>
          <button type="button" disabled={busy} onClick={() => { changeSettings.reset(); captureLocation.mutate(); }} className="min-h-12 w-full rounded-full bg-[#00685f] px-4 font-semibold text-white disabled:opacity-50">
            {captureLocation.isPending ? "Getting and saving location…" : "Use my location"}
          </button>
          {settings.isPending && <p className="text-sm">Loading settings…</p>}
          {settings.data && <>
            <label className="flex min-h-11 items-center gap-3 text-sm font-medium">
              <input type="checkbox" className="size-5 accent-teal-700" checked={settings.data.locationUpdatesEnabled} disabled={busy} onChange={(event) => { captureLocation.reset(); changeSettings.mutate({ locationUpdatesEnabled: event.target.checked }); }} />Allow location updates
            </label>
            <p className="text-xs leading-relaxed text-slate-600">Updates happen only when you press the button. Turning updates off does not hide a saved location.</p>
            <label className="flex min-h-11 items-center gap-3 text-sm font-medium">
              <input type="checkbox" className="size-5 accent-teal-700" checked={settings.data.nearbyDiscoveryEnabled} disabled={busy || (!ownLocation && !settings.data.nearbyDiscoveryEnabled)} onChange={(event) => { captureLocation.reset(); changeSettings.mutate({ nearbyDiscoveryEnabled: event.target.checked }); }} />Show me to nearby users
            </label>
            <p className="text-xs leading-relaxed text-slate-600">When enabled, people can see your precise saved location, name and photo. Save a location before enabling discovery.</p>
          </>}
          {location && <p className="text-xs text-slate-600">Location recorded: {new Date(location.recordedAt).toLocaleString()}{!ownLocation && " (expired)"}</p>}
        </div>
      </details>

      {error && <div role="alert" className="rounded-2xl bg-rose-50 p-4 text-sm text-rose-800"><p>{locationError(error)}</p><Link href="/signin" className="mt-2 inline-block underline">Sign in again if your session expired</Link></div>}
      {!searchCenter && <p className="rounded-2xl bg-[#eff4fd] p-4 text-sm leading-relaxed">Choose an area on the map, or open “My location & sharing” to use your device location. Location permission is not needed to search another area.</p>}
      {nearby.isFetching && <p role="status" className="text-sm text-[#00685f]">Finding people…</p>}
      {nearby.isSuccess && users.length === 0 && <p className="rounded-2xl bg-white p-4 text-sm text-slate-600">No discoverable people found in this area.</p>}
      {!nearby.isError && nearby.data?.truncated && <p className="rounded-2xl bg-yellow-50 p-3 text-sm text-amber-900">Showing the nearest 100 people to the search centre. Additional people are not displayed.</p>}

      {nearby.isSuccess && <p className="text-xs font-medium tracking-wide text-[#60716c]">{users.length} people discovered · {radiusMeters / 1000} km search radius</p>}
      <ul className="space-y-3">
        {users.map((user) => <li key={user.userId}>
          <button type="button" onClick={() => setSelectedId(user.userId)} aria-label={`View profile of ${user.fullName || user.username}`} aria-controls="nearby-profile" aria-pressed={selectedId === user.userId}
            className="block w-full rounded-2xl border border-slate-100 bg-white p-4 text-left transition-colors hover:bg-[#f6f9fe] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 aria-pressed:border-[#00685f] aria-pressed:bg-[#eff4fd] aria-pressed:shadow-sm">
            <span className="flex items-center gap-3">
              <PersonAvatar name={user.fullName || user.username} photoUrl={user.photoUrl} />
              <span className="min-w-0 flex-1"><span className="block truncate text-lg font-semibold tracking-tight">{user.fullName || user.username}</span><span className="block truncate text-sm text-[#60716c]">@{user.username}</span></span>
              <span className="shrink-0 rounded-full bg-[#d0faf3] px-2 py-1 text-xs font-medium text-[#005b52]">{user.distanceMeters.toLocaleString()} m</span>
            </span>
            <span className="mt-4 block text-sm leading-6 text-[#526863]">{user.visibility === "PRIVATE" ? "Private profile · Bio hidden" : <span className="line-clamp-2">{user.bio || "No bio added yet."}</span>}</span>
            <span className="mt-4 flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs text-[#60716c]">Saved {new Date(user.recordedAt).toLocaleDateString()}</span>
              <span className="rounded-full bg-[#00685f] px-3 py-1.5 text-xs font-semibold text-white">View Profile</span>
            </span>
          </button>
        </li>)}
      </ul>
    </aside>
    <section aria-label="Map" className="relative order-1 h-[55dvh] min-h-80 lg:order-2 lg:h-full lg:min-h-0 lg:min-w-0 lg:flex-1">
      <NearbyMap ownLocation={ownLocation} searchCenter={searchCenter} radiusMeters={radiusMeters} users={users} selectedId={selectedId} onSelect={setSelectedId} onSearch={searchAt} />
      {selected && <ProfilePanel key={selected.userId} user={selected} onClose={() => setSelectedId(null)} />}
    </section>
    </div>
  </main>;
}
