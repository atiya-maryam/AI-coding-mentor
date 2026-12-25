"use client";

import dynamic from "next/dynamic";

// WebGL only runs in the browser; keep three.js out of every other route.
const Showcase = dynamic(() => import("@/components/robots/Showcase"), {
  ssr: false,
  loading: () => (
    <main className="rp">
      <p className="rp-loading" role="status">
        Loading 3D robots…
      </p>
    </main>
  ),
});

export default function Preview() {
  return <Showcase />;
}
