import Link from "next/link";
import { Await } from "@/components/ui/await";
import { getTreasuresToday, peekTreasure } from "@/lib/api/extras";
import { eggsWords } from "@/lib/i18n/features/eggs";
import { getDictionary, getLang } from "@/lib/i18n/server";
import { GoldenBrick } from "./golden-brick";
import { TreasureBrick } from "./treasure-brick";

type Props = { postId: number; signedIn: boolean; loginHref: string | null };

/** 今天这个帖子里要是藏着金砖，先发现的人点一下就归自己。没登录的不知道是哪个帖子，只知道还有几块。 */
export function Treasure(props: Props) {
  return <Await><Hidden {...props} /></Await>;
}

async function Hidden({ postId, signedIn, loginHref }: Props) {
  if (signedIn || !loginHref) {
    return <TreasureBrick postId={postId} peek={await peekTreasure(postId, await getDictionary())} />;
  }
  const [{ left }, lang] = await Promise.all([getTreasuresToday(), getLang()]);
  if (!left) return null;
  return (
    <p className="mt-5 text-center">
      <Link href={loginHref} data-ask="treasure" data-intent="treasure" className="inline-flex items-center gap-2 rounded-drop px-3 py-2 text-sm text-muted transition-colors hover:bg-raised hover:text-ink">
        <GoldenBrick className="h-4.5 w-auto shrink-0" /><span className="text-left">{eggsWords[lang].leftGuest(left)}</span>
      </Link>
    </p>
  );
}
