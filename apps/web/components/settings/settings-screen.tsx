"use client";

import Link from "next/link";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSession } from "../auth/protected-layout";
import { authErrorMessage } from "../../lib/auth";
import {
  getSettings,
  updateSettings,
  type LocationSettings,
} from "../../lib/locations";
import { getMyProfile, updateProfile, type Profile } from "../../lib/profile";
import {
  getDefaultRadius,
  saveDefaultRadius,
  searchRadii,
} from "../../lib/discovery-preferences";

const card = "rounded-3xl bg-white p-5 shadow-sm sm:p-6";
const button =
  "min-h-12 rounded-full bg-[#00685f] px-6 py-3 font-semibold text-white disabled:opacity-50";

export default function SettingsScreen() {
  const { userId } = useSession();
  const settings = useQuery({
    queryKey: ["private", userId, "locations", "settings"],
    queryFn: ({ signal }) => getSettings(signal),
    retry: false,
  });
  const profile = useQuery({
    queryKey: ["profile", userId],
    queryFn: ({ signal }) => getMyProfile(signal),
    retry: false,
  });

  return (
    <>
      <header className="hidden h-16 items-center gap-3 border-b border-slate-100 px-6 text-sm lg:flex">
        <Link href="/explore" className="text-[#00685f]">
          Discovery Map
        </Link>
        <span className="text-slate-400">/</span>Settings
      </header>
      <main className="mx-auto max-w-4xl px-4 py-6 sm:px-6 sm:py-8">
        <p className="text-sm font-semibold tracking-widest text-[#00685f]">
          PRIVACY & DISCOVERY
        </p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight">Settings</h1>
        <p className="mt-3 leading-7 text-slate-600">
          Manage your location sharing, discovery preferences and profile
          visibility.
        </p>
        {settings.isPending || profile.isPending ? (
          <p role="status" className="mt-6">
            Loading settings…
          </p>
        ) : settings.isError || profile.isError ? (
          <div className={`${card} mt-6`}>
            <p role="alert">
              {authErrorMessage(settings.error ?? profile.error)}
            </p>
            <button
              className={`${button} mt-4`}
              onClick={() => {
                void settings.refetch();
                void profile.refetch();
              }}
            >
              Try again
            </button>
          </div>
        ) : (
          <SettingsForm
            userId={userId}
            settings={settings.data}
            profile={profile.data}
          />
        )}
      </main>
    </>
  );
}

