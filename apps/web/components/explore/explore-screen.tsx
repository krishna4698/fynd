"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Brand } from "../auth/auth-artwork";
import { getAccessToken } from "../../lib/auth";
import { getCurrentLocation } from "../../lib/geolocation";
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
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  useEffect(() => { setSignedIn(Boolean(getAccessToken())); }, []);

  if (signedIn === null) return <p className="p-6">Checking your session…</p>;
  if (!signedIn) return <main className="mx-auto max-w-lg space-y-4 p-8">
    <Brand />
    <h1 className="text-2xl font-bold">Please sign in to explore</h1>
    <p className="text-slate-600">Your session is not available. Sign in again to discover people nearby.</p>
    <Link href="/signin" className="inline-flex min-h-12 items-center rounded-full bg-[#00685f] px-6 font-semibold text-white">Go to sign in</Link>
  </main>;
  return <ExploreContent />;
}

function ExploreContent() {
  const queryClient = useQueryClient();
  const [radiusMeters, setRadiusMeters] = useState(2000);
  const [searchArea, setSearchArea] = useState<Coordinates | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const settings = useQuery({
    queryKey: ["locations", "settings"],
    queryFn: ({ signal }) => getSettings(signal),
    retry: false, gcTime: 0, refetchOnWindowFocus: false,
  });
  const savedLocation = useQuery({
    queryKey: ["locations", "me"],
    queryFn: ({ signal }) => getMyLocation(signal),
    retry: false, gcTime: 0, refetchOnWindowFocus: false,
  });

  const location = savedLocation.data;
  const ownLocation = location && new Date(location.expiresAt).getTime() > Date.now()
    ? { latitude: location.latitude, longitude: location.longitude } : null;
  // Panning/searching changes only this centre, never the saved device location.
  const searchCenter = searchArea ?? ownLocation;

  const nearby = useQuery({
    queryKey: ["locations", "nearby", searchCenter?.latitude, searchCenter?.longitude, radiusMeters],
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
    onSuccess: (data) => { queryClient.setQueryData(["locations", "settings"], data); },
    onSettled: () => { void queryClient.invalidateQueries({ queryKey: ["locations", "settings"] }); },
  });

  const captureLocation = useMutation({
    mutationFn: async () => {
      const coordinates = await getCurrentLocation();
      const updated = await updateSettings({ locationUpdatesEnabled: true });
      queryClient.setQueryData(["locations", "settings"], updated);
      return saveLocation(coordinates);
    },
    retry: false, networkMode: "always",
    onSuccess: (data) => {
      queryClient.setQueryData(["locations", "me"], data);
      setSearchArea({ latitude: data.latitude, longitude: data.longitude });
      setSelectedId(null);
      void queryClient.invalidateQueries({ queryKey: ["locations", "nearby"] });
    },
    onSettled: () => {
      // Settings and saving are separate API calls; re-read after partial failures.
      void queryClient.invalidateQueries({ queryKey: ["locations", "settings"] });
      void queryClient.invalidateQueries({ queryKey: ["locations", "me"] });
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

  return <main className="flex min-h-dvh flex-col bg-[#f7f9ff] lg:h-dvh lg:flex-row">
    <aside className="order-2 space-y-5 p-5 lg:order-1 lg:w-[360px] lg:shrink-0 lg:overflow-y-auto">
      <header className="space-y-4">
        <Brand />
        <div><span className="rounded-full bg-[#ffe24c] px-3 py-1 text-xs font-bold">YOUR WORLD, NEAR AND FAR</span>
          <h1 className="mt-3 text-2xl font-extrabold tracking-tight">Explore people</h1>
          <p className="mt-1 text-sm leading-relaxed text-slate-600">Move the map and tap “Search this area”. Your saved location stays unchanged.</p>
        </div>
      </header>

      <div className="flex items-end gap-3">
        <label className="flex-1 text-sm font-semibold">Search radius
          <select value={radiusMeters} onChange={(event) => { setRadiusMeters(Number(event.target.value)); setSelectedId(null); }} className="mt-2 min-h-12 w-full rounded-2xl border border-slate-200 bg-white px-3">
            <option value={1000}>1 km</option><option value={2000}>2 km</option>
            <option value={5000}>5 km</option><option value={10000}>10 km</option>
          </select>
        </label>
        <button type="button" disabled={!searchCenter || nearby.isFetching} onClick={() => void nearby.refetch()} className="min-h-12 rounded-full bg-white px-4 text-sm font-semibold text-[#00685f] shadow-sm disabled:opacity-50">Refresh</button>
      </div>
      {searchCenter && <p className="text-xs text-slate-600">Search centre: {searchCenter.latitude.toFixed(4)}, {searchCenter.longitude.toFixed(4)}. Distances are from this point, not necessarily from you.</p>}

      <details className="rounded-3xl bg-white p-4 shadow-sm">
        <summary className="cursor-pointer py-2 font-semibold text-[#00685f]">My location & sharing</summary>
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

      {selected && <section aria-label="Selected profile" className="rounded-3xl bg-[#e1f4ef] p-4">
        <button type="button" onClick={() => setSelectedId(null)} className="float-right min-h-11 px-2 text-sm underline">Close</button>
        <h2 className="pt-2 text-lg font-bold">{selected.fullName || selected.username}</h2>
        <p className="text-sm text-slate-600">@{selected.username}</p>
        {selected.visibility === "PUBLIC" ? selected.bio && <p className="mt-3 text-sm leading-relaxed">{selected.bio}</p> : <p className="mt-3 text-sm font-medium">Private profile</p>}
        <p className="mt-3 text-xs text-slate-600">Location recorded: {new Date(selected.recordedAt).toLocaleString()}</p>
      </section>}

      <ul className="space-y-2">
        {users.map((user) => <li key={user.userId}>
          <button type="button" onClick={() => setSelectedId(user.userId)} aria-pressed={selectedId === user.userId} className="flex w-full items-center gap-3 rounded-2xl border border-transparent bg-white p-3 text-left shadow-sm aria-pressed:border-teal-700">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-[#89f5e7] font-bold text-[#00685f]">{(user.fullName || user.username).slice(0, 1).toUpperCase()}</span>
            <span className="min-w-0"><span className="block truncate font-semibold">{user.fullName || user.username}</span><span className="text-sm text-slate-600">{user.distanceMeters} m from search centre</span></span>
          </button>
        </li>)}
      </ul>
    </aside>
    <section aria-label="Map" className="order-1 h-[55dvh] min-h-80 lg:order-2 lg:h-full lg:min-h-0 lg:min-w-0 lg:flex-1">
      <NearbyMap ownLocation={ownLocation} searchCenter={searchCenter} radiusMeters={radiusMeters} users={users} selectedId={selectedId} onSelect={setSelectedId} onSearch={searchAt} />
    </section>
  </main>;
}
