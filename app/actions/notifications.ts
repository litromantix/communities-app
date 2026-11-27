"use server";

import {revalidatePath} from "next/cache";
import {getCurrentProfile} from "@/lib/profile";
import {createClient} from "@/lib/supabase/server";
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function getNotificationNotice():Promise<{count:number;unavailable:boolean}>{
  const profile=await getCurrentProfile();if(!profile)return{count:0,unavailable:false};
  const client=await createClient();
  const {count,error}=await client.from("notifications").select("id",{count:"exact",head:true}).eq("user_id",profile.id).is("read_at",null);
  return{count:error?0:count??0,unavailable:Boolean(error)};
}

export async function setNotificationRead(id:string,read=true):Promise<{error?:string;saved?:boolean}>{
  if(!uuid.test(id)||typeof read!=="boolean")return{error:"Choose a valid notification."};
  const profile=await getCurrentProfile();if(!profile)return{error:"Please log in again."};
  const client=await createClient();
  const {data,error}=await client.from("notifications").update({read_at:read?new Date().toISOString():null})
    .eq("id",id).eq("user_id",profile.id).select("id").maybeSingle();
  if(error||!data)return{error:"This notification is no longer available. Refresh your inbox."};
  revalidatePath("/notifications");return{saved:true};
}

export async function markAllNotificationsRead():Promise<{error?:string;saved?:boolean}>{
  const profile=await getCurrentProfile();if(!profile)return{error:"Please log in again."};
  const client=await createClient();
  const {error}=await client.from("notifications").update({read_at:new Date().toISOString()}).eq("user_id",profile.id).is("read_at",null);
  if(error)return{error:"Couldn't update your notifications. Please try again."};
  revalidatePath("/notifications");return{saved:true};
}
