"use server";

import { revalidatePath } from "next/cache";
import { getCurrentProfile } from "@/lib/profile";
import { createClient } from "@/lib/supabase/server";
import type { ParticipantNote } from "@/lib/events/shared";

export type EventNoteState = {error?:string;saved?:boolean};
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function saveParticipantNote(communityId:string,eventId:string,_previous:EventNoteState,data:FormData):Promise<EventNoteState>{
  const message=String(data.get("message")??"").trim();
  if(!uuid.test(communityId)||!uuid.test(eventId)||message.length>1000) return{error:"Write a note of up to 1,000 characters."};
  const profile=await getCurrentProfile();
  if(!profile)return{error:"You're signed out. Please log in again."};
  const client=await createClient();
  const {error}=await client.rpc("save_event_note",{target_event:eventId,note:message});
  if(error)return{error:"Couldn't save your note. Check your membership and that the event is still upcoming and active."};
  revalidatePath(`/communities/${communityId}`);
  return{saved:true};
}

export async function replyToParticipantNote(communityId:string,eventId:string,participant:string,version:string,_previous:EventNoteState,data:FormData):Promise<EventNoteState>{
  const response=String(data.get("reply")??"").trim();
  if(!uuid.test(communityId)||!uuid.test(eventId)||!uuid.test(participant)||!Number.isFinite(Date.parse(version))||!response||response.length>1000)return{error:"Write a reply of 1-1,000 characters."};
  const profile=await getCurrentProfile();
  if(!profile)return{error:"You're signed out. Please log in again."};
  const client=await createClient();
  const {error}=await client.rpc("reply_to_event_note",{target_event:eventId,participant,expected_updated_at:version,response});
  if(error)return{error:"Couldn't send the reply. Refresh the notes: the message, event, or your admin access may have changed."};
  revalidatePath(`/communities/${communityId}`);
  return{saved:true};
}

export async function getParticipantNotes(communityId:string,eventId:string,after:string|null=null):Promise<{notes:ParticipantNote[];next:string|null;error?:string}>{
  const fail={notes:[],next:null,error:"Couldn't load participant notes. Check your community admin access and try again."};
  if(!uuid.test(communityId)||!uuid.test(eventId)||(after&&!uuid.test(after)))return fail;
  const profile=await getCurrentProfile();if(!profile)return fail;
  const client=await createClient();
  const allowed=await client.rpc("can_manage_community_announcements",{target:communityId});
  if(allowed.error||!allowed.data)return fail;
  let query=client.from("event_participant_notes")
    .select("user_id,message,reply,updated_at,profile:profiles!event_participant_notes_user_id_fkey(full_name)")
    .eq("community_id",communityId).eq("event_id",eventId).order("user_id").limit(51);
  if(after)query=query.gt("user_id",after);
  const {data,error}=await query.overrideTypes<ParticipantNote[],{merge:false}>();
  if(error)return fail;
  const notes=(data??[]).slice(0,50);
  return{notes,next:(data?.length??0)>50?notes[49].user_id:null};
}
