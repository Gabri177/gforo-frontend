export type Hour = "dawn" | "day" | "dusk" | "night";

/** 现在天亮着还是黑着，按看的人那里的时间 */
export const hourOf = (date: Date): Hour => {
  const hour = date.getHours() + date.getMinutes() / 60;
  return hour < 5.5 || hour >= 19 ? "night" : hour < 7.5 ? "dawn" : hour < 17 ? "day" : "dusk";
};

/** 网页一到就把天色写在最外面，不等脚本加载完，晚上打开时不会先白一下。和 hourOf 说的是同一件事。 */
export const HOUR_SCRIPT = `;(function(){var d=new Date,h=d.getHours()+d.getMinutes()/60;document.documentElement.dataset.hour=h<5.5||h>=19?"night":h<7.5?"dawn":h<17?"day":"dusk"})()`;
