import { Mark, type Icon } from "@/components/ui/mark";

/** 后台每张卡片上面的小标题，和首页右侧栏的一样：一小滴颜色加名字。 */
export const Heading = ({ icon, tone, children }: { icon: Icon; tone?: number; children: string }) => <h2 className="flex min-w-0 items-center gap-2.5 text-lg font-bold"><Mark icon={icon} tone={tone} className="size-9" /><span className="min-w-0 wrap-anywhere">{children}</span></h2>;
