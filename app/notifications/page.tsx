import type {Metadata} from "next";
import Link from "next/link";
import {redirect} from "next/navigation";
import {getCurrentProfile} from "@/lib/profile";
import {createClient} from "@/lib/supabase/server";
import type {AppNotification} from "@/lib/notifications/shared";
import {MarkAllRead,NotificationItem,RefreshInbox} from "./NotificationControls";
import PushControls from "./PushControls";
import {pushConfigured} from "@/lib/push/server";

export const metadata:Metadata={title:"Notifications | Bilkent Comms"};
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function NotificationsPage({searchParams}:PageProps<"/notifications">){
  const profile=await getCurrentProfile();if(!profile)redirect("/login?next=/notifications");
  const params=await searchParams;
  const before=typeof params.before==="string"?params.before:null;
  const id=typeof params.id==="string"?params.id:null;
  const valid=(!before&&!id)||Boolean(before&&id&&uuid.test(id)&&/^\d{4}-\d{2}-\d{2}T/.test(before)&&Number.isFinite(Date.parse(before)));
  const client=await createClient();
  const result=valid?await client.rpc("list_notifications",{before_time:before,before_id:id}):null;
  const error=!valid?"This inbox link is invalid. Open the latest notifications below.":result?.error?"Notifications are temporarily unavailable. Please try again.":null;
  const rows=(result?.data??[]) as AppNotification[];
  const items=error?[]:rows.slice(0,30);const last=items.at(-1);
  const formatter=new Intl.DateTimeFormat("en-GB",{timeZone:"Europe/Istanbul",dateStyle:"medium",timeStyle:"short",hourCycle:"h23"});
  return <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-10 sm:px-6 sm:py-14">
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div><h1 className="text-3xl font-bold tracking-tight">Notifications</h1><p className="mt-3 text-sm leading-relaxed text-slate-500 dark:text-slate-400">Community updates, private replies, and requests that need your attention. Times are Istanbul time.</p></div>
      {!error&&items.length>0&&<MarkAllRead/>}
    </div>
    {!before&&<PushControls configured={pushConfigured()} publicKey={process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY??""}/>}
    {before&&<Link href="/notifications" className="mt-5 inline-block py-2 text-sm font-medium text-indigo-700 dark:text-indigo-300">Back to latest notifications</Link>}
    <div className="mt-7 space-y-4">
      {error?<div role="alert" className="rounded-2xl border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950 p-5 text-sm text-amber-900 dark:text-amber-200"><p>{error}</p>{valid?<RefreshInbox/>:<Link href="/notifications" className="mt-3 inline-block font-semibold underline">Latest notifications</Link>}</div>
        :items.length===0?<div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-8 text-center"><h2 className="font-semibold">{before?"No older notifications":"You're all caught up"}</h2><p className="mt-2 text-sm text-slate-500 dark:text-slate-400">New community activity and replies will appear here.</p></div>
        :items.map(item=><NotificationItem key={`${item.id}:${item.read_at??"unread"}`} item={item} dateText={`${formatter.format(new Date(item.created_at))} · Istanbul`}/>)}
    </div>
    {!error&&rows.length>30&&last&&<Link href={`/notifications?before=${encodeURIComponent(last.created_at)}&id=${last.id}`} className="mt-6 inline-block rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-5 py-3 text-sm font-medium text-indigo-700 dark:text-indigo-300">Older notifications</Link>}
  </main>;
}
