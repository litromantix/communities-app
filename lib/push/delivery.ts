import "server-only";
import {sendNotification} from "web-push";
import {parseSubscription,pushAdmin} from "./server";

export async function deliverPush(id:string):Promise<"sent"|"skipped"|"retry"|"failed">{
  const client=pushAdmin();
  const {data,error}=await client.rpc("claim_push_delivery",{target:id});
  if(error)throw new Error("Couldn't claim delivery");
  const job=data?.[0];if(!job)return"skipped";
  const subscription=parseSubscription({endpoint:job.endpoint,keys:{p256dh:job.p256dh,auth:job.auth_key}});
  let outcome:"sent"|"retry"|"failed"="failed";
  if(subscription){
    try{
      await sendNotification(subscription,JSON.stringify({notificationId:job.notification_id}),{
        vapidDetails:{subject:process.env.VAPID_SUBJECT!,publicKey:process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!,privateKey:process.env.VAPID_PRIVATE_KEY!},
        TTL:3600,urgency:"normal",timeout:8000,
      });
      outcome="sent";
    }catch(error){
      const status=(error as {statusCode?:number}).statusCode;
      if(status===404||status===410){
        const deleted=await client.from("push_subscriptions").delete().eq("id",job.subscription_id);
        if(deleted.error)throw new Error("Couldn't remove expired subscription");
        return"skipped";
      }
      outcome=!status||status===429||status>=500?"retry":"failed";
    }
  }
  const finished=await client.rpc("finish_push_delivery",{target:id,token:job.claim_token,outcome});
  if(finished.error)throw new Error("Couldn't complete delivery");
  return outcome;
}
