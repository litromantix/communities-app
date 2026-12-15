"use client";

import {logout} from "@/app/actions/auth";
import {useActionState} from "react";

export default function LogoutButton(){
  const [,action,pending]=useActionState(async()=>{
    // Remove the browser endpoint too. Server-side Auth session revocation is
    // independently checked by delivery, even if this best-effort step fails.
    try{if("serviceWorker" in navigator){const registration=await navigator.serviceWorker.getRegistration("/");await (await registration?.pushManager?.getSubscription())?.unsubscribe();}}catch{}
    await logout();return null;
  },null);
  return <form action={action}><button disabled={pending} className="rounded-xl px-2 py-3 text-xs font-medium text-slate-500 dark:text-slate-400 transition hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-50 disabled:opacity-50 sm:text-sm">{pending?"Logging out...":"Log out"}</button></form>;
}
