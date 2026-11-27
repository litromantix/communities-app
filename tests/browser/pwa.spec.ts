import {expect,test} from "@playwright/test";

test("manifest and install resources are available before sign-in",async({page})=>{
  const response=await page.request.get("/manifest.webmanifest");expect(response.status()).toBe(200);
  expect(response.headers()["content-type"]).toContain("application/manifest+json");
  const manifest=await response.json();expect(manifest.display).toBe("standalone");expect(manifest.start_url).toBe("/");expect(manifest.scope).toBe("/");
  for(const icon of manifest.icons){
    const response=await page.request.get(icon.src);expect(response.status()).toBe(200);
    const png=await response.body();const size=Number(icon.sizes.split("x")[0]);expect(png.readUInt32BE(16)).toBe(size);expect(png.readUInt32BE(20)).toBe(size);
  }
  const worker=await page.request.get("/sw.js");expect(worker.status()).toBe(200);expect(worker.headers()["cache-control"]).toContain("no-store");expect(worker.headers()["service-worker-allowed"]).toBe("/");
  const offline=await page.request.get("/offline.html");expect(offline.status()).toBe(200);expect(await offline.text()).toContain("You're offline");
  await page.goto("/install");await expect(page.locator('link[rel="manifest"]')).toHaveAttribute("href","/manifest.webmanifest");
  await expect(page.getByRole("heading",{name:"Bilkent Comms, on your home screen"})).toBeVisible();
});

test("push delivery endpoint requires its secret rather than a browser login",async({page})=>{
  const response=await page.request.post("/api/push",{data:{type:"INSERT",schema:"public",table:"push_deliveries",record:{id:"10000000-0000-4000-8000-000000000001"}}});
  expect(response.status()).toBe(401);expect(response.headers()["location"]).toBeUndefined();expect(await response.json()).toEqual({error:"Unauthorized"});
});

test("the installed worker advertises push support before permission is requested",async({page})=>{
  await page.goto("/install");await page.waitForFunction(()=>Boolean(navigator.serviceWorker.controller));
  const capable=await page.evaluate(async()=>new Promise<boolean>(resolve=>{
    const channel=new MessageChannel();const timer=setTimeout(()=>resolve(false),2000);
    channel.port1.onmessage=event=>{clearTimeout(timer);channel.port1.close();resolve(event.data?.push===true);};
    navigator.serviceWorker.controller!.postMessage({type:"PUSH_CAPABILITIES"},[channel.port2]);
  }));
  expect(capable).toBe(true);
});

test("a controlled offline navigation shows the fallback without caching private pages",async({page,context})=>{
  await page.goto("/install");await page.waitForFunction(()=>Boolean(navigator.serviceWorker.controller));
  await page.goto("/privacy");
  const cached=await page.evaluate(async()=>{
    const names=await caches.keys();return Promise.all(names.map(async name=>({name,urls:(await (await caches.open(name)).keys()).map(request=>new URL(request.url).pathname)})));
  });
  expect(cached).toHaveLength(1);expect(cached[0].urls.sort()).toEqual(["/offline.html","/icons/icon-192.png","/icons/icon-512.png","/icons/maskable-512.png","/icons/apple-touch-icon.png"].sort());
  await context.setOffline(true);
  await page.goto("/communities/20000000-0000-4000-8000-000000000002");
  await expect(page.getByRole("heading",{name:"You're offline"})).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
  await context.setOffline(false);await page.getByRole("button",{name:"Try again"}).click();
  await expect(page.getByRole("heading",{name:"Welcome back"})).toBeVisible();
});

test("install prompts are user-triggered and dismissal leaves manual instructions",async({page})=>{
  await page.goto("/install");await page.waitForFunction(()=>Boolean(navigator.serviceWorker.controller));
  await page.evaluate(()=>{
    const state=window as Window & {testInstallCalls?:number};state.testInstallCalls=0;
    const event=new Event("beforeinstallprompt",{cancelable:true});
    Object.assign(event,{prompt:async()=>{state.testInstallCalls=(state.testInstallCalls??0)+1;},userChoice:Promise.resolve({outcome:"dismissed"})});
    window.dispatchEvent(event);
  });
  await page.getByRole("button",{name:"Install Bilkent Comms",exact:true}).click();
  expect(await page.evaluate(()=>(window as Window & {testInstallCalls?:number}).testInstallCalls)).toBe(1);
  await expect(page.getByRole("status")).toContainText("You can install later");
  await expect(page.getByRole("heading",{name:"iPhone or iPad"})).toBeVisible();
  await page.evaluate(()=>window.dispatchEvent(new Event("appinstalled")));
  await expect(page.getByRole("status")).toContainText("You're using the app");
});
