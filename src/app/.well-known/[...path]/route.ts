import { allowed, passOn } from "@/lib/api/pass-on";

/** agent 拿到一个网址以后，从这里自己找到去哪里登录。 */
const pass = passOn({
  under: "/.well-known/oauth-",
  sent: ["accept", "x-forwarded-for"],
  returned: ["content-type"],
  open: true,
  most: () => 0,
  refuse: (status) => Response.json({ error: "temporarily_unavailable" }, { status, headers: { "Retry-After": "5" } }),
});

export { allowed as OPTIONS, pass as GET };
