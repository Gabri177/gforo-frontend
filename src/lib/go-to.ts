/** 换到另一个网址。站内的只写路径：前面有代理时，网站自己不知道外面的网址是什么。 */
export const goTo = (url: string) => new Response(null, { status: 303, headers: { Location: url, "Cache-Control": "no-store" } });
