"use server";

import {cookies} from "next/headers";
import {getCurrentProfile} from "@/lib/profile";
import {createClient} from "@/lib/supabase/server";
import {SESSION_COOKIE_OPTIONS} from "@/lib/supabase/session-options";
import {clearCurrentPushDevice,isUuid,parseSubscription,pushAdmin,pushConfigured,PUSH_DEVICE_COOKIE} from "@/lib/push/server";

export async function getPushDeviceState():Promise<{enabled:boolean;error?:string}>{
  const profile=await getCurrentProfile();if(!profile)return{enabled:false,error:"Please log in again."};
  const id=(await cookies()).get(PUSH_DEVICE_COOKIE)?.value;
  if(!id||!isUuid(id))return{enabled:false};
  try{
    const client=await createClient();const claims=await client.auth.getClaims();
    if(claims.error||!claims.data)return{enabled:false,error:"Couldn't check your device. Please try again."};
    const {data,error}=await pushAdmin().from("push_subscriptions").select("user_id,session_id").eq("id",id).maybeSingle();
    if(error)return{enabled:false,error:"Couldn't check your device. Please try again."};
    if(data&&(data.user_id!==profile.id||data.session_id!==claims.data.claims.session_id)){
      await clearCurrentPushDevice();return{enabled:false};
    }
    return{enabled:Boolean(data)};
  }catch{return{enabled:false,error:"Couldn't check your device. Please try again."};}
}

export async function enablePushDevice(value:unknown):Promise<{saved?:boolean;error?:string}>{
  if(!pushConfigured())return{error:"Phone notifications are being set up. Your inbox still works."};
  const subscription=parseSubscription(value);if(!subscription)return{error:"This browser's push subscription is not supported. Try a supported browser."};
  const profile=await getCurrentProfile();if(!profile)return{error:"Please log in again."};
  try{
    await clearCurrentPushDevice();
    const client=await createClient();
    const {data,error}=await client.rpc("register_push_device",{push_endpoint:subscription.endpoint,public_key:subscription.keys.p256dh,auth_secret:subscription.keys.auth});
    if(error||typeof data!=="string"||!isUuid(data))return{error:"Couldn't enable notifications. Try again, or remove an old device if you've reached the device limit."};
    (await cookies()).set(PUSH_DEVICE_COOKIE,data,{...SESSION_COOKIE_OPTIONS,httpOnly:true});
    return{saved:true};
  }catch{return{error:"Couldn't enable phone notifications. Please try again."};}
}

export async function disablePushDevice():Promise<{saved?:boolean;error?:string}>{
  try{await clearCurrentPushDevice();return{saved:true};}
  catch{return{error:"Couldn't disable this device. Please try again."};}
}
