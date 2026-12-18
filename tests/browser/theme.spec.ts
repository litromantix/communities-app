import {test, expect} from "@playwright/test";

const key="bilkent-comms-theme";
test("dark mode follows the system without hydration errors",async({page})=>{
  await page.emulateMedia({colorScheme:"dark"});
  const errors:string[]=[];
  page.on("pageerror",error=>errors.push(error.message));
  page.on("console",message=>{if(/hydration|hydrated|didn't match/i.test(message.text()))errors.push(message.text());});
  await page.goto("/login");
  await expect(page.getByRole("navigation",{name:"Main navigation"})).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("data-theme","dark");
  await expect(page.getByRole("button",{name:"Dark mode",exact:true})).toHaveAttribute("aria-pressed","true");
  await expect(page.locator("body")).toHaveCSS("background-color","rgb(11, 17, 32)");
  expect(await page.evaluate(()=>localStorage.getItem("bilkent-comms-theme"))).toBeNull();
  await page.emulateMedia({colorScheme:"light"});
  await expect(page.locator("html")).toHaveAttribute("data-theme","light");
  await page.getByRole("button",{name:"Dark mode",exact:true}).click();
  await page.emulateMedia({colorScheme:"dark"});await page.emulateMedia({colorScheme:"light"});
  await expect(page.locator("html")).toHaveAttribute("data-theme","dark");
  expect(errors).toEqual([]);
});

test("manual choice persists across pages, reloads and a new tab",async({page,context})=>{
  await page.emulateMedia({colorScheme:"light"});await page.goto("/login");
  const toggle=page.getByRole("button",{name:"Dark mode",exact:true});
  await expect(page.getByRole("navigation",{name:"Main navigation"})).toBeVisible();
  await toggle.click();await expect(page.locator("html")).toHaveAttribute("data-theme","dark");
  expect(await page.evaluate(()=>localStorage.getItem("bilkent-comms-theme"))).toBe("dark");
  await page.getByRole("navigation",{name:"Footer",exact:true}).getByRole("link",{name:"Support & contact",exact:true}).click();
  await expect(page).toHaveURL("/support");
  await expect(page.locator("html")).toHaveAttribute("data-theme","dark");
  await page.reload();await expect(page.locator("html")).toHaveAttribute("data-theme","dark");
  const other=await context.newPage();await other.goto("/login");
  await expect(other.getByRole("navigation",{name:"Main navigation"})).toBeVisible();
  await other.getByRole("button",{name:"Dark mode",exact:true}).click();
  await expect(other.locator("html")).toHaveAttribute("data-theme","light");
  await expect(page.locator("html")).toHaveAttribute("data-theme","light");
  await other.close();
});

test("the saved theme is applied even before application JavaScript can hydrate",async({page})=>{
  await page.emulateMedia({colorScheme:"light"});
  await page.addInitScript(storageKey=>localStorage.setItem(storageKey,"dark"),key);
  await page.route("**/_next/static/**/*.js",route=>route.abort());
  await page.goto("/login",{waitUntil:"domcontentloaded"});
  await expect(page.locator("html")).toHaveAttribute("data-theme","dark");
  await expect(page.locator("body")).toHaveCSS("background-color","rgb(11, 17, 32)");
});

test("theme switching works when browser storage is blocked",async({page})=>{
  await page.emulateMedia({colorScheme:"light"});
  await page.addInitScript(()=>{
    Storage.prototype.getItem=()=>{throw new Error("Storage blocked for test");};
    Storage.prototype.setItem=()=>{throw new Error("Storage blocked for test");};
  });
  await page.goto("/login");await expect(page.getByRole("navigation",{name:"Main navigation"})).toBeVisible();
  await page.getByRole("button",{name:"Dark mode",exact:true}).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme","dark");
});

test("public pages, form fields and offline recovery keep dark surfaces and readable text",async({page,context},testInfo)=>{
  await page.addInitScript(storageKey=>localStorage.setItem(storageKey,"dark"),key);
  for(const path of ["/","/signup","/privacy","/rules","/support","/install"]){
    await page.goto(path);await expect(page.locator("h1")).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("data-theme","dark");
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
  }
  await page.goto("/signup");
  const email=page.getByLabel("Bilkent email");
  await email.fill("student@ug.bilkent.edu.tr");await email.focus();
  // Convert Tailwind's modern color notation to RGB through the browser.
  const readable=await email.evaluate(element=>{
    const pixel=(color:string)=>{const canvas=document.createElement("canvas");canvas.width=canvas.height=1;const ctx=canvas.getContext("2d")!;ctx.fillStyle=color;ctx.fillRect(0,0,1,1);return [...ctx.getImageData(0,0,1,1).data];};
    const luminance=(rgb:number[])=>rgb.slice(0,3).map(value=>{const s=value/255;return s<=0.04045?s/12.92:((s+0.055)/1.055)**2.4;}).reduce((sum,value,index)=>sum+value*[0.2126,0.7152,0.0722][index],0);
    const style=getComputedStyle(element),fg=luminance(pixel(style.color)),bg=luminance(pixel(style.backgroundColor));
    return (Math.max(fg,bg)+0.05)/(Math.min(fg,bg)+0.05)>=4.5;
  });
  expect(readable).toBe(true);
  await page.screenshot({path:testInfo.outputPath("signup-dark.png"),fullPage:true});
  await page.goto("/install");await page.waitForFunction(()=>Boolean(navigator.serviceWorker.controller));
  await context.setOffline(true);await page.goto("/courses");
  await expect(page.getByRole("heading",{name:"You're offline"})).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("data-theme","dark");
  await expect(page.locator("body")).toHaveCSS("background-color","rgb(11, 17, 32)");
  await context.setOffline(false);
});
