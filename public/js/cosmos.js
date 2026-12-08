// ============================================================================
// Deep Domain Module: Astronomical Math, NASA Shard Hydration, Gift Token
// Codec, and Birthday-Linked Curatorial Narrative Engine (Zero DOM Coupling)
// ============================================================================

export const DEFAULT_MSG = "愿你永远有仰望星空的自由。";
export const ALLOWED_STYLES = ["bauhaus", "blush", "polaroid", "white", "slate", "observatory"];
export const ALLOWED_WALLS = ["daylight", "gallery"];

const MONTH_NAMES_EN = [
  "", "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

const MONTH_SLUGS = [
  "", "january", "february", "march", "april", "may", "june",
  "july", "august", "september", "october", "november", "december",
];

const ERA_MILESTONES = {
  1980: "1980 年，旅行者 1 号正掠过土星环，传回人类历史上最震撼的行星近照。",
  1981: "1981 年，哥伦比亚号航天飞机首飞升空，旅行者 2 号也在同年抵达土星。",
  1982: "1982 年，人类首次迎来金星表面的彩色全景影像，深空探测迈向新的边界。",
  1983: "1983 年，先驱者 10 号越过海王星轨道，成为首个人造探测器驶出太阳系行星带。",
  1984: "1984 年，宇航员首次在太空实现无系绳自由行走，人类真正漂浮在群星之间。",
  1985: "1985 年，哈雷彗星回归在即，全球天文台正将镜头对准这颗 76 年一遇的访客。",
  1986: "1986 年，旅行者 2 号首次近距离飞掠天王星，揭开了这颗冰巨星的神秘面纱。",
  1987: "1987 年，大麦哲伦星云爆发了四百年来最亮的超新星 SN 1987A，星光照亮南天。",
  1988: "1988 年，深空巡天望远镜正绘制着最早的宇宙大尺度网状结构图。",
  1989: "1989 年，旅行者 2 号掠过深蓝色的海王星，完成了太阳系四大气态巨行星的世纪巡礼。",
  1990: "1990 年，旅行者 1 号回望地球拍下《暗淡蓝点》，同年哈勃太空望远镜升空启航。",
  1991: "1991 年，伽利略号探测器拍下首张小行星近照，人类第一次看清漂浮的星际岩石。",
  1992: "1992 年，COBE 卫星绘出宇宙微波背景涟漪，人类第一次看见婴儿时期的宇宙。",
  1993: "1993 年，宇航员在轨道上为哈勃装上“眼镜”，此后人类得以凝望百亿光年外的深空。",
  1994: "1994 年，苏梅克-列维 9 号彗星撞击木星，人类首次亲眼见证太阳系级天体碰撞。",
  1995: "1995 年，NASA 正式开启 APOD 天文每日一图档案，同年人类发现首颗类太阳系外行星。",
};

export function isValidGregorianDate(year, month, day) {
  if (!Number.isInteger(month) || !Number.isInteger(day)) return false;
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  if (year !== null && year !== undefined) {
    if (!Number.isInteger(year) || year < 1980 || year > 2026) return false;
  }
  const checkYear = year || 2024; // Leap year when year is omitted so Feb 29 stays searchable
  const dt = new Date(Date.UTC(checkYear, month - 1, day));
  return dt.getUTCFullYear() === checkYear && dt.getUTCMonth() + 1 === month && dt.getUTCDate() === day;
}

export function computeLunarPhase(year, month, day) {
  const ref = Date.UTC(2000, 0, 6, 18, 14, 0);
  const target = Date.UTC(year, month - 1, day, 12, 0, 0);
  const synodic = 29.53058867;
  const days = (target - ref) / 86400000;
  const age = ((days % synodic) + synodic) % synodic;
  const frac = age / synodic;
  const illum = Math.round(((1 - Math.cos(2 * Math.PI * frac)) / 2) * 100);

  let nameEn = "Waning Crescent", nameCn = "残月";
  if (age < 1.85 || age >= 27.68) { nameEn = "New Moon"; nameCn = "新月"; }
  else if (age < 5.54) { nameEn = "Waxing Crescent"; nameCn = "蛾眉月"; }
  else if (age < 9.23) { nameEn = "First Quarter"; nameCn = "上弦月"; }
  else if (age < 12.92) { nameEn = "Waxing Gibbous"; nameCn = "盈凸月"; }
  else if (age < 16.61) { nameEn = "Full Moon"; nameCn = "满月"; }
  else if (age < 20.30) { nameEn = "Waning Gibbous"; nameCn = "亏凸月"; }
  else if (age < 23.99) { nameEn = "Last Quarter"; nameCn = "下弦月"; }

  return {
    age: Number(age.toFixed(1)),
    fraction: Number(frac.toFixed(4)),
    illumination: illum,
    nameEn,
    nameCn,
  };
}

export function extractFilename(url) {
  if (!url) return "";
  const clean = url.split("?")[0];
  return clean.substring(clean.lastIndexOf("/") + 1);
}

export function buildDamDynamicUrl(year, month, filename, width) {
  if (!filename || !year || !month) return "";
  const mSlug = MONTH_SLUGS[month];
  if (!mSlug) return "";
  return `https://assets.science.nasa.gov/dynamicimage/assets/science/cds/apod/apod/${year}/${mSlug}/${encodeURIComponent(filename)}?w=${width}&fit=clip`;
}

export function buildDamRawUrl(year, month, filename) {
  if (!filename || !year || !month) return "";
  const mSlug = MONTH_SLUGS[month];
  if (!mSlug) return "";
  return `https://assets.science.nasa.gov/content/dam/science/cds/apod/apod/${year}/${mSlug}/${encodeURIComponent(filename)}`;
}

export function getImageCandidates(item, width = 960) {
  const hdFn = extractFilename(item.hdImageUrl || item.rawImageUrl);
  const stdFn = extractFilename(item.rawImageUrl);
  const isGif = /\.gif$/i.test(hdFn) || /\.gif$/i.test(stdFn);
  const list = [];
  if (!isGif) {
    if (hdFn) list.push(buildDamDynamicUrl(item.year, item.month, hdFn, width));
    if (stdFn && stdFn !== hdFn) list.push(buildDamDynamicUrl(item.year, item.month, stdFn, width));
  }
  if (hdFn) list.push(buildDamRawUrl(item.year, item.month, hdFn));
  if (stdFn && stdFn !== hdFn) list.push(buildDamRawUrl(item.year, item.month, stdFn));
  return list.filter(Boolean);
}

export function hydrateShardRecord(rec, exactYear = null) {
  const [dt, title, credit, url, hdDiff, exp] = rec;
  const [y, m, d] = dt.split("-").map((n) => parseInt(n, 10));
  const yy = String(y % 100).padStart(2, "0");
  const archiveId = `AP${yy}${String(m).padStart(2, "0")}${String(d).padStart(2, "0")}`;
  return {
    date: dt,
    displayDateEn: `${MONTH_NAMES_EN[m]} ${d}, ${y}`,
    displayDateCn: `${y}年${m}月${d}日`,
    year: y,
    month: m,
    day: d,
    archiveId,
    title: title || `Astronomy Picture of the Day (${dt})`,
    credit: credit || "NASA / APOD",
    explanation: exp || "",
    rawImageUrl: url,
    hdImageUrl: hdDiff || url,
    imageUrl: buildDamDynamicUrl(y, m, extractFilename(hdDiff || url), 960),
    nasaUrl: `https://apod.nasa.gov/apod/ap${yy}${String(m).padStart(2, "0")}${String(d).padStart(2, "0")}.html`,
    lunarPhase: computeLunarPhase(y, m, d),
    isExactBirthday: exactYear !== null && y === exactYear,
  };
}

export function encodeGiftToken(payload) {
  const json = JSON.stringify(payload);
  const bytes = new TextEncoder().encode(json);
  let bin = "";
  bytes.forEach((b) => { bin += String.fromCharCode(b); });
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function decodeGiftToken(token) {
  try {
    const b64 = String(token).replace(/-/g, "+").replace(/_/g, "/");
    const pad = b64.length % 4 === 0 ? "" : "=".repeat(4 - (b64.length % 4));
    const bin = atob(b64 + pad);
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch (_) {
    return null;
  }
}

export function buildCuratorialNotes(item, query, lunar, elapsedDays) {
  const text = `${item.title} ${item.explanation}`.toLowerCase();
  const bDateCn = query.year
    ? `${query.year} 年 ${query.month} 月 ${query.day} 日`
    : `${query.month} 月 ${query.day} 日`;
  const orbits = query.year ? Math.max(1, Math.floor(elapsedDays / 365.25)) : null;

  const rules = [
    {
      re: /\b(eclipse|totality|corona)\b/,
      what: `《${item.title}》定格了太阳、地球与月球精准连成一线的掩食瞬间，日冕在幽暗天幕中舒展出银白羽翼。`,
      meaning: `在亿万年的轨道运转里，太阳与月球在地球视角下竟拥有几乎完全相同的视直径——这种宇宙级的精密巧合，恰好落在与你生日同一天的天穹之上。`,
      elev: `漫长运行里的恰好交汇，正如你在 ${bDateCn} 走进人间。愿你往后的每一次相遇，都有星辰对齐般的笃定与幸运。`,
    },
    {
      re: /\b(nebula|pillars|nursery|star-forming|orion|carina|eagle|tarantula|lagoon|rosette)\b/,
      what: `《${item.title}》深入翻涌的星云腹地，尘埃与电离气体在引力牵引下正孕育着新一代恒星。`,
      meaning: `构成我们骨骼里的钙、血液里的铁，最初都曾在这样一片星云的炽热坍缩里被锻造出来；你在 ${bDateCn} 诞生于地球，恰如深空里又一颗新星点亮了自己的坐标。`,
      elev: `从物理意义上说，你与画面里的每一颗星辰都共享同一份古老星尘——生而逢星海，愿你永远炙热、自由、自有光芒。`,
    },
    {
      re: /\b(galaxy|galaxies|andromeda|whirlpool|milky way|spiral)\b/,
      what: `《${item.title}》记录下横跨数万光年的宏伟星系，数千亿颗恒星在引力旋臂中缓缓流转。`,
      meaning: `这张影像里的星光在真空中独自跋涉了数百万年，偏偏选在与你生日重合的这一天抵达地球——宏大的宇宙从不偏心，却把这一刻的亿万星河留成了你的出生证明。`,
      elev: `宇宙尺度如此辽阔，却依然记得把那一晚的光留给你。愿你新的一岁，心有星河，步履从容。`,
    },
    {
      re: /\b(aurora|northern lights|southern lights|airglow)\b/,
      what: `《${item.title}》定格了高纬夜空中倾泻而下的极光帷幕，太阳风粒子在地球磁层边缘织出流动光带。`,
      meaning: `太阳风暴掠过地球时，是磁场把它温柔地折成漫天极光——你的生日星空也在轻轻提醒：有些猛烈的撞击，终会被温柔接住，化作照亮黑夜的光。`,
      elev: `愿你往后走过的每一段路，无论晴朗或风浪，都被这样的温柔默默护佑。`,
    },
    {
      re: /\b(comet|meteor|perseid|geminid|fireball)\b/,
      what: `《${item.title}》捕捉到划过深空的彗星与流星，来自太阳系边缘的古老冰尘在阳光下拖出清澈银尾。`,
      meaning: `它们携带着太阳系诞生初期最原始的记忆，跨越数十年乃至数千年才短暂造访一次，恰似你在这一天为身边人带来的不可复制的亮光。`,
      elev: `有些光芒注定稀有，却足以在记忆里亮一辈子。生日快乐，谢谢你来到这个世界。`,
    },
    {
      re: /\b(moon|lunar|analemma|crater|mare)\b/,
      what: `《${item.title}》凝望了月面的幽静肌理与地月光影，记录下这颗陪伴地球亿万年的卫星最真实的模样。`,
      meaning: `月球始终以同一面守望地球，用恒定引力牵引着潮汐起落；你在 ${bDateCn} 睁眼看世界的那一晚，它也正安静地悬在夜空为你照明。`,
      elev: `无论人生行至哪一片山海、相隔多少时区，只要抬头，我们看到的始终是同一轮月亮。`,
    },
    {
      re: /\b(saturn|jupiter|mars|venus|pluto|neptune|uranus|mercury|planet)\b/,
      what: `《${item.title}》近距离定格了太阳系深处的行星世界，星环、云带与远方地貌在漆黑深空中清晰浮现。`,
      meaning: `人类探测器飞越数亿公里才把这颗远方世界的真实面貌带回地球——每一次生日，也是你驾驶自己的人生飞船，又平安绕太阳公转了一整圈。`,
      elev: `愿你永远保有奔赴远方的勇气与好奇，在属于自己的星际轨道里自在航行。`,
    },
    {
      re: /\b(supernova|pulsar|black hole|remnant|crab)\b/,
      what: `《${item.title}》拍下一颗大质量恒星燃尽后的壮丽遗迹，冲击波在宇宙深处绽放出如丝绸般精细的光纹。`,
      meaning: `恒星的谢幕从不是终结，它抛洒出的物质终将汇聚成新的行星与生命——宇宙用最宏大的轮回告诉我们，每一份炽热的生命都会在时间里留下回响。`,
      elev: `所有认真活过的日子都不会白费，终会汇聚成照亮你前路的星光。`,
    },
  ];

  const matched = rules.find((r) => r.re.test(text)) || {
    what: `《${item.title}》收录于 NASA 官方天文档案（${item.archiveId}），以精密深空摄影定格了这一天宇宙最真实的切片。`,
    meaning: `在浩瀚无垠的宇宙时间轴里，${bDateCn} 原本只是普通的一个刻度，但因为你的诞生，这一天的星光从此有了专属的名字与温度。`,
    elev: `宇宙从不喧哗，却把最辽阔的浪漫藏进了你来到世界的那一天。`,
  };

  let meaning = matched.meaning;
  if (query.year && ERA_MILESTONES[query.year]) {
    meaning = `${ERA_MILESTONES[query.year]} ${matched.meaning}`;
  } else if (lunar) {
    meaning = `${matched.meaning} 出生当晚夜空恰好是一轮${lunar.nameCn}（亮面 ${lunar.illumination}%）。`;
  }

  const orbitLine = orbits
    ? `从 ${bDateCn} 那一晚算起，地球已载着你绕太阳公转了 ${orbits} 圈、走过 ${elapsedDays.toLocaleString()} 个日夜。${matched.elev}`
    : matched.elev;

  return {
    what: matched.what,
    meaning,
    elevation: orbitLine,
  };
}
