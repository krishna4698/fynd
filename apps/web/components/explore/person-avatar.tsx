"use client";

import { useState } from "react";

export default function PersonAvatar({ name, photoUrl, className = "size-14" }: {
  name: string;
  photoUrl: string | null;
  className?: string;
}) {
  const [failedSource, setFailedSource] = useState<string | null>(null);
  const showPhoto = photoUrl && /^https?:\/\//i.test(photoUrl) && failedSource !== photoUrl;

  return <span className={`flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#dcf6ef] font-bold text-[#00685f] ring-2 ring-[#a3eee0] ${className}`}>
    {showPhoto
      ? <img src={photoUrl} alt="" referrerPolicy="no-referrer" className="size-full object-cover" onError={() => setFailedSource(photoUrl)} />
      : name.slice(0, 1).toUpperCase()}
  </span>;
}
