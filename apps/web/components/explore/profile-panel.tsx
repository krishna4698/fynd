"use client";

import { useEffect, useRef, useState } from "react";
import type { NearbyUser } from "../../lib/locations";
import PersonAvatar from "./person-avatar";

export default function ProfilePanel({ user, onClose }: { user: NearbyUser; onClose: () => void }) {
  const closeButton = useRef<HTMLButtonElement>(null);
  const [notice, setNotice] = useState("");
  const name = user.fullName || user.username;

  useEffect(() => {
    const previousFocus = document.activeElement;
    closeButton.current?.focus();
    return () => {
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) previousFocus.focus();
    };
  }, []);

  return <aside id="nearby-profile" aria-labelledby="profile-name" onKeyDown={(event) => {
    if (event.key === "Escape") onClose();
  }} className="fixed inset-x-3 bottom-[calc(5rem+env(safe-area-inset-bottom))] top-20 z-30 flex flex-col rounded-3xl border border-white bg-white shadow-2xl shadow-slate-900/15 lg:absolute lg:inset-x-auto lg:bottom-6 lg:right-5 lg:top-20 lg:w-[340px] xl:w-[360px]">
    <header className="flex items-center justify-between gap-3 px-6 pt-5">
      <p className="text-xs font-semibold uppercase tracking-wider text-[#60716c]">{user.visibility === "PUBLIC" ? "Public profile preview" : "Private profile preview"}</p>
      <button ref={closeButton} type="button" onClick={onClose} aria-label="Close profile" className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[#eff4fd] text-xl text-[#29443e] hover:bg-slate-200 focus-visible:outline-2 focus-visible:outline-teal-700">×</button>
    </header>
    <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-5 pt-4">
      <div className="flex flex-col items-center text-center">
        <PersonAvatar name={name} photoUrl={user.photoUrl} className="size-20 text-3xl ring-4" />
        <h2 id="profile-name" className="mt-4 break-words text-2xl font-bold tracking-tight">{name}</h2>
        <p className="break-all text-sm text-[#60716c]">@{user.username}</p>
        <p className="mt-4 rounded-full bg-[#d0faf3] px-4 py-2 text-sm font-medium text-[#005b52]">{user.distanceMeters.toLocaleString()} m from search centre</p>
      </div>
      <div className="mt-7">
        {user.visibility === "PUBLIC"
          ? <p className="whitespace-pre-wrap break-words text-base leading-7 text-[#445b54]">{user.bio || "No bio added yet."}</p>
          : <div className="rounded-2xl bg-[#eff4fd] p-4 text-sm leading-6 text-[#526863]"><p className="font-semibold">Private profile</p><p>Their bio is hidden. Only basic profile information is shared.</p></div>}
      </div>
      <div className="mt-6 rounded-2xl bg-[#f5f7fb] p-4 text-sm text-[#60716c]">
        <p className="font-medium text-[#29443e]">Last saved location</p>
        <time dateTime={user.recordedAt} className="mt-1 block">{new Date(user.recordedAt).toLocaleString()}</time>
        <p className="mt-2 text-xs">This is a saved position, not live tracking.</p>
      </div>
    </div>
    <footer className="space-y-2 border-t border-slate-100 p-4">
      <button type="button" onClick={() => setNotice("Waves are coming soon. Nothing was sent.")} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-[#e62750] px-5 font-semibold text-white hover:bg-[#cc2045] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-600"><span aria-hidden="true">✋</span> Send a Wave</button>
      <button type="button" onClick={() => setNotice("Direct messaging is coming soon. No message was sent.")} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-[#eaf0fa] px-5 font-semibold text-[#233e37] hover:bg-[#dfe7f4] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700">
        <svg className="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M4 4h16v13H8l-4 4V4Z" /></svg> Direct Ping
      </button>
      <p role="status" className="pt-1 text-center text-xs leading-5 text-[#60716c]">{notice || "Preview actions · coming soon"}</p>
    </footer>
  </aside>;
}
