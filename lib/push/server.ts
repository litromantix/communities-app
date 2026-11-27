import "server-only";
import {createClient} from "@supabase/supabase-js";
import {ECDH,timingSafeEqual} from "node:crypto";
import {cookies} from "next/headers";
import {SESSION_COOKIE_OPTIONS} from "@/lib/supabase/session-options";

export const PUSH_DEVICE_COOKIE="bilkent-push-device";
export const isUuid=(value:string)=>/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
export type DeviceSubscription={endpoint:string;keys:{p256dh:string;auth:string}};

export function parseSubscription(value:unknown):DeviceSubscription|null{
  if(!value||typeof value!=="object")return null;
  const item=value as Partial<DeviceSubscription>;
  if(typeof item.endpoint!=="string"||item.endpoint.length>4096||!item.keys||typeof item.keys.p256dh!=="string"||typeof item.keys.auth!=="string")return null;
  try{
    const url=new URL(item.endpoint);
    const allowed=url.hostname==="fcm.googleapis.com"||url.hostname==="web.push.apple.com"||/^[a-z0-9-]+\.push\.services\.mozilla\.com$/.test(url.hostname)||/^[a-z0-9-]+\.notify\.windows\.com$/.test(url.hostname);
    if(url.protocol!=="https:"||url.port||url.username||url.password||url.hash||!allowed||url.pathname==="/")return null;
    if(!/^[A-Za-z0-9_-]{87}$/.test(item.keys.p256dh)||!/^[A-Za-z0-9_-]{22}$/.test(item.keys.auth))return null;
    const key=Buffer.from(item.keys.p256dh,"base64url");
    if(key.length!==65||key[0]!==4||Buffer.from(item.keys.auth,"base64url").length!==16)return null;
    ECDH.convertKey(key,"prime256v1");
    return{endpoint:url.href,keys:{p256dh:item.keys.p256dh,auth:item.keys.auth}};
  }catch{return null;}
}

export function pushConfigured(){
  let subject=false;
  try{const url=new URL(process.env.VAPID_SUBJECT??"");subject=(url.protocol==="mailto:"&&url.pathname.includes("@"))||(url.protocol==="https:"&&url.hostname!=="localhost");}catch{}
  return Boolean(/^[A-Za-z0-9_-]{87}$/.test(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY??"")&&/^[A-Za-z0-9_-]{43}$/.test(process.env.VAPID_PRIVATE_KEY??"")&&subject
    &&process.env.SUPABASE_SERVICE_ROLE_KEY&&process.env.NEXT_PUBLIC_SUPABASE_URL&&(process.env.PUSH_DELIVERY_SECRET?.length??0)>=32);
}
export function authorizedPushRequest(value:string|null){
  const secret=process.env.PUSH_DELIVERY_SECRET;
  if(!secret||secret.length<32||!value)return false;
  const actual=Buffer.from(value),expected=Buffer.from(`Bearer ${secret}`);
  return actual.length===expected.length&&timingSafeEqual(actual,expected);
}
export function pushAdmin(){
  if(!process.env.SUPABASE_SERVICE_ROLE_KEY||!process.env.NEXT_PUBLIC_SUPABASE_URL)throw new Error("Push delivery is not configured");
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL,process.env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
}
export async function clearCurrentPushDevice(){
  const store=await cookies();const id=store.get(PUSH_DEVICE_COOKIE)?.value;
  if(id&&isUuid(id)){
    const {error}=await pushAdmin().from("push_subscriptions").delete().eq("id",id);
    if(error)throw new Error("Couldn't remove this push device");
  }
  store.set(PUSH_DEVICE_COOKIE,"",{...SESSION_COOKIE_OPTIONS,httpOnly:true,maxAge:0});
}