function SettingsForm({
  userId,
  settings,
  profile,
}: {
  userId: string;
  settings: LocationSettings;
  profile: Profile | null;
}) {
  const queryClient = useQueryClient();
  const [updates, setUpdates] = useState(settings.locationUpdatesEnabled);
  const [discovery, setDiscovery] = useState(settings.nearbyDiscoveryEnabled);
  const [visibility, setVisibility] = useState(
    profile?.visibility ?? "PRIVATE",
  );
  const [radius, setRadius] = useState(() => getDefaultRadius(userId));
  const [notice, setNotice] = useState("");
  const save = useMutation({
    mutationFn: async () => {
      setNotice("");
      await updateSettings({
        locationUpdatesEnabled: updates,
        nearbyDiscoveryEnabled: discovery,
      });
      if (profile && visibility !== profile.visibility)
        await updateProfile({ visibility });
      try {
        saveDefaultRadius(userId, radius);
      } catch {
        throw new Error(
          "Account settings saved, but this browser could not save your default radius.",
        );
      }
    },
    onSuccess: () =>
      setNotice(
        "Settings saved. Your default radius applies the next time you open Explore.",
      ),
    onSettled: async () => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ["private", userId, "locations"],
        }),
        queryClient.invalidateQueries({ queryKey: ["profile", userId] }),
      ]);
    },
  });

  return (
    <form
      className="mt-8 space-y-7"
      onChange={() => setNotice("")}
      onSubmit={(event) => {
        event.preventDefault();
        save.mutate();
      }}
    >
      <fieldset
        disabled={save.isPending}
        className="min-w-0 space-y-7 disabled:opacity-70"
      >
        <section aria-labelledby="location-title">
          <h2 id="location-title" className="mb-3 text-xl font-semibold">
            Location & discovery permissions
          </h2>
          <div className={`${card} space-y-5`}>
            <SettingToggle
              label="Allow location updates"
              description="Allow FynD to accept new coordinates. This does not enable GPS permission or start automatic tracking."
              checked={updates}
              onChange={setUpdates}
            />
            <p className="rounded-2xl bg-[#eff3fc] p-4 text-sm leading-6 text-slate-700">
              <strong>Important:</strong> Stopping updates does not hide your
              last saved location. Turn off “Show me nearby” to stop appearing
              in nearby searches.
            </p>
            <SettingToggle
              label="Show me nearby"
              description="Let other users discover your precise saved location, name and photo. Their search radius determines whether you appear."
              checked={discovery}
              onChange={setDiscovery}
            />
            <Link
              href="/explore#location-sharing"
              className="inline-block font-semibold text-[#00685f]"
            >
              Save or update my location in Explore
            </Link>
          </div>
        </section>
        <section aria-labelledby="visibility-title">
          <h2 id="visibility-title" className="mb-3 text-xl font-semibold">
            Profile visibility
          </h2>
          <div className={card}>
            {profile ? (
              <fieldset>
                <legend className="mb-4 font-medium">
                  What others can see
                </legend>
                <div className="grid gap-3 sm:grid-cols-2">
                  {(["PUBLIC", "PRIVATE"] as const).map((value) => (
                    <label
                      key={value}
                      className={`min-w-0 cursor-pointer rounded-2xl border-2 p-4 ${visibility === value ? "border-[#00685f] bg-[#e7f3f0]" : "border-transparent bg-[#eff3fc]"}`}
                    >
                      <span className="flex items-center justify-between gap-3">
                        <span className="text-lg font-semibold">
                          {value === "PUBLIC" ? "Public" : "Private"}
                        </span>
                        <input
                          type="radio"
                          name="visibility"
                          checked={visibility === value}
                          onChange={() => setVisibility(value)}
                          className="size-5 shrink-0 accent-[#00685f]"
                        />
                      </span>
                      <span className="mt-3 block text-sm leading-6 text-slate-600">
                        {value === "PUBLIC"
                          ? "Your name, username, photo and bio are visible."
                          : "Your name, username and photo are visible. Your bio is hidden."}
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>
            ) : (
              <p className="leading-7">
                Set up your profile before choosing visibility.{" "}
                <Link
                  href="/profile/edit"
                  className="font-semibold text-[#00685f] underline"
                >
                  Set up profile
                </Link>
              </p>
            )}
            <p className="mt-4 text-sm leading-6 text-slate-600">
              A private profile does not hide your coordinates while nearby
              discovery is enabled. Locations are not rounded or end-to-end
              encrypted.
            </p>
          </div>
        </section>
        <section aria-labelledby="discovery-title">
          <h2 id="discovery-title" className="mb-3 text-xl font-semibold">
            Discovery preferences
          </h2>
          <fieldset className={card}>
            <legend className="sr-only">Default search radius</legend>
            <p className="font-medium">Default search radius</p>
            <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
              {searchRadii.map((value) => (
                <label
                  key={value}
                  className={`flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-full px-3 py-2 text-sm ${radius === value ? "bg-[#00685f] text-white" : "bg-[#eff3fc]"}`}
                >
                  <input
                    type="radio"
                    name="radius"
                    checked={radius === value}
                    onChange={() => setRadius(value)}
                    className="size-4 accent-teal-700"
                  />
                  {value < 1000 ? `${value} m` : `${value / 1000} km`}
                </label>
              ))}
            </div>
            <p className="mt-4 text-sm leading-6 text-slate-600">
              Saved for your account on this browser only. This controls your
              searches—not who can find you.
            </p>
          </fieldset>
        </section>
        <section aria-labelledby="account-title">
          <h2 id="account-title" className="mb-3 text-xl font-semibold">
            Account & data
          </h2>
          <div className={`${card} space-y-5`}>
            {profile && (
              <div>
                <p className="text-sm text-slate-600">Username</p>
                <p className="mt-1 break-words font-medium">
                  @{profile.username}
                </p>
              </div>
            )}
            <div>
              <h3 className="font-semibold">Clear saved location</h3>
              <p className="mt-2 text-sm leading-6 text-slate-600">
                Location deletion is not available yet. To stop appearing in
                searches, turn off “Show me nearby” above and save.
              </p>
            </div>
          </div>
        </section>
      </fieldset>
      {save.isError && (
        <div
          role="alert"
          className="rounded-2xl bg-rose-50 p-4 text-sm leading-6 text-rose-800"
        >
          {authErrorMessage(save.error)} Some changes may already have saved;
          check your selections and try again.
        </div>
      )}
      {notice && (
        <p role="status" className="rounded-2xl bg-teal-50 p-4 text-[#00685f]">
          {notice}
        </p>
      )}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-slate-600">
          Location and visibility changes apply to your account after saving.
        </p>
        <button
          type="submit"
          disabled={save.isPending}
          className={`${button} shrink-0`}
        >
          {save.isPending ? "Saving…" : "Save settings"}
        </button>
      </div>
    </form>
  );
}

function SettingToggle({
  label,
  description,
  checked,
  onChange,
}: {
  label: string;
  description: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <label className="flex cursor-pointer items-start justify-between gap-4">
      <span className="min-w-0">
        <span className="block font-semibold">{label}</span>
        <span className="mt-2 block text-sm leading-6 text-slate-600">
          {description}
        </span>
      </span>
      <span className="relative flex min-h-11 w-12 shrink-0 items-center">
        <input
          type="checkbox"
          role="switch"
          checked={checked}
          onChange={(event) => onChange(event.target.checked)}
          className="peer absolute inset-0 z-10 cursor-pointer opacity-0"
        />
        <span
          aria-hidden="true"
          className="h-7 w-12 rounded-full bg-slate-300 transition-colors peer-checked:bg-[#00685f] peer-focus-visible:outline-2 peer-focus-visible:outline-offset-4 peer-focus-visible:outline-teal-700"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute left-1 size-5 rounded-full bg-white transition-transform peer-checked:translate-x-5"
        />
      </span>
    </label>
  );
}
