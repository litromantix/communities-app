"use client";

import {useState,useTransition} from "react";
import {useRouter} from "next/navigation";
import {markAllNotificationsRead,setNotificationRead} from "@/app/actions/notifications";
import {notificationCopy,notificationHref,type AppNotification} from "@/lib/notifications/shared";

function refreshBell(){window.dispatchEvent(new Event("notifications:refresh"));}

export function MarkAllRead(){
  const [pending,start]=useTransition();const [error,setError]=useState<string>();
  return <div>
    <button disabled={pending} onClick={()=>start(async()=>{
      setError(undefined);
      try{const result=await markAllNotificationsRead();if(result.error)setError(result.error);else refreshBell();}
      catch{setError("Couldn't update your inbox. Please try again.");}
    })} className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-3 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-950 disabled:opacity-50">{pending?"Updating...":"Mark all as read"}</button>
    {error&&<p role="alert" className="mt-2 text-sm text-red-700 dark:text-red-300">{error}</p>}
  </div>;
}

export function NotificationItem({item,dateText}:{item:AppNotification;dateText:string}){
  const [pending,start]=useTransition();const [error,setError]=useState<string>();const router=useRouter();
  const copy=notificationCopy[item.kind];
  function act(open=false){start(async()=>{
    setError(undefined);
    try{
      const result=await setNotificationRead(item.id,open?true:!item.read_at);
      if(result.error)setError(result.error);
      else{refreshBell();if(open)router.push(notificationHref(item));}
    }catch{setError("Couldn't update this notification. Please try again.");}
  });}
  return <article className={`min-w-0 rounded-2xl border p-5 sm:p-6 ${item.read_at?"border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900":"border-indigo-200 dark:border-indigo-800 bg-indigo-50/40 dark:bg-indigo-950/40"}`}>
    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
      <p className="break-words font-medium text-indigo-700 dark:text-indigo-300">{item.community_name}</p>
      <time dateTime={item.created_at}>{dateText}</time>
    </div>
    <h2 className="mt-3 text-base font-semibold text-slate-900 dark:text-slate-50">{copy.title} {!item.read_at&&<span className="ml-2 inline-block rounded-full bg-indigo-100 dark:bg-indigo-900 px-2 py-0.5 align-middle text-xs font-medium text-indigo-700 dark:text-indigo-300">Unread</span>}</h2>
    <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">{copy.description}</p>
    <div className="mt-4 flex flex-wrap gap-2">
      <button disabled={pending} onClick={()=>act(true)} className="rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">Open</button>
      <button disabled={pending} onClick={()=>act()} className="rounded-xl px-3 py-2.5 text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50">{item.read_at?"Mark as unread":"Mark as read"}</button>
    </div>
    {error&&<p role="alert" className="mt-3 text-sm text-red-700 dark:text-red-300">{error}</p>}
  </article>;
}

export function RefreshInbox(){const router=useRouter();return <button onClick={()=>router.refresh()} className="mt-3 rounded-xl border border-amber-200 dark:border-amber-800 bg-white dark:bg-slate-900 px-4 py-2 text-sm font-medium text-amber-900 dark:text-amber-200">Refresh inbox</button>;}
