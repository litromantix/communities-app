"use client";

import {useEffect,useState} from "react";
import Link from "next/link";
import {disablePushDevice,enablePushDevice,getPushDeviceState} from "@/app/actions/push";
import {pushApplicationKey,readyPushRegistration} from "@/lib/push/client";

export function PushDeviceSync(){
  useEffect(()=>{
    if(!("serviceWorker" in navigator)||!("PushManager" in window))return;
    let disposed=false;
    async function sync(){
      try{
        const registration=await navigator.serviceWorker.getRegistration("/");
        const subscription=await registration?.pushManager.getSubscription();
        if(!subscription||disposed)return;
        const state=await getPushDeviceState();
        if(!disposed&&!state.error&&!state.enabled)await subscription.unsubscribe();
      }catch{/* A temporary failure must not disable an enrolled device. */}
    }
    void sync();return()=>{disposed=true;};
  },[]);
  return null;
}

export default function PushControls({configured,publicKey}:{configured:boolean;publicKey:string}){
  const [registration,setRegistration]=useState<ServiceWorkerRegistration|null>(null);
  const [state,setState]=useState<"loading"|"ready"|"unsupported"|"install"|"update"|"error">("loading");
  const [enabled,setEnabled]=useState(false);
  const [permission,setPermission]=useState<NotificationPermission>("default");
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState("");
  useEffect(()=>{
    if(!configured)return;
    let disposed=false;
    async function prepare(){
      const ios=/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1);
      const standalone=window.matchMedia("(display-mode: standalone)").matches||Boolean((navigator as Navigator&{standalone?:boolean}).standalone);
      if(ios&&!standalone){if(!disposed)setState("install");return;}
      if(!window.isSecureContext||!("serviceWorker" in navigator)||!("PushManager" in window)||!("Notification" in window)){if(!disposed)setState("unsupported");return;}
      try{
        const device=await getPushDeviceState();
        if(disposed)return;
        if(device.error){setState("error");setMessage(device.error);return;}
        const reg=await readyPushRegistration();
        const local=await reg.pushManager.getSubscription();
        if(disposed)return;
        setRegistration(reg);setPermission(Notification.permission);setEnabled(device.enabled&&Boolean(local)&&Notification.permission==="granted");setState("ready");
        if(device.enabled&&(!local||Notification.permission!=="granted"))await disablePushDevice();
      }catch{if(!disposed){setState("update");setMessage("Update or refresh the app, then reopen notifications to finish setup.");}}
    }
    void prepare();return()=>{disposed=true;};
  },[configured]);
  async function enable(){
    if(!registration||busy)return;
    if(registration.waiting){setState("update");setMessage("Choose Update app, then reopen notification settings.");return;}
    setBusy(true);setMessage("");
    try{
      // Must be the first awaited operation after the user's tap on iOS.
      const choice=Notification.permission==="granted"?"granted":await Notification.requestPermission();
      setPermission(choice);
      if(choice!=="granted"){setMessage(choice==="denied"?"Notifications are blocked. Allow them in your browser or device settings to enable them here.":"No problem. You can enable phone notifications later.");return;}
      const previous=await registration.pushManager.getSubscription();await previous?.unsubscribe();
      const subscription=await registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:pushApplicationKey(publicKey)});
      const result=await enablePushDevice(subscription.toJSON());
      if(result.error){await subscription.unsubscribe();setEnabled(false);setMessage(result.error);}
      else{setEnabled(true);setMessage("Phone notifications enabled on this device.");}
    }catch{setEnabled(false);setMessage("Couldn't enable phone notifications. Please try again.");}
    finally{setBusy(false);}
  }
  async function disable(){
    if(busy)return;setBusy(true);setMessage("");
    try{
      const result=await disablePushDevice();
      if(result.error){setMessage(result.error);return;}
      setEnabled(false);
      try{await (await registration?.pushManager.getSubscription())?.unsubscribe();}catch{/* Removed from the server already. */}
      setMessage("Phone notifications disabled on this device. Your inbox still works.");
    }catch{setMessage("Couldn't disable notifications. Please try again.");}
    finally{setBusy(false);}
  }
  return <section aria-labelledby="phone-notifications-heading" className="mt-6 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-5 sm:p-6">
    <h2 id="phone-notifications-heading" className="font-semibold">Phone notifications</h2>
    <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">Get a short alert when a new notification arrives, even when the app is closed. Previews say you have an update; private notes and community details stay inside the app.</p>
    {!configured?<p className="mt-3 text-sm text-slate-500 dark:text-slate-400">Phone notifications are being set up. Your inbox below still works.</p>
      :state==="loading"?<p role="status" className="mt-3 text-sm text-slate-500 dark:text-slate-400">Checking this device...</p>
      :state==="install"?<p className="mt-3 text-sm text-slate-600 dark:text-slate-300">On iPhone or iPad, <Link href="/install" className="font-medium text-indigo-700 dark:text-indigo-300 underline">add the app to your Home Screen</Link> and open it from there to enable notifications.</p>
      :state==="unsupported"?<p className="mt-3 text-sm text-slate-500 dark:text-slate-400">This browser doesn&apos;t support phone notifications here. You can still use the inbox.</p>
      :state==="ready"?<div className="mt-4 space-y-2"><p className="text-sm font-medium text-slate-700 dark:text-slate-200">{enabled?"Enabled on this device":"Off on this device"}</p>
        <button disabled={busy||(!enabled&&permission==="denied")} onClick={()=>void(enabled?disable():enable())} className="rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white disabled:opacity-50">{busy?"Updating...":enabled?"Disable on this device":"Enable phone notifications"}</button>
        {permission==="denied"&&<p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">Allow notifications in your browser or device settings, then refresh this page.</p>}
      </div>:<p className="mt-3 text-sm text-amber-800 dark:text-amber-200">{message}</p>}
    {message&&state==="ready"&&<p role="status" className="mt-3 text-sm text-slate-600 dark:text-slate-300">{message}</p>}
  </section>;
}
