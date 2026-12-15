"use client";

import { usePwa } from "@/app/components/PwaProvider";

export default function InstallControls() {
  const {installed,available,installing,message,install}=usePwa();
  if(installed)return <p role="status" className="rounded-xl bg-emerald-50 dark:bg-emerald-950 p-4 text-sm text-emerald-800 dark:text-emerald-200">You&apos;re using the app. Open Bilkent Comms from your home screen or app launcher next time.</p>;
  return <div className="space-y-3">
    {available?<button type="button" disabled={installing} onClick={install} className="rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white disabled:opacity-50">{installing?"Opening installation...":"Install Bilkent Comms"}</button>
      :<p className="text-sm">Use the steps below if your browser doesn&apos;t show an install button. If already installed, open Bilkent Comms from your home screen or app launcher.</p>}
    {message&&<p role="status" className="text-sm text-slate-600 dark:text-slate-300">{message}</p>}
  </div>;
}
