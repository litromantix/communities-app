"use client";

import Link from "next/link";
import {useEffect,useState} from "react";
import {getNotificationNotice} from "@/lib/notices/client";

export default function NotificationBell(){
  const [notice,setNotice]=useState<{count:number;unavailable:boolean}>({count:0,unavailable:false});
  useEffect(()=>{
    let disposed=false,pending=false,queued=false;
    async function refresh(){
      if(disposed||document.visibilityState!=="visible")return;
      if(pending){queued=true;return;}
      pending=true;
      try{const next=await getNotificationNotice();if(!disposed)setNotice(next);}
      catch{if(!disposed)setNotice(previous=>({...previous,unavailable:true}));}
      finally{pending=false;if(queued&&!disposed){queued=false;void refresh();}}
    }
    void refresh();const timer=setInterval(refresh,60000);
    window.addEventListener("focus",refresh);window.addEventListener("notifications:refresh",refresh);document.addEventListener("visibilitychange",refresh);
    return()=>{disposed=true;clearInterval(timer);window.removeEventListener("focus",refresh);window.removeEventListener("notifications:refresh",refresh);document.removeEventListener("visibilitychange",refresh);};
  },[]);
  const label=notice.unavailable?"Notifications: count unavailable":notice.count?`Notifications (${notice.count} unread)`:"Notifications";
  return <Link href="/notifications" aria-label={label} title={label} className="relative inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-indigo-700 dark:hover:text-indigo-300">
    <svg aria-hidden="true" className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path strokeLinecap="round" strokeLinejoin="round" d="M18 8a6 6 0 00-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/></svg>
    {(notice.count>0||notice.unavailable)&&<span aria-hidden="true" className={`absolute right-0 top-0 flex min-h-5 min-w-5 items-center justify-center rounded-full px-1 text-[10px] font-bold text-white ${notice.unavailable?"bg-amber-700":"bg-red-600"}`}>{notice.unavailable?"!":notice.count>99?"99+":notice.count}</span>}
  </Link>;
}
