"use client";

import { Bebas_Neue } from "next/font/google";
import { useState } from "react";

const display = Bebas_Neue({ weight: "400", subsets: ["latin"] });

// Shown below the md breakpoint while the configurator is desktop-only.
export function MobileNotice() {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-[#e8e8ea] px-5 py-12 text-center text-neutral-950">
      <h1 className="text-[20px] font-semibold tracking-tight">Shower Configurator</h1>
      <hr className="mt-6 w-full border-t-2 border-neutral-300" />

      <div className="mt-4 grid aspect-[290/237] w-full place-items-center bg-[#2a2a2a] px-6">
        <p className={`${display.className} text-[clamp(72px,26vw,112px)] leading-[0.92] tracking-wide text-neutral-200`}>
          View on
          <br />
          desktop
        </p>
      </div>

      <p className="mt-4 text-[11px] font-semibold tracking-[0.14em] text-[#8a1c2b] uppercase">
        Mobile view under construction
      </p>
      <p className="mt-4 max-w-[300px] text-[14px] leading-[1.7]">
        The desktop version is ready. Open this on a laptop to try tiles, metals and light on the shower.
      </p>

      <p className="mt-6 text-[12px] text-neutral-500">
        Send it to yourself:{" "}
        <button
          type="button"
          onClick={copy}
          className="cursor-pointer border-b border-neutral-950 text-neutral-950"
        >
          {copied ? "Link copied" : "Copy link"}
        </button>
      </p>
    </main>
  );
}
