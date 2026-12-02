"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const items = [
  { href: "/explore", label: "Explore", path: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm4 5-2.5 5.5L8 16l2.5-5.5L16 8Z" },
  { href: "/profile", label: "Profile", path: "M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM4 21v-2a8 8 0 0 1 16 0v2H4Z" },
  { href: "/settings", label: "Settings", path: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM9 3h6l.5 3 2 1 2.5-1 3 5-2.5 2v2l2 2-3 4-2.5-1-2 1-.5 2H9l-.5-2-2-1-2.5 1-3-4 2-2v-2L0 11l3-5 2.5 1 2-1L9 3Z" },
];

export default function AppSidebar() {
  const pathname = usePathname();

  return <aside className="sticky top-0 z-40 flex h-20 shrink-0 items-center justify-between border-b border-slate-100 bg-white px-4 lg:h-dvh lg:w-24 lg:flex-col lg:justify-start lg:border-b-0 lg:border-r lg:px-2 lg:py-7">
    <Link href="/explore" aria-label="FynD home — Explore" className="flex items-center gap-2 rounded-xl text-[#00685f] focus-visible:outline-2 focus-visible:outline-offset-4 lg:flex-col lg:gap-1">
      <svg className="size-9" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
        <path d="m21 3-7 18-4-7-7-4 18-7Z" /><path d="m10 14 5-5" />
      </svg>
      <span className="text-xl font-extrabold tracking-tight">FynD</span>
    </Link>
    <nav aria-label="Main navigation" className="flex gap-1 lg:mt-12 lg:w-full lg:flex-col lg:gap-4">
      {items.map((item) => {
        const active = pathname === item.href || pathname?.startsWith(item.href + "/");
        return <Link key={item.href} href={item.href} aria-current={active ? "page" : undefined}
          className={`flex min-h-14 min-w-14 flex-col items-center justify-center gap-1 rounded-2xl px-1.5 py-2 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 lg:min-h-18 ${active ? "bg-[#00685f] text-white shadow-sm" : "text-[#526863] hover:bg-[#eff4fd] hover:text-[#00685f]"}`}>
          <svg className="size-6" viewBox="-2 0 28 26" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={item.path} /></svg>
          {item.label}
        </Link>;
      })}
    </nav>
  </aside>;
}
