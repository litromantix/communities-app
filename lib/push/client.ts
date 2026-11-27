// Browser helpers; no session tokens or device secrets are stored here.
export function pushApplicationKey(value:string){
  const padded=(value+"=".repeat((4-value.length%4)%4)).replace(/-/g,"+").replace(/_/g,"/");
  return Uint8Array.from(atob(padded),character=>character.charCodeAt(0));
}
export async function readyPushRegistration():Promise<ServiceWorkerRegistration>{
  let timer:ReturnType<typeof setTimeout>|undefined;
  const registration=await Promise.race([
    navigator.serviceWorker.ready,
    new Promise<never>((_,reject)=>{timer=setTimeout(()=>reject(new Error("App not ready")),8000);}),
  ]).finally(()=>clearTimeout(timer));
  if(registration.waiting||!registration.active)throw new Error("Update the app first");
  const capable=await new Promise<boolean>(resolve=>{
    const channel=new MessageChannel();
    const timeout=setTimeout(()=>{channel.port1.close();resolve(false);},1500);
    channel.port1.onmessage=event=>{clearTimeout(timeout);channel.port1.close();resolve(event.data?.push===true);};
    registration.active!.postMessage({type:"PUSH_CAPABILITIES"},[channel.port2]);
  });
  if(!capable)throw new Error("Update the app first");
  return registration;
}
