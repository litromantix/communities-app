import {authorizedPushRequest,isUuid,pushAdmin,pushConfigured} from "@/lib/push/server";
import {deliverPush} from "@/lib/push/delivery";

export const runtime="nodejs";
export const maxDuration=30;

export async function POST(request:Request){
  const json=(value:unknown,status=200)=>Response.json(value,{status,headers:{"Cache-Control":"private, no-store"}});
  if(!authorizedPushRequest(request.headers.get("authorization")))return json({error:"Unauthorized"},401);
  if(!pushConfigured())return json({error:"Push delivery is not configured"},503);
  try{
    const raw=await request.text();if(Buffer.byteLength(raw)>16384)return json({error:"Payload too large"},413);
    let body;try{body=JSON.parse(raw);}catch{return json({error:"Invalid JSON"},400);}
    let ids:string[];
    if(body?.retry===true){
      const {data,error}=await pushAdmin().rpc("pending_push_deliveries");if(error)throw new Error("Queue unavailable");
      ids=(data??[]).map((row:{id:string})=>row.id);
    }else{
      if(body?.type!=="INSERT"||body?.schema!=="public"||body?.table!=="push_deliveries"||typeof body?.record?.id!=="string"||!isUuid(body.record.id))return json({error:"Invalid delivery event"},400);
      ids=[body.record.id];
    }
    const outcomes=[];
    // Bounded concurrency fits the function duration and avoids a burst to providers.
    for(let index=0;index<ids.length;index+=5)outcomes.push(...await Promise.all(ids.slice(index,index+5).map(deliverPush)));
    return json({processed:outcomes.length,retrying:outcomes.filter(value=>value==="retry").length});
  }catch{return json({error:"Delivery temporarily unavailable"},503);}
}
