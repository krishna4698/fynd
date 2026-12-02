import Image from "next/image";
import Link from "next/link";

export function Brand() {
  return <Link href="/explore" aria-label="FynD home — Explore" className="inline-flex items-center gap-3 rounded-xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-teal-700">
    <span className="flex size-11 items-center justify-center rounded-full bg-[#00685f] text-white shadow-md">
      <svg width="25" height="25" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="m21 3-7 18-4-7-7-4 18-7Z" /><path d="m10 14 5-5" /></svg>
    </span>
    <span className="text-3xl font-extrabold tracking-tight">FynD<span className="mt-0.5 block text-[10px] font-semibold tracking-[0.15em] text-[#526863]">YOUR WORLD, A LITTLE CLOSER</span></span>
  </Link>;
}

export function AuthArtwork({ signup }: { signup: boolean }) {
  return <aside className="relative hidden min-h-dvh flex-col justify-center gap-4 overflow-hidden bg-[#eff4fd] px-10 py-4 lg:flex lg:w-[55%] xl:px-14">
    <div className="pointer-events-none absolute -left-32 -top-20 size-96 rounded-full bg-teal-200/25 blur-3xl" />
    <div className="pointer-events-none absolute -bottom-20 right-0 size-80 rounded-full bg-yellow-200/30 blur-3xl" />
    <div className="relative"><Brand />
      <p className="mt-6 text-sm font-bold tracking-[0.15em] text-[#00685f]">A LITTLE CLOSER. A LOT MORE CONNECTED.</p>
      <h2 className="mt-3 max-w-xl text-4xl font-extrabold leading-[1.15] tracking-[-0.045em]">{signup ? "Discover who is around you." : "Your neighbourhood. Your people."}</h2>
      <p className="mt-3 max-w-lg text-base leading-relaxed text-[#475b57]">{signup ? "Familiar streets. New faces. Find the people who make your corner of the world feel a little more connected." : "Welcome back to your local sphere. A familiar face or a new connection could be just around the corner."}</p>
    </div>
    <div role="img" aria-label="Illustration of a neighbourhood map with sample people nearby" className="relative h-[clamp(220px,32dvh,360px)] w-full shrink-0 overflow-hidden rounded-[32px] border-[10px] border-[#e8eef6] bg-[#eaf1f5] shadow-xl shadow-slate-900/10">
      <svg className="absolute inset-0 size-full" viewBox="0 0 700 500" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <path d="M520 0H700V500Q590 470 565 350T520 0" fill="#cfe7f2" />
        <path d="M55 65Q170 15 180 150T50 210Q0 170 55 65M325 375Q480 300 495 440T355 480Z" fill="#dcefe4" />
        <g fill="none" stroke="white" strokeWidth="15" strokeLinecap="round"><path d="M110 0V500M245 0V500M440 0V500M0 190H700M0 375H700M240 270H590" /></g>
        <path d="M-30 460 550-20" stroke="#fff7d5" strokeWidth="22" /><path d="M-30 460 550-20" stroke="#e9d583" strokeDasharray="7 7" fill="none" />
        <circle cx="300" cy="260" r="125" stroke="#b2d8dd" strokeDasharray="4 6" fill="none" /><circle cx="300" cy="260" r="85" stroke="#b2d8dd" fill="#b2d8dd" fillOpacity="0.08" />
        <g fill="#65858b" fontSize="10" letterSpacing="1"><text x="205" y="181">VALENCIA BLVD</text><text x="560" y="120">MISSION BASIN</text><text x="55" y="155" fill="#00685f">MISSION PARK</text></g>
      </svg>
      <span className="absolute left-3 top-3 rounded-full bg-white px-4 py-2 text-xs font-medium text-[#00685f] shadow-sm">Your neighbourhood, reimagined</span>
      <div className="absolute left-[44%] top-[47%] flex flex-col items-center">
        <span className="flex size-12 items-center justify-center rounded-full border-4 border-[#9bdfd3] bg-[#00685f] text-white shadow-lg"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Z" /><circle cx="12" cy="10" r="2" /></svg></span>
        <span className="mt-1 rounded-full bg-[#263b3b] px-3 text-xs font-bold text-white">YOU</span>
      </div>
      {[
        { name: "Maya", image: "maya", label: "240 m away", position: "left-[7%] top-[22%]" },
        { name: "Julian", image: "julian", label: "450 m away", position: "right-[7%] top-[29%]" },
        { name: "Elena", image: "elena", label: "700 m away", position: "bottom-[12%] left-[39%]" },
      ].map((person) => <div key={person.name} className={`absolute ${person.position} flex items-center gap-2 rounded-full bg-white py-1.5 pl-1.5 pr-4 shadow-md`}>
        <Image src={`/images/auth/${person.image}.jpg`} alt="" width={36} height={36} className="size-9 rounded-full object-cover" />
        <span className="text-xs font-bold">{person.name}<span className="block text-[11px] font-medium text-[#00685f]">{person.label}</span></span>
      </div>)}
      <span className="absolute bottom-3 right-3 rounded-full bg-white/90 px-3 py-1.5 text-xs text-[#526863]">Illustration · not live locations</span>
    </div>
    <p className="relative text-sm text-[#526863]">Discover at your own pace. Choose when to share your location.</p>
  </aside>;
}
