import type { Metadata } from "next";
import InformationPage from "@/app/components/InformationPage";
import InstallControls from "./InstallControls";
import Link from "next/link";

export const metadata:Metadata={title:"Install the app | Bilkent Comms"};
export default function InstallPage() {
  return <InformationPage title="Bilkent Comms, on your home screen" description="Install the app for a shortcut to your communities and events. It opens in its own window and uses your Bilkent Comms account.">
    <section><h2>Install Bilkent Comms</h2><InstallControls/></section>
    <section><h2>iPhone or iPad</h2><p>Open this website in Safari. Tap Share, choose Add to Home Screen, and tap Add. If you see an Open as Web App option, leave it on.</p></section>
    <section><h2>Android</h2><p>Open this website in Chrome. Tap Install above when available, or open the browser menu and choose Install app or Add to Home screen. Follow the browser&apos;s instructions.</p></section>
    <section><h2>On your computer</h2><p>In Chrome or Edge, look for the install icon in the address bar or an install option in the browser menu. Availability depends on your browser.</p></section>
    <section><h2>Stay connected</h2><p>Communities, events, notes, and account actions need an internet connection. If you lose your connection, reopening a page shows an offline notice. Private community content is not saved for offline reading, and actions are not sent in the background.</p></section>
    <section><h2>App updates and notifications</h2><p>You&apos;ll be offered an update when one is ready. Finish any forms you&apos;re filling out before choosing Update app. Installing does not turn on push notifications. You can enable them for this device in <Link href="/notifications">Notifications</Link> after signing in.</p></section>
  </InformationPage>;
}
