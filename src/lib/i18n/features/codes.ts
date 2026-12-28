import { words } from "./words";

/** 各个功能自己的错误码该怎么说。通用的在 dictionaries.ts 的 codes 里。 */
export const featureCodes = words<Record<number, string>>({
    70061: "这个板块已经封存，不能再说话了",
    70062: "这个板块已经有帖子了，不能再改成匿名或取消匿名",
    70063: "引用的话在原文里找不到，可能刚被改过",
    70064: "时间胶囊最少封 10 分钟，最多 10 年",
    70065: "还埋着的胶囊太多了，等几个打开再写",
    70066: "找不到这个胶囊，可能已经打开了",
    70067: "已经结束了",
    70068: "匿名板块里不能用这个玩法",

    // —— bounty 从这里
    70100: "悬赏最少 5 块砖",
    70101: "这份悬赏已经有结果了",
    70102: "只有楼主能采纳回答",
    70103: "这条回复不能采纳，可能已经删了，或者对方的账号停用了",
    70110: "两边都要写，不能一样，每边最多 20 个字",
    70111: "你已经换过一次边了，不能再换",
    // —— bounty 到这里

    // —— prophecy 从这里
    70120: "揭晓的日子要在明天到一年之内", 70121: "自己的预言，要让别人来说", 70122: "现在还不能投，或者已经投完了",
    70123: "这一轮刚结束，看看新的一轮吧", 70124: "这一轮你已经写过一段了", 70125: "这一段已经不在了", 70126: "不能投给自己写的", 70127: "还没有人接，不能就这样完结",
    70128: "这一队刚坐满，换一队吧", 70129: "你已经在一队里了", 70130: "你们不在同一队", 70131: "已经打过卡了，不用提醒",
    // —— prophecy 到这里

    // —— town 从这里
    70150: "这一格在画布外面",
    70151: "刚画过，歇一会儿再画",
    70152: "找不到这个月的画",
    // —— town 到这里

    // —— eggs 从这里
    70170: "慢了一步，金砖已经被挖走了",
    70171: "今天已经挖到一块了，明天再来",
    70172: "这里现在没有金砖",
    70173: "还没有这一年",
    // —— eggs 到这里

    // —— friends 从这里
    70190: "对方只收好友的私信。互相关注就是好友",
    70191: "你们还不是好友",
    70192: "最多 10 个令牌，撤销不用的才能再建",
    70193: "找不到这个令牌，可能已经撤销了",
    70194: "这个令牌没有打开这一项",
    70195: "找不到这个话题",
    70196: "对方还没回复，先等等吧",
    70197: "上一次还没做完，稍等再试",
    70198: "同一个编号已经用来发过别的内容",
    70199: "没有这个接口",
    // —— friends 到这里

    // —— summary 从这里
    70230: "站长还没有打开省流总结",
    70231: "先填 API 密钥",
    70232: "这把密钥不对，或者已经停用了",
    70233: "这把密钥用不了这个模型",
    70234: "连不上 Claude，过一会儿再试",
    70235: "这个帖子不长，直接看就好",
    70236: "已经有人在总结了，等一下就好",
    70237: "这次没总结成，过一会儿再试",
    // —— summary 到这里

    // —— connect 从这里
    70240: "连上的太多了，先断开几个不用的",
    70241: "这次放得太久了，回到终端或那个程序重新来一次",
    70242: "已经点过了",
    70243: "找不到这个连接，可能已经断开了",
    70244: "这个连接已经断开了，要重新连一次",
    // —— connect 到这里

    // —— media 从这里
    70260: "先打开自动压缩",
    70261: "没有要再试的了",
    // —— media 到这里

    // —— limits 从这里
    70290: "刚才有人先改过这一页。已经换上最新的，你改的还在，看一眼再保存",
    70291: "有数字太大或者太小，改一下再保存",
    70292: "这个文件太大，要分成一块一块地传",
    // —— limits 到这里
}, {
    70061: "This board has ended, so nobody can post in it",
    70062: "This board already has posts, so its anonymity can’t change",
    70063: "The quoted words are no longer in the text",
    70064: "A capsule stays sealed for 10 minutes to 10 years",
    70065: "Too many capsules are still buried. Wait for some to open",
    70066: "Can’t find this capsule. It may have opened",
    70067: "This has already ended",
    70068: "This can’t be used on an anonymous board",

    // —— bounty 从这里
    70100: "A bounty needs at least 5 bricks",
    70101: "This bounty has already been settled",
    70102: "Only the author can pick an answer",
    70103: "This reply can’t be picked. It may be deleted, or the account is no longer active",
    70110: "Name two different sides, up to 20 characters each",
    70111: "You have already switched sides once",
    // —— bounty 到这里

    // —— prophecy 从这里
    70120: "Pick a day between tomorrow and a year from now", 70121: "This one is yours, so others decide", 70122: "Voting isn't open right now",
    70123: "This round just ended. Have a look at the new one", 70124: "You've already written a passage this round", 70125: "This passage is gone", 70126: "You can't vote for your own passage", 70127: "Nobody has added anything yet, so it can't end here",
    70128: "That team just filled up. Try another one", 70129: "You're already on a team", 70130: "You're not on the same team", 70131: "They've already checked in",
    // —— prophecy 到这里

    // —— town 从这里
    70150: "That square is off the canvas",
    70151: "You just painted. Give it a moment",
    70152: "There’s no picture for that month",
    // —— town 到这里

    // —— eggs 从这里
    70170: "Just too late. Someone already took the golden brick",
    70171: "You already found one today. Come back tomorrow",
    70172: "There’s no golden brick here now",
    70173: "That year isn’t here yet",
    // —— eggs 到这里

    // —— friends 从这里
    70190: "This person only gets messages from friends. Follow each other to become friends",
    70191: "You aren’t friends",
    70192: "10 tokens is the limit. Revoke one to create another",
    70193: "Can’t find this token. It may have been revoked",
    70194: "This token isn’t allowed to do that",
    70195: "Can’t find this topic",
    70196: "They haven’t replied yet. Give them a moment",
    70197: "The last one is still running. Try again in a moment",
    70198: "This key was already used for something else",
    70199: "There is no such endpoint",
    // —— friends 到这里

    // —— summary 从这里
    70230: "Summaries are turned off on this site",
    70231: "Enter the API key first",
    70232: "This key is wrong or no longer active",
    70233: "This key can’t use that model",
    70234: "Can’t reach Claude. Try again in a while",
    70235: "This one is short enough to just read",
    70236: "Someone is already summarizing it. One moment",
    70237: "Couldn’t summarize it this time. Try again in a while",
    // —— summary 到这里

    // —— connect 从这里
    70240: "Too many connections. Disconnect a few you don't use",
    70241: "This one waited too long. Start again from your terminal or the program",
    70242: "This was already answered",
    70243: "This connection can't be found. It may have been disconnected already",
    70244: "This connection has ended. Connect it again",
    // —— connect 到这里

    // —— media 从这里
    70260: "Turn on compression first",
    70261: "There’s nothing left to try again",
    // —— media 到这里

    // —— limits 从这里
    70290: "Someone changed this page just now. The newest numbers are loaded and your edits are still here. Take a look, then save again",
    70291: "One of the numbers is too large or too small",
    70292: "This file is too large for one request. Send it in pieces",
    // —— limits 到这里
});
