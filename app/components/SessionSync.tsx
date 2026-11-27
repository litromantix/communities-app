"use client";

import {useEffect} from "react";
import {useRouter} from "next/navigation";
import {createClient} from "@/lib/supabase/client";

export default function SessionSync({userId}:{userId:string}){
  const router=useRouter();
  useEffect(()=>{
    const client=createClient();
    let disposed=false,pending=false;
    // The SDK handles refresh-token rotation and browser-tab coordination.
    // Session contents here never authorize access; the server still verifies it.
    const {data:{subscription}}=client.auth.onAuthStateChange((event,session)=>{
      if(disposed)return;
      if(event==="SIGNED_OUT" || (event==="SIGNED_IN" && session?.user.id!==userId))router.refresh();
    });
    async function resume(){
      if(disposed||pending||document.visibilityState!=="visible"||!navigator.onLine)return;
      pending=true;
      try{
        const {data,error}=await client.auth.getSession();
        // A different tab can clear/change cookies without a local auth event.
        if(!disposed&&!error&&(!data.session||data.session.user.id!==userId))router.refresh();
      }
      catch{/* A temporary connection failure must not become an explicit logout. */}
      finally{pending=false;}
    }
    void resume();
    window.addEventListener("focus",resume);window.addEventListener("online",resume);document.addEventListener("visibilitychange",resume);
    return()=>{disposed=true;subscription.unsubscribe();window.removeEventListener("focus",resume);window.removeEventListener("online",resume);document.removeEventListener("visibilitychange",resume);};
  },[router,userId]);
  return null;
}
