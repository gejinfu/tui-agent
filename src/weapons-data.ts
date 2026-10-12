/**
 * 和平精英武器静态数据库
 * 字段说明：
 *  - damage：单发基础伤害（命中无护甲身体的社区通用数值）
 *  - rpm：理论射速（发/分钟），栓动狙击为 "-"
 *  - mag：弹匣容量，扩容后用 / 分隔
 * 注意：游戏版本更新会调整数值，仅供参考，以游戏内实际为准。
 */

/** 武器数据结构 */
export interface Weapon {
  name: string;
  aliases: string[];
  category: string;
  ammo: string;
  damage: number;
  rpm: number | "-";
  mag: string;
  modes: string;
  source: string;
  features: string;
}

export const WEAPONS: Weapon[] = [
  // ============ 突击步枪 ============
  {
    name: "M416",
    aliases: ["m4", "m416"],
    category: "突击步枪",
    ammo: "5.56mm",
    damage: 43,
    rpm: 775,
    mag: "30/40",
    modes: "单发 / 全自动",
    source: "全地图刷新",
    features: "综合性能最均衡的步枪，可装配件多；满配后后坐力极低，中远距离都好用，新手老手皆宜。",
  },
  {
    name: "SCAR-L",
    aliases: ["scar", "scarl", "死噶"],
    category: "突击步枪",
    ammo: "5.56mm",
    damage: 43,
    rpm: 672,
    mag: "30/40",
    modes: "单发 / 全自动",
    source: "全地图刷新",
    features: "后坐力小、上手容易，比 M416 少一个枪托配件位，近战爆发略低，适合稳扎稳打。",
  },
  {
    name: "AKM",
    aliases: ["ak", "akm"],
    category: "突击步枪",
    ammo: "7.62mm",
    damage: 49,
    rpm: 600,
    mag: "30/40",
    modes: "单发 / 全自动",
    source: "全地图刷新",
    features: "单发伤害高，两枪破三级甲；但后坐力大、枪口跳动明显，适合压枪熟练的玩家打近战。",
  },
  {
    name: "M762",
    aliases: ["m762", "beryl", "762"],
    category: "突击步枪",
    ammo: "7.62mm",
    damage: 47,
    rpm: 697,
    mag: "30/40",
    modes: "单发 / 全自动",
    source: "全地图刷新",
    features: "伤害和射速都高于 AKM，DPS 顶尖；垂直后坐力极大，强烈依赖垂直握把和压枪功底。",
  },
  {
    name: "AUG",
    aliases: ["aug"],
    category: "突击步枪",
    ammo: "5.56mm",
    damage: 43,
    rpm: 698,
    mag: "30/40",
    modes: "单发 / 全自动",
    source: "空投专属",
    features: "空投步枪，自带握把、后坐力极低，中远距离点射非常稳，综合性能优于大多数地图枪。",
  },
  {
    name: "Groza",
    aliases: ["groza", "狗杂", "狗砸"],
    category: "突击步枪",
    ammo: "7.62mm",
    damage: 49,
    rpm: 750,
    mag: "30/40",
    modes: "单发 / 全自动",
    source: "空投专属",
    features: "7.62 口径 + 高射速，近战瞬间爆发极强；不能装补偿器/消焰器，远程难压，定位是近战突击。",
  },
  {
    name: "QBZ",
    aliases: ["qbz"],
    category: "突击步枪",
    ammo: "5.56mm",
    damage: 43,
    rpm: 775,
    mag: "30/40",
    modes: "单发 / 全自动",
    source: "雨林地图专属（替代 SCAR-L）",
    features: "雨林图替代 SCAR-L 的步枪，手感接近 M416，换弹略慢，雨林中近距离表现优秀。",
  },

  // ============ 冲锋枪 ============
  {
    name: "UMP45",
    aliases: ["ump45", "ump", "车王"],
    category: "冲锋枪",
    ammo: ".45ACP",
    damage: 41,
    rpm: 670,
    mag: "25/35",
    modes: "单发 / 全自动",
    source: "全地图刷新",
    features: "冲锋枪里最稳的一把，后坐力小、配件通用，落地过渡和中近距离都可靠，远距离伤害衰减明显。",
  },
  {
    name: "Vector",
    aliases: ["vector", "短剑", "维克托"],
    category: "冲锋枪",
    ammo: "9mm",
    damage: 31,
    rpm: 1200,
    mag: "19/33",
    modes: "单发 / 全自动",
    source: "全地图刷新",
    features: "射速极快、秒伤爆炸，贴脸无敌；默认弹匣仅 19 发，极度依赖扩容弹匣和激光瞄准器。",
  },
  {
    name: "Micro UZI",
    aliases: ["uzi", "乌兹", "uzl"],
    category: "冲锋枪",
    ammo: "9mm",
    damage: 26,
    rpm: 1224,
    mag: "25/35",
    modes: "单发 / 全自动",
    source: "全地图刷新",
    features: "全游戏射速最快的武器之一，腰射散布小，落地近战神器；不能装常规高倍镜，只适合贴脸。",
  },
  {
    name: "汤姆逊冲锋枪",
    aliases: ["汤姆逊", "汤姆森", "thompson", "tommy"],
    category: "冲锋枪",
    ammo: ".45ACP",
    damage: 40,
    rpm: 700,
    mag: "30/50",
    modes: "单发 / 全自动",
    source: "全地图刷新",
    features: "扩容后 50 发大容量，持续火力强、后坐力稳；不能装倍镜，定位近距离扫射和火力压制。",
  },

  // ============ 狙击枪（栓动）============
  {
    name: "Kar98K",
    aliases: ["98k", "kar98k", "98凯"],
    category: "狙击枪",
    ammo: "7.62mm",
    damage: 79,
    rpm: "-",
    mag: "5（内置弹仓）",
    modes: "栓动单发",
    source: "全地图刷新",
    features: "最经典的地图栓狙，爆头可一击秒杀二级头；依赖高倍镜，打身体需要多枪，容错率低。",
  },
  {
    name: "M24",
    aliases: ["m24"],
    category: "狙击枪",
    ammo: "7.62mm",
    damage: 84,
    rpm: "-",
    mag: "5",
    modes: "栓动单发",
    source: "全地图刷新（早期为空投武器）",
    features: "98K 的全面升级版，伤害、子弹初速、有效射程都更高，爆头同样秒二级头，打身更疼。",
  },
  {
    name: "AWM",
    aliases: ["awm", "马格南", "大狙"],
    category: "狙击枪",
    ammo: ".300 马格南",
    damage: 120,
    rpm: "-",
    mag: "5",
    modes: "栓动单发",
    source: "空投专属（子弹随枪限量供应）",
    features: "全游戏伤害天花板，爆头一枪秒杀三级头；专属马格南子弹打完无法补充，每一发都要珍惜。",
  },

  // ============ 精确射手步枪（连发狙）============
  {
    name: "SKS",
    aliases: ["sks"],
    category: "精确射手步枪",
    ammo: "7.62mm",
    damage: 53,
    rpm: "-",
    mag: "10/20",
    modes: "半自动连发",
    source: "全地图刷新",
    features: "伤害高的连狙，两枪带走二级头；配件槽多达 5 个，裸枪后坐力大，满配后中远距离很强。",
  },
  {
    name: "Mini14",
    aliases: ["mini14", "mini"],
    category: "精确射手步枪",
    ammo: "5.56mm",
    damage: 46,
    rpm: "-",
    mag: "20/30",
    modes: "半自动连发",
    source: "全地图刷新",
    features: "子弹初速极高、弹道下坠小，弹匣容量大、后坐力好控制；单发伤害偏低，适合连续点射移动目标。",
  },

  // ============ 轻机枪 ============
  {
    name: "M249",
    aliases: ["m249", "大菠萝"],
    category: "轻机枪",
    ammo: "5.56mm",
    damage: 45,
    rpm: 766,
    mag: "75/150",
    modes: "全自动",
    source: "全地图刷新（早期为空投武器）",
    features: "超大弹容量持续火力压制，趴下展开支架后几乎无后坐力；换弹极慢、机动性差，怕被近身。",
  },
  {
    name: "DP-28",
    aliases: ["dp28", "dp-28", "大盘鸡", "盘盘"],
    category: "轻机枪",
    ammo: "7.62mm",
    damage: 47,
    rpm: 550,
    mag: "47（弹盘）",
    modes: "全自动",
    source: "全地图刷新",
    features: "47 发 7.62 弹盘，趴下支架稳、单发伤害高，能当半自动连狙用；换弹非常慢，机瞄视野一般。",
  },
];

/**
 * 按名称/别名查找武器（大小写不敏感，支持模糊包含）
 */
export function findWeapon(keyword: unknown): Weapon | null {
  const k = String(keyword || "").trim().toLowerCase();
  if (!k) return null;
  // 1. 精确匹配名称或别名
  const exact = WEAPONS.find(
    (w) => w.name.toLowerCase() === k || w.aliases.some((a) => a === k)
  );
  if (exact) return exact;
  // 2. 模糊包含匹配
  return (
    WEAPONS.find(
      (w) =>
        w.name.toLowerCase().includes(k) ||
        w.aliases.some((a) => a.includes(k)) ||
        k.includes(w.name.toLowerCase())
    ) || null
  );
}
