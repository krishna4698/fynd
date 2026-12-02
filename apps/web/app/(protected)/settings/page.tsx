import Link from "next/link";

export default function SettingsPage() {
  return <main className="mx-auto max-w-2xl px-5 py-6 sm:px-6 sm:py-8">
    <p className="text-sm font-semibold uppercase tracking-wider text-[#00685f]">Make it yours</p>
    <h1 className="mt-3 text-3xl font-bold tracking-tight">Settings</h1>
    <p className="mt-5 text-base leading-7 text-slate-600">Your full settings page is coming next. For now, location and discovery controls are available under “My location & sharing” in Explore.</p>
    <Link href="/explore#location-sharing" className="mt-7 inline-flex rounded-full bg-[#00685f] px-6 py-3 font-semibold text-white">Location & sharing</Link>
  </main>;
}
