import { Palette } from "lucide-react";
import type { Metadata } from "next";
import { CanvasBoard } from "@/components/town/canvas-board";
import { City } from "@/components/town/city";
import { Gallery } from "@/components/town/gallery";
import { Memories } from "@/components/town/memories";
import { Await } from "@/components/ui/await";
import { Heading } from "@/components/ui/heading";
import { getCurrentUser, requestTime } from "@/lib/api/queries";
import { getCanvas, getMyWait, getTown } from "@/lib/api/town";
import { townWords } from "@/lib/i18n/features/town";
import { getLang } from "@/lib/i18n/server";
import { can } from "@/lib/permissions";
import { monthName, withNext } from "@/lib/utils";

export async function generateMetadata(): Promise<Metadata> {
  const w = townWords[await getLang()];
  return { title: w.town, description: w.intro, alternates: { canonical: "/town" } };
}

/** 从上往下是一个故事：现在的天和镇子，这个月大家一起画的画，往年的今天。 */
export default function TownPage() {
  return (
    <main id="main" className="min-w-0 space-y-10">
      <Await fallback={<div className="panel loading h-[470px] md:h-[520px]" />}><Scene /></Await>
      <Await fallback={<div className="panel loading h-[640px]" />}><Canvas /></Await>
      <Await><Memories /></Await>
    </main>
  );
}

async function Scene() {
  const [town, now] = await Promise.all([getTown(), requestTime()]);
  return <City town={town} now={now} />;
}

async function Canvas() {
  const [lang, canvas, user, wait] = await Promise.all([getLang(), getCanvas(), getCurrentUser(), getMyWait()]);
  const w = townWords[lang];
  return (
    <CanvasBoard key={canvas.id} canvas={canvas} wait={wait} loginHref={user ? null : withNext("/login", "/town")} mayPaint={can(user, "like:post")} mayWipe={can(user, "town:canvas:wipe:any")} gallery={canvas.finished.length > 0 && <Gallery finished={canvas.finished} />}>
      <Heading id="canvas-title" icon={Palette} tone={4}>{w.canvas}</Heading>
      <p className="mt-2 text-muted">{w.canvasHint}</p>
      <p className="mt-3 font-semibold">{monthName(canvas.season, lang)}</p>
    </CanvasBoard>
  );
}
