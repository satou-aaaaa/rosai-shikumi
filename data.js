// 労災のしくみの問題を作る（ブラウザと node の両方で使う）。
// 中身は、労働者災害補償保険法・同法施行規則（第8条）・労働者災害補償保険特別支給金支給規則・労働基準法（下の SRC。e-Gov 法令検索で 2026-11-17 に読んだ）に書いてあることだけ。
// 1問は、仕事中・通勤中のけがや病気の場面を見て、法律どおりの答え（労災になるか・何日目から・何%・いつまで）を選ぶ。正解したら2段目「これは、どの決まり？」を選ぶ。
// 毎年変わる金額（給付基礎日額の上限・下限・葬祭料の額など）・労働基準監督署の個別の認定は答えにしない。
// 人の名前・会社・給料は作り話。乱数 R は呼ぶ回数が毎回同じになるように使う（sort の比較の中では引かない）。
// KINDS・言い回しの並びは最後に足すだけにする（並べ替え・削除をすると過去の日の問題が変わる）。
(function (root) {
  "use strict";
  const LV = ["やさしい", "ふつう", "むずかしい"];
  const LAW = "https://laws.e-gov.go.jp/law/322AC0000000050";
  const TOKU = "https://laws.e-gov.go.jp/law/349M50002000030";
  const LSA = "https://laws.e-gov.go.jp/law/322AC0000000049";
  const RULE = "https://laws.e-gov.go.jp/law/330M50002000022";

  // 出典（画面の「なぜ」に出す）
  const SRC = {
    k7: ["労働者災害補償保険法 第7条（業務災害・通勤災害、通勤とは）", LAW],
    k122: ["労働者災害補償保険法 第12条の2の2（故意の事故）", LAW],
    k128: ["労働者災害補償保険法 第12条の8（業務災害の保険給付）", LAW],
    k13: ["労働者災害補償保険法 第13条（療養補償給付）", LAW],
    k14: ["労働者災害補償保険法 第14条（休業補償給付）", LAW],
    k42: ["労働者災害補償保険法 第42条（時効）", LAW],
    t3: ["労働者災害補償保険特別支給金支給規則 第3条（休業特別支給金）", TOKU],
    l12: ["労働基準法 第12条（平均賃金）", LSA],
    l19: ["労働基準法 第19条（解雇制限）", LSA],
    l76: ["労働基準法 第76条（休業補償）", LSA],
    r8: ["労働者災害補償保険法施行規則 第8条（日常生活上必要な行為）", RULE],
  };

  // 2段目「これは、どの決まり？」の5つ
  const GROUPS = {
    naru: { name: "労災になる？（業務・通勤）", sub: "仕事中か、通勤中か" },
    kyugyo: { name: "休んだときの補償", sub: "何日目から・何%" },
    ryoyo: { name: "治療と給付の種類", sub: "療養・年金" },
    mamori: { name: "会社の義務・解雇の制限", sub: "はじめの3日・解雇" },
    kigen: { name: "期限と、出ないとき", sub: "時効・故意" },
  };
  const GRP_WHY = {
    naru: "業務災害・通勤災害は労災保険法 第7条。通勤は、住まいと職場の間を合理的な経路と方法で動くことです。",
    kyugyo: "休業補償給付は第14条（4日目から60%）、休業特別支給金は特別支給金支給規則 第3条（4日目から20%）です。",
    ryoyo: "業務災害の給付の種類は第12条の8、治療（療養の給付）は第13条にあります。",
    mamori: "はじめの3日は会社が補償（労働基準法 第76条）。療養で休む間とその後30日は解雇できません（同 第19条）。",
    kigen: "請求できる期限は第42条（2年・5年）。わざとけがをしたときは給付されません（第12条の2の2）。",
  };

  // part:ri:begin（shared-workflows の template/parts/data/ri.js の写し。ここでは直さない。node scripts/sync-template.mjs で写す）
  const ri = (R, a, b) => a + Math.floor(R() * (b - a + 1));
  // part:ri:end
  // part:shuffle:begin（shared-workflows の template/parts/data/shuffle.js の写し。ここでは直さない。node scripts/sync-template.mjs で写す）
  function shuffle(R, a) { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = ri(R, 0, i); [b[i], b[j]] = [b[j], b[i]]; } return b; }
  // part:shuffle:end
  // part:pickN:begin（shared-workflows の template/parts/data/pickN.js の写し。ここでは直さない。node scripts/sync-template.mjs で写す）
  function pickN(R, a, n) { return shuffle(R, a).slice(0, n); }
  // part:pickN:end
  // part:wrongByRank:begin（shared-workflows の template/parts/data/wrongByRank.js の写し。ここでは直さない。node scripts/sync-template.mjs で写す）
  function wrongByRank(R, ans, pool, n) { const u = [...new Set(pool)].filter((v) => v !== ans), lo = u.filter((v) => v < ans), hi = u.filter((v) => v > ans); if (lo.length + hi.length < n) return pickN(R, u, n); const a = Math.max(0, n - hi.length), b = Math.min(n, lo.length), r = a + Math.floor(R() * (b - a + 1)); return [...pickN(R, lo, r), ...pickN(R, hi, n - r)]; }
  // part:wrongByRank:end
  // part:freshTag:begin（shared-workflows の template/parts/data/freshTag.js の写し。ここでは直さない。node scripts/sync-template.mjs で写す）
  function freshTag(tag, from) { const m = /\|(\d{4}-\d\d-\d\d):/.exec(String(tag || "")); return !m || m[1] >= from; }
  // part:freshTag:end
  const MEDIA = { naru: "仕事中？通勤中？", kyugyo: "休んだとき", ryoyo: "治療", mamori: "会社", kigen: "期限" };
  const WHO = ["Aさん", "Bさん", "Cさん", "Dさん"];
  const nOpt = (lv) => (lv === 0 ? 3 : 4);
  // 数の選び肢は、2026-12-24 以降の日と練習だけ「正解より小さい選び肢の数」をどれも同じ割合にする（正解がいつも大きさの真ん中、をなくす。過去の日の問題は変えない）
  let FRESH = false;
  const numOf = (o) => { const ms = String(o).replace(/(\d),(?=\d{3})/g, "$1").match(/-?\d+(?:\.\d+)?万?/g); return ms && ms.length === 1 ? parseFloat(ms[0]) * (ms[0].endsWith("万") ? 1e4 : 1) : NaN; };
  function choose(R, lv, ans, pool) {
    const u = [...new Set(pool)].filter((x) => x !== ans), n = nOpt(lv) - 1, byNum = new Map(u.map((x) => [numOf(x), x]));
    const wrong = FRESH && Number.isFinite(numOf(ans)) && byNum.size === u.length && !byNum.has(NaN) && byNum.size >= n && !byNum.has(numOf(ans))
      ? wrongByRank(R, numOf(ans), [...byNum.keys()], n).map((v) => byNum.get(v)) : pickN(R, u, n);
    return shuffle(R, [ans, ...wrong]);
  }
  const yen = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ",") + "円";
  const G3 = ["業務災害", "通勤災害", "どちらでもない"];
  // 場面（問題文の言い方）と、業務災害・通勤災害・どちらでもない のどれか
  const SCENE = [
    ["工場で、仕事の機械に手をはさまれた", 0], ["お店の倉庫で、仕事の荷物を運んでいて腰を痛めた", 0], ["会社の階段で、書類を運ぶ途中に転んだ", 0],
    ["家から会社へ、いつもの道を歩いて行く途中で転んだ", 1], ["会社から家へ、いつもの電車で帰る途中、駅の階段で転んだ", 1], ["家から職場へ、届け出た自転車の道で向かう途中にぶつかった", 1],
    ["休みの日に、家で料理をしていて指を切った", 2], ["休みの日に、友だちとサッカーをして足を痛めた", 2], ["仕事のあと、映画を見に寄り道し、映画館で転んだ", 2],
  ];
  const ITSU = [ // 帰り道の寄り道（第7条第3項）。答え：通勤災害 か どちらでもない
    ["帰りにスーパーで夕食の材料を買い、いつもの道にもどってから転んだ", "通勤災害"],
    ["帰りにスーパーで夕食の材料を買っている途中、店の中で転んだ", "通勤にならない"],
    ["帰りに友だちと居酒屋で2時間飲み、そのあといつもの道で転んだ", "通勤にならない"],
    ["帰りに映画を見て、そのあといつもの道にもどって転んだ", "通勤にならない"],
    ["帰りに病院で診察を受け、いつもの道にもどってから転んだ", "通勤災害"],
  ];

  const KINDS = [];
  const K = (id, lv, grp, media, name, look, key, why, src, make) => KINDS.push({ id, lv, grp, media, name, look, key, why, src, make });

  // ---- やさしい ----
  K("yokka", 0, "kyugyo", "kyugyo", "休業の補償は4日目から", "はじめの3日は労災保険からは出ません。", "休業補償給付は、休んで賃金を受けない日の4日目から出ます。",
    "休業補償給付は、業務上のけがや病気の療養で働けず、賃金を受けない日の第4日目から支給されます（第14条）。", ["k14"],
    (R, lv) => { const w = ri(R, 0, 3), s = [`${WHO[w]}は仕事中のけがで仕事を休んだ。労災保険の休業補償給付は、休んだ何日目から出る？`, "休業補償給付は、仕事を休んで賃金を受けない日の何日目から出る？"], si = ri(R, 0, 1), o = choose(R, lv, "4日目から", ["1日目から", "8日目から", "2日目から", "31日目から"]);
      return { q: s[si], opts: o, ans: "4日目から", v: `${si}.${w}:${o.join(".")}`, a: {} }; });
  K("roku", 0, "kyugyo", "kyugyo", "休業補償給付は60%", "給付基礎日額の6割です。", "休業補償給付は、1日につき給付基礎日額の60%です。",
    "休業補償給付の額は、1日につき給付基礎日額の100分の60です（第14条）。給付基礎日額は、ふつうは労働基準法の平均賃金です。", ["k14"],
    (R, lv) => { const w = ri(R, 0, 3), o = choose(R, lv, "60%", ["30%", "50%", "100%", "67%"]);
      return { q: `${WHO[w]}は仕事中のけがで休んでいる。休業補償給付は、1日につき給付基礎日額の何%？`, opts: o, ans: "60%", v: `${w}:${o.join(".")}`, a: {} }; });
  K("toku20", 0, "kyugyo", "kyugyo", "休業特別支給金は20%", "休業補償給付（60%）に上乗せされます。", "休業特別支給金は、1日につき給付基礎日額の20%です。",
    "休業特別支給金は、休んで賃金を受けない日の4日目から、1日につき給付基礎日額（休業給付基礎日額）の100分の20です（特別支給金支給規則 第3条）。", ["t3"],
    (R, lv) => { const w = ri(R, 0, 3), o = choose(R, lv, "20%", ["10%", "40%", "60%", "80%"].concat(FRESH ? ["5%"] : []));
      return { q: `${WHO[w]}は仕事中のけがで休んでいる。休業補償給付とは別に申請する休業特別支給金は、給付基礎日額の何%？`, opts: o, ans: "20%", v: `${w}:${o.join(".")}`, a: {} }; });
  K("ryoyo", 0, "ryoyo", "ryoyo", "治療は療養の給付", "仕事のけがの治療は、労災保険から給付されます。", "仕事中のけがの治療は、労災保険の療養補償給付（療養の給付）で受けます。",
    "業務災害の療養補償給付は「療養の給付」で、診察・薬・手術・入院などが給付されます（第13条）。", ["k13"],
    (R, lv) => { const w = ri(R, 0, 3), ans = "労災保険の療養の給付で受ける", o = choose(R, lv, ans, ["全部自分で払う", "会社と半分ずつ払う", "治療は給付されない", "あとで給料から引かれる"]);
      return { q: `${WHO[w]}は工場で仕事中にけがをして病院へ行った。治療はどうなる？`, opts: o, ans, v: `${w}:${o.join(".")}`, a: {} }; });
  K("tsukin", 0, "naru", "naru", "通勤中のけがは通勤災害", "住まいと職場の間の、いつもの道です。", "住まいと職場の間を、合理的な経路と方法で動く途中のけがは通勤災害です。",
    "通勤とは、就業に関し、住居と就業の場所との間を合理的な経路及び方法で往復することです。そのけがは通勤災害です（第7条）。", ["k7"],
    (R, lv) => { const k = ri(R, 3, 5), w = ri(R, 0, 3), o = choose(R, lv, "通勤災害", G3);
      return { q: `${WHO[w]}は${SCENE[k][0]}。労災保険では、どれにあたる？`, opts: o, ans: "通勤災害", v: `${k}.${w}:${o.join(".")}`, a: { k } }; });
  K("gyomu", 0, "naru", "naru", "仕事中のけがは業務災害", "仕事をしていて起きたけがです。", "仕事が原因のけが・病気は業務災害です。",
    "労働者の業務上の負傷・疾病・障害・死亡を業務災害といいます（第7条第1項第1号）。", ["k7"],
    (R, lv) => { const k = ri(R, 0, 2), w = ri(R, 0, 3), o = choose(R, lv, "業務災害", G3);
      return { q: `${WHO[w]}は${SCENE[k][0]}。労災保険では、どれにあたる？`, opts: o, ans: "業務災害", v: `${k}.${w}:${o.join(".")}`, a: { k } }; });

  // ---- ふつう ----
  K("naruWhich", 1, "naru", "naru", "業務災害・通勤災害・どちらでもない", "仕事中か、通勤の道か、それ以外か。", "仕事が原因なら業務災害、通勤の途中なら通勤災害、休みの日や寄り道の間はどちらでもありません。",
    "業務災害は業務上のけが、通勤災害は通勤によるけがです。寄り道（逸脱・中断）の間とその後は、原則として通勤ではありません（第7条）。", ["k7"],
    (R, lv) => { const k = ri(R, 0, SCENE.length - 1), w = ri(R, 0, 3), ans = G3[SCENE[k][1]], o = choose(R, lv, ans, G3.concat(["自分で入る保険だけ"]));
      return { q: `${WHO[w]}は${SCENE[k][0]}。労災保険では、どれにあたる？`, opts: o, ans, v: `${k}.${w}:${o.join(".")}`, a: { k } }; });
  K("kyugyoDays", 1, "kyugyo", "kyugyo", "補償が出る日数を数える", "休んだ日数から、はじめの3日を引きます。", "休業補償給付は4日目からなので、出る日数は休んだ日数から3日を引いた日数です。",
    "休業補償給付は、賃金を受けない日の第4日目から支給されます（第14条）。はじめの3日は待期と呼ばれます。", ["k14"],
    (R, lv) => { const n = [2, 3, 4, 5, 7, 10, 14, 20, 30][ri(R, 0, 8)], w = ri(R, 0, 3), d = Math.max(0, n - 3), ans = d + "日分", o = choose(R, lv, ans, [n, n - 1, n - 3, n - 4, n + 3, 0].filter((x) => x >= 0).map((x) => x + "日分"));
      return { q: `${WHO[w]}は仕事中のけがで、続けて${n}日休んだ（その間の賃金はない）。休業補償給付は何日分出る？`, opts: o, ans, v: `${n}.${w}:${o.join(".")}`, a: { n } }; });
  K("taiki3", 1, "mamori", "mamori", "はじめの3日は会社が補償", "労働基準法の休業補償です。", "業務上のけがのはじめの3日は労災保険から出ないので、会社が平均賃金の60%を補償します。",
    "業務上のけがで働けず賃金を受けないとき、使用者は療養中、平均賃金の100分の60の休業補償をしなければなりません（労働基準法 第76条）。労災保険から出ない最初の3日がこれにあたります。", ["l76", "k14"],
    (R, lv) => { const w = ri(R, 0, 3), ans = "会社が平均賃金の60%を補償する", o = choose(R, lv, ans, ["だれも補償しない", "労災保険から100%出る", "健康保険から出る", "会社が平均賃金の30%を補償する"]);
      return { q: `${WHO[w]}は仕事中のけがで休んだ。労災保険から出ない、はじめの3日はどうなる？`, opts: o, ans, v: `${w}:${o.join(".")}`, a: {} }; });
  K("kaiko30", 1, "mamori", "mamori", "療養中とその後30日は解雇できない", "仕事のけがで休む人を守る決まりです。", "仕事のけがで療養のため休む間と、その後30日間は、原則として解雇できません。",
    "使用者は、労働者が業務上のけが・病気の療養のために休業する期間とその後30日間は、原則として解雇してはなりません（労働基準法 第19条）。", ["l19"],
    (R, lv) => { const w = ri(R, 0, 3), ans = "休む間と、その後30日間", o = choose(R, lv, ans, ["休む間だけ", "休む間と、その後7日間", "休む間と、その後1年間", "制限はない"]);
      return { q: `${WHO[w]}は仕事中のけがで療養のため休んでいる。会社が原則として解雇できないのはいつ？`, opts: o, ans, v: `${w}:${o.join(".")}`, a: {} }; });
  K("jiko2", 1, "kigen", "kigen", "療養・休業の請求は2年", "障害・遺族は5年です。", "療養補償給付・休業補償給付を受ける権利は2年、障害補償給付・遺族補償給付は5年で時効になります。",
    "療養補償給付・休業補償給付・葬祭料などは2年、障害補償給付・遺族補償給付は5年を経過すると時効で消えます（第42条）。", ["k42"],
    (R, lv) => { const w = ri(R, 0, 3), si = ri(R, 0, 1), ans = si === 0 ? "2年" : "5年", o = choose(R, lv, ans, ["6か月", "1年", "2年", "5年", "10年"]);
      const q = si === 0 ? `${WHO[w]}は休業補償給付をまだ請求していない。請求できる時から何年で時効になる？` : `${WHO[w]}は仕事のけがで障害が残った。障害補償給付を受ける権利は、請求できる時から何年で時効になる？`;
      return { q, opts: o, ans, v: `${si}.${w}:${o.join(".")}`, a: { si } }; });
  K("heikin", 1, "kyugyo", "kyugyo", "平均賃金は3か月÷総日数", "働いた日数ではなく、暦の日数で割ります。", "平均賃金は、前の3か月に払われた賃金の合計を、その3か月の総日数で割った額です。",
    "平均賃金は、算定する日以前3か月間に支払われた賃金の総額を、その期間の総日数で割った金額です（労働基準法 第12条）。労災の給付基礎日額は、ふつうこの平均賃金です。", ["l12"],
    (R, lv) => { const m = [18, 21, 24, 27, 30][ri(R, 0, 4)], w = ri(R, 0, 3), d = m * 10000 * 3 / 90, ans = yen(d), o = choose(R, lv, ans, [yen(Math.round(m * 10000 / 20)), yen(Math.round(m * 10000 / 22)), yen(d + 1000), yen(d * 6 / 10), yen(m * 10000 * 12 / 365 | 0)]);
      return { q: `${WHO[w]}の前の3か月（1月・2月・3月、合わせて90日）の賃金は毎月${m}万円（ボーナスはない）。平均賃金はいくら？`, opts: o, ans, v: `${m}.${w}:${o.join(".")}`, a: { m } }; });
  K("kyugyoGaku", 1, "kyugyo", "kyugyo", "休業補償給付の額を計算する", "給付基礎日額×60%×（休んだ日数−3）。", "休業補償給付は、4日目から1日につき給付基礎日額の60%です。",
    "休業補償給付は、第4日目から、1日につき給付基礎日額の100分の60です（第14条）。", ["k14"],
    (R, lv) => { const g = ri(R, 12, 24) * 500, n = [5, 6, 8, 10, 13][ri(R, 0, 4)], w = ri(R, 0, 3), ans = yen(g * 6 / 10 * (n - 3)), o = choose(R, lv, ans, [yen(g * 6 / 10 * n), yen(g * 8 / 10 * (n - 3)), yen(g * (n - 3)), yen(g * 6 / 10 * (n - 1)), yen(g / 2 * (n - 3))]);
      return { q: `${WHO[w]}の給付基礎日額は${yen(g)}。仕事中のけがで続けて${n}日休んだ。休業補償給付は合わせていくら？`, opts: o, ans, v: `${g}.${n}.${w}:${o.join(".")}`, a: { g, n } }; });
  K("shobyo", 1, "ryoyo", "ryoyo", "1年6か月たっても治らないとき", "傷病補償年金に変わることがあります。", "療養を始めて1年6か月たっても治らず、傷病等級にあたるときは、傷病補償年金が出ます。",
    "療養開始後1年6か月を経過した日に、治っておらず、障害の程度が傷病等級に該当するときは、傷病補償年金を支給します（第12条の8第3項）。", ["k128"],
    (R, lv) => { const w = ri(R, 0, 3), ans = "1年6か月", o = choose(R, lv, ans, ["3か月", "6か月", "1年", "1年6か月", "3年"]);
      return { q: `${WHO[w]}は仕事のけがの療養が長引いている。治らず傷病等級にあたるとき、傷病補償年金を考えるのは療養を始めてどれだけたった日？`, opts: o, ans, v: `${w}:${o.join(".")}`, a: {} }; });
  K("tokuYokka", 1, "kyugyo", "kyugyo", "休業特別支給金も4日目から", "休業補償給付と同じ日から出ます。", "休業特別支給金も、賃金を受けない日の4日目から出ます。",
    "休業特別支給金は、療養のため働けず賃金を受けない日の第4日目から支給されます（特別支給金支給規則 第3条）。", ["t3"],
    (R, lv) => { const w = ri(R, 0, 3), ans = "4日目から", o = choose(R, lv, ans, ["1日目から", "2日目から", "4日目から", "8日目から", "31日目から"].concat(FRESH ? ["3日目から", "15日目から"] : []));
      return { q: `${WHO[w]}は通勤中のけがで休んだ。休業特別支給金は、休んだ何日目から出る？`, opts: o, ans, v: `${w}:${o.join(".")}`, a: {} }; });

  // ---- むずかしい ----
  K("gaku80", 2, "kyugyo", "kyugyo", "給付と特別支給金で1日80%", "60%と20%を足します。", "休業補償給付（60%）と休業特別支給金（20%）で、1日に給付基礎日額の80%です。",
    "休業補償給付は給付基礎日額の100分の60（第14条）、休業特別支給金は100分の20（特別支給金支給規則 第3条）。どちらも4日目からです。", ["k14", "t3"],
    (R, lv) => { const g = ri(R, 12, 24) * 500, n = [4, 5, 7, 10][ri(R, 0, 3)], w = ri(R, 0, 3), ans = yen(g * 8 / 10 * (n - 3)), o = choose(R, lv, ans, [yen(g * 8 / 10 * n), yen(g * 6 / 10 * (n - 3)), yen(g * (n - 3)), yen(g * 2 / 10 * (n - 3)), yen(g * 8 / 10 * (n - 1))]);
      return { q: `${WHO[w]}の給付基礎日額は${yen(g)}。仕事中のけがで続けて${n}日休んだ。休業補償給付と休業特別支給金を合わせるといくら？`, opts: o, ans, v: `${g}.${n}.${w}:${o.join(".")}`, a: { g, n } }; });
  K("itsudatsu", 2, "naru", "naru", "帰りの寄り道と通勤", "日用品の買い物などは、元の道にもどれば通勤です。", "寄り道の間とその後は通勤ではありません。ただし日用品の買い物などやむを得ない最小限のものは、元の道にもどった後は通勤です。",
    "通勤の経路をそれたり中断したりした間とその後は通勤ではありません。ただし、日常生活上必要な行為（省令で決まる日用品の購入・病院での診察など）をやむを得ず最小限で行うときは、その間を除き通勤です（第7条第3項・施行規則第8条）。", ["k7", "r8"],
    (R, lv) => { const k = ri(R, 0, ITSU.length - 1), w = ri(R, 0, 3), ans = ITSU[k][1], o = choose(R, lv, ans, ["通勤災害", "通勤にならない", "業務災害", "寄り道の時間で決まる"]);
      return { q: `${WHO[w]}は会社から${ITSU[k][0]}。このけがは？`, opts: o, ans, v: `${k}.${w}:${o.join(".")}`, a: { k } }; });
  K("koi", 2, "kigen", "kigen", "わざとのけがには給付されない", "故意に起こした事故です。", "わざと（故意に）けがや事故を起こしたときは、保険給付は行われません。",
    "労働者が故意にけがや、その直接の原因となった事故を起こしたときは、政府は保険給付を行いません（第12条の2の2第1項）。", ["k122"],
    (R, lv) => { const w = ri(R, 0, 3), ans = "保険給付は行われない", o = choose(R, lv, ans, ["ふつうどおり給付される", "半分だけ給付される", "会社が全部払う", "通勤災害になる"]);
      return { q: `${WHO[w]}は仕事を休みたくて、わざと自分の手をけがした。労災保険はどうなる？`, opts: o, ans, v: `${w}:${o.join(".")}`, a: {} }; });
  K("kaikoAfter", 2, "mamori", "mamori", "仕事にもどってから何日？", "療養で休む間と、その後30日が制限です。", "解雇が制限されるのは、療養で休む間と、その後30日間です。",
    "業務上のけがの療養のために休業する期間とその後30日間は、原則として解雇してはなりません（労働基準法 第19条）。31日目からは、この条の制限はかかりません。", ["l19"],
    (R, lv) => { const d = [5, 10, 20, 29, 31, 45, 60, 90][ri(R, 0, 7)], w = ri(R, 0, 3), A = "この期間は解雇できない", B = "第19条の制限は終わっている", ans = d <= 30 ? A : B, o = choose(R, lv, ans, [A, B, "いつでも解雇できる", "1年間は解雇できない"]);
      return { q: `${WHO[w]}は仕事中のけがの療養で休み、仕事にもどってから${d}日目。会社は解雇できる？（打切補償・天災などの例外はない）`, opts: o, ans, v: `${d}.${w}:${o.join(".")}`, a: { d } }; });
  K("jikoWhich", 2, "kigen", "kigen", "2年の給付・5年の給付", "年金のように長く続く給付は5年です。", "療養・休業・葬祭料・介護は2年、障害・遺族は5年で時効になります。",
    "療養補償給付・休業補償給付・葬祭料・介護補償給付などは2年、障害補償給付・遺族補償給付は5年で時効により消えます（第42条）。", ["k42"],
    (R, lv) => { const S = [["療養補償給付", "2年"], ["休業補償給付", "2年"], ["葬祭料", "2年"], ["介護補償給付", "2年"], ["障害補償給付", "5年"], ["遺族補償給付", "5年"]], k = ri(R, 0, 5), w = ri(R, 0, 3), ans = S[k][1], o = choose(R, lv, ans, ["6か月", "1年", "2年", "3年", "5年"]);
      return { q: `労災保険の「${S[k][0]}」を受ける権利は、請求できる時から何年で時効になる？`, opts: o, ans, v: `${k}.${w}:${o.join(".")}`, a: { k } }; });
  K("heikinB", 2, "kyugyo", "kyugyo", "平均賃金：ボーナスは入れない", "3か月をこえる期間ごとの賃金は除きます。", "平均賃金の賃金の総額には、ボーナスなど3か月をこえる期間ごとに払われる賃金は入れません。",
    "平均賃金の賃金の総額には、臨時に支払われた賃金と、3か月を超える期間ごとに支払われる賃金は算入しません（労働基準法 第12条第4項）。", ["l12"],
    (R, lv) => { const d = ri(R, 60, 110) * 100, tot = d * 90, base = Math.round(tot / 3 / 1000) * 1000, ms = [base + ri(R, -15, 15) * 1000, base + ri(R, -15, 15) * 1000];
      ms.push(tot - ms[0] - ms[1]);
      const bo = ri(R, 2, 6) * 100000, w = ri(R, 0, 3), ans = yen(d), o = choose(R, lv, ans, [yen(Math.round((tot + bo) / 90)), yen(Math.round(tot / 60)), yen(d - 500), yen(d + 500), yen(Math.round(tot / 92))]);
      return { q: `${WHO[w]}の前の3か月（1月〜3月、90日）の賃金は ${ms.map((x) => (x / 10000) + "万円").join("・")}。ほかに冬のボーナス${bo / 10000}万円。平均賃金は？`, opts: o, ans, v: `${d}.${bo}.${w}:${o.join(".")}`, a: { d } }; });
  K("tsukin3", 2, "mamori", "mamori", "通勤のけがのはじめの3日", "会社の休業補償は、仕事中のけがだけです。", "労働基準法の休業補償（第76条）は業務上のけがのものなので、通勤中のけがのはじめの3日に会社が補償する決まりはありません。",
    "使用者の療養補償・休業補償は、労働者が業務上負傷し、または疾病にかかった場合のものです（労働基準法 第75条・第76条）。通勤災害は業務上ではないので、労災保険から出ないはじめの3日に、会社が補償する決まりはありません。", ["l76", "k7"],
    (R, lv) => { const w = ri(R, 0, 3), ans = "会社に補償の決まりはない", o = choose(R, lv, ans, ["会社が平均賃金の60%を補償する", "労災保険から60%出る", "会社が平均賃金の100%を補償する", "労災保険から20%だけ出る"]);
      return { q: `${WHO[w]}は通勤中に転んでけがをし、休んだ。労災保険から出ない、はじめの3日はどうなる？`, opts: o, ans, v: `${w}:${o.join(".")}`, a: {} }; });

  const BY = Object.fromEntries(KINDS.map((k) => [k.id, k]));
  const kindsOf = (lv) => KINDS.filter((k) => k.lv === lv).map((k) => k.id);
  // part:seedOf:begin（shared-workflows の template/parts/data/seedOf.js の写し。ここでは直さない。node scripts/sync-template.mjs で写す）
  function seedOf(str) { let h = 2166136261; for (const ch of String(str)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
  // part:seedOf:end
  // part:rng:begin（shared-workflows の template/parts/data/rng.js の写し。ここでは直さない。node scripts/sync-template.mjs で写す）
  function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  // part:rng:end
  function make(tag) {
    const [kind] = String(tag).split("|"), k = Object.prototype.hasOwnProperty.call(BY, kind) ? BY[kind] : null;
    if (!k) return null;
    FRESH = freshTag(tag, "2026-12-24");
    const p = k.make(rng(seedOf(tag)), k.lv);
    return { tag, kind, lv: k.lv, name: k.name, look: k.look, key: k.key, why: k.why, grp: k.grp, gwhy: GRP_WHY[k.grp], media: MEDIA[k.media], type: "act", rev: false, src: k.src.map((s) => SRC[s]), ...p };
  }
  const keyOf = (P) => `${P.kind}:${P.q}:${P.opts.slice().sort().join("/")}`;
  function dailyTags(date) {
    const R = rng(seedOf("day:" + date)), e = pickN(R, kindsOf(0), 2), n = pickN(R, kindsOf(1), 2), h = pickN(R, kindsOf(2), 1);
    return [...e, ...n, ...h].map((id, i) => `${id}|${date}:d${i}`);
  }
  // 上級は前の日の上級と同じ種類を避ける。種類を毎週決める順でならべ、半分ずつ1日おきに交代する（前の日と同じ半分は使わない）。
  // 前のやり方（日付だけで3つ引く）では上級の約半分が前の日と同じ種類だった（2026-12-22 おもしろさの見直し）。2026-12-24 より前の日は前のやり方のまま（過去の日は変えない）。
  const NEW_HARD = "2026-12-24";
  function hardOld(date) {
    const dh = dailyTags(date)[4].split("|")[0], R = rng(seedOf("hard:" + date)), h = pickN(R, kindsOf(2).filter((x) => x !== dh), 3);
    return h.map((id, i) => `${id}|${date}:h${i}`);
  }
  function hardTags(date) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(date)) || isNaN(Date.parse(date)) || date < NEW_HARD) return hardOld(date);
    const dh = dailyTags(date)[4].split("|")[0], n = Math.floor(Date.parse(date + "T00:00:00Z") / 864e5);
    const all = pickN(rng(seedOf("hardhalf:" + Math.floor(n / 14))), kindsOf(2).slice(), 99), cut = Math.ceil(all.length / 2);
    const mine = (n % 2 ? all.slice(cut) : all.slice(0, cut)).filter((x) => x !== dh), other = all.filter((x) => x !== dh && !mine.includes(x));
    const R = rng(seedOf("hard:" + date)), h = pickN(R, mine, 3);
    if (h.length < 3) h.push(...pickN(R, other, 3 - h.length));
    return h.map((id, i) => `${id}|${date}:h${i}`);
  }
  const RSI = { KINDS, BY, GROUPS, GRP_WHY, LV, SRC, MEDIA, SCENE, ITSU, kindsOf, seedOf, rng, make, keyOf, dailyTags, hardTags, pickN };
  if (typeof module !== "undefined" && module.exports) module.exports = RSI; else root.RSI = RSI;
})(typeof self !== "undefined" ? self : this);
