import { redirect } from "next/navigation";

/** 搬到“连接”页里了，以前的链接还能用。 */
export default function TokensPage(): never {
  redirect("/connect?way=program");
}
