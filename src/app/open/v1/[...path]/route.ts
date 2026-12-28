import { passOn } from "@/lib/api/pass-on";

/** 给命令行工具和自动程序用的接口，文档在 /developers。 */
const pass = passOn({
  under: "/open/v1/",
  sent: ["authorization", "content-type", "idempotency-key", "accept", "x-forwarded-for"],
  returned: ["content-type", "retry-after", "www-authenticate", "idempotent-replay", "etag"],
  most: (path) => /^\/open\/v1\/(files|uploads)(\/|$)/.test(path) ? undefined : 512 * 1024,
  refuse: (status, message) => Response.json({ error: { code: ({ 503: "unavailable", 413: "too_large", 408: "too_slow" } as const)[status], message } }, { status }),
});

/** 一次请求最多装这么多，和后端 application.yml 的 multipart.max-request-size、nginx 的 client_max_body_size 一样 */
const ONE_REQUEST = 52 * 1024 * 1024;

/** 装不下的不转过去：后端不等收完就挂断，这里只会以为它连不上，叫人再试一次。 */
const post: typeof pass = async (request) => request.nextUrl.pathname === "/open/v1/files" && Number(request.headers.get("content-length") ?? 0) > ONE_REQUEST
  ? Response.json({ error: { code: "use_uploads", message: "A file this large must be uploaded in pieces" } }, { status: 413 })
  : pass(request);

export { pass as DELETE, pass as GET, post as POST, pass as PUT };
