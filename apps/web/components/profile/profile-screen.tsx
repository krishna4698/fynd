"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSession } from "../auth/protected-layout";
import PersonAvatar from "../explore/person-avatar";
import { authErrorMessage } from "../../lib/auth";
import {
  getMyProfile,
  updateProfile,
  type Profile,
  type ProfileInput,
} from "../../lib/profile";
import { getSettings } from "../../lib/locations";

const card = "rounded-3xl bg-white p-5 shadow-sm sm:p-6";
const button =
  "inline-flex items-center justify-center rounded-full bg-[#00685f] px-6 py-3 font-semibold text-white disabled:opacity-50";
const input =
  "mt-2 w-full rounded-2xl border border-transparent bg-[#eff3fc] px-4 py-3 outline-none focus:border-teal-700";

export default function ProfileScreen({ edit = false }: { edit?: boolean }) {
  const { userId } = useSession();
  const profile = useQuery({
    queryKey: ["profile", userId],
    queryFn: ({ signal }) => getMyProfile(signal),
    retry: false,
  });
  return (
    <>
      <header className="hidden h-16 items-center border-b border-slate-100 px-5 text-sm sm:px-6 lg:flex">
        <Link href="/explore" className="text-[#00685f]">
          Discovery Map
        </Link>
        <span className="mx-3 text-slate-400">/</span>My Profile
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6 text-[#102520] sm:px-6 sm:py-8">
        {profile.isPending ? (
          <p role="status">Loading your profile…</p>
        ) : profile.isError ? (
          <div className={card}>
            <p role="alert">{authErrorMessage(profile.error)}</p>
            <button
              className={`${button} mt-4`}
              onClick={() => void profile.refetch()}
            >
              Try again
            </button>
          </div>
        ) : edit ? (
          <EditProfile profile={profile.data} userId={userId} />
        ) : (
          <ProfileDetails profile={profile.data} userId={userId} />
        )}
      </main>
    </>
  );
}

function ProfileDetails({
  profile,
  userId,
}: {
  profile: Profile | null;
  userId: string;
}) {
  const settings = useQuery({
    queryKey: ["private", userId, "locations", "settings"],
    queryFn: ({ signal }) => getSettings(signal),
    retry: false,
  });
  const name = profile?.fullName ?? "Your profile";
  return (
    <>
      <p className="mb-5 text-sm font-semibold tracking-widest text-[#00685f]">
        YOUR SPACE · YOUR IDENTITY
      </p>
      <section className="overflow-hidden rounded-3xl bg-white shadow-sm">
        <div
          className="relative h-28 overflow-hidden bg-gradient-to-r from-[#e0e8ef] via-[#dff8f2] to-[#eff3fc] sm:h-32"
          aria-hidden="true"
        >
          <div className="absolute -top-32 left-1/4 size-[30rem] rounded-full border border-teal-600/10 p-16">
            <div className="size-full rounded-full border border-dashed border-teal-600/20 p-16">
              <div className="size-full rounded-full border border-teal-600/25" />
            </div>
          </div>
          <svg
            viewBox="0 0 1000 200"
            preserveAspectRatio="none"
            className="absolute size-full"
          >
            <path
              d="M0 65 Q150 25 350 85 T700 70 T1000 60"
              fill="none"
              stroke="#79bfc0"
            />
            <path
              d="M0 135 Q150 165 350 115 T700 130 T1000 100"
              fill="none"
              stroke="#79bfc0"
              strokeDasharray="5 8"
            />
          </svg>
        </div>
        <div className="relative grid grid-cols-1 justify-items-start gap-4 px-5 pb-5 sm:px-6 xl:grid-cols-[auto_minmax(0,1fr)_auto] xl:items-center">
          <div className="-mt-8 rounded-full border-4 border-white bg-white">
            <PersonAvatar
              name={name}
              photoUrl={profile?.photoUrl ?? null}
              className="size-20 text-3xl"
            />
          </div>
          <div className="min-w-0 w-full xl:py-4">
            <h1 className="break-words text-2xl font-bold tracking-tight">
              {name}
            </h1>
            <p className="mt-1 break-words text-slate-600">
              {profile
                ? `@${profile.username}`
                : "Make yourself at home on FynD."}
            </p>
          </div>
          <div className="flex w-full flex-col items-start gap-3 sm:w-auto sm:flex-row sm:items-center xl:flex-col xl:items-end">
            {profile && (
              <span className="rounded-full bg-[#eff3fc] px-4 py-2 text-sm">
                {profile.visibility === "PUBLIC" ? "Public" : "Private"} profile
              </span>
            )}
            <Link href="/profile/edit" className={`${button} w-full sm:w-auto`}>
              {profile ? "Edit Profile" : "Set up profile"}
            </Link>
          </div>
        </div>
      </section>
      <div className="mt-6 grid gap-5 lg:grid-cols-[1.4fr_1fr]">
        <div className="space-y-5">
          <section className={card}>
            <h2 className="text-xl font-semibold">About me</h2>
            <p className="mt-4 whitespace-pre-wrap break-words text-base leading-7">
              {profile?.bio ||
                "Add a little about yourself—what you enjoy and what brings you here."}
            </p>
          </section>
          <section className={card}>
            <h2 className="text-xl font-semibold">Discovery status</h2>
            <div className="mt-5 rounded-2xl bg-[#eff3fc] p-5">
              {settings.isPending ? (
                <p>Loading settings…</p>
              ) : settings.isError ? (
                <>
                  <p role="alert">Could not load discovery settings.</p>
                  <button
                    className="mt-2 font-semibold text-[#00685f]"
                    onClick={() => void settings.refetch()}
                  >
                    Try again
                  </button>
                </>
              ) : (
                <>
                  <p className="font-semibold">
                    Nearby discovery{" "}
                    {settings.data.nearbyDiscoveryEnabled
                      ? "enabled"
                      : "disabled"}
                  </p>
                  <p className="mt-2 text-sm text-slate-600">
                    Location updates{" "}
                    {settings.data.locationUpdatesEnabled
                      ? "enabled"
                      : "disabled"}
                    . These preferences do not indicate whether you are
                    currently online.
                  </p>
                </>
              )}
            </div>
            <Link
              href="/settings"
              className="mt-5 inline-block font-semibold text-[#00685f]"
            >
              Privacy & location settings
            </Link>
          </section>
        </div>
        <section className={card}>
          <h2 className="text-xl font-semibold">Radar appearance</h2>
          <p className="mt-3 leading-6 text-slate-600">
            A preview of your profile marker. This is not a live map.
          </p>
          <div className="relative mt-4 flex h-52 flex-col items-center justify-center overflow-hidden rounded-2xl bg-[#eff3fc]">
            <div
              className="absolute size-48 rounded-full border border-teal-700/10 p-7"
              aria-hidden="true"
            >
              <div className="size-full rounded-full border border-teal-700/25 bg-teal-700/5" />
            </div>
            <span className="relative mb-4 max-w-[90%] truncate rounded-full bg-white px-4 py-2 text-sm shadow-sm">
              {name} · You
            </span>
            <PersonAvatar
              name={name}
              photoUrl={profile?.photoUrl ?? null}
              className="relative size-16 text-2xl"
            />
          </div>
          <p className="mt-5 rounded-2xl bg-[#eff3fc] p-4 text-sm leading-6">
            {profile?.visibility === "PUBLIC"
              ? "Your name, photo and bio can be seen by other users."
              : "Your name and photo can be seen by other users. Your bio stays private."}{" "}
            Profile privacy does not hide your location when nearby discovery is
            enabled.
          </p>
        </section>
      </div>
    </>
  );
}

function EditProfile({
  profile,
  userId,
}: {
  profile: Profile | null;
  userId: string;
}) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [fullName, setFullName] = useState(profile?.fullName ?? "");
  const [bio, setBio] = useState(profile?.bio ?? "");
  const [photoUrl, setPhotoUrl] = useState(profile?.photoUrl ?? "");
  const [visibility, setVisibility] = useState<ProfileInput["visibility"]>(
    profile?.visibility ?? "PRIVATE",
  );
  const save = useMutation({
    mutationFn: updateProfile,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["profile", userId] });
      void queryClient.invalidateQueries({
        queryKey: ["private", userId, "locations", "nearby"],
      });
      router.push("/profile");
    },
  });
  return (
    <>
      <Link href="/profile" className="font-medium text-[#00685f]">
        Back to My Profile
      </Link>
      <p className="mt-5 text-sm text-[#00685f]">Account & radar identity</p>
      <h1 className="mt-2 text-3xl font-bold tracking-tight">
        {profile ? "Edit Profile" : "Set up your profile"}
      </h1>
      <p className="mt-3 max-w-2xl leading-7 text-slate-600">
        Update your details and choose what other people see when they discover
        you.
      </p>
      <form
        className="mt-6 space-y-5"
        onSubmit={(event) => {
          event.preventDefault();
          if (!fullName.trim()) return;
          save.mutate({
            fullName: fullName.trim(),
            bio: bio.trim() || null,
            photoUrl: photoUrl.trim() || null,
            visibility,
          });
        }}
      >
        <fieldset
          disabled={save.isPending}
          className="min-w-0 space-y-5 disabled:opacity-70"
        >
          <section className={card}>
            <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
              <PersonAvatar
                name={fullName || "You"}
                photoUrl={photoUrl || null}
                className="size-20 text-3xl"
              />
              <div>
                <h2 className="text-xl font-semibold">Profile photo</h2>
                <p className="mt-2 text-sm text-slate-600">
                  Use a publicly accessible HTTPS image link.
                </p>
              </div>
            </div>
            <label
              className="mt-5 block text-sm font-medium"
              htmlFor="photoUrl"
            >
              Photo URL
            </label>
            <div className="flex flex-col items-start gap-2 sm:flex-row sm:items-center sm:gap-3">
              <input
                id="photoUrl"
                type="url"
                pattern="https://.*"
                title="Use an HTTPS image URL"
                maxLength={2048}
                value={photoUrl}
                onChange={(event) => setPhotoUrl(event.target.value)}
                placeholder="https://example.com/photo.jpg"
                className={`${input} min-w-0 sm:flex-1`}
              />
              <button
                type="button"
                onClick={() => setPhotoUrl("")}
                className="px-3 py-3 text-sm font-semibold text-rose-700"
              >
                Remove photo
              </button>
            </div>
            <p className="mt-2 text-sm text-slate-500">
              Photo uploads are not available yet.
            </p>
          </section>
          <section className={card}>
            <h2 className="mb-6 text-xl font-semibold">Profile information</h2>
            <div className="grid gap-6 sm:grid-cols-2">
              <label className="font-medium">
                Full name{" "}
                <span className="text-sm font-normal text-slate-500">
                  (required)
                </span>
                <input
                  required
                  pattern={".*\\S.*"}
                  title="Enter your full name"
                  maxLength={80}
                  autoComplete="name"
                  value={fullName}
                  onChange={(event) => setFullName(event.target.value)}
                  className={input}
                />
              </label>
              <div>
                <label className="font-medium" htmlFor="username">
                  Username
                </label>
                <input
                  id="username"
                  readOnly
                  value={
                    profile
                      ? `@${profile.username}`
                      : "Your signup username is unchanged"
                  }
                  className={`${input} text-slate-500`}
                />
                <p className="mt-2 text-sm text-slate-500">
                  Username cannot be edited here.
                </p>
              </div>
            </div>
            <label className="mt-7 block font-medium" htmlFor="bio">
              Bio{" "}
              <span className="float-right text-sm font-normal text-slate-500">
                {bio.length} / 500
              </span>
            </label>
            <textarea
              id="bio"
              rows={4}
              maxLength={500}
              value={bio}
              onChange={(event) => setBio(event.target.value)}
              className={`${input} resize-y`}
              placeholder="A little about you…"
            />
          </section>
          <fieldset className={card}>
            <legend className="sr-only">Profile visibility</legend>
            <h2 className="text-xl font-semibold">Profile visibility</h2>
            <p className="mt-2 text-slate-600">
              Choose what others can see on your profile.
            </p>
            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              {(["PUBLIC", "PRIVATE"] as const).map((value) => (
                <label
                  key={value}
                  className={`cursor-pointer rounded-2xl border-2 p-6 ${visibility === value ? "border-[#00685f] bg-[#e7f3f0]" : "border-transparent bg-[#eff3fc]"}`}
                >
                  <input
                    type="radio"
                    name="visibility"
                    value={value}
                    checked={visibility === value}
                    onChange={() => setVisibility(value)}
                    className="float-right size-5 accent-[#00685f]"
                  />
                  <span className="block text-lg font-semibold">
                    {value === "PUBLIC" ? "Public" : "Private"} Profile
                  </span>
                  <span className="mt-3 block text-sm leading-6 text-slate-600">
                    {value === "PUBLIC"
                      ? "Your name, photo and bio are visible to other users."
                      : "Your name and photo are visible. Your bio is hidden from other users."}
                  </span>
                </label>
              ))}
            </div>
            <p className="mt-5 text-sm text-slate-600">
              This changes profile visibility only, not location sharing.
              Changes take effect when you save.
            </p>
          </fieldset>
        </fieldset>
        {save.isError && (
          <p role="alert" className="rounded-2xl bg-rose-50 p-4 text-rose-800">
            {authErrorMessage(save.error)}
          </p>
        )}
        <div className="flex flex-col-reverse gap-3 pb-6 sm:flex-row sm:justify-end">
          <button
            type="button"
            disabled={save.isPending}
            onClick={() => router.push("/profile")}
            className="rounded-full bg-[#eaf0fa] px-6 py-3 font-semibold disabled:opacity-50"
          >
            Cancel
          </button>
          <button type="submit" disabled={save.isPending} className={button}>
            {save.isPending ? "Saving…" : "Save changes"}
          </button>
        </div>
      </form>
    </>
  );
}
