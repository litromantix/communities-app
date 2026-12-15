"use client";

import { createContext, useContext, useEffect, useRef, useState, useSyncExternalStore } from "react";

type InstallPrompt = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };
const PwaContext = createContext<{ installed:boolean; available:boolean; installing:boolean; message:string; install:()=>void }>({ installed:false,available:false,installing:false,message:"",install:()=>{} });

function standalone() {
  return window.matchMedia("(display-mode: standalone)").matches
    || Boolean((navigator as Navigator & { standalone?:boolean }).standalone);
}
function subscribeStandalone(notify:()=>void) {
  const media=window.matchMedia("(display-mode: standalone)");
  media.addEventListener("change",notify);
  return ()=>media.removeEventListener("change",notify);
}
export function usePwa() { return useContext(PwaContext); }

export default function PwaProvider({children}:{children:React.ReactNode}) {
  const [prompt,setPrompt]=useState<InstallPrompt|null>(null);
  const [installedHere,setInstalledHere]=useState(false);
  const [installing,setInstalling]=useState(false);
  const [message,setMessage]=useState("");
  const [update,setUpdate]=useState<ServiceWorker|null>(null);
  const [updating,setUpdating]=useState(false);
  const reloadRequested=useRef(false);
  const standaloneMode=useSyncExternalStore(subscribeStandalone,standalone,()=>false);
  useEffect(()=>{
    function ready(event:Event) { event.preventDefault();setPrompt(event as InstallPrompt); }
    function installed() { setPrompt(null);setInstalledHere(true);setMessage(""); }
    window.addEventListener("beforeinstallprompt",ready);
    window.addEventListener("appinstalled",installed);
    return ()=>{window.removeEventListener("beforeinstallprompt",ready);window.removeEventListener("appinstalled",installed);};
  },[]);
  useEffect(()=>{
    if(process.env.NODE_ENV!=="production" || !window.isSecureContext || !("serviceWorker" in navigator)) return;
    let disposed=false;
    let registration:ServiceWorkerRegistration|undefined;
    let installingWorker:ServiceWorker|null=null;
    function waiting() { if(!disposed && registration?.waiting) setUpdate(registration.waiting); }
    function changed() { if(installingWorker?.state==="installed" && navigator.serviceWorker.controller) waiting(); }
    function found() { installingWorker=registration?.installing??null;installingWorker?.addEventListener("statechange",changed); }
    function controllerChanged() { if(reloadRequested.current) window.location.reload(); }
    async function register() {
      try {
        registration=await navigator.serviceWorker.register("/sw.js",{scope:"/",updateViaCache:"none"});
        if(disposed)return;
        waiting();registration.addEventListener("updatefound",found);
        if(registration.installing)found();
      } catch { /* Browsing and manual installation remain available. */ }
    }
    navigator.serviceWorker.addEventListener("controllerchange",controllerChanged);
    if(document.readyState==="complete")void register();
    else window.addEventListener("load",register,{once:true});
    return ()=>{
      disposed=true;window.removeEventListener("load",register);
      navigator.serviceWorker.removeEventListener("controllerchange",controllerChanged);
      registration?.removeEventListener("updatefound",found);
      installingWorker?.removeEventListener("statechange",changed);
    };
  },[]);
  async function install() {
    if(!prompt || installing)return;
    setInstalling(true);setMessage("");
    try {
      await prompt.prompt();
      const choice=await prompt.userChoice;
      setMessage(choice.outcome==="accepted"?"Installation requested. Follow your browser's instructions.":"You can install later using your browser menu.");
    } catch { setMessage("Use your browser menu to install the app, or follow the steps below."); }
    finally { setPrompt(null);setInstalling(false); }
  }
  return <PwaContext.Provider value={{installed:standaloneMode||installedHere,available:Boolean(prompt),installing,message,install}}>
    {children}
    {update && <aside aria-label="App update" className="fixed inset-x-4 bottom-4 z-[70] mx-auto flex max-w-xl flex-wrap items-center justify-between gap-3 rounded-2xl border border-indigo-200 dark:border-indigo-800 bg-white dark:bg-slate-900 p-4 shadow-xl">
      <p role="status" className="text-sm text-slate-700 dark:text-slate-200">An update is ready. Finish what you&apos;re doing before reloading.</p>
      <div className="flex gap-2">
        <button disabled={updating} onClick={()=>setUpdate(null)} className="rounded-lg px-3 py-2 text-sm font-medium text-slate-600 dark:text-slate-300 disabled:opacity-50">Later</button>
        <button disabled={updating} onClick={()=>{reloadRequested.current=true;setUpdating(true);update.postMessage({type:"SKIP_WAITING"});}} className="rounded-lg bg-indigo-600 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50">{updating?"Updating...":"Update app"}</button>
      </div>
    </aside>}
  </PwaContext.Provider>;
}
