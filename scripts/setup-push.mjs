import {readFile,appendFile,chmod} from "node:fs/promises";
import {randomBytes} from "node:crypto";
import {generateVAPIDKeys} from "web-push";

const file=new URL("../.env.local",import.meta.url);
let source="";try{source=await readFile(file,"utf8");}catch(error){if(error.code!=="ENOENT")throw error;}
const values=Object.fromEntries(source.split(/\r?\n/).flatMap(line=>{
  const match=line.match(/^([A-Z_]+)=(.*)$/);return match?[[match[1],match[2].trim().replace(/^["']|["']$/g,"")]]:[];
}));
if(Boolean(values.NEXT_PUBLIC_VAPID_PUBLIC_KEY)!==Boolean(values.VAPID_PRIVATE_KEY))throw new Error("A partial VAPID key pair exists. Supply both matching keys; existing keys were not replaced.");
const additions=[];
if(!values.NEXT_PUBLIC_VAPID_PUBLIC_KEY){const keys=generateVAPIDKeys();additions.push(`NEXT_PUBLIC_VAPID_PUBLIC_KEY=${keys.publicKey}`,`VAPID_PRIVATE_KEY=${keys.privateKey}`);}
if(!values.PUSH_DELIVERY_SECRET)additions.push(`PUSH_DELIVERY_SECRET=${randomBytes(32).toString("hex")}`);
if(!Object.hasOwn(values,"VAPID_SUBJECT")){
  const subject=values.SUPPORT_EMAIL?`mailto:${values.SUPPORT_EMAIL}`:values.NEXT_PUBLIC_SITE_URL?.startsWith("https://")?new URL(values.NEXT_PUBLIC_SITE_URL).origin:"";
  additions.push(`VAPID_SUBJECT=${subject}`);
}
if(additions.length){await appendFile(file,`\n# Web Push: keep this file private and out of Git.\n${additions.join("\n")}\n`);await chmod(file,0o600);}
console.log("Push keys are saved in the ignored .env.local file. Existing keys were kept. Copy the push variables into Vercel, set VAPID_SUBJECT to your mailto contact or HTTPS domain, and add the Supabase server key there. Secret values were not printed.");
