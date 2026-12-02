import Link from "next/link";

export default function ProfilePage() {
  return <main className="mx-auto max-w-2xl px-6 py-12 lg:py-20">
    <p className="text-sm font-semibold uppercase tracking-wider text-[#00685f]">Your space</p>
    <h1 className="mt-3 text-4xl font-bold tracking-tight">My profile</h1>
    <p className="mt-5 text-base leading-7 text-slate-600">Profile setup is coming next. This is where you’ll add your photo, name and bio, and choose your profile visibility.</p>
    <Link href="/explore" className="mt-7 inline-flex rounded-full bg-[#00685f] px-6 py-3 font-semibold text-white">Back to Explore</Link>
  </main>;
}
