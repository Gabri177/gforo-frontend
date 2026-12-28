import { words } from "./words";

/** 命令行工具的连接都叫这个（后端 ProgramName.CLI）。那是本人打的字，不算别人代发 */
export const CLI = "gforo 命令行";

export const friendsWords = words({
  heading: "好友", intro: "互相关注就是好友，不用申请，也不用等人同意。",
  add: "加为好友", friend: "好友", became: (name: string) => `你和 ${name} 是好友了`, hello: "打个招呼", ended: (name: string) => `你和 ${name} 不再是好友了`, undo: "撤销", unfollow: "取消关注，也就不再是好友",
  waiting: "关注了你的人", waitingHint: "点一下，你们就是好友了", nowFriends: "是好友了", more: "再看一些",
  stream: "动态", all: "全部好友", find: "找好友", noMatch: (query: string) => `好友里没有“${query}”。`, since: (time: string) => `${time}成为好友`, chat: "发私信", chatWith: (name: string) => `给 ${name} 发私信`,
  online: "在线", isOnline: (name: string) => `${name}，在线`,
  posted: "发了帖子", replied: "回复了", empty: "好友最近还没有发帖或回复。", end: "只有这些了",
  noneTitle: "还没有好友", none: "看到聊得来的人，点名字打开主页，关注一下。对方也关注了你，就会出现在这里。", explore: "去逛逛帖子",
  privacy: "你来决定", friendsOnly: "只收好友的私信", friendsOnlyHint: "不是好友的人不能给你写第一条。已经在聊的不受影响，管理员也能找到你。",
  showOnline: "好友之间看得到在不在线", showOnlineHint: "打开后，好友能看到你在不在线，你也能看到打开了的好友。", saved: "改好了",
  onlyFriends: "只看好友", everyone: "全部关注", friendsEmpty: "好友还没有发过帖子。", following: "关注了哪些",
  closed: (name: string) => `${name} 只收好友的私信`, followFirst: "先关注对方。对方也关注了你，就能聊了。", waitForThem: "你已经关注了。等对方也关注你，就能聊了。", oneTap: "对方已经关注了你，点一下成为好友，马上就能聊。",
  via: (name: string) => (name === CLI ? "来自命令行" : `由 ${name} 代发`), viaUnnamed: "由程序代发", viaHint: "从终端、AI 或者自己写的程序里发的",
  notice: "和你成为好友了",
  followTopic: "关注", followingTopic: "已关注", topicFollowed: (name: string) => `关注了 #${name}，新帖在首页“关注”里`, topicUnfollowed: (name: string) => `不再关注 #${name}`,
}, {
  heading: "Friends", intro: "When two people follow each other, they are friends. No requests, no waiting.",
  add: "Add friend", friend: "Friends", became: (name: string) => `You and ${name} are friends now`, hello: "Say hi", ended: (name: string) => `You and ${name} are no longer friends`, undo: "Undo", unfollow: "Unfollow, which also ends the friendship",
  waiting: "People who follow you", waitingHint: "One tap and you're friends", nowFriends: "Friends now", more: "Show more",
  stream: "Activity", all: "All friends", find: "Find a friend", noMatch: (query: string) => `No friend matches “${query}”.`, since: (time: string) => `Friends since ${time}`, chat: "Message", chatWith: (name: string) => `Message ${name}`,
  online: "Online", isOnline: (name: string) => `${name}, online`,
  posted: "posted", replied: "replied in", empty: "Your friends haven't posted or replied lately.", end: "That's everything",
  noneTitle: "No friends yet", none: "When you like what someone writes, open their profile and follow them. Once they follow you too, they show up here.", explore: "Browse posts",
  privacy: "Your choice", friendsOnly: "Only friends can message me", friendsOnlyHint: "Other people can't send you a first message. Existing chats carry on, and moderators can still reach you.",
  showOnline: "Friends see when I'm online", showOnlineHint: "Friends can see when you're online, and you see friends who turned this on too.", saved: "Saved",
  onlyFriends: "Friends only", everyone: "Everyone I follow", friendsEmpty: "Your friends haven't posted yet.", following: "What to show",
  closed: (name: string) => `${name} only gets messages from friends`, followFirst: "Follow them first. Once they follow you too, you can chat.", waitForThem: "You follow them already. Once they follow you too, you can chat.", oneTap: "They already follow you. One tap makes you friends, and then you can chat.",
  via: (name: string) => (name === CLI ? "From the command line" : `Sent by ${name}`), viaUnnamed: "Sent by a program", viaHint: "Sent from a terminal, an AI or a program",
  notice: "and you are friends now",
  followTopic: "Follow", followingTopic: "Following", topicFollowed: (name: string) => `Following #${name}. New posts are under Following on the home page`, topicUnfollowed: (name: string) => `You no longer follow #${name}`,
});
