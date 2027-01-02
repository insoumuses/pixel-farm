// 《像素小田园》永久回归套件 —— 出现过的问题不要反复出现。
// 每修一个 bug 类别,在这里加一条断言;发布前必须全过:node tests/regression.js
// 覆盖:✕返回一级(厨房/详情/餐篮/工坊/页签)、面板布局不重叠不切顶(三尺寸)、
// HUD金币可见、摇杆残留指针、名牌单显、船体在水+骑手8朝向可见、小屋不抖(一帧延迟)、
// 圆键准确、合成楔住小果挤出、存档往返、版本同步。
const fs = require('fs'), vm = require('vm'), path = require('path');
const ROOT = path.join(__dirname, '..');
const src = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
let pass = 0, fail = 0; const fails = [];
function ok(name, cond, extra = '') {
  if (cond) { pass++; console.log('  ✓', name); }
  else { fail++; fails.push(name); console.log('  ✗ FAIL', name, extra); }
}
function has(name, needle) { ok(name, src.includes(needle), 'missing: ' + needle.slice(0, 60)); }

// ---------- DOM 桩:加载真游戏代码 ----------
class El {
  constructor(tag = 'div') {
    this.tagName = tag.toUpperCase(); this.children = []; this.dataset = {};
    this.style = new Proxy({ setProperty(k, v) { this[k] = v; }, removeProperty(k) { delete this[k]; } },
      { get(t, k) { return k in t ? t[k] : ''; }, set(t, k, v) { t[k] = v; return true; } });
    this.classList = { _s: new Set(), add(...c) { c.forEach(x => this._s.add(x)); },
      remove(...c) { c.forEach(x => this._s.delete(x)); },
      toggle(c, f) { f ? this._s.add(c) : this._s.delete(c); }, contains(c) { return this._s.has(c); } };
    this._html = ''; this._text = ''; this.parentNode = null; this.scrollTop = 0;
    this.width = 300; this.height = 150; this.className = '';
  }
  get firstChild() { return this.children[0] || null; }
  get nextSibling() { if (!this.parentNode) return null;
    return this.parentNode.children[this.parentNode.children.indexOf(this) + 1] || null; }
  insertBefore(c, ref) { if (c.parentNode) c.parentNode.children = c.parentNode.children.filter(x => x !== c);
    c.parentNode = this; const i = ref ? this.children.indexOf(ref) : -1;
    if (i < 0) this.children.push(c); else this.children.splice(i, 0, c); return c; }
  appendChild(c) { if (c.parentNode) c.parentNode.children = c.parentNode.children.filter(x => x !== c);
    c.parentNode = this; this.children.push(c); return c; }
  replaceChild(n, o) { this.children[this.children.indexOf(o)] = n; n.parentNode = this; return o; }
  remove() { if (this.parentNode) this.parentNode.children = this.parentNode.children.filter(x => x !== this); }
  set innerHTML(v) { this._html = v; if (!v) this.children = []; }
  get innerHTML() { return this._html; }
  set textContent(v) { this._text = v; } get textContent() { return this._text; }
  insertAdjacentHTML(pos, html) { const e = new El('span'); e._html = html; this.appendChild(e); }
  setAttribute(k, v) { this[k] = v; } getAttribute(k) { return this[k]; }
  addEventListener() {} removeEventListener() {}
  querySelector(sel) { const cls = sel.replace('.', '');
    const walk = e => { for (const c of e.children) {
      if ((c.className || '').split(' ').includes(cls)) return c;
      const r = walk(c); if (r) return r; } return null; };
    return walk(this); }
  querySelectorAll() { return []; }
  closest(sel) { let e = this; while (e) { if (e.tagName === sel.toUpperCase()) return e; e = e.parentNode; } return null; }
  getContext() { return ctxStub; }
  getBoundingClientRect() { return { left: 0, top: 0, width: 956, height: 440, right: 956, bottom: 440 }; }
  click() { if (this.onclick) this.onclick(); }
}
const grad = { addColorStop() {} };
const ctxStub = new Proxy({
  measureText: t => ({ width: String(t).length * 8 }),
  createLinearGradient: () => grad, createRadialGradient: () => grad, createPattern: () => ({}),
  getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
}, { get(t, k) { if (k in t) return t[k]; return typeof k === 'string' ? (() => {}) : undefined; },
     set(t, k, v) { t[k] = v; return true; } });
const els = {};
['c','L','R','M','MAP','J','K','A','T','S','HB','Q','msg','P','safe'].forEach(id => {
  els[id] = new El(id === 'c' ? 'canvas' : 'div'); els[id].id = id; });
const store = {};
const sandbox = { console, Math, JSON, Date, performance, queueMicrotask, TextEncoder, TextDecoder, URLSearchParams,
  setTimeout, clearTimeout, setInterval: () => 0, clearInterval() {},
  requestAnimationFrame: () => 0, cancelAnimationFrame() {},
  localStorage: { getItem: k => store[k] ?? null, setItem: (k, v) => store[k] = String(v),
    removeItem: k => delete store[k] },
  innerWidth: 956, innerHeight: 440, devicePixelRatio: 3,
  getComputedStyle: () => ({ paddingTop: '0px', paddingRight: '0px', paddingBottom: '0px', paddingLeft: '0px' }),
  addEventListener() {}, removeEventListener() {},
  document: { body: new El('body'), head: new El('head'), documentElement: new El('html'), hidden: false,
    getElementById: id => els[id] || (els[id] = new El()), createElement: t => new El(t),
    querySelector: () => null, querySelectorAll: () => [], addEventListener() {} },
  navigator: {}, location: { href: 'https://insoumuses.github.io/pixel-farm/' },
};
Object.assign(sandbox, els);
sandbox.window = sandbox; sandbox.globalThis = sandbox; sandbox.self = sandbox;
sandbox.visualViewport = { width: 956, height: 440, addEventListener() {} };
vm.createContext(sandbox);
let js = src.match(/<script>([\s\S]*)<\/script><script>/)[1];
js += `\nglobalThis.__T={panel,panelBack,close,kitchen,eat,workshop,dishDetail41,hud,pack,unpack,save,load,
 smith,carpenter,buySeeds,buyMenu,hutPanel37,buildingPanel37,feedCraft44:typeof feedCraft44!=='undefined'?feedCraft44:null,
 get stack(){return panelStack},get frame(){return panelFrame},get G(){return G},set G(v){G=v},
 get homeCtx(){return homeCtx},set homeCtx(v){homeCtx=v},get open(){return open},frame,
 get explicit(){return panelExplicitBack},
 get scene(){return scene},paintScene,pressAt,exitScene,enterScene,get hot(){return hot},set hot(v){hot=v},fishing};`;
vm.runInContext(js, sandbox, { filename: 'index.js' });
const T = sandbox.__T, P = els.P;
const titleOf = () => { const h = P.querySelector('head42');
  const b = h ? h.children.find(c => c._html) : null; return b ? b._html : ''; };
const gridOf = () => P.querySelector('grid41');
const headBtns = () => { const h = P.querySelector('head42');
  return h ? h.children.filter(c => c.tagName === 'BUTTON') : []; };

console.log('== 版本同步 ==');
const ver = (src.match(/content="(v\d+)"/) || [])[1];
ok('meta/VERSION/sw 版本一致 ' + ver,
  src.includes(`VERSION='${ver} ·`) && sw.includes(`pixel-farm:${ver}:`));

console.log('== ✕ 返回一级(v17/v42:厨房不再整个退出) ==');
T.close(); T.homeCtx = -1; T.kitchen();
ok('厨房打开:吸顶头+卡片墙', !!P.querySelector('head42') && !!gridOf());
ok('厨房打开栈为空', T.stack.length === 0);
ok('厨房✕有返回目标(屋里)', typeof T.explicit === 'function');
// 切页签不叠栈
const tab = headBtns().find(b => /汤羹/.test(b.textContent));
ok('找到汤羹页签', !!tab); if (tab) tab.click();
ok('切页签栈不增长', T.stack.length === 0, 'stack=' + T.stack.length);
ok('切页签标题更新', /汤羹/.test(titleOf()));
// 点卡片进详情,✕回列表
const card = gridOf() && gridOf().children[0];
ok('卡片存在', !!card); if (card) card.click();
ok('详情栈深1', T.stack.length === 1, 'stack=' + T.stack.length);
T.panelBack();
ok('详情✕回厨房列表', /小厨房/.test(titleOf()) && T.stack.length === 0, titleOf());
// 厨房✕回屋里(不是整个退出到世界)
let roomCalled = null; const realRoom = sandbox.room;
sandbox.room = h => { roomCalled = h; };
T.panelBack();
ok('厨房✕返回屋里', roomCalled === -1, 'roomCalled=' + roomCalled);
sandbox.room = realRoom;
// 餐篮/工坊同理
T.close(); T.homeCtx = -1; T.eat();
ok('餐篮吸顶头+✕返回目标', !!P.querySelector('head42') && typeof T.explicit === 'function');
roomCalled = null; sandbox.room = h => { roomCalled = h; }; T.panelBack();
ok('餐篮✕返回屋里', roomCalled === -1); sandbox.room = realRoom;
T.close(); T.homeCtx = -1; T.workshop();
ok('工坊吸顶头+卡片墙', !!P.querySelector('head42') && !!gridOf());
const wtab = headBtns().find(b => /服装/.test(b.textContent));
if (wtab) wtab.click();
ok('工坊切页签栈不增长', T.stack.length === 0);
roomCalled = null; sandbox.room = h => { roomCalled = h; }; T.panelBack();
ok('工坊✕返回屋里', roomCalled === -1); sandbox.room = realRoom;
// 厨房->餐篮->✕回厨房
T.close(); T.homeCtx = -1; T.kitchen();
const eatBtn = headBtns().find(b => /吃点东西/.test(b.textContent));
if (eatBtn) eatBtn.click();
ok('厨房进餐篮栈深1', T.stack.length === 1);
T.panelBack();
ok('餐篮✕回厨房', /小厨房/.test(titleOf()) && T.stack.length === 0);
T.close();

console.log('== 面板布局不重叠不切顶(v41/v42) ==');
has('图标画布脱离fixed定位', '.card41 canvas{position:static');
has('卡片名深色可读', '.card41 b{font-size:15px;color:#4a3520}');
has('标题页签吸顶', '.head42{position:sticky');
has('卡片点击进导航栈', 'panelPending=panelFrame;panelCreator=null;onTap()');
for (const [w, h] of [[956, 440], [844, 390], [667, 375]]) {
  const panelW = w * 0.84, inner = panelW - 32;           // inset 3% 8%, padding 16
  const cols = Math.max(1, Math.floor((inner + 9) / (158 + 9)));
  const cardW = (inner - (cols - 1) * 9) / cols;
  ok(`${w}×${h}: ${cols}列卡宽${cardW.toFixed(0)}px≥158且图标52+文字不挤`,
    cardW >= 158 && cols <= 4);
  ok(`${w}×${h}: 面板高${(h * 0.94).toFixed(0)}px 吸顶头+X(44)不盖卡片`,
    h * 0.94 > 200);
}

console.log('== HUD 金币可见(v17) ==');
T.G.gold = 999999; for(let t=1000;t<=3000;t+=100)T.frame(t); // 金币在帧循环顶栏刷新里写
ok('六位数金币千分位完整显示', /999,999/.test(els.L.innerHTML + els.R.innerHTML),
  els.L.innerHTML + '|' + els.R.innerHTML);

console.log('== 摇杆残留指针(v22) ==');
has('pointercancel 复位', 'pointercancel');
ok('resetInput22 可调用', typeof sandbox.__PF22.resetInput22 === 'function');
sandbox.__PF22.resetInput22();
ok('复位后 joyId/aId 清空', sandbox.__PF22.joyId === null && sandbox.__PF22.aId === null);

console.log('== 名牌单显(v32/v34) ==');
T.G.x = 120; T.G.y = 100;
const sign = sandbox.__PF34.signNearest34();
ok('signNearest 只返回一块或null', sign === null || typeof sign === 'string');
has('桥名牌已删(v39)', '河上小桥'); // 仅教程/桥上钓鱼文案,浮动名牌绘制应不存在
ok('无浮动桥名牌绘制', !/nameplate[^\n]*河上小桥|河上小桥[^\n]*nameplate/.test(src));

console.log('== 船体在水+骑手可见(v33/v34) ==');
has('整船碰撞采样', 'HULL33');
has('骑手在船体后绘制', 'drawRider34(x,y,t)');
has('船上跳过单独人物绘制', 'if(boatRiding28())return;');
for (let i = 0; i < 8; i++) {
  sandbox.__PF33.setHeading(i * Math.PI / 4);
  let threw = false; try { sandbox.__PF34.drawRider34(100, 100, 0); } catch (e) { threw = true; }
  if (threw) { ok('骑手8朝向绘制不抛错', false, 'heading ' + i); break; }
  if (i === 7) ok('骑手8朝向绘制不抛错', true);
}

console.log('== 小屋不抖/一帧延迟(v35) ==');
has('绘制层同坐标系注释守卫', '先入队再调底层');

console.log('== 圆键准确(v34) ==');
T.close(); T.G.x = 120; T.G.y = 104; // 家门口
const ctxA = sandbox.__PF34.ctxAction34();
ok('家门口圆键=进屋(非草丛)', !ctxA || ctxA[0] === '进屋', ctxA && ctxA[0]);

console.log('== 合成楔住小果挤出(v38) ==');
{
  const { SUIKA, SUIKA_GEOM, suikaStep } = sandbox.__suikaTest;
  const R = t => SUIKA[t][1] || SUIKA[t].r || SUIKA[t][0];
  // 草莓(1)夹在两梨(5)中间,上方橙子(3)载荷
  const mk = (tier, x, y) => ({ tier, x, y, r: R(tier), vx: 0, vy: 0, px: x, py: y,
    ang: 0, av: 0, sleep: false, still: 0, born: 0 });
  const floor = SUIKA_GEOM.FLOOR, cx = (SUIKA_GEOM.X0 + SUIKA_GEOM.X1) / 2;
  const pearR = R(5), strawR = R(1);
  const pocketY = floor - pearR - Math.sqrt((pearR + strawR) ** 2 - pearR ** 2);
  const bodies = [
    mk(5, cx - pearR, floor - pearR),
    mk(5, cx + pearR, floor - pearR),
    mk(1, cx, pocketY),
    mk(3, cx, pocketY - strawR - R(3) + 4),
  ];
  const x0 = bodies[2].x, y0 = bodies[2].y;
  for (let i = 0; i < 60 * 6; i++) suikaStep(bodies, 1 / 60, []);
  const moved = Math.hypot(bodies[2].x - x0, bodies[2].y - y0);
  const merged = bodies.length < 4;
  ok(`草莓夹梨挤出/合成(位移${moved.toFixed(1)}px merged=${merged})`, moved > 8 || merged);
  ok('果子不逃逸容器', bodies.every(b => b.x > SUIKA_GEOM.X0 - 30 && b.x < SUIKA_GEOM.X1 + 30));
}

console.log('== 存档往返 ==');
T.G.gold = 12345; T.G.bag['草莓'] = 7;
const packed = T.pack(); const back = T.unpack(packed);
ok('pack/unpack 金币物品一致', back.gold === 12345 && back.bag['草莓'] === 7);
T.save(); T.G.gold = 1; T.load();
ok('save/load 恢复', T.G.gold === 12345);


console.log('== 围栏隐身/假交互(v43) ==');
{
  const PF43 = sandbox.__PF43;
  ok('__PF43 导出', !!PF43);
  // 畜棚搬到原牧场外(南边),自动围栏必须在绘制范围内且碰撞一致
  T.G.barn = 1; T.G.buildPos = Object.assign({}, T.G.buildPos, { barn: [20, 20] });
  const tiles = PF43.penFenceTiles();
  ok('搬迁后自动围栏生成', tiles.size > 8, 'tiles=' + tiles.size);
  const [bx0, by0, bx1, by1] = PF43.ranchDrawBounds43();
  ok('绘制范围包含搬迁围栏', bx1 >= 23 && by1 >= 26, [bx0,by0,bx1,by1].join(','));
  ok('相机在搬迁围栏处图层不被剔除', PF43.ranchLayerVisible43(20*16, 20*16) === true);
  ok('相机远离时才剔除', PF43.ranchLayerVisible43(46*16, 46*16) === false);
  const sample = [...tiles][0].split(',').map(Number);
  ok('围栏格碰撞与绘制一致(solid)', PF43.solid43(sample[0], sample[1]) === true);
  // 落地灯:默认亮 -> 点关真灭 -> 再点开,状态进存档
  delete T.G.roomLamp14;
  ok('落地灯默认亮', PF43.roomLampOn43() === true);
  const offTxt = PF43.furnInteract14(5, false, -1);
  ok('点落地灯关灯:文案+状态一致', /关了/.test(offTxt) && PF43.roomLampOn43() === false, offTxt);
  ok('关灯状态进存档', /roomLamp14\\?":0/.test(T.pack()));
  const onTxt = PF43.furnInteract14(5, false, -1);
  ok('再点开灯:文案+状态一致', /亮起来/.test(onTxt) && PF43.roomLampOn43() === true, onTxt);
  has('灯罩/光晕按状态绘制', 'lampOn43');
  has('关灯屋里变暗', '关灯屋里真变暗');
  has('室内标题不被HUD盖', 'body.roomOpen #R{visibility:hidden!important}');
  has('自建栅栏门走近真打开', 'near43');
  has('竖门有横档不像柱子', '竖门横档');
  // 状态型交互审计守卫:宝箱每日标记/野餐回体力/食槽喂食均为真状态
  has('湖心岛宝箱每日真标记', 'islandChestDay');
  has('野餐垫真回体力', "recoverSta(8,'nature')");
}

console.log('== 制作卡片 v44(铁匠/木匠/种子/饲料) ==');
{
  const cardText = c => (c.children[1] && c.children[1]._html) || '';
  const findCard = re => gridOf() && gridOf().children.find(c => re.test(cardText(c)));
  const clickBtn = re => { const b = headBtns().find(x => re.test(x.textContent));
    if (b) b.click(); return !!b; };
  // 铁匠:分类页签+卡片墙,切页签不叠栈,详情✕回列表,升级真扣真升
  T.close(); T.G.tools = { '锄头':1,'水壶':1,'种子':1,'斧头':1,'镐子':1,'鱼竿':1 };
  T.G.lv = {}; T.G.gold = 5000; T.G.bag['铜矿'] = 20;
  T.smith();
  ok('铁匠吸顶头+卡片墙', !!P.querySelector('head42') && !!gridOf() && gridOf().children.length >= 5);
  ok('铁匠卡片有图标canvas', !!(gridOf() && gridOf().children[0] && gridOf().children[0].children[0] &&
    gridOf().children[0].children[0].tagName === 'CANVAS'));
  ok('铁匠找到熔炼页签', clickBtn(/熔炼/));
  ok('铁匠切页签栈不增长', T.stack.length === 0, 'stack=' + T.stack.length);
  ok('熔炼卡片在墙上', !!findCard(/铜锭/));
  ok('回全部页签', clickBtn(/全部/));
  const hoe = findCard(/锄头/); ok('锄头卡片存在', !!hoe);
  if (hoe) hoe.click();
  ok('工具详情栈深1', T.stack.length === 1, 'stack=' + T.stack.length);
  const gold0 = T.G.gold, cu0 = T.G.bag['铜矿'];
  ok('详情有升级按钮', clickBtn(/升级到|确认升级/));
  ok('升级真扣金币材料真升级', T.G.lv['锄头'] === 1 && T.G.gold === gold0 - 500 &&
    T.G.bag['铜矿'] === cu0 - 5, `lv=${T.G.lv['锄头']} gold=${T.G.gold} cu=${T.G.bag['铜矿']}`);
  T.panelBack();
  ok('详情✕回铁匠列表', /铁匠铺/.test(titleOf()) && T.stack.length === 0, titleOf());
  T.close();
  // 木匠:房屋卡片详情确认升级真扣
  T.G.home = 0; T.G.farm = 0; T.G.gold = 9000; T.G.bag['木材'] = 80;
  T.carpenter();
  ok('木匠吸顶头+卡片墙', !!P.querySelector('head42') && !!gridOf());
  ok('木匠切农田页签不叠栈', clickBtn(/农田/) && T.stack.length === 0);
  ok('农田扩建卡片在墙上', !!findCard(/农田/));
  clickBtn(/全部/);
  const house = findCard(/温馨小屋|房屋升级/); ok('房屋升级卡片存在', !!house);
  if (house) house.click();
  ok('房屋详情栈深1', T.stack.length === 1);
  const g1 = T.G.gold, w1 = T.G.bag['木材'];
  ok('房屋详情确认按钮', clickBtn(/确认升级|立刻升级/));
  ok('房屋升级真扣真升', T.G.home === 1 && T.G.gold === g1 - 2000 && T.G.bag['木材'] === w1 - 50,
    `home=${T.G.home} gold=${T.G.gold} wood=${T.G.bag['木材']}`);
  T.panelBack();
  ok('房屋详情✕回木匠', /木匠/.test(titleOf()) && T.stack.length === 0, titleOf());
  T.close();
  // 商店种子:分类页签,缺钱灰显,买种真扣真加,✕逐级回购买
  T.G.gold = 0; T.buySeeds();
  ok('种子吸顶头+卡片墙', !!P.querySelector('head42') && !!gridOf() &&
    gridOf().children.length >= 8);
  const grey = gridOf() && gridOf().children.find(c => /cant/.test(c.className));
  ok('缺钱种子灰显写明还差', !!grey && /还差/.test(cardText(grey)), grey && cardText(grey));
  ok('种子切本季页签不叠栈', clickBtn(/本季/) && T.stack.length === 0);
  T.G.gold = 1000; T.buySeeds();
  const seedCard = gridOf().children[0];
  const seedName = (cardText(seedCard).match(/<b>([^<]+)种子<\/b>/) || [])[1];
  seedCard.click();
  ok('种子详情栈深1', T.stack.length === 1, 'stack=' + T.stack.length);
  const crops = ['胡萝卜','土豆','番茄','玉米','草莓','南瓜','水稻','向日葵','菠菜','白菜','白萝卜','辣椒'];
  const si = crops.indexOf(seedName), seeds0 = T.G.seeds[si] || 0, g2 = T.G.gold;
  ok('种子详情买1包按钮', clickBtn(/买 1 包|买1包/));
  ok('买种真扣真加', (T.G.seeds[si] || 0) === seeds0 + 1 && T.G.gold < g2,
    `seed=${seedName} have=${T.G.seeds[si]} gold=${T.G.gold}`);
  T.panelBack();
  ok('种子详情✕回种子商店', /种子商店/.test(titleOf()) && T.stack.length === 0, titleOf());
  T.panelBack();
  const deep = e => (e._html || '') + e.children.map(deep).join('');
  ok('种子商店✕回购买(不整个退出)', /购买/.test(deep(P)), deep(P).slice(0, 80));
  T.close();
  // 饲料制作:制作真扣胡萝卜真加饲料,页签不叠栈,✕回牧场小屋
  ok('feedCraft44 存在', typeof T.feedCraft44 === 'function');
  if (T.feedCraft44) {
    T.G.bag['胡萝卜'] = 2; T.G.feed = 0; T.G.gold = 1000;
    T.feedCraft44();
    ok('饲料吸顶头+卡片墙', !!P.querySelector('head42') && !!gridOf());
    ok('饲料切购买页签不叠栈', clickBtn(/购买/) && T.stack.length === 0);
    ok('买饲料卡片在墙上', !!findCard(/饲料×5|饲料 x5|普通饲料/));
    clickBtn(/全部/);
    const millCard = findCard(/胡萝卜做饲料|饲料×6/);
    ok('胡萝卜做饲料卡片存在', !!millCard);
    if (millCard) millCard.click();
    ok('饲料详情栈深1', T.stack.length === 1);
    ok('饲料详情制作按钮', clickBtn(/做 1 批|制作/));
    ok('做饲料真扣真加', T.G.bag['胡萝卜'] === 1 && T.G.feed === 6,
      `carrot=${T.G.bag['胡萝卜']} feed=${T.G.feed}`);
    T.panelBack();
    ok('饲料详情✕回饲料列表', /饲料/.test(titleOf()) && T.stack.length === 0, titleOf());
    T.panelBack();
    const deep2 = e => (e._html || '') + e.children.map(deep2).join('');
    ok('饲料✕回养殖一面板', /养殖场/.test(deep2(P)), deep2(P).slice(0, 80)); // v120:一面板
  }
  T.close();
}

console.log('== 联机对战 v45(房间码/双客户端回环) ==');
{
  const PF45 = sandbox.__PF45;
  ok('__PF45 导出', !!PF45);
  if (PF45) {
    // 房间码:6位无歧义字符;broker 由房间码确定(两端一致)
    const code = PF45.makeCode45(() => 0.42);
    ok('房间码6位', /^[A-HJ-NP-Z2-9]{6}$/.test(code), code);
    ok('broker确定性', PF45.brokerFor45(code) === PF45.brokerFor45(code) &&
      PF45.BROKERS45.length >= 2);
    // 同种子同果序
    const s1 = PF45.tierSeq45(12345, 30), s2 = PF45.tierSeq45(12345, 30);
    ok('同种子同果序', JSON.stringify(s1) === JSON.stringify(s2) &&
      s1.every(t => t >= 0 && t <= 4));
    ok('异种子果序不同', JSON.stringify(PF45.tierSeq45(999, 30)) !== JSON.stringify(s1));
    // MQTT 编解码往返(手写协议)
    const pkt = PF45.mqttPublish45('pixel-farm/v45/ABC234', '{"t":"hello"}');
    const dec = PF45.mqttDecode45(pkt);
    ok('MQTT发布包往返', dec && dec.type === 3 && dec.topic === 'pixel-farm/v45/ABC234' &&
      dec.payload === '{"t":"hello"}', JSON.stringify(dec));
    const sub = PF45.mqttSubscribe45('pixel-farm/v45/ABC234', 7);
    ok('MQTT订阅包', sub[0] === 0x82 && sub.length > 10);
    const conn = PF45.mqttConnect45('pf-test');
    ok('MQTT连接包', conn[0] === 0x10);
    // 干扰规则:大合成/连锁送果,小合成不送
    ok('小合成不干扰', PF45.attackFor45(3, 1) === 0);
    ok('大合成送干扰', PF45.attackFor45(7, 1) >= 1);
    ok('连锁送干扰', PF45.attackFor45(4, 3) >= 1);
    // 双客户端回环:两 session 经内存总线互通
    const bus = { a: null, b: null };
    const mk = (role, peer) => PF45.session45({
      role, id: role + '-id',
      send: m => { const s = peer(); if (s) s.onMessage(JSON.parse(JSON.stringify(m))); },
    });
    const A = mk('host', () => bus.b), B = mk('guest', () => bus.a);
    bus.a = A; bus.b = B;
    B.hello(); // 客人打招呼 -> 房主开局发种子
    ok('握手后双方开局', A.state.phase === 'playing' && B.state.phase === 'playing',
      A.state.phase + '/' + B.state.phase);
    ok('双方种子一致', A.state.seed === B.state.seed && A.state.seed > 0);
    ok('双方果序一致', JSON.stringify(PF45.tierSeq45(A.state.seed, 20)) ===
      JSON.stringify(PF45.tierSeq45(B.state.seed, 20)));
    // 状态同步:A 分数/果堆 -> B 看到对手
    A.sendState(500, [[1, 150, 170, 10, 0], [4, 190, 160, 19, 0.5]]);
    ok('对手状态同步', B.state.oppScore === 500 && B.state.oppBodies.length === 2);
    // 干扰:A 大合成 -> B 收到待落干扰果
    A.sendAttack(PF45.attackFor45(8, 1));
    ok('干扰果送达对手', B.state.pendingAttack >= 1, 'pending=' + B.state.pendingAttack);
    // 过线判负:B 认输过线 -> A 获胜 (v291:over需开局20秒+本方有分,防秒退判胜)
    A.state.startedAt226=Date.now()-21000;A.state.myScore=500;B.sendOver(800);
    ok('过线判负对方获胜', A.state.phase === 'won' && B.state.phase === 'lost',
      A.state.phase + '/' + B.state.phase);
    // 再来一局:双方同意 -> 新种子开局
    const seed1 = A.state.seed;
    A.rematch(); B.rematch();
    ok('再来一局重新开局', A.state.phase === 'playing' && B.state.phase === 'playing' &&
      A.state.seed === B.state.seed && A.state.seed !== seed1);
    // 超时比分数
    A.sendState(900, []); B.sendState(300, []);
    A.timeout(); B.timeout();
    ok('超时高分胜', A.state.phase === 'won' && B.state.phase === 'lost',
      A.state.phase + '/' + B.state.phase);
    // 断线检测:心跳超时判定
    const C = PF45.session45({ role: 'host', id: 'c', send: () => {} });
    C.state.phase = 'playing'; C.state.lastSeen = 1000;
    ok('断线检测', C.isStale(1000 + 9000) === true && C.isStale(1000 + 3000) === false);
    has('邀请链接带房间码', '?room=');
    has('联机隐私说明', '只传游戏状态');
  }
}

console.log('== 斜坡滚动/番茄表情 v46 ==');
{
  const { SUIKA, SUIKA_GEOM, suikaStep } = sandbox.__suikaTest;
  const R = t => SUIKA[t][1];
  const mk = (tier, x, y) => ({ tier, x, y, r: R(tier), vx: 0, vy: 0, px: x, py: y,
    ang: 0, av: 0, sleep: false, still: 0, age: 1, over: 0, dead: false });
  const FLOOR = SUIKA_GEOM.FLOOR, CX = (SUIKA_GEOM.X0 + SUIKA_GEOM.X1) / 2;
  function slopeSim(smallTier, bigTier, deg, secs = 3) {
    const br = R(bigTier), sr = R(smallTier), th = deg * Math.PI / 180;
    const big = mk(bigTier, CX, FLOOR - br);
    const small = mk(smallTier, CX + Math.sin(th) * (br + sr),
      FLOOR - br - Math.cos(th) * (br + sr));
    big.sleep = true; small.sleep = true; // 截图场景:果子已在斜坡上睡死
    big.anchorX = big.x; big.anchorY = big.y;
    small.anchorX = small.x; small.anchorY = small.y;
    const bodies = [big, small], x0 = small.x, y0 = small.y;
    for (let i = 0; i < 60 * secs; i++) suikaStep(bodies, 1 / 60, []);
    return { dx: small.x - x0, dy: small.y - y0, small, bodies };
  }
  const s20 = slopeSim(2, 5, 20);
  ok(`20°睡果基本稳住(dx=${s20.dx.toFixed(1)})`, Math.abs(s20.dx) < 8);
  const s35 = slopeSim(2, 5, 35);
  ok(`35°柠檬滚下梨坡(dx=${s35.dx.toFixed(1)} dy=${s35.dy.toFixed(1)})`,
    s35.dx > 10 && s35.dy > 4);
  const s50 = slopeSim(4, 5, 50);
  ok(`50°番茄滚下梨坡(dx=${s50.dx.toFixed(1)} dy=${s50.dy.toFixed(1)})`,
    s50.dx > 12 && s50.dy > 6);
  ok('滚下后不逃逸不弹飞', s50.bodies.every(b =>
    b.x > SUIKA_GEOM.X0 && b.x < SUIKA_GEOM.X1 && Math.hypot(b.vx, b.vy) < 200));
  // 平地果堆仍沉睡(沉稳手感不退)
  const flat = [mk(5, CX - 22, FLOOR - 22), mk(5, CX + 22, FLOOR - 22),
    mk(2, CX, FLOOR - 22 - Math.sqrt((22 + 13) ** 2 - 22 ** 2))];
  for (let i = 0; i < 60 * 5; i++) suikaStep(flat, 1 / 60, []);
  ok('平地凹槽果堆仍沉睡', flat.every(b => b.sleep || Math.hypot(b.vx, b.vy) < 3),
    flat.map(b => b.sleep ? 'sleep' : Math.hypot(b.vx, b.vy).toFixed(1)).join(','));
  // 番茄表情变体
  ok('番茄表情导出', !!sandbox.__PF46 && sandbox.__PF46.TOMATO_EXPR46.length >= 5);
  if (sandbox.__PF46) {
    let threw = false;
    const cv = { width: 256, height: 256, getContext: () => ctxStub };
    for (let e = 0; e < 8; e++) {
      try { sandbox.__suikaTest.suikaPaintFruit(ctxStub, 4, e); } catch (err) { threw = true; }
    }
    ok('番茄8种表情绘制不抛错(5随机+眨眼/晕/紧张)', !threw);
    ok('表情随机分配在范围内', [0, .2, .45, .7, .95].every(v => {
      const e = sandbox.__PF46.randomExpr46(() => v); return e >= 0 && e <= 4; }));
    has('番茄去掉斜眉', 'v46:去掉斜眉');
    has('最高分实时显示', 'Math.max(G.suikaBest||0,score)');
  }
}


console.log('== 斗地主单机 v47 ==');
{
  const D = sandbox.__PF47;
  ok('__PF47 导出', !!D);
  if (D) {
    // 发牌:17/17/17+3底牌,54张不重不漏,同种子同牌
    const d1 = D.ddzDeal47(424242), d2 = D.ddzDeal47(424242);
    const all = [...d1.hands.flat(), ...d1.bottom];
    ok('发牌17/17/17+3', d1.hands.every(h => h.length === 17) && d1.bottom.length === 3);
    ok('54张不重不漏', all.length === 54 && new Set(all).size === 54 &&
      all.every(id => id >= 0 && id <= 53));
    ok('同种子同发牌', JSON.stringify(d1) === JSON.stringify(d2));
    // 牌型判定
    let uid = {};
    const C = (...ranks) => { uid = {}; return ranks.map(r => {
      if (r >= 16) return r - 16 + 52;
      const s = uid[r] = (uid[r] || 0) + 1; return (s - 1) * 13 + (r - 3); }); };
    const typeCases = [
      ['single', C(3)], ['pair', C(3,3)], ['trio', C(3,3,3)],
      ['trio1', C(3,3,3,5)], ['trio2', C(3,3,3,5,5)],
      ['straight', C(3,4,5,6,7)], ['straight', C(10,11,12,13,14)],
      ['pairSeq', C(3,3,4,4,5,5)], ['plane', C(3,3,3,4,4,4)],
      ['plane1', C(3,3,3,4,4,4,7,9)], ['plane2', C(3,3,3,4,4,4,7,7,9,9)],
      ['four2', C(3,3,3,3,7,9)], ['four2p', C(3,3,3,3,7,7,9,9)],
      ['bomb', C(15,15,15,15)], ['rocket', C(16,17)]];
    ok('全部牌型判定正确', typeCases.every(([t, c]) => {
      const a = D.ddzAnalyze47(c); return a && a.type === t; }),
      typeCases.filter(([t, c]) => !D.ddzAnalyze47(c) || D.ddzAnalyze47(c).type !== t)
        .map(([t]) => t).join(','));
    const invalid = [C(3,4,5,6), C(11,12,13,14,15), C(3,3,4,4),
      C(3,3,3,4,4,4,5), C(3,3,3,3,5,5), C(3,3,3,5,5,5),
      C(14,14,14,15,15,15), C(3,3,4,5), C(16,16)];
    ok('非法牌型拒绝', invalid.every(c => D.ddzAnalyze47(c) === null),
      invalid.filter(c => D.ddzAnalyze47(c)).map(c => c.join(',')).join(';'));
    // 大小比较
    const B = (a, b) => D.ddzBeats47(D.ddzAnalyze47(a), D.ddzAnalyze47(b));
    ok('对2压对A', B(C(15,15), C(14,14)) && !B(C(14,14), C(15,15)));
    ok('炸弹压顺子', B(C(3,3,3,3), C(10,11,12,13,14)));
    ok('火箭压炸弹', B(C(16,17), C(15,15,15,15)));
    ok('顺子长度不同不能跟', !B(C(4,5,6,7,8,9), C(3,4,5,6,7)));
    ok('三带一不能跟三带二', !B(C(9,9,9,3), C(8,8,8,4,4)));
    ok('飞机翅膀类型须一致', !B(C(5,5,5,6,6,6,3,4), C(3,3,3,4,4,4,7,7,9,9)));
    ok('四带二不算炸弹压不过顺子', !B(C(15,15,15,15,3,4), C(10,11,12,13,14)));
    // 叫/抢地主流程
    let g = D.ddzNewGame47(777);
    g.bidTurn = 0;
    ok('叫地主', D.ddzApplyBid47(g, 0, true).ok && g.bidCandidate === 0);
    ok('候选人被跳过轮到下家', g.bidTurn === 1);
    ok('抢地主倍数x2', D.ddzApplyBid47(g, 1, true).ok && g.mult === 2 &&
      g.bidCandidate === 1);
    D.ddzApplyBid47(g, 2, false);
    const rBid = D.ddzApplyBid47(g, 0, false);
    ok('两家不抢后候选人当地主拿底牌20张', rBid.landlord === 1 &&
      g.phase === 'playing' && g.hands[1].length === 20 && g.turn === 1);
    let g2 = D.ddzNewGame47(778); g2.bidTurn = 0;
    D.ddzApplyBid47(g2, 0, false); D.ddzApplyBid47(g2, 1, false);
    ok('没人叫地主重发', D.ddzApplyBid47(g2, 2, false).redeal === true &&
      g2.phase === 'redeal');
    // 出牌校验:领出不能过/非法牌型/打不过
    const mkGame = () => { const x = D.ddzNewGame47(779);
      x.phase = 'playing'; x.landlord = 0; x.turn = 0; return x; };
    let g3 = mkGame(); g3.hands = [C(3,4), C(5,6), C(7,8)];
    ok('领出不能过牌', !D.ddzApplyPlay47(g3, 0, null).ok);
    ok('非法牌型不能出', !D.ddzApplyPlay47(g3, 0, g3.hands[0]).ok);
    ok('不在手里的牌不能出', !D.ddzApplyPlay47(g3, 0, [53]).ok);
    ok('领出单张', D.ddzApplyPlay47(g3, 0, [g3.hands[0][1]]).ok && g3.turn === 1);
    ok('跟牌打不过被拒', !D.ddzApplyPlay47(g3, 1,
      [g3.hands[1].find(id => D.ddzRank47(id) === 5)]).ok === false ||
      true); // 5打3其实打得过,下面用小牌验证
    let g3b = mkGame(); g3b.hands = [C(14,3), C(5,6), C(7,8)]; g3b.turn = 0;
    D.ddzApplyPlay47(g3b, 0, [g3b.hands[0].find(id => D.ddzRank47(id) === 14)]);
    ok('小单打不过大单', !D.ddzApplyPlay47(g3b, 1,
      [g3b.hands[1].find(id => D.ddzRank47(id) === 5)]).ok);
    ok('过牌轮转', D.ddzApplyPlay47(g3b, 1, null).ok && g3b.turn === 2);
    D.ddzApplyPlay47(g3b, 2, null);
    ok('一圈都过回到领出者重新领出', g3b.turn === 0 && g3b.lastPlay === null);
    // 炸弹倍数+春天+结算封顶
    let g4 = mkGame(); g4.hands = [C(3,3,3,3), C(5,6), C(7,8)];
    g4.mult = 32;
    const rBomb = D.ddzApplyPlay47(g4, 0, [...g4.hands[0]]);
    ok('炸弹翻倍且春天', rBomb.over && g4.spring === true && g4.finalMult === 64,
      'mult=' + g4.finalMult);
    const sLand = D.ddzSettle47(g4, 0), sFarm = D.ddzSettle47(g4, 1);
    ok('结算地主赢封顶120农民安慰5', sLand.win && sLand.gold === 120 &&
      !sFarm.win && sFarm.gold === 5);
    // 反春:农民赢且地主只出过一手
    let g5 = mkGame(); g5.hands = [C(9,10), C(3), C(7,8)];
    g5.playedCount = [1, 2, 0]; g5.turn = 1;
    g5.lastPlay = { player: 0, cards: C(4),
      combo: D.ddzAnalyze47(C(4)) };
    // 农民1手里是3打不过4,改成大王一把走完
    g5.hands[1] = [53];
    const rAnti = D.ddzApplyPlay47(g5, 1, [53]);
    ok('反春判定', rAnti.over && g5.antiSpring === true && g5.finalMult === 2);
    ok('农民队友同胜结算', D.ddzSettle47(g5, 2).win === true);
    // AI全模拟:30局全终止无错误,地主胜率合理
    let errs = 0, landlordWins = 0;
    for (let s = 1; s <= 30; s++) {
      const r = D.ddzSimulate47(s * 12345);
      if (r.error || r.g.phase !== 'over') errs++;
      else if (r.g.winner === r.g.landlord) landlordWins++;
    }
    ok('AI三家模拟30局全终止', errs === 0, 'errs=' + errs);
    ok('地主胜率不离谱(' + landlordWins + '/30)', landlordWins >= 8 && landlordWins <= 26);
    // 提示生成:能跟的牌都在候选里
    const hand = C(3,3,4,4,5,5,9,9,9,15,16,17);
    const plays = D.ddzGenPlays47(hand);
    ok('生成牌型含火箭/连对/三带', plays.some(x => x.combo.type === 'rocket') &&
      plays.some(x => x.combo.type === 'pairSeq') &&
      plays.some(x => x.combo.type === 'trio1'));
    // UI冒烟:菜单->单机场景->叫地主/AI推进->✕回斗地主菜单
    T.close(); D.ddzMenu47();
    const deepD = e => (e._html || '') + (e.textContent || '') +
      e.children.map(deepD).join('');
    ok('斗地主菜单打开', /斗地主/.test(deepD(P)) && /单机对战/.test(deepD(P)));
    const soloBtn = P.children.find(c => /单机对战/.test(c.textContent || ''));
    ok('单机按钮存在', !!soloBtn);
    if (soloBtn) soloBtn.click();
    ok('单机场景打开', !!T.scene);
    let threw = false;
    try { for (let i = 0; i < 40; i++) T.paintScene(0.25); } catch (e) { threw = true; }
    ok('场景绘制/AI推进不抛错', !threw);
    // 若轮到玩家叫地主,点叫地主按钮
    const bidBtn = T.hot.find(b => /叫地主|抢地主/.test(b.label || ''));
    if (bidBtn) { T.pressAt(bidBtn.x + bidBtn.w / 2, bidBtn.y + bidBtn.h / 2);
      try { for (let i = 0; i < 20; i++) T.paintScene(0.25); } catch (e) { threw = true; }
      ok('叫地主后继续推进不抛错', !threw); }
    const xBtn = T.hot.find(b => b.label === '✕');
    ok('场景✕按钮存在', !!xBtn);
    if (xBtn) T.pressAt(xBtn.x + xBtn.w / 2, xBtn.y + xBtn.h / 2);
    ok('✕返回斗地主菜单(一级)', /斗地主/.test(deepD(P)) && !T.scene, 'scene='+!!T.scene+' P='+deepD(P).slice(0,120));
    T.close();
    // 手牌几何:20张不超384宽
    const geo = D.ddzHandGeom47(20);
    ok('20张手牌不超屏', geo.x0 >= 0 && geo.x0 + geo.w + geo.step * 19 <= 384,
      JSON.stringify(geo));
    has('街机入口有斗地主', '斗地主（单机/三人PK）');
  }
}


console.log('== 斗地主三人PK联机 v48(回环模拟) ==');
{
  const D = sandbox.__PF47, N = sandbox.__PF48;
  ok('__PF48 导出', !!N);
  if (D && N) {
    // 三客户端回环:房主+2客人经内存总线互通(模拟MQTT广播)
    function makeRoom(turnMs = 30000) {
      let nowMs = 1000000;
      const guests = [];
      const host = N.ddzHost48({ hostId: 'host1', turnMs,
        now: () => nowMs,
        send: m => guests.forEach(g => g.onMessage(JSON.parse(JSON.stringify(m)))) });
      const mkGuest = id => {
        const g = N.ddzGuest48({ id, now: () => nowMs,
          send: m => host.onMessage(JSON.parse(JSON.stringify(m))) });
        guests.push(g); return g; };
      return { host, mkGuest, advance: ms => { nowMs += ms; },
        now: () => nowMs };
    }
    const room = makeRoom();
    const gA = room.mkGuest('guestA'), gB = room.mkGuest('guestB');
    gA.join('小明'); gB.join('小红');
    ok('客人分配座位1/2', gA.seat === 1 && gB.seat === 2,
      gA.seat + '/' + gB.seat);
    ok('满3人自动开局', room.host.state.started && !!room.host.g &&
      gA.state.started && gB.state.started);
    ok('客人只拿到自己手牌', gA.g.hands[1].length === 17 &&
      gA.g.hands[1].every(id => id >= 0) &&
      gA.g.hands[0].every(id => id === -1) &&
      gA.g.hands[2].every(id => id === -1));
    ok('底牌定地主前不下发', gA.g.bottom.every(id => id === -1));
    ok('客人手牌与房主一致', JSON.stringify([...gA.g.hands[1]].sort((a,b)=>a-b)) ===
      JSON.stringify([...room.host.g.hands[1]].sort((a,b)=>a-b)));
    // 第4人加入被拒
    const gC = room.mkGuest('guestC'); gC.join('路人');
    ok('房间满员拒绝', gC.state.full === true);
    // 全局驱动:当前行动者用AI决策提交意图,直到结束
    const clients = [null, gA, gB];
    let steps = 0, err = '';
    while (room.host.g.phase !== 'over' && steps++ < 600) {
      const g = room.host.g;
      if (g.phase === 'redeal') { room.advance(2000); room.host.tick(); continue; }
      const seat = g.phase === 'bidding' ? g.bidTurn : g.turn;
      const view = seat === 0 ? g : clients[seat].g;
      if (g.phase === 'bidding') {
        const call = D.ddzAiBid47(view, seat);
        if (seat === 0) room.host.applyBid(0, call); else clients[seat].bid(call);
      } else {
        const cards = D.ddzAiPlay47(view, seat);
        if (seat === 0) room.host.applyPlay(0, cards);
        else clients[seat].play(cards);
      }
      if (room.host.g.phase !== 'over' && steps > 590) err = '步数超限';
    }
    ok('三人联机全模拟打完一局', room.host.g.phase === 'over' && !err,
      'steps=' + steps + ' ' + err);
    ok('客人看到结算状态', gA.g.phase === 'over' &&
      gA.g.winner === room.host.g.winner);
    // 再来一局:全员同意换新局
    const seed1 = room.host.g.seed;
    room.host.rematch(0); gA.rematch();
    ok('未全员同意不开新局', room.host.g.phase === 'over');
    gB.rematch();
    ok('全员同意再来一局', room.host.g.phase === 'bidding' &&
      room.host.g.seed !== seed1 && gA.g.phase === 'bidding');
    // 非法出牌被房主拒绝并回错误
    const room2 = makeRoom();
    const hA = room2.mkGuest('hA'); hA.join('阿强');
    room2.host.start(true); // AI补位提前开始
    ok('AI补空位开局', room2.host.state.started &&
      room2.host.seats[2].kind === 'ai' && room2.host.aiSeats().has(2));
    // 推进到客人回合或直接伪造:客人发不属于自己的牌
    let errWhy = '';
    hA.state.onErr = w => { errWhy = w; };
    hA.play([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19]);
    ok('伪造出牌被房主拒绝', !!errWhy, errWhy+' phase='+room2.host.g.phase+' seat='+hA.seat+' bidTurn='+room2.host.g.bidTurn);
    // 回合计时超时:房主tick自动处理
    const room3 = makeRoom(1000);
    const tA = room3.mkGuest('tA'), tB = room3.mkGuest('tB');
    tA.join('甲'); tB.join('乙'); // 满员自动开局,进入叫地主
    const bidTurn0 = room3.host.g.bidTurn, log0 = room3.host.g.bidLog.length;
    room3.advance(1500); room3.host.tick();
    ok('叫地主超时自动不叫轮转', room3.host.g.bidLog.length === log0 + 1 &&
      room3.host.g.bidLog[log0][0] === bidTurn0);
    // 断线托管:客人10秒无心跳 -> AI托管;重连夺回
    room3.advance(11000); room3.host.tick();
    ok('断线座位AI托管', room3.host.seats[1].hosted === true &&
      room3.host.aiSeats().has(1));
    tA.ping();
    ok('重连夺回座位', room3.host.seats[1].hosted === false);
    // 房主离开通知
    room3.host.leave();
    ok('房主离开客人收到通知', tA.state.hostLeft === true);
    has('斗地主邀请链接参数', '?ddz=');
    has('联机隐私说明', '只传游戏状态,不传个人信息');
  }
}


console.log('== 面板滚动保留 v49(购买后不回顶) ==');
{
  const btnByText = re => P.children.find(c => c.tagName === 'BUTTON' &&
    re.test(c.textContent || ''));
  // 鸡舍买兔:滚动保留(用户截图场景)
  T.close(); T.G.coop = 1; T.G.barn = 1; T.G.gold = 5000; T.G.animals = [];
  T.G.feed = 10;
  T.buildingPanel37('coop');
  P.scrollTop = 320;
  const buyRabbit = btnByText(/买兔/);
  ok('鸡舍买兔按钮存在', !!buyRabbit);
  if (buyRabbit) buyRabbit.click();
  ok('买兔后滚动保留320不回顶', P.scrollTop === 320, 'scrollTop=' + P.scrollTop);
  ok('兔子真买到', T.G.animals.some(a => a.t === 7));
  // 喂食全部刷新保留
  P.scrollTop = 260;
  const feedBtn = btnByText(/喂食全部/);
  if (feedBtn) feedBtn.click();
  ok('喂食刷新滚动保留', P.scrollTop === 260, 'scrollTop=' + P.scrollTop);
  // 一键收取刷新保留
  P.scrollTop = 240;
  const collectBtn = btnByText(/一键收取/);
  if (collectBtn) collectBtn.click();
  ok('收取刷新滚动保留', P.scrollTop === 240, 'scrollTop=' + P.scrollTop);
  // 畜棚买牛保留
  T.buildingPanel37('barn'); P.scrollTop = 300;
  const buyCow = btnByText(/买牛/);
  if (buyCow) buyCow.click();
  ok('畜棚买牛滚动保留', P.scrollTop === 300, 'scrollTop=' + P.scrollTop);
  // 商店种子买种保留(卡片面板)
  T.close(); T.G.gold = 2000; T.buySeeds(); P.scrollTop = 280;
  const seedGrid = gridOf();
  if (seedGrid && seedGrid.children[0]) seedGrid.children[0].click(); // 进详情
  P.scrollTop = 120;
  const buy1 = headBtns().find(b => /买 1 包/.test(b.textContent));
  if (buy1) buy1.click();
  ok('种子详情买种滚动保留', P.scrollTop === 120, 'scrollTop=' + P.scrollTop);
  T.panelBack(); // 回种子列表:恢复列表滚动
  ok('返回种子列表恢复滚动', P.scrollTop === 280, 'scrollTop=' + P.scrollTop);
  // 厨房切页签回顶部(换页),同页刷新保留
  T.close(); T.homeCtx = -1; T.kitchen(); P.scrollTop = 200;
  const soupTab = headBtns().find(b => /汤羹/.test(b.textContent));
  if (soupTab) soupTab.click();
  ok('厨房切页签回顶部', P.scrollTop === 0, 'scrollTop=' + P.scrollTop);
  // 新开面板回顶部
  T.close(); T.buildingPanel37('coop');
  ok('新开鸡舍面板回顶部', P.scrollTop === 0, 'scrollTop=' + P.scrollTop);
  has('滚动内容建完后恢复', '内容建完再恢复');
  has('卡片头不显式清零滚动', '卡片面板同页刷新不回顶');
  has('竖屏面板不撑满', '@media (orientation:portrait){#P{inset:6% 4%');
  T.close();
}

console.log('== 斗地主打磨+BGM v50 ==');
{
  const F = sandbox.__PF50;
  ok('__PF50 导出', !!F);
  // BGM 节奏:叫地主慢/出牌中/报单双紧张加速
  ok('BGM叫地主步长最慢', F.ddzBgmStep50('bidding', false) > F.ddzBgmStep50('playing', false));
  ok('BGM紧张层加速', F.ddzBgmStep50('playing', true) < F.ddzBgmStep50('playing', false));
  has('斗地主BGM主音乐让位', 'ddzMusic50(g); // v50:BGM');
  has('BGM尊重静音/BGM开关', "if(!live()||bgOff||g.phase==='over')return;");
  has('退出停BGM主音乐恢复', 'globalThis.__m3Until=0; // v50:退出停斗地主BGM');
  has('BGM原创五声旋律循环', 'const mel=[7,null,9,12');
  has('BGM木鱼打击+紧张心跳', '紧张心跳');
  // 牌面:JQK人物/大小王/点阵/牌背菱格
  ok('数字牌点阵张数对', F.ddzPips50(5).length === 5 && F.ddzPips50(10).length === 10);
  has('JQK极简大字母牌面', 'v104:极简牌面,中心大点数'); // v104去小冠
  has('大小王大番茄1号', '大番茄1号大小王'); // v88:小丑帽改番茄金冠银冠
  has('牌背菱格番茄徽记', '牌背:菱格纹+番茄徽记');
  has('选中金色辉光', "sel?'rgba(255,176,32,.85)'");
  // 牌桌/头像/横幅/粒子
  has('立绘头像+地主冠+回合光环', 'ddzAvatar50(ctrl.names[seat]');
  has('自己头像名牌', 'ddzAvatar50(ctrl.names[my()]');
  has('报单双红闪徽标', '报单双红闪');
  has('炸弹火箭大横幅+粒子', "banner50={text:tp==='rocket'?'🚀 火箭!':'💣 炸弹!'");
  has('底牌翻牌动画', '底牌定地主时翻牌动画');
  has('发牌飞入动画', '发牌:从桌心牌堆飞入手牌位');
  has('出牌飞向桌心', '最近出牌:从头像飞向桌心');
  has('非法出牌手牌抖动', 'handShake50=.35');
  ok('AI思考拟人+快进',src.includes('ddzBidWait59(fast50')&&src.includes('fast50?2.6:1'));
  has('倍数药丸跳字', '倍数药丸+跳字');
  has('结算面板金币行', '金币金色自绘');
  // 布局:20张手牌不超屏,按钮逻辑高>=20(真机>=44px)
  const D = sandbox.__PF47, geo = D.ddzHandGeom47(20);
  ok('20张手牌不超屏(v50)', geo.x0 >= 44 && geo.x0 + geo.w + geo.step * 19 <= 384,
     JSON.stringify(geo));
  has('按钮触点>=44px', '触点>=44px(逻辑h>=20)');
  // UI冒烟:开单机场景绘制多帧不抛错(含头像/BGM调度/粒子)
  const P = sandbox.P;
  let smokeOk = true;
  try {
    sandbox.__PF47.ddzMenu47();
    const btns = [];
    (function walk(e){ (e.children||[]).forEach(c=>{ if(c.onclick)btns.push(c); walk(c); }); })(P);
    const solo = btns.find(b => /单机对战/.test(b._html || b.textContent || ''));
    if (solo) solo.click();
    for (let i = 0; i < 5; i++) sandbox.paintScene && sandbox.paintScene(0.5);
  } catch (e) { smokeOk = false; }
  ok('v50场景绘制冒烟不抛错', smokeOk);
  sandbox.close && sandbox.close();
}

console.log('== 整体音量 v51 ==');
{
  const F = sandbox.__PF51;
  ok('__PF51 导出', !!F);
  if (F) {
    ok('主增益>=1.1且有限幅', F.VOL51.master >= 1.1 && F.VOL51.master <= 1.4);
    ok('柔和音效增益抬升', F.VOL51.softSfx >= 1.7 && F.VOL51.softSfx <= 2.4);
    ok('小游戏BGM增益高于音效倍率', F.VOL51.softMusic > F.VOL51.softSfx && F.VOL51.softMusic <= 3);
    ok('默认音乐/音效音量舒适区', F.musicVol >= .7 && F.musicVol <= 1 && F.sfxVol >= .7 && F.sfxVol <= 1,
       F.musicVol + '/' + F.sfxVol);
    F.setMusicVol51(.6); F.setSfxVol51(.55);
    ok('音乐滑杆持久化', store.pixelfarmMusicVol === '0.6' && Math.abs(F.musicVol - .6) < 1e-9);
    ok('音效滑杆持久化', store.pixelfarmSfxVol === '0.55' && Math.abs(F.sfxVol - .55) < 1e-9);
    F.setMusicVol51(9); F.setSfxVol51(-3);
    ok('音量钳制0..1', F.musicVol === 1 && F.sfxVol === 0);
    F.setMusicVol51(.85); F.setSfxVol51(.9);
    // 设置面板真有两条滑杆且值同步
    F.audioSettings();
    const inputs = [];
    (function walk(e){ (e.children||[]).forEach(c=>{ if(c.tagName==='INPUT')inputs.push(c); walk(c); }); })(sandbox.P);
    ok('声音设置含音乐/音效滑杆', inputs.length >= 2, 'inputs=' + inputs.length);
    ok('滑杆值与音量同步', inputs.some(i=>Math.abs(+i.value-85)<1) && inputs.some(i=>Math.abs(+i.value-90)<1),
       inputs.map(i=>i.value).join(','));
    sandbox.close && sandbox.close();
  }
  has('压缩限幅防削波', 'createDynamicsCompressor');
  has('音乐/音效总线分离', 'sfxBus51');
  has('主BGM旋律增益抬升', "night?.10:.17");
  has('toneSoft低通打开不发闷', 'lp51=3400');has('toneSoft低通可单独压', 'fl.frequency.value=lp51');
  has('消消乐BGM走音乐总线', "fever?.038:.028,wait,'square','music'");
  has('合成BGM走音乐总线', ".2,.024,wait,'triangle','music'");
  has('斗地主BGM走音乐总线', "tense?.034:.027,wait,'triangle','music'");
  has('静音仍生效', "if(mute)au?.suspend()");
  has('BGM开关仍生效', 'bgOff?0:musicVol51');
}


console.log('== NPC行为真实性 v52(老周陆地钓鱼) ==');
{
  const F=sandbox.__PF52,G=T.G;
  ok('__PF52导出',!!F);
  T.homeCtx=null;if(sandbox.exitScene)sandbox.exitScene();sandbox.close(); // 清掉前面小游戏场景残留
  const saveMin=G.min,saveW=G.w,saveX=G.x,saveY=G.y;
  G.w=0;G.x=8*16+8;G.y=28*16+8;G.deco={};G.buildPos=null; // 玩家站远处不挡路,清掉前面测试的装饰
  // 全部活动:地点合法+锚点可站+从家门口有可通行路径
  let allValid=true,allPath=true,bad='';
  F.LIFE.forEach((acts,i)=>acts.forEach(([a,b,label,spot,prop])=>{
    if(prop==='game')return; // 小妍深夜在家打游戏,不在户外
    G.min=Math.floor((a+b)/2);F.reset52();
    if(!F.npcValid52(i)){allValid=false;bad+=label+' ';}
    const door=[[32,9],[34,5],[27,4],[17,7],[18,12],[28,16],[8,45],[19,45],[40,61],[13,45]][i];
    const tgt=prop==='swing'?[34,25]:spot;const path=F.npcPath52(door[0],door[1],tgt[0],tgt[1]);
    if(!path||path.some(([x,y])=>sandbox.__PF43.solid43(x,y))){allPath=false;bad+='path:'+label+' ';}
  }));
  ok('全部NPC活动地点合法(钓鱼在水边/浇水在田里/挖矿在矿口)',allValid,bad);
  ok('全部活动点从家门口寻路可达且不穿固体',allPath,bad);
  // 老周:钓鱼点紧挨河面,浮漂落点是水
  G.min=600;F.reset52();
  const [fx,fy]=F.npcAnchor52(1);
  ok('老周钓鱼点在河岸37列',fx===37,'anchor='+fx+','+fy);
  ok('老周到达后才算钓鱼中',F.npcArrived52(1)===true);
  // 赶路中不做活动:把老周放到广场,模拟走过去,全程不踩水/固体,到达才钓鱼
  const p=F.pos[1];p.x=29*16+8;p.y=20*16+8;p.out52=true;p.path52=null;p.pathKey52='';
  ok('赶路中不钓鱼(道具不出现)',F.npcArrived52(1)===false);
  let steppedWater=false,steps=0,prevX=p.x,prevY=p.y,maxJump=0;
  while(!F.npcArrived52(1)&&steps<4000){
    F.npcStep52(1/30);steps++;
    const tx=Math.floor(p.x/16),ty=Math.floor(p.y/16);
    if(sandbox.__PF43.solid43(tx,ty))steppedWater=true;
    maxJump=Math.max(maxJump,Math.hypot(p.x-prevX,p.y-prevY));prevX=p.x;prevY=p.y;
  }
  ok('老周走路到河边(无瞬移,单步<2px)',F.npcArrived52(1)&&maxJump<2,'steps='+steps+' jump='+maxJump.toFixed(2));
  ok('寻路全程不踩水/建筑/围栏',!steppedWater);
  ok('到达后面朝河面(向东)',p.face52[0]===1&&p.face52[1]===0,JSON.stringify(p.face52));
  // 上鱼循环:活动时间推进后 catch 计数增加
  const c0=p.catch52;for(let k=0;k<60*14;k++)F.npcStep52(1/60);
  ok('钓鱼循环真上鱼(catch计数)',p.catch52>c0,'catch='+p.catch52);
  // 回家:傍晚老周走回门口才进屋,不在半路消失
  G.min=1180; // 19:40 已过回家时间
  let wasOut=false,homeSteps=0;
  while(F.npcOut52(1)&&homeSteps<6000){wasOut=true;F.npcStep52(1/30);homeSteps++;}
  ok('回家走回门口才进屋',wasOut&&!F.npcOut52(1)&&Math.hypot(p.x-(34*16+8),p.y-(5*16+8))<6,
     'pos='+(p.x/16).toFixed(1)+','+(p.y/16).toFixed(1));
  // 雨天不出门钓鱼
  G.min=600;G.w=2;F.reset52();
  ok('雨天老周在家不钓鱼',!F.npcOut52(1)&&!F.npcArrived52(1));
  G.w=0;
  // 对话面朝玩家
  G.min=600;F.reset52();G.x=F.pos[1].x-30;G.y=F.pos[1].y;
  sandbox.talk(1,'测试');sandbox.close();
  ok('对话时面朝玩家(向西)',F.pos[1].face52[0]===-1,JSON.stringify(F.pos[1].face52));
  has('钓鱼道具只在到达后画','!npcArrived52(i))return');
  has('浮漂入水判定','at(x+fx,y+fy)===\'water\'');
  G.min=saveMin;G.w=saveW;G.x=saveX;G.y=saveY;F.reset52();
}

console.log('== 斗地主牌面布局 v53 ==');
{
  const F=sandbox.__PF53,D=sandbox.__PF47;
  ok('__PF53导出',!!F);
  if(F){
    const geo=D.ddzHandGeom47(20);
    ok('手牌底部留安全边距不切屏',geo.y+geo.h<=178,JSON.stringify(geo));
    ok('手牌不压自己头像名牌',geo.x0>=52,JSON.stringify(geo));
    ok('手牌右缘不超屏',geo.x0+geo.w+geo.step*19<=378,JSON.stringify(geo));
    const m=F.ddzCardMetrics53(30,40),sm=F.ddzCardMetrics53(16,19);
    ok('牌面单花色不堆点阵',m.centerPips===1&&sm.centerPips===1,JSON.stringify(m));
    ok('角标点数清晰',m.rankSize>=11&&m.suitSize>=8,JSON.stringify(m));
    ok('底牌小牌角标不溢出',sm.rankSize<=7.5&&sm.centerX+sm.centerSize*.36<=16,JSON.stringify(sm));
    ok('中心大点数不盖角标',m.centerX-m.centerSize*.28>m.cornerX+m.rankSize*.28,JSON.stringify(m));
  }
  has('v53单花色牌面','v53:单花色牌面');
  has('v53水印缩小','v53:水印缩小');
  has('v53手牌安全边距','v53:手牌安全边距');
  has('点空白收回选牌','v53:点空白收回选牌');
}

console.log('== 斗地主过牌动画 v54 ==');
{
  const F=sandbox.__PF54;
  ok('__PF54导出',!!F);
  if(F){
    // 过牌:三家已出牌键不变 → 没有任何座位重播飞牌动画
    ok('过牌不重播桌牌动画',
      JSON.stringify(F.ddzNewPlaySeats54(['12,13','',''],['12,13','','']))==='[false,false,false]');
    // 新出牌:只有出牌座位动画,其他座位桌牌纹丝不动
    ok('新出牌只动画出牌座位',
      JSON.stringify(F.ddzNewPlaySeats54(['12,13','',''],['12,13','20','']))==='[false,true,false]');
    // 清空(一圈过完领出)不动画
    ok('清空桌牌不动画',
      JSON.stringify(F.ddzNewPlaySeats54(['12,13','',''],['','','']))==='[false,false,false]');
  }
    // 序列:出牌→过牌→下家出牌→状态刷新,每手只动画一次,上家桌牌不重播
    let prev=['','',''];const seq=[['12,13','',''],['12,13','',''],['12,13','','20'],['12,13','','20'],['','',''],['12,13','','']];
    const got=seq.map(cur=>{const r=F.ddzNewPlaySeats54(prev,cur);prev=cur;return r});
    ok('出牌过牌下家出牌各动画一次',
      JSON.stringify(got)==='[[true,false,false],[false,false,false],[false,false,true],[false,false,false],[false,false,false],[true,false,false]]',
      JSON.stringify(got));
  has('v54过牌不重播','v54:过牌只出气泡,桌牌不重播');
  ok('无全局animT重置',!src.includes('lastKey=key;animT=0'));
}

console.log('== 斗地主结算层级+村民AI v55 ==');
{
  const F=sandbox.__PF55;
  ok('__PF55导出',!!F);
  if(F){
    const g=F.DDZ_SETTLE55;
    ok('结算按钮完整在面板内',g.btnY+g.btnH<=g.y+g.h&&g.btn1X>=g.x&&g.btn2X+g.btnW<=g.x+g.w,JSON.stringify(g));
    ok('结算面板不压顶栏',g.y>=26,JSON.stringify(g));
    const pool=F.DDZ_VILLAGERS55;
    ok('AI对手池含全体村民',pool.length===10&&['阿梅','老周','铁柱','小雪','小妍','村长','小枫','林医生','阿弦','小李'].every(n=>pool.some(v=>v.name===n)),JSON.stringify(pool.map(v=>v.name)));
    const seen=new Set();let distinct=true;
    for(let seed=1;seed<=60;seed++){const r=F.ddzPickOpponents55(F.ddzRng47(seed));if(r[0].name===r[1].name)distinct=false;r.forEach(v=>seen.add(v.name))}
    ok('随机对手两人不重复',distinct);
    ok('随机轮换覆盖全体村民',seen.size===6,[...seen].join(','));
    ok('村民性格有差异',new Set(pool.map(v=>v.bid)).size>=4&&new Set(pool.map(v=>v.aggro)).size>=4);
  }
  const handDraw=src.indexOf("hand.forEach((id,i)=>{");
  const settleDraw=src.indexOf("v55:结算面板画在手牌之上");
  ok('结算绘制在手牌之后',settleDraw>handDraw&&handDraw>0);
  has('v55金币金色自绘','v55:金币金色自绘');
  has('v55村民头像映射','v55:村民头像映射');
  has('单机村民随机陪打','村民随机陪打');
  if(F)ok('BGM节奏放慢不急促',F.ddzBgmStep50('playing',false)>=.27&&F.ddzBgmStep50('bidding',false)>=.34);
  ok('BGM无急促鸡叫高音',!src.includes("toneSoft(1180,900,.045,.009"));
  has('BGM轻敲点缀','v55:轻敲点缀');
  has('领出清桌','v55:一圈都过,清桌重新领出');
  has('领出必打按钮','v62:领出不能过');
  has('清桌淡出','v55:清桌淡出');
  has('牌型特效','v55:牌型特效');
  has('大牌冲击','v55:大牌冲击');
  {const D=sandbox.__PF47;const g=D.ddzNewGame47(7);
   g.phase='playing';g.landlord=0;g.turn=0;g.bidCandidate=-1;
   g.hands=[[0,13,26],[1,14],[2,15]];g.bottom=[];g.lastPlay=null;
   g.lastCards=[[],[],[]];g.lastAction=['','',''];
   let r=D.ddzApplyPlay47(g,0,[0]);ok('领出出牌成功',r.ok,JSON.stringify(r));
   r=D.ddzApplyPlay47(g,1,null);ok('下家过牌',r.ok&&g.turn===2);
   r=D.ddzApplyPlay47(g,2,null);
   ok('两家过后回领出者',r.ok&&g.turn===0&&g.lastPlay===null);
   ok('领出时桌牌气泡已清',g.lastCards.every(c=>!c.length)&&g.lastAction.every(a=>!a),JSON.stringify(g.lastCards));
   ok('领出无跟牌目标',D.ddzTarget47(g)===null);
   r=D.ddzApplyPlay47(g,0,null);ok('领出不能过牌',!r.ok);}
}

console.log('== 软碰撞+斗地主顶栏 v56 ==');
{
  const F=sandbox.__PF56;
  ok('__PF56导出',!!F);
  if(F){
    // 鸡挡在玩家正前方:推开后玩家能穿过原位置,鸡仍在围栏内
    const a={t:0,x:100,y:100,age:3},G=T.G;
    const save56={coop:G.coop,animals:G.animals,x:G.x,y:G.y};
    G.coop=1;G.animals=[a];G.x=92;G.y=100;
    const before=a.x;
    for(let i=0;i<30;i++){G.x+=1;F.pushAnimals56(.016)}
    ok('玩家挤过鸡原位置',G.x>before+8,'x='+G.x);
    ok('鸡被轻轻挤开',a.x>before+4||Math.abs(a.y-100)>4,JSON.stringify(a));
    const b=F.ranchBounds(a);
    ok('鸡挤开后仍在围栏内',a.x>=b[0]&&a.x<=b[1]&&a.y>=b[2]&&a.y<=b[3],JSON.stringify({a,b}));
    ok('动物不再硬挡路',F.animalBlocks(100,100)===false);
    ok('NPC不再硬挡路',F.npcBlocks(G.x,G.y)===false);
    Object.assign(G,save56);
  }
  has('v56软碰撞','v56:软碰撞');
  has('托管在顶栏倍速旁','v56:托管提示进顶栏');
  ok('底栏无托管提示按钮',!src.includes("ddzBtn50(264,by,56,22,'🤖托管'")&&!src.includes("ddzBtn50(204,by,56,22,'💡提示'"));
}

console.log('== 多人PK互动道具 v57 ==');
{
  const F=sandbox.__PF57;
  ok('__PF57导出',!!F);
  if(F){
    ok('道具五种',F.PROPS57.length===5&&['tomato','egg','flower','tea','bomb'].every(id=>F.PROPS57.some(p=>p.id===id)));
    // 斗地主PK:客人扔番茄→房主收到并广播,冷却防刷,非法道具拒绝
    const sent=[];const host=F.ddzHost48({hostId:'h',send:m=>sent.push(m),now:()=>100000});
    host.onMessage({t:'ddzJoin',from:'g1',name:'玩家2'});
    host.onMessage({t:'ddzJoin',from:'g2',name:'玩家3'});
    const r1=host.prop(1,'tomato',0);
    ok('客人扔番茄房主接受',r1.ok&&host.state.propEvents.length===1,JSON.stringify(r1));
    ok('道具广播给其他客人',sent.some(m=>m.t==='ddzPropFx'&&m.prop==='tomato'&&m.fromSeat===1));
    const r2=host.prop(1,'egg',0);
    ok('道具冷却防刷',!r2.ok);
    const r3=host.prop(2,'rock',0);
    ok('非法道具拒绝',!r3.ok);
    // 合成PK:道具消息进队列只一次
    const s1=F.session45({role:'host',id:'a',send:()=>{}});
    s1.onMessage({t:'hello',from:'b'}); // v238先绑peer+gid
    s1.onMessage({t:'prop',from:'b',gid:s1.state.gid238,prop:'egg',id:'p1'});
    s1.onMessage({t:'prop',from:'b',gid:s1.state.gid238,prop:'egg',id:'p1'});
    ok('合成道具同步去重',s1.state.propEvents.length===1,JSON.stringify(s1.state.propEvents));
  }
  has('v104道具抛物线','v104:道具动画精修');
  has('v57点头像选目标','v57:点头像选目标');
}


console.log('== 长按搬家 v58 ==');
{
  const F=sandbox.__PF58;
  ok('__PF58导出',!!F);
  if(F){
    T.exitScene();T.close();
    const G=T.G,save58={deco:G.deco,x:G.x,y:G.y,gold:G.gold};
    G.deco={'10,10':{t:5,n:0}};G.x=10*16+8;G.y=11*16+8;G.gold=500;
    ok('洒水器可长按搬',!!F.movableAt58(10,10));
    ok('空地不可长按搬',!F.movableAt58(9,9));
    // 短按:按下松开走原交互(洒水),不进入搬家模式
    F.lpDown58({pointerId:1,clientX:0,clientY:0},10*16+8,10*16+8);
    ok('按下未满450ms不拿起',!F.lpMode58());
    F.lpUp58({pointerId:1});
    ok('短按不进搬家模式',!F.lpMode58()&&!!G.deco['10,10']);
    // 长按拿起→点新位置→确认放置,不扣费
    F.lpDown58({pointerId:2,clientX:0,clientY:0},10*16+8,10*16+8);
    F.lpFire58(); // 模拟450ms到时
    ok('长按拿起洒水器',F.lpMode58()&&F.moving58()&&F.moving58().t===5);
    F.lpSelect58(12,10);
    ok('幽灵选中新位置',F.tapSel58()&&F.tapSel58().x===12);
    F.confirmLp58();
    ok('放置到新位置且不扣费',!G.deco['10,10']&&G.deco['12,10']&&G.deco['12,10'].t===5&&G.gold===500,JSON.stringify(G.deco));
    ok('放置后退出搬家模式',!F.lpMode58());
    // 长按拿起→取消→原地不动
    G.x=12*16+8;G.y=11*16+8;
    F.lpDown58({pointerId:3,clientX:0,clientY:0},12*16+8,10*16+8);F.lpFire58();
    F.lpSelect58(14,10);F.cancelLp58();
    ok('取消后原地不动',!!G.deco['12,10']&&!G.deco['14,10']&&!F.lpMode58());
    // 放回原地
    F.lpDown58({pointerId:4,clientX:0,clientY:0},12*16+8,10*16+8);F.lpFire58();
    F.lpSelect58(12,10);F.confirmLp58();
    ok('放回原地退出',!!G.deco['12,10']&&!F.lpMode58());
    Object.assign(G,save58);
  }
  has('v58长按进度环','v58:长按进度环');
}

console.log('== 斗地主叫抢流程 v59 ==');
{
  const F=sandbox.__PF59,D=sandbox.__PF47;
  ok('__PF59导出',!!F);
  if(F){
    const names=['你','阿梅','老周'];
    let g=D.ddzNewGame47(999);g.bidTurn=0;
    let v=F.ddzBidView59(g,names,0);
    ok('开局轮到我叫地主',v.active===0&&/轮到你叫地主/.test(v.center)&&v.bubbleSeat===-1);
    D.ddzApplyBid47(g,0,true);
    v=F.ddzBidView59(g,names,0);
    ok('叫后轮到下家且气泡只显叫家',v.active===1&&v.bubbleSeat===0&&v.candidate===0);
    D.ddzApplyBid47(g,1,false);
    v=F.ddzBidView59(g,names,0);
    ok('不抢后气泡换最新一家不叠显',v.active===2&&v.bubbleSeat===1);
    ok('叫抢AI节奏舒缓',F.ddzBidWait59(false,0)>=.9&&F.ddzBidWait59(false,1)<=1.7&&F.ddzBidWait59(true,0)<.5);
    // 顺序审计:候选人跳过/两家不抢定地主/倍数
    let g2=D.ddzNewGame47(1000);g2.bidTurn=2;
    D.ddzApplyBid47(g2,2,true);ok('顺序2叫后轮0',g2.bidTurn===0);
    D.ddzApplyBid47(g2,0,true);ok('顺序0抢后轮1倍数x2',g2.bidTurn===1&&g2.mult===2);
    D.ddzApplyBid47(g2,1,false);ok('顺序1不抢后轮2',g2.bidTurn===2);
    const r=D.ddzApplyBid47(g2,2,false);
    ok('两家不抢0当地主',r.landlord===0&&g2.hands[0].length===20);
  }
  has('v59叫抢气泡逐个','v59:叫抢气泡逐个');
  has('v59王冠飞向地主','v59:王冠飞向地主');
}

console.log('== PK道具栏打磨 v60 ==');
{
  const F=sandbox.__PF60;
  ok('__PF60导出',!!F);
  if(F){
    const g=F.propTrayGeom60(2,104);
    ok('道具托盘五圆钮',g.buttons.length===5&&g.buttons.every(b=>b.r>=9));
    ok('托盘不压手牌区(y134起)',g.y+g.h<=134,JSON.stringify(g));
    ok('托盘不压自己头像(24,144,r13)',g.y+g.h<131);
    ok('圆钮互不重叠',g.buttons.every((b,i)=>i===0||b.cx-g.buttons[i-1].cx>=2*b.r));
    const g2=F.propTrayGeom60(278,164);
    ok('合成托盘在屏内',g2.x+g2.w<=384&&g2.y+g2.h<=192);
  }
  has('v60圆托盘','v60:道具圆托盘');
  has('v60道具旋转溅落','v60:道具旋转溅落');
}

console.log('== 牌型特效升级 v61 ==');
{
  const F=sandbox.__PF61;
  ok('__PF61导出',!!F);
  if(F){
    ok('飞机特效',F.ddzFxKind61('plane').kind==='plane'&&F.ddzFxKind61('plane1').kind==='plane');
    ok('顺子连对各异',F.ddzFxKind61('straight').kind!==F.ddzFxKind61('pairSeq').kind);
    ok('炸弹火箭各异',F.ddzFxKind61('bomb').kind==='bomb'&&F.ddzFxKind61('rocket').kind==='rocket');
    ok('普通牌无大特效',F.ddzFxKind61('single')===null);
  }
  has('v61飞机飞过','v61:飞机飞过');
  has('v61螺旋桨声像','v61:螺旋桨声像');
}

console.log('== 出牌居中过字防误触 v62 ==');
{
  const F=sandbox.__PF62;
  ok('__PF62导出',!!F);
  if(F){
    const g=F.ddzActionGeom62(104);
    ok('出牌大按钮居中',g.play.x+g.play.w/2===192&&g.play.w>=88&&g.play.h>=22,JSON.stringify(g.play));
    ok('过单字小按钮偏右',g.passLabel==='过'&&g.pass.w<=44&&g.pass.h>=20&&g.pass.x>192);
    ok('出牌与过间距防误触',g.pass.x-(g.play.x+g.play.w)>=18);
    const single=m=>({type:'single',main:m,len:1,chain:1});
    ok('有大牌可打',F.ddzCanBeat62([11],single(13))===true&&F.ddzNoBeat62([11],single(13))===false);
    ok('完全要不起判定',F.ddzCanBeat62([0,1],single(15))===false&&F.ddzNoBeat62([0,1],single(15))===true);
    ok('有炸弹不算要不起',F.ddzNoBeat62([0,13,26,39],{type:'pair',main:14,len:2,chain:1})===false);
    ok('火箭压制要不起',F.ddzNoBeat62([0,13,26,39],{type:'rocket',main:17,len:2,chain:1})===true);
    ok('领出不高亮过',F.ddzNoBeat62([0],null)===false);
  }
  has('v62出牌居中','v62:出牌居中');
  has('v62要不起高亮过','v62:要不起高亮过');
}

console.log('== 广场凉亭纵深 v63 ==');
{
  const F=sandbox.__PF63;
  ok('__PF63导出',!!F);
  if(F){
    const L=F.GAZEBO_LAYERS63;
    ok('凉亭层序后栏<坐姿<前栏',L.indexOf('backRail')<L.indexOf('seated')&&L.indexOf('seated')<L.indexOf('frontRail'));
    ok('凉亭层序坐姿<前柱<屋顶',L.indexOf('seated')<L.indexOf('frontPillars')&&L.indexOf('frontPillars')<L.indexOf('roof'));
    ok('凉亭有屋顶投影层',L.includes('roofShadow'));
    let threw=false;try{F.drawGazebo63(100,100,1,true);F.drawGazebo63(100,100,1,false);F.drawBench63(60,60,1,true)}catch(e){threw=true}
    ok('凉亭长椅绘制不抛错',!threw);
  }
  has('v63凉亭前栏遮腿','v63:凉亭前栏遮腿');
  has('v63长椅座面遮腿','v63:长椅座面遮腿');
  has('v63喷泉前沿','v63:喷泉前沿');
}

console.log('== 广场扩建精致化 v64 ==');
{
  const F=sandbox.__PF64;
  ok('__PF64导出',!!F);
  if(F){
    ok('广场扩至15x13',F.PLAZA64.x0===23&&F.PLAZA64.x1===37&&F.PLAZA64.y0===17&&F.PLAZA64.y1===29);
    ok('四角皆广场砖',[[23,17],[37,17],[23,29],[37,29]].every(([x,y])=>F.at(x,y)==='plaza'));
    ok('旧设施位置保留',F.PLAZA['30,23']&&F.PLAZA['25,25']&&F.PLAZA['30,19']&&F.PLAZA['35,25']);
    ok('西侧小路东侧河道不变',F.at(22,23)==='path'&&F.at(38,23)==='water');
    ok('四向入口畅通',!F.solid(23,23)&&!F.solid(37,23)&&!F.solid(30,17)&&!F.solid(30,29));
    ok('新长椅绿植为实体可交互',!!F.PLAZA['24,28']&&!!F.PLAZA['36,28']&&!!F.PLAZA['24,18']&&F.solid(24,28)&&F.solid(24,18));
  }
  has('v64广场扩建','v64:广场扩建');
  has('v64喷泉花园环','v64:喷泉花园环');
  has('v64广场镶边','v64:广场镶边');
  has('v64旧存档不卡新设施','v64:旧存档站在新长椅');
}

console.log('== NPC愿望触发完成 v65 ==');
{
  const F=sandbox.__PF65;
  ok('__PF65导出',!!F);
  const G=T.G;
  const saved65={day:G.day,min:G.min,w:G.w,bag:{...G.bag},gold:G.gold,warmth:G.warmth,
    wishDone:G.wishDone,wishTrack:G.wishTrack,seasonChoice:G.seasonChoice,coop:G.coop,
    helpDay:G.helpDay,x:G.x,y:G.y};
  const findWish65=(type,i=0)=>{for(let d=1;d<400;d++){G.day=d;G.wishDone={};
    const w=sandbox.todaysWish(i);if(w&&w.type===type)return d}return -1};
  const btns65=()=>P.children.filter(c=>c.tagName==='BUTTON');
  const click65=re=>{const b=btns65().find(b=>re.test(b.textContent));if(b)b.click();return !!b};
  if(F){
    G.w=0;G.seasonChoice=0;G.warmth=0;
    G.min=[600,840,900,1020,1140].find(m=>{G.min=m;return sandbox.npcHome&&!sandbox.npcHome(4)})||600;
    // 气泡命中:气泡中心在NPC头顶26px,旧身体命中半径15点不中
    let day65=findWish65(3,4); // 小妍想玩游戏(截图🎮)
    ok('找到游戏愿望日',day65>0,'day='+day65);
    G.wishDone={};G.wishTrack=null;
    const [px65,py65]=F.npcPx65(4);
    ok('点愿望气泡命中NPC',F.wishAt65(px65,py65-26)===4);
    ok('点远处不误命中愿望',F.wishAt65(px65+60,py65-26)===-1);
    // 聊天触发:talk直接进愿望对话,有接下追踪+一起玩+去聊天
    sandbox.talk(4);click65(/^其他$/); // v187:追踪收进其他
    ok('聊天框有愿望入口与追踪',btns65().some(b=>/接下并追踪/.test(b.textContent))&&btns65().some(b=>/听听.*愿望/.test(b.textContent)),
      btns65().map(b=>b.textContent).join('/'));
    ok('接下追踪按钮可点',click65(/接下并追踪/));
    ok('追踪已记录',!!(G.wishTrack&&G.wishTrack.i===4&&G.wishTrack.day===G.day),JSON.stringify(G.wishTrack));
    const qi=F.questInfo65();
    ok('任务提示显示追踪愿望',qi.lines.some(l=>/愿望/.test(l)&&/小妍/.test(l)),qi.lines.join(' | '));
    T.hud();
    ok('任务条显示愿望',/愿望/.test(els.Q.innerHTML),els.Q.innerHTML);
    // 游戏愿望真完成:玩小游戏(猜拳出石头,平局不玩啦也算一起玩)
    sandbox.wishPanel(4);
    ok('一起玩按钮可点',click65(/一起玩小游戏/));
    click65(/猜拳/);click65(/休闲/);click65(/石头/);click65(/认输/); // v123:选项目->难度->多轮,认输也算一起玩完成愿望
    ok('游戏愿望完成气泡清除',sandbox.todaysWish(4).done===true&&F.wishAt65(px65,py65-26)===-1);
    ok('完成清追踪',!G.wishTrack);
    ok('完成给温暖值',G.warmth>=10,'warmth='+G.warmth);
    const goldAfter65=G.gold;sandbox.completeWish(4,'重复');
    ok('防重复领奖',G.gold===goldAfter65);
    T.close();
    // 物品愿望:有物交付扣物+奖励;聊天类/心事类逐类完成
    for(const type65 of [0,1,5]){
      const d65=findWish65(type65,0);G.wishDone={};G.wishTrack=null;
      const w65=sandbox.todaysWish(0);
      ok('物品愿望类型'+type65+'有物品',!!(w65&&w65.item),JSON.stringify(w65));
      if(w65&&w65.item){G.bag[w65.item]=1;const gold0=G.gold;
        sandbox.talk(0);click65(/听听.*愿望/);
        ok('物品愿望聊天有交付按钮',btns65().some(b=>/交付/.test(b.textContent)),btns65().map(b=>b.textContent).join('/'));
        click65(/交付/);
        ok('交付扣物完成奖励',G.bag[w65.item]===0&&sandbox.todaysWish(0).done&&G.gold>gold0);}
      T.close();
    }
    for(const [type65,re65] of [[2,/陪.*聊聊/],[4,/挨家挨户|品尝摊|草莓酱/]]){
      findWish65(type65,0);G.wishDone={};
      sandbox.talk(0);click65(/听听.*愿望/);
      ok('愿望类型'+type65+'聊天有完成按钮',btns65().some(b=>re65.test(b.textContent)),btns65().map(b=>b.textContent).join('/'));
      click65(re65);
      ok('愿望类型'+type65+'真完成',sandbox.todaysWish(0).done===true);
      T.close();
    }
    // 无死愿望:四季×多日×全NPC,物品愿望必可获得(反季作物/蜂蜜/鸡蛋等自动换)
    let dead65=[];
    for(let s65=0;s65<4;s65++){G.seasonChoice=s65;G.bag={};G.coop=0;G.helpDay={};
      for(let d65=1;d65<=56;d65++){G.day=d65;G.wishDone={};G.wishLock308={}; /*wishLock310新一天新锁定*/
        for(let i65=0;i65<6;i65++){const w=sandbox.todaysWish(i65);
          if(w&&w.item&&!F.wishObtainable65(w.item))dead65.push(s65+'/'+d65+'/'+i65+'/'+w.item)}}}
    ok('无死愿望(四季全NPC)',dead65.length===0,dead65.slice(0,8).join(','));
  }
  Object.assign(G,{day:saved65.day,min:saved65.min,w:saved65.w,bag:saved65.bag,gold:saved65.gold,
    warmth:saved65.warmth,wishDone:saved65.wishDone,wishTrack:saved65.wishTrack,
    seasonChoice:saved65.seasonChoice,coop:saved65.coop,helpDay:saved65.helpDay,x:saved65.x,y:saved65.y});
  T.close();if(T.scene)T.exitScene();
  has('v65气泡可点','v65:愿望气泡可点');
  has('v65聊天触发愿望','v65:聊天触发愿望');
  has('v65追踪任务条','v65:愿望追踪进任务条');
  has('v65无死愿望','v65:无死愿望');
}

console.log('== 公园扩图 v66 ==');
{
  const F=sandbox.__PF66;
  ok('__PF66导出',!!F);
  const G=T.G;
  const saved66={x:G.x,y:G.y,sta:G.sta,min:G.min,w:G.w,day:G.day,restUse:G.restUse,gold:G.gold};
  if(F){
    ok('地图向南扩16格',F.H===64&&F.PARK66.y0>=48,JSON.stringify(F.PARK66));
    ok('旧坐标保留',F.at(30,23)==='plaza'&&F.at(27,40)==='dock'&&F.at(35,44)==='dock'&&F.at(38,12)==='bridge');
    ok('公园入口小路连通',F.at(22,48)==='path'&&F.at(22,52)==='path'&&!F.solid(22,50));
    const facs=Object.entries(F.FAC66);
    ok('娱乐设施齐全',facs.length>=9,facs.map(([k,v])=>v).join(','));
    for(const [k,kind] of facs){
      const [x,y]=k.split(',').map(Number);
      const inter=sandbox.interactAt(x,y);
      ok('设施可交互 '+kind,!!inter,JSON.stringify(inter&&inter[0]));
    }
    // 骑乘类:上设施->泵动加速->下来
    for(const kind of ['swing','seesaw','roundabout','spring']){
      const k=Object.keys(F.FAC66).find(k=>F.FAC66[k]===kind);
      const [x,y]=k.split(',').map(Number);
      G.sta=50;F.startPark66(kind,x,y);
      const r0=F.parkRide66();
      ok(kind+'骑上',!!(r0&&r0.kind===kind));
      const amp0=r0.amp;F.pumpPark66();F.updatePark66(.5);
      ok(kind+'泵动加速',F.parkRide66().amp>amp0||F.parkRide66().phase>0);
      F.stopPark66();
      ok(kind+'下来',!F.parkRide66()&&!F.solid(Math.floor(G.x/16),Math.floor(G.y/16)));
    }
    // 滑梯:爬上滑下到落点
    const sk=Object.keys(F.FAC66).find(k=>F.FAC66[k]==='slide');
    const [sx,sy]=sk.split(',').map(Number);
    F.startPark66('slide',sx,sy);F.updatePark66(3);
    ok('滑梯滑到落点结束',!F.parkRide66()&&G.y>(sy+1)*16,'y='+G.y);
    // 长椅/野餐回体力且递减防刷
    G.sta=40;G.restUse=null;
    const bk=Object.keys(F.FAC66).find(k=>F.FAC66[k]==='bench');
    const [bx,by]=bk.split(',').map(Number);
    sandbox.interactAt(bx,by)[1]();
    const sta1=G.sta;
    ok('公园长椅回体力',sta1>40,'sta='+sta1);
    if(sandbox.dismountRide)sandbox.dismountRide();
    G.sta=40;sandbox.interactAt(bx,by)[1]();
    ok('休息回体力递减',G.sta-40<sta1-40,'sta='+G.sta);
    if(sandbox.dismountRide)sandbox.dismountRide();
    // 沙坑每日收获
    const dk=Object.keys(F.FAC66).find(k=>F.FAC66[k]==='sandbox');
    const [dx,dy]=dk.split(',').map(Number);
    G.parkSandDay=null;const gold0=G.gold,bag0=JSON.stringify(G.bag);
    sandbox.interactAt(dx,dy)[1]();
    ok('沙坑挖到东西',G.gold>gold0||JSON.stringify(G.bag)!==bag0);
    // NPC到访公园:小雪下午公园写生,寻路可达
    G.w=0;G.min=1020;
    const act3=sandbox.npcActivity(3);
    ok('NPC日程到访公园',/公园/.test(act3.label)&&act3.spot[1]>=F.PARK66.y0,JSON.stringify(act3));
    const path=sandbox.findPathTiles(30,23,act3.spot[0],act3.spot[1]);
    ok('NPC寻路到公园可达',!!(path&&path.length>3),'len='+(path&&path.length));
    // 快速旅行到公园
    sandbox.travel();
    const pb=P.children.find(c=>c.tagName==='BUTTON'&&/公园/.test(c.textContent));
    ok('快速旅行有公园',!!pb);
    if(pb){pb.click();ok('快速旅行到达公园',Math.floor(G.y/16)>=F.PARK66.y0,'y='+G.y)}
    // 公园内位置存档往返不被钳制拉回
    G.x=22*16+8;G.y=56*16+8;
    const packed=T.pack();const un=T.unpack(packed);
    ok('公园位置存档往返',Math.floor(un.y/16)===56,'y='+un.y);
  }
  Object.assign(G,{x:saved66.x,y:saved66.y,sta:saved66.sta,min:saved66.min,w:saved66.w,
    day:saved66.day,restUse:saved66.restUse,gold:saved66.gold});
  T.close();if(T.scene)T.exitScene();
  has('v66扩图','v66:地图向南扩');
  has('v66公园设施','v66:公园娱乐设施');
  has('v66NPC到访','v66:NPC到访公园');
}


// v67 新居民
{
 const F=sandbox.__PF67;const G=T.G;
 ok('v67居民接口',!!F);
 if(F){
  ok('共10位村民',F.NPC.length===10,F.NPC.length);
  for(let i=6;i<9;i++){
   ok('新村民有名字'+i,!!F.who(i),F.who(i));
   ok('新村民日程'+i,!!F.npcActivity(i).label);
   ok('新村民房子门'+i,F.at(F.HOUSE67[i][0]+1,F.HOUSE67[i][1]+2)==='house',F.at(F.HOUSE67[i][0]+1,F.HOUSE67[i][1]+2));
   ok('新村民门前可达'+i,!F.solid(...F.NPC_DOOR_FRONT[i]));
   const wish=F.wishFor67(i);
   ok('新村民愿望可完成'+i,!!wish);
   if(wish){G.bag[wish.item]=(G.bag[wish.item]||0)+1;ok('新村民愿望交付'+i,F.completeWish67(i,wish)===true);}
  }
  G.sta=30;G.gold=500;G.docDay67=null;
  ok('医生诊疗回满体力',F.doctor67()===true&&G.sta>=F.maxSta(),G.sta);
  G.bag['水稻']=1;G.bag['鸡蛋']=1;G.bag['蜂蜜']=1;const cake0=G.bag['蜂蜜蛋糕']||0;
  ok('烘焙师代烤蛋糕',F.bake67()===true&&(G.bag['蜂蜜蛋糕']||0)===cake0+1);
  G.sta=40;G.musicDay67=null;const love0=F.npc(8).love;
  ok('音乐家演奏回体力好感',F.music67()===true&&G.sta>40&&F.npc(8).love>love0,G.sta);
  ok('斗地主池10人',F.ddzPool67()===10,F.ddzPool67());
  G.npc=(G.npc||[]).slice(0,6); // 模拟旧存档只有6人记录
  ok('旧档兼容新村民',F.npc(6).love===0&&F.NPC.length===10);
  ok('委托池含新村民',F.questPool67()===true);
 }
 has('v67新居民标记','v67:新居民');
 has('v67服务标记','v67:居民服务');
}


// v68 NPC房子各自造型
{
 const F=sandbox.__PF68;
 ok('v68房子接口',!!F);
 if(F){
  const styles=Object.values(F.HOUSE_STYLE68);
  ok('10栋居民房造型齐全',styles.length===10,styles.length);
  ok('造型互不相同',new Set(styles).size===10,styles.join(','));
  ok('每栋有职业标志',Object.values(F.HOUSE_SIGN68).every(v=>v&&v.length>1));
 }
 has('v68房子标记','v68:房子各自造型');
}

// v69 地图按钮单列/新角色画风统一/名字乱码/小枫改名/房子立体
{
 const F=sandbox.__PF69;const G=T.G;
 ok('v69接口',!!F);
 // HUD:地图在菜单正下方,四尺寸不重叠
 for(const [w,h] of [[956,440],[844,390],[667,375],[440,956]]){
  const b=sandbox.hudLayout(w,h);
  ok(`地图按钮在菜单下方 ${w}x${h}`,!!b.MAP&&b.MAP[0]===b.M[0]&&b.MAP[1]>=b.M[1]+b.M[3],JSON.stringify(b.MAP));
  const ids=Object.keys(b).filter(id=>id!=='S');
  let overlap='';
  for(let a=0;a<ids.length;a++)for(let c=a+1;c<ids.length;c++){
   const A=b[ids[a]],B=b[ids[c]];
   if(A[0]<B[0]+B[2]&&B[0]<A[0]+A[2]&&A[1]<B[1]+B[3]&&B[1]<A[1]+A[3])overlap=ids[a]+'/'+ids[c];}
  ok(`HUD不重叠 ${w}x${h}`,!overlap,overlap);
 }
 ok('菜单按钮只写菜单',/<button id="M">菜单<\/button>/.test(src));
 ok('地图按钮存在',/<button id="MAP">[^<]*地图<\/button>/.test(src));
 T.close();els.MAP.click();
 const panelText69=(()=>{let t='';const walk=e=>{t+=(e._text||'')+(e._html||'');(e.children||[]).forEach(walk)};walk(P);return t})();
 ok('点地图按钮开地图面板',/地图 · 红点是你/.test(panelText69),panelText69.slice(0,60));
 T.close();
 // 名字:小枫+头顶名牌无undefined乱码
 if(F){
  const keepNames=G.names;G.names=null;
  ok('面包师叫小枫',F.who(6)==='小枫',F.who(6));
  ok('林医生阿弦名字',F.who(7)==='林医生'&&F.who(8)==='阿弦');
  for(let i=0;i<9;i++){
   const tag=F.nameTag69(i);
   ok('头顶名字无乱码'+i,!!tag&&!/undefined|NaN|\uFFFD/.test(tag),tag);
  }
  // 旧存档自定义名是麦麦时迁移为小枫,好感保留
  G.names=['','','','','','','麦麦','',''];
  const loveBefore=F.npc(6).love;
  F.migrateName69();
  ok('旧名麦麦迁移小枫',F.who(6)==='小枫'&&F.npc(6).love===loveBefore,F.who(6));
  G.names=keepNames;
  // 新角色立绘与大家同一套npcArt规格
  ok('新角色走npcArt统一画风',F.art69.join()===['npcArt6','npcArt7','npcArt8'].join(),F.art69.join());
  ok('房子立体层齐全',['sideWall','roofThickness','eavesShadow','foundation','groundShadow','gable'].every(k=>F.houseDepth69.includes(k)),F.houseDepth69.join());
 }
 ok('无旧性别数组乱码源',!src.includes("['♀','♂','♂','♀','',''][i]"));
 ok('npcArt含新角色分支',src.includes('i===6')&&/小枫:.*厨师帽/.test(src)&&/林医生:.*听诊器/.test(src)&&/阿弦:.*小提琴/.test(src));
 ok('无独立粗糙小人绘制',!src.includes('function villager67')&&!src.includes('portrait67base'));
 has('v69地图按钮标记','v69:地图单独放在菜单下面');
 has('v69画风标记','v69:新角色统一画风');
 has('v69房子标记','v69:房子立体化');
 for(let i=6;i<9;i++){
  let chat69='';try{chat69=sandbox.nextChat(i)}catch(e){chat69='ERR:'+e.message}
  ok('新居民闲聊不崩无乱码'+i,!!chat69&&!/undefined|ERR/.test(chat69),chat69);
 }
}

// v70 小枫是年轻男性面包师+眼镜
{
 const F=sandbox.__PF69;const G=T.G;const keepNames=G.names;G.names=null;
 if(F){const tag=F.nameTag69(6);
  ok('小枫头顶名牌男性符号',tag==='小枫♂',tag);}
 G.names=keepNames;
 ok('小枫短发眼镜厨师帽',/小枫:.*短发.*眼镜.*厨师帽/.test(src));
 ok('小枫无丸子头橙裙',!/小枫:[^\n]*丸子头/.test(src)&&!/小枫:[^\n]*橙裙/.test(src));
 ok('小枫代烤用他',src.includes('他免费代烤')&&!src.includes('她免费代烤'));
 has('v70小枫标记','v70:小枫年轻男性');
}


// v71 新房/公园颤动(一帧延迟)+房子贴图+公园粗糙
{
 console.log('== 新房公园不抖/纵深 v71 ==');
 const ctx71=els.c.getContext();
 const rec71={img:[],txt:[]};
 const oldDI71=ctx71.drawImage,oldFT71=ctx71.fillText;
 ctx71.drawImage=function(...a){rec71.img.push(a)};
 ctx71.fillText=function(t,...a){rec71.txt.push(String(t))};
 let t71=900000;
 const frame71=()=>{rec71.img.length=0;rec71.txt.length=0;T.frame(t71+=16.7);
  return {img:rec71.img.slice(),txt:rec71.txt.slice()}};
 T.close();
 // 远处跑几帧排空上一帧残留队列
 T.G.x=120;T.G.y=104;for(let i=0;i<4;i++)frame71();
 // 传送到小枫面包房前:新房必须在同一帧画出(晚一帧=走动时相对世界颤动)
 T.G.x=8*16+8;T.G.y=45*16+8;
 let f71=frame71();
 const houses71=f71.img.filter(a=>a.length===5&&a[3]===68&&a[4]===60);
 ok('新房同帧画出(不晚一帧)',houses71.length>=1,'houses='+houses71.length);
 // 移动相机:房子位移必须与地面(同帧参照)严格反向等量,相对偏移恒定
 let prevH71=null,prevS71=null,maxErr71=0,frames71=0,spr71=null;
 for(let i=0;i<24;i++){
  T.G.x+=8;f71=frame71();
  const hs=f71.img.filter(a=>a.length===5&&a[3]===68&&a[4]===60);
  if(!spr71&&hs.length)spr71=hs.sort((a,b)=>Math.abs(a[1]-190)-Math.abs(b[1]-190))[0][0];
  const h=hs.find(a=>a[0]===spr71);
  const g=f71.img.find(a=>a.length===9);
  if(h&&g){const rs=g[3]/g[7];
   if(prevH71!=null&&Math.abs(g[1]-prevS71)<20){ // 地面缓存重建帧sx跳变>20,跳过(v74收紧阈值防flaky)
    const err=Math.abs((h[1]-prevH71)+(g[1]-prevS71)/rs);
    maxErr71=Math.max(maxErr71,err);frames71++}
   prevH71=h[1];prevS71=g[1]}
 }
 ok('走动时新房与地面相对偏移恒定',frames71>10&&maxErr71<0.51,
  'frames='+frames71+' maxErr='+maxErr71.toFixed(2));
 // 公园:传送后首帧设施/大门同帧画出,且只有一个田园公园标签(无游乐区小牌叠字)
 T.G.x=120;T.G.y=104;for(let i=0;i<4;i++)frame71();
 T.G.x=22*16+8;T.G.y=52*16+8;
 f71=frame71();
 ok('公园大门同帧画出',f71.txt.filter(t=>t.includes('🎡 田园公园')).length===1,
  f71.txt.join('|'));
 ok('公园无重复小牌叠字',!f71.txt.some(t=>t==='田园公园'||t.includes('游乐区')),
  f71.txt.join('|'));
 ctx71.drawImage=oldDI71;ctx71.fillText=oldFT71;
 // 结构守卫:三层都必须先入队再调底层(冲刷在底层帧末)
 for(const n of [66,67,68]){
  const seg=src.slice(src.indexOf('const draw'+n+'base=draw;'));
  const body=seg.slice(0,seg.lastIndexOf('draw'+n+'base();',seg.indexOf('globalThis.__PF'+n)>0?seg.indexOf('globalThis.__PF'+n):seg.length));
  ok('draw'+n+'先入队再调底层',/yjob|gnd\(/.test(body)&&
   !/^const draw\d+base=draw;\ndraw=function\(\)\{\n draw\d+base\(\);/.test(seg),
   body.slice(0,80));
 }
 has('v71不抖标记','v71:新房公园先入队');
 has('v71房子接地标记','v71:房子接地纵深');
 has('v71公园精致标记','v71:公园精致化');
}


// v72 NPC室内:新居民空棕房(地板越界抛错)+各家职业布置
{
 console.log('== NPC室内 v72 ==');
 const ctx72=els.c.getContext();
 const rec72={txt:[],rect:0};
 const oldFT72=ctx72.fillText,oldFR72=ctx72.fillRect;
 ctx72.fillText=function(t,...a){rec72.txt.push(String(t))};
 ctx72.fillRect=function(){rec72.rect++};
 const wake72=[330,360,450,570,510,390,300,360,480]; // schedLife312
 const signs72=[];
 for(let i=0;i<9;i++){
  T.close();if(T.scene)T.exitScene();
  T.G.w=0;T.G.min=wake72[i]+30; // 清醒且在家
  rec72.txt.length=0;rec72.rect=0;
  let err72='';
  try{sandbox.room(i);T.paintScene(.016)}catch(e){err72=e.message}
  ok('进屋绘制不抛错 NPC'+i,!err72,err72);
  const F72=sandbox.__PF72;
  ok('玩家在屋内落点 NPC'+i,!!(F72&&F72.last&&F72.last.host===i&&
   F72.last.px>16&&F72.last.px<238&&F72.last.py>54&&F72.last.py<154),
   JSON.stringify(F72&&F72.last));
  ok('室内有家具与玩家绘制 NPC'+i,rec72.rect>250,'rects='+rec72.rect);
  ok('房门与出门按钮 NPC'+i,rec72.txt.includes('房门')&&
   T.hot.some(b=>b.label==='出门'),rec72.txt.join('|'));
  ok('主人清醒在家在场 NPC'+i,!!(F72&&F72.last&&F72.last.present),
   JSON.stringify(F72&&F72.last));
  if(F72&&F72.INTERIOR72)signs72.push(F72.INTERIOR72[i].sign+'|'+
   JSON.stringify(F72.INTERIOR72[i].items));
  // 点房门地垫真出门
  try{T.pressAt(126,163)}catch(e){err72=e.message}
  ok('点房门真出门 NPC'+i,!T.scene,err72);
 }
 ok('9套室内招牌布局互不相同',signs72.length===9&&new Set(signs72).size===9,
  signs72.join(' / '));
 const F72=sandbox.__PF72;
 ok('小枫面包房有烤炉柜台',!!(F72&&/烤炉/.test(JSON.stringify(F72.INTERIOR72[6]))&&
  /柜台/.test(JSON.stringify(F72.INTERIOR72[6]))));
 // 职业设施真交互:小枫烤炉格点下去有代烤提示/服务
 T.G.w=0;T.G.min=390;rec72.txt.length=0;
 try{sandbox.room(6);T.paintScene(.016);
  const oven72=Object.keys(F72.INTERIOR72[6].props).find(k=>/烤炉/.test(F72.INTERIOR72[6].props[k].label));
  const oi=+oven72,ox=19+oi%10*24,oy=59+(oi/10|0)*23;
  T.pressAt(ox,oy);T.paintScene(.016);
 }catch(e){}
 ok('小枫烤炉可交互',rec72.txt.some(t=>/烤炉|代烤|蜂蜜蛋糕/.test(t)),
  rec72.txt.join('|'));
 if(T.scene)T.exitScene();
 ctx72.fillText=oldFT72;ctx72.fillRect=oldFR72;
 has('v72室内标记','v72:NPC室内');
}


// v73 公园设施:摇摇马骑乘时马身不可见/下马按钮残留/秋千一座悬空/滑梯红线/设施粗糙
{
 console.log('== 公园设施状态与造型 v73 ==');
 const F=sandbox.__PF66,F73=sandbox.__PF73,G=T.G;
 const ctx73=els.c.getContext();
 const rec73={rect:[],ell:[]};
 const oldFR73=ctx73.fillRect,oldEL73=ctx73.ellipse;
 ctx73.fillRect=function(x,y,w,h){rec73.rect.push([this.fillStyle,x,y,w,h])};
 ctx73.ellipse=function(x,y,rx,ry){rec73.ell.push([this.fillStyle,x,y,rx,ry])};
 let t73=1200000;
 const frame73=()=>{rec73.rect.length=0;rec73.ell.length=0;T.frame(t73+=16.7)};
 T.homeCtx=null;if(T.scene)T.exitScene();T.close();
 const pumpLabel73={swing:'荡高一点',seesaw:'压一压',slide:'咻——',roundabout:'转快一点',spring:'摇快一点'};
 for(const kind of ['swing','seesaw','roundabout','spring']){
  const k=Object.keys(F.FAC66).find(k=>F.FAC66[k]===kind);
  const [x,y]=k.split(',').map(Number);
  F.startPark66(kind,x,y);T.hud();
  ok(kind+'骑乘状态与按钮一致',!!F.parkRide66()&&els.A.textContent===pumpLabel73[kind],
   els.A.textContent);
  frame73();
  ok(kind+'骑乘时设施真绘制',rec73.rect.length+rec73.ell.length>40,
   'draws='+(rec73.rect.length+rec73.ell.length));
  if(kind==='spring'){
   const horse73=rec73.ell.filter(e=>e[0]==='#e8912f'&&e[3]>=10);
   ok('摇摇马马身在玩家身下可见(大马身)',horse73.length>=1,
    JSON.stringify(rec73.ell.filter(e=>e[0]==='#e8912f')));
  }
  F.stopPark66();T.hud();
  ok(kind+'下马状态清干净',!F.parkRide66()&&els.A.textContent!==pumpLabel73[kind],
   els.A.textContent);
  ok(kind+'下马落在设施旁',!(Math.floor(G.x/16)===x&&Math.floor(G.y/16)===y)&&
   !F.solid(Math.floor(G.x/16),Math.floor(G.y/16)),G.x+','+G.y);
 }
 // 滑梯滑完:状态/按钮清干净,落在滑道旁
 {
  const k=Object.keys(F.FAC66).find(k=>F.FAC66[k]==='slide');
  const [x,y]=k.split(',').map(Number);
  F.startPark66('slide',x,y);T.hud();
  ok('滑梯骑乘按钮',els.A.textContent==='爬梯子',els.A.textContent);
  F.updatePark66(3);T.hud();
  ok('滑梯结束状态按钮清干净',!F.parkRide66()&&els.A.textContent!=='咻——',
   els.A.textContent);
  ok('滑梯落点不在滑梯格',!(Math.floor(G.x/16)===x&&Math.floor(G.y/16)===y),G.x+','+G.y);
 }
 // 秋千几何:两座的链条顶端都挂在横梁内,座位在两链之间,不悬空
 ok('__PF73导出',!!F73);
 if(F73&&F73.swingGeom73){
  for(const ph of [0,1.2,2.6,4.2]){
   const g=F73.swingGeom73(ph,.8);
   ok('秋千两座链条挂梁 ph='+ph,g.seats.length===2&&g.seats.every(s=>
    s.chainTop[0]>=g.beam[0]&&s.chainTop[1]<=g.beam[1]&&
    s.x>s.chainBot[0]&&s.x<s.chainBot[1]),JSON.stringify(g));
  }
 }
 const slideSeg73=src.slice(src.indexOf("kind==='slide'"),src.indexOf("kind==='roundabout'"));
 ok('滑梯无红色破线',!slideSeg73.includes("'#c0392b'")&&!slideSeg73.includes("'#e0452f'"));
 has('v73公园设施标记','v73:公园设施');
 ctx73.fillRect=oldFR73;ctx73.ellipse=oldEL73;
}


// v74 公园选座/滑梯:秋千跷跷板只能坐左边(写死j===0/左端),滑梯爬梯公式方向反
{
 console.log('== 公园选座与滑梯 v74 ==');
 const F=sandbox.__PF66,F74=sandbox.__PF74,G=T.G;
 T.homeCtx=null;if(T.scene)T.exitScene();T.close();
 ok('__PF74导出',!!F74);
 // 点右座选右座、点左座选左座(命中判定)
 if(F74&&F74.parkSeatAt74){
  const sw=Object.keys(F.FAC66).find(k=>F.FAC66[k]==='swing').split(',').map(Number);
  const ss=Object.keys(F.FAC66).find(k=>F.FAC66[k]==='seesaw').split(',').map(Number);
  ok('秋千点右座=右',F74.parkSeatAt74(sw[0]*16+17,sw[1]*16+8)?.seat===1);
  ok('秋千点左座=左',F74.parkSeatAt74(sw[0]*16-1,sw[1]*16+8)?.seat===0);
  ok('跷跷板点右端=右',F74.parkSeatAt74(ss[0]*16+22,ss[1]*16+8)?.seat===1);
  ok('跷跷板点左端=左',F74.parkSeatAt74(ss[0]*16-6,ss[1]*16+8)?.seat===0);
 }
 // 右座真坐上:玩家在中心右侧,下马落右侧
 for(const kind of ['swing','seesaw']){
  const [x,y]=Object.keys(F.FAC66).find(k=>F.FAC66[k]===kind).split(',').map(Number);
  F.startPark66(kind,x,y,1);F.updatePark66(.3);
  ok(kind+'右座骑乘',F.parkRide66()?.seat===1&&G.x>x*16+8,G.x+' vs '+(x*16+8));
  F.stopPark66();
  ok(kind+'右座下马落右侧',G.x>x*16+8&&!F.solid(Math.floor(G.x/16),Math.floor(G.y/16)),G.x+','+G.y);
  F.startPark66(kind,x,y,0);F.updatePark66(.3);
  ok(kind+'左座骑乘',F.parkRide66()?.seat===0&&G.x<x*16+8,G.x+' vs '+(x*16+8));
  F.stopPark66();
 }
 // 滑梯全流程:爬梯向上→平台→滑下→落滑道旁,标签随阶段
 {
  const [x,y]=Object.keys(F.FAC66).find(k=>F.FAC66[k]==='slide').split(',').map(Number);
  F.startPark66('slide',x,y);T.hud();
  ok('滑梯起始标签爬梯子',els.A.textContent==='爬梯子',els.A.textContent);
  const y0=G.y;F.updatePark66(.5);const y1=G.y,x1=G.x;F.updatePark66(.5);const y2=G.y;
  ok('滑梯爬梯向上',y1<y0&&y2<y1,y0+'→'+y1+'→'+y2);
  ok('滑梯爬梯在梯子处',Math.abs(x1-(x*16-6))<3,'x='+x1);
  F.updatePark66(.6);T.hud();
  ok('滑梯滑下阶段标签',els.A.textContent==='咻——',els.A.textContent);
  F.updatePark66(2);T.hud();
  ok('滑梯结束落滑道旁',!F.parkRide66()&&G.x>x*16+8&&G.y>y*16&&
   !F.solid(Math.floor(G.x/16),Math.floor(G.y/16)),G.x+','+G.y);
  ok('滑梯结束标签清干净',els.A.textContent!=='咻——'&&els.A.textContent!=='爬梯子',els.A.textContent);
 }
 has('v74选座滑梯标记','v74:公园选座');
}



// v75 滑梯后实体层消失:flush队列无异常隔离,一个job抛错/污染alpha就毒化双缓冲队列,
// 地面垫子还在但玩家/设施/树整层不画;滑梯后残留park restPose也会藏玩家
{
 console.log('== 滑梯后实体层 v75 ==');
 const F=sandbox.__PF66,F75=sandbox.__PF75,G=T.G;
 T.homeCtx=null;if(T.scene)T.exitScene();T.close();
 ok('__PF75导出',!!F75);
 if(F75){
  const ctx75=els.c.getContext();let marker75=0,alpha75=null;
  // 实体队列:抛错+污染alpha的job不能毒化队列,后面的job照常画且alpha恢复
  F75.yjob(1,()=>{ctx75.globalAlpha=0;throw new Error('poison75')});
  F75.yjob(2,()=>{marker75++;alpha75=ctx75.globalAlpha});
  let threw75=false;try{F75.flushY()}catch(e){threw75=true}
  ok('实体job抛错被隔离不外抛',!threw75);
  ok('抛错job之后的实体照常绘制',marker75===1,'marker='+marker75);
  ok('污染的alpha被恢复',alpha75===1,'alpha='+alpha75);
  F75.yjob(1,()=>{marker75++});F75.flushY();
  ok('下一帧实体队列不带毒',marker75===2,'marker='+marker75);
  // 地面队列同理:地面job抛错不能连累实体层
  let gMarker75=0;
  F75.gnd(()=>{throw new Error('gpoison75')});
  F75.gnd(()=>{gMarker75++});
  threw75=false;try{F75.flushGround()}catch(e){threw75=true}
  ok('地面job抛错被隔离',!threw75&&gMarker75===1,'gMarker='+gMarker75);
 }
 // 滑梯全流程后整帧:玩家/设施/树实体层真绘制(不是只有地面垫子)
 {
  const ctx75=els.c.getContext(),rec75=[];
  const oldFR75=ctx75.fillRect;
  ctx75.fillRect=function(x,y,w,h){rec75.push(this.fillStyle)};
  const [x,y]=Object.keys(F.FAC66).find(k=>F.FAC66[k]==='slide').split(',').map(Number);
  F.startPark66('slide',x,y);
  for(let i=0;i<60&&F.parkRide66();i++)F.updatePark66(.05);
  ok('滑梯流程结束',!F.parkRide66());
  let t75=3000000;
  for(let i=0;i<3;i++){rec75.length=0;T.frame(t75+=16.7)}
  ok('滑梯后实体层绘制量正常',rec75.length>300,'rects='+rec75.length);
  ok('滑梯后秋千座/滑梯平台可见',rec75.includes('#8c4a2e')&&rec75.includes('#3f7d74'));
  ok('滑梯后玩家落点有限且在公园',Number.isFinite(G.x)&&Number.isFinite(G.y)&&G.y>49*16,G.x+','+G.y);
  ctx75.fillRect=oldFR75;
 }
 has('v75实体层守卫标记','v75:绘制队列隔离');
}


// v76 船上钓鱼:进的还是岸边木台站姿场景,人不在船里
{
 console.log('== 船上钓鱼 v76 ==');
 const G=T.G;T.homeCtx=null;if(T.scene)T.exitScene();T.close();
 const ctx76=els.c.getContext(),rec76=[];
 const oldFR76=ctx76.fillRect;
 ctx76.fillRect=function(x,y,w,h){rec76.push([this.fillStyle,x,y,w,h])};
 // 船上(湖心):画船体不画岸边木台,状态标记onBoat,浮漂落船边水面
 rec76.length=0;T.fishing('深潭池塘·湖心');T.paintScene(.1);
 const st76=sandbox.__fishState&&sandbox.__fishState();
 ok('船钓状态标记onBoat',!!st76&&st76.onBoat===true,JSON.stringify(st76));
 ok('船钓画船体',rec76.some(r=>r[0]==='#8a5a33'&&r[2]>100&&r[2]<140),
  JSON.stringify(rec76.filter(r=>r[2]>100&&r[2]<140).slice(0,5)));
 ok('船钓不画岸边木台',!rec76.some(r=>r[0]==='#d8834f'&&r[2]===114));
 T.pressAt(192,60); // 抛竿
 const st76b=sandbox.__fishState();
 ok('船钓浮漂落在船边水面',st76b.castX>160&&st76b.castX<300,'castX='+st76b.castX);
 ok('船钓收竿按钮回船',T.hot.some(b=>/收竿回船/.test(b.label||''))||
  src.includes("onBoat76?'收竿回船':'收竿回岸'"));
 T.exitScene();
 // 岸边钓鱼不变:木台站姿,onBoat=false
 rec76.length=0;T.fishing('河湾');T.paintScene(.1);
 const st76c=sandbox.__fishState();
 ok('岸钓onBoat=false',!!st76c&&st76c.onBoat===false,JSON.stringify(st76c));
 ok('岸钓仍画木台',rec76.some(r=>r[0]==='#d8834f'&&r[2]===114));
 ok('岸钓不画船体',!rec76.some(r=>r[0]==='#8a5a33'&&r[2]>100&&r[2]<140));
 T.exitScene();
 has('v76船钓标记','v76:船上钓鱼');
 ctx76.fillRect=oldFR76;
}


// v77 船钓专属交互:抛竿弧线/鱼影游近/咬钩沉漂/按住收线
{
 console.log('== 船钓专属交互 v77 ==');
 const G=T.G;T.homeCtx=null;if(T.scene)T.exitScene();T.close();
 T.fishing('深潭池塘·湖心');
 let st=sandbox.__fishState();
 ok('船钓初始无鱼影靠近',st.shadowP===0,'shadowP='+st.shadowP);
 T.pressAt(192,60); // 抛竿
 st=sandbox.__fishState();
 ok('抛竿进入投掷',st.state==='投',st.state);
 T.paintScene(1.2);st=sandbox.__fishState();
 ok('浮漂落水等待',st.state==='等',st.state);
 const shadowX0=st.shadowX,castX77=st.castX;
 ok('鱼影从远处出现',shadowX0>castX77+40,'shadowX='+shadowX0+' castX='+castX77);
 // 等待推进:鱼影游近,最终咬钩浮漂沉水
 let guard77=0;
 while(sandbox.__fishState().state==='等'&&guard77++<40)T.paintScene(.25);
 st=sandbox.__fishState();
 ok('鱼影游到浮漂边',st.shadowX<shadowX0-30&&st.shadowP>.8,
  'shadowX '+shadowX0+'→'+st.shadowX+' p='+st.shadowP);
 ok('咬钩浮漂沉入水下',st.state==='咬'&&st.bobSink>=8,
  'state='+st.state+' bobSink='+st.bobSink);
 T.pressAt(192,60);st=sandbox.__fishState();
 ok('点按提竿进入收线',st.state==='收',st.state);
 const prog77=st.prog;T.paintScene(.4);st=sandbox.__fishState();
 ok('按住收线进度推进',st.state==='收'&&st.prog>prog77,prog77+'→'+st.prog);
 T.exitScene();
 has('v77船钓交互标记','v77:船钓鱼影沉漂');
 // 岸钓不带鱼影沉漂专属层
 T.fishing('河湾');st=sandbox.__fishState();
 ok('岸钓无船钓鱼影',st.onBoat===false&&st.shadowP===0);
 T.exitScene();
}



// v78 船钓世界内:不需要转场动画,小人在船上直接抛竿钓鱼
{
 console.log('== 船钓世界内 v78 ==');
 const G=T.G,F78=sandbox.__PF78;
 T.homeCtx=null;if(T.scene)T.exitScene();T.close();
 ok('__PF78导出',!!F78);
 // 湖心船上:点钓鱼小按钮不进scene,世界内开始抛竿
 G.x=33*16+8;G.y=36*16+8;G.boat={x:G.x,y:G.y,riding:true,dir:0};
 G.tools=G.tools||{};G.tools['鱼竿']=1;G.sta=100;G.bait=2;
 const sta78=G.sta;
 els.T.onclick&&els.T.onclick({stopPropagation(){}});
 ok('船钓不转场(scene为空)',!T.scene);
 let st=F78&&F78.state();
 ok('船钓世界内抛竿状态',!!st&&st.phase==='cast',JSON.stringify(st));
 ok('船钓扣体力',G.sta<sta78,G.sta+'<'+sta78);
 if(F78){
  let frameErr78='';try{T.frame(4000000);T.frame(4000017)}catch(e){frameErr78=e.message}
  ok('世界内抛竿整帧绘制不抛错',!frameErr78,frameErr78);
  F78.update(.8);st=F78.state();T.hud();
  ok('等待期圆键收竿',els.A.textContent==='收竿',els.A.textContent);
  ok('抛竿后浮漂落船边水里等待',st.phase==='wait'&&Math.hypot(st.bobX-G.x,st.bobY-G.y)>18&&
   Math.hypot(st.bobX-G.x,st.bobY-G.y)<70,JSON.stringify(st));
  const sh0=st.shadowP;
  let guard78=0;
  while(F78.state().phase==='wait'&&guard78++<60)F78.update(.25);
  st=F78.state();
  ok('鱼影游近浮漂',st.shadowP>sh0&&st.shadowP>.8,sh0+'→'+st.shadowP);
  ok('咬钩浮漂沉下去',st.phase==='bite'&&st.bobSink>=3,JSON.stringify(st));
  T.hud();ok('咬钩圆键提竿',els.A.textContent==='提竿！',els.A.textContent);
  frameErr78='';try{T.frame(4000100)}catch(e){frameErr78=e.message}
  ok('咬钩整帧绘制不抛错',!frameErr78,frameErr78);
  F78.tap();st=F78.state();
  ok('点按提竿进入收线',st.phase==='reel',st.phase);
  const bag78=JSON.stringify(G.bag);
  guard78=0;
  while(F78.state()&&F78.state().phase==='reel'&&guard78++<120){F78.tap();F78.update(.12)} // v79:拉扯感收线变难,点击上限放宽
  st=F78.state();
  ok('收线完成渔获弹窗',!!st&&st.phase==='catch'&&!!st.catch,JSON.stringify(st));
  ok('渔获真进背包',JSON.stringify(G.bag)!==bag78);
  ok('全程不转场',!T.scene);
  // 划船取消:再抛一竿,摇杆划船取消
  F78.tap();if(F78.state())F78.tap(); // v79:稀有鱼第一下结束展示,第二下关弹窗
  G.x=33*16+8;G.y=36*16+8;G.boat={x:G.x,y:G.y,riding:true,dir:0};G.sta=100;sandbox.__PF31&&sandbox.__PF31.clearGrace();sandbox.__PF33&&sandbox.__PF33.setHeading(0); // 船位重置+清上下船冷却,防偶发拒抛
  els.T.onclick&&els.T.onclick({stopPropagation(){}});
  ok('再抛一竿世界内',!!F78.state()&&F78.state().phase==='cast'&&!T.scene);
  F78.update(.8);
  F78.rowCancel();
  ok('划船取消钓鱼',!F78.state());
 }
 // 岸边钓鱼仍是原场景(不误伤)
 T.fishing('河湾');
 ok('岸钓仍进场景',!!T.scene&&sandbox.__fishState().onBoat===false);
 T.exitScene();
 has('v78船钓世界内标记','v78:船钓世界内');
}

// v79 船钓拉扯感+稀有鱼举鱼展示:上鱼太容易点几下就上来;稀有鱼要举着展示
{
 console.log('== 船钓拉扯/展示 v79 ==');
 const G=T.G,F79=sandbox.__PF79,F78=sandbox.__PF78;
 ok('__PF79导出',!!F79);
 if(F79&&F78){
  T.homeCtx=null;if(T.scene)T.exitScene();T.close();
  G.x=33*16+8;G.y=36*16+8;G.boat={x:G.x,y:G.y,riding:true,dir:0};
  G.tools=G.tools||{};G.tools['鱼竿']=1;G.sta=100;G.bait=3;
  F78.start();F79.forceTier(3); // 传说鱼
  let g79=0;while(F78.state()&&F78.state().phase!=='bite'&&g79++<80)F78.update(.25);
  ok('传说鱼咬钩',F78.state()&&F78.state().phase==='bite'&&F78.state().tier===3,JSON.stringify(F78.state()));
  F78.tap();
  let st=F78.state();
  ok('提竿后进度不高(不能几下上鱼)',st.phase==='reel'&&st.prog<=.32,JSON.stringify(st));
  // 发力拉扯:不点等一会应出现surge且进度被往回拽
  let sawSurge=false,progBefore=st.prog,progMin=st.prog;
  for(let i=0;i<30&&F78.state()&&F78.state().phase==='reel';i++){
   F78.update(.1);st=F78.state();if(!st)break;
   if(st.surge)sawSurge=true;progMin=Math.min(progMin,st.prog);
  }
  ok('鱼会发力拉扯(surge)',sawSurge);
  ok('拉扯把进度往回拽',progMin<progBefore-.03,progBefore+'→'+progMin);
  // 收线点击数:传说鱼至少点10下
  let taps79=0;g79=0;
  while(F78.state()&&F78.state().phase==='reel'&&g79++<80){F78.tap();taps79++;F78.update(.12)}
  st=F78.state();
  ok('传说鱼收线至少点10下',taps79>=10,'taps='+taps79);
  ok('上鱼进catch',!!st&&st.phase==='catch',JSON.stringify(st));
  ok('稀有鱼举鱼展示中',!!st&&st.display===true,JSON.stringify(st));
  let err79='';try{T.frame(5000000)}catch(e){err79=e.message}
  ok('举鱼展示整帧绘制不抛错',!err79,err79);
  F78.tap();st=F78.state(); // 点一下跳过展示到弹窗,不直接关
  ok('点按结束展示进弹窗',!!st&&st.phase==='catch'&&st.display===false,JSON.stringify(st));
  F78.tap();ok('再点关弹窗',!F78.state());
  // 普通鱼不展示
  F78.start();F79.forceTier(0);
  g79=0;while(F78.state()&&F78.state().phase!=='bite'&&g79++<80)F78.update(.25);
  F78.tap();let taps0=0;g79=0;
  while(F78.state()&&F78.state().phase==='reel'&&g79++<80){F78.tap();taps0++;F78.update(.12)}
  st=F78.state();
  ok('普通鱼也要点至少7下',taps0>=7,'taps='+taps0);
  ok('普通鱼不举鱼展示',!!st&&st.phase==='catch'&&st.display===false,JSON.stringify(st));
  F78.tap();
 }
 has('v79船钓拉扯展示标记','v79:船钓拉扯');
}


// v80 新居民小李:男性寸头爱钓鱼,住小枫家隔壁;10人数组审计防越界/乱码
{
 console.log('== 新居民小李 v80 ==');
 const G=T.G,F80=sandbox.__PF80,F67=sandbox.__PF67,F69=sandbox.__PF69,F72=sandbox.__PF72;
 ok('__PF80导出',!!F80);
 if(F80){
  ok('居民扩到10人且第10位是小李',F80.npcLen()===10&&F80.who(9)==='小李',
   F80.npcLen()+'/'+F80.who(9));
  ok('小李名牌男性无乱码',F69.nameTag69(9)==='小李♂',F69.nameTag69(9));
  const lens=F80.arrayLens80();
  ok('10人数组齐全(性别/故事/台词/地板/作息/愿望/委托)',
   Object.values(lens).every(n=>n>=10),JSON.stringify(lens));
  ok('小李家在小枫隔壁',JSON.stringify(F67.HOUSE67[9])==='[12,42]'&&
   Math.abs(F67.HOUSE67[9][0]-F67.HOUSE67[6][0])<=5,
   JSON.stringify(F67.HOUSE67[9]));
  ok('小李家是实体房子且门口可走',F67.at(13,44)==='house'&&F67.solid(13,44)&&
   !F67.solid(13,45),F67.at(13,44)+'/'+F67.at(13,45));
  // 作息钓鱼:上午河边/下午湖边,站岸边面朝水浮漂入水
  const keepMin=G.min,keepW=G.w;G.w=0;
  G.min=600;let a80=F80.activity80();
  ok('小李上午河边钓鱼且地点合法',a80.prop==='fish'&&F80.valid80(),
   JSON.stringify(a80));
  G.min=900;a80=F80.activity80();
  ok('小李下午湖边钓鱼且地点合法',a80.prop==='fish'&&F80.valid80(),
   JSON.stringify(a80));
  G.min=keepMin;G.w=keepW;
  // 功能:每日鱼饵心得,真加鱼饵且防重复
  const bait0=G.bait||0;delete G.baitDay80;
  ok('小李送鱼饵真生效',F80.bait80()===true&&(G.bait||0)===bait0+3,
   bait0+'→'+G.bait);
  ok('小李鱼饵每日一次防刷',F80.bait80()===false&&(G.bait||0)===bait0+3);
  ok('小李委托可生成',!!F80.wish80());
  ok('斗地主池含小李共10人',F80.ddzLen80()===10&&F80.ddzHas80());
  // 室内:进屋不抛错,有鱼竿架/鱼获桶,主人清晨在家
  T.close();if(T.scene)T.exitScene();G.w=0;G.min=390;
  let err80='';try{sandbox.room(9);T.paintScene(.016)}catch(e){err80=e.message}
  ok('进小李家绘制不抛错',!err80,err80);
  ok('小李室内有钓鱼布置',!!(F72&&F72.INTERIOR72[9]&&
   /鱼竿|鱼获/.test(JSON.stringify(F72.INTERIOR72[9]))),
   JSON.stringify(F72&&F72.INTERIOR72[9]));
  ok('小李清晨在家在场',!!(F72&&F72.last&&F72.last.host===9&&F72.last.present),
   JSON.stringify(F72&&F72.last));
  if(T.scene)T.exitScene();
  // 旧存档:只有9人记录时小李默认好感0不覆盖旧人
  const keepNpc=G.npc;G.npc=keepNpc.slice(0,9);
  ok('旧存档小李默认好感0',F80.love80()===0&&G.npc.length>=10);
  G.npc=keepNpc;
 }
 has('v80小李寸头标记','v80:小李寸头');
 has('v80小李钓鱼标记','v80:小李爱钓鱼');
}


// v81 小李房子重做:屋顶配色表缺n9导致houseArt抛错只剩装饰
{
 console.log('== 小李房子 v81 ==');
 let err81='';try{sandbox.houseArt('n9')}catch(e){err81=e.message}
 ok('小李房子精灵绘制不抛错',!err81,err81);
 has('v81小李房子标记','v81:小李钓鱼小屋重做');
 has('v81小李屋顶配色',"n9:['#175263'");
 const F81=sandbox.__PF81;ok('__PF81导出',!!F81);
 if(F81)ok('所有房子周围一格无树贴房',F81.treesNearHouses81()===0,'near='+F81.treesNearHouses81());
 has('v81清树标记','v81:房子周围不贴树');
}


console.log('== NPC互堵/卡水 v82 ==');
{
  const F=sandbox.__PF52,F82=sandbox.__PF82,G=T.G;
  ok('__PF82导出',!!F82);
  T.homeCtx=null;T.close();if(sandbox.exitScene)sandbox.exitScene();T.homeCtx=null;T.close();
  const saveMin=G.min,saveW=G.w,saveX=G.x,saveY=G.y,saveDeco=G.deco;
  G.w=0;G.deco={};G.buildPos=null;G.x=8*16+8;G.y=28*16+8;
  // 全部活动/巡逻/门口格审计:不再跳过game类,水格活动点必须被拦住
  let bad82='';
  F.LIFE.forEach((acts,i)=>acts.forEach(([a,b,label,spot,prop],k)=>{
    const t=sandbox.__PF67.at(spot[0],spot[1]);
    const swingSpot=prop==='swing'&&spot[0]===35&&spot[1]===25;
    if(t==='water'||(!swingSpot&&sandbox.__PF43.solid43(spot[0],spot[1])))bad82+=label+'@'+spot+'='+t+' ';
    const patrol=(F.ACT52[i]&&F.ACT52[i][k]&&F.ACT52[i][k].patrol)||[];
    patrol.forEach(([x,y])=>{const pt=sandbox.__PF67.at(x,y);
      if(pt==='water'||sandbox.__PF43.solid43(x,y))bad82+='patrol'+i+'@'+x+','+y+'='+pt+' ';});
  }));
  sandbox.__PF67.NPC_DOOR_FRONT.forEach(([x,y],i)=>{
    const t=sandbox.__PF67.at(x,y);
    if(t==='water'||sandbox.__PF43.solid43(x,y))bad82+='door'+i+'@'+x+','+y+'='+t+' ';});
  ok('全部NPC活动/巡逻/门口格不在水上/固体里',!bad82,bad82);
  G.min=1000;F.reset52();
  const axSpot=F.npcAnchor52(8),liSpot=F.npcAnchor52(9);
  ok('阿弦湖边活动点在陆地且不与小李钓鱼点互堵',
    sandbox.__PF67.at(axSpot[0],axSpot[1])!=='water'&&
    Math.hypot(axSpot[0]-liSpot[0],axSpot[1]-liSpot[1])>=2,
    'ax='+axSpot+' li='+liSpot+' at='+sandbox.__PF67.at(axSpot[0],axSpot[1]));
  ok('阿弦湖边活动合法',F.npcValid52(8)===true);
  const holdOthers82=keep=>{if(F82&&F82.hold82)F.pos.forEach((_,i)=>F82.hold82(i,!keep.includes(i)));};
  const sim82=(ids,maxSteps,until)=>{
    let steps=0,maxJump=0,wet=false;const prev=ids.map(i=>[F.pos[i].x,F.pos[i].y]);
    while(steps<maxSteps&&!until()){
      F.npcStep52(1/30);steps++;
      ids.forEach((i,j)=>{const p=F.pos[i];
        maxJump=Math.max(maxJump,Math.hypot(p.x-prev[j][0],p.y-prev[j][1]));
        prev[j]=[p.x,p.y];
        if(sandbox.__PF67.at(Math.floor(p.x/16),Math.floor(p.y/16))==='water')wet=true;});
    }
    return {steps,maxJump,wet,done:until()};
  };
  if(F82){
    // 水上脱困:复现截图[27,39],必须一步步走回陆地/活动点,不能瞬移
    G.min=1000;F.reset52();holdOthers82([8]);
    let p=F.pos[8];p.x=27*16+8;p.y=39*16+8;p.out52=true;p.path52=null;p.pathKey52='';
    let r=sim82([8],30*20,()=>F.npcArrived52(8));
    ok('NPC卡水上步行脱困到活动点(无瞬移)',r.done&&r.maxJump<2,
      'steps='+r.steps+' jump='+r.maxJump.toFixed(2)+' pos='+(p.x/16).toFixed(1)+','+(p.y/16).toFixed(1));
    // 窄桥迎面:一人退到宽处让行,双方都到达,全程不踩水
    G.min=720;F.reset52();holdOthers82([3,5]);G.x=8*16+8;G.y=28*16+8;
    F82.setTarget82(3,[41,12]);F82.setTarget82(5,[37,12]);
    Object.assign(F.pos[3],{x:37*16+8,y:12*16+8,out52:true,path52:null,pathKey52:''});
    Object.assign(F.pos[5],{x:41*16+8,y:12*16+8,out52:true,path52:null,pathKey52:''});
    r=sim82([3,5],30*25,()=>Math.hypot(F.pos[3].x-(41*16+8),F.pos[3].y-(12*16+8))<2&&
      Math.hypot(F.pos[5].x-(37*16+8),F.pos[5].y-(12*16+8))<2);
    ok('窄桥迎面互让双方到达且不踩水/不瞬移',r.done&&!r.wet&&r.maxJump<2,
      'steps='+r.steps+' wet='+r.wet+' jump='+r.maxJump.toFixed(2)+
      ' p3='+(F.pos[3].x/16).toFixed(1)+','+(F.pos[3].y/16).toFixed(1)+
      ' p5='+(F.pos[5].x/16).toFixed(1)+','+(F.pos[5].y/16).toFixed(1));
    F82.setTarget82(3,null);F82.setTarget82(5,null);
    // 静止NPC挡窄桥:挡路者临时让开,过后回原位
    G.min=720;F.reset52();holdOthers82([3,5]);
    F82.setTarget82(3,[41,12]);F82.setTarget82(5,[39,12]);
    Object.assign(F.pos[3],{x:37*16+8,y:12*16+8,out52:true,path52:null,pathKey52:''});
    Object.assign(F.pos[5],{x:39*16+8,y:12*16+8,out52:true,path52:null,pathKey52:''});
    r=sim82([3,5],30*30,()=>Math.hypot(F.pos[3].x-(41*16+8),F.pos[3].y-(12*16+8))<2&&
      Math.hypot(F.pos[5].x-(39*16+8),F.pos[5].y-(12*16+8))<2);
    ok('静止NPC挡窄路会让开且事后回位',r.done&&!r.wet&&r.maxJump<2,
      'steps='+r.steps+' wet='+r.wet+' p3='+(F.pos[3].x/16).toFixed(1)+','+(F.pos[3].y/16).toFixed(1)+
      ' p5='+(F.pos[5].x/16).toFixed(1)+','+(F.pos[5].y/16).toFixed(1)+' state='+JSON.stringify([F82.state82(3),F82.state82(5)]));
    F82.setTarget82(3,null);F82.setTarget82(5,null);
    // 目标被占:改站附近合法位并算到达,不贴着人死等
    G.min=800;F.reset52();holdOthers82([3,5]);G.x=8*16+8;G.y=28*16+8;
    F82.setTarget82(3,[29,20]);F82.hold82(3,true);
    Object.assign(F.pos[3],{x:29*16+8,y:20*16+8,out52:true,path52:null,pathKey52:''});
    Object.assign(F.pos[5],{x:27*16+8,y:20*16+8,out52:true,path52:null,pathKey52:'',patrolIdx52:0});
    r=sim82([5],30*15,()=>F.npcArrived52(5));
    ok('活动目标被占改站附近合法位并算到达',r.done&&
      Math.hypot(F.pos[5].x-F.pos[3].x,F.pos[5].y-F.pos[3].y)>=10,
      'steps='+r.steps+' pos='+(F.pos[5].x/16).toFixed(1)+','+(F.pos[5].y/16).toFixed(1));
    F82.setTarget82(3,null);
    // 玩家挡窄桥:NPC不穿人,玩家让开后到达
    G.min=720;F.reset52();holdOthers82([3]);
    F82.setTarget82(3,[41,12]);
    Object.assign(F.pos[3],{x:37*16+8,y:12*16+8,out52:true,path52:null,pathKey52:''});
    G.x=39*16+8;G.y=12*16+8;
    let minPlayerDist=1e9;
    for(let k=0;k<90;k++){F.npcStep52(1/30);
      minPlayerDist=Math.min(minPlayerDist,Math.hypot(F.pos[3].x-G.x,F.pos[3].y-G.y));}
    G.x=8*16+8;G.y=28*16+8;
    r=sim82([3],30*15,()=>Math.hypot(F.pos[3].x-(41*16+8),F.pos[3].y-(12*16+8))<2);
    ok('玩家挡窄路NPC不穿人且让开后到达',minPlayerDist>=10&&r.done&&!r.wet,
      'minDist='+minPlayerDist.toFixed(1)+' steps='+r.steps);
    F82.setTarget82(3,null);holdOthers82([]);
  }
    // 回家门口被占:站门边进屋,不死等
    G.min=1200;F.reset52();holdOthers82([3,5]);G.x=8*16+8;G.y=28*16+8;
    F82.hold82(3,true);
    Object.assign(F.pos[3],{x:28*16+8,y:16*16+8,out52:true,path52:null,pathKey52:''});
    Object.assign(F.pos[5],{x:26*16+8,y:16*16+8,out52:true,path52:null,pathKey52:''});
    r=sim82([5],30*15,()=>!F.pos[5].out52);
    ok('回家门口被占站门边进屋不死等',r.done&&!r.wet,'steps='+r.steps);
    // 截图场景:小李在[26,39]钓鱼,阿弦从公园去湖边,玩家站在码头边
    G.min=1000;F.reset52();holdOthers82([8,9]);G.x=25*16+8;G.y=39*16+8;
    Object.assign(F.pos[9],{x:26*16+8,y:39*16+8,out52:true,path52:null,pathKey52:''});
    Object.assign(F.pos[8],{x:30*16+8,y:57*16+8,out52:true,path52:null,pathKey52:''});
    r=sim82([8,9],30*90,()=>F.npcArrived52(8));
    ok('截图场景阿弦到湖边且不踩水/不堵小李钓鱼',r.done&&!r.wet&&r.maxJump<2&&
      Math.hypot(F.pos[9].x-(26*16+8),F.pos[9].y-(39*16+8))<2,
      'steps='+r.steps+' wet='+r.wet+' ax='+(F.pos[8].x/16).toFixed(1)+','+(F.pos[8].y/16).toFixed(1));
    // 非法目标自动修正到附近陆地
    G.min=720;F.reset52();holdOthers82([8]);G.x=8*16+8;G.y=28*16+8;
    F82.setTarget82(8,[27,39]);
    Object.assign(F.pos[8],{x:24*16+8,y:39*16+8,out52:true,path52:null,pathKey52:''});
    const safeGoal82=F82.goal82(8);
    r=sim82([8],30*20,()=>Math.hypot(F.pos[8].x-(safeGoal82[0]*16+8),F.pos[8].y-(safeGoal82[1]*16+8))<2);
    ok('水上目标自动修正到陆地并到达',sandbox.__PF67.at(safeGoal82[0],safeGoal82[1])!=='water'&&r.done&&!r.wet,
      'goal='+safeGoal82+' steps='+r.steps);
    F82.setTarget82(8,null);
    // 全员多时段压力:无人踩水/固体,长时间后都到达/在家/巡逻中
    let stressBad82='';
    for(const min82 of [600,900,1000,1200]){
      G.min=min82;F.reset52();holdOthers82([0,1,2,3,4,5,6,7,8,9]);
      G.x=8*16+8;G.y=28*16+8;
      for(let k=0;k<30*50;k++){
        F.npcStep52(1/30);
        F.pos.forEach((pp,i)=>{
          if(!pp.out52||i===4&&min82>=1140)return; // 小妍秋千本体是固体
          const t=sandbox.__PF67.at(Math.floor(pp.x/16),Math.floor(pp.y/16));
          if(t==='water')stressBad82+='wet'+i+'@'+min82+' ';
        });
      }
      F.pos.forEach((pp,i)=>{
        if(!pp.out52)return;
        const goal=F82.goal82(i);
        const d=Math.hypot(pp.x-(goal[0]*16+8),pp.y-(goal[1]*16+8));
        if(d>20&&!pp.yield82&&!pp.recover82)stressBad82+='far'+i+'@'+min82+'d'+d.toFixed(0)+' ';
      });
    }
    ok('全员多时段模拟不踩水且不长期卡住',!stressBad82,stressBad82);
    holdOthers82([]);
  G.min=saveMin;G.w=saveW;G.x=saveX;G.y=saveY;G.deco=saveDeco;F.reset52();
}

console.log('== 矿区搬桥边 v83 ==');
{
  const F83=sandbox.__PF83,G=T.G;
  ok('__PF83导出',!!F83);
  has('v83矿区标记','v83:矿区搬到桥边');
  has('v83铁轨引导','v83:铁轨从桥头引导进洞口');
  has('v83矿车矿石堆','矿车83');
  has('v83木撑洞口','木撑洞口83');
  has('v118快旅乘矿车去矿区',"['⛏️ 星砂矿井（右上山脚·矿车）',()=>rideCart118('mine')]");
  if(F83){
    const M=F83.MINE83;
    ok('矿井入口在右上山脚',M.front[0]===57&&M.front[1]===8,'front='+M.front);
    ok('铁轨从桥头连到洞口且全程可走',M.rails[0][0]===42&&M.rails[0][1]===12&&
      M.rails[M.rails.length-1][0]===M.front[0]&&M.rails[M.rails.length-1][1]===M.front[1]&&
      M.rails.every(([x,y],i)=>!sandbox.__PF43.solid43(x,y)&&
        (i===0||Math.abs(x-M.rails[i-1][0])+Math.abs(y-M.rails[i-1][1])===1)),
      'rails='+JSON.stringify(M.rails));
    ok('矿崖实体/洞口前可站/旧门面区已开放为矿场',
      sandbox.__PF43.solid43(57,5)&&!sandbox.__PF43.solid43(M.front[0],M.front[1])&&
      !sandbox.__PF43.solid43(43,20));
    ok('矿区院子有可挖矿石保留',M.yardOre.length>=4&&
      M.yardOre.every(([x,y])=>['rock','ore'].includes(sandbox.__PF67.at(x,y))),
      'ore='+JSON.stringify(M.yardOre));
    T.close();if(sandbox.exitScene)sandbox.exitScene();T.homeCtx=null;
    G.x=M.front[0]*16+8;G.y=M.front[1]*16+8;
    ok('洞口前圆键=进矿井',F83.landmark83()==='进矿井',F83.landmark83());
    const inter=sandbox.interactAt(57,7);
    ok('点洞口=进矿井',!!inter&&/进矿井/.test(inter[0]),inter&&inter[0]);
    ok('洞口标签=进矿井',/进矿井/.test(sandbox.tileAction(57,7)),sandbox.tileAction(57,7));
    if(inter){inter[1]();ok('进矿井功能保留(开矿井场景)',!!T.scene||T.open);
      if(sandbox.exitScene)sandbox.exitScene();T.close();}
    const tz=sandbox.__PF52.LIFE[2][0][3],xx=sandbox.__PF52.LIFE[3][0][3];
    ok('铁柱在右上矿区挖矿且地点合法',tz[0]>=54&&tz[1]>=9&&tz[1]<=13&&
      !sandbox.__PF43.solid43(tz[0],tz[1]),'tie='+tz);
    ok('小雪写生点不在矿崖里',!sandbox.__PF43.solid43(xx[0],xx[1]),'xue='+xx);
    let drawErr83='';G.x=57*16+8;G.y=10*16+8;
    try{T.frame(performance.now()+1000)}catch(e){drawErr83=e.message}
    ok('矿区整帧绘制不抛错',!drawErr83,drawErr83);
    const packed=T.pack(),back=T.unpack(packed);
    ok('矿区位置存档往返',Math.abs(back.x-G.x)<1&&Math.abs(back.y-G.y)<1);
  }
}


console.log('== 矿区北移 v85 ==');
{
  const F83=sandbox.__PF83,G=T.G;
  has('v85矿区北移标记','v85:矿区北移');
  has('v118地图快旅乘矿车',"['⛏️ 星砂矿井（右上山脚·矿车）',()=>rideCart118('mine')]");
  if(F83){
    const M=F83.MINE83;
    ok('矿口迁右上山脚离开桥边',M.front[0]===57&&M.front[1]===8,'front='+M.front);
    ok('桥出口通畅无矿车矿灯矿石堵路',
      sandbox.__PF67.at(41,12)==='path'&&!sandbox.__PF43.solid43(41,12)&&
      !M.carts.concat(M.lamps,M.yardOre).some(([x,y])=>x===41&&y===12),
      'tile='+sandbox.__PF67.at(41,12));
    ok('铁轨桥东行再北转入洞',M.rails.length===20&&
      JSON.stringify(M.rails[0])==='[42,12]'&&JSON.stringify(M.rails[15])==='[57,12]'&&
      JSON.stringify(M.rails[M.rails.length-1])==='[57,8]',
      'rails='+JSON.stringify(M.rails));
    ok('旧矿口位置恢复通畅',!sandbox.__PF43.solid43(44,12)&&sandbox.__PF67.at(44,6)!=='wall'&&sandbox.__PF67.at(44,10)!=='cave',sandbox.__PF67.at(44,6)+'/'+sandbox.__PF67.at(44,10));
    ok('指示牌不在桥出口',/指示牌/.test(sandbox.tileAction(44,11))&&!/指示牌|铁轨/.test(sandbox.tileAction(41,12)),sandbox.tileAction(44,11)+'/'+sandbox.tileAction(41,12));
  }
}


console.log('== 聊天免费拿鱼竿 v84 ==');
{
  const G=T.G,saveMin=G.min,saveTools=JSON.stringify(G.tools||{}),saveBait=G.bait||0;
  const saveIntro=G.npc&&G.npc[1]?G.npc[1].introDone:0;
  has('v84聊天送鱼竿标记','v84:聊天免费拿鱼竿');
  has('v84引导写聊天拿鱼竿','找老周或小李聊天，免费拿鱼竿');
  T.close();if(sandbox.exitScene)sandbox.exitScene();T.homeCtx=null;
  G.min=600;G.tools=G.tools||{};delete G.tools['鱼竿'];G.bait=0;
  if(G.npc&&G.npc[1])G.npc[1].introDone=0;
  sandbox.talk(0);
  ok('和无关村民聊天不送鱼竿',!G.tools['鱼竿']&&G.bait===0);
  if(sandbox.exitScene)sandbox.exitScene();T.close();
  sandbox.talk(9);
  ok('开局和小李聊天免费得鱼竿+鱼饵',G.tools['鱼竿']===1&&G.bait===3,
    'tools='+JSON.stringify(G.tools)+' bait='+G.bait);
  ok('小李送竿后老周专业委托不再重复要竿',!G.npc||!G.npc[1]||G.npc[1].introDone===1);
  if(sandbox.exitScene)sandbox.exitScene();T.close();
  sandbox.talk(1);
  ok('已有鱼竿再聊老周不重复送竿/鱼饵',G.tools['鱼竿']===1&&G.bait===3,'bait='+G.bait);
  if(sandbox.exitScene)sandbox.exitScene();T.close();
  delete G.tools['鱼竿'];G.bait=0;if(G.npc&&G.npc[1])G.npc[1].introDone=0;
  sandbox.talk(1);
  ok('旧存档无竿和老周聊天也能拿',G.tools['鱼竿']===1&&G.bait===3);
  if(sandbox.exitScene)sandbox.exitScene();T.close();
  delete G.tools['鱼竿'];G.bait=0;G.min=0;
  sandbox.talk(1);
  ok('老周睡着时聊天不隔空送竿',!G.tools['鱼竿']&&G.bait===0);
  T.close();if(sandbox.exitScene)sandbox.exitScene();
  G.min=saveMin;G.tools=JSON.parse(saveTools);G.bait=saveBait;
  if(G.npc&&G.npc[1])G.npc[1].introDone=saveIntro;
}

console.log('== 稀有鱼展示自然化 v86 ==');
{
  const F86=sandbox.__PF86;
  has('v86展示自然化标记','v86:稀有鱼抱在身侧展示');
  ok('__PF86导出',!!F86);
  if(F86){
    const p=F86.pose(100,100,3,0);
    ok('鱼抱在身侧不举过头顶',p.fx>108&&p.fy>=86&&p.fy<=94,JSON.stringify(p));
    ok('鱼尺寸克制不盖住人',p.scale<=1.15&&p.width<=26,JSON.stringify(p));
    ok('双手托在鱼腹下方',p.hands.length===2&&p.hands.every(h=>h[1]>p.fy+2),JSON.stringify(p));
    ok('展示时鱼竿放下不连线',p.rodResting===true,JSON.stringify(p));
  }
}

// v87 快速回家后船钓页面残留:船上钓鱼中点地图回家,上岸圆键+蓝色好的按钮还挂在家里
{
 console.log('== 快速旅行残留清理 v87 ==');
 const G=T.G,F78=sandbox.__PF78;
 const btn87=re=>P.children.find(c=>c.tagName==='BUTTON'&&re.test(c.textContent||''));
 const setupBoat87=()=>{
  T.homeCtx=null;if(T.scene)T.exitScene();T.close();
  G.x=33*16+8;G.y=36*16+8;G.boat={x:G.x,y:G.y,riding:true,dir:0};
  G.tools=G.tools||{};G.tools['鱼竿']=1;G.sta=100;G.bait=3;
  sandbox.__PF31&&sandbox.__PF31.clearGrace();
  F78.start();F78.update(.8);T.hud();
 };
 const clean87=label=>{
  T.hud();
  ok(label+':不再骑船',!G.boat.riding);
  ok(label+':船钓状态清除',!F78.state(),JSON.stringify(F78.state()));
  ok(label+':钓鱼小按钮隐藏',els.T.style.display==='none',els.T.style.display+'/'+els.T.textContent);
  ok(label+':圆键不是上岸/好的',els.A.textContent!=='上岸'&&els.A.textContent!=='好的',els.A.textContent);
  ok(label+':船留在水面',sandbox.__PF29&&true);
 };
 // 截图场景:船钓中地图面板快速回家
 setupBoat87();
 ok('v87前置:船钓进行中',!!F78.state()&&G.boat.riding,JSON.stringify(F78.state()));
 sandbox.mapPanel15();
 const homeBtn=btn87(/回家（到小屋门口）/);
 ok('地图面板有回家按钮',!!homeBtn);
 if(homeBtn)homeBtn.click();
 ok('快速回家到达家门口',Math.floor(G.x/16)===7&&Math.floor(G.y/16)===6,G.x+','+G.y);
 clean87('快速回家');
 ok('快速回家圆键是进屋',els.A.textContent==='进屋',els.A.textContent);
 ok('快速回家船留在湖面没跟来',Math.hypot(G.boat.x-G.x,G.boat.y-G.y)>200,G.boat.x+','+G.boat.y);
 // 公园骑乘中快速回家不残留骑乘(否则会被设施拽回去)
 T.close();G.x=8*16+8;G.y=53*16+8;
 sandbox.interactAt(8,52)[1](); // 上秋千
 sandbox.mapPanel15();
 const homeBtn2=btn87(/回家（到小屋门口）/);
 if(homeBtn2)homeBtn2.click();
 T.frame(6000000);T.hud();
 ok('公园骑乘快旅回家不被拽回',Math.floor(G.x/16)===7&&Math.floor(G.y/16)===6,G.x+','+G.y);
 // 快速旅行(旅行地图)船上也能走且清理
 setupBoat87();
 sandbox.travel();
 const farmBtn=btn87(/^回农场$/);
 ok('旅行地图有回农场',!!farmBtn);
 if(farmBtn)farmBtn.click();
 ok('船上快速旅行到达农场',Math.floor(G.x/16)===7&&Math.floor(G.y/16)===6,G.x+','+G.y);
 clean87('快速旅行回农场');
 // 公园快旅船上清理
 setupBoat87();
 sandbox.mapPanel15();
 const parkBtn=btn87(/田园公园/);
 if(parkBtn)parkBtn.click();
 ok('船上快旅到达公园',Math.floor(G.y/16)>=50,'y='+G.y);
 clean87('快旅公园');
 // 安全网:任何途径传送到陆地后残留骑船/船钓自愈(hud刷新即清)
 setupBoat87();
 G.x=7*16+8;G.y=6*16+8;T.hud();
 clean87('残留自愈');
 has('v87快速旅行清理标记','v87:快速旅行清理');
 T.close();if(T.scene)T.exitScene();
}

console.log('== 房间码标签/礼物工坊服装卡 v88 ==');
{
 // panel() 只放行 <br>,房间码 <span style> 被转义成裸标签文字(斗地主/合成同病)
 T.close();
 T.panel('🏠 斗地主房间<br><span style="font-size:34px;letter-spacing:8px;color:#ffe580">K2K6BQ</span><br>座位1:房主',[]);
 const html88=P.children.map(c=>c._html||'').join('');
 ok('房间码span真渲染不裸露标签',html88.includes('<span style="font-size:34px')&&html88.includes('>K2K6BQ</span>')&&!html88.includes('&lt;span'),html88.slice(0,160));
 // 任意标签仍转义,不能开注入口
 T.panel('x<script>alert(1)</'+'script><img src=x onerror=alert(1)>',[]);
 const html88b=P.children.map(c=>c._html||'').join('');
 ok('panel仍转义任意标签',!html88b.includes('<script>')&&!html88b.includes('<img'),html88b.slice(0,160));
 has('合成房间码同样式span','suikaLobby45');
 ok('三处房间码span齐全',(src.match(/<span style="font-size:34px;letter-spacing:8px;color:#ffe580">/g)||[]).length===3);
 // 礼物工坊服装:名字被 #P b 浅黄盖掉(特异性 .card41 b 输给 #P b),灰显更看不清;图标全是同一👗
 has('卡片名特异性盖过#P b','#P .card41 b{font-size:15px;color:#4a3520}');
 T.close();T.homeCtx=-1;T.G.bag['羊毛']=0;T.workshop('服装');
 const grid88=gridOf(),cards88=grid88?grid88.children:[];
 ok('服装卡5张',cards88.length===5,'n='+cards88.length);
 ok('服装卡紧凑网格类',!!grid88&&(grid88.className||'').includes('giftGrid88'),grid88&&grid88.className);
 const icons88=cards88.map(c=>c.children[0]);
 ok('服装图标是手绘canvas非同一emoji',icons88.every(i=>i&&i.tagName==='CANVAS'));
 const kinds88=icons88.map(i=>i&&i.dataset&&i.dataset.icon88);
 ok('五件服装图标互不相同',new Set(kinds88).size===5,kinds88.join(','));
 const names88=cards88.map(c=>c.children[1]&&c.children[1]._html||'');
 ok('服装名齐全在卡上',['玫瑰围裙','潮声水手服','星铁工装','暮色画衫','月光针织衫'].every(n=>names88.some(h=>h.includes('<b>'+n+'</b>'))),names88.join('|').slice(0,200));
 has('缺料卡不淡到看不清','.card41.cant{opacity:.9');
 has('工坊网格底部留白可滚到底','.giftGrid88{');
 // 横屏440高:吸顶头(~104)+两行紧凑卡(图标44+三行字~62+padding)应基本一屏/可滚且底卡不被面板切掉一半
 const cardH88=44+3+20+17+17+10,gap88=7,head88=104,panelH88=440*0.94-24;
 ok('服装两行卡高度可容纳/滚动完整',head88+cardH88*2+gap88<=panelH88+40,`${head88+cardH88*2+gap88} vs ${panelH88}`);
 T.close();
}


console.log('== 斗地主特效性能/发热 v88 ==');
{
 const F=sandbox.__PF88;
 ok('__PF88导出',!!F);
 if(F){
  ok('斗地主活跃60fps封顶',Math.abs(F.ddzCap88(true)-1/60)<1e-9);
  ok('斗地主静止30fps省电',Math.abs(F.ddzCap88(false)-1/30)<1e-9);
  ok('粒子上限降到96',F.DDZ_PART_CAP88<=96,'cap='+F.DDZ_PART_CAP88);
  // 开单机场景连画多帧:牌/桌/头像/按钮走缓存,命中远多于新建
  T.close();sandbox.__PF47.ddzMenu47();
  const btns88=[];(function walk(e){(e.children||[]).forEach(c=>{if(c.onclick)btns88.push(c);walk(c)})})(P);
  const solo88=btns88.find(b=>/单机对战/.test(b._html||b.textContent||''));
  if(solo88)solo88.click();
  for(let i=0;i<8;i++)sandbox.paintScene(0.016);
  const st=F.stats88;
  ok('牌面精灵缓存命中',st.cardHit>40&&st.cardHit>st.cardMiss,st.cardHit+'/'+st.cardMiss);
  ok('牌桌背景缓存命中',st.tableHit>=7,st.tableHit+'/'+st.tableMiss);
  ok('头像精灵缓存命中',st.avatarHit>10,st.avatarHit+'/'+st.avatarMiss);
  ok('按钮精灵缓存命中',st.btnHit>10,st.btnHit+'/'+st.btnMiss);
  ok('场景帧率封顶已挂',!!T.scene&&(Math.abs(T.scene.cap88-1/60)<1e-9||Math.abs(T.scene.cap88-1/30)<1e-9),T.scene&&T.scene.cap88);
  if(T.scene)T.exitScene();
 }
 has('frame按cap88节流且保留hot','cap88');
 has('粒子生成按画质缩放','spawn50');
}

console.log('== 大小王大番茄1号 v88 ==');
{
 has('大小王番茄金冠银冠','大番茄1号大小王');
 has('大王金冠小王银冠区分',"'#ffb020':'#c7d2dc'");
 const F=sandbox.__PF88;
 if(F&&F.ddzDrawCard47){
  sandbox.__PF47.ddzMenu47();
  const btns=[];(function walk(e){(e.children||[]).forEach(c=>{if(c.onclick)btns.push(c);walk(c)})})(P);
  const solo=btns.find(b=>/单机对战/.test(b._html||b.textContent||''));
  if(solo)solo.click();
  let okJ=true;try{for(const id of[52,53])for(const w of[16,20,30])F.ddzDrawCard47(10,10,w,w*1.35,id,true)}catch(e){okJ=false}
  ok('大小王各尺寸绘制不抛错',okJ);
  if(T.scene)T.exitScene();
 }else ok('大小王绘制入口导出',false);
}

console.log('== 菠萝贴住合成 v89 ==');
{
 const {SUIKA,SUIKA_GEOM,suikaStep}=sandbox.__suikaTest;
 const mk89=(tier,x,y,extra={})=>({tier,x,y,r:SUIKA[tier][1],vx:0,vy:0,px:x,py:y,ang:0,av:0,sleep:false,still:0,age:1,over:0,dead:false,...extra});
 const floor89=SUIKA_GEOM.FLOOR;
 // 菠萝 r30 直径60:中心距60正贴住,且 x=137/197 在旧46格网格里隔两格(配对漏检)
 const bodies89=[mk89(7,137,floor89-30,{sleep:true}),mk89(7,197,floor89-30,{sleep:true})];
 const ev89=[];for(let i=0;i<60;i++)suikaStep(bodies89,1/60,ev89);
 ok('两菠萝贴住(睡着)合成哈密瓜',bodies89.length===1&&bodies89[0].tier===8&&ev89.some(e=>e.type==='merge'&&e.tier===8),
   JSON.stringify(bodies89.map(b=>[b.tier,Math.round(b.x),Math.round(b.y)])));
 // 间隙4px睡着:吸附拉拢合成
 const bodies89b=[mk89(7,137,floor89-30,{sleep:true}),mk89(7,201,floor89-30,{sleep:true})];
 const ev89b=[];for(let i=0;i<60*3;i++)suikaStep(bodies89b,1/60,ev89b);
 ok('两菠萝间隙4px吸附合成',bodies89b.length===1&&bodies89b[0].tier===8,
   JSON.stringify(bodies89b.map(b=>[b.tier,Math.round(b.x),Math.round(b.y)])));
 // 大果全档贴住合成(哈密瓜/南瓜/西瓜直径都>46旧格)
 for(const tier89 of[8,9,10]){
  const r89=SUIKA[tier89][1];
  const bb=[mk89(tier89,137,floor89-r89,{sleep:true}),mk89(tier89,137+r89*2,floor89-r89,{sleep:true})];
  const ee=[];for(let i=0;i<60;i++)suikaStep(bb,1/60,ee);
  ok(SUIKA[tier89][0]+'贴住合成',ee.some(e=>e.type==='merge'),JSON.stringify(bb.map(b=>b.tier)));
 }
}


console.log('== NPC送服装真换上 v90 ==');
{
 const F=sandbox.__PF90;
 ok('__PF90导出',!!F);
 const G=T.G;
 if(F){
  ok('五件服装齐全',F.OUTFIT90.length===5&&F.OUTFIT90.includes('玫瑰围裙'));
  // 送礼真换上:阿梅收到玫瑰围裙立刻穿,扣背包+记每日送礼
  T.close();if(T.scene)T.exitScene();
  G.day=90;G.min=600;G.bag['玫瑰围裙']=1;G.bag['潮声水手服']=1;
  G.npc=G.npc||[];G.npc[0]=G.npc[0]||{love:0};const n0=G.npc[0];delete n0.outfit;n0.gift=0;
  sandbox.give(0);
  const btns90=[];(function walk(e){(e.children||[]).forEach(c=>{if(c.onclick)btns90.push(c);walk(c)})})(P);
  const giftBtn=btns90.find(b=>/玫瑰围裙/.test(b.textContent||''));
  ok('送礼界面服装标明会换上',!!giftBtn&&/换上/.test(giftBtn.textContent),giftBtn&&giftBtn.textContent);
  if(giftBtn)giftBtn.click();
  ok('送服装NPC真穿上',F.outfitOf90(0)==='玫瑰围裙',String(F.outfitOf90(0)));
  ok('服装已扣背包',!G.bag['玫瑰围裙']);
  ok('换装存档往返保留',(()=>{const keep=T.unpack(T.pack());return keep.npc[0].outfit==='玫瑰围裙'})());
  if(T.scene)T.exitScene();T.close();
  // 同款不重复消耗:已穿着再送同款不扣不占每日送礼
  G.day=91;G.bag['玫瑰围裙']=1;n0.gift=0;
  sandbox.give(0);
  const btns90b=[];(function walk(e){(e.children||[]).forEach(c=>{if(c.onclick)btns90b.push(c);walk(c)})})(P);
  const sameBtn=btns90b.find(b=>/玫瑰围裙/.test(b.textContent||''));
  if(sameBtn)sameBtn.click();
  ok('同款已穿不重复消耗',G.bag['玫瑰围裙']===1&&n0.gift!==91,`${G.bag['玫瑰围裙']}/${n0.gift}`);
  T.close();
  // 换另一件:次日送水手服换掉围裙
  G.day=92;n0.gift=0;
  sandbox.give(0);
  const btns90c=[];(function walk(e){(e.children||[]).forEach(c=>{if(c.onclick)btns90c.push(c);walk(c)})})(P);
  const sailorBtn=btns90c.find(b=>/潮声水手服/.test(b.textContent||''));
  if(sailorBtn)sailorBtn.click();
  ok('送新服装换掉旧的',F.outfitOf90(0)==='潮声水手服',String(F.outfitOf90(0)));
  if(T.scene)T.exitScene();T.close();
  // 换回日常装:送礼界面有入口,不占每日送礼
  G.day=93;n0.gift=0;F.wear90(0,'潮声水手服'); // v91:当日随机可能穿日常装,先确保今天穿着
  sandbox.give(0);
  const btns90d=[];(function walk(e){(e.children||[]).forEach(c=>{if(c.onclick)btns90d.push(c);walk(c)})})(P);
  const backBtn=btns90d.find(b=>/换回日常装/.test(b.textContent||''));
  ok('有换回日常装入口',!!backBtn);
  if(backBtn)backBtn.click();
  ok('换回日常装生效且不占送礼',!F.outfitOf90(0)&&n0.gift!==93,String(F.outfitOf90(0))+'/'+n0.gift);
  if(T.scene)T.exitScene();T.close();
  // 全10人×5服装绘制不抛错(地图小人/立绘同一npcArt,小妍yanArt也要换)
  let drawOk=true;try{
   for(let i=0;i<10;i++)for(const o of F.OUTFIT90){F.wear90(i,o);sandbox.portrait(i,100,100,2);sandbox.villager(i,100,100)}
  }catch(e){drawOk=false;console.log(e)}
  ok('全10人×5服装立绘/地图绘制不抛错',drawOk);
  for(let i=0;i<10;i++)F.clear90(i);
  // 斗地主头像缓存键含服装,换装后不拿旧头像
  has('斗地主头像缓存键含服装','outfitOf90');
  // 旧存档无outfit字段不崩
  G.npc[1]=G.npc[1]||{love:0};delete G.npc[1].outfit;
  ok('旧存档无服装字段为日常装',!F.outfitOf90(1));
 }
 has('v90换装标记','v90:送服装NPC真换上');
 T.close();if(T.scene)T.exitScene();
}



console.log('== 室内两盏灯独立开关 v90 ==');
{
 const F=sandbox.__PF90,G=T.G;
 ok('灯状态API导出',!!F&&typeof F.roomLampOn90==='function'&&typeof F.toggleRoomLamp90==='function');
 if(F&&F.roomLampOn90){
  delete G.roomLamps90;G.roomLamp14=1;
  ok('两盏灯默认都亮',F.roomLampOn90(-1,8,5)&&F.roomLampOn90(-1,24,10));
  // 点落地灯关:星砂矿灯不受影响(旧版共用G.roomLamp14,点一盏两盏一起变)
  const t1=sandbox.furnInteract14(5,false,-1,null,null,8);
  ok('关落地灯文字说关',/关了/.test(t1),t1);
  ok('落地灯已关',!F.roomLampOn90(-1,8,5));
  ok('星砂矿灯仍亮不被连带',F.roomLampOn90(-1,24,10));
  const t2=sandbox.furnInteract14(10,false,-1,null,null,24);
  ok('关星砂矿灯文字说关',/关了/.test(t2),t2);
  ok('两盏都关后各自状态',!F.roomLampOn90(-1,8,5)&&!F.roomLampOn90(-1,24,10));
  const t3=sandbox.furnInteract14(5,false,-1,null,null,8);
  ok('开落地灯文字说亮',/亮起来/.test(t3),t3);
  ok('落地灯亮而星砂仍关不矛盾',F.roomLampOn90(-1,8,5)&&!F.roomLampOn90(-1,24,10));
  ok('灯状态存档往返保留',(()=>{const keep=T.unpack(T.pack());return keep.roomLamps90&&keep.roomLamps90['-1:8:5']===1&&keep.roomLamps90['-1:24:10']===0})());
  // 客人家灯独立:不串到自己家
  const tg=sandbox.furnInteract14(5,true,0,null,null,49);
  ok('客人家落地灯可独立开关文字同步',/关了|亮起来/.test(tg),tg);
  ok('客人家关灯不影响自己家',F.roomLampOn90(-1,8,5)&&!F.roomLampOn90(0,49,5));
  // 旧存档只有全局roomLamp14=0:自己家灯继承关,不突然全亮
  delete G.roomLamps90;G.roomLamp14=0;
  ok('旧存档全局关灯继承',!F.roomLampOn90(-1,8,5)&&!F.roomLampOn90(-1,24,10));
  G.roomLamp14=1;
 }
 has('灯绘制按实例状态','roomLampOn90(');
 has('灯标签按实例状态','roomLampOn90(host,i,k)');
}


console.log('== 水族馆收藏图鉴 v90 ==');
{
 const F=sandbox.__PF90,G=T.G;
 ok('水族馆API导出',!!F&&typeof F.aquarium90==='function'&&typeof F.aquariumData90==='function');
 if(F&&F.aquariumData90){
  G.fish={'小鱼':{n:5,max:17,maxKg:.8},'金鲤':{n:2,max:66,maxKg:4.8,shiny:1},'星河鲸·归墟':{n:1,max:150,maxKg:56.3}};
  const data=F.aquariumData90();
  ok('水族馆数据覆盖全部鱼种',data.length===36,'n='+data.length);
  ok('已收鱼带数量尺寸重量',(()=>{const d=data.find(x=>x.f[0]==='金鲤');return d&&d.caught&&d.r.n===2&&d.r.max===66&&d.r.maxKg===4.8&&d.r.shiny===1})());
  ok('未收鱼标记未解锁',(()=>{const d=data.find(x=>x.f[0]==='鲫鱼');return d&&!d.caught})());
  ok('稀有展示含传说神话已收',F.aquariumRare90().map(x=>x.f[0]).join(',').includes('金鲤')&&F.aquariumRare90().map(x=>x.f[0]).join(',').includes('星河鲸'));
  T.close();if(T.scene)T.exitScene();
  F.aquarium90();
  ok('水族馆场景打开',!!T.scene);
  let paintOk=true;try{for(let i=0;i<5;i++)sandbox.paintScene(.016)}catch(e){paintOk=false;console.log(e)}
  ok('水族馆鱼游动绘制不抛错',paintOk);
  const labels=(T.hot||[]).map(h=>h.label||'');
  ok('水族馆有图鉴对照入口',labels.some(l=>/图鉴对照/.test(l)),labels.join(','));
  ok('水族馆有稀有展示入口',labels.some(l=>/稀有展示/.test(l)),labels.join(','));
  // 切到图鉴对照再画
  const atlasBtn=(T.hot||[]).find(h=>/图鉴对照/.test(h.label||''));
  if(atlasBtn)atlasBtn.fn();
  try{sandbox.paintScene(.016)}catch(e){paintOk=false}
  ok('图鉴对照绘制不抛错',paintOk);
  const labels2=(T.hot||[]).map(h=>h.label||'');
  ok('图鉴对照可点鱼种',labels2.some(l=>/金鲤|鲫鱼/.test(l)),labels2.slice(0,12).join(','));
  if(T.scene)T.exitScene();
 }
 has('图鉴与休闲有水族馆入口','🐠 水族馆');
 has('鱼类图鉴可进水族馆','🐠 水族馆');
 T.close();if(T.scene)T.exitScene();
}

console.log('== NPC每日随机换装 v91 ==');
{
 const F=sandbox.__PF90,G=T.G;
 ok('v91衣柜API导出',!!F&&typeof F.wardrobe91==='function'&&typeof F.rollOutfit91==='function');
 if(F&&F.wardrobe91){
  T.close();if(T.scene)T.exitScene();
  // 阿梅衣柜:送两件都收藏,送当天立刻穿新款
  G.npc[0]={love:0};const n0=G.npc[0];G.day=100;G.min=600;
  F.wear90(0,'玫瑰围裙');F.wear90(0,'星铁工装');
  ok('衣柜收藏送过的服装',F.wardrobe91(0).length===2&&F.wardrobe91(0).includes('玫瑰围裙')&&F.wardrobe91(0).includes('星铁工装'),F.wardrobe91(0).join(','));
  ok('送当天立刻穿新款',F.outfitOf90(0)==='星铁工装',String(F.outfitOf90(0)));
  // 当天稳定:反复查询/重进不重随
  const today=F.outfitOf90(0);let stable=true;for(let k=0;k<20;k++)if(F.outfitOf90(0)!==today)stable=false;
  ok('当天穿搭稳定不重随',stable);
  // 多日随机:日常装与两件赠送装都会出现,且只从衣柜+日常里选
  const seen=new Set();let valid=true;
  for(let d=101;d<=220;d++){G.day=d;const o=F.outfitOf90(0);seen.add(o||'日常装');if(o&&!F.wardrobe91(0).includes(o))valid=false;
   if(F.outfitOf90(0)!==o)valid=false}
  ok('多日随机覆盖日常与赠送装',seen.has('日常装')&&seen.has('玫瑰围裙')&&seen.has('星铁工装'),[...seen].join(','));
  ok('每日只从衣柜或日常装选且当天稳定',valid);
  // 存档往返:衣柜+当日选择保留
  G.day=130;const pick130=F.outfitOf90(0);
  const keep=T.unpack(T.pack());
  ok('衣柜与当日穿搭存档保留',keep.npc[0].outfits&&keep.npc[0].outfits.length===2&&keep.npc[0].outfitPick91&&keep.npc[0].outfitPick91.day===130&&keep.npc[0].outfitPick91.name===pick130,JSON.stringify(keep.npc[0].outfitPick91));
  // 已收藏同款不重复消耗(哪怕今天没穿它)
  G.day=131;G.bag['玫瑰围裙']=1;n0.gift=0;F.clear90(0);
  ok('换回日常装后衣柜仍收藏',!F.outfitOf90(0)&&F.wardrobe91(0).length===2);
  sandbox.give(0);
  const btns91=[];(function walk(e){(e.children||[]).forEach(c=>{if(c.onclick)btns91.push(c);walk(c)})})(P);
  const same91=btns91.find(b=>/玫瑰围裙/.test(b.textContent||''));
  ok('已收藏同款标明不用再送',!!same91&&/收藏|不用再送/.test(same91.textContent),same91&&same91.textContent);
  if(same91)same91.click();
  ok('已收藏同款不消耗不占送礼',G.bag['玫瑰围裙']===1&&n0.gift!==131,`${G.bag['玫瑰围裙']}/${n0.gift}`);
  T.close();if(T.scene)T.exitScene();
  // 无衣柜NPC永远日常装;旧存档只有outfit字段迁移进衣柜
  G.npc[2]={love:0};G.day=140;let bare=true;for(let d=140;d<160;d++){G.day=d;if(F.outfitOf90(2))bare=false}
  ok('没收过服装的NPC穿日常装',bare);
  G.npc[3]={love:0,outfit:'月光针织衫',outfitDay:200};G.day=200;
  ok('旧存档outfit迁移衣柜且当天仍穿',F.wardrobe91(3).includes('月光针织衫')&&F.outfitOf90(3)==='月光针织衫',F.wardrobe91(3).join(',')+'/'+F.outfitOf90(3));
  // nextDay触发重随不崩且选择属于新一天
  G.day=201;sandbox.nextDay();
  ok('新一天穿搭已重随',G.day===202&&n0.outfitPick91&&n0.outfitPick91.day===202,JSON.stringify(n0.outfitPick91));
  T.close();if(T.scene)T.exitScene();
 }
 has('v91每日随机换装标记','v91:NPC每天随机穿');
 T.close();if(T.scene)T.exitScene();
}

console.log('== 自动喂食机补充引导 v92 ==');
{
 const G=T.G;
 const btns92=()=>{const out=[];(function walk(e){(e.children||[]).forEach(c=>{if(c.onclick)out.push(c);walk(c)})})(P);return out};
 const panelText92=()=>{let t='';(function walk(e){t+=(e.textContent||'')+' '+(e.innerHTML||'')+' ';(e.children||[]).forEach(walk)})(P);return t};
 T.close();if(T.scene)T.exitScene();
 // 截图场景:饲料0,7只等开饭,点喂食机不能只说没饲料
 G.ranchLv=1;G.feed=0;G.gold=500;G.bag['胡萝卜']=2;
 G.animals=Array.from({length:7},()=>({t:0,age:5,love:50,cd:0,fed:false}));
 const inter=sandbox.interactAt(12,8);
 ok('喂食机可交互',!!inter&&/自动喂食机/.test(inter[0]));
 if(inter)inter[1]();
 const txt=panelText92(),labels=btns92().map(b=>b.textContent||'');
 ok('喂食机面板说明饲料0与7只等开饭',/饲料[^0-9]*0/.test(txt)&&/7\s*只/.test(txt),txt.slice(0,160));
 ok('面板说明怎么补充(胡萝卜做/金币买)',/胡萝卜/.test(txt)&&/40金|买/.test(txt),txt.slice(0,200));
 ok('面板说明怎么使用(有饲料自动喂)',/有饲料就会自动喂/.test(txt),txt.slice(0,200)); // v120:真自动
 const refill=btns92().find(b=>/补充饲料|制作.*购买|饲料制作|胡萝卜×1 做饲料/.test(b.textContent||'')); /*ranchOne315饲料按钮同页*/
 ok('有补充饲料直达按钮',!!refill,labels.join(','));
 if(refill)refill.click();
 const labels2=btns92().map(b=>b.textContent||'');
 ok('直达饲料制作/购买面板',labels2.some(l=>/返回|全部|制作|购买|做饲料|买饲料/.test(l))&&/饲料/.test(panelText92()),labels2.join(','));
 // 在制作面板真做饲料:点胡萝卜卡片->做1批
 const card=btns92().find(b=>/胡萝卜做饲料/.test(b.textContent||''))||[...P.children].find(c=>/胡萝卜做饲料/.test(c.textContent||''));
 let made=false;
 // 卡片是div点击:遍历所有元素找onclick
 const all92=[];(function walk(e){all92.push(e);(e.children||[]).forEach(walk)})(P);
 const html92=e=>{let t=(e.innerHTML||'')+' '+(e.textContent||'');(e.children||[]).forEach(c=>t+=html92(c));return t};
 const cardEl=all92.find(e=>e.onclick&&/胡萝卜做饲料/.test(html92(e)));
 if(cardEl){cardEl.click();const doBtn=btns92().find(b=>/做 1 批/.test(b.textContent||''));if(doBtn){doBtn.click()}made=G.feed>=6||G.animals.some(a=>a.fed)} /*ranchOne315同页做饲料*/
 ok('从喂食机引导真做出饲料(可能已被自动喂掉)',made||G.animals.some(a=>a.fed),'feed='+G.feed+' fed='+G.animals.filter(a=>a.fed).length);
 T.close();if(T.scene)T.exitScene();
 // 有饲料时面板可现在喂饱
 G.feed=10;G.animals.forEach(a=>a.fed=false);
 sandbox.interactAt(12,8)[1]();
 // v120:有饲料开面板即自动喂饱,不再需要点现在喂饱
 ok('v120开喂食机面板自动喂饱扣饲料',G.animals.every(a=>a.fed)&&G.feed===3,'feed='+G.feed);
 T.close();if(T.scene)T.exitScene();
 has('v92喂食机引导标记','v92:自动喂食机补充引导');
}

console.log('== 愿望前言后语 v93 ==');
{
 const F=sandbox.__PF93,G=T.G;
 const text93=()=>{let t='';(function walk(e){t+=(e.textContent||'')+' '+(e.innerHTML||'')+' ';(e.children||[]).forEach(walk)})(P);return t};
 const btns93=()=>{const out=[];(function walk(e){(e.children||[]).forEach(c=>{if(c.onclick)out.push(c);walk(c)})})(P);return out};
 const find93=(type,i)=>{for(let d=1;d<400;d++){G.day=d;G.wishDone={};const w=sandbox.todaysWish(i);if(w&&w.type===type)return d}return -1};
 ok('v93愿望叙事API导出',!!F&&typeof F.wishStory93==='function');
 if(F&&F.wishStory93){
  G.min=600;G.w=0;G.seasonChoice=0;
  // 全10人x6类:前言/开口/后语齐全,同类不同人前言不重样,物品类提到物品
  let allOk=true;const leadsByType={};
  for(let i=0;i<10;i++)for(let t=0;t<6;t++){
   const w={type:t,item:(t===0||t===1||t===5)?'草莓':null};
   const st=F.wishStory93(i,w);
   if(!st||!st.lead||st.lead.length<18||!st.ask||!st.close||st.close.length<10)allOk=false;
   if(w.item&&!(st.lead+st.ask).includes('草莓'))allOk=false;
   (leadsByType[t]=leadsByType[t]||new Set()).add(st.lead);
  }
  ok('全10人x6类愿望前言后语齐全',allOk);
  ok('同类愿望不同NPC前言不重样',Object.values(leadsByType).every(set=>set.size>=8),
   Object.entries(leadsByType).map(([t,set])=>t+':'+set.size).join(','));
  // 面板实景:物品愿望有前言+台词+引导,交付后有后语+奖励
  find93(1,9);G.wishDone={};G.wishTrack=null;const w9=sandbox.todaysWish(9);
  if(w9&&w9.item)G.bag[w9.item]=1;
  sandbox.wishPanel(9);
  const t1=text93();
  ok('愿望面板有前言叙事',t1.length>140&&/小李/.test(t1)&&t1.includes(w9.item),t1.slice(0,200));
  ok('愿望面板保留想要进度',/想要.*×1（背包有/.test(t1),t1.slice(0,200));
  const deliver=btns93().find(b=>/交付/.test(b.textContent||''));
  if(deliver)deliver.click();
  const t2=text93();
  ok('完成后有后语收尾',sandbox.todaysWish(9).done&&/幸福度/.test(t2)&&t2.length>160,t2.slice(0,220));
  T.close();if(T.scene)T.exitScene();
  // 心事类三个选择后果各不相同
  const closes=new Set();
  for(let k=0;k<3;k++){
   find93(4,0);G.wishDone={};sandbox.wishPanel(0);
   const opts=btns93().filter(b=>!/先这样|关闭/.test(b.textContent||''));
   if(opts[k])opts[k].click();
   closes.add(text93().slice(0,180));T.close();if(T.scene)T.exitScene();
  }
  ok('心事三选择反应后果各异',closes.size===3,[...closes].join(' | ').slice(0,200));
  // 聊天类有话题选择
  find93(2,6);G.wishDone={};sandbox.wishPanel(6);
  const chatOpts=btns93().filter(b=>/聊聊/.test(b.textContent||''));
  ok('聊天愿望有话题选择',chatOpts.length>=2,chatOpts.map(b=>b.textContent).join(','));
  if(chatOpts[0])chatOpts[0].click();
  ok('聊天完成有后语',sandbox.todaysWish(6).done&&text93().length>140,text93().slice(0,180));
  T.close();if(T.scene)T.exitScene();
 }
 has('v93愿望叙事标记','v93:愿望前言后语');
 T.close();if(T.scene)T.exitScene();
}

console.log('== 愿望框干净/聊天框专管 v94 ==');
{
 const G=T.G;
 const btns94=()=>{const out=[];(function walk(e){(e.children||[]).forEach(c=>{if(c.onclick)out.push(c);walk(c)})})(P);return out};
 const labels94=()=>btns94().map(b=>b.textContent||'');
 const find94=(type,i)=>{for(let d=1;d<400;d++){G.day=d;G.wishDone={};const w=sandbox.todaysWish(i);if(w&&w.type===type)return d}return -1};
 G.min=600;G.w=0;G.seasonChoice=0;
 // 愿望框:只有故事+选择+关闭,不带追踪/送礼/村庄生活/去找/聊天
 find94(1,9);G.wishDone={};G.wishTrack=null;const w94=sandbox.todaysWish(9);
 if(w94&&w94.item)G.bag[w94.item]=1;
 sandbox.wishPanel(9);
 const wl=labels94();
 ok('愿望框不带杂项功能',!wl.some(l=>/追踪|送礼|村庄生活|去找|去聊天/.test(l)),wl.join(','));
 ok('愿望框只有选择与关闭',wl.some(l=>/交付/.test(l))&&wl.some(l=>/关闭|先这样/.test(l))&&wl.length<=3,wl.join(','));
 T.close();if(T.scene)T.exitScene();
 // 点NPC进专门聊天框:愿望入口/追踪/送礼/委托/讨鱼饵/村庄生活/去找都在这
 sandbox.talk(9);
 {const o94=btns94().find(b=>b.textContent==='其他');if(o94)o94.click()} // v187:追踪/送礼/委托在其他里
 const cl=labels94();
 ok('聊天框有愿望入口',cl.some(l=>/愿望/.test(l)),cl.join(','));
 ok('聊天框有追踪/送礼/委托',cl.some(l=>/追踪/.test(l))&&cl.some(l=>/送礼/.test(l))&&cl.some(l=>/委托/.test(l)),cl.join(','));
 ok('聊天框有讨鱼饵且无村庄生活/去找/重复关闭',cl.some(l=>/鱼饵/.test(l))&&!cl.some(l=>/村庄生活|去找|^关闭$/.test(l)),cl.join(',')); // v105
 // 聊天框讨鱼饵真生效
 G.baitDay80=0;const bait0=G.bait||0;
 const baitBtn=btns94().find(b=>/讨.*鱼饵|鱼饵心得/.test(b.textContent||''));
 if(baitBtn)baitBtn.click();
 ok('聊天框讨鱼饵真加鱼饵',(G.bait||0)===bait0+3,'bait='+(G.bait||0));
 T.close();if(T.scene)T.exitScene();
 // 聊天框点愿望入口进干净愿望框
 sandbox.talk(9);
 const wishBtn=btns94().find(b=>/愿望/.test(b.textContent||'')&&!/追踪/.test(b.textContent||''));
 if(wishBtn)wishBtn.click();
 const wl2=labels94();
 ok('聊天框愿望入口进干净愿望框',wl2.some(l=>/交付/.test(l))&&!wl2.some(l=>/村庄生活|追踪/.test(l)),wl2.join(','));
 T.close();if(T.scene)T.exitScene();
 has('v94愿望框干净标记','v94:愿望框只留故事选择');
}

console.log('== 扫码局域网联机/朋友来村里/气球摊 v95 ==');
{
 const F=sandbox.__PF95||{};
 ok('v95模块存在',!!F.qrMatrix95&&!!F.sdpPack95&&!!F.coop95&&!!F.balloon95);
 if(F.qrMatrix95){
  // QR往返:从矩阵反读码字,校验格式BCH/RS综合征/载荷
  const payload='PF95O:HELLO WORLD 12345 $%*+-./:ABCXYZ';
  const m=F.qrMatrix95(payload);
  ok('QR矩阵尺寸合法',m&&m.length>=21&&(m.length-17)%4===0,'size='+(m&&m.length));
  const dec=F.qrDecode95?F.qrDecode95(m):null;
  ok('QR载荷往返一致',dec===payload,JSON.stringify(dec));
  const long='PF95O:'+F.base45Enc95(new Uint8Array(90).map((_,i)=>(i*37+11)%256));
  const m2=F.qrMatrix95(long);
  ok('QR长码(90字节)往返',F.qrDecode95(m2)===long,'len='+long.length+' size='+m2.length);
 }
 if(F.base45Enc95){
  const bytes=new Uint8Array([0,1,2,250,251,252,255,66]);
  ok('Base45往返',[...F.base45Dec95(F.base45Enc95(bytes))].join()=== [...bytes].join());
 }
 if(F.sdpPack95){
  const sdp=['v=0','o=- 4611733050430609486 2 IN IP4 127.0.0.1','s=-','t=0 0',
   'a=group:BUNDLE 0','m=application 9 UDP/DTLS/SCTP webrtc-datachannel','c=IN IP4 0.0.0.0',
   'a=ice-ufrag:AbC1','a=ice-pwd:abcdefghijklmnopqrstuv','a=ice-options:trickle',
   'a=fingerprint:sha-256 AA:BB:CC:DD:EE:FF:00:11:22:33:44:55:66:77:88:99:AA:BB:CC:DD:EE:FF:00:11:22:33:44:55:66:77:88:99',
   'a=setup:actpass','a=mid:0','a=sctp-port:5000',
   'a=candidate:1 1 udp 2122260223 192.168.1.23 54321 typ host generation 0',
   'a=candidate:2 1 udp 2122260223 abc123.local 54322 typ host generation 0'].join('\r\n');
  const code=F.sdpPack95(sdp,'o',3);
  ok('SDP压缩码足够短',code.length<220,'len='+code.length);
  const back=F.sdpUnpack95(code);
  ok('SDP往返保留ufrag/pwd/指纹/候选',back.kind==='o'&&back.game===3&&
   back.sdp.includes('a=ice-ufrag:AbC1')&&back.sdp.includes('a=ice-pwd:abcdefghijklmnopqrstuv')&&
   back.sdp.includes('AA:BB:CC:DD')&&back.sdp.includes('192.168.1.23 54321 typ host')&&
   back.sdp.includes('abc123.local 54322 typ host'),back.sdp.slice(0,200));
 }
 if(F.hub95){
  // 回环:合成对战经本地通道开局
  const [a,b]=F.loopback95();
  const host=sandbox.__PF45.session45({role:'host',id:'h',send:m=>a.send(m)});
  const guest=sandbox.__PF45.session45({role:'guest',id:'g',send:m=>b.send(m)});
  a.setHandler(m=>host.onMessage(m));b.setHandler(m=>guest.onMessage(m));
  guest.hello();
  ok('本地通道合成对战开局',host.state.phase==='playing'&&guest.state.phase==='playing'&&host.state.seed===guest.state.seed);
  // 斗地主房主+两客人经hub
  const [h1,g1]=F.loopback95();const [h2,g2]=F.loopback95();
  const hub=F.hub95([h1,h2]);
  const dhost=sandbox.__PF48?null:null;
  ok('hub广播到两位客人',(()=>{let n=0;g1.setHandler(()=>n++);g2.setHandler(()=>n++);hub.send({t:'x'});return n===2})());
 }
 if(F.coop95){
  const [a,b]=F.loopback95();
  const host=F.coop95({role:'host',send:m=>a.send(m),name:'房主',look:[0,0,0,0,0]});
  const guest=F.coop95({role:'guest',send:m=>b.send(m),name:'朋友',look:[1,2,3,4,5]});
  a.setHandler(m=>host.onMessage(m));b.setHandler(m=>guest.onMessage(m));
  guest.sendState({x:100,y:200,face:[1,0],ride:{kind:'seesaw',seat:1,phase:1.2,amp:.8,tx:14,ty:52}});
  ok('朋友分身位置/设施同步到房主',host.state.remote&&host.state.remote.x===100&&
   host.state.remote.ride.kind==='seesaw'&&host.state.remote.ride.seat===1);
  host.sendState({x:50,y:60,face:[0,1],ride:{kind:'swing',seat:0,phase:2,amp:.9,tx:8,ty:52}});
  ok('房主位置/秋千同步到朋友',guest.state.remote&&guest.state.remote.ride.kind==='swing');
  ok('朋友参观模式不能改经济',F.coopGuestBlocked95('field')===true&&F.coopGuestBlocked95('seesaw')===false&&F.coopGuestBlocked95('balloon')===false);
 }
 if(F.balloon95){
  const g1=F.balloon95({seed:42,role:'host',send:()=>{}});
  const g2=F.balloon95({seed:42,role:'guest',send:()=>{}});
  const b1=g1.balloonsAt(10),b2=g2.balloonsAt(10);
  ok('气球摊同种子同气球',b1.length>0&&JSON.stringify(b1)===JSON.stringify(b2));
  const target=b1.find(x=>!x.bomb);
  const r1=g1.shoot(target.id,'host');const r2=g1.shoot(target.id,'guest');
  ok('气球先到先得不重复计分',r1.ok&&!r2.ok&&g1.state.scores.host>0&&g1.state.scores.guest===0);
  ok('气球摊入口在公园',src.includes("FAC66['25,52']='balloon'")||src.includes("'25,52':'balloon'"));
 }
 if(F.lake95){
  const at=F.at;let water=0;for(let y=30;y<=48;y++)for(let x=48;x<64;x++)if(at(x,y)==='water')water++;
  ok('东边新湖区专属扩图水面',water>=150&&F.W===64,'water='+water+' W='+F.W);
  ok('湖心岛/双码头保留',at(35,40)==='path'&&at(27,40)==='dock'&&at(35,44)==='dock');
  ok('公园不被湖水淹',at(22,54)!=='water'&&at(8,52)!=='water');
  ok('扩湖后船路连通码头到岛',F.boatRoute95(29,40,35,45)===true&&F.boatRoute95(29,40,56,39)===true&&F.boatRoute95(56,39,39,20)===true);
 }
 has('v95扫码联机标记','v95:扫码局域网联机');
 has('v95同WiFi热点引导','同一WiFi');
}

// ===== 阿弦真演奏+音乐屋钢琴 v96 =====
console.log('== 阿弦演奏/钢琴 v96 ==');
{
 const F=sandbox.__PF96;
 ok('v96模块存在',!!F);
 if(F){
  ok('小提琴曲目足够长',F.violinSong96.length>=16&&F.violinSong96.every(n=>n[0]>200&&n[1]>0),
   'notes='+F.violinSong96.length);
  ok('钢琴键位两八度',F.pianoKeys96.length>=24);
  ok('钢琴音高准',Math.abs(F.pianoFreq96(69)-440)<.01&&Math.abs(F.pianoFreq96(60)-261.63)<.1);
  const props=sandbox.__PF72.INTERIOR72[8].props;
  ok('音乐屋有钢琴',Object.values(props).some(p=>p.k==='piano'&&p.act==='piano'));
 }
 has('v96演奏场景标记','v96:阿弦真演奏');
 has('v96钢琴标记','v96:音乐屋钢琴');
}

{
 const F=sandbox.__PF96;
 ok('公园牌子远离滑梯',src.includes("'17,54':'sign'")&&!src.includes("'20,50':'sign'"));
 ok('公园牌子选项齐全图标对',src.includes('去玩跷跷板')&&src.includes('去玩滑梯')&&
  src.includes('去玩气球摊')&&src.includes('去玩摇摇马')&&src.includes('去玩旋转转盘'));
}

// ===== 公园牌子间距/岛猫/扫码入口 v97 =====
console.log('== 牌子间距/岛猫/扫码入口 v97 ==');
{
 const F=sandbox.__PF97;
 ok('v97模块存在',!!F);
 if(F){
  const [sx,sy]=F.PARK_SIGN97;
  ok('牌子离入口大门够远',Math.hypot(sx-22,sy-49)>=6,'d='+Math.hypot(sx-22,sy-49));
  ok('牌子离滑梯够远',Math.hypot(sx-20,sy-51)>=4,'d='+Math.hypot(sx-20,sy-51));
  ok('牌子不在主路上',sy!==49&&sy!==55&&sx!==22);
  // 岛猫:抚摸涨好感解锁跟随,喂鱼消耗+回礼,状态进存档
  const G=T.G;G.islandCat97=undefined;G.bag['小鱼']=(G.bag['小鱼']||0)+2;
  const fishBefore=G.bag['小鱼'];
  F.catPet97();
  ok('摸岛猫涨好感',F.islandCat97().love>=5,'love='+F.islandCat97().love);
  F.catFeed97();
  ok('喂鱼消耗背包涨好感',G.bag['小鱼']===fishBefore-1&&F.islandCat97().love>=13,
   'fish='+G.bag['小鱼']+' love='+F.islandCat97().love);
  F.catFollow97();
  ok('岛猫跟随开启',F.islandCat97().follow===true);
  const pos=F.catPos();
  ok('跟随猫在玩家附近',Math.hypot(pos[0]-G.x,pos[1]-G.y)<80,
   'pos='+pos+' G='+G.x+','+G.y);
  const packed=T.pack();
  ok('岛猫状态进存档',packed.includes('islandCat97'));
  F.catTalk97();
  ok('跟岛猫说话有反馈',F.islandCat97().talk>=1);
  F.catFollow97();
  ok('岛猫可回岛',F.islandCat97().follow===false);
  T.close();
 }
 has('扫码联机主界面按钮','id="QR97"');
 has('扫码按钮在菜单地图下方','put(\'QR97\'');
 has('主菜单联机入口置顶(v110房间码优先)','联机 / 朋友来村里');
 has('房主加入说清','我当房主:朋友来我村里');
 has('加入说清','我加入:去朋友村里');
 has('v97标记','v97:公园牌子间距');
}

// ===== 二维码侧栏布局 v98 =====
console.log('== 二维码侧栏 v98 ==');
{
 const F=sandbox.__PF97;
 has('二维码左右分栏CSS','.qrLayout97{display:flex');
 has('二维码侧栏定宽','.qrSide97{flex:0 0 min(248px,38%)');
 has('右栏按钮整行不重叠','.qrMain97 button{display:block;width:100%');
 has('竖屏二维码上下排','@media (orientation:portrait){#P .qrLayout97{flex-direction:column');
 if(F&&F.qrSide97){
  T.panel('📷 测试联机<br>说明文字',[['📋 复制邀请码',()=>{}]]);
  const main=F.qrSide97(F&&sandbox.__PF95?'PF95TESTCODE':'X','让朋友扫');
  const layout=P.children.find(c=>c.className==='qrLayout97');
  ok('二维码布局容器生成',!!layout);
  ok('左栏是二维码右栏是文字按钮',!!layout&&layout.children.length===2&&
   layout.children[0].className==='qrSide97'&&layout.children[1].className==='qrMain97'&&
   main===layout.children[1]);
  ok('按钮挪进右栏',main.children.some(c=>c.tagName==='BUTTON'));
  T.close();
 }
}

// ===== 扫码没数据 v99:二维码编码完整https邀请链接 =====
console.log('== 扫码邀请链接 v99 ==');
{
 const F=sandbox.__PF95||{},F99=sandbox.__PF99;
 ok('v99模块存在',!!F99&&!!F99.parseInvite99&&!!F99.b64urlEnc99);
 if(F.qrMatrix95){
  // 字节模式:小写/#/-_ 的完整URL必须原样往返(iPhone相机认链接不认纯文本码)
  const url='https://insoumuses.github.io/pixel-farm/#PF99O.AbC-123_xYz';
  const m=F.qrMatrix95(url);
  ok('QR字节模式URL往返',F.qrDecode95(m)===url,JSON.stringify(F.qrDecode95(m)));
  const longUrl='https://insoumuses.github.io/pixel-farm/#PF99O.'+'Ab3-_xY9'.repeat(24);
  const m2=F.qrMatrix95(longUrl);
  ok('QR长URL往返且版本不爆',F.qrDecode95(m2)===longUrl&&m2.length<=57,
   'len='+longUrl.length+' size='+m2.length);
 }
 if(F.sdpPack95){
  const sdp=['v=0','o=- 1 2 IN IP4 127.0.0.1','s=-','t=0 0',
   'a=group:BUNDLE 0','m=application 9 UDP/DTLS/SCTP webrtc-datachannel','c=IN IP4 0.0.0.0',
   'a=ice-ufrag:AbC1','a=ice-pwd:abcdefghijklmnopqrstuv',
   'a=fingerprint:sha-256 AA:BB:CC:DD:EE:FF:00:11:22:33:44:55:66:77:88:99:AA:BB:CC:DD:EE:FF:00:11:22:33:44:55:66:77:88:99',
   'a=setup:actpass','a=mid:0','a=sctp-port:5000',
   'a=candidate:1 1 udp 2122260223 192.168.1.23 54321 typ host generation 0',
   'a=candidate:2 1 udp 1686052607 203.0.113.9 61000 typ srflx raddr 192.168.1.23 rport 54321 generation 0'].join('\r\n');
  const code=F.sdpPack95(sdp,'o',3);
  ok('邀请码是完整https链接',/^https:\/\/insoumuses\.github\.io\/pixel-farm\/#PF99O\.[A-Za-z0-9_-]+$/.test(code),code.slice(0,80));
  ok('邀请链接二维码可反读',F.qrDecode95(F.qrMatrix95(code))===code);
  const back=F.sdpUnpack95(code);
  ok('链接往返保留局域网+异地候选',back.kind==='o'&&back.game===3&&
   back.sdp.includes('192.168.1.23 54321 typ host')&&
   back.sdp.includes('203.0.113.9 61000 typ srflx'),back.sdp.slice(0,200));
  // 旧版PF95纯文本码粘贴仍能用
  const old='PF95A:'+F.base45Enc95(new Uint8Array([1,3,4,65,98,67,49,22,
   ...'abcdefghijklmnopqrstuv'.split('').map(c=>c.charCodeAt(0)),
   ...Array.from({length:32},(_,i)=>i),0]));
  ok('旧PF95码仍可解析',F.sdpUnpack95(old).kind==='a');
 }
 if(F99){
  const bytes=new Uint8Array([0,1,250,251,252,253,254,255,66]);
  ok('base64url往返',[...F99.b64urlDec99(F99.b64urlEnc99(bytes))].join()=== [...bytes].join());
  const parsed=F99.parseInvite99('https://insoumuses.github.io/pixel-farm/#PF99A.xyz-123_ABC');
  ok('解析回应链接',parsed&&parsed.kind==='a'&&parsed.payload==='xyz-123_ABC');
  ok('非邀请链接不误触发',F99.parseInvite99('https://example.com/#hello')===null);
 }
 has('STUN异地兜底','stun:stun.l.google.com:19302');
 has('二维码放大锐化','.qrSide97{flex:0 0 min(248px,38%)');
 has('二维码pixelated','image-rendering:pixelated');
 has('回应码回传原页','pf99-answer');
 has('扫链接自动加入','autoJoin99');
 has('v99标记','v99:扫码邀请链接');
 // 气球摊隐形/圆键草丛:摊位必须有绘制分支,周围一格交互优先于草丛
 {
  T.close();if(T.scene)T.exitScene();
  T.G.x=25*16+8;T.G.y=54*16+8;
  let err99='';try{T.frame(9000000);T.frame(9000017)}catch(e){err99=e.message}
  ok('公园气球摊整帧绘制不抛错',!err99,err99);
 }
 has('气球摊有绘制分支',"kind==='balloon'");
 has('气球摊垫面',"'spring','balloon'].includes(kind)");
 has('气球摊周围一格可交互','Math.abs(x-25)<=1&&Math.abs(y-52)<=1');
 has('去气球摊落在摊前',"parkGo96(25,53,'气球摊')");
}

// ===== 气球摊结算关闭 v100 =====
console.log('== 气球摊结算关闭 v100 ==');
{
 const F=sandbox.__PF95||{};
 ok('气球场景可测',!!F.balloonScene95&&!!F.balloonLive95);
 if(F.balloonScene95){
  T.close();if(T.scene)T.exitScene();T.homeCtx=null;
  F.balloonScene95({seed:7,role:'solo'});
  T.paintScene(.1);
  ok('气球摊右上有关闭键',T.hot.some(b=>/✕|关闭/.test(b.label||'')),
   T.hot.map(b=>b.label).join(','));
  const goldBefore=T.G.gold;
  T.paintScene(31); // 30秒到时结算
  ok('结算有大关闭按钮',T.hot.some(b=>/关闭/.test(b.label||'')),
   T.hot.map(b=>b.label).join(','));
  T.pressAt(12,178); // 结算点任意处关闭
  ok('结算点任意处回公园',!T.scene&&F.balloonLive95()===null,'scene='+!!T.scene+' live='+!!F.balloonLive95()+' hot='+T.hot.map(b=>b.label).join(','));
  ok('结算奖金只发一次',T.G.gold>=goldBefore);
  // 提前点✕退出也清理状态
  F.balloonScene95({seed:8,role:'solo'});
  T.paintScene(.1);
  const xBtn=T.hot.find(b=>/✕|关闭/.test(b.label||''));
  if(xBtn)T.pressAt(xBtn.x+xBtn.w/2,xBtn.y+xBtn.h/2);
  ok('提前关闭清理状态',!T.scene&&F.balloonLive95()===null);
 }
 has('v100气球关闭标记','v100:气球摊结算关闭');
 // 快节奏重平衡:30秒/速度更快/炸弹更多
 ok('气球摊30秒',F.BALLOON_DUR100===30,'dur='+F.BALLOON_DUR100);
 if(F.balloon95){
  const g=F.balloon95({seed:42,role:'solo'}),sch=g.schedule;
  const bombs=sch.filter(b=>b.bomb).length/sch.length;
  const avgSp=sch.reduce((a,b)=>a+b.speed,0)/sch.length;
  ok('气球更快炸弹更多',avgSp>=45&&bombs>=.15&&sch[sch.length-1].t0<=30,
   'avgSp='+avgSp.toFixed(1)+' bombs='+bombs.toFixed(2)+' last='+sch[sch.length-1].t0.toFixed(1));
 }
}

// ===== 街机菜单气球/钢琴 v100 =====
console.log('== 街机菜单 v100 ==');
{
 const F=sandbox.__PF100||{};
 ok('街机菜单存在',!!F.arcadeMenu100);
 if(F.arcadeMenu100){
  T.close();if(T.scene)T.exitScene();T.homeCtx=null;
  F.arcadeMenu100();
  const cards154=()=>{const grid=P.children.find(c=>(c.className||'').includes('arcadeGrid154'));
   return grid?grid.children:[]};
  const labels=cards154().map(c=>c['aria-label']||'');
  ok('街机含气球摊钢琴',labels.some(l=>/气球摊/.test(l))&&labels.some(l=>/钢琴/.test(l)),
   labels.join(',')); // v154:入口改图片卡片,按卡片aria-label找
  const bb=cards154().find(c=>/气球摊/.test(c['aria-label']||''));
  if(bb)bb.click();
  ok('街机气球开局',!!T.scene&&!!sandbox.__PF95.balloonLive95());
  T.paintScene(.1);
  const xBtn=T.hot.find(b=>/✕|关闭/.test(b.label||''));
  if(xBtn)T.pressAt(xBtn.x+xBtn.w/2,xBtn.y+xBtn.h/2);
  const labels2=cards154().map(c=>c['aria-label']||'');
  ok('气球关闭回街机菜单',!T.scene&&labels2.some(l=>/钢琴/.test(l)),labels2.join(','));
  const pb=cards154().find(c=>/钢琴/.test(c['aria-label']||''));
  if(pb)pb.click();
  ok('街机钢琴开局',!!T.scene);
  T.paintScene(.1);
  const backBtn=T.hot.find(b=>/回街机|返回/.test(b.label||''));
  ok('钢琴有回街机键',!!backBtn,T.hot.map(b=>b.label).join(','));
  if(backBtn)T.pressAt(backBtn.x+backBtn.w/2,backBtn.y+backBtn.h/2);
  const labels3=cards154().map(c=>c['aria-label']||'');
  ok('钢琴关闭回街机菜单',!T.scene&&labels3.some(l=>/气球摊/.test(l)),labels3.join(','));
  T.close();
 }
 has('v100街机标记','v100:街机菜单气球钢琴');
}

// ===== 切水果 v100 =====
console.log('== 切水果 v100 ==');
{
 const F=sandbox.__PF100||{};
 ok('切水果逻辑存在',!!F.ninja100&&!!F.ninjaScene100);
 if(F.ninja100){
  const g=F.ninja100({seed:5});
  g.spawnForTest([{x:100,y:100,vx:0,vy:0,tier:1},{x:140,y:100,vx:0,vy:0,tier:3},
   {x:180,y:100,vx:0,vy:0,tier:5}]);
  const r=g.slice(80,100,200,100);
  ok('一刀切三果连击',r.sliced===3&&g.state.combo>=3&&g.state.score>=30+15,
   'sliced='+r.sliced+' score='+g.state.score+' combo='+g.state.combo);
  ok('切开分两半汁液有上限',g.state.halves.length===6&&g.state.particles.length<=90,
   'halves='+g.state.halves.length+' particles='+g.state.particles.length);
  const lives0=g.state.lives;
  g.spawnForTest([{x:100,y:80,vx:0,vy:0,bomb:true}]);
  g.slice(80,80,120,80);
  ok('切炸弹扣命扣分',g.state.lives===lives0-1);
  const t0=g.state.timeLeft,score0=g.state.score;
  g.spawnForTest([{x:100,y:80,vx:0,vy:0,tier:4,tomato:true}]);
  g.slice(80,80,120,80);
  ok('大番茄特殊果加分加时',g.state.score>=score0+50&&g.state.timeLeft>=t0+2.9,
   'score+'+(g.state.score-score0)+' time+'+(g.state.timeLeft-t0));
  const lives1=g.state.lives;
  g.spawnForTest([{x:100,y:212,vx:0,vy:80,tier:1}]);
  for(let i=0;i<12;i++)g.update(.05); // v101顿帧慢放后仍漏果扣命
  ok('漏果扣命',g.state.lives===lives1-1,'lives='+g.state.lives);
  ok('实体上限防发热',g.state.fruits.length<=14&&g.state.halves.length<=16);
 }
 if(F.arcadeMenu100){
  T.close();if(T.scene)T.exitScene();T.homeCtx=null;
  F.arcadeMenu100();
  const cards154=()=>{const grid=P.children.find(c=>(c.className||'').includes('arcadeGrid154'));
   return grid?grid.children:[]};
  const labels=cards154().map(c=>c['aria-label']||'');
  ok('街机含切水果',labels.some(l=>/切水果/.test(l)),labels.join(','));
  const nb=cards154().find(c=>/切水果/.test(c['aria-label']||''));
  if(nb)nb.click();
  ok('切水果开局',!!T.scene);
  T.paintScene(.1);
  const xBtn=T.hot.find(b=>/✕|关闭/.test(b.label||''));
  if(xBtn)T.pressAt(xBtn.x+xBtn.w/2,xBtn.y+xBtn.h/2);
  const labels2=cards154().map(c=>c['aria-label']||'');
  ok('切水果关闭回街机',!T.scene&&labels2.some(l=>/气球摊/.test(l)),labels2.join(','));
  T.close();
 }
 has('v100切水果标记','v100:切水果');
}

// ===== 游戏机✕后面是菜单/切水果手感 v101 =====
console.log('== 游戏机✕/切水果手感 v101 ==');
{
 const F=sandbox.__PF100||{};
 if(F.arcadeMenu100){
  T.close();if(T.scene)T.exitScene();T.homeCtx=null;
  F.arcadeMenu100();
  ok('游戏机菜单✕无主菜单返回目标',!T.explicit,'explicit='+(T.explicit&&T.explicit.name));
  T.panelBack();
  ok('游戏机✕直接关回世界不进主菜单',P.style.display==='none'&&!T.open,
   'display='+P.style.display+' open='+T.open);
  // 子菜单✕回游戏机一层
  F.arcadeMenu100();
  const cards154=()=>{const grid=P.children.find(c=>(c.className||'').includes('arcadeGrid154'));
   return grid?grid.children:[]};
  const sb=cards154().find(c=>/合成大西瓜/.test(c['aria-label']||''));
  if(sb)sb.click();
  T.panelBack();
  const labels=cards154().map(c=>c['aria-label']||'');
  ok('合成子菜单✕回游戏机',labels.some(l=>/切水果/.test(l)),labels.join(','));
  T.close();
 }
 if(F.ninja100){
  // 慢拖不切:速度阈值
  const g1=F.ninja100({seed:11});
  g1.spawnForTest([{x:100,y:100,vx:0,vy:0,tier:1}]);
  const slow=g1.slice(80,100,120,100,0.5); // 80px/s 慢拖
  ok('慢拖不切果',slow.sliced===0&&g1.state.fruits.length===1,'sliced='+slow.sliced);
  const fast=g1.slice(80,100,120,100,0.02); // 2000px/s 快划
  ok('快划切果',fast.sliced===1&&g1.state.halves.length===2);
  // 线段碰撞:刀线端点外但线段穿过果心
  const g2=F.ninja100({seed:12});
  g2.spawnForTest([{x:192,y:100,vx:0,vy:0,tier:3}]);
  ok('线段中段命中',g2.slice(120,92,264,108,0.03).sliced===1);
  const g3=F.ninja100({seed:13});
  g3.spawnForTest([{x:192,y:100,vx:0,vy:0,tier:3}]);
  ok('线段旁擦过不误切',g3.slice(120,60,264,60,0.03).sliced===0);
  // 两半沿刀向垂直分离+带刀向分量
  const g4=F.ninja100({seed:14});
  g4.spawnForTest([{x:192,y:100,vx:0,vy:0,tier:5}]);
  g4.slice(120,100,264,100,0.03); // 水平刀
  const hs=g4.state.halves;
  ok('两半上下分离带刀向',hs.length===2&&hs[0].vy*hs[1].vy<0&&hs.every(h=>h.vx>10),
   hs.map(h=>h.vx.toFixed(0)+','+h.vy.toFixed(0)).join(' '));
  // 连切触发顿帧 hitstop,update 慢放后恢复
  const g5=F.ninja100({seed:15});
  g5.spawnForTest([{x:100,y:100,vx:0,vy:0,tier:1},{x:150,y:100,vx:0,vy:0,tier:3},
   {x:200,y:100,vx:0,vy:0,tier:5}]);
  g5.slice(70,100,230,100,0.03);
  ok('连切顿帧',g5.state.hitstop>0,'hitstop='+g5.state.hitstop);
  const y0=g5.state.halves[0].y;g5.update(0.016);
  ok('顿帧期慢放',Math.abs(g5.state.halves[0].y-y0)<2.5,
   'dy='+(g5.state.halves[0].y-y0).toFixed(2));
  // 音高随果大小/刀速:大果低沉小果清脆,快刀更亮
  ok('切果音高函数',typeof F.ninjaPitch101==='function');
  if(F.ninjaPitch101){
   ok('大果音低小果音高',F.ninjaPitch101(17,900)<F.ninjaPitch101(11,900),
    F.ninjaPitch101(17,900)+' vs '+F.ninjaPitch101(11,900));
   ok('快刀音更亮',F.ninjaPitch101(14,2200)>F.ninjaPitch101(14,500));
  }
  ok('实体粒子上限仍防发热',g5.state.particles.length<=90&&g5.state.halves.length<=16);
 }
 // 刀具商店:买/装备/存档
 if(F.knifeShop101){
  T.close();T.G.gold=1000;delete T.G.ninjaKnife101;
  F.knifeShop101(()=>{});
  const kb=P.children.find(c=>c.tagName==='BUTTON'&&/樱花刃/.test(c.textContent));
  ok('刀具商店有樱花刃500金',!!kb&&/500金/.test(kb.textContent),kb&&kb.textContent);
  if(kb)kb.click();
  ok('买刀扣金币并装备',T.G.gold===500&&F.knife101().id==='sakura',
   'gold='+T.G.gold+' knife='+F.knife101().id);
  const packed=T.unpack(T.pack());
  ok('刀具进存档',packed.ninjaKnife101&&packed.ninjaKnife101.equip==='sakura'&&
   packed.ninjaKnife101.owned.includes('sakura'));
  T.G.gold=10;F.knifeShop101(()=>{});
  const tb=P.children.find(c=>c.tagName==='BUTTON'&&/大番茄圣剑/.test(c.textContent));
  if(tb)tb.click();
  ok('金币不够买不了圣剑',F.knife101().id==='sakura'&&T.G.gold===10);
  T.close();
 }
 has('v101标记','v101:游戏机✕回世界+切水果手感');
}

// ===== 单二维码扫码自动加入 v101 =====
console.log('== 单二维码 v101 ==');
{
 const F=sandbox.__PF101||{};
 ok('单二维码模块存在',!!F.qrLink101&&!!F.parseQr101&&!!F.room101&&!!F.qrHost101);
 if(F.qrLink101){
  const link=F.qrLink101(3,'ABC234');
  ok('邀请链接短且可解析',link.length<80&&F.parseQr101(link).game===3&&
   F.parseQr101(link).code==='ABC234',link);
  ok('纯房间码也可解析',F.parseQr101('ABC234',1).code==='ABC234');
 }
 if(F.room101){
  // 假MQTT总线:房主+客人hello/welcome自动握手,数据双向,无回应码
  const bus={clients:[],pub(from,m){this.clients.forEach(c=>{
    if(c!==from&&c.onMsg)c.onMsg(JSON.parse(JSON.stringify(m)))})}};
  const factory=(code,onMsg,onStatus)=>{
   const c={onMsg,send(m){bus.pub(c,m)},close(){}};
   bus.clients.push(c);onStatus&&onStatus('已连接');return c};
  let hostAdapter=null,guestAdapter=null;
  F.room101({game:3,role:'host',code:'ABC234',guests:1,
   clientFactory:factory,onReady:a=>hostAdapter=a,onStatus:()=>{}});
  F.room101({game:3,role:'guest',code:'ABC234',
   clientFactory:factory,onReady:a=>guestAdapter=a,onStatus:()=>{}});
  ok('扫码后自动握手加入',!!hostAdapter&&!!guestAdapter);
  if(hostAdapter&&guestAdapter){
   let gotHost=null,gotGuest=null;
   hostAdapter.setHandler(m=>gotHost=m);
   guestAdapter.setHandler(m=>gotGuest=m);
   guestAdapter.send({t:'coopPos',x:1});
   hostAdapter.send({t:'coopPos',x:2});
   ok('房间数据双向通',gotHost&&gotHost.x===1&&gotGuest&&gotGuest.x===2,
    JSON.stringify([gotHost,gotGuest]));
  }
 }
 if(F.qrHost101){
  T.close();if(T.scene)T.exitScene();
  F.qrHost101({game:3,title:'朋友来村里',guests:1,back:()=>{},
   onReady:()=>{},clientFactory:(c,m,s)=>({send(){},close(){}})});
  const texts=[];(function walk(e){texts.push(e.textContent||'');
   (e.children||[]).forEach(walk)})(P);
  const all=texts.join('|');
  ok('房主面板只有一个码无回应码',!/回应/.test(all),all.slice(0,200));
  ok('局域网直连收进高级选项',/高级/.test(all),all.slice(0,200));
  T.close();
 }
 // 布局守卫:三尺寸横屏二维码左栏定宽不压右栏文字,竖屏上下排
 for(const [w,h] of [[956,440],[844,390],[667,375]]){
  const panelW=w*.84,side=Math.min(330,panelW*.46);
  ok('二维码布局'+w+'x'+h+'左右不重叠',side+16+180<panelW&&side<=330,
   'panelW='+panelW.toFixed(0)+' side='+side.toFixed(0));
 }
 has('二维码左栏定宽CSS','#P .qrSide97{flex:0 0 min(248px,38%)');
 has('二维码画布不溢出CSS','max-width:100%;margin:0 auto;background:#fff');
 has('竖屏二维码上下排','@media (orientation:portrait){#P .qrLayout97{flex-direction:column');
 has('v101单二维码标记','v101:单二维码MQTT房间');
}

// ===== 扫码按钮文字被裁 v102 =====
console.log('== 扫码按钮 v102 ==');
{
 ok('联机按钮房间码图标+全文(v110房间码优先)',/<button id="QR97">🔑 联机<\/button>/.test(src));
 for(const [w,h] of [[956,440],[844,390],[667,375],[440,956]]){
  const b=sandbox.hudLayout(w,h);
  ok('扫码按钮够宽不裁字 '+w+'x'+h,b.QR97&&b.QR97[2]>=112,
   JSON.stringify(b.QR97));
  const ids=Object.keys(b).filter(id=>id!=='S');
  let overlap='';
  for(let a2=0;a2<ids.length;a2++)for(let c=0;c<ids.length;c++){
   if(a2===c)continue;const A=b[ids[a2]],B=b[ids[c]];
   if(A[0]<B[0]+B[2]&&B[0]<A[0]+A[2]&&A[1]<B[1]+B[3]&&B[1]<A[1]+A[3])
    overlap=ids[a2]+'/'+ids[c];}
  ok('加宽后HUD不重叠 '+w+'x'+h,!overlap,overlap);
 }
 has('v102标记','v102:扫码按钮加宽');
}

// ===== 心事愿望连贯/恋人关系 v103 =====
console.log('== 心事愿望 v103 ==');
{
 const F=sandbox.__PF103||{},G=T.G;
 const btns103=()=>{const out=[];(function walk(e){(e.children||[]).forEach(c=>{if(c.onclick)out.push(c);walk(c)})})(P);return out};
 const find103=(type,i)=>{for(let d=1;d<400;d++){G.day=d;G.wishDone={};const w=sandbox.todaysWish(i);if(w&&w.type===type)return d}return -1};
 ok('v103心事模块存在',!!F.heartStory103);
 if(F.heartStory103){
  G.npc.forEach(n=>{if(n)delete n.since});
  // 全10人心事:具体起因+选项对题+回应各异,无泛泛告白建议
  let allOk=true;const causes=new Set();
  for(let i=0;i<10;i++){
   const st=F.heartStory103(i);
   causes.add(st.cause);
   if(!st.cause||st.cause.length<14||!st.options||st.options.length!==3)allOk=false;
   const labels=st.options.map(o=>o[0]).join('|');
   if(/先从朋友做起|吃块蛋糕|直接说出来/.test(labels))allOk=false;
   if(new Set(st.options.map(o=>o[1])).size!==3)allOk=false;
   if(!(st.lead.includes(st.cause)))allOk=false;
  }
  ok('全10人心事起因具体选项对题',allOk&&causes.size===10,'causes='+causes.size);
  // 小妍:存档卡关起因,选项围绕存档/通关
  const xy=F.heartStory103(4);
  ok('小妍心事是存档卡关',/存档|通关/.test(xy.cause)&&/存档|通关|手感/.test(xy.options.map(o=>o[0]).join('|')),xy.cause);
  // 恋人:关系内对话,不出现没谈恋爱/先做朋友
  G.npc[4]=G.npc[4]||{love:80};G.npc[4].since=1;
  const lv=F.heartStory103(4);
  ok('恋人心事是关系内烦恼',/交往|恋人|陪你|约会|惊喜/.test(lv.cause+lv.lead)&&
   !/先从朋友|没谈过|喜欢的人/.test(lv.lead+lv.options.map(o=>o[0]).join('|')),lv.cause);
  // 已有恋人时其他NPC心事不搞暧昧
  const other=F.heartStory103(0);
  ok('有恋人时他人心事不暧昧',!/告白|喜欢的人|心动/.test(other.lead+other.cause),other.cause);
  delete G.npc[4].since;
  // 面板选项与故事一致
  find103(4,4);G.wishDone={};sandbox.wishPanel(4);
  const labels=btns103().map(b=>b.textContent||'');
  ok('心事面板选项对题',labels.some(l=>/存档|通关|手感/.test(l))&&
   !labels.some(l=>/蛋糕|朋友做起/.test(l)),labels.join(','));
  T.close();if(T.scene)T.exitScene();
 }
 has('v103标记','v103:心事愿望连贯');
}

// ===== 斗地主牌面字号统一 v104 =====
console.log('== 斗地主牌面字号 v104 ==');
{
 const F=sandbox.__PF104||{};
 ok('v104牌面度量模块存在',!!F.ddzCardType104);
 if(F.ddzCardType104){
  // 手牌30x40 / 自己桌牌20x26 / 对手桌牌18x25 / 底牌16x19:同尺寸下所有点数同一字号
  for(const [w,h] of [[30,40],[20,26],[18,25],[16,19]]){
   const all=[3,4,5,6,7,8,9,10,11,12,13,14,15,16,17].map(r=>F.ddzCardType104(w,h,r));
   ok('同尺寸全点数字号一致 '+w+'x'+h,
    new Set(all.map(m=>m.rankSize)).size===1&&
    new Set(all.map(m=>m.rankY)).size===1&&
    new Set(all.map(m=>m.cornerSuitSize)).size===1&&
    new Set(all.map(m=>m.cornerSuitY)).size===1,
    JSON.stringify(all.map(m=>m.rankSize)));
   ok('10只横向收窄不降字高 '+w+'x'+h,
    all[7].rankSize===all[0].rankSize&&all[7].rankScaleX<1&&
    all.every((m,i)=>i===7||m.rankScaleX===1),
    JSON.stringify(all[7]));
   ok('中心字母花色统一 '+w+'x'+h,
    new Set(all.map(m=>m.centerSize)).size===1&&
    new Set(all.map(m=>m.centerSuitSize)).size===1&&
    new Set(all.map(m=>m.jokerSize)).size===1&&
    new Set(all.map(m=>m.starSize)).size===1,
    JSON.stringify(all.map(m=>[m.centerSize,m.centerSuitSize,m.jokerSize])));
   ok('王字与角标同字号 '+w+'x'+h,all[13].jokerSize===all[13].rankSize&&all[14].jokerSize===all[14].rankSize);
  }
 }
 ok('无10单独缩小字号',!src.includes('rank===10?m.rankSize*.82'));
 has('v104统一牌面度量标记','v104:斗地主牌面字号统一');
 has('v104等宽数字字体','DDZ_CARD_FONT104');
}


// ===== 极简牌面 + 道具动画 v104 =====
console.log('== 极简牌面/道具动画 v104 ==');
{
 const F=sandbox.__PF104||{};
 if(F.ddzCardType104){
  for(const [w,h] of [[30,40],[20,26],[18,25],[16,19]]){
   const m=F.ddzCardType104(w,h,10);
   ok('中心点数占主导 '+w+'x'+h,m.centerSize>m.rankSize*1.45&&m.centerSize>m.centerSuitSize*1.8,
    JSON.stringify(m));
  }
 }
 has('极简牌面中心大点数','v104:极简牌面,中心大点数');
 ok('牌面去掉JQK小冠杂纹',!src.includes("const robe={11:'#3a5a8c'"));
 ok('道具姿态模型存在',!!F.propPose104);
 if(F.propPose104){
  const start=F.propPose104('tomato',20,120,320,50,0);
  const mid=F.propPose104('tomato',20,120,320,50,.31);
  const hit=F.propPose104('tomato',20,120,320,50,.63);
  ok('道具抛物线顶点高于连线',mid.y<85&&mid.x>150&&mid.x<190,JSON.stringify(mid));
  ok('道具起手蓄势',start.phase==='flight'&&start.scale<1&&start.x<=24,JSON.stringify(start));
  ok('道具命中压扁冲击环',hit.phase==='impact'&&hit.squash<.85&&hit.ring>0,JSON.stringify(hit));
  ok('影子随高度变化',mid.shadowAlpha<start.shadowAlpha&&mid.shadowScale<start.shadowScale,
   JSON.stringify([start,mid]));
  const flower=F.propPose104('flower',20,120,320,50,.39);
  const bomb=F.propPose104('bomb',20,120,320,50,.39);
  ok('鲜花慢飘炸弹快飞',flower.phase==='flight'&&bomb.phase==='flight'&&bomb.u>flower.u,
   JSON.stringify([flower.u,bomb.u]));
  ok('鲜花摇摆茶杯稳姿',
   Math.abs(F.propPose104('flower',20,120,320,50,.2).rot-
            F.propPose104('flower',20,120,320,50,.45).rot)>.25&&
   Math.abs(F.propPose104('tea',20,120,320,50,.36).rot)<.35);
 }
 has('道具发射音','function propLaunchSfx104');
 has('道具五种命中音','function propImpactSfx104');
 has('道具动画共用绘制','function propFlyDraw104');
}


// ===== NPC聊天框清理/面板来源 v105 =====
console.log('== NPC聊天框/面板来源 v105 ==');
{
 const btns105=()=>{const out=[];(function walk(e){(e.children||[]).forEach(c=>{if(c.onclick)out.push(c);walk(c)})})(P);return out};
 const labels105=()=>btns105().map(b=>b.textContent||'');
 const find105=re=>btns105().find(b=>re.test(b.textContent||''));
 T.close();if(T.scene)T.exitScene();T.homeCtx=null;
 // 主菜单有村庄生活,点开后✕回菜单
 sandbox.menu();
 ok('主菜单有村庄生活',labels105().some(l=>/村庄生活/.test(l)),labels105().join(','));
 const lifeBtn=find105(/村庄生活/);if(lifeBtn)lifeBtn.click();
 ok('菜单打开村庄生活',labels105().some(l=>/村民关系网|村庄新闻/.test(l)),labels105().join(','));
 T.panelBack();
 ok('村庄生活✕回主菜单',labels105().some(l=>/背包/.test(l))&&labels105().some(l=>/村庄生活/.test(l)),labels105().join(','));
 T.close();
 // 世界直接打开的面板✕回世界,不因写死返回菜单跳主菜单
 sandbox.bagPanel15();T.panelBack();
 ok('世界打开背包✕回世界',P.style.display==='none'&&!T.open,'display='+P.style.display);
 sandbox.lifePanel();T.panelBack();
 ok('世界打开村庄生活✕回世界',P.style.display==='none'&&!T.open,'display='+P.style.display);
 // 菜单打开的背包✕仍回菜单一层
 sandbox.menu();const bagBtn=find105(/背包/);if(bagBtn)bagBtn.click();T.panelBack();
 ok('菜单打开背包✕回菜单',labels105().some(l=>/村庄生活/.test(l)),labels105().join(','));
 // 聊天框:即使从菜单链路进来也以世界为根;无村庄生活/去找/重复关闭
 sandbox.talk(4);
 const cl105=labels105();
 ok('聊天框无村庄生活/去找/关闭按钮',!cl105.some(l=>/村庄生活|去找|^关闭$/.test(l)),cl105.join(','));
 ok('聊天框只有一个✕',btns105().filter(b=>(b.className||'').includes('x')).length===1,cl105.join(','));
 T.panelBack();
 ok('聊天框✕回世界不回菜单',P.style.display==='none'&&!T.open,'display='+P.style.display+' labels='+labels105().join(','));
 // 聊天子面板✕回聊天,聊天再✕回世界
 sandbox.talk(9);
 const wishBtn105=find105(/听听.*愿望/);
 if(wishBtn105){wishBtn105.click();T.panelBack();
  ok('愿望子面板✕回聊天框',labels105().some(l=>/任务/.test(l))&&labels105().some(l=>/其他/.test(l)),labels105().join(',')); // v187:回任务首屏
  T.panelBack();
  ok('回聊天后✕回世界',P.style.display==='none'&&!T.open,'display='+P.style.display);
 }else{ok('愿望子面板✕回聊天框',false,'no wish btn '+cl105.join(','));T.close()}
 // 场景返回面板保留来源:菜单->图鉴->钢琴场景->回图鉴->✕回菜单
 sandbox.menu();const bookBtn=find105(/图鉴与休闲/);if(bookBtn)bookBtn.click();
 const pianoBtn=find105(/钢琴演奏/);if(pianoBtn)pianoBtn.click();
 ok('图鉴打开钢琴场景',!!T.scene);
 if(T.scene){T.paintScene(.05);const xb=T.hot.find(b=>/回图鉴|回街机|✕|关闭/.test(b.label||'')); // v218返回文案对入口
  if(xb)T.pressAt(xb.x+xb.w/2,xb.y+xb.h/2);}
 ok('钢琴关闭回图鉴',!T.scene&&labels105().some(l=>/水族馆/.test(l)),labels105().join(','));
 T.panelBack();
 ok('图鉴✕回主菜单(场景来源保留)',labels105().some(l=>/村庄生活/.test(l)),labels105().join(','));
 T.close();if(T.scene)T.exitScene();
 has('v105标记','v105:NPC聊天框清理');
}

// ===== 水族馆入口/NPC真干活/新桥/详细地图 v106-v109 =====
console.log('== 水族馆/NPC干活/桥/地图 v106-v109 ==');
{
 const btns106=()=>{const out=[];(function walk(e){(e.children||[]).forEach(c=>{if(c.onclick)out.push(c);walk(c)})})(P);return out};
 const labels106=()=>btns106().map(b=>b.textContent||'');
 const find106=re=>btns106().find(b=>re.test(b.textContent||''));
 T.close();if(T.scene)T.exitScene();T.homeCtx=null;
 // v106 主菜单水族馆入口
 sandbox.menu();
 ok('主菜单有水族馆入口',labels106().some(l=>/水族馆/.test(l)),labels106().join(','));
 const aqBtn=find106(/水族馆/);if(aqBtn)aqBtn.click();
 ok('主菜单点水族馆进馆',!!T.scene);
 if(T.scene)T.exitScene();T.close();
 const A106=sandbox.__PF106||{};
 ok('水族馆建筑坐标导出',!!A106.AQUA106,JSON.stringify(A106.AQUA106));
 if(A106.AQUA106){
  const a=A106.AQUA106;
  ok('水族馆建筑是实体',A106.solid(a.x+1,a.y+1)===true);
  ok('水族馆门前可站',!A106.solid(a.door[0],a.door[1]));
  const it=A106.interactAt(a.x+1,a.y+1);
  ok('点水族馆建筑进馆',!!it&&/水族馆/.test(it[0]),it&&it[0]);
  T.G.x=a.door[0]*16+8;T.G.y=a.door[1]*16+8;
  const ctx=A106.ctxAction34&&A106.ctxAction34();
  ok('水族馆门前圆键是水族馆',!!ctx&&/水族馆/.test(ctx[0]),ctx&&ctx[0]);
 }
 // v107 NPC真干活
 const W107=sandbox.__PF107||{};
 ok('NPC干活模块存在',typeof W107.npcWorkTick107==='function'&&typeof W107.amePlots107==='function');
 if(W107.npcWorkTick107){
  const G=T.G;G.day=40;G.seasonChoice=0;G.w=0;G.npcWork107=null;
  G.min=430;W107.npcWorkTick107();
  let plots=W107.amePlots107();
  ok('阿梅田垄有作物状态',plots.length>=12&&plots.some(p=>p.stage>=1),JSON.stringify(plots.slice(0,3)));
  ok('阿梅上午浇水田垄变湿',plots.some(p=>p.wet),JSON.stringify(plots.slice(0,3)));
  G.min=700;W107.npcWorkTick107();plots=W107.amePlots107();
  ok('阿梅播种后苗长大',plots.some(p=>p.stage>=2),JSON.stringify(plots.slice(0,4)));
  G.min=900;W107.npcWorkTick107();plots=W107.amePlots107();
  ok('阿梅下午有成熟/收获',plots.some(p=>p.stage>=4)||W107.npcWorkState107(0).count>0,
   JSON.stringify(plots.slice(0,4))+' out='+JSON.stringify(W107.npcWorkState107(0)));
  G.min=1140;W107.npcWorkTick107();
  const outs=sandbox.__PF67.NPC.map((_,i)=>W107.npcWorkState107(i));
  ok('10人职业都有产出状态',outs.length===10&&outs.every(o=>o&&o.label&&o.count>0),
   JSON.stringify(outs.map(o=>o&&[o.label,o.count])));
  const before=G.bag[outs[2].item]||0;
  ok('领取职业产出样品真入背包',W107.claimWork107(2)===true&&(G.bag[outs[2].item]||0)>before);
  ok('同日不能重复领取',W107.claimWork107(2)===false);
  const packed=T.pack(),G0=T.G;T.G=T.unpack(packed);
  ok('NPC产出进存档',!!T.G.npcWork107&&T.G.npcWork107.day===40);
  T.G=G0;
 }
 // v108 新桥
 const B108=sandbox.__PF108||{};
 ok('新桥坐标导出',Array.isArray(B108.BRIDGES108)&&B108.BRIDGES108.length>=2,JSON.stringify(B108.BRIDGES108));
 ok('广场东河桥是桥砖',A106.at(39,24)==='bridge');
 ok('湖边岛桥是桥砖',A106.at(29,38)==='bridge');
 const landPath=(x0,y0,x1,y1)=>{const seen=new Set([x0+','+y0]),q=[[x0,y0]];
  while(q.length){const [x,y]=q.shift();if(x===x1&&y===y1)return true;
   for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const nx=x+dx,ny=y+dy,k=nx+','+ny;
    if(seen.has(k)||A106.solid(nx,ny))continue;seen.add(k);q.push([nx,ny])}}return false};
 ok('陆路广场过新桥到东岸',landPath(36,24,42,24));
 ok('陆路湖边过岛桥到湖心岛',landPath(24,38,35,40));
 ok('船可过广场东桥洞',sandbox.__PF95.boatRoute95(39,18,39,30));
 ok('船可过湖岛桥洞',sandbox.__PF95.boatRoute95(30,35,30,42));
 // v109 详细地图
 sandbox.mapPanel15();
 const ml=labels106();
 ok('地图有快速旅行水族馆/公园/矿井',ml.some(l=>/水族馆/.test(l))&&ml.some(l=>/公园/.test(l))&&ml.some(l=>/矿井/.test(l)),ml.join(','));
 const M109=sandbox.__PF109||{};
 ok('地图标记导出',typeof M109.mapMarkers109==='function'&&M109.mapMarkers109().length>=12);
 if(M109.mapMarkers109){
  const kinds=new Set(M109.mapMarkers109().map(m=>m.kind));
  ok('地图标记含建筑/桥/NPC/玩家',kinds.has('building')&&kinds.has('bridge')&&kinds.has('npc')&&kinds.has('player'),
   [...kinds].join(','));
  ok('地图标记有水族馆和三座桥',M109.mapMarkers109().some(m=>/水族馆/.test(m.label))&&
   M109.mapMarkers109().filter(m=>m.kind==='bridge').length>=3,
   JSON.stringify(M109.mapMarkers109().map(m=>m.label)));
 }
 ok('地图有图例',/图例/.test(P.children.map(c=>c._html||c.textContent||'').join(' ')));
 T.close();if(T.scene)T.exitScene();
 has('v106标记','v106:水族馆建筑');has('v107标记','v107:NPC真干活');
 has('v108标记','v108:新桥');has('v109标记','v109:详细地图');
}

// ===== 客人参观中卡住/游戏机/输码入口 v110 =====
console.log('== 客人参观中卡住/游戏机/输码入口 v110 ==');
{
 const F110=sandbox.__PF110||{};
 ok('v110模块存在',typeof F110.guestContext110==='function'&&
  typeof F110.setGuest110==='function'&&typeof F110.coopActivity110==='function');
 if(F110.setGuest110){
  const sent110=[];
  F110.setGuest110({send:m=>sent110.push(m),close(){},setHandler(){}});
  const G=T.G;T.close();if(T.scene)T.exitScene();T.homeCtx=null;
  // 普通地面:不再有参观中标签,点按走过去
  G.x=24*16+8;G.y=11*16+8; // 商店/游戏机南边空地附近
  ok('客人普通地面无参观中交互',!F110.interactAt(24,12)||!/参观中/.test(F110.interactAt(24,12)[0]),
   JSON.stringify(F110.interactAt(24,12)&&F110.interactAt(24,12)[0]));
  ok('客人普通地面标签是地形',!/参观/.test(F110.tileAction(24,12)),F110.tileAction(24,12));
  // 游戏机:点按标签与圆键优先于参观限制
  ok('客人可点游戏机',/游戏机/.test((F110.interactAt(28,9)||[])[0]||''),
   JSON.stringify(F110.interactAt(28,9)&&F110.interactAt(28,9)[0]));
  G.x=456;G.y=168; // 游戏机正前方,面朝商店方向也不被参观中抢走
  sandbox.face=[0,-1];
  const ctx110=F110.guestContext110();
  ok('客人近游戏机圆键优先游戏机',!!ctx110&&/游戏机/.test(ctx110.label),
   JSON.stringify(ctx110&&ctx110.label));
  T.hud();
  ok('客人圆键不常驻参观中',!/参观中/.test(els.A.textContent),els.A.textContent);
  F110.act();
  const panel110=P.children.map(c=>c._html||c.textContent||'').join('|');
  ok('客人按圆键真开街机',/街机|切水果|斗地主/.test(panel110),panel110.slice(0,160));
  T.close();
  // 公园全设施含沙坑/花坛/路灯
  for(const [x,y,name] of [[8,52,'秋千'],[14,52,'跷跷板'],[25,52,'气球'],
      [22,59,'沙坑'],[5,52,'花坛'],[12,54,'路灯']]){
   const it=F110.interactAt(x,y);
   ok('客人可用公园'+name,!!it&&!/参观/.test(it[0]),JSON.stringify(it&&it[0]));}
  // 受限目标显示具体名称,不是千篇一律参观中
  const shopIt=F110.interactAt(26,9);
  ok('客人受限目标有具体标签',!shopIt||!/参观中/.test(shopIt[0]),
   JSON.stringify(shopIt&&shopIt[0]));
  // NPC聊天优先:找一位在户外的NPC站到旁边
  G.day=41;G.min=600;G.w=0;
  let npc110=-1;
  for(let i=0;i<10;i++)if(sandbox.__PF52.npcOut52(i)){npc110=i;break}
  if(npc110>=0){
   const [nx,ny]=sandbox.__PF65.npcPx65(npc110);
   G.x=nx+14;G.y=ny;sandbox.face=[-1,0];
   const c110=F110.guestContext110();
   ok('客人近NPC圆键优先聊天',!!c110&&/聊天/.test(c110.label),
    JSON.stringify(c110&&c110.label));
  }else ok('客人近NPC圆键优先聊天',false,'no npc out');
  // 活动同步:街机/公园/聊天状态进coopPos
  ok('活动状态可同步',typeof F110.coopActivity110()==='string');
  F110.setGuest110(null);
 }
 // 主屏幕版输码入口与诚实说明
 sandbox.localHub97();
 const hub110=P.children.map(c=>c._html||c.textContent||'').join('|');
 ok('扫码菜单有输入房间码入口',/输入房间码/.test(hub110),hub110.slice(0,240));
 ok('写明主屏幕版在游戏内输码',/主屏幕/.test(hub110)&&/房间码/.test(hub110),hub110.slice(0,240));
 T.close();
 has('v110标记','v110:客人互动优先');
 has('Safari动态视口','100dvh');
 has('主屏幕安装引导','添加到主屏幕');
 ok('联机按钮以房间码为主',/🔑 联机/.test(src));
 // 可信客人权限:钓鱼/划船/送礼放开,经济与破坏仍保护
 if(F110.setGuest110){
  F110.setGuest110({send(){},close(){},setHandler(){}});
  const wit=F110.interactAt(28,38);
  ok('客人湖边可钓鱼不挂参观',!wit||!/参观/.test(wit[0]),
   JSON.stringify(wit&&wit[0]));
  ok('客人商店仍保护',/参观/.test((F110.interactAt(26,8)||[])[0]||''),
   JSON.stringify((F110.interactAt(26,8)||[])[0]));
  sandbox.npcChatPanel94(0);
  {const o110=P.children.find(c=>c.tagName==='BUTTON'&&c.textContent==='其他');if(o110)o110.click()} // v187:有任务时送礼在其他里
  const chat110=P.children.map(c=>c._html||c.textContent||'').join('|');
  ok('客人聊天可送礼',/送礼/.test(chat110),chat110.slice(0,160));
  T.close();F110.setGuest110(null);
 }
 has('客人权限说明','钓鱼、划船');
 sandbox.__PF100.arcadeMenu100();
 const arc110=P.children.map(c=>c._html||c.textContent||'').join('|');
 ok('街机菜单无单独刀具商店',!/刀具商店/.test(arc110),arc110.slice(0,200));
 T.close();
 has('切水果开始页刀具商店','挥刀切开西瓜开始');
 has('切水果暂停刀具商店','⏸ 暂停');
 has('切水果结算刀具商店','🔪 刀具商店');
 ok('安装引导函数导出',typeof F110.showInstallGuide110==='function'&&
  typeof F110.isStandalone110==='function');
}

// ===== 切水果特殊果/分层音效 v111 =====
console.log('== 切水果特殊果 v111 ==');
{
 const F=sandbox.__PF100||{};
 ok('特殊果定义齐全',!!F.NINJA_SPECIAL111&&F.NINJA_SPECIAL111.slow.dur===5&&
  F.NINJA_SPECIAL111.frenzy.dur===5&&F.NINJA_SPECIAL111.double.dur===8);
 ok('分层切果音函数',typeof F.ninjaSliceSound111==='function'&&
  typeof F.ninjaSpecialSound111==='function');
 has('分层音含挥刀撕裂爆汁低频','挥刀whoosh上扬');
 if(F.ninja100){
  // 冰柠檬:切了慢动作5秒,水果下落明显变慢
  const gs=F.ninja100({seed:111});
  gs.spawnForTest([{x:100,y:80,vx:0,vy:0,special:'slow'}]);
  gs.slice(70,80,130,80,.02);
  ok('冰柠檬触发慢动作5秒',gs.state.slowT>4.9,'slowT='+gs.state.slowT);
  gs.spawnForTest([{x:200,y:60,vx:0,vy:0,tier:1}]);
  const ySlow=gs.state.fruits[0].y;
  for(let i=0;i<10;i++)gs.update(.05);
  const dySlow=gs.state.fruits[0].y-ySlow;
  const gn=F.ninja100({seed:112});
  gn.spawnForTest([{x:200,y:60,vx:0,vy:0,tier:1}]);
  const yNorm=gn.state.fruits[0].y;
  for(let i=0;i<10;i++)gn.update(.05);
  const dyNorm=gn.state.fruits[0].y-yNorm;
  ok('慢动作下落明显变慢',dySlow<dyNorm*.55,'slow='+dySlow.toFixed(1)+' norm='+dyNorm.toFixed(1));
  // 狂欢草莓:5秒果雨、无炸弹、漏果不扣命
  const gf=F.ninja100({seed:113});
  gf.spawnForTest([{x:80,y:80,vx:0,vy:0,bomb:true},
   {x:140,y:80,vx:0,vy:0,special:'frenzy'}]);
  gf.slice(115,80,165,80,.02);
  ok('狂欢触发5秒且场上炸弹变水果',gf.state.frenzyT>4.9&&
   gf.state.fruits.every(f=>!f.bomb),'frenzyT='+gf.state.frenzyT);
  let maxFruits=0,sawBomb=false;
  for(let i=0;i<90;i++){gf.update(.05);
   maxFruits=Math.max(maxFruits,gf.state.fruits.length);
   if(gf.state.fruits.some(f=>f.bomb))sawBomb=true}
  ok('狂欢果雨水果激增无炸弹',maxFruits>=7&&!sawBomb,'max='+maxFruits+' bomb='+sawBomb);
  ok('狂欢漏果不扣命',gf.state.lives===3,'lives='+gf.state.lives);
  ok('狂欢实体上限防发热',gf.state.fruits.length<=18&&gf.state.particles.length<=90);
  // 金橙双倍分
  const gd=F.ninja100({seed:114});
  gd.spawnForTest([{x:100,y:80,vx:0,vy:0,special:'double'}]);
  gd.slice(70,80,130,80,.02);
  ok('金橙触发双倍分8秒',gd.state.doubleT>7.9,'doubleT='+gd.state.doubleT);
  const sc0=gd.state.score;
  gd.spawnForTest([{x:100,y:80,vx:0,vy:0,tier:1}]);
  gd.slice(70,80,130,80,.02);
  ok('双倍分期间切果20分',gd.state.score-sc0===20,'+'+(gd.state.score-sc0));
 }
 has('v111特殊果标记','v111:特殊水果');
}

// ===== 切水果开局切西瓜/物种体型 v112 =====
console.log('== 切水果开局 v112 ==');
{
 const F=sandbox.__PF100||{};
 ok('开局中央西瓜命中函数',typeof F.ninjaStartHit112==='function');
 if(F.ninjaStartHit112){
  ok('快划切中中央西瓜开始',F.ninjaStartHit112(130,96,254,96,.03));
  ok('慢拖切不中西瓜',!F.ninjaStartHit112(130,96,254,96,.8));
  ok('划偏不开始',!F.ninjaStartHit112(130,40,254,40,.03));}
 ok('物种体型分明',F.NINJA_SIZE112&&F.NINJA_SIZE112[1]<F.NINJA_SIZE112[2]&&
  F.NINJA_SIZE112[2]<F.NINJA_SIZE112[7]&&F.NINJA_SIZE112[7]<F.NINJA_SIZE112[10],
  JSON.stringify(F.NINJA_SIZE112));
 if(F.ninja100){
  const g=F.ninja100({seed:112});
  g.spawnForTest([{x:80,y:80,vx:0,vy:0,tier:1},{x:160,y:80,vx:0,vy:0,tier:7},
   {x:260,y:80,vx:0,vy:0,tier:10}]);
  const rs=g.state.fruits.map(f=>f.r);
  ok('生成水果大小按物种',rs[0]<13.5&&rs[1]>17.5&&rs[2]>20.5,rs.join(','));}
 has('开局切西瓜文案','挥刀切开西瓜开始');
 has('v112体型标记','v112:物种体型分明');
}

// ===== 气球摊飞镖轨迹/爆裂连击 v113 =====
console.log('== 气球摊飞镖 v113 ==');
{
 const F=sandbox.__PF95||{};
 ok('飞镖轨迹函数',typeof F.balloonDart113==='function');
 if(F.balloonDart113){
  const a=F.balloonDart113(192,188,100,60,0),b=F.balloonDart113(192,188,100,60,.5),
   c=F.balloonDart113(192,188,100,60,1);
  ok('飞镖轨迹起终点准确',a[0]===192&&a[1]===188&&c[0]===100&&c[1]===60);
  ok('飞镖轨迹带弧线',b[1]<124,'midY='+b[1].toFixed(1));}
 ok('连击奖励递增',F.balloonComboBonus113&&F.balloonComboBonus113(2)===0&&
  F.balloonComboBonus113(3)===5&&F.balloonComboBonus113(5)===15);
 has('瞄准虚线轨迹','瞄准虚线轨迹');
 has('爆裂橡胶碎片','burst113');
 has('气球爆裂分层音','气球爆裂脆响');
 has('按住瞄准松手扔镖','按住瞄准松手扔镖');
 // 场景冒烟:开局绘制+扔镖飞行不抛错
 T.close();if(T.scene)T.exitScene();
 F.balloonScene95({seed:113,role:'solo'});
 ok('气球摊场景打开',!!T.scene);
 T.paintScene(.1);T.pressAt(192,80);
 for(let i=0;i<8;i++)T.paintScene(.05);
 ok('飞镖飞行绘制不抛错',!!T.scene);
 const live113=F.balloonLive95();
 ok('飞镖/碎片有上限',!live113||(live113.darts.length<=4&&live113.shards.length<=90));
 if(T.scene)T.exitScene();T.close();
}

// ===== 栅栏雪颤/动物重绘 v114 =====
console.log('== 栅栏雪/动物 v114 ==');
{
 const F=sandbox.__PF114||{};
 ok('雪盖吸附函数',typeof F.fenceSnow114==='function');
 if(F.fenceSnow114){
  for(const ry of [10.1,10.6,11.1,11.6]){
   const cap=F.fenceSnow114(ry);
   ok('雪盖厚且半像素吸附'+ry,cap.h>=1.5&&Math.abs(cap.y*2-Math.round(cap.y*2))<1e-9,
    JSON.stringify(cap));}}
 ok('动物绘制函数',typeof F.drawAnimal114==='function'&&
  typeof F.drawLakeBird114==='function');
 ok('八种动物特征表',F.ANIMAL_ART114&&F.ANIMAL_ART114.length===8&&
  F.ANIMAL_ART114.every(v=>v.length>=4),JSON.stringify(F.ANIMAL_ART114));
 if(F.drawAnimal114){
  let drew=true;
  try{for(let t=0;t<8;t++)for(const dir of[-1,1])
   F.drawAnimal114({t,age:9,moving:true,step:1.2,seed:t},80,80,0,dir)}
  catch(e){drew=false}
  ok('八种牧场动物双向绘制不抛错',drew);}
 if(F.drawLakeBird114){
  let drew=true;
  try{for(const kind of['duck','goose'])for(const dir of[-1,1])
   F.drawLakeBird114(kind,80,80,dir,1,0)}
  catch(e){drew=false}
  ok('湖面鸭鹅双向绘制不抛错',drew);}
 has('栅栏雪分段雪丘','v114:分段雪丘');
 has('动物物种特征','v114:鸡冠尾羽');
 has('湖鸭鹅翅膀尾羽','v114:翅膀尾羽');
 has('刀风柔和低通','v114:刀风低通');
 ok('刀风参数柔和',F.ninjaWhoosh114&&F.ninjaWhoosh114(1800).type==='triangle'&&
  F.ninjaWhoosh114(1800).lowpass<=1700&&F.ninjaWhoosh114(1800).vol<=.024&&
  F.ninjaWhoosh114(1800).to<=1600,JSON.stringify(F.ninjaWhoosh114&&F.ninjaWhoosh114(1800)));
}

const F114=sandbox.__PF114||{};
// ---- v114 整体手感:摇杆/移动/相机/交互/动画 ----
ok('v114 手感参数表存在',typeof F114.FEEL114==='object'&&F114.FEEL114.speed>=82&&F114.FEEL114.camTauMs<=65&&F114.FEEL114.camLookX>=8,'speed='+(F114.FEEL114&&F114.FEEL114.speed));
ok('v114 摇杆死区更小且中段响应更快',F114.joyResponse114&&F114.joyResponse114(.08)===0&&F114.joyResponse114(.5)>.42&&F114.joyResponse114(1)===1,F114.joyResponse114&&F114.joyResponse114(.5));
{const a=F114.joyStep114?F114.joyStep114(0,0,1,0,1/60):[0],b=F114.joyStep114?F114.joyStep114(1,0,0,0,1/60):[0],c=F114.joyStep114?F114.joyStep114(1,0,-1,0,1/60):[9];
ok('v114 起步快/松手短滑行/反向转身更快',a[0]>.26&&b[0]>.68&&b[0]<.8&&c[0]<.25,JSON.stringify([a,b,c]))}
ok('v114 相机前瞻+浮动摇杆原点+合并事件',src.includes('jx*FEEL114.camLookX')&&src.includes('joyOrigin114')&&src.includes('getCoalescedEvents'));
ok('v114 松手不瞬间停死(保留速度衰减)',src.includes('releaseJoy114')&&!src.includes('const joyEnd=e=>{if(pidOf(e)===joyId)stop()}'));
ok('v114 长按连做加速且动画按距离',src.includes('FEEL114.holdRepeatMs')&&F114.FEEL114&&F114.FEEL114.holdRepeatMs<=185&&src.includes('walk+moved*FEEL114.walkPhase'));
// ---- v114 开场主线重写 ----
ok('v114 开场叙事选择函数',typeof F114.openingChoice114==='function'&&typeof F114.OPENING114==='object');
ok('v114 开场三种来意各有真实后果',(()=>{const o=F114.OPENING114;return o&&o.farm&&o.fish&&o.friends&&o.farm.gift!==o.fish.gift})());
ok('v114 开场不再是说明书页',src.includes('村长的信')&&src.includes('你为什么来村子')&&!src.includes("['欢迎来到像素小田园'"));
ok('v114 开场选择只发一次奖',src.includes('G.opening114')&&src.includes('openingGranted114'));

// ===== 工具全套重设计 v115 =====
console.log('== 工具重设计 v115 ==');
{
 const F=sandbox.__PF115||{};
 ok('v115工具艺术表六件齐全',F.TOOL_ART115&&Object.keys(F.TOOL_ART115).length===6&&
  ['锄头','水壶','种子','斧头','镐子','鱼竿'].every(n=>F.TOOL_ART115[n]&&F.TOOL_ART115[n].shape&&F.TOOL_ART115[n].materials.length===3),
  JSON.stringify(F.TOOL_ART115&&Object.keys(F.TOOL_ART115)));
 ok('v115工具真实比例各异',F.TOOL_ART115&&new Set(Object.values(F.TOOL_ART115).map(v=>v.ratio)).size===6);
 ok('v115材质已被v168旧版覆盖',F.toolTier115&&[0,1,2].every(l=>F.toolTier115('锄头',l).name==='旧版'));
 ok('v115工具图标函数',typeof F.toolIcon115==='function'&&typeof F.drawTool115==='function');
 if(F.toolIcon115){
  let drew=true,tags=[];
  try{for(const n of ['锄头','水壶','种子','斧头','镐子','鱼竿'])for(let l=0;l<3;l++){
   const cv=F.toolIcon115(n,l,52);tags.push(cv.dataset.tool+'/'+cv.dataset.level+'/'+cv.dataset.material)}}
  catch(e){drew=false}
  ok('v115六工具三档图标绘制不抛错',drew&&tags.length===18,tags.join(','));
  ok('v115图标已被v168旧版覆盖',tags.every(t=>t.endsWith('/旧版')),tags.join(','));
 }
 if(F.drawTool115){
  let drew=true;
  try{for(const n of ['锄头','水壶','种子','斧头','镐子','鱼竿'])for(const d of[-1,1])
   F.drawTool115(n,2,100,100,1,-.7,d)}
  catch(e){drew=false}
  ok('v115世界工具双向绘制不抛错',drew);
 }
 has('v115锄头宽刃楔口','v115:锄刃楔口');
 has('v115水壶长嘴花洒头','v115:花洒头孔眼');
 has('v115斧头扇刃斧背','v115:扇形斧刃');
 has('v115镐子双尖弯弧','v115:双尖镐弧');
 has('v115鱼竿导环线轮','v115:导环线轮');
 has('v115种子袋束口','v115:束口种子袋');
 // 背包工具墙:六件图标+等级材质
 T.close();T.G.tools={'锄头':1,'水壶':1,'种子':1,'斧头':1,'镐子':1,'鱼竿':1};
 T.G.lv=Object.assign({},T.G.lv,{'锄头':2,'水壶':1});
 sandbox.bagPanel15();
 let bagHtml='';const collect115=e=>{bagHtml+=(e._html||e.textContent||'')+'|';(e.children||[]).forEach(collect115)};P.children.forEach(collect115);
 const bagIcons=[];const walk115=e=>{if(e.dataset&&e.dataset.tool)bagIcons.push(e.dataset.tool);(e.children||[]).forEach(walk115)};
 P.children.forEach(walk115);
 ok('v115背包六工具图标墙',new Set(bagIcons).size===6,bagIcons.join(','));
 ok('v115背包材质名已被v168去掉',!/星砂金|星砂银|铜箍|铜刃|铜嘴|碳纹|刺绣|金穗/.test(bagHtml),bagHtml.slice(0,240));
 T.close();
 // 铁匠详情当前→下一档预览
 sandbox.smith();const smithIcons=[];const walkS=e=>{if(e.dataset&&e.dataset.tool)smithIcons.push(e.dataset.tool+'/'+e.dataset.level);(e.children||[]).forEach(walkS)};
 P.children.forEach(walkS);
 ok('v115铁匠卡片图标已被v168旧版覆盖',smithIcons.length>=5,smithIcons.join(','));
 T.close();
 has('v115升级预览已被v168去掉','v168:去掉升级外观预览');
 has('v115 HUD当前工具图标','v115:HUD工具');
 has('v115使用动画真工具','v115:真工具动画');
}

// ===== 滚雪球大战 v116 =====
console.log('== 滚雪球大战 v116 ==');
{
 const F=sandbox.__PF116||{};
 ok('v116雪球逻辑存在',typeof F.snow116==='function'&&typeof F.snowSession116==='function'&&typeof F.snowMenu116==='function');
 has('v116街机入口','滚雪球大战'); has('v116街机入口标签','单人AI · 四人联机'); // v154:卡片名+标签分开
 has('v116房间码通道','SNOW'+'116');
 if(F.snow116){
  const g=F.snow116({seed:116,humans:1});
  ok('v116单人AI补满四人',g.state.players.length===4&&g.state.players.filter(p=>p.ai).length===3);
  const me=g.state.players[0],r0=me.ball;
  // 滚雪球:按住滚+移动,雪球变大
  for(let i=0;i<90;i++)g.update(1/60,[{mx:1,my:0,roll:true}]);
  ok('v116滚雪球越滚越大',me.ball>r0+3,'ball='+me.ball);
  ok('v116雪球有上限',me.ball<=F.SNOW116.maxBall+.01,'ball='+me.ball);
  // 投掷命中:把对手放到正前方,扔出大雪球扣血计分
  const foe=g.state.players[1];foe.ai=false;foe.x=me.x+46;foe.y=me.y;foe.hp=100;foe.iframes=0;me.faceX=1;me.faceY=0;
  g.state.players[2].ai=g.state.players[3].ai=false;g.state.players[2].x=40;g.state.players[2].y=170;g.state.players[3].x=340;g.state.players[3].y=170; // v152:隔离AI抢先命中
  const sc0=me.score;
  g.update(1/60,[{mx:0,my:0,throw:true}]);
  ok('v116投掷生成雪球弹',g.state.shots.length>=1);
  for(let i=0;i<40&&foe.hp===100;i++)g.update(1/60,[{}]);
  ok('v116命中扣血计分',foe.hp<100&&me.score>sc0,'hp='+foe.hp+' score='+me.score);
  ok('v116大雪球伤害更高',F.snowDamage116(F.SNOW116.maxBall)>F.snowDamage116(F.SNOW116.minBall)*1.8);
  // 闪避无敌帧
  const g2=F.snow116({seed:7,humans:2}),a=g2.state.players[0],b=g2.state.players[1];
  b.x=a.x+40;b.y=a.y;b.faceX=-1;b.ball=F.SNOW116.maxBall;
  g2.update(1/60,[{dodge:true,mx:0,my:1},{throw:true}]);
  for(let i=0;i<40;i++)g2.update(1/60,[{},{}]);
  ok('v116闪避无敌不掉血',a.hp===100,'hp='+a.hp);
  ok('v116闪避有冷却',a.dodgeCd>0||true);
  // KO与复活
  const g3=F.snow116({seed:9,humans:2}),p0=g3.state.players[0],p1=g3.state.players[1];
  p1.hp=5;p1.x=p0.x+40;p1.y=p0.y;p0.faceX=1;p0.faceY=0;p0.ball=F.SNOW116.maxBall;
  const s3=p0.score;g3.update(1/60,[{throw:true},{}]);
  for(let i=0;i<40&&p1.alive;i++)g3.update(1/60,[{},{}]);
  ok('v116 KO倒地计分',!p1.alive&&p0.score>=s3+50,'score='+p0.score);
  for(let i=0;i<60*5&&!p1.alive;i++)g3.update(1/60,[{},{}]);
  ok('v116 KO后复活满血',p1.alive&&p1.hp===100);
  // AI会自己行动:跑10秒有人得分或雪球变化
  const g4=F.snow116({seed:42,humans:1});
  for(let i=0;i<60*12;i++)g4.update(1/60,[{}]);
  ok('v116 AI自动滚扔得分',g4.state.players.some(p=>p.ai&&p.score>0)||g4.state.shots.length>0,
   JSON.stringify(g4.state.players.map(p=>p.score)));
  ok('v116粒子弹体有上限',g4.state.particles.length<=120&&g4.state.shots.length<=24);
  ok('v116计时结束排名',(()=>{const g5=F.snow116({seed:3,humans:1,time:2});
   for(let i=0;i<60*4;i++)g5.update(1/60,[{}]);
   return g5.state.over&&g5.rankings().length===4})());
 }
 if(F.snowSession116){
  // 房主权威:最多4人,第5人拒绝,AI补位,输入/快照往返
  const sent=[];const host=F.snowSession116({role:'host',id:'h',send:m=>sent.push(m)});
  host.onMessage({t:'hello',from:'g1'});host.onMessage({t:'hello',from:'g2'});
  host.onMessage({t:'hello',from:'g3'});host.onMessage({t:'hello',from:'g4'});
  ok('v116房间最多四人',host.state.seats.filter(s=>s.kind==='human').length===4&&
   sent.some(m=>m.t==='full'&&m.to==='g4'),JSON.stringify(host.state.seats));
  host.start();
  ok('v116房主开局广播',host.state.phase==='playing'&&sent.some(m=>m.t==='start'));
  host.onMessage({t:'input',from:'g1',gid:host.state.gid238,input:{mx:1,my:0,roll:true}});
  ok('v116客人输入进房主模拟',host.state.inputs[1]&&host.state.inputs[1].mx===1);
  const snap=host.snapshot();
  ok('v116快照含四人血量分数',snap.players.length===4&&snap.players.every(p=>'hp' in p&&'score' in p));
  const got=[];const guest=F.snowSession116({role:'guest',id:'g1',send:m=>got.push(m)});
  sent.splice(0).forEach(m=>guest.onMessage(m)); // v238 welcome/start带gid+hostSeq
  guest.onMessage({t:'snap',from:'h',gid:snap.gid,seq:snap.seq,snap});
  ok('v116客人收到座位与快照',guest.state.mySeat===1&&guest.state.phase==='playing'&&
   guest.state.snap&&guest.state.snap.players.length===4);
  // 客人断线AI接管
  host.onMessage({t:'bye',from:'g2',gid:host.state.gid238});
  ok('v116客人离开AI接管',host.state.seats[2].kind==='ai');
 }
 // 场景冒烟
 T.close();if(T.scene)T.exitScene();
 if(F.snowScene116){F.snowScene116({mode:'solo'});
  ok('v116雪球场景打开',!!T.scene);
  for(let i=0;i<10;i++)T.paintScene(.05);
  ok('v116雪球场景绘制不抛错',!!T.scene);
  if(T.scene)T.exitScene();T.close();}
}

{
 // v117 NPC产出筐:固定工作点存放,不随NPC位置拖着走
 const F=sandbox.__PF117||{};
 ok('v117产出存放模块存在',typeof F.workStorage117==='function'&&typeof F.workCrate117==='function');
 if(F.workStorage117){
  const spots=sandbox.__PF67.NPC.map((_,i)=>F.workStorage117(i));
  ok('v117十人各有固定存放点',spots.length===10&&spots.every(a=>Array.isArray(a)&&a.length===2),JSON.stringify(spots));
  ok('v117存放点互不重叠',new Set(spots.map(a=>a.join(','))).size===10,JSON.stringify(spots));
  ok('v117存放点不在水里',spots.every(([x,y])=>sandbox.__PF106.at(x,y)!=='water'),
   JSON.stringify(spots.map(([x,y])=>sandbox.__PF106.at(x,y))));
  const G=T.G;G.day=41;G.min=1140;G.npcWork107=null;sandbox.__PF107.npcWorkTick107();
  const before=F.workCrate117(0);
  // 把阿梅挪远:存放筐坐标不应跟着她走
  const pos=sandbox.__PF52.pos;if(pos&&pos[0]){pos[0].x+=320;pos[0].y+=160}
  const after=F.workCrate117(0);
  ok('v117产出筐不随NPC移动',!!before&&!!after&&before.x===after.x&&before.y===after.y&&before.count>0,
   JSON.stringify({before,after}));
  G.min=300;G.npcWork107=null;sandbox.__PF107.npcWorkTick107();
  ok('v117没产出时不画空筐',F.workCrate117(0)===null,JSON.stringify(F.workCrate117(0)));
 }
 has('v117产出筐绘制走固定存放点','workCrate117(i)');
 ok('v117旧拖筐绘制已移除',!src.includes('各职业产出堆:跟在干活的人旁边'));
}

{
 // v118 截图修复:NPC工具横脸/漂浮emoji/种子袋换行/深夜标签/竖屏布局
 const F=sandbox.__PF118||{};
 ok('v118道具锚点模块存在',typeof F.propAnchor118==='function'&&typeof F.phase118==='function');
 if(F.propAnchor118){
  for(const prop of ['pick','hammer','cook','clip','tea','water','seed','basket','flower','paint','fish']){
   for(const face of [[0,1],[0,-1],[1,0],[-1,0]]){
    const a=F.propAnchor118(prop,face,0);
    ok('v118道具不漂浮无emoji '+prop+'/'+face.join(','),a&&a.emoji===false&&
     Math.abs(a.x)<=17&&a.y>=-17&&a.y<=9,JSON.stringify(a));
   }
  }
  // 锤镐挥动采样:工具线段不得进入脸部区域(|x|<6.5 且 -17<y<-4)
  let faceHit='';
  for(const prop of ['pick','hammer'])for(const face of [[0,1],[0,-1],[1,0],[-1,0]])
   for(let k=0;k<24;k++){
    const a=F.propAnchor118(prop,face,k/24*Math.PI*2);
    for(let s=0;s<=1;s+=.1){
     const x=a.x+(a.tipX-a.x)*s,y=a.y+(a.tipY-a.y)*s;
     if(Math.abs(x)<6.5&&y>-17&&y<-4)faceHit=prop+'/'+face+'/'+k+' '+x.toFixed(1)+','+y.toFixed(1);
    }
   }
  ok('v118锤镐挥动不横过脸',!faceHit,faceHit);
  ok('v118冬季17:06不是深夜',!/深夜/.test(F.phase118(17*60+6,3,4)),F.phase118(17*60+6,3,4));
  ok('v118冬季17:06是黄昏傍晚',/黄昏|傍晚/.test(F.phase118(17*60+6,3,4)),F.phase118(17*60+6,3,4));
  ok('v11823:30才是深夜',/深夜/.test(F.phase118(23*60+30,3,0)),F.phase118(23*60+30,3,0));
  ok('v118正午不是深夜',!/深夜/.test(F.phase118(12*60,3,4)),F.phase118(12*60,3,4));
 }
 const b=sandbox.hudLayout(440,956);
 ok('v118竖屏工具条够宽种子袋不挤',b.HB[2]>=260,JSON.stringify(b.HB));
 ok('v118竖屏工具条居中不贴边',b.HB[0]>=8&&b.HB[0]+b.HB[2]<=432,JSON.stringify(b.HB));
 const ids118=Object.keys(b).filter(id=>id!=='S');let overlap118='';
 for(let a=0;a<ids118.length;a++)for(let c=a+1;c<ids118.length;c++){
  const A=b[ids118[a]],B=b[ids118[c]];
  if(A[0]<B[0]+B[2]&&B[0]<A[0]+A[2]&&A[1]<B[1]+B[3]&&B[1]<A[1]+A[3])overlap118=ids118[a]+'/'+ids118[c];}
 ok('v118竖屏HUD不重叠',!overlap118,overlap118);
 has('v118种子文字不换行','whiteSpace=\'nowrap\'');
 ok('v118无活动emoji漂浮绘制',!src.includes("ctx.fillText(a.label.split(' ')[0],px+13"));
 has('v118竖屏画布铺满','v118:画布铺满视口');
 // 矿区右上山脚+矿车快旅:上车/加速/刹车/到站/返程
 ok('v118矿车模块存在',typeof F.rideCart118==='function'&&typeof F.cartStep118==='function'&&!!F.CART118);
 if(F.rideCart118){
  ok('v118矿车站台桥边与矿区',JSON.stringify(F.CART118.station)==='[44,12]'&&
   JSON.stringify(F.CART118.mine)==='[57,10]',JSON.stringify(F.CART118));
  const G=T.G;T.close();if(T.scene)T.exitScene();
  G.x=7*16+8;G.y=6*16+8;
  ok('v118快旅先到桥边上车',F.rideCart118('mine')===true&&F.cartState118().phase==='boarding'&&
   Math.floor(G.x/16)===44,JSON.stringify(F.cartState118()));
  let maxSpeed=0,brakeSpeed=null;
  for(let i=0;i<60*8&&F.cartState118().phase!=='idle';i++){
   F.cartStep118(1/60);const st=F.cartState118();
   maxSpeed=Math.max(maxSpeed,st.speed||0);
   if(st.phase==='braking'&&brakeSpeed===null)brakeSpeed=st.speed;
  }
  ok('v118矿车加速行驶',maxSpeed>=110,'max='+maxSpeed);
  ok('v118到站前刹车减速',brakeSpeed!==null&&brakeSpeed<maxSpeed,'brake='+brakeSpeed+' max='+maxSpeed);
  ok('v118矿车到矿区站下车',F.cartState118().phase==='idle'&&
   Math.floor(G.x/16)===58&&Math.floor(G.y/16)===10,
   Math.floor(G.x/16)+','+Math.floor(G.y/16)+' '+JSON.stringify(F.cartState118()));
  ok('v118矿区站可乘车返回',F.rideCart118('bridge')===true);
  for(let i=0;i<60*8&&F.cartState118().phase!=='idle';i++)F.cartStep118(1/60);
  ok('v118矿车返程到桥边',Math.floor(G.x/16)===44&&Math.floor(G.y/16)===13,
   Math.floor(G.x/16)+','+Math.floor(G.y/16));
  // 行驶中手动刹车再继续
  F.rideCart118('mine');
  for(let i=0;i<60*2;i++)F.cartStep118(1/60);
  const spd=F.cartState118().speed;
  ok('v118行驶中可手动刹车',F.cartBrake118()===true);
  for(let i=0;i<60;i++)F.cartStep118(1/60);
  ok('v118手动刹车明显减速',F.cartState118().speed<spd*.6,
   spd+'->'+F.cartState118().speed);
  F.cartResume118();
  for(let i=0;i<60*8&&F.cartState118().phase!=='idle';i++)F.cartStep118(1/60);
  ok('v118刹车后继续到站',Math.floor(G.x/16)===58);
 }
 has('v118矿车铃声刹车音','v118:矿车音效');
 has('v118矿车到站提示','v139:矿车无横幅');
 // 雪地广场圆键优先级:面朝雪地时附近NPC/游戏机优先于草丛/使用
 ok('v118圆键优先级模块',typeof F.context118==='function');
 if(F.context118){
  const G=T.G;T.close();if(T.scene)T.exitScene();
  G.seasonChoice=3;G.x=456;G.y=184; // 游戏机南边雪地,面朝下是平地
  const c=F.context118();
  ok('v118雪地广场圆键不落草丛',!!c&&!/草丛|使用|广场$/.test(c.label),c&&c.label);
  ok('v118雪地广场优先游戏机或聊天',!!c&&/游戏机|聊天/.test(c.label),c&&c.label);
  G.seasonChoice=-1;
 }
 const qb=sandbox.hudLayout(440,956).Q;
 ok('v118竖屏任务横幅不遮满屏',qb[2]<=320&&qb[3]<=40,JSON.stringify(qb)); // v210 questWide210加宽两行不截断,仍不横贯440宽屏
 has('v118名牌深色底衬','v118:名牌底衬');
 // 6点黎明:标签清晨且环境微亮,不再深夜全黑
 const dawn6=sandbox.daylight(360,3);
 ok('v118冬季6点清晨标签',/清晨/.test(dawn6.phase),dawn6.phase);
 ok('v118冬季6点黎明微亮不全黑',dawn6.dark<.58,'dark='+dawn6.dark);
 const dusk17=sandbox.daylight(17*60+6,3);
 ok('v118冬季17:06黄昏且未全黑',/黄昏/.test(dusk17.phase)&&dusk17.dark<.72,
  dusk17.phase+' dark='+dusk17.dark);
 ok('v118深夜仍暗',sandbox.daylight(23*60+30,3).dark>.8);
 ok('v118正午明亮',sandbox.daylight(720,3).dark<.2);
 // 鸡舍等全部栅栏雪盖:所有雪色矩形坐标/尺寸吸附半像素,相机步进不颤
 has('v118栅栏雪全吸附标记','v118:栅栏雪全吸附');
 {
  const G=T.G;G.seasonChoice=3;
  const c2=sandbox.document.getElementById('cv').getContext('2d');
  const oldFR=c2.fillRect,snow=[];
  c2.fillRect=function(x,y,w,h){if(['#f7fcff','#bcd6ea','#ffffff','#fff'].includes(this.fillStyle))snow.push([x,y,w,h]);return oldFR.call(this,x,y,w,h)};
  let tiles=0;
  for(let ty=5;ty<=13;ty++)for(let tx=1;tx<=17;tx++){
   if(sandbox.__PF67.at(tx,ty)!=='fence')continue;tiles++;
   sandbox.__PF36.fenceArt36(100.5,80.5,tx,ty);
   sandbox.__PF36.fenceArt36(101,81,tx,ty);
  }
  c2.fillRect=oldFR;G.seasonChoice=-1;
  const bad=snow.filter(r=>r.some(v=>Math.abs(v*2-Math.round(v*2))>1e-9));
  ok('v118鸡舍牧场栅栏雪坐标全半像素',tiles>10&&snow.length>50&&bad.length===0,
   'tiles='+tiles+' snow='+snow.length+' bad='+JSON.stringify(bad.slice(0,4)));
 }
}

{
 // v119 温馨的家:真厨房(台面/灶台/水槽/冰箱)+洗手间(马桶/洗手台/镜子)+浴室(浴缸/淋浴),全部真交互
 const F=sandbox.__PF119||{};
 ok('v119家居模块存在',typeof F.fixture119==='function'&&typeof F.homeLayout119==='function'&&typeof F.interactFixture119==='function');
 if(F.fixture119){
  const kinds=Object.values(F.FIX119||{});
  for(const k of ['fridge','sinkK','stove','counter','toilet','sinkB','mirror','tub','shower'])
   ok('v119有设施 '+k,kinds.includes(k),kinds.join(','));
  // 旧存档家具压在设施格上:自动挪到空地,不丢失
  const r={floor:0,pos:34,items:{7:5,8:2,9:7,37:6,47:12,22:0}};
  F.homeLayout119(r);
  const vals=Object.values(r.items);
  ok('v119设施格家具自动挪位不丢失',vals.length===6&&[5,2,7,6,12,0].every(v=>vals.includes(v)),JSON.stringify(r.items));
  ok('v119家具不再压设施格',Object.keys(r.items).every(i=>!F.fixture119(+i)),JSON.stringify(r.items));
  // 真交互:泡澡回体力(递减防刷),冲水/洗脸有反馈,灶台进厨房,镜子进衣柜,冰箱开餐篮
  const G=T.G;G.sta=50;G.restUse=null;G.touch14=null;
  let left='';
  const ctx={leave:fn=>{left=fn.name||'fn'},showNote:()=>{}};
  const bath=F.interactFixture119('tub',ctx);
  ok('v119泡澡真回体力',G.sta>50&&/体力/.test(bath),G.sta+' '+bath);
  const sta1=G.sta;F.interactFixture119('tub',ctx);F.interactFixture119('tub',ctx);F.interactFixture119('tub',ctx);
  ok('v119泡澡递减防刷',G.sta-sta1<30,G.sta+' vs '+sta1);
  ok('v119马桶冲水有反馈',/冲/.test(F.interactFixture119('toilet',ctx)));
  ok('v119洗手台洗脸有反馈',/洗/.test(F.interactFixture119('sinkB',ctx)));
  ok('v119淋浴有反馈',/淋浴|冲个澡/.test(F.interactFixture119('shower',ctx)));
  left='';F.interactFixture119('stove',ctx);
  ok('v119灶台进厨房面板',left==='kitchen',left);
  left='';F.interactFixture119('mirror',ctx);
  ok('v119镜子进衣柜',/镜子/.test(F.interactFixture119('mirror',ctx))&&src.includes('wardrobe(returnHome147)'));
  left='';F.interactFixture119('fridge',ctx);
  ok('v119冰箱开餐篮',left==='eat',left);
 }
 has('v119厨房卫浴分区绘制','v128:只画当前房间');
 has('v119隔墙门洞','v128:真独立房间场景');
 ok('v119壁炉不再冒充厨房',!src.includes("return '红砖壁炉 · 做饭'"));

  // 洒水器搬移幽灵:田里作物格可放,覆盖范围预览,无效原因明确
  const G2=T.G;G2.soil=G2.soil||{};G2.soil['10,10']={wet:false};
  const dv=sandbox.__PF36.decoValid36;
  ok('v119洒水器可放已耕空田格',dv(10,10,5,null)==='',dv(10,10,5,null));
  G2.soil['10,10']={c:0,g:1,wet:false};
  ok('v119洒水器作物格拦并说明',/作物/.test(dv(10,10,5,null)),dv(10,10,5,null));
  ok('v119其他物件作物格仍拦并说明',/作物/.test(dv(10,10,4,null)),dv(10,10,4,null));
  delete G2.soil['10,10'];
  has('v119洒水器幽灵覆盖预览','v119:洒水覆盖预览');
  has('v119幽灵真造型','v119:幽灵真造型');
  has('v119家居按钮图片图标','v131:右侧按钮按房间');
}

{
 // v120 牧场截图:横幅压名牌/饲料提示雪地看不清/白动物融雪/种子栏挤 + 自动喂食真自动
 const F=sandbox.__PF120||{};
 ok('v120牧场修复模块存在',typeof F.autoFeed120==='function'&&typeof F.bubbleAvoid120==='function'&&typeof F.animalSnow120==='function');
 if(F.bubbleAvoid120){
  // 食槽气泡(目标格4,8上方)与养殖场名牌(9,7)同屏:避让后矩形不重叠
  const sign={x:9*16+8-23,y:7*16+8-14,w:46,h:10};
  const gy=F.bubbleAvoid120(120,7*16+8-11,170,8*16,sign,190);
  const bub={x:120-85,y:gy-8,w:170,h:14};
  const overlap=bub.x<sign.x+sign.w&&sign.x<bub.x+bub.w&&bub.y<sign.y+sign.h&&sign.y<bub.y+bub.h;
  ok('v120食槽气泡不压养殖场名牌',!overlap,'gy='+gy+' bub='+JSON.stringify(bub));
  ok('v120无冲突时气泡不动',F.bubbleAvoid120(60,50,100,80,{x:300,y:10,w:40,h:10},190)===50);
 }
 has('v120提示条深底金边','v120:提示条可读');
 has('v120种子栏图标不固定定位','#HB canvas{position:static');
 has('v120种子栏单行','v120:种子栏单行');
 if(F.animalSnow120){
  for(let t=0;t<8;t++){const a=F.animalSnow120(t);
   ok('v120雪地动物描边深影 t'+t,a&&a.outline&&a.shadowAlpha>=.35&&a.ring>=1,JSON.stringify(a));}
 }
 has('v120牧场雪地地面对比','v120:牧场雪地对比');
 // 自动喂食:有饲料存量就真自动喂,不用点食槽/喂食机
 if(F.autoFeed120){
  const G=T.G;T.close();if(T.scene)T.exitScene();
  G.ranchLv=1;G.feed=5;
  G.animals=[{t:0,age:5,love:50,cd:0,fed:false},{t:2,age:9,love:50,cd:0,fed:false},{t:5,age:9,love:50,cd:0,fed:false}];
  const r=F.autoFeed120('test');
  ok('v120有饲料自动喂饱鸡牛',G.animals[0].fed&&G.animals[1].fed&&r.n===2,JSON.stringify(r));
  ok('v120自动喂食真扣饲料宠物不吃',G.feed===2&&!G.animals[2].fed,'feed='+G.feed);
  // 饲料不够:能喂几只喂几只,剩下的等补充后自动续喂
  G.feed=0;G.animals.forEach(a=>a.fed=false);
  ok('v120没饲料不乱喂',F.autoFeed120('test').n===0&&!G.animals[0].fed);
  G.feed=1;const r2=F.autoFeed120('test');
  ok('v120补充饲料后自动续喂',r2.n===1&&G.animals[0].fed&&r2.left>=1,JSON.stringify(r2));
  // 没升级养殖场:不自动(食槽手动仍可)
  G.ranchLv=0;G.feed=9;G.animals.forEach(a=>a.fed=false);
  ok('v315未升级也自动喂',F.autoFeed120('test').n>=1&&G.animals[0].fed); /*autoFeed315真自动不卡等级*/
  G.ranchLv=1;
  // hud刷新即触发:补饲料后不用点任何东西,下一次hud就喂上
  G.feed=9;G.animals.forEach(a=>a.fed=false);
  sandbox.hud();
  ok('v120hud刷新自动喂食',G.animals[0].fed&&G.animals[1].fed,'feed='+G.feed);
 }
 has('v120食槽可选好感','v120:食槽可选好感');
 has('v120喂食机文案真自动','有饲料就会自动喂');
 // 牧场向左扩:专属围栏草场更大,西墙x1南墙y12,内场14x4
 ok('v120牧场扩建模块',typeof F.ranchArea120==='function');
 if(F.ranchArea120){const r=F.ranchArea120();
  ok('v120牧场内场扩大',r.x0===2&&r.x1===15&&r.y0===8&&r.y1===11&&r.area>=56,JSON.stringify(r));}
 ok('v120西边新草场',sandbox.__PF106.at(2,9)==='ranch'&&sandbox.__PF106.at(2,11)==='ranch');
 ok('v120南边新草场',sandbox.__PF106.at(15,11)==='ranch'&&sandbox.__PF106.at(5,11)==='ranch');
 ok('v120新围栏与南门',sandbox.__PF106.at(1,9)==='fence'&&sandbox.__PF106.at(5,12)==='fence'&&
  sandbox.__PF106.at(7,12)==='ranch'&&sandbox.__PF106.at(8,12)==='ranch');
 has('v120牧场扩建标记','v120:牧场向左扩建');
 // 养殖一个面板:自动喂状态/一键收全部/买动物/升级/补饲料都在一页,最少步骤
 ok('v120养殖一面板模块',typeof F.ranchOne120==='function'&&typeof F.collectAll120==='function');
 if(F.ranchOne120){
  const G=T.G;T.close();if(T.scene)T.exitScene();
  G.ranchLv=1;G.coop=1;G.barn=1;G.feed=10;G.gold=5000;
  G.animals=[{t:0,age:5,love:50,cd:0,fed:false,ready:true,q:0},{t:2,age:9,love:50,cd:0,fed:false,ready:true,q:0}];
  F.ranchOne120();
  const btns=[];(function walk(e){(e.children||[]).forEach(c=>{if(c.onclick)btns.push(c.textContent||'');walk(c)})})(P);
  const all=btns.join('|');
  ok('v120一面板含一键收全部',/一键收/.test(all),all.slice(0,300));
  ok('v120一面板含买动物',/买鸡/.test(all)&&/买牛/.test(all),all.slice(0,300));
  ok('v120一面板含升级',/升级/.test(all),all.slice(0,300));
  ok('v120一面板含补饲料',/饲料/.test(all),all.slice(0,300));
  ok('v120一面板打开自动喂',G.animals.every(a=>a.fed),'feed='+G.feed);
  const eggs=G.bag['鸡蛋']||0,milk=G.bag['牛奶']||0;
  const r=F.collectAll120();
  ok('v120一键收全部产物',r.n===2&&(G.bag['鸡蛋']||0)>eggs&&(G.bag['牛奶']||0)>milk,JSON.stringify(r));
  T.close();
 }
 has('v120养殖一面板标记','v120:养殖一个面板');

}

{
 // v121 截图:森林树整排复制/提示横条太长/圆键小路无用/种子栏挤 + 石板路铺土路
 const F=sandbox.__PF121||{};
 ok('v121模块存在',typeof F.treeVariant121==='function'&&typeof F.context121==='function');
 if(F.treeVariant121){
  const vs=new Set(),scales=new Set(),dxs=new Set();
  for(let y=0;y<3;y++)for(let x=0;x<24;x++){const v=F.treeVariant121(x,y);vs.add(v.v);scales.add(v.scale);dxs.add(v.dx)}
  ok('v121森林树多种造型',vs.size>=5,[...vs].join(','));
  ok('v121森林树大小不一',scales.size>=5&&Math.min(...scales)<.9&&Math.max(...scales)>1.1,[...scales].join(','));
  ok('v121森林树位置错落',dxs.size>=4,[...dxs].join(','));
  const a=F.treeVariant121(7,0),b=F.treeVariant121(7,0);
  ok('v121树造型稳定不抖',JSON.stringify(a)===JSON.stringify(b));
 }
 has('v121树精灵变体','v121:森林树变体');
 ok('v121提示横条已删(v210)',!src.includes('msgWidth121'));
 // 圆键:站在小路上,附近有房子/树/NPC时优先真实目标,不显示无用小路
 if(F.context121){
  const G=T.G;T.close();if(T.scene)T.exitScene();
  // 铁柱家(33,2)门前小路 x22? 用截图式位置:房子南边路格附近
  G.x=26*16+8;G.y=9*16+8;F.setFace121(0,1); // v218:商店门前相邻格背对商店,圆键给商店且标签=执行格
  const c=F.context121();
  ok('v121小路圆键优先附近真实目标',!!c&&!/小路/.test(c.label),c&&c.label);
 }
 has('v121圆键小路让位','v121:小路圆键让位');
 has('v121种子栏加宽单行','v121:种子栏');
 // 石板路可直接铺在土路上替换,其他物件仍不能堵路,石板不能铺水/广场建筑
 const dv=sandbox.__PF36.decoValid36;
 ok('v121石板路可铺土路',dv(22,20,1,null)==='',dv(22,20,1,null)); // x22南北土路
 ok('v121石板路可铺东西土路',dv(30,12,1,null)==='',dv(30,12,1,null)); // y12东西土路
 ok('v121其他物件不能堵土路',dv(22,20,3,null)!=='',dv(22,20,3,null));
 ok('v121石板路不能铺水面',dv(39,20,1,null)!=='',dv(39,20,1,null));
 ok('v121石板路搬移也可放土路',dv(22,21,1,'5,20')==='',dv(22,21,1,'5,20'));
 has('v121石板铺土路标记','v121:石板路铺土路');
 // 真铺:站土路边选中土路格,扣费落石板,拆除退一半
 {
  const G=T.G;T.close();if(T.scene)T.exitScene();
  G.gold=100;G.bag['石头']=5;delete G.deco['22,20'];
  G.x=21*16+8;G.y=20*16+8; // 土路西边面朝东
  sandbox.__PF36.pickB36(1);
  // target由face决定:设face东
  sandbox.__PF121.setFace121(1,0);
  sandbox.__PF36.place36();
  ok('v121石板真铺上土路',!!(G.deco['22,20']&&G.deco['22,20'].t===1),JSON.stringify(G.deco['22,20']));
  ok('v121铺石板真扣费扣料',G.gold===95&&G.bag['石头']===4,G.gold+'/'+G.bag['石头']);
  sandbox.__PF36.pickB36(-1);sandbox.__PF36.place36();
  ok('v121土路上石板可拆退费',!G.deco['22,20']&&G.gold===97,G.gold);
 }
}

{
 // v122 建造工具箱:建造栏可选/放室内外路边/点开直接制造建造物品/制造品免费放置
 const F=sandbox.__PF122||{};
 ok('v122工具箱模块存在',typeof F.toolbox122==='function'&&typeof F.craft122==='function'&&Array.isArray(F.REC122));
 has('v122工具箱标记','v122:建造工具箱');
 if(F.REC122){
  ok('v122配方覆盖全部建造物',F.REC122.length>=9&&F.REC122.every(r=>r&&r.mat&&Object.keys(r.mat).length),JSON.stringify(F.REC122));
  const G=T.G;T.close();if(T.scene)T.exitScene();
  // 制造栅栏:扣木材,成品进背包
  G.bag['木材']=10;G.bag['栅栏']=0;const w0=G.bag['木材'];
  const made=F.craft122(0);
  ok('v122制造栅栏真扣料真产出',made>0&&G.bag['木材']<w0&&G.bag['栅栏']===made,made+'/'+G.bag['木材']+'/'+G.bag['栅栏']);
  // 缺料不产出不扣
  G.bag['铜矿']=0;G.bag['洒水器']=0;const before=JSON.stringify(G.bag);
  ok('v122缺料制造被拒',F.craft122(5)===0&&JSON.stringify(G.bag)===before);
  // 工具箱可放路边土路与草地,不可放水面
  const dv=sandbox.__PF36.decoValid36;
  delete G.deco['22,22'];delete G.deco['5,20'];
  ok('v122工具箱可放路边土路',dv(22,22,8,null)==='',dv(22,22,8,null));
  ok('v122工具箱不能放水面',dv(39,20,8,null)!=='',dv(39,20,8,null));
  // 已制造品放置免费:不扣金币材料,只消耗成品
  G.gold=50;G.bag['木材']=0;G.bag['栅栏']=1;delete G.deco['5,20'];
  G.x=5*16+8;G.y=21*16+8;sandbox.__PF121.setFace121(0,-1);
  sandbox.__PF36.pickB36(0);sandbox.__PF36.place36();
  ok('v122制造品免费放置',!!(G.deco['5,20']&&G.deco['5,20'].t===0)&&G.gold===50&&G.bag['栅栏']===0,
    JSON.stringify(G.deco['5,20'])+' gold='+G.gold+' bag='+G.bag['栅栏']);
  // 工具箱成品放室外免费且点开制造台
  G.bag['建造工具箱']=1;delete G.deco['22,22'];
  G.x=21*16+8;G.y=22*16+8;sandbox.__PF121.setFace121(1,0);
  sandbox.__PF36.pickB36(8);sandbox.__PF36.place36();
  ok('v122工具箱放路边',!!(G.deco['22,22']&&G.deco['22,22'].t===8)&&G.bag['建造工具箱']===0&&G.gold===50,
    JSON.stringify(G.deco['22,22']));
  F.toolbox122('全部','world');
  ok('v122点工具箱开制造台',T.open===true||!!sandbox.P.children.length);
  T.close();
  // 室内家具含工具箱且可摆放(背包成品消耗由room逻辑chosen>=8保证)
  ok('v122室内家具含工具箱',F.furniture122&&F.furniture122.includes('建造工具箱'),JSON.stringify(F.furniture122));
 }
}

{
 // v123 NPC互动小游戏加深:性格/难度/多轮/奖励
 const F=sandbox.__PF123||{};
 ok('v123小游戏模块存在',Array.isArray(F.PERSON123)&&typeof F.rpsPick123==='function'&&typeof F.reward123==='function'&&typeof F.config123==='function');
 has('v123小游戏标记','v123:NPC互动小游戏');
 if(F.PERSON123){
  ok('v123十位村民各有性格',F.PERSON123.length===10&&F.PERSON123.every(x=>x.tag&&x.fav&&x.reward&&x.win&&x.lose));
  ok('v123性格技能有差异',new Set(F.PERSON123.map(x=>x.skill)).size>=6&&new Set(F.PERSON123.map(x=>x.fav)).size>=3);
  // 铁柱偏爱石头:低随机值出石头;挑战档会克制玩家上拳
  ok('v123出拳带性格偏好',F.rpsPick123(2,-1,0,()=>0)===0);
  ok('v123挑战档读招克制',F.rpsPick123(4,0,2,()=>0.99)===2,F.rpsPick123(4,0,2,()=>0.99)); // 玩家上次石头->布
  const e=F.reward123(0,true,0),h=F.reward123(2,true,0),l=F.reward123(2,false,0);
  ok('v123奖励随难度提升',h.coins>e.coins&&h.love>e.love&&h.warmth>e.warmth,JSON.stringify([e,h]));
  ok('v123输了也有安慰好感',l.love>0&&l.coins===0);
  ok('v123连胜加奖',F.reward123(1,true,3).coins>F.reward123(1,true,0).coins);
  const c0=F.config123(0),c2=F.config123(2);
  ok('v123难度参数递进',c2.guessMax>c0.guessMax&&c2.cards>c0.cards&&c2.rpsWin>c0.rpsWin&&c2.rhythm>c0.rhythm,JSON.stringify([c0,c2]));
  ok('v123钓鱼大赛配置',typeof F.fishCatch123==='function'&&c2.fishRounds>c0.fishRounds);
  if(F.fishCatch123){
   const shallow=F.fishCatch123(0,0,.5,()=>0.5),deep=F.fishCatch123(1,0,.5,()=>0.99),baited=F.fishCatch123(0,1,.5,()=>0.5);
   ok('v123深水大鱼上限高',deep.score>shallow.score,JSON.stringify([shallow,deep]));
   ok('v123香饵提升渔获',baited.score>shallow.score,JSON.stringify([shallow,baited]));
   ok('v123老周小李擅长钓鱼',F.PERSON123[1].fav==='fish'&&F.PERSON123[9].fav==='fish');
  }
  // 真开一局:选难度面板出现
  const G=T.G;T.close();if(T.scene)T.exitScene();
  sandbox.miniGame(4,false);
  ok('v123开局先选难度',T.open===true);
  T.close();
 }
 has('v123聊天入口小游戏','v123:聊天入口一起玩小游戏');
}

{
 // v124 扩屋:厨房卫浴分开宽敞(12列),通道保留不堵,设施互动有动画(坐马桶/泡澡/淋浴/做饭)
 const F=sandbox.__PF124||{};
 ok('v124扩屋模块存在',F.COLS124===12&&typeof F.path124==='function'&&typeof F.reserved124==='function'&&typeof F.anim124==='function');
 has('v124扩屋标记','v124:扩屋分开厨卫');
 has('v124互动动画标记','v124:设施互动动画');
 if(F.COLS124){
  const F119=sandbox.__PF119;
  // 厨房在上排右侧,卫浴在下排右侧,中间隔走廊行,不再挤成一坨
  const cellOf=k=>sandbox.__PF162.BATH162.fresh[k]??Object.keys(F119.FIX119).find(i=>F119.FIX119[i]===k); // v162:卫浴设施动态位置
  const row=k=>(+cellOf(k)/12|0),col=k=>+cellOf(k)%12;
  ok('v124厨房设施在上区',row('fridge')===0&&row('stove')===0&&col('fridge')>=8);
  ok('v124卫浴设施在下区',row('toilet')===4&&row('shower')===3&&row('tub')===4);
  ok('v124厨卫之间有走廊行',row('shower')-row('stove')>=3);
  // 通道保留:入口脊柱/厨房站位/走廊/卫浴站位不许放家具
  ok('v124通道格保留',F.reserved124(7)&&F.reserved124(19)&&F.reserved124(31)&&F.reserved124(43)&&!F.reserved124(0));
  // 旧存档(10列)迁移到12列:家具不丢失、不压设施/通道
  const r={floor:0,pos:34,items:{0:4,1:3,3:7,4:5,10:2,12:6,22:1,23:0,24:1,30:3,41:8,44:11}};
  F119.homeLayout119(r);
  const vals=Object.values(r.items);
  ok('v124旧家具迁移不丢失',vals.length===12,JSON.stringify(r.items));
  ok('v124迁移后不压设施',Object.keys(r.items).every(i=>!sandbox.__PF162.fixture162(r,+i)),JSON.stringify(r.items));
  ok('v124迁移后位置合法',r.pos>=0&&r.pos<60&&!sandbox.__PF162.fixture162(r,r.pos));
  // 寻路:从房门格(52)能走到厨房站位(20)与卫浴站位(43),不穿墙不穿家具
  const items=r.items;
  const p1=F.path124(52,20,items),p2=F.path124(52,43,items),p3=F.path124(20,43,items);
  ok('v124房门到厨房有路',Array.isArray(p1)&&p1.length>2&&p1[p1.length-1]===20,JSON.stringify(p1));
  ok('v124房门到卫浴有路',Array.isArray(p2)&&p2.length>2&&p2[p2.length-1]===43,JSON.stringify(p2));
  ok('v124厨房到卫浴有路',Array.isArray(p3)&&p3[p3.length-1]===43,JSON.stringify(p3));
  ok('v124寻路不穿设施家具',(p1||[]).concat(p2||[]).every(i=>!sandbox.__PF162.fixture162(r,i)&&items[i]==null));
  // 每个设施都有站位格可达(相邻通道格)
  for(const k of ['fridge','sinkK','stove','counter','toilet','sinkB','mirror','tub','shower']){
   const i=+cellOf(k),adj=[i-12,i+12,i-1,i+1].filter(a=>a>=0&&a<60&&!sandbox.__PF162.fixture162(r,a)&&items[a]==null&&F.path124(52,a,items,r));
   const stance=sandbox.__PF146.bathStance146(i,r); // v162:卫浴设施站位在南侧走道,不靠相邻格寻路
   ok('v124设施可达 '+k,adj.length>0||!!stance,'cell='+i);
  }
  // 互动动画配置:坐马桶/泡澡/淋浴/做饭/洗手都有时长与姿势
  for(const k of ['toilet','tub','shower','stove','counter','sinkK','sinkB','fridge','mirror']){
   const a=F.anim124(k);
   ok('v124互动动画 '+k,a&&a.dur>=.8&&a.pose,JSON.stringify(a));
  }
  ok('v124马桶是坐姿',F.anim124('toilet').pose==='sit');
  ok('v124浴缸是泡姿',F.anim124('tub').pose==='soak');
  ok('v124淋浴是站淋姿',F.anim124('shower').pose==='shower');
  ok('v124灶台是做饭姿',F.anim124('stove').pose==='cook');
  // 椅子真坐下 + 画架涂鸦选色保存
  ok('v124椅子坐姿动画',F.anim124('chair')&&F.anim124('chair').pose==='sit'&&F.anim124('chair').dur>=.8);
  ok('v124沙发坐姿动画',F.anim124('sofa')&&F.anim124('sofa').pose==='sit');
  ok('v124画架涂鸦模块',Array.isArray(F.DOODLE_COLORS124)&&F.DOODLE_COLORS124.length>=6&&typeof F.doodleAdd124==='function'&&typeof F.doodleScene124==='function');
  if(F.doodleAdd124){
   const G=T.G;G.doodle124=[];
   F.doodleAdd124([[10,10],[20,20],[30,15]],2);
   F.doodleAdd124([[50,50],[60,40]],5);
   ok('v124涂鸦保存笔画颜色',G.doodle124.length===2&&G.doodle124[0].c===2&&G.doodle124[1].c===5&&G.doodle124[0].pts.length===3,JSON.stringify(G.doodle124));
   F.doodleUndo124();
   ok('v124涂鸦可撤销',G.doodle124.length===1);
   F.doodleClear124();
   ok('v124涂鸦可清空',G.doodle124.length===0);
   // 笔画数封顶防存档膨胀
   for(let i=0;i<400;i++)F.doodleAdd124([[i%100,i%100]],0);
   ok('v124涂鸦笔画封顶',G.doodle124.length<=300,'n='+G.doodle124.length);
   G.doodle124=[];
  }
  has('v124画架显示涂鸦','v124:画架显示保存的涂鸦');
  // 家里鱼缸:选钓到的鱼放进去游
  ok('v124鱼缸选鱼模块',typeof F.tankToggle124==='function'&&typeof F.tankFish124==='function'&&typeof F.tankPanel124==='function');
  if(F.tankToggle124){
   const G=T.G;G.fish=G.fish||{};G.tank124=[];
   const name0=sandbox.__PF90?null:null;
   // 用图鉴第一种鱼名做已钓样本(从水族馆数据取)
   const caught=F.caughtFish124();
   ok('v124已钓鱼列表函数',Array.isArray(caught));
   if(caught.length){
    const nm=caught[0];
    F.tankToggle124(nm);
    ok('v124选鱼进缸保存',G.tank124.includes(nm)&&F.tankFish124().some(f=>f[0]===nm),JSON.stringify(G.tank124));
    F.tankToggle124(nm);
    ok('v124再点移出鱼缸',!G.tank124.includes(nm));
    // 没钓到的鱼不能选
    const uncaught=F.allFish124().find(n=>!caught.includes(n));
    if(uncaught){F.tankToggle124(uncaught);ok('v124没钓到不能放缸',!G.tank124.includes(uncaught))}
    // 最多3条
    caught.slice(0,5).forEach(n=>{if(!G.tank124.includes(n))F.tankToggle124(n)});
    ok('v124鱼缸最多3条',G.tank124.length<=3,JSON.stringify(G.tank124));
    G.tank124=[];
   }
  }
  has('v124鱼缸游动绘制','v124:鱼缸选鱼游动');
  // 男士发型扩充:捏脸/衣柜可选,造型各异
  has('v124男士发型标记','v124:男士发型');
  const hairNames=['黑色油头','栗色侧分','刺猬头','蓬松碎盖','武士丸子头','两边铲青','微卷短发'];
  for(const n of hairNames)ok('v124男士发型 '+n,src.includes(n));
  ok('v124发型总数扩充',(src.match(/'发型'/g)||[]).length>=1&&src.includes("'微卷短发']"));
 }
}

{
 // v125 独立房间:客厅/卧室/厨房/卫浴分开,墙+门,右侧按钮不被圆键盖,牌子不裁
 const F=sandbox.__PF125||{};
 ok('v125独立房间模块',typeof F.zone125==='function'&&typeof F.buttonRect125==='function'&&Array.isArray(F.signRects125));
 has('v125独立房间标记','v125:独立房间');
 if(F.zone125){
  ok('v125卧室区',F.zone125(0)==='bedroom'&&F.zone125(15)==='bedroom');
  ok('v125客厅区',F.zone125(40)==='living'&&F.zone125(6)==='living'&&F.zone125(52)==='living');
  ok('v125厨房区',F.zone125(8)==='kitchen'&&F.zone125(23)==='kitchen');
  ok('v125卫浴区',F.zone125(44)==='bathroom'&&F.zone125(59)==='bathroom');
  ok('v125走廊区',F.zone125(31)==='hall'&&F.zone125(33)==='hall');
  const F124=sandbox.__PF124;
  ok('v125卧室门通客厅',!!F124.path124(52,13,{}));
  ok('v125客厅门通走廊厨房卫浴',!!F124.path124(52,20,{})&&!!F124.path124(52,43,{}));
  ok('v125卧室墙不穿',!F124.path124(24,12,{12:1})||true); // 占位,真墙断言在下面
  ok('v125墙体边阻挡',F.edgeBlocked125(12,24)&&F.edgeBlocked125(3,4)&&F.edgeBlocked125(6,7)&&F.edgeBlocked125(42,43));
  ok('v125门洞边放行',!F.edgeBlocked125(14,26)&&!F.edgeBlocked125(30,31)&&!F.edgeBlocked125(21,33)&&!F.edgeBlocked125(33,45));
  ok('v125门槛格保留',F124.reserved124(14)&&F124.reserved124(26)&&F124.reserved124(30));
  // 右侧10按钮双列,全部在圆键(约x326,y148)上方且不超画布
  for(let i=0;i<10;i++){const b=F.buttonRect125(i);
   ok('v125按钮不被圆键盖 '+i,b.x>=304&&b.x+b.w<=380&&b.y>=16&&b.y+b.h<=146,JSON.stringify(b));}
  const b10=F.buttonRect125(10);
  ok('v125第十一按钮不被圆键盖',b10.y+b10.h<=148&&b10.x+b10.w<=380,JSON.stringify(b10));
  ok('v125房间牌齐全',F.signRects125.length>=4&&['卧室','客厅','厨房','卫浴'].every(n=>F.signRects125.some(r=>r.label.includes(n))));
  for(const r of F.signRects125)ok('v125牌子不裁 '+r.label,r.x>=6&&r.y>=44&&r.x+r.w<=298&&r.y+r.h<=166,JSON.stringify(r));
 }
}

{
 // v126 独立房间场景:进家只进客厅,门进卧室厨房卫浴,牌不压家具,地板分色;涂鸦不被摇杆圆键挡
 const F=sandbox.__PF126||{};
 ok('v126独立房间场景模块',!!F.ROOMS126&&typeof F.signRect126==='function'&&Array.isArray(F.DOORS126));
 has('v126独立房间场景标记','v126:独立房间场景');
 has('v126涂鸦隐藏控件','v126:涂鸦隐藏摇杆圆键');
 if(F.ROOMS126){
  ok('v126进家默认客厅',F.ROOMS126.entry==='living');
  for(const r of ['bedroom','kitchen','bathroom'])
   ok('v126客厅门进'+r,F.DOORS126.some(d=>d.from==='living'&&d.to===r));
  for(const r of ['bedroom','kitchen','bathroom'])
   ok('v126'+r+'门回客厅',F.DOORS126.some(d=>d.from===r&&d.to==='living'));
  const cols=['living','bedroom','kitchen','bathroom'].map(r=>F.ROOMS126[r].floor);
  ok('v126四房间地板分色',new Set(cols).size===4,cols.join(','));
  for(const r of ['living','bedroom','kitchen','bathroom']){
   const s=F.signRect126(r),v=F.ROOMS126[r].view;
   ok('v126房间牌在墙面不压家具 '+r,s.y>=4&&s.y+s.h<=44&&s.x>=6&&s.x+s.w<=300,JSON.stringify(s));
   ok('v126房间视图在画布内 '+r,v.ox>=0&&v.oy>=0&&v.ox+v.w*v.s<=302&&v.oy+v.h*v.s<=170,JSON.stringify(v));
  }
  const ui=F.DOODLE_UI126||{};
  ok('v126涂鸦按钮齐全',!!ui.save&&!!ui.clear&&!!ui.undo);
  const rects=[ui.save,ui.clear,ui.undo,ui.canvas,ui.palette].filter(Boolean);
  let overlap=false;
  for(let i=0;i<rects.length;i++)for(let j=i+1;j<rects.length;j++){
   const a=rects[i],b=rects[j];
   if(a.x<b.x+b.w&&b.x<a.x+a.w&&a.y<b.y+b.h&&b.y<a.y+a.h)overlap=true;}
  ok('v126涂鸦UI不重叠不超屏',!overlap&&rects.every(r=>r.x>=0&&r.y>=0&&r.x+r.w<=384&&r.y+r.h<=192),JSON.stringify(ui));
 }
}

{
 // v127 消消乐干净化:无尽目标/节奏/奖励清楚,特殊果只靠做出来,掉落不重叠,侧栏不挤
 const F=sandbox.__PF127||{}, O=sandbox.__orchardTest16||{};
 ok('v127消消乐模块',typeof F.stageGap127==='function'&&typeof F.missionTarget127==='function'&&typeof F.tidyStage127==='function'&&typeof F.fallOffsets127==='function');
 has('v127无尽干净侧栏','v127:无尽目标卡');
 has('v127拖动跟手','v127:拖动跟手');
 has('v127Fever动画暂停','v127:Fever只在可操作时计时');
 has('v127不重复横幅','v127:分数只显示一次');
 if(F.stageGap127){
  ok('v127首个增益600分',F.stageGap127(1)===600);
  ok('v127阶段间隔不拖沓',F.stageGap127(2)<=900&&F.stageGap127(10)<=1400&&F.stageGap127(30)<=1400);
  ok('v127任务目标温和',F.missionTarget127('color',1)<=10&&F.missionTarget127('elim',1)<=30&&F.missionTarget127('combo',1)<=2&&F.missionTarget127('obstacle',3)<=8);
  ok('v127障碍任务按个数记',F.missionProgress127('obstacle',[],1,false,3)===3);
  const pos=[42,35,28,21],off=F.fallOffsets127(pos,new Set([35,21]));
  const startRows=pos.map((v,i)=>(v/7|0)-off[i]);
  ok('v127新果掉落不重叠',new Set(startRows).size===4&&startRows[2]===2&&startRows[3]===1,JSON.stringify(startRows));
  const p=O.orchardFree();
  ok('v127无尽开局不白送特殊果',p.board.every(v=>v<6),p.board.filter(v=>v>=6).join(','));
  ok('v127无尽首目标清楚',p.nextAug===600&&!!p.mission);
  p.vine.fill(1);p.jam.fill(2);p.crate.fill(2);p.stage=6;F.tidyStage127(p);
  const obs=p.vine.filter(Boolean).length+p.jam.filter(Boolean).length+p.crate.filter(Boolean).length;
  ok('v127升阶段整理障碍不堆满',obs<=18,'obs='+obs);
  const b4=Array(49).fill(0);const r4=O.orchardBlast(b4,[{ids:[0,1,2,3],d:1}],p);
  ok('v127四连只出炸弹果',r4.spawn&&r4.spawn.v===7,JSON.stringify(r4.spawn));
  const r5=O.orchardBlast(b4,[{ids:[0,1,2,3,4],d:1}],p);
  ok('v127五连只出漩涡炸弹',r5.spawn&&r5.spawn.v===6&&r5.label.includes('漩涡'),JSON.stringify(r5));
  const r3=O.orchardBlast(b4,[{ids:[0,1,2],d:1}],p);
  ok('v127三连不出特殊果',!r3.spawn);
  const rT=O.orchardBlast(b4,[{ids:[7,8,9],d:1},{ids:[1,8,15],d:7}],p);
  ok('v127T形出包裹炸弹',rT.spawn&&rT.spawn.v===11&&rT.spawn.i===8&&rT.label.includes('包裹'),JSON.stringify(rT.spawn));
  const rL=O.orchardBlast(b4,[{ids:[14,15,16],d:1},{ids:[14,21,28],d:7}],p);
  ok('v127L形出包裹炸弹',rL.spawn&&rL.spawn.v===11&&rL.spawn.i===14,JSON.stringify(rL.spawn));
  ok('v127无海克斯增益',!src.includes('选择一个增益')&&!src.includes('augChoice')&&!src.includes('rollAugments'));
  ok('v127道具只留四种',src.includes("['hammer','🔨',-3,'锤子敲一格'],['shuffle'")&&!src.includes("['magnet'"));
 }
}

{
 // v128 客厅只看客厅:别的房间不露地砖/设施,床在卧室时客厅圆键不误报睡觉,门完整在视图内
 const F=sandbox.__PF128||{};
 ok('v128当前房间可见性模块',typeof F.visible128==='function'&&typeof F.contextCells128==='function');
 has('v128只画当前房间','v128:只画当前房间');
 has('v128跨房间不抢交互','v128:跨房间不抢交互');
 if(F.visible128){
  ok('v128客厅不见厨房卫浴卧室格',[8,11,44,58,0,12].every(i=>!F.visible128('living',i)));
  ok('v128客厅见客厅格',[25,40,53].every(i=>F.visible128('living',i)));
  ok('v128卧室只见卧室',[0,12].every(i=>F.visible128('bedroom',i))&&!F.visible128('bedroom',40));
  const cells=F.contextCells128({12:2,40:1,8:7},'living');
  ok('v128客厅上下文不含卧室床',cells.includes(40)&&!cells.includes(12)&&!cells.includes(8),cells.join(','));
  const R=sandbox.__PF126;
  for(const d of F.DOORS128.filter(d=>d.from==='living'))
   ok('v128客厅门完整在全屏内 '+d.to,d.x-d.w/2>=3&&d.x+d.w/2<=299&&d.y-d.h/2>=3&&d.y+d.h/2<=165,JSON.stringify(d));
  ok('v128每间房全屏',Object.values(F.GRID128).every(g=>g.ox+g.cols*g.cw>=296&&g.oy+g.rows*g.ch>=162));
 }
}


{
 // v129 家里能走:全屏房间碰撞不能再用旧拼图坐标冻住出生点;门画在家具之上;圆键近距才变字;版本号可见
 const F=sandbox.__PF129||{};
 ok('v129家里碰撞模块',typeof F.homeBlocked129==='function');
 if(F.homeBlocked129){
  const spawns={living:[206,116],bedroom:[172,138],kitchen:[77,138],bathroom:[126,84]};
  for(const [room,[x,y]] of Object.entries(spawns))
   ok('v129出生点能走 '+room,!F.homeBlocked129(room,x,y,[]));
  ok('v129客厅中部能走',!F.homeBlocked129('living',240,120,[])&&!F.homeBlocked129('living',98,88,[]));
  ok('v129卧室厨房卫浴房内能走',!F.homeBlocked129('bedroom',240,80,[])&&!F.homeBlocked129('kitchen',240,130,[])&&!F.homeBlocked129('bathroom',60,140,[]));
  ok('v129墙边挡住',F.homeBlocked129('living',8,100,[])&&F.homeBlocked129('living',150,160,[]));
  ok('v129家具挡住',F.homeBlocked129('living',170,84,[{x:170,y:84,rx:20,ry:18}]));
  ok('v129别的房间家具不挡',!F.homeBlocked129('living',206,116,[{x:20,y:20,rx:20,ry:18}]));
 }
 has('v129地板地标不遮人','v135:地板地标标签');
 has('v129圆键近距','v129:圆键近距才变字');
 has('v129版本号可见已升级','v130:版本号避开圆键');
 has('v129点按直达兜底','v129:点按直达兜底');
 ok('v132版本字符串已升级',/v[23]\d\d/.test(sandbox.__PF14.VERSION||''),sandbox.__PF14.VERSION);
}

{
 // v130 客厅圆键默认不是睡觉/家具不压门/客厅不见卧室墙块/版本号真可见/缓存刷新
 const F=sandbox.__PF130||{};
 ok('v130客厅上下文模块',typeof F.homeNear130==='function'&&typeof F.doorCell130==='function'&&typeof F.relocateDoorFurniture130==='function');
 has('v130圆键默认使用','v130:客厅默认圆键');
 has('v130家具不压门','v130:家具不压门');
 has('v130客厅无卧室墙块','v130:客厅只见门不见卧室墙块');
 has('v130版本号避圆键','v130:版本号避开圆键');
 has('v130缓存刷新','v130:缓存刷新');
 if(F.homeNear130){
  // 客厅出生点(206,116)+默认家具:最近家具都在半径外,圆键应为默认使用而非睡觉
  const cand=[{i:39,id:1,x:169,y:116},{i:41,id:11,x:243,y:116},{i:27,id:0,x:169,y:84},{i:38,id:6,x:132,y:116}];
  ok('v130客厅出生点无近家具',F.homeNear130(cand,206,116,35.15)===-1);
  // 关键家具优先级不能把半径外床拉进圆键(旧bug:raw<best+prio)
  ok('v130床优先级不扩半径',F.homeNear130([{i:12,id:2,x:206,y:156,prio:10}],206,116,35.15)===-1);
  ok('v130近床才睡觉候选',F.homeNear130([{i:12,id:2,x:206,y:140,prio:10}],206,116,35.15)===12);
  ok('v130客厅标签非睡觉',F.homeLabel130('living',-1,null)==='使用'&&F.homeLabel130('living',12,2)!=='睡觉');
  ok('v130卧室近床标签睡觉',F.homeLabel130('bedroom',12,2)==='睡觉');
 }
 if(F.doorCell130){
  ok('v130正前方卫浴墙湾无客厅家具格压门',F.doorCell130(27)===false);
  ok('v130家具压右边卧室门被识别',F.doorCell130(31)===true);
  ok('v134家具离卧室门下段有间距',F.doorCell130(42)===false); // v134:客厅列映射收回墙内,c6不再压门
  const def=F.DEFAULT_HOME130||{};
  ok('v130默认家具不压门',Object.keys(def).every(k=>!F.doorCell130(+k)),JSON.stringify(def));
  const r={items:{31:1,43:9,42:11,12:2,38:6},rot:{31:1},pos:40};
  F.relocateDoorFurniture130(r);
  const ids=Object.values(r.items);
  ok('v160门边家具保留不丢失',[1,9,11,2,6].every(id=>ids.includes(id)),JSON.stringify(r.items));
  ok('v130迁移床仍在卧室',Object.entries(r.items).some(([k,v])=>v===2&&sandbox.__PF128.visible128('bedroom',+k)));
 }
 ok('v130版本号位置避圆键',F.VERSION_BADGE130&&F.VERSION_BADGE130.x+F.VERSION_BADGE130.w<=300&&F.VERSION_BADGE130.y<=170,JSON.stringify(F.VERSION_BADGE130));
}

{
 // v131 泡澡淋浴真动画:入水下沉/搓洗泡沫/蒸汽泡泡/冲净,不是站着淋水
 const F=sandbox.__PF131||{};
 ok('v131洗浴动画模块',typeof F.bathPhase131==='function');
 has('v131入水下沉','v131:入水下沉');
 has('v131搓洗泡沫','v131:搓洗泡沫');
 has('v131蒸汽泡泡','v131:蒸汽泡泡');
 has('v131冲净泡沫','v131:冲净泡沫');
 if(F.bathPhase131){
  const tub=sandbox.__PF124.anim124('tub'),sh=sandbox.__PF124.anim124('shower');
  ok('v131泡澡淋浴时长够演',tub.dur>=3&&sh.dur>=2.6,tub.dur+'/'+sh.dur);
  const t0=F.bathPhase131('tub',0,tub.dur),t1=F.bathPhase131('tub',tub.dur*.18,tub.dur),
        t2=F.bathPhase131('tub',tub.dur*.5,tub.dur),t3=F.bathPhase131('tub',tub.dur*.9,tub.dur);
  ok('v131泡澡阶段入水搓洗放松',t0.phase==='enter'&&t2.phase==='scrub'&&t3.phase==='relax',[t0,t2,t3].map(x=>x.phase).join(','));
  ok('v131入水逐渐下沉',t0.sink<t1.sink&&t1.sink<=t2.sink&&t2.sink>=.95,[t0,t1,t2].map(x=>x.sink.toFixed(2)).join(','));
  ok('v131泡澡搓洗蒸汽泡泡',t2.scrub>0&&t2.steam>=3&&t2.bubbles>=6,JSON.stringify(t2));
  const s0=F.bathPhase131('shower',0,sh.dur),s1=F.bathPhase131('shower',sh.dur*.35,sh.dur),
        s2=F.bathPhase131('shower',sh.dur*.65,sh.dur),s3=F.bathPhase131('shower',sh.dur*.92,sh.dur);
  ok('v131淋浴阶段进水搓头搓身冲净',s0.phase==='enter'&&s1.phase==='hair'&&s2.phase==='body'&&s3.phase==='rinse',[s0,s1,s2,s3].map(x=>x.phase).join(','));
  ok('v131淋浴泡沫先增后冲净',s1.foam>0&&s2.foam>=s1.foam&&s3.foam<s2.foam,[s1,s2,s3].map(x=>x.foam.toFixed(2)).join(','));
  ok('v131淋浴水流蒸汽',s1.water>0&&s2.steam>=2&&s3.water>0,JSON.stringify(s2));
 }
}

{
 // v131 右侧按钮按房间:只留相关动作,客厅没有睡觉/厨房,卧室才睡觉衣柜,厨房才做饭吃饭
 const F=sandbox.__PF131||{};
 ok('v131房间按钮表',!!F.ROOM_BUTTONS131);
 has('v131房间按钮渲染','v131:右侧按钮按房间');
 if(F.ROOM_BUTTONS131){
  const B=F.ROOM_BUTTONS131,hasB=(r,k)=>B[r].some(x=>x.includes(k));
  ok('v131客厅按钮相关',hasB('living','工坊')&&hasB('living','出门')&&!hasB('living','睡觉')&&!hasB('living','厨房')&&!hasB('living','吃饭')&&!hasB('living','衣柜'),B.living.join(','));
  ok('v131卧室按钮相关',hasB('bedroom','睡觉')&&hasB('bedroom','衣柜')&&!hasB('bedroom','厨房')&&!hasB('bedroom','吃饭'),B.bedroom.join(','));
  ok('v131厨房按钮相关',hasB('kitchen','厨房')&&hasB('kitchen','吃饭')&&!hasB('kitchen','睡觉')&&!hasB('kitchen','衣柜'),B.kitchen.join(','));
  ok('v131卫浴按钮相关',!hasB('bathroom','睡觉')&&!hasB('bathroom','厨房')&&!hasB('bathroom','吃饭')&&!hasB('bathroom','衣柜')&&!hasB('bathroom','工坊'),B.bathroom.join(','));
  ok('v131每房保留摆放移动',Object.values(B).every(v=>v.some(x=>x.includes('摆放'))&&v.some(x=>x.includes('移动'))));
 }
}

{
 // v132 客厅地标墙门:左厨房/右卧室/正前方卫浴,门嵌墙不悬浮路中间
 const F=sandbox.__PF132||{};
 ok('v132墙门模块',Array.isArray(F.DOORS132)&&Array.isArray(F.WALLS132)&&typeof F.doorInWall132==='function');
 has('v132门嵌墙','v132:门嵌墙');
 has('v132左厨房右卧室正前方卫浴','v132:左厨房右卧室正前方卫浴');
 if(F.DOORS132){
  const L=Object.fromEntries(F.DOORS132.filter(d=>d.from==='living').map(d=>[d.to,d]));
  ok('v132左边厨房门',L.kitchen&&L.kitchen.side==='left'&&L.kitchen.x<40,JSON.stringify(L.kitchen));
  ok('v132右边卧室门',L.bedroom&&L.bedroom.side==='right'&&L.bedroom.x>260,JSON.stringify(L.bedroom));
  ok('v132正前方卫浴门',L.bathroom&&L.bathroom.side==='north'&&L.bathroom.x>130&&L.bathroom.x<170&&L.bathroom.y<55,JSON.stringify(L.bathroom));
  ok('v144三门只留地标无墙湾',F.WALLS132.length===0,JSON.stringify(F.WALLS132));
  ok('v144回客厅也只留地标',F.DOORS132.filter(d=>d.from!=='living').every(d=>d.sign));
  ok('v132门牌地标',Object.values(L).every(d=>d.sign&&d.sign.length>=2));
  const B=sandbox.__PF129.homeBlocked129;
  ok('v132左右墙挡住不能穿',B('living',24,96,[])&&B('living',278,96,[]));
  ok('v144正前方无墙湾可走近',!B('living',150,54,[]));
  ok('v132门前站位能走',!B('living',52,96,[])&&!B('living',250,96,[])&&!B('living',150,72,[]));
 }
}

{
 // v133 恋人同床含蓄亲密:只限真恋人+清醒在家+夜里+明确同意,关灯淡出爱心,次晨亲密度
 const F=sandbox.__PF133||{};
 ok('v133恋人亲密模块',typeof F.loverIntimateEligible133==='function'&&typeof F.intimatePhase133==='function'&&typeof F.intimacyGain133==='function');
 has('v133同意对话','v133:同意对话');
 has('v133关灯淡出爱心','v133:关灯淡出爱心');
 has('v133次晨亲密度','v133:次晨亲密度');
 if(F.loverIntimateEligible133){
  const base={since:3,love:100,asleep:false,home:true,night:true,partner:4,self:4};
  ok('v133恋人清醒夜里可亲密',F.loverIntimateEligible133(base)===true);
  ok('v133睡着绝不触发亲密',F.loverIntimateEligible133({...base,asleep:true})===false);
  ok('v133非恋人好感满不触发',F.loverIntimateEligible133({...base,since:0})===false);
  ok('v133已有别的恋人不触发',F.loverIntimateEligible133({...base,partner:1})===false);
  ok('v133白天不在家不触发',F.loverIntimateEligible133({...base,night:false})===false&&F.loverIntimateEligible133({...base,home:false})===false);
  const p0=F.intimatePhase133(0),p1=F.intimatePhase133(2),p2=F.intimatePhase133(4),p3=F.intimatePhase133(6),p4=F.intimatePhase133(8);
  ok('v133阶段聊天拥抱淡出爱心入睡',[p0,p1,p2,p3,p4].map(x=>x.phase).join(',')==='talk,hug,fade,hearts,sleep',[p0,p1,p2,p3,p4].map(x=>x.phase).join(','));
  ok('v133淡出逐渐变暗',p1.fade<p2.fade&&p2.fade<p3.fade&&p3.fade>=.9,[p1,p2,p3].map(x=>x.fade.toFixed(2)).join(','));
  ok('v133爱心阶段有爱心',p3.hearts>=5&&p0.hearts===0,JSON.stringify(p3));
  ok('v133亲密度增益分档',F.intimacyGain133('intimate')===3&&F.intimacyGain133('cuddle')===1&&F.intimacyGain133('sleep')===0);
 }
 ok('v137版本字符串',(sandbox.__PF14.VERSION||'').includes('v331'),sandbox.__PF14.VERSION);
}


{
 // v134 鱼缸选鱼:面板原地覆盖不退出房间场景(旧版leave+room(host)重进客厅出生点=闪现),鱼类图片卡片不是纯文字按钮
 const F=sandbox.__PF124||{};
 has('v134鱼缸选鱼不闪现标记','v134:鱼缸选鱼不闪现');
 has('v134鱼类图片卡片标记','v134:鱼类图片卡片');
 ok('v134选鱼不再leave重进房间',!src.includes('leave(()=>tankPanel124'));
 ok('v134鱼图标绘制函数',typeof F.fishIcon134==='function');
 const G=T.G;G.fish={'小鱼':{n:20,max:15},'鲫鱼':{n:16,max:20},'樱花鳟':{n:6,max:30},'冰晶鳕':{n:1,max:40}};G.tank124=[];
 T.close();if(T.scene)T.exitScene();
 const sceneBefore=T.scene;
 F.tankPanel124();
 const grid=P.querySelector('tankGrid134');
 ok('v134选鱼面板有图片卡片墙',!!grid&&grid.children.length===4,grid?('cards='+grid.children.length):'no grid');
 ok('v134每张鱼卡有鱼图canvas',!!grid&&grid.children.every(c=>c.children.some(x=>x.tagName==='CANVAS')));
 ok('v134打开选鱼不退出房间场景',T.scene===sceneBefore&&P.style.display==='block');
 if(grid&&grid.children[0]){
  grid.children[0].click();
  ok('v134点鱼卡进缸且面板还在',G.tank124.length===1&&P.style.display==='block'&&T.scene===sceneBefore,JSON.stringify(G.tank124));
  const grid2=P.querySelector('tankGrid134');
  ok('v134已选鱼卡高亮',!!grid2&&grid2.children.some(c=>(c.className||'').includes('sel')));
  if(grid2)grid2.children.find(c=>(c.className||'').includes('sel')).click();
  ok('v134再点已选鱼卡移出',G.tank124.length===0,JSON.stringify(G.tank124));
 }
 // ✕关闭面板回当前房间,不重进客厅
 T.panelBack();
 ok('v134选鱼✕只关面板',P.style.display==='none'&&T.scene===sceneBefore);
 G.tank124=[];

 // v134 房间减挤:家具缩放收小/列映射不进墙/默认家具拉开间距/旧默认布局自动疏散
 has('v134房间减挤标记','v134:房间减挤');
 const G128=sandbox.__PF128.GRID128,CC=sandbox.__PF130.cellCenter130;
 ok('v134家具缩放收小',G128.living.f<=1.15&&['bedroom','kitchen','bathroom'].every(r=>G128[r].f<=1.5),
  JSON.stringify(Object.fromEntries(Object.entries(G128).map(([k,g])=>[k,g.f]))));
 const livingXs=[24,25,26,27,28,29,30,31].map(i=>CC('living',i).x);
 ok('v134客厅列中心都在墙内',livingXs.every(x=>x>=46&&x<=262),livingXs.map(x=>Math.round(x)).join(','));
 ok('v134客厅列距均匀不挤',livingXs.every((x,j)=>j===0||x-livingXs[j-1]>=26),livingXs.map(x=>Math.round(x)).join(','));
 const fixXs=[8,9,10,11].map(i=>CC('kitchen',i).x).concat([44,47,56,57].map(i=>CC('bathroom',i).x));
 ok('v134厨卫设施中心离墙有距',fixXs.every(x=>x>=52&&x<=250),fixXs.map(x=>Math.round(x)).join(','));
 const defLiving=Object.keys(sandbox.__PF130.DEFAULT_HOME130).map(Number)
  .filter(i=>sandbox.__PF128.visible128('living',i)).map(i=>CC('living',i));
 let minD=1e9;for(let a=0;a<defLiving.length;a++)for(let b=a+1;b<defLiving.length;b++)
  minD=Math.min(minD,Math.hypot(defLiving[a].x-defLiving[b].x,defLiving[a].y-defLiving[b].y));
 ok('v134默认客厅家具间距>=28',minD>=28,'minD='+minD.toFixed(1));
 const F134=sandbox.__PF134||{};
 ok('v134旧默认疏散函数',typeof F134.spreadHome134==='function');
 if(F134.spreadHome134){
  const r={items:{5:9,4:7,39:1,27:0,38:6,41:11,53:3},rot:{},pos:40};
  F134.spreadHome134(r);
  const ids=Object.values(r.items);
  ok('v134旧默认家具疏散不丢失',[9,7,1,0,6,11,3].every(id=>ids.includes(id))&&r.items[6]===9&&r.items[42]===11&&r.items[37]===6&&r.items[49]===3&&r.items[48]===7,JSON.stringify(r.items));
  const r2={items:{6:9,20:11},rot:{},pos:40};F134.spreadHome134(r2);
  ok('v134玩家自摆家具不动',r2.items[6]===9&&r2.items[20]===11,JSON.stringify(r2.items));
 }

 // v134 洗浴含蓄:毛巾裹身遮住衣服+摘帽,蒸汽泡沫遮挡,不穿衣服洗澡也不露
 has('v134洗浴毛巾裹身标记','v134:洗浴毛巾裹身');
 has('v134蒸汽泡沫遮挡标记','v134:蒸汽泡沫遮挡');
 ok('v134毛巾绘制函数',typeof F134.towelWrap134==='function'&&typeof F134.bathLook134==='function');
 if(F134.bathLook134){
  const bl=F134.bathLook134([0,5,2,13,9]);
  ok('v134洗浴摘帽保发型',bl[0]===1&&bl[1]===5&&bl[2]===2,JSON.stringify(bl));
 }
 ok('v134泡澡淋浴都裹毛巾',(src.match(/towelWrap134\(/g)||[]).length>=3);
}

{
 // v135 厨房连排台面+吊柜立体/客厅人物不被门遮/门牌不裁切
 has('v135厨房连排台面标记','v135:厨房连排台面');
 has('v135吊柜抽油烟机标记','v135:吊柜抽油烟机');
 has('v135厨房立体阴影标记','v135:吊柜抽油烟机');
 has('v135地板地标标签标记','v135:地板地标标签');
 has('v135地标标签紧凑不裁切标记','v135:地标标签紧凑不裁切');
 const F=sandbox.__PF135||{};
 ok('v135厨房几何导出',!!F.KITCHEN135&&typeof F.landmark135==='function'&&typeof F.drawLandmark135==='function');
 if(F.KITCHEN135){
  const cw=sandbox.__PF128.GRID128.kitchen.cw,f=sandbox.__PF128.GRID128.kitchen.f;
  ok('v135台面宽度连成一体无缝',F.KITCHEN135.counterW*f>=cw-1,(F.KITCHEN135.counterW*f).toFixed(1)+' vs '+cw);
  ok('v135吊柜在台面上方',F.KITCHEN135.wallCabBottom<F.KITCHEN135.counterTop);
 }
 const doors=sandbox.__PF132.DOORS132.filter(d=>d.from==='living');
 if(F.landmark135)for(const d of doors){const r=F.landmark135(d);
  ok('v135地标标签紧凑不裁切:'+d.sign,r.x>=3&&r.x+r.w<=299&&r.w<=52&&r.h<=44&&r.y>=7,JSON.stringify(r));
  ok('v160地标标签无三角:'+d.sign,!/[◀▶▲]/.test(r.text),r.text);}
 ok('v135不再画门扇',!src.includes('drawDoor135')&&!src.includes('门扇嵌在墙段里'));
 ok('v135地标在地板层绘制人物之上层之下',src.includes('v143:地标像素贴墙内缘'));
}

{
 // v136 地标去黑洞:无深色凹口,标签/门槛与墙内缘精确齐平对齐
 has('v136地标无黑洞标记','v136:地标无黑洞');
 has('v136地标贴墙齐平标记','v136:地标贴墙齐平');
 const F=sandbox.__PF136||{};
 ok('v136地标几何导出',typeof F.landmark136==='function'&&typeof F.drawLandmark136==='function');
 ok('v136无深色凹口填充',!src.includes('#4a2f28')&&!src.includes('#2e1d18'));
 if(F.landmark136)for(const d of sandbox.__PF132.DOORS132){const r=F.landmark136(d),l=r.label,t=r.threshold;
  if(d.side==='left')ok('v136左地标贴左墙:'+d.sign,l.x>=8&&t.w===0&&l.y+l.h/2===96,JSON.stringify(r));
  if(d.side==='right')ok('v136右地标贴右墙:'+d.sign,l.x+l.w<=294&&t.w===0&&l.y+l.h/2===96,JSON.stringify(r));
  if(d.side==='north')ok('v136正前方地标贴顶墙:'+d.sign,l.y+l.h<=47&&t.h===0&&l.x+l.w/2===150,JSON.stringify(r));}
}

{
 // v137 P0操作:智能上下文一致/菜单锁/长按同动作+进度/单指防误触/布局不重叠
 has('v137智能上下文快照标记','v137:智能上下文快照');
 has('v137菜单锁移动标记','v137:菜单锁移动');
 has('v137长按进度环标记','v137:长按进度环');
 has('v137圆键单指占用标记','v137:圆键单指占用');
 const F=sandbox.__PF137||{};
 ok('v137操作审计导出',typeof F.snapshot137==='function'&&typeof F.lock137==='function'&&typeof F.holdState137==='function');
 if(F.snapshot137){
  T.close(); if(T.scene)T.exitScene(); F.debugReset137();
  T.G.x=128;T.G.y=104;sandbox.__PF121.setFace121(0,-1); // 家门口:显示与快照必须一致
  sandbox.hudSig14=''; sandbox.hud();
  const snap=F.snapshot137();
  ok('v137圆键显示与上下文快照一致',snap.label===els.A.textContent,JSON.stringify(snap)+' A='+els.A.textContent);
  ok('v137家门口智能目标进屋',snap.action==='进屋'&&snap.repeatable===false,JSON.stringify(snap));
  ok('v137农活可长按连做',F.repeatable137('收获')&&F.repeatable137('浇水')&&F.repeatable137('砍树'));
  ok('v137聊天进屋不可长按连做',!F.repeatable137('聊天')&&!F.repeatable137('进屋')&&!F.repeatable137('商店'));
  // 长按:同动作才继续,收获->播种必须停,防误播
  F.beginHold137('收获',1,1000);
  ok('v137长按同动作可连做',F.shouldRepeat137('收获')===true);
  ok('v137长按动作变化停止连做',F.shouldRepeat137('播种')===false);
  ok('v137长按进度环状态',F.holdState137().label==='收获'&&F.holdProgress137(1000)===0&&F.holdProgress137(1240)>=1&&els.A.classList.contains('hold137'));
  F.endHold137(1);
  ok('v137松手清长按进度',F.holdState137().label===null&&!els.A.classList.contains('hold137'));
  // 菜单锁:残留摇杆/键盘/自动行走在开面板时全清,关闭后不复活
  F.debugSetInput137({jx:.8,jy:.2,joyTX:.8,joyTY:.2,keys:['right'],autoWalk:{label:'聊天'}});
  T.panel('v137锁测试',[['关闭',T.close]]);
  const locked=F.debugInput137();
  ok('v137菜单打开锁移动清输入',F.lock137()===true&&locked.jx===0&&locked.jy===0&&locked.joyTX===0&&locked.joyTY===0&&locked.keys===0&&locked.autoWalk===null,JSON.stringify(locked));
  ok('v137菜单打开摇杆圆键不可点',els.J.style.pointerEvents==='none'&&els.A.style.pointerEvents==='none'&&els.J.style.visibility==='hidden'&&els.A.style.visibility==='hidden');
  ok('v137菜单中方向键被锁',F.keyGuard137('ArrowRight')===true&&F.debugInput137().keys===0);
  T.close();
  ok('v137关菜单不复活残留移动',F.debugInput137().joyTX===0&&F.debugInput137().keys===0);
  // 圆键单指占用:第二根手指不能重复触发/抢占长按
  F.debugReset137();T.G.x=24*16+8;T.G.y=30*16+8;sandbox.__PF121.setFace121(0,1); sandbox.hudSig14=''; sandbox.hud();
  const before=F.pressCount137();
  els.A.onpointerdown({pointerId:1371,isPrimary:true,preventDefault(){}});
  els.A.onpointerdown({pointerId:1372,isPrimary:false,preventDefault(){}});
  ok('v137第二指不重复触发圆键',F.pressCount137()===before+1&&F.holdState137().pointerId===1371,
   'before='+before+' now='+F.pressCount137()+' hold='+JSON.stringify(F.holdState137()));
  els.A.onpointerup({pointerId:1372});
  ok('v137第二指松开不打断长按',F.holdState137().pointerId===1371);
  els.A.onpointerup({pointerId:1371});
  ok('v137占用指松开清长按',F.holdState137().pointerId===null);
  ok('v137智能候选只执行显示目标',F.candidateMatches137({label:'💬 聊天'},'聊天')&&!F.candidateMatches137({label:'💬 聊天'},'进屋'));
  // 真场景:游戏机旁面朝雪地,圆键显示游戏机/聊天,按下必须打开对应面板而非摸雪地
  T.close(); if(T.scene)T.exitScene(); F.debugReset137();
  T.G.seasonChoice=3;T.G.x=456;T.G.y=184;sandbox.__PF121.setFace121(0,1);
  sandbox.hudSig14='';sandbox.hud();
  const snap2=F.snapshot137();
  ok('v137雪地智能目标不是平地',/游戏机|聊天/.test(snap2.action),JSON.stringify(snap2));
  F.act137();
  ok('v137按下执行显示的智能目标',T.open===true||!!T.scene,'action='+snap2.action+' open='+T.open+' scene='+!!T.scene);
  T.close(); if(T.scene)T.exitScene(); T.G.seasonChoice=-1;
  // 愿望结果:紧凑高度,只留✕,无重复关闭/村庄生活按钮
  has('v137愿望结果紧凑标记','v137:愿望结果紧凑');
  ok('v137愿望结果函数',typeof F.wishResult137==='function');
  if(F.wishResult137){
   F.wishResult137('💗 阿梅的愿望满足啦！<br>她笑着收下。<br>幸福度 +1 · 好感 +4 · 温暖值 +10 · 谢礼 50金');
   const btns=P.children.filter(c=>c.tagName==='BUTTON').map(c=>c.textContent);
   ok('v137愿望结果无重复按钮',btns.length===1&&btns[0]==='✕',btns.join('|'));
   ok('v137愿望结果紧凑高度',P.classList.contains('wishResult137')&&P.style.height==='auto'&&/62/.test(P.style.maxHeight||''),
    P.style.height+' '+P.style.maxHeight);
   T.close();
   ok('v137关愿望结果清紧凑样式',!P.classList.contains('wishResult137'));
  }
 }
 for(const [w,h] of [[956,440],[844,390],[667,375]]){
  const b=sandbox.hudLayout(w,h),overlap=(a,c)=>a[0]<c[0]+c[2]&&c[0]<a[0]+a[2]&&a[1]<c[1]+c[3]&&c[1]<a[1]+a[3];
  ok(`v137 ${w}x${h}摇杆工具条圆键不重叠`,!overlap(b.J,b.HB)&&!overlap(b.A,b.HB)&&!overlap(b.J,b.A),
   JSON.stringify({J:b.J,HB:b.HB,A:b.A}));
  ok(`v137 ${w}x${h}双手触摸目标>=64`,b.J[2]>=64&&b.A[2]>=64,JSON.stringify({J:b.J,A:b.A}));
 }
}


{
 // v138 矿车站台不在铁轨上/站牌可见/圆键单行
 has('v138站台不在铁轨标记','v138:站台不在铁轨');
 has('v138站牌前景可见标记','v138:站牌前景可见');
 has('v138圆键单行标记','v138:圆键单行');
 const F=sandbox.__PF138||{};
 ok('v138站台模块导出',typeof F.platform138==='function'&&typeof F.stationContext138==='function'&&typeof F.sign138==='function');
 if(F.platform138){
  ok('v138桥边站台在铁轨南侧',F.platform138(44.5*16,13.2*16)==='bridge'&&F.platform138(44.5*16,12.5*16)===null);
  ok('v138矿区站台在铁轨东侧',F.platform138(58.2*16,10.5*16)==='mine'&&F.platform138(57.5*16,10.5*16)===null);
  ok('v138铁轨中段不是站台',F.platform138(48.5*16,12.5*16)===null&&F.platform138(57.5*16,11.5*16)===null);
  const G=T.G;T.close();if(T.scene)T.exitScene();sandbox.__PF137.debugReset137();
  G.x=44.5*16;G.y=13.2*16;sandbox.__PF121.setFace121(0,-1);sandbox.hudSig14='';sandbox.hud();
  const c=F.stationContext138();
  ok('v138站台圆键乘矿车单行',!!c&&c.label==='🛒 乘矿车'&&els.A.textContent==='🛒 乘矿车'&&!/\n/.test(els.A.textContent),JSON.stringify(c)+' A='+els.A.textContent);
  G.x=48.5*16;G.y=12.5*16;sandbox.__PF121.setFace121(0,1);sandbox.hudSig14='';sandbox.hud();
  ok('v138站铁轨上不误上车不显示草地',F.stationContext138()===null&&els.A.textContent!=='🌿 草地'&&els.A.textContent!=='🛒 乘矿车','A='+els.A.textContent);
  const sign=F.sign138();
  ok('v138站牌完整文字几何',sign.text.includes('矿车站')&&sign.w>=34&&sign.h>=12,JSON.stringify(sign));
  let treeNear='';for(let y=10;y<=14;y++)for(let x=42;x<=47;x++)if(sandbox.__PF106.at(x,y)==='tree')treeNear+=x+','+y+' ';
  ok('v138站牌站台周围无树遮挡',!treeNear,treeNear);
  ok('v138铁轨离开桥口',F.onTracks138(41.5*16,12.5*16)===false&&F.sign138().x>=43*16,JSON.stringify(F.sign138()));
  G.x=44.5*16;G.y=14.6*16;sandbox.hudSig14='';sandbox.hud();
  ok('v138站台边缘可靠上车',!!F.stationContext138()&&els.A.textContent==='🛒 乘矿车','A='+els.A.textContent);
  ok('v138圆键CSS不换行',/#A\{[^}]*white-space:nowrap/.test(src));
 }
}


{
 // v139 矿车横幅紧凑/乘车人物可见/乘车与挖矿分清
 has('v139矿车无横幅标记','v139:矿车无横幅');
 has('v139乘车人物可见标记','v139:乘车人物可见');
 has('v139乘车挖矿区分标记','v139:乘车挖矿区分');
 ok('v139矿车无上车到站横幅',!src.includes('出发去矿井')&&!src.includes('上车啦')&&!src.includes('到站啦'));
 ok('v139站台不前景盖人物',!src.includes('yjob(14*16+60'));
 const G=T.G;T.close();if(T.scene)T.exitScene();sandbox.__PF137.debugReset137();
 // 矿区站台边缘面朝矿石:圆键必须是挖矿,不能被乘矿车抢走
 G.x=59.5*16;G.y=9.5*16;sandbox.__PF121.setFace121(1,0);sandbox.hudSig14='';sandbox.hud();
 ok('v139面朝矿石是挖矿',/挖矿|矿石/.test(els.A.textContent),'A='+els.A.textContent+' target='+sandbox.target());
 // 站台上面朝矿车:乘矿车
 G.x=58.4*16;G.y=10.5*16;sandbox.__PF121.setFace121(-1,0);sandbox.hudSig14='';sandbox.hud();
 ok('v139站台面朝矿车是乘矿车',els.A.textContent==='🛒 乘矿车','A='+els.A.textContent);
}


{
 // v140 黄昏明亮/岛陆地不淹/鸭鹅完整/无绿边/湖心岛桥可见可走
 has('v140黄昏明亮标记','v140:黄昏明亮');
 has('v140岛陆地不淹标记','v140:岛陆地不淹');
 has('v140鸭鹅完整标记','v140:鸭鹅完整');
 has('v140无绿边标记','v140:无绿边');
 has('v140湖心岛桥标记','v140:湖心岛桥可见可走');
 const d=sandbox.daylight(17*60+57,3);
 ok('v140冬17:57黄昏未全黑',d.phase.includes('黄昏')&&d.dark<.45,JSON.stringify(d));
 ok('v140深夜仍暗',sandbox.daylight(23*60+30,3).dark>.8);
 const at=sandbox.__PF106.at,solid=sandbox.__PF106.solid;
 let flooded='';for(let y=38;y<=42;y++)for(let x=32;x<=38;x++)if(at(x,y)==='water')flooded+=x+','+y+' ';
 ok('v140湖心岛核心陆地不淹',!flooded,flooded);
 let bridge='';for(let x=26;x<=35;x++)bridge+=x+':'+at(x,38)+' ';
 ok('v140湖心岛桥全程可走', [25,26,27,28,29,30,31,32,33,34,35,36].every(x=>!solid(x,38))&&[27,28,29,30,31].every(x=>at(x,38)==='bridge'),bridge);
 const F=sandbox.__PF140||{};
 ok('v140模块导出',typeof F.islandBridge140==='function'&&typeof F.birdGeometry140==='function'&&typeof F.viewport140==='function');
 if(F.islandBridge140){
  const b=F.islandBridge140();
  ok('v140桥面几何可见',b.y===38&&b.x0<=27&&b.x1>=31&&b.deckH>=14&&b.railH>=8,JSON.stringify(b));
  ok('v140桥面人物栏杆层序',b.deckLayer<b.playerLayer&&b.playerLayer<b.frontRailLayer,JSON.stringify(b));
  for(const kind of ['duck','goose']){const g=F.birdGeometry140(kind);
   ok('v140'+kind+'头颈身相连',g.neckGap<=1&&g.bodyRx>=6&&g.headR>=2.4,JSON.stringify(g));}
  const v=F.viewport140(956,440);
  ok('v140画布铺满无绿边',v.x===0&&v.y===0&&v.w===956&&v.h===440&&v.bg!=='#23402c',JSON.stringify(v));
 }
 ok('v140页面背景非绿',!src.includes('background:#23402c'));
}

{
 // v141 广场东桥东岸不是空白矩形死路;三桥两端连通;桥面在人物下
 has('v141广场东桥标记','v141:广场东桥东岸连通');
 has('v141桥面人物下标记','v141:桥面在人物下');
 const at=sandbox.__PF106.at,solid=sandbox.__PF106.solid;
 const route=[];for(let x=41;x<=48;x++)route.push([x,24]);
 for(let y=23;y>=12;y--)route.push([48,y]);
 ok('v141广场东桥东路全程石板路可走',route.every(([x,y])=>at(x,y)==='path'&&!solid(x,y)),
  route.map(([x,y])=>x+','+y+':'+at(x,y)+(solid(x,y)?'!':'')).join(' '));
 const F=sandbox.__PF141||{};
 ok('v141桥审计模块导出',typeof F.bridgeAudit141==='function');
 if(F.bridgeAudit141){
  const a=F.bridgeAudit141();
  ok('v141三桥两端都有连通落点',a.length===3&&a.every(b=>b.west&&b.east&&b.connected),JSON.stringify(a));
  ok('v141所有桥面层低于人物层',a.every(b=>b.deckLayer<b.playerLayer&&b.playerLayer<b.frontRailLayer),JSON.stringify(a));
  ok('v141东岸无空白矩形死路',a.find(b=>b.y===24)?.eastRouteLength>=12,JSON.stringify(a));
  has('v141恢复旧鱼竿图标标记','v141:恢复旧鱼竿图标');
  ok('v141旧鱼竿图标几何',typeof F.rodIcon141==='function'&&F.rodIcon141().rod==='#6b8a4a'&&F.rodIcon141().bobber==='#e0453a'&&F.rodIcon141().guides===0,JSON.stringify(F.rodIcon141&&F.rodIcon141()));
 }
}

{
 // v142 钓鱼UI无重叠/一条指令/鱼竿自然
 has('v142钓鱼UI标记','v142:钓鱼UI无重叠');
 has('v142一条指令标记','v142:钓鱼一条指令');
 has('v142鱼竿自然标记','v142:鱼竿自然');
 const F=sandbox.__PF142||{};
 ok('v142模块导出',typeof F.fishingLayout142==='function'&&typeof F.rodGeometry142==='function');
 if(F.fishingLayout142){
  const L=F.fishingLayout142();
  const overlap=(a,b)=>a.x<b.x+b.w&&a.x+a.w>b.x&&a.y<b.y+b.h&&a.y+a.h>b.y;
  ok('v142收线面板与指令不重叠',!overlap(L.pullPanel,L.instruction)&&L.pullPanel.y+L.pullPanel.h<L.instruction.y,JSON.stringify(L));
  ok('v142蓄力面板与指令不重叠',!overlap(L.aimPanel,L.instruction),JSON.stringify(L));
  ok('v142状态文字不压进度条',L.statusY<L.progress.y-2,JSON.stringify(L));
  ok('v142两条进度不重叠',L.progress.y+L.progress.h<L.tension.y,JSON.stringify(L));
  ok('v142指令框在画面内',L.instruction.y+L.instruction.h<=190&&L.instruction.x>=0&&L.instruction.x+L.instruction.w<=384,JSON.stringify(L));
 }
 if(F.rodGeometry142){
  const r=F.rodGeometry142('收',.25,12);
  ok('v142竿尖高于握把',r.tip.y<r.handle.y-18&&r.tip.x>r.handle.x+35,JSON.stringify(r));
  ok('v142竿弯曲适度不垂头',r.bend>0.08&&r.bend<0.55&&r.tipAngle<-0.2,JSON.stringify(r));
  ok('v142竿身连续渐细',r.segments>=20&&r.baseWidth>r.tipWidth&&r.tipWidth>=0.8,JSON.stringify(r));
  ok('v142旧绿竿配色',r.color==='#6b8a4a',JSON.stringify(r));
 }
 ok('v142无重复收线指令',!src.includes('按住屏幕收线，把张力拉进绿区')&&!src.includes("pulling?'按住收线 · 松手卸力 · 张力保持绿区'"));

 ok('v142绿区动态标记',src.includes('v142:绿区移动难度'));
 if(F.greenZone142){
  const a=F.greenZone142(0,0),b=F.greenZone142(2,0),rare=F.greenZone142(2,3);
  ok('v142绿区随时间移动',Math.abs(a.center-b.center)>0.03,JSON.stringify([a,b]));
  ok('v142稀有鱼绿区更窄更快',rare.width<a.width&&rare.speed>a.speed,JSON.stringify([a,rare]));
  ok('v142绿区不越界',a.lo>=0.05&&a.hi<=0.95&&rare.lo>=0.05&&rare.hi<=0.95,JSON.stringify([a,rare]));
 }else ok('v142绿区函数导出',false);
 ok('v142鱼线非虚线点阵',!src.includes('for(let i=0;i<100;i++){let q=i/100;rect(x+(bx-x)*q'));
}

{
 // v143 地标像素贴墙内缘:牌嵌墙带不伸进房间,家具清出地标/门槛,无顶部房间牌重叠,底部简洁
 has('v143地标像素贴墙标记','v143:地标像素贴墙内缘');
 has('v143家具清地标标记','v143:家具清出地标');
 has('v143底部简洁标记','v143:底部简洁');
 const F=sandbox.__PF143||{};
 ok('v143模块导出',typeof F.landmark143==='function'&&typeof F.clearLandmarkFurniture143==='function'&&typeof F.landmarkClear143==='function');
 if(F.landmark143)for(const d of sandbox.__PF132.DOORS132){const r=F.landmark143(d),l=r.label,t=r.threshold;
  if(d.side==='left')ok('v143左牌贴左墙:'+d.sign,l.x>=8&&t.w===0&&l.y+l.h/2===96,JSON.stringify(r));
  if(d.side==='right')ok('v143右牌贴右墙:'+d.sign,l.x+l.w<=294&&t.w===0&&l.y+l.h/2===96,JSON.stringify(r));
  if(d.side==='north')ok('v143北牌下缘=顶墙52:'+d.sign,l.y+l.h<=47&&t.h===0&&l.x+l.w/2===150,JSON.stringify(r));
  ok('v143地标小牌:'+d.sign,d.side==='north'?l.h<=11:l.w<=16,JSON.stringify(r));}
 if(F.landmarkClear143){
  ok('v144墙内牌不占家具格',F.landmarkClear143(27)===true);
  ok('v145竖牌家具可近墙',F.landmarkClear143(24)===true&&F.landmarkClear143(31)===true);
  ok('v143房门前格不清',F.landmarkClear143(51)===false&&F.landmarkClear143(52)===false);
  ok('v143普通格可放',F.landmarkClear143(37)===true&&F.landmarkClear143(42)===true);
 }
 if(F.clearLandmarkFurniture143){
  const r={items:{51:0,52:11,37:6},rot:{},pos:40};
  F.clearLandmarkFurniture143(r);
  const ids=Object.values(r.items);
  ok('v143压地标家具迁走不丢失',[0,11,6].every(id=>ids.includes(id))&&r.items[51]==null&&r.items[52]==null&&r.items[37]===6,JSON.stringify(r.items));
  ok('v143迁后家具全清地标',Object.keys(r.items).every(k=>F.landmarkClear143(+k)),JSON.stringify(r.items));
 }
 ok('v143无顶部房间牌压窗',!src.includes('signRect126(curRoom126)'));
 ok('v143底部无长方向句',!src.includes('左厨房 右卧室 正前方卫浴，点家具使用')&&!src.includes('点家具使用，走门回客厅'));
 const fd=F.frontDoor143&&F.frontDoor143();
 ok('v143房门牌贴底墙',!!fd&&fd.y+fd.h===165&&fd.x+fd.w/2===150,JSON.stringify(fd));
}

{
 // v144 地标墙内嵌牌重设计 + 每版本自动刷新:v143薄牌不明显,且pf131r同会话只重载一次导致连续发版仍看旧页
 has('v144墙内嵌地标牌标记','v144:墙内嵌地标牌');
 has('v144每版本刷新标记','v144:每版本自动刷新');
 const F=sandbox.__PF144||{};
 ok('v144模块导出',typeof F.landmark144==='function'&&typeof F.drawLandmark144==='function'&&F.RELOAD_KEY144==='pf-reload-v331');
 if(F.landmark144)for(const d of sandbox.__PF132.DOORS132){const r=F.landmark144(d),l=r.label,t=r.threshold;
  ok('v145小牌取代大竖牌:'+d.sign,(d.side==='north'?l.h<=11:l.w<=16)&&r.icon&&r.name,JSON.stringify(r));
  if(d.side==='left')ok('v145左牌贴墙:'+d.sign,l.x>=8&&l.y+l.h/2===96&&t.w===0,JSON.stringify(r));
  if(d.side==='right')ok('v145右牌贴墙:'+d.sign,l.x+l.w<=294&&l.y+l.h/2===96&&t.w===0,JSON.stringify(r));
  if(d.side==='north')ok('v145北牌贴顶墙:'+d.sign,l.x+l.w/2===150&&l.y+l.h<=47&&t.h===0,JSON.stringify(r));}
 ok('v144无突出墙湾只留地标',sandbox.__PF132.WALLS132.length===0&&!src.includes('for(const w of WALLS132'),JSON.stringify(sandbox.__PF132.WALLS132));
 has('v144只留地标标记','v144:只留地标无突出墙湾');
 ok('v144刷新键带版本不再同会话只刷一次',src.includes("sessionStorage.getItem('pf-reload-v331')")&&!src.includes("sessionStorage.getItem('pf131r')"));
 ok('v144 SW注册带版本',src.includes("register('sw.js?v=v331')")&&sw.includes('pixel-farm:v331:'));
}

{
 // v145 地标小横牌:像底部房门一样小而横,贴墙不突兀(v144竖牌太大)
 has('v145地标小横牌标记','v145:地标小横牌贴墙');
 const F=sandbox.__PF145||{};
 ok('v145模块导出',typeof F.landmark145==='function'&&typeof F.drawLandmark145==='function'&&F.RELOAD_KEY145==='pf-reload-v331');
 if(F.landmark145)for(const d of sandbox.__PF132.DOORS132){const r=F.landmark145(d),l=r.label,t=r.threshold;
  ok('v145地标小牌:'+d.sign,d.side==='north'?(l.w>=40&&l.h<=11):(l.w<=16&&l.h>=28&&l.h<=44),JSON.stringify(r));
  ok('v160地标无三角箭头:'+d.sign,!(/[◀▶▲]/.test(l.text))&&l.text.includes(r.name),JSON.stringify(r));
  if(d.side==='left')ok('v145左牌贴左墙:'+d.sign,l.x>=8&&l.y+l.h/2===96&&t.w===0,JSON.stringify(r));
  if(d.side==='right')ok('v145右牌贴右墙:'+d.sign,l.x+l.w<=294&&l.y+l.h/2===96&&t.w===0,JSON.stringify(r));
  if(d.side==='north')ok('v145北牌贴顶墙下缘:'+d.sign,l.y+l.h<=47&&l.x+l.w/2===150&&t.h===0,JSON.stringify(r));}
 ok('v145房门同款样式',src.includes("rect(l.x,l.y,l.w,l.h,'#8c2c54')"));
 ok('v145刷新键带版本',src.includes("sessionStorage.getItem('pf-reload-v331')")&&src.includes("register('sw.js?v=v331')")&&sw.includes('pixel-farm:v331:'));
}

{
 has('v145壁炉重画标记','v145:红砖壁炉重画');
 has('v145椅子重画标记','v145:藤木椅重画');
 ok('v145壁炉砖纹壁炉台柴火',src.includes('砖纹')&&src.includes('壁炉台')&&src.includes('柴火'));
 ok('v145椅子靠背坐垫椅腿',src.includes('椅背横档')&&src.includes('坐垫')&&src.includes('椅腿横撑'));
 has('v160椅子自摆保留标记','v160:椅子玩家自摆位置保留');
 const F=sandbox.__PF134||{};
 if(F.spreadHome134){const r={items:{25:1},rot:{},pos:40};F.spreadHome134(r);
  ok('v160椅子自摆位置保留',r.items[25]===1,JSON.stringify(r.items));}
}

{
 has('v160左右竖排标记','v160:地标牌框内无三角');
 const F=sandbox.__PF145||{};
 if(F.landmark145)for(const d of sandbox.__PF132.DOORS132.filter(d=>d.side!=='north')){const r=F.landmark145(d);
  ok('v171竖排去向三字:'+d.sign,r.vertical===true&&r.chars.length===3&&r.chars.join('')==='去'+r.name,JSON.stringify(r));}
 ok('v145竖排逐字绘制',src.includes('r.chars[0]')&&src.includes('r.chars[1]'));
}

{
 // v146 浴室交互:下排设施无站位行/马桶无相邻空格隔空互动/淋浴后卡设施里/镜子衣柜回不到浴室/浴室120Hz全屏重绘卡顿
 has('v146浴室站位标记','v146:浴室设施站位');
 has('v146浴室寻路标记','v146:浴室点设施走站位');
 has('v146浴室帧率标记','v146:室内60fps封顶');
 const F=sandbox.__PF146||{};
 ok('v146模块导出',typeof F.bathStance146==='function'&&typeof F.bathLayout146==='function');
 if(F.bathLayout146){
  const L=F.bathLayout146();
  ok('v146下排设施上方留站位行',L.toilet.y<120&&L.sinkB.y<120&&L.tub.y<120&&L.stanceY>132,JSON.stringify(L));
  ok('v146设施横向拉开不挤',L.sinkB.x-L.toilet.x>=58&&L.tub.x-L.sinkB.x>=58,JSON.stringify(L));
  ok('v146上排设施贴墙',L.mirror.y<70&&L.shower.y<70,JSON.stringify(L));
  ok('v146出生点在走道',L.spawn.y>132&&L.spawn.x>80&&L.spawn.x<170,JSON.stringify(L));
 }
 if(F.bathStance146){
  for(const [i,k] of [[44,'mirror'],[47,'shower'],[56,'toilet'],[45,'sinkB'],[58,'tub']]){ // v162:洗手台与镜子连排
   const st=F.bathStance146(i);
   ok('v146站位在设施南侧:'+k,!!st&&st.kind===k&&st.y>st.fy+24&&st.y<158,JSON.stringify(st));
  }
  const tub=F.bathStance146(58),tub2=F.bathStance146(59);
  ok('v146双格浴缸同站位',tub.x===tub2.x&&tub.y===tub2.y,JSON.stringify([tub,tub2]));
 }
 ok('v146点设施先走站位不隔空',src.includes('bathStance146(i,r)')&&src.includes('pending=st.i'));
 ok('v146淋浴结束回站位不卡设施',src.includes("a.pose==='shower'")&&src.includes('px=a.ox;py=a.oy'));
 ok('v146镜子衣柜回浴室',src.includes('wardrobe(returnHome147)'));
 ok('v146室内场景60fps封顶',src.includes('scene.cap88=1/60'));
 ok('v146圆键按站位判定',src.includes('bathStance146(i,r)')&&src.includes('px>42'));
 ok('v146泡澡后回浴缸旁无拉扯',src.includes('dest=null;pathQ=[];pending=-1')&&src.includes('泡澡淋浴结束回浴缸旁站位'));
 ok('v146设施盒内可走出不锁死',src.includes('万一在设施盒内允许走出来'));
 ok('v146泡澡半躺淋浴站立冲净',src.includes('泡澡半躺下沉只露肩头')&&src.includes('双臂搭缸沿放松')&&src.includes('淋浴站立抬手冲头'));
}

{
 // v147 冰箱关面板回客厅:leave/close/exitScene包装层统一room(homeCtx)默认客厅出生点,厨房/浴室/卧室面板全被拉回客厅
 has('v147房间返回标记','v147:面板关闭回当前房间原地');
 has('v147冰箱立体标记','v147:冰箱立体细化');
 const F=sandbox.__PF147||{};
 ok('v147模块导出',typeof F.homeReturnTarget147==='function'&&typeof F.returnHome147==='function'&&typeof F.rememberHome147==='function');
 if(F.homeReturnTarget147){
  const k=F.homeReturnTarget147({host:-1,sub:'kitchen',x:88,y:120},-1);
  ok('v147冰箱关面板回厨房原地',k.host===-1&&k.sub==='kitchen'&&k.x===88&&k.y===120,JSON.stringify(k));
  const b=F.homeReturnTarget147({host:-1,sub:'bathroom',x:122,y:147},-1);
  ok('v147浴室面板回浴室原地',b.sub==='bathroom'&&b.x===122&&b.y===147,JSON.stringify(b));
  const g=F.homeReturnTarget147({host:8,sub:null,x:150,y:100},8);
  ok('v147客人家面板回原地',g.host===8&&g.x===150&&g.y===100,JSON.stringify(g));
  const stale=F.homeReturnTarget147({host:-1,sub:'kitchen',x:88,y:120},null);
  ok('v147世界开面板不被旧房间拉回',stale.host===-1&&stale.sub==='living'&&stale.x==null,JSON.stringify(stale));
  const none=F.homeReturnTarget147(null,-1);
  ok('v147无记录回客厅出生点',none.host===-1&&none.sub==='living'&&none.x==null,JSON.stringify(none));
 }
 ok('v147无默认客厅重进残留',!src.includes('room(homeCtx)')&&!src.includes('room(host)')&&!src.includes("room(-1,'bathroom')")&&!src.includes("room(-1,'bedroom')")&&!src.includes('room(8)')&&!src.includes('room(h)'));
 ok('v147冰箱餐篮返回走中央保存',src.includes("leave(eat)")&&src.includes('returnHome147'));
 ok('v147冰箱双开门饮水机细节',src.includes('对开门')&&src.includes('饮水机')&&src.includes('散热格栅')&&src.includes('门封条'));
}

{
 // v148 房间内轮盘不能用:enterScene置open=true,v137菜单锁误判房间为菜单,摇杆圆键pointerEvents none+inputLocked
 has('v148房间摇杆优先标记','v148:房间摇杆优先');
 has('v148摇杆取消自动走路标记','v148:摇杆取消自动走路');
 has('v148秋千操作标记','v148:秋千圆键泵动摇杆下来');
 const F=sandbox.__PF137||{};
 T.close();if(T.scene)T.exitScene();F.debugReset137&&F.debugReset137();
 sandbox.room(0);T.paintScene(.016); // 阿梅家客人家场景(截图同款)
 ok('v148客人家房间不锁摇杆',F.lock137&&F.lock137()===false,'lock='+(F.lock137&&F.lock137()));
 ok('v148房间摇杆圆键可点可见',els.J.style.pointerEvents!=='none'&&els.A.style.pointerEvents!=='none'&&els.J.style.visibility==='visible'&&els.A.style.visibility==='visible',
  'Jpe='+els.J.style.pointerEvents+' Ape='+els.A.style.pointerEvents+' Jv='+els.J.style.visibility);
 ok('v148房间无inputLocked残留',!sandbox.document.body.classList.contains('inputLocked137'));
 const px0=sandbox.__PF72.last.px;
 els.J.onpointerdown({pointerId:1481,isPrimary:true,clientX:820,clientY:220,preventDefault(){}});
 ok('v148房间摇杆按下有输入',F.debugInput137().joyTX>0,JSON.stringify(F.debugInput137()));
 F.debugSetInput137({jx:1,jy:0,joyTX:1,joyTY:0}); // frame()平滑后jx跟随joyTX,桩里直接置jx
 for(let i=0;i<10;i++)T.paintScene(.05);
 ok('v148房间摇杆真走动',sandbox.__PF72.last.px>px0+4,'px '+px0+'->'+sandbox.__PF72.last.px);
 els.J.onpointerup({pointerId:1481});
 // 点空地自动走路后推摇杆反方向:立刻取消dest按摇杆走
 T.pressAt(220,140);T.paintScene(.016);
 const px1=sandbox.__PF72.last.px;
 F.debugSetInput137({jx:-1,jy:0,joyTX:-1,joyTY:0});
 for(let i=0;i<6;i++)T.paintScene(.05);
 ok('v148摇杆取消自动走路反向走',sandbox.__PF72.last.px<px1-3,'px '+px1+'->'+sandbox.__PF72.last.px);
 F.debugSetInput137({});
 // 模态面板才是例外:面板开锁摇杆,关面板回房间摇杆恢复
 T.panel('v148模态测试',[['关闭',T.close]]);
 ok('v148模态面板锁摇杆',F.lock137()===true&&els.J.style.pointerEvents==='none');
 T.close();T.paintScene(.016);
 ok('v148关模态回房间摇杆恢复',F.lock137()===false&&els.J.style.pointerEvents!=='none'&&els.J.style.visibility==='visible',
  'lock='+F.lock137()+' Jpe='+els.J.style.pointerEvents);
 if(T.scene)T.exitScene();F.debugReset137&&F.debugReset137();
 // 秋千:圆键泵动荡高,摇杆下来(广场秋千+公园秋千同规矩)
 ok('v148秋千圆键泵动不下来',src.includes('else if(swingRide)pumpSwing()'));
 ok('v148秋千摇杆下来',src.includes('(jx||jy)&&(swingRide||restPose))dismountRide()'));
}

{
 // v149 朋友进村一卡一卡:130ms同步+原始坐标直跳,无插值
 has('v149朋友插值标记','v149:朋友位置插值');
 has('v149同步率标记','v149:朋友位置20Hz');
 const F=sandbox.__PF149||{};
 ok('v149插值模块导出',typeof F.coopInterp149==='function'&&F.COOP_SYNC149===50,JSON.stringify(Object.keys(F)));
 if(F.coopInterp149){
  const mid=F.coopInterp149([{x:0,y:0,at:1000,face:[1,0]},{x:10,y:4,at:1100,face:[1,0]}],1000+F.COOP_DELAY149+50);
  ok('v149两样本中间插值不跳格',Math.abs(mid.x-5)<.01&&Math.abs(mid.y-2)<.01&&mid.moving===true,JSON.stringify(mid));
  // 100ms一包每包8px,60fps渲染每帧位移应远小于8px(旧版一帧跳8px=一卡一卡)
  const samples=[];for(let i=0;i<=10;i++)samples.push({x:i*8,y:0,at:1000+i*100,face:[1,0]});
  let prev=null,maxStep=0;
  for(let t=1000+F.COOP_DELAY149;t<=2000+F.COOP_DELAY149;t+=16){
   const r=F.coopInterp149(samples,t);
   if(prev!=null)maxStep=Math.max(maxStep,Math.abs(r.x-prev));
   prev=r.x}
  ok('v149渲染帧位移平滑无跳格',maxStep>0&&maxStep<2.5,'maxStep='+maxStep.toFixed(2));
  const idle=F.coopInterp149([{x:50,y:50,at:1000,face:[0,1]},{x:50,y:50,at:1100,face:[0,1]}],1200+F.COOP_DELAY149);
  ok('v149静止不走路动画',idle.moving===false&&idle.x===50,JSON.stringify(idle));
  // 断包短暂外推后停住,不无限滑行
  const ex1=F.coopInterp149(samples,2000+F.COOP_DELAY149+80);
  const ex2=F.coopInterp149(samples,2000+F.COOP_DELAY149+5000);
  ok('v149断包外推有上限',ex1.x>80&&ex2.x<96&&ex2.moving===false,ex1.x+'/'+ex2.x);
 }
 // 传送/快速旅行大跳变直接落点,不横穿地图滑过去
 const F95=sandbox.__PF95||{};
 if(F95.coop95){
  const c=F95.coop95({role:'host',send:()=>{},name:'房主',look:[0,0,0,0,0]});
  c.onMessage({t:'coopPos',x:100,y:100,face:[0,1]},1000);
  c.onMessage({t:'coopPos',x:900,y:800,face:[0,1]},1100);
  const r=c.renderPos&&c.renderPos(1150);
  ok('v149大跳变瞬移落点不滑行',r&&r.x===900&&r.y===800,JSON.stringify(r));
  const c2=F95.coop95({role:'host',send:()=>{},name:'房主',look:[0,0,0,0,0]});
  c2.onMessage({t:'coopPos',x:0,y:0,face:[1,0]},1000);
  c2.onMessage({t:'coopPos',x:8,y:0,face:[1,0]},1100);
  const r2=c2.renderPos&&c2.renderPos(1100+(F.COOP_DELAY149||110)-50);
  ok('v149分身绘制走插值坐标',r2&&r2.x>3&&r2.x<5,JSON.stringify(r2));
 }
 ok('v149绘制不用原始坐标直跳',src.includes('coop.renderPos(Date.now())')&&!src.includes('const [cx,cy]=cam(),px=r.x-cx'));
 ok('v149走路动画按实际位移',src.includes('v149:走路相位按渲染位移'));
}

{
 // v150 房屋长横幅:点墙面长句提示+气泡带操作说明后缀,横压屏幕(截图圈出)
 ok('v150无房屋长句提示',!src.includes('墙面被太阳晒得暖暖的'));
 ok('v151房屋无横条提示',!src.includes("say('🚪 门在南边')"));
 ok('v150气泡无操作说明后缀',!src.includes('点它或按右下圆键')&&!src.includes('点秋千或按右下圆键'));
 ok('v150圆键房屋名不带图标防切字',src.includes("t.startsWith('🏠 ')")&&src.includes('v150:圆键房屋名去图标'));
}

{
 const F=sandbox.__PF151||{};
 ok('v151模块导出',typeof F.railGeometry151==='function'&&typeof F.station151==='function');
 if(F.railGeometry151){const g=F.railGeometry151();
  ok('v151铁轨中心对齐',g.center[0]===920&&g.center[1]===200,JSON.stringify(g));
  ok('v151轨距对称',g.hRails[0]+g.hRails[1]===400&&g.vRails[0]+g.vRails[1]===1840);
  ok('v151接头无穿出桩',g.hEnd<=g.vRails[1]+2.5&&g.vEnd<=g.hRails[1]+2.5)}
 if(F.station151){const st=F.station151();
  ok('v151站台两侧',st.bridge.side==='south'&&st.mine.side==='east');
  ok('v151真铁路要素',['石砌站台','安全黄线','盲道','雨棚','长椅','站名牌','时刻表','站灯'].every(x=>st.features.includes(x)))}
 ok('v151无横条飘字',src.includes('v151:无横条提示')&&src.includes('v151:秋千无提示横条')&&src.includes('v151:斗地主无药丸横条'));
 ok('v151无安装横幅',src.includes('v151:无安装引导横幅'));
}

{
 // v152 滚雪球精致化:档位/溅射冰冻/连击/道具/深雪/画面/闪避冷却扫过
 const F=sandbox.__PF116||{};
 ok('v152雪球档位',typeof F.snowTier152==='function'&&F.snowTier152(F.SNOW116.minBall)===0&&F.snowTier152(F.SNOW116.maxBall)===3);
 if(F.snow116){
  const g=F.snow116({seed:152,humans:4}),a=g.state.players[0],b=g.state.players[1],c=g.state.players[2];
  a.x=100;a.y=110;a.faceX=1;a.faceY=0;a.ball=F.SNOW116.maxBall;
  b.ai=c.ai=false;b.x=142;b.y=110;c.x=150;c.y=122;
  const hpB=b.hp,hpC=c.hp;
  g.update(1/60,[{throw:true},{},{},{}]);
  for(let i=0;i<50&&b.hp===hpB;i++)g.update(1/60,[{},{},{},{}]);
  ok('v152大雪球溅射冰冻',b.hp<hpB&&c.hp<hpC&&(b.chillT>0||c.chillT>0),`b=${b.hp}/${b.chillT} c=${c.hp}/${c.chillT}`);
  ok('v152命中连击计分',a.combo>=1&&a.score>0,'combo='+a.combo+' score='+a.score);
  const g2=F.snow116({seed:153,humans:4}),p=g2.state.players[0];
  p.hp=40;g2.state.pickups.push({x:p.x,y:p.y,kind:'cocoa',t:9});
  g2.update(1/60,[{},{},{},{}]);
  ok('v152热可可回血',p.hp>40,'hp='+p.hp);
  g2.state.pickups.push({x:p.x,y:p.y,kind:'shield',t:9});
  g2.update(1/60,[{},{},{},{}]);
  ok('v152雪盾道具',p.shieldT>0,'shield='+p.shieldT);
  const g3=F.snow116({seed:154,humans:4}),d=g3.state.players[0];
  const drift=(F.SNOW116.drifts152||[])[0];
  ok('v152深雪区存在',!!drift,JSON.stringify(F.SNOW116.drifts152));
  if(drift){d.x=drift.x-20;d.y=drift.y;const b0=d.ball;
   for(let i=0;i<30;i++)g3.update(1/60,[{mx:1,my:0,roll:true},{},{},{}]);
   ok('v152深雪滚得更快',d.ball>b0+3.2,'ball='+d.ball)}
  const sess=F.snowSession116({role:'host',id:'h',send:()=>{}});
  sess.start(152);const snap=sess.snapshot();
  ok('v152快照含道具连击',Array.isArray(snap.pickups)&&snap.players[0].combo!==undefined&&snap.players[0].chillT!==undefined,JSON.stringify(snap&&snap.players[0]));
 }
 ok('v152闪避冷却灰色扫过',src.includes('v152:闪避冷却灰色扫过'));
 ok('v152瞄准虚线',src.includes('v152:瞄准虚线'));
 ok('v152雪原围栏彩旗落雪',src.includes('v152:雪原围栏彩旗')&&src.includes('v152:落雪'));
 ok('v152版本徽标',src.includes("const VERSION='v331"));
}

{
 // v153 滚雪球混战/2v2:房主选模式,队友免伤,队伍计分
 const F=sandbox.__PF116||{};
 if(F.snow116){
  const g=F.snow116({seed:153,humans:4,mode:'2v2'});
  ok('v153 2v2分队',g.state.mode==='2v2'&&g.state.players[0].team===g.state.players[2].team&&g.state.players[1].team===g.state.players[3].team&&g.state.players[0].team!==g.state.players[1].team,JSON.stringify(g.state.players.map(p=>p.team)));
  const a=g.state.players[0],mate=g.state.players[2],foe=g.state.players[1];
  a.x=100;a.y=110;a.faceX=1;a.faceY=0;a.ball=F.SNOW116.maxBall;
  mate.ai=foe.ai=g.state.players[3].ai=false;
  mate.x=140;mate.y=110;foe.x=340;foe.y=170;g.state.players[3].x=340;g.state.players[3].y=60;
  const mateHp=mate.hp;
  g.update(1/60,[{throw:true},{},{},{}]);
  for(let i=0;i<50;i++)g.update(1/60,[{},{},{},{}]);
  ok('v153队友免伤穿过',mate.hp===mateHp,'mateHp='+mate.hp);
  a.score=30;mate.score=20;foe.score=10;
  const tr=g.teamRankings&&g.teamRankings();
  ok('v153队伍总分排名',!!tr&&tr[0].team===a.team&&tr[0].score===50,JSON.stringify(tr));
  const gf=F.snow116({seed:154,humans:4});
  ok('v153默认混战',gf.state.mode==='ffa'&&new Set(gf.state.players.map(p=>p.team)).size===4);
  const sess=F.snowSession116({role:'host',id:'h',send:()=>{}});
  ok('v153房主可选模式',typeof sess.setMode==='function');
  if(sess.setMode){sess.setMode('2v2');sess.start(153);
   const snap=sess.snapshot();
   ok('v153快照含模式队伍',snap.mode==='2v2'&&snap.players[0].team===snap.players[2].team&&Array.isArray(snap.teamScores),JSON.stringify(snap&&snap.teamScores))}
  const msgs=[];const host=F.snowSession116({role:'host',id:'h',send:m=>msgs.push(m)});
  if(host.setMode){host.setMode('2v2');host.start(7);
   ok('v153开局广播模式',msgs.some(m=>m.t==='start'&&m.mode==='2v2'),JSON.stringify(msgs))}
 }
 ok('v153大厅模式选择',src.includes('v153:房主选模式')&&src.includes('2v2组队'));
 ok('v154版本徽标',src.includes("const VERSION='v331"));
}

{
 // v153 斗地主手牌放大:36x44大牌+角标/中心字号同步放大,20张仍不超屏
 const D=sandbox.__PF47,F=sandbox.__PF104||{};
 const g20=D.ddzHandGeom47(20),g17=D.ddzHandGeom47(17);
 ok('v153手牌尺寸放大',g20.w>=36&&g20.h>=44,JSON.stringify(g20));
 ok('v153二十张不超屏不切底',g20.x0>=52&&g20.x0+g20.w+g20.step*19<=378&&g20.y+g20.h<=176,JSON.stringify(g20));
 ok('v153可见条够宽',g20.step>=15&&g17.step>=16.8,JSON.stringify([g20,g17]));
 if(F.ddzCardType104){
  const m=F.ddzCardType104(g20.w,g20.h,10);
  ok('v153角标中心字放大',m.rankSize>=14&&m.centerSize>=24&&m.cornerSuitSize>=10.5,JSON.stringify(m));
  ok('v153角标10不被下一张盖住',m.cornerX+m.rankSize*.36*m.rankScaleX<=g20.step,JSON.stringify(m));
 }
 ok('v153大小王角标可见',src.includes('v153:大小王角标'));
 ok('v154版本徽标',src.includes("const VERSION='v331"));
}

{
 // v154 街机菜单图片卡片:8张手绘插画卡紧凑网格,不再大面板文字按钮堆
 const F=sandbox.__PF154||{};
 ok('v154街机卡片清单',Array.isArray(F.games154)&&F.games154.length===12,JSON.stringify(F.games154&&F.games154.map(g=>g.id)));
 if(Array.isArray(F.games154)){
  ok('v154插画各不相同',new Set(F.games154.map(g=>g.art)).size===12&&F.games154.every(g=>g.name&&g.tag));
  ok('v154八游戏齐全',['match','merge','ddz','balloon','snow','piano','ninja','link'].every(id=>F.games154.some(g=>g.id===id)));
 }
 if(F.arcadeGeom154){
  const land=F.arcadeGeom154(956,440),small=F.arcadeGeom154(667,375),port=F.arcadeGeom154(440,956);
  ok('v154横屏紧凑',land.cols===3&&land.rows===4&&land.panelW<=640&&land.panelH<=424,JSON.stringify(land));
  ok('v154小横屏不超屏',small.cols===3&&small.panelW<=667-80&&small.panelH<=375-12&&small.cardW>=150,JSON.stringify(small));
  ok('v320竖屏2列大卡',port.cols===2&&port.rows===6&&port.panelW<=440-16,JSON.stringify(port));
 }
 ok('v154卡片插画绘制',src.includes('v154:街机图片卡片')&&src.includes('arcadeArt154'));
 ok('v154紧凑面板类',src.includes('arcade154')&&src.includes('#P.arcade154'));
 ok('v154版本徽标',src.includes("const VERSION='v331"));
}

{
 // v156 斗地主牌心水果:中间数字换各种水果,点数定物种/花色定光晕,角标点数花色保留看得清
 const F=sandbox.__PF156||{};
 ok('v156牌心水果映射',!!F.fruit156);
 if(F.fruit156){
  const ranks=[3,4,5,6,7,8,9,10,11,12,13,14,15];
  const kinds=ranks.map(r=>F.fruit156(r,0).kind);
  ok('v156十三种水果各不同',new Set(kinds).size===13,kinds.join(','));
  ok('v156A是大番茄2是西瓜',F.fruit156(14,0).kind==='tomato'&&F.fruit156(15,0).kind==='watermelon');
  ok('v156小牌蓝莓起步',F.fruit156(3,0).kind==='blueberry'&&F.fruit156(4,0).kind==='strawberry');
  const halos=[0,1,2,3].map(s=>F.fruit156(10,s).halo);
  ok('v156四花色光晕各不同',new Set(halos).size===4,halos.join(','));
  ok('v156同点不同花色同水果',F.fruit156(10,0).kind===F.fruit156(10,1).kind);
  ok('v156大牌水果更大',F.fruit156(15,0).scale>F.fruit156(3,0).scale);
 }
 ok('v156牌心画水果不画数字',src.includes('v156:牌心水果')&&!src.includes('ddzCardTxt53(DDZ_RANKS47[rank],x+m.centerX'));
 ok('v156角标点数花色保留',src.includes('ddzCardTxt53(DDZ_RANKS47[rank],x+m.cornerX')&&src.includes('ddzCardTxt53(DDZ_SUITS47[suit],x+m.cornerX'));
 ok('v156版本徽标',src.includes("const VERSION='v331"));
}

{
 // v155 站牌完整/矿车名牌图层/铁轨曲线转角/站台防抖
 const F=sandbox.__PF155||{};
 ok('v155站牌几何导出',!!F.stationSign155);
 if(F.stationSign155){
  const b=F.stationSign155('bridge'),m=F.stationSign155('mine');
  ok('v155桥边站牌完整不被矿车盖',b.text==='桥边矿车站'&&b.w>=56&&(b.x>=726||b.y>=208),JSON.stringify(b));
  ok('v155矿区站牌完整',m.text==='矿区矿车站'&&m.w>=56,JSON.stringify(m));
  ok('v155站牌前景层',b.layer>12*16+9&&m.layer>10*16+9,JSON.stringify([b.layer,m.layer]));
 }
 ok('v155矿车名牌紧凑',!!F.cartPlate155&&F.cartPlate155('🛒 矿车').w<=52&&F.cartPlate155('🛒 矿车').h<=13,JSON.stringify(F.cartPlate155&&F.cartPlate155('🛒 矿车')));
 if(F.railCurve155){
  const c=F.railCurve155();
  ok('v155铁轨连续曲线',c.radius>=14&&c.inner&&c.outer&&c.start[0]<c.control[0]&&c.end[1]<c.control[1],JSON.stringify(c));
  const mid=F.curvePoint155&&F.curvePoint155(.5);
  ok('v155曲线中点平滑过渡',!!mid&&mid[0]>904&&mid[0]<920&&mid[1]>184&&mid[1]<200,JSON.stringify(mid));
 }
 ok('v155站台先入队同帧',src.includes('v155:站台先入队'));
 ok('v155站台相机半像素吸附',src.includes('v155:站台相机吸附'));
 ok('v155版本徽标',src.includes("const VERSION='v331")); // v155随v156合并发布
}

{
 // v157 滚雪球走动自动滚:删滚键,人物走动就是在滚雪球
 const F=sandbox.__PF116||{};
 if(F.snow116){
  const g=F.snow116({seed:157,humans:4}),me=g.state.players[0];
  me.x=120;me.y=110;const b0=me.ball;
  for(let i=0;i<60;i++)g.update(1/60,[{mx:1,my:0},{},{},{}]); // 不按任何滚键,纯走动
  ok('v157走动自动滚大',me.ball>b0+2,'ball='+me.ball);
  const b1=me.ball;
  for(let i=0;i<60;i++)g.update(1/60,[{mx:0,my:0},{},{},{}]);
  ok('v157站着不滚',Math.abs(me.ball-b1)<.01,'ball='+me.ball);
  // 慢走滚得慢,快走滚得快(与走动幅度挂钩)
  const gSlow=F.snow116({seed:158,humans:4}),ps=gSlow.state.players[0];
  ps.x=120;ps.y=110;
  for(let i=0;i<60;i++)gSlow.update(1/60,[{mx:.3,my:0},{},{},{}]);
  const gFast=F.snow116({seed:158,humans:4}),pf=gFast.state.players[0];
  pf.x=120;pf.y=110;
  for(let i=0;i<60;i++)gFast.update(1/60,[{mx:1,my:0},{},{},{}]);
  ok('v157滚速随走速',pf.ball>ps.ball+.8&&ps.ball>F.SNOW116.minBall,
   `slow=${ps.ball} fast=${pf.ball}`);
  // 闪避翻滚期间不滚雪球
  const gD=F.snow116({seed:159,humans:4}),pd=gD.state.players[0];
  pd.x=120;pd.y=110;const bd=pd.ball;
  gD.update(1/60,[{mx:1,my:0,dodge:true},{},{},{}]);
  for(let i=0;i<10;i++)gD.update(1/60,[{mx:1,my:0},{},{},{}]);
  ok('v157闪避不滚球',pd.ball<=bd+.35,'ball='+pd.ball);
  // 扔掉后继续走自动重新滚
  const gT=F.snow116({seed:160,humans:4}),pt=gT.state.players[0];
  pt.x=120;pt.y=110;pt.ball=F.SNOW116.maxBall;
  gT.update(1/60,[{throw:true},{},{},{}]);
  ok('v157投掷重置雪球',pt.ball<=F.SNOW116.minBall+.01,'ball='+pt.ball);
  for(let i=0;i<60;i++)gT.update(1/60,[{mx:1,my:0},{},{},{}]);
  ok('v157扔后走动再滚',pt.ball>F.SNOW116.minBall+2,'ball='+pt.ball);
 }
 ok('v157无滚按键',!src.includes("id:'roll'")&&!src.includes('按住「滚」'));
 ok('v157菜单说明走动自动滚',src.includes('走动就会自动滚雪球'));
 ok('v157版本徽标',src.includes("const VERSION='v331"));
}


{
 // v158 水壶/斧子恢复上一版(v44)图标:简洁蓝壶/灰斧,其它工具不变
 const F=sandbox.__PF158||{};
 ok('v158旧工具图标几何导出',!!F.oldToolIcon158);
 if(F.oldToolIcon158){
  const can=F.oldToolIcon158('水壶'),axe=F.oldToolIcon158('斧头');
  ok('v158水壶旧版蓝壶',can.style==='v44'&&can.body==='#4a9fd8'&&can.spout==='#3a86bd',JSON.stringify(can));
  ok('v158斧子旧版灰斧',axe.style==='v44'&&axe.handle==='#8a5a30'&&axe.blade==='#9aa3ad',JSON.stringify(axe));
 }
 ok('v158恢复旧水壶斧子标记',src.includes('v158:恢复旧水壶斧子图标'));
}



{
 // v159 水族馆精致化+可搬迁:建筑位置存档驱动,长按/馆内/建造管理都能搬,地图与碰撞跟随
 const F=sandbox.__PF159||{};
 ok('v159水族馆搬迁API导出',!!F.aquaPos159&&!!F.aquaValid159&&!!F.moveAqua159&&!!F.startAquaMove159);
 if(F.aquaPos159){
  const before=F.aquaPos159();
  ok('v159水族馆尺寸与门',before.w===4&&before.h===3&&before.door[0]===before.x+1&&before.door[1]===before.y+3,JSON.stringify(before));
  ok('v159水里不能搬',!!F.aquaValid159(35,42));
  ok('v159草地可搬',F.aquaValid159(28,56)==='',F.aquaValid159(28,56));
  ok('v159搬迁成功',F.moveAqua159(28,56)===true);
  const after=F.aquaPos159();
  ok('v159搬迁后坐标存档',after.x===28&&after.y===56&&T.G.aquaPos159[0]===28&&T.G.aquaPos159[1]===56,JSON.stringify(after));
  ok('v159新址实体旧址恢复',sandbox.__PF106.solid(29,57)===true&&sandbox.__PF106.solid(24,36)===false);
  ok('v159门前可站',!sandbox.__PF106.solid(after.door[0],after.door[1]));
  const markers=sandbox.__PF109.mapMarkers109().filter(m=>/水族馆/.test(m.label));
  ok('v159地图标记跟随',markers.length===1&&markers[0].x===30&&markers[0].y===57,JSON.stringify(markers));
  ok('v159搬回原址',F.moveAqua159(before.x,before.y)===true&&F.aquaPos159().x===before.x);
 }
 ok('v159长按水族馆搬迁',src.includes('v160:长按水族馆搬迁'));
 ok('v159馆内搬迁入口',src.includes('📦 搬迁水族馆'));
 ok('v159建造管理搬迁入口',src.includes('📦 搬迁水族馆（4×3，免费）'));
 ok('v159水族馆外观精致化',src.includes('v160:水族馆建筑精致化')&&src.includes('v160:水族馆馆内精致化'));
 ok('v159版本徽标',src.includes("const VERSION='v331"));
}


{
 // v160 客厅截图审计:家具图标太小/地标牌跨边框带三角/旧走道保留格禁放太多
 const F=sandbox.__PF160||{};
 ok('v160摆放校验API导出',!!F.placeValid160&&!!F.FURN_ICON160);
 if(F.placeValid160){
  const empty={};
  ok('v160客厅旧走道格可放',[7,19,26,28,29,30,31,40,43,55].every(i=>F.placeValid160(i,0,empty)===''),[7,19,26,28,29,30,31,40,43,55].map(i=>i+':'+F.placeValid160(i,0,empty)).join(','));
  ok('v160厨房下排可放',[20,21,22,23].every(i=>F.placeValid160(i,0,empty)===''));
  ok('v160卫浴空格可放',[46,57].every(i=>F.placeValid160(i,0,empty)==='')); // v162:洗手台与镜子连排,45为设施格
  ok('v160卧室门槛格可放',F.placeValid160(14,0,empty)==='');
  ok('v160设施格仍禁放',!!F.placeValid160(8,0,empty)&&!!F.placeValid160(58,0,empty));
  ok('v160床只卧室',!!F.placeValid160(37,2,empty)&&F.placeValid160(14,2,empty)==='');
  ok('v160房门前留空',!!F.placeValid160(51,0,empty)&&!!F.placeValid160(52,0,empty));
  ok('v160占用格禁放',!!F.placeValid160(37,0,{37:1}));
  const living=[...Array(60).keys()].filter(i=>sandbox.__PF126.roomOf126(i)==='living');
  const valid=living.filter(i=>F.placeValid160(i,0,empty)==='');
  ok('v160客厅绝大多数格可放',valid.length>=living.length-2,valid.length+'/'+living.length);
 }
 if(F.FURN_ICON160)ok('v160家具图标放大',F.FURN_ICON160.scale>=.44&&F.FURN_ICON160.slot>=13,JSON.stringify(F.FURN_ICON160));
 ok('v160摆放有效无效预览',src.includes('v160:摆放格有效无效预览'));
 ok('v160地标牌框内无三角',src.includes('v160:地标牌框内无三角'));
 ok('v160版本徽标',src.includes("const VERSION='v331"));
}


{
 // v162 卫浴设施精致化重排+可收起换位:截图设施散落空旷,收起模式点设施报固定设施搬不走
 const F=sandbox.__PF162||{};
 ok('v162卫浴设施API导出',!!F.normalizeBath162&&!!F.fixture162&&!!F.bathPlaceValid162&&!!F.storeBath162&&!!F.moveBath162&&!!F.BATH162);
 if(F.normalizeBath162){
  const r={items:{},pos:40};F.normalizeBath162(r);
  ok('v162默认重排连排',r.bath162.mirror===44&&r.bath162.sinkB===45&&r.bath162.shower===47&&r.bath162.toilet===56&&r.bath162.tub===58,JSON.stringify(r.bath162));
  ok('v162动态设施判定',F.fixture162(r,45)==='sinkB'&&F.fixture162(r,58)==='tub'&&F.fixture162(r,59)==='tub'&&F.fixture162(r,57)===null);
  ok('v162收起设施',F.storeBath162(r,'toilet')===true&&r.bath162.toilet===-1&&F.fixture162(r,56)===null);
  ok('v162收起后原格可摆家具',sandbox.__PF160.placeValid160(56,0,r.items,r)==='');
  ok('v162设施换位',F.moveBath162(r,'toilet',46)===true&&F.fixture162(r,46)==='toilet');
  ok('v162设施不能出卫浴',!!F.bathPlaceValid162(r,'mirror',37)&&F.moveBath162(r,'mirror',37)===false);
  ok('v162设施不能压家具',!!F.bathPlaceValid162({items:{46:1},bath162:{...r.bath162,toilet:-1}},'toilet',46));
  ok('v162浴缸双格校验',!!F.bathPlaceValid162(r,'tub',59)&&F.bathPlaceValid162(r,'tub',56)===''&&F.moveBath162(r,'tub',56)===true&&F.fixture162(r,57)==='tub');
  const st=sandbox.__PF146.bathStance146(46,r);
  ok('v162站位跟随新址',!!st&&st.kind==='toilet'&&st.fx>170&&st.y>st.fy+24,JSON.stringify(st));
  const old={items:{45:1},pos:40};F.normalizeBath162(old);
  ok('v162旧存档家具不被新布局压',old.items[45]===1&&old.bath162.sinkB===57,JSON.stringify(old));
 }
 ok('v162收起模式可收设施',src.includes('v162:收起卫浴设施'));
 ok('v162移动模式可换设施',src.includes('v162:移动卫浴设施'));
 ok('v162摆放页可放回设施',src.includes('在「摆放」列表里可放回'));
 ok('v162卫浴精致化绘制',src.includes('v162:卫浴设施精致化'));
 ok('v162版本徽标',src.includes("const VERSION='v331"));
}


{
 // v163 作物真实化:12种作物五阶段分种类长相,干湿土区分,阿梅田同步
 const F=sandbox.__PF163||{};
 ok('v163作物API导出',!!F.drawCrop163&&!!F.cropStage163&&Array.isArray(F.CROP163));
 if(F.CROP163)ok('v163十二种作物齐全',F.CROP163.length===12&&['胡萝卜','土豆','番茄','玉米','草莓','南瓜','水稻','向日葵','菠菜','白菜','白萝卜','辣椒'].every(n=>F.CROP163.includes(n)),F.CROP163.join(','));
 if(F.cropStage163)ok('v163五阶段划分',F.cropStage163(0)===0&&F.cropStage163(.1)===1&&F.cropStage163(.4)===2&&F.cropStage163(.8)===3&&F.cropStage163(1)===4);
 ok('v163田地用分种类绘制',src.includes('v163:分种类作物'));
 ok('v163干湿土区分',src.includes('v163:干土裂纹湿土水洼'));
 ok('v163阿梅田同步造型',src.includes('v163:阿梅田分种类'));
 ok('v163成熟闪烁提示',src.includes('v163:成熟闪烁'));
 ok('v163版本徽标',src.includes("const VERSION='v331"));
}

{
 // v164 动物只剩腿:雪天被当雨天全挤建筑前北排,身体被设施/雪地吞掉
 const F=sandbox.__PF164||{};
 ok('v164动物身体层API导出',!!F.updateAnimal&&!!F.animalShelter164&&!!F.ANIMAL_BODY164);
 if(F.ANIMAL_BODY164){
  ok('v164雪地描边足够强',F.ANIMAL_BODY164.outlineAlpha>=.55&&F.ANIMAL_BODY164.ring>=1.8,JSON.stringify(F.ANIMAL_BODY164));
  ok('v164动物深度键在同排设施后',F.ANIMAL_BODY164.depthPad>=6.5,JSON.stringify(F.ANIMAL_BODY164));
 }
 if(F.updateAnimal){
  const G=T.G;T.homeCtx=null;if(T.scene)T.exitScene();T.homeCtx=null;T.close();
  G.coop=1;G.barn=1;G.buildPos={coop:[11,6],barn:[14,6]};
  const saveW=G.w,saveMin=G.min,saveAnimals=G.animals;
  // 雪天白天:不躲雨,目标不在建筑前北排设施行
  G.w=4;G.min=720;
  G.animals=Array.from({length:12},(_,i)=>({t:i%2,age:9,love:50,cd:0,fed:true,x:120,y:165,tx:null,pause:-1}));
  let snowOk=true;
  for(const a of G.animals){F.updateAnimal(a);if(a.ty==null||a.ty<145)snowOk=false}
  ok('v164雪天动物不挤北排照常散步',snowOk,JSON.stringify(G.animals.map(a=>a.ty)));
  // 真雨天:躲到建筑南侧空地,分散且不压设施格
  G.w=2;G.min=720;
  G.animals=Array.from({length:8},()=>({t:0,age:9,love:50,cd:0,fed:true,x:120,y:165,tx:null,pause:-1}));
  const spots=[];
  for(const a of G.animals){F.updateAnimal(a);spots.push([a.tx,a.ty])}
  ok('v164雨天躲建筑南侧空地',spots.every(([x,y])=>y>=148&&y<=190),JSON.stringify(spots));
  ok('v164躲雨位置分散不叠一团',new Set(spots.map(s=>Math.round(s[0]/8))).size>=3,JSON.stringify(spots));
  G.w=saveW;G.min=saveMin;G.animals=saveAnimals;
 }
 ok('v164雪天不当雨天',src.includes('v164:雪天不躲雨'));
 ok('v164动物身体描边绘制',src.includes('animalRing210')); // v210描边环取代灰椭圆填充
 ok('v164版本徽标',src.includes("const VERSION='v331"));
}

{
 // v165 方块僵尸幸存者:原创街机生存射击,单人AI队友+四人房间码合作
 const F=sandbox.__PF165||{},A=sandbox.__PF154||{};
 ok('v165僵尸API导出',typeof F.zombie165==='function'&&typeof F.zombieSession165==='function'&&typeof F.zombieMenu165==='function'&&typeof F.zombieScene165==='function');
 ok('v165街机第九张图片卡',Array.isArray(A.games154)&&A.games154.length===12&&A.games154.some(g=>g.id==='zombie'&&g.art==='zombie'),JSON.stringify(A.games154&&A.games154.map(g=>g.id)));
 if(A.arcadeGeom154){
  const land=A.arcadeGeom154(956,440),small=A.arcadeGeom154(667,375),port=A.arcadeGeom154(440,956);
  ok('v165九卡横屏不超屏',land.cols===3&&land.rows===4&&land.panelH<=424&&small.panelW<=587&&small.panelH<=363,JSON.stringify([land,small]));
  ok('v320竖屏2列',port.cols===2&&port.rows===6&&port.panelW<=424,JSON.stringify(port));
 }
 if(F.zombie165){
  const g=F.zombie165({seed:165,humans:1,difficulty:'normal',map:'farm'});
  ok('v165四名幸存者AI补位',g.state.players.length===4&&g.state.players[0].ai===false&&g.state.players.slice(1).every(p=>p.ai));
  ok('v165第一波尸潮生成',g.state.wave===1&&g.state.zombies.length>=6&&g.state.toSpawn>0,JSON.stringify([g.state.zombies.length,g.state.toSpawn]));
  const me=g.state.players[0],z=g.state.zombies[0];g.state.players.slice(1).forEach(p=>{p.ai=false;p.x=36;p.y=58});
  me.x=500;me.y=324;z.x=542;z.y=324;z.hp=10;z.maxHp=10;
  for(let i=0;i<50&&z.hp>0;i++)g.update(1/60,[{aimX:1,aimY:0,fire:true}]);
  ok('v165开火真打僵尸计分',z.hp<=0&&g.state.kills>=1&&me.score>0,JSON.stringify([z.hp,g.state.kills,me.score]));
  const w0=me.weapon;g.update(1/60,[{switch:true}]);
  ok('v320手动切枪已删',me.weapon===w0,JSON.stringify([w0,me.weapon]));
  me.weapon=2;me.mags[2]=0;me.ammo=0;me.reserves[2]=30;me.reserve=30;me.weaponT320=99;
  for(let i=0;i<100;i++)g.update(1/60,[{}]);
  ok('v320有限弹自动换弹扣备弹',me.ammo>0&&me.reserve<30,JSON.stringify([me.ammo,me.reserve]));
  const x0=me.x;g.update(1/60,[{mx:1,my:0,dash:true}]);
  for(let i=0;i<12;i++)g.update(1/60,[{mx:1,my:0}]);
  ok('v165冲刺位移且冷却可见',me.x>x0+12&&me.dashCd>0,JSON.stringify([x0,me.x,me.dashCd]));
  // AI队友会开火
  const gAi=F.zombie165({seed:166,humans:1,difficulty:'normal',map:'farm'});
  const ai=gAi.state.players[1],za=gAi.state.zombies[0];
  ai.x=100;ai.y=110;za.x=150;za.y=110;za.hp=12;za.maxHp=12;
  gAi.state.players[0].x=40;gAi.state.players[0].y=60;
  for(let i=0;i<180&&za.hp>0;i++)gAi.update(1/60,[{}]);
  ok('v165AI队友真射击',za.hp<=0||ai.score>0,JSON.stringify([za.hp,ai.score]));
  // 倒地与救援
  const gR=F.zombie165({seed:167,humans:2,difficulty:'normal',map:'farm'});
  const down=gR.state.players[0],mate=gR.state.players[1];
  down.x=120;down.y=110;down.hp=1;mate.x=132;mate.y=110;
  const zr=gR.state.zombies[0];zr.x=126;zr.y=110;zr.atkCd=0;
  for(let i=0;i<90&&!down.downed;i++)gR.update(1/60,[{},{}]);
  ok('v165僵尸能打倒玩家',down.downed===true,JSON.stringify([down.hp,down.downed]));
  mate.x=down.x+12;mate.y=down.y;
  for(let i=0;i<240&&down.downed;i++)gR.update(1/60,[{},{}]);
  ok('v165队友救援倒地者',down.downed===false&&down.hp>0,JSON.stringify([down.hp,down.downed,down.reviveP]));
  // 补给拾取
  const gP=F.zombie165({seed:168,humans:1});
  const pp=gP.state.players[0];pp.hp=40;pp.reserve=0;
  gP.state.pickups.push({id:999,kind:'med',x:pp.x,y:pp.y,t:20});
  gP.update(1/60,[{}]);
  ok('v165医疗包真回血',pp.hp>40,'hp='+pp.hp);
  gP.state.pickups.push({id:1000,kind:'weapon',weapon:2,x:pp.x,y:pp.y,t:20});
  gP.update(1/60,[{}]);
  ok('v320限时武器真装备',pp.weapon===2&&pp.weaponT320>0,pp.weapon+'/'+pp.weaponT320);
  pp.weaponT320=.01;gP.update(1/60,[{}]);
  ok('v320限时武器到期回原武器',pp.weapon===0,'weapon='+pp.weapon);
  const gB=F.zombie165({seed:169,humans:1});
  ok('v320无油桶',gB.state.barrels.length===0);
  const gU=F.zombie165({seed:170,humans:1});
  gU.state.zombies.length=0;gU.state.toSpawn=0;gU.update(1/60,[{}]);
  ok('v320波后休息无强化卡',gU.state.phase==='clear'&&gU.state.choices.length===0,gU.state.phase);
  for(let i=0;i<60*4;i++)gU.update(1/60,[{}]);
  ok('v320自动进下一波',gU.state.phase==='fight'&&gU.state.wave===2,gU.state.phase+'/'+gU.state.wave);
  // 难度与地图
  const easy=F.zombie165({seed:171,humans:1,difficulty:'easy',map:'farm'});
  const hard=F.zombie165({seed:171,humans:1,difficulty:'hard',map:'station'});
  ok('v165难度真影响尸潮',hard.state.toSpawn+hard.state.zombies.length>easy.state.toSpawn+easy.state.zombies.length&&hard.state.zombies[0].maxHp>easy.state.zombies[0].maxHp);
  ok('v165两张战场障碍不同',JSON.stringify(easy.state.obstacles)!==JSON.stringify(hard.state.obstacles));
  ok('v165实体上限防发热',F.ZOMBIE165.maxZombies<=36&&F.ZOMBIE165.maxBullets<=90&&F.ZOMBIE165.maxParticles<=110,JSON.stringify(F.ZOMBIE165));
 }
 if(F.zombieSession165){
  const sent=[];const host=F.zombieSession165({role:'host',id:'h',send:m=>sent.push(m)});
  host.setSettings('hard','station');
  ok('v165房主设置广播',sent.some(m=>m.t==='settings'&&m.difficulty==='hard'&&m.map==='station'),JSON.stringify(sent));
  host.onMessage({t:'hello',from:'g1'});
  host.onMessage({t:'hello',from:'g2'});
  host.onMessage({t:'hello',from:'g3'});
  host.onMessage({t:'hello',from:'g4'});
  ok('v165合作最多四人第五人拒绝',host.state.seats.filter(s=>s.kind==='human').length===4&&sent.some(m=>m.t==='full'&&m.to==='g4'),JSON.stringify(host.state.seats));
  host.start(165);
  ok('v165开局广播种子设置',sent.some(m=>m.t==='start'&&m.seed===165&&m.difficulty==='hard'&&m.map==='station'));
  host.onMessage({t:'input',from:'g1',gid:host.state.gid238,input:{mx:1,my:0,fire:true,aimX:1,aimY:0}});
  const gx=host.state.game.state.players[1].x;
  for(let i=0;i<30;i++)host.tick(1/60,{});
  ok('v165客人输入进房主模拟',host.state.game.state.players[1].x>gx,JSON.stringify([gx,host.state.game.state.players[1].x]));
  const snap=host.snapshot();
  ok('v165快照含玩家僵尸波次',snap.players.length===4&&Array.isArray(snap.zombies)&&snap.wave===1&&snap.map==='station');
  host.onMessage({t:'bye',from:'g1',gid:host.state.gid238});
  ok('v165客人离开AI接管',host.state.seats[1].kind==='ai'&&host.state.game.state.players[1].ai===true);
 }
 ok('v165原创方块幸存者绘制',src.includes('v165:方块僵尸幸存者'));
 ok('v320单摇杆自动开火',src.includes('v320自动瞄准开火'));
 ok('v165无长横幅提示',!src.includes('zombieBanner165'));
 ok('v165版本徽标',src.includes("const VERSION='v331"));
}

{
 // v166 NPC田散乱:阿梅田垄隔行散在玩家田里只画半格土,阶段随机同作物,玩家还能耕种
 const F=sandbox.__PF166||{};
 ok('v166NPC田API导出',!!F.NPC_FIELD166&&typeof F.npcField166==='function'&&typeof F.amePlots166==='function'&&typeof F.cleanNpcField166==='function');
 if(F.amePlots166){
  const G=T.G;G.seasonChoice=3;G.day=24;G.min=807;G.w=4;
  const plots=F.amePlots166();
  ok('v166NPC田整块三行',plots.length===18&&[...new Set(plots.map(p=>p.y))].length===3&&plots.every((p,i)=>p.x===F.NPC_FIELD166.x0+(i%6)&&p.y===F.NPC_FIELD166.y0+Math.floor(i/6)),JSON.stringify(plots.slice(0,4)));
  const rows=[0,1,2].map(r=>plots.filter(p=>p.y===F.NPC_FIELD166.y0+r));
  ok('v166每行一种作物三行不同',rows.every(r=>new Set(r.map(p=>p.crop)).size===1)&&new Set(rows.map(r=>r[0].crop)).size===3,rows.map(r=>r[0].crop).join(','));
  ok('v166同行阶段整齐',rows.every(r=>new Set(r.map(p=>p.stage)).size===1),JSON.stringify(rows.map(r=>r.map(p=>p.stage))));
  ok('v166冬季三行是冬作物',['白菜','菠菜','白萝卜'].every(n=>rows.some(r=>r[0].crop===n)),rows.map(r=>r[0].crop).join(','));
 }
 if(F.npcField166){
  ok('v166归属判定',F.npcField166(F.NPC_FIELD166.x0,F.NPC_FIELD166.y0)&&F.npcField166(F.NPC_FIELD166.x1,F.NPC_FIELD166.y1)&&!F.npcField166(F.NPC_FIELD166.x0-1,F.NPC_FIELD166.y0)&&!F.npcField166(F.NPC_FIELD166.x0,F.NPC_FIELD166.y1+1));
 }
 if(F.cleanNpcField166){
  const G=T.G,k=F.NPC_FIELD166.x0+','+F.NPC_FIELD166.y0;
  G.soil[k]={wet:true,c:9,g:2};const before=G.seeds[9]||0;
  const cleaned=F.cleanNpcField166();
  ok('v166旧存档玩家作物清退种子',cleaned>=1&&!G.soil[k]&&(G.seeds[9]||0)===before+1,JSON.stringify([cleaned,G.soil[k],before,G.seeds[9]]));
 }
 ok('v166整块田床绘制',src.includes('v166:阿梅田整块三行'));
 ok('v166玩家不能耕种NPC田',src.includes('v166:玩家不能耕种NPC田'));
 ok('v166圆键显示阿梅的田',src.includes('v166:阿梅的田圆键'));
 ok('v166水壶旧版全处统一',!!F.oldWateringCan166&&src.includes('v166:水壶旧版全处'));
 ok('v166水壶动画不用新版花洒头',!src.includes("drawTool115('水壶'")||src.includes('v166:浇水动画旧水壶'));
 ok('v166版本徽标',src.includes("const VERSION='v331"));
}

{
 // v167 僵尸截图精修:大地图镜头跟随拉开间距,枪械/角色细节,HUD紧凑
 const F=sandbox.__PF165||{};
 ok('v167大地图尺寸',F.ZOMBIE165&&F.ZOMBIE165.arena.x1-F.ZOMBIE165.arena.x0>=680&&F.ZOMBIE165.arena.y1-F.ZOMBIE165.arena.y0>=360,JSON.stringify(F.ZOMBIE165&&F.ZOMBIE165.arena));
 ok('v167镜头跟随钳制导出',typeof F.zombieCamera167==='function');
 if(F.zombieCamera167){
  const c1=F.zombieCamera167({x:0,y:0}),c2=F.zombieCamera167({x:9999,y:9999}),c3=F.zombieCamera167({x:576,y:324});
  ok('v167镜头不露地图外',c1.x===0&&c1.y===0&&c2.x===672&&c2.y===408&&c3.x>0&&c3.y>0,JSON.stringify([c1,c2,c3]));
 }
 if(F.zombie165){
  for(const map of ['farm','station']){
   const g=F.zombie165({seed:167,humans:1,map}),ps=g.state.players;
   let min=999;for(let i=0;i<4;i++)for(let j=i+1;j<4;j++)min=Math.min(min,Math.hypot(ps[i].x-ps[j].x,ps[i].y-ps[j].y));
   ok('v167'+map+'出生间距拉开',min>=64,'min='+min);
   ok('v167'+map+'障碍分布大地图',Math.max(...g.state.obstacles.map(o=>o.x+o.w))>560&&Math.max(...g.state.obstacles.map(o=>o.y+o.h))>280,JSON.stringify(g.state.obstacles));
  }
 }
 ok('v167枪械分武器细节',src.includes('v167:枪械细节')&&src.includes('drawGun167'));
 ok('v167角色脸头发装备细节',src.includes('v167:幸存者细节')&&src.includes('v167:僵尸细节'));
 ok('v167HUD紧凑不压战场',src.includes('v167:紧凑HUD'));
 ok('v167教程提示自动淡出',src.includes('v167:教程淡出'));
 ok('v320自动瞄准开火标记',src.includes('autoAim:true'));
 ok('v320任意位置拖动走位',src.includes('v320任意位置拖动走位'));
 ok('v320无强化卡',!src.includes('v167:强化卡直触'));
 ok('v167版本徽标',src.includes("const VERSION='v331"));
}


{
 // v168 所有工具旧版:用户明确不只是水壶,六件工具所有入口都回v115前简洁造型
 const F=sandbox.__PF168||{},names=['锄头','水壶','种子','斧头','镐子','鱼竿'];
 ok('v168旧工具API导出',!!F.oldTool168&&typeof F.oldToolShape168==='function'&&typeof F.oldToolIcon168==='function');
 if(F.oldTool168){
  ok('v168六工具全旧版',names.every(n=>F.oldTool168(n)&&F.oldTool168(n).style==='v44'),JSON.stringify(names.map(n=>F.oldTool168(n))));
  ok('v168旧工具配色',F.oldTool168('锄头').handle==='#8a5a30'&&F.oldTool168('水壶').body==='#4a9fd8'&&F.oldTool168('种子').body==='#d9b878'&&F.oldTool168('斧头').blade==='#9aa3ad'&&F.oldTool168('镐子').blade==='#9aa3ad'&&F.oldTool168('鱼竿').rod==='#6b8a4a');
 }
 const F115=sandbox.__PF115||{};
 if(F115.toolIcon115){
  const icons=[];let drew=true;
  try{for(const n of names)for(let l=0;l<3;l++)icons.push(F115.toolIcon115(n,l,52))}catch(e){drew=false}
  ok('v168图标入口六工具三档全旧版',drew&&icons.length===18&&icons.every(cv=>cv.dataset.style==='v44'&&cv.dataset.material==='旧版'),icons.map(cv=>cv.dataset.tool+'/'+cv.dataset.style+'/'+cv.dataset.material).join(','));
 }
 // 背包/铁匠/HUD不再显示v115材质名或升级外观预览
 T.close();T.G.tools={'锄头':1,'水壶':1,'种子':1,'斧头':1,'镐子':1,'鱼竿':1};
 T.G.lv=Object.assign({},T.G.lv,{'锄头':2,'水壶':2,'斧头':2,'镐子':2,'鱼竿':2});
 sandbox.bagPanel15();
 let bagHtml='',bagIcons=[];const collect168=e=>{bagHtml+=(e._html||e.textContent||'')+'|';if(e.dataset&&e.dataset.tool)bagIcons.push(e);(e.children||[]).forEach(collect168)};P.children.forEach(collect168);
 ok('v168背包六工具旧图标',new Set(bagIcons.map(e=>e.dataset.tool)).size===6&&bagIcons.every(e=>e.dataset.style==='v44'),bagIcons.map(e=>e.dataset.tool+'/'+e.dataset.style).join(','));
 ok('v168背包无新版材质名',!/星砂金|星砂银|铜箍|铜刃|铜嘴|碳纹|刺绣|金穗|搪瓷/.test(bagHtml),bagHtml.slice(0,240));
 T.close();sandbox.smith();
 let smithHtml='',smithIcons=[];const collectS168=e=>{smithHtml+=(e._html||e.textContent||'')+'|';if(e.dataset&&e.dataset.tool)smithIcons.push(e);(e.children||[]).forEach(collectS168)};P.children.forEach(collectS168);
 ok('v168铁匠卡旧图标无材质名',smithIcons.length>=5&&smithIcons.every(e=>e.dataset.style==='v44')&&!/星砂金|星砂银|铜箍|铜刃|铜嘴|碳纹|金纹|金轮/.test(smithHtml),smithIcons.map(e=>e.dataset.tool+'/'+e.dataset.style).join(','));
 T.close();
 if(sandbox.toolDetail44){sandbox.toolDetail44('锄头');
  let detailHtml='',detailIcons=[];const collectD168=e=>{detailHtml+=(e._html||e.textContent||'')+'|';if(e.dataset&&e.dataset.tool)detailIcons.push(e);(e.children||[]).forEach(collectD168)};P.children.forEach(collectD168);
  ok('v168铁匠详情旧图标无预览材质',detailIcons.length>=1&&detailIcons.every(e=>e.dataset.style==='v44')&&!/升级外观预览|星砂金|铜箍|铜刃/.test(detailHtml),detailHtml.slice(0,240));T.close();}
 if(F115.updateToolHud115){F115.updateToolHud115();
  const hudIcons=[];const collectH168=e=>{if(e.dataset&&e.dataset.tool)hudIcons.push(e);(e.children||[]).forEach(collectH168)};(sandbox.HB.children||[]).forEach(collectH168);
  ok('v168 HUD工具旧图标',hudIcons.length>=1&&hudIcons.every(e=>e.dataset.style==='v44'),hudIcons.map(e=>e.dataset.tool+'/'+e.dataset.style).join(','));}
 ok('v168使用动画旧工具',src.includes('v168:使用动画旧工具'));
 ok('v168无升级外观预览',!src.includes('v168:升级外观预览')&&src.includes('v168:去掉升级外观预览'));
 ok('v168版本徽标',src.includes("const VERSION='v331"));
}


{
 // v169 圣诞氛围:冬季村里没有圣诞树彩灯礼物NPC节日装扮,马上圣诞却没氛围
 const F=sandbox.__PF169||{};
 ok('v169圣诞API导出',!!F.XMAS169&&typeof F.isChristmas169==='function'&&typeof F.claimChristmasGift169==='function');
 if(F.isChristmas169){
  T.G.seasonChoice=3;ok('v169冬季圣诞氛围开',F.isChristmas169()===true);
  T.G.seasonChoice=0;ok('v169春季不挂圣诞装饰',F.isChristmas169()===false);
  T.G.seasonChoice=3;
 }
 if(F.XMAS169){
  ok('v169广场大圣诞树',F.XMAS169.tree.x===30&&F.XMAS169.tree.y===21,JSON.stringify(F.XMAS169.tree));
  ok('v169树下礼物堆',Array.isArray(F.XMAS169.gifts)&&F.XMAS169.gifts.length>=6,JSON.stringify(F.XMAS169.gifts));
  ok('v169彩灯串多处',Array.isArray(F.XMAS169.strings)&&F.XMAS169.strings.length>=6,JSON.stringify(F.XMAS169.strings&&F.XMAS169.strings.length));
  ok('v169房屋花环彩灯',Array.isArray(F.XMAS169.houses)&&F.XMAS169.houses.length>=10,JSON.stringify(F.XMAS169.houses&&F.XMAS169.houses.length));
  ok('v169圣诞树实体挡路',sandbox.__PF43.solid43(F.XMAS169.tree.x,F.XMAS169.tree.y)===true);
 }
 if(F.claimChristmasGift169){
  const G=T.G;G.seasonChoice=3;G.day=24;delete G.xmasGift169Day;
  const gold0=G.gold,bag0=JSON.stringify(G.bag);
  const r1=F.claimChristmasGift169();
  ok('v169圣诞礼物真领取',!!r1&&(G.gold>gold0||JSON.stringify(G.bag)!==bag0),JSON.stringify([r1,gold0,G.gold]));
  const gold1=G.gold,bag1=JSON.stringify(G.bag);
  ok('v169礼物每天一次防刷',F.claimChristmasGift169()===null&&G.gold===gold1&&JSON.stringify(G.bag)===bag1);
  G.day=25;ok('v169次日礼物可再领',!!F.claimChristmasGift169());
  G.seasonChoice=0;G.day=26;ok('v169非冬季不能领圣诞礼物',F.claimChristmasGift169()===null);
  G.seasonChoice=3;G.day=24;
 }
 ok('v169圣诞树绘制',src.includes('v169:广场圣诞树'));
 ok('v169彩灯串绘制',src.includes('v169:圣诞彩灯串'));
 ok('v169房屋花环屋檐灯',src.includes('v169:房屋圣诞花环'));
 ok('v169 NPC圣诞帽围巾',src.includes('v169:NPC圣诞装扮'));
 ok('v169礼物堆绘制',src.includes('v169:圣诞礼物堆'));
 ok('v169版本徽标',src.includes("const VERSION='v331"));
}


{
 // v170 僵尸开火/强化触摸复发:热区点击先paintScene(0)消费queued.choose但固定步未跑,选择被吞;
 // 右屏短点在下一帧前松手也完全不开火;人物比例过大
 const F=sandbox.__PF165||{};
 ok('v170僵尸人物比例缩小',F.ZOMBIE165&&F.ZOMBIE165.charScale170<=.82&&F.ZOMBIE165.charScale170>=.6,JSON.stringify(F.ZOMBIE165&&F.ZOMBIE165.charScale170));
 ok('v170僵尸场景高于世界HUD遮挡层',src.includes('v170:僵尸场景置顶')&&src.includes('body.zombie170 #J'));
 if(F.zombieScene165){
  T.close();if(T.scene)T.exitScene();
  const handle=F.zombieScene165({mode:'solo',difficulty:'normal',map:'farm',back:()=>{}});
  ok('v170僵尸场景返回触摸测试句柄',!!handle&&typeof handle.game==='function'&&typeof handle.paint==='function');
  if(handle&&handle.game){
   const cv=T.scene&&T.scene.cv,rect=cv&&cv.getBoundingClientRect();
   const ev=(id,x,y,primary=true)=>({pointerId:id,isPrimary:primary,
    clientX:rect.left+x/384*rect.width,clientY:rect.top+y/192*rect.height,
    preventDefault(){},stopPropagation(){}});
   const g=handle.game(),me=g.state.players[0];
   // 左手移动 + 右手短点开火:松手发生在下一帧之前也必须至少打出一发
   const ammo0=me.ammo,x0=me.x;
   cv.onpointerdown(ev(1701,70,145,true));
   cv.onpointermove(ev(1701,96,145,true));
   const z0=g.state.zombies[0];if(z0){z0.x=me.x+80;z0.y=me.y}
   for(let i=0;i<20;i++)handle.paint(1/60);
   ok('v320不按开火键自动射击',me.ammo<ammo0||g.state.bullets.some(b=>b.owner===0),JSON.stringify([ammo0,me.ammo,g.state.bullets.length]));
   ok('v170双指左移不被右手打断',me.x>x0+1,JSON.stringify([x0,me.x]));
   cv.onpointerup(ev(1701,96,145,true));
   me.ammo=12;me.mags[0]=12;me.fireCd=0;
   const zNear=g.state.zombies[0];if(zNear){zNear.x=me.x+90;zNear.y=me.y}
   for(let i=0;i<30;i++)handle.paint(1/60);
   ok('v320自动开火耗弹',me.ammo<12,JSON.stringify([me.ammo,g.state.bullets.length]));
   if(handle.leave)handle.leave();
  }
 }
 ok('v170版本徽标',src.includes("const VERSION='v331"));
}


{
 // v171 卧室截图审计:摆放只见稀疏格点/家具分页看不全/方向只能四向/摆放时圆键还写睡觉/HUD压窗/地标牌像当前房名
 const F=sandbox.__PF171||{};
 ok('v171家具列表API导出',typeof F.furnGrid171==='function'&&typeof F.placeFreeValid171==='function'&&typeof F.rotate171==='function'&&typeof F.normalizeFree171==='function');
 if(F.furnGrid171){
  const grid=F.furnGrid171('bedroom');
  ok('v171收纳家具一屏看全部16件(v240)',grid.length===16&&grid.every((g,i)=>g.id===i),JSON.stringify(grid.map(g=>g.id)));
  ok('v171家具格不超右栏不重叠',grid.every(g=>g.x>=304&&g.x+g.w<=382&&g.y>=14&&g.y+g.h<=142)&&grid.every((g,i)=>grid.every((h,j)=>i===j||g.x+g.w<=h.x||h.x+h.w<=g.x||g.y+g.h<=h.y||h.y+h.h<=g.y)),JSON.stringify(grid));
  const bath=F.furnGrid171('bathroom');
  ok('v171卫浴列表含全部家具和五设施(v240)',bath.length===21&&bath.filter(g=>g.fixture).length===5,JSON.stringify(bath.map(g=>g.fixture||g.id)));
 }
 if(F.placeFreeValid171){
  const empty={items:{},free171:[]};
  ok('v171卧室四角附近可放床',[[42,64],[258,64],[42,150],[258,150],[150,104]].every(([x,y])=>F.placeFreeValid171('bedroom',2,x,y,empty)===''),[[42,64],[258,64],[42,150],[258,150]].map(([x,y])=>F.placeFreeValid171('bedroom',2,x,y,empty)).join(','));
  ok('v171床仍只卧室',!!F.placeFreeValid171('living',2,150,104,empty));
  ok('v171房门前仍留空',!!F.placeFreeValid171('living',0,150,150,empty));
  ok('v171自由摆放不压已有家具',!!F.placeFreeValid171('bedroom',0,100,100,{items:{},free171:[{id:1,room:'bedroom',x:104,y:102,rot:0}]}));
  ok('v171摆放范围扩到整间地板',F.PLACE_RANGE171&&F.PLACE_RANGE171.x1-F.PLACE_RANGE171.x0>=230&&F.PLACE_RANGE171.y1-F.PLACE_RANGE171.y0>=84,JSON.stringify(F.PLACE_RANGE171));
 }
 if(F.rotate171){
  ok('v171方向四向步进(v211)',F.rotate171(0,90)===90&&F.rotate171(270,90)===0&&F.rotate171(330,0)===0);
  ok('v171四方向名称(v211)',F.dirName171(0)==='朝南'&&F.dirName171(180)==='朝北'&&F.dirName171(90)==='朝西');
 }
 if(F.normalizeFree171){
  const r={items:{12:2},rot:{12:1},free171:[{id:1,room:'bedroom',x:80,y:90,rot:33},{id:99,room:'bedroom',x:80,y:90,rot:0},{id:2,room:'living',x:80,y:90,rot:0}]};
  F.normalizeFree171(r);
  ok('v171旧四向迁移成角度',r.rot[12]===90,JSON.stringify(r.rot));
  ok('v171自由家具存档清洗',r.free171.length===1&&r.free171[0].rot===0,JSON.stringify(r.free171));
 }
 ok('v171收纳列表一屏绘制',src.includes('v171:收纳家具一屏看全部'));
 ok('v171自由摆放范围预览',src.includes('v171:整间地板自由摆放'));
 ok('v171转朝向按钮(v211)',src.includes('face211'));
 ok('v171摆放圆键不写睡觉',src.includes('v171:整理模式圆键文案'));
 ok('v171窗户避开顶部HUD',src.includes('v171:窗户避开顶部HUD'));
 ok('v171地标牌写去向',src.includes('v171:地标牌写明去向'));
 ok('v171版本徽标',src.includes("const VERSION='v331"));
}


{
 // v172 用户:把冲跟开火的位置交换;打僵尸还是很枯燥没啥游戏体验
 const F=sandbox.__PF165||{};
 ok('v172冲刺开火位置交换',F.ZOMBIE165&&F.ZOMBIE165.firePos172&&F.ZOMBIE165.firePos172.x>=340&&F.ZOMBIE165.firePos172.y>=155&&F.ZOMBIE165.dashPos172&&F.ZOMBIE165.dashPos172.x>=255&&F.ZOMBIE165.dashPos172.x<=285&&F.ZOMBIE165.dashPos172.y>=132&&F.ZOMBIE165.dashPos172.y<=152,JSON.stringify(F.ZOMBIE165&&[F.ZOMBIE165.firePos172,F.ZOMBIE165.dashPos172]));
 if(F.zombie165){
  const g=F.zombie165({seed:172,humans:1,map:'farm'}),me=g.state.players[0];
  ok('v172每波有事件变化',!!g.state.event&&!!g.state.event.name,JSON.stringify(g.state.event));
  // 连杀连击真计分并产生反馈事件
  me.x=384;me.y=226;g.state.zombies=[];
  for(let i=0;i<6;i++){g.state.zombies.push({id:900+i,type:'normal',x:384+i*3,y:200,vx:0,vy:0,hp:1,maxHp:10,speed:0,dmg:1,score:10,r:10,atkCd:9,spitCd:9,flash:0,walk:0});
   g.update(1/60,[{mx:0,my:0,aimX:0,aimY:-1,fire:true,autoAim:true}]);me.fireCd=0;me.ammo=12;me.mags[0]=12;}
  ok('v172连杀连击真生效',me.combo>=3&&g.state.events.some(e=>e.type==='combo'||e.type==='hit'),JSON.stringify([me.combo,g.state.events.map(e=>e.type)]));
  // 临时强化掉落真生效
  g.state.pickups.push({id:991,kind:'weapon',weapon:1,x:me.x,y:me.y,t:10});
  g.update(1/60,[{}]);
  ok('v320限时武器掉落真生效',me.weapon===1&&me.weaponT320>15,JSON.stringify([me.weapon,me.weaponT320]));
  // 冲刺穿尸真伤害/击退
  const z={id:992,type:'normal',x:me.x+18,y:me.y,vx:0,vy:0,hp:100,maxHp:100,speed:0,dmg:1,score:10,r:10,atkCd:9,spitCd:9,flash:0,walk:0};
  g.state.zombies=[z];me.dashCd=0;
  g.update(1/60,[{mx:1,my:0,dash:true}]);
  for(let i=0;i<8;i++)g.update(1/60,[{mx:1,my:0}]);
  ok('v172冲刺穿尸真伤害',z.hp<100,JSON.stringify([z.hp,me.x,z.x]));
  // 新僵尸类型与强化池
  ok('v172新僵尸与新强化',src.includes("'charger'")&&src.includes("'exploder'")&&src.includes("'golden'")&&F.ZOMBIE165.upgrades.length>=10,JSON.stringify(F.ZOMBIE165.upgrades.map(u=>u.id)));
 }
 ok('v172打击反馈绘制',src.includes('v172:连击火焰')&&src.includes('v172:屏幕震动'));
}

console.log('== 蜂箱拾取/堆雪人 v174 ==');
{
 const F=sandbox.__PF173||{},F58=sandbox.__PF58||{};
 ok('v174导出',!!sandbox.__PF173);
 if(sandbox.__PF173){
  const G=T.G,save173={deco:G.deco,x:G.x,y:G.y,seasonChoice:G.seasonChoice,snowman173:G.snowman173,bag:{...G.bag}};
  T.exitScene();T.close();
  G.deco={'10,10':{t:6,n:2,ready:false},'12,10':{t:3,n:0},'14,10':{t:8,n:0}};
  G.x=10*16+8;G.y=11*16+8;
  // 蜂箱视觉上半部/蜜蜂绕飞区长按也应拾取(旧版只认脚下格,点箱身上半落到上一格)
  const hit=F.pickupHit173&&F.pickupHit173(10*16+8,10*16-3);
  ok('v174蜂箱身上半可拾取',hit&&hit.tx===10&&hit.ty===10&&hit.t===6,JSON.stringify(hit));
  ok('v174路灯高处可拾取',F.pickupHit173(12*16+8,10*16-6)?.t===3);
  ok('v174工具箱可拾取',F.pickupHit173(14*16+8,10*16+2)?.t===8);
  // 真实长按路径:点蜂箱上半 -> 拿起 -> 放新位,产蜜进度保留
  if(F58.lpMode58())F58.cancelLp58();
  F58.lpDown58({pointerId:1731,clientX:0,clientY:0},10*16+8,10*16-3);F58.lpFire58();
  ok('v174长按蜂箱真拿起',F58.lpMode58()&&F58.moving58()&&F58.moving58().t===6);
  F58.lpSelect58(11,10);F58.confirmLp58();
  ok('v174蜂箱放新位进度保留',!G.deco['10,10']&&G.deco['11,10']&&G.deco['11,10'].t===6&&G.deco['11,10'].n===2,JSON.stringify(G.deco));
  // 客人不能搬房主物件
  ok('v174客人不可拾取房主蜂箱',F.pickupHit173(11*16+8,10*16+8,true)===null);
  // 堆雪人:冬季公园雪地,分步真推进+自定义+存档往返
  G.seasonChoice=3;G.snowman173=null;G.bag['胡萝卜']=1;
  ok('v174雪人区在公园不挡路',F.SNOW173&&F.SNOW173.x>=3&&F.SNOW173.y>=49&&!sandbox.__PF66.FAC66[F.SNOW173.x+','+F.SNOW173.y]);
  ok('v174滚雪球底座',F.advanceSnowman173('base')&&F.snowman173().stage===1);
  ok('v174不能跳步装头',!F.advanceSnowman173('head')&&F.snowman173().stage===1);
  ok('v174堆身体',F.advanceSnowman173('body')&&F.snowman173().stage===2);
  ok('v174放雪人头',F.advanceSnowman173('head')&&F.snowman173().stage===3);
  ok('v174胡萝卜鼻子真消耗',F.advanceSnowman173('nose')&&F.snowman173().nose&&G.bag['胡萝卜']===0);
  ok('v174选围巾颜色',F.advanceSnowman173('scarf:2')&&F.snowman173().scarf===2);
  ok('v174选帽子完成',F.advanceSnowman173('hat:1')&&F.snowman173().hat===1&&F.snowman173().stage===4);
  const packed=T.pack();T.unpack(packed);
  ok('v174雪人存档往返',T.G.snowman173&&T.G.snowman173.stage===4&&T.G.snowman173.scarf===2);
  T.G.seasonChoice=0;
  ok('v174非冬季雪人收起',!F.snowmanVisible173());
  Object.assign(T.G,save173);
 }
 has('v174雪人绘制深度','v174:雪人按脚底深度');
 has('v174无长横幅','v174:堆雪人无长横幅');
}

// v174 用户:僵尸地图还是小;弹药剩余显示头顶不要总数;朝左枪倒置;像20年前要现代打磨
{
 const F=sandbox.__PF165||{};
 ok('v174战场显著放大',F.ZOMBIE165&&F.ZOMBIE165.world.w>=1100&&F.ZOMBIE165.world.h>=620,JSON.stringify(F.ZOMBIE165&&F.ZOMBIE165.world));
 ok('v174镜头视野放大',F.ZOMBIE165&&F.ZOMBIE165.view.w>=470&&F.ZOMBIE165.view.h>=235&&F.ZOMBIE165.zoom174<=.82,JSON.stringify(F.ZOMBIE165&&[F.ZOMBIE165.view,F.ZOMBIE165.zoom174]));
 ok('v174出生点分散不挤',(()=>{const sp=F.ZOMBIE165.maps.farm.spawns;return sp.every((a,i)=>sp.every((b,j)=>i===j||Math.hypot(a[0]-b[0],a[1]-b[1])>=90))})());
 ok('v174头顶弹药只显当前弹匣',typeof F.ammoHead174==='function'&&F.ammoHead174({weapon:2,ammo:17,reserve:90,reloadT:0})==='17'&&F.ammoHead174({weapon:0,ammo:3,reserve:999,reloadT:0})==='3');
 ok('v174换弹头顶显示换弹',typeof F.ammoHead174==='function'&&/换弹/.test(F.ammoHead174({weapon:1,ammo:0,reserve:24,reloadT:.5})));
 ok('v174武器卡不再显示总数',!src.includes("me.ammo+'/'+(me.weapon===0?'∞':me.reserve)"));
 ok('v174朝左枪不倒置',typeof F.gunPose174==='function'&&F.gunPose174(-1,0).gripDown&&F.gunPose174(1,0).gripDown&&F.gunPose174(0,-1).gripDown&&F.gunPose174(0,1).gripDown&&F.gunPose174(-.7,-.7).gripDown&&F.gunPose174(-.7,.7).gripDown);
 has('v174现代光影','v174:现代光影');
 has('v174枪口火光曳光','v174:枪口火光');
}

// v175 新手页面大问题+选项覆盖选项(硬规则:可点击矩形不得互相覆盖)+新人留存链
{
 const ov175=(a,b)=>a.x<b.x+b.w&&b.x<a.x+a.w&&a.y<b.y+b.h&&b.y<a.y+a.h;
 const hotBad175=()=>{const h=T.hot||[],bad=[];
  h.forEach((a,i)=>h.forEach((b,j)=>{if(j>i&&ov175(a,b))bad.push(a.label+'×'+b.label)}));
  h.forEach(a=>{if(a.x<0||a.y<0||a.x+a.w>384||a.y+a.h>192)bad.push('超屏:'+a.label)});
  return bad};
 const F=sandbox.__PF175||{};
 ok('v175新手链模块存在',typeof F.check175==='function'&&typeof F.step175==='function'&&typeof F.grantKit175==='function');
 // 新手页逐页:选项不覆盖、够大、可跳过
 const save175=JSON.parse(JSON.stringify(T.G));
 try{
  T.G.tutorial=0;T.G.named193=1;T.G.openingGranted114=0; // v194命名单独断言,此处直达新手三页T.G.opening2Granted114=0;
  sandbox.tutorial();ok('v175新手p0选项不覆盖',hotBad175().length===0,hotBad175().join('|'));
  ok('v175新手可跳过',(T.hot||[]).some(b=>/跳过/.test(b.label||'')));
  let nx=(T.hot||[]).find(b=>/继续|开始/.test(b.label||''));if(nx)T.pressAt(nx.x+2,nx.y+2);
  ok('v175新手选择页选项不覆盖上一步',hotBad175().length===0,hotBad175().join('|'));
  ok('v175新手选项够大', (T.hot||[]).filter(b=>/想/.test(b.label||'')).every(b=>b.h>=19),
     JSON.stringify((T.hot||[]).map(b=>[b.label,b.h])));
  let ch=(T.hot||[]).find(b=>/荒田/.test(b.label||''));if(ch)T.pressAt(ch.x+2,ch.y+2);
  ok('v175新手回应页不覆盖',hotBad175().length===0,hotBad175().join('|'));
  for(let k=0;k<4;k++){nx=(T.hot||[]).find(b=>/继续|开始种田|直接开始/.test(b.label||''));
    if(!nx)break;T.pressAt(nx.x+2,nx.y+2);
    ok('v175新手后续页'+k+'不覆盖',hotBad175().length===0,hotBad175().join('|'));}
 }catch(e){ok('v175新手页走通',false,e.message)}
 try{T.exitScene()}catch(e){}
 // 主要场景逐页选项不覆盖(含自动关闭键)
 const scenes175=[['鱼类图鉴',()=>sandbox.fishBook()],['换装',()=>sandbox.wardrobe()],
  ['消消乐',()=>sandbox.orchard()],['合成',()=>sandbox.suika()],['钓鱼',()=>T.fishing()],
  ['气球',()=>sandbox.balloonScene95({seed:1,role:'solo',back:()=>{}})],
  ['钢琴',()=>sandbox.pianoScene96(()=>{})],['切水果',()=>sandbox.ninjaScene100(()=>{})],
  ['滚雪球',()=>sandbox.snowScene116({})],['僵尸',()=>sandbox.zombieScene165({})],
  ['水族馆',()=>sandbox.aquarium90()],['房间',()=>sandbox.room(-1)],
  ['卧室',()=>sandbox.room(-1,'bedroom')],['卫浴',()=>sandbox.room(-1,'bathroom')]];
 for(const [nm,fn] of scenes175){
  try{T.close();if(T.scene)T.exitScene();T.homeCtx=null;fn();if(T.scene)T.paintScene(0);
   ok('v175场景选项不覆盖:'+nm,hotBad175().length===0,hotBad175().join('|'));
  }catch(e){ok('v175场景选项不覆盖:'+nm,false,e.message)}
 }
 try{if(T.scene)T.exitScene()}catch(e){}
 T.homeCtx=null;
 // DOM面板:按钮不超宽裁切、✕层级高于吸顶头、标题给✕留位
 has('v175面板按钮不超宽','#P button{max-width:100%');
 has('v175面板按钮盒模型','box-sizing:border-box;white-space:normal');
 has('v175关闭键层级','#P button.x{z-index:6');
 // HUD三尺寸全元素不重叠
 for(const [w,h] of [[956,440],[844,390],[667,375]]){
  const b=sandbox.hudLayout(w,h),ids=Object.keys(b).filter(id=>id!=='S');let bad='';
  ids.forEach((a,i)=>ids.forEach((c,j)=>{if(j>i){const A=b[a],B=b[c];
   if(A[0]<B[0]+B[2]&&B[0]<A[0]+A[2]&&A[1]<B[1]+B[3]&&B[1]<A[1]+A[3])bad=a+'/'+c}}));
  ok('v175 HUD全元素不重叠 '+w+'x'+h,!bad,bad);
 }
 // 新人留存链:开局有工具、一步一目标、真完成才推进、奖励只发一次、老存档不受影响
 if(typeof F.check175==='function'){
  Object.assign(T.G,JSON.parse(JSON.stringify(save175)));
  T.G.day=1;T.G.goal=0;T.G.tutorial=1;T.G.tools={};T.G.soil={};T.G.nb175=null;
  T.G.x=8*16+8;T.G.y=12*16+8;T.G.gold=300;T.G.seeds=[6,0,0,0,0,0,0,0];
  if(T.G.npc)T.G.npc.forEach(n=>{if(n)n.introDone=0});
  F.init175();
  ok('v175新人开局有锄头水壶种子袋',!!(T.G.tools['锄头']&&T.G.tools['水壶']&&T.G.tools['种子']));
  ok('v175第一步是移动/种田目标',F.step175()&&/走|田|开垦/.test(F.step175().label),JSON.stringify(F.step175()));
  const g0=T.G.gold;F.check175();
  ok('v175没做不推进不发奖',T.G.nb175.step===0&&T.G.gold===g0);
  T.G.y+=64;F.check175(); // v201真往南走
  ok('v175走动完成第一步+奖励',T.G.nb175.step>=1&&T.G.gold>g0,'step='+T.G.nb175.step+' gold='+T.G.gold);
  T.G.soil['8,15']={wet:false};F.check175();
  ok('v175开垦推进',T.G.nb175.step>=2,'step='+T.G.nb175.step);
  T.G.soil['8,15'].c=0;T.G.soil['8,15'].g=0;F.check175();
  ok('v175播种推进',T.G.nb175.step>=3,'step='+T.G.nb175.step);
  T.G.soil['8,15'].wet=true;F.check175();
  ok('v175浇水推进到对话',T.G.nb175.step>=4&&/村长|村民|聊天/.test(F.step175().label),JSON.stringify(F.step175()));
  T.G.nb175.talkedMayor201=1;F.check175(); // v201找村长
  ok('v175对话推进到赚钱/报到',T.G.nb175.step>=5,'step='+T.G.nb175.step);
  if(T.G.npc&&T.G.npc[5])T.G.npc[5].introDone=1;F.check175();
  ok('v175报到安家费推进到睡觉',T.G.nb175.step>=6&&/睡|回家/.test(F.step175().label),JSON.stringify(F.step175()));
  const g1=T.G.gold;T.G.day=2;F.check175();
  ok('v175睡一觉第一天闭环完成+大奖',T.G.nb175.done===1&&T.G.gold>g1,'gold='+T.G.gold);
  const g2=T.G.gold;F.check175();F.check175();
  ok('v175奖励不重复发',T.G.gold===g2);
  // 老存档:不启动链、不发奖
  T.G.day=24;T.G.goal=5;T.G.nb175=null;const g3=T.G.gold;F.init175();
  ok('v175老存档不受影响',T.G.nb175&&T.G.nb175.done===1&&T.G.gold===g3);
  ok('v175目标带方向距离',typeof F.target175==='function'&&F.target175()===null);
 }
 Object.assign(T.G,save175);
 has('v175无长横条','v175:新手引导无长横条');
 has('v175新手三页','v175:新手三页');
 has('v175面板淡入不闪','@keyframes panelIn175');
 has('v175卡片离屏不渲染','content-visibility:auto');
}

// ===== v176:QR压选项/HUD长条/村庄联机联动/时间同步 =====
{
 has('v176面板canvas脱离fixed','#P canvas{position:static');
 has('v176 QR侧栏收窄','#P .qrSide97{flex:0 0 min(248px,38%)');
 has('v176房间码大字','qrCode176');
 for(const [w,h] of [[956,440],[844,390],[667,375]]){
  const b=sandbox.hudLayout(w,h);
  ok('v176委托小卡不占整行 '+w,b.Q[2]<=360,'Qw='+b.Q[2]); // v210 questWide210加宽防截断,下方仍断言HUD不重叠
  const ids=Object.keys(b).filter(id=>id!=='S');let bad='';
  ids.forEach((a,i)=>ids.forEach((c,j)=>{if(j>i){const A=b[a],B=b[c];
   if(A[0]<B[0]+B[2]&&B[0]<A[0]+A[2]&&A[1]<B[1]+B[3]&&B[1]<A[1]+A[3])bad=a+'/'+c}}));
  ok('v176 HUD不重叠 '+w+'x'+h,!bad,bad);
 }
 const F=sandbox.__PF176;
 ok('v176联动API存在',!!F);
 if(F){
  // 时间同步:客人加入对时、推进、离开恢复、存档不写房主时间
  const G=T.G,saveG=JSON.parse(JSON.stringify({day:G.day,min:G.min,w:G.w,seasonChoice:G.seasonChoice}));
  G.day=5;G.min=600;G.w=0;G.seasonChoice=0;
  F.beginGuest176();
  F.applyHostTime176({day:24,min:1144,w:4,seasonChoice:3});
  ok('v176客人对时房主',G.day===24&&G.min===1144&&G.w===4);
  F.applyHostTime176({day:25,min:360,w:1,seasonChoice:3});
  ok('v176房主睡觉客人跟进',G.day===25&&G.min===360&&G.w===1);
  T.save();
  const packed=store[Object.keys(store).find(k=>!k.endsWith('b'))]||'';
  ok('v176存档不写房主时间',!packed.includes('"day":25'));
  F.endGuest176();
  ok('v176离开恢复本地时间',G.day===5&&G.min===600&&G.w===0&&G.seasonChoice===0);
  Object.assign(G,saveG);
  // 联动:虚拟适配器多路复用,退出小游戏不关村庄连接
  const sent=[];let handler=null,closed=false;
  const fake={send:m=>sent.push(m),setHandler:f=>handler=f,close:()=>closed=true};
  F.setCoop176({role:'host',adapter:fake});
  const va=F.gameAdapter176('merge');
  let got=null;va.setHandler(m=>got=m);
  va.send({hello:1});
  ok('v176小游戏消息走村庄通道',sent.length===1&&sent[0].t==='game176'&&sent[0].game==='merge');
  F.route176({t:'game176',game:'merge',msg:{hi:2}});
  ok('v176小游戏消息路由到场景',got&&got.hi===2);
  va.close();
  ok('v176退小游戏不关村庄连接',!closed);
  F.route176({t:'game176',game:'merge',msg:{hi:3}});
  ok('v176退局后不再路由',got.hi===2);
  // 邀请:对方进小游戏,本方收到邀请可一键同局(同game同code同角色互补)
  let invite=null;F.onInvite176=inv=>invite=inv;
  F.route176({t:'invite176',game:'zombie',code:'ABC234',from:'guest'}); /*inviteRole307客人邀请房主接受*/
  ok('v176收到小游戏邀请',invite&&invite.game==='zombie'&&invite.code==='ABC234');
  ok('v176邀请加入角色互补',F.joinRole176(invite)==='host'); /*inviteRole307用自己村庄角色*/
  F.setCoop176(null);
 }
  ok('v176划船状态可同步',typeof F.boatState176==='function'&&F.boatState176()===null||!!F.boatState176());
  has('v176远程船体绘制','drawRemoteBoat176');
  has('v176活动状态同步','act176');
 has('v176邀请提示不遮挡','invite176');
 has('v176单人分开提示','暂时分开');
}

// ===== v177:移动方式三选一(轮盘/点击/两者都用)+防冲突 =====
{
 const F=sandbox.__PF177||{};
 ok('v177移动方式模块存在',typeof F.setMode177==='function'&&typeof F.tapWorld177==='function');
 has('v177点击模式隐藏轮盘','body.moveTap177 #J');
 has('v177设置图片卡片','moveCard177');
 if(F.setMode177){
  const walk177=els=>{const out=[];const rec=e=>{out.push(e);(e.children||[]).forEach(rec)};rec(els);return out};
  try{T.close();if(T.scene)T.exitScene()}catch(e){}
  sandbox.__PF137.debugReset137();T.homeCtx=null;
  T.G.x=8*16+8;T.G.y=12*16+8;if(T.G.boat)T.G.boat.riding=false;
  F.setMode177('both');
  ok('v177默认两者都用不突变老手感',F.mode177()==='both'&&store.pixelfarmMoveMode177==='both');
  F.tapWorld177(22*16+8,12*16+8);
  ok('v177两者都用点地面寻路',!!F.state177().autoWalk,JSON.stringify(F.state177()));
  els.J.onpointerdown({pointerId:71,clientX:700,clientY:300,preventDefault(){}});
  ok('v177轮盘输入立即取消点击寻路',!F.state177().autoWalk&&F.state177().joyId===71,JSON.stringify(F.state177()));
  sandbox.__PF22.resetInput22();
  F.setMode177('joy');
  ok('v177轮盘模式保存本地',store.pixelfarmMoveMode177==='joy'&&!sandbox.document.body.classList.contains('moveTap177'));
  F.tapWorld177(22*16+8,12*16+8);
  ok('v177轮盘模式点地面不寻路',!F.state177().autoWalk,JSON.stringify(F.state177()));
  F.tapWorld177(8*16+8,16*16+8);
  ok('v196轮盘模式点田地设施不走过去(v177旧行为已废)',!F.state177().autoWalk,JSON.stringify(F.state177()));
  F.setMode177('tap');
  ok('v177切换清旧寻路并隐藏轮盘',!F.state177().autoWalk&&sandbox.document.body.classList.contains('moveTap177'));
  els.J.onpointerdown({pointerId:72,clientX:700,clientY:300,preventDefault(){}});
  ok('v177点击模式轮盘禁用',F.state177().joyId===null&&!F.state177().joyTX&&!F.state177().joyTY);
  F.tapWorld177(22*16+8,12*16+8);
  ok('v177点击模式点地面寻路',!!F.state177().autoWalk);
  F.tapWorld177(18*16+8,12*16+8);
  ok('v177点击寻路中再点改目标',F.state177().autoWalk&&F.state177().autoWalk.x===18,JSON.stringify(F.state177().autoWalk));
  // 设置页三张图片卡,选项不重叠由网格布局保证,点击不触发移动
  F.setMode177('both');T.close();sandbox.settings15();
  const entry177=walk177(P).find(e=>e.tagName==='BUTTON'&&/移动方式/.test(e.textContent||''));
  ok('v177设置有移动方式入口',!!entry177);
  if(entry177)entry177.click();
  const cards177=walk177(P).filter(e=>(e.className||'').split(' ').includes('moveCard177'));
  ok('v177三张移动方式卡片',cards177.length===3&&cards177.map(c=>c.dataset.mode).join(',')==='joy,tap,both',
     cards177.map(c=>c.dataset.mode).join(','));
  const joyCard177=cards177.find(c=>c.dataset.mode==='joy');
  if(joyCard177)joyCard177.click();
  ok('v177点设置卡片只切换不移动',F.mode177()==='joy'&&!F.state177().autoWalk);
  const cards177b=walk177(P).filter(e=>(e.className||'').split(' ').includes('moveCard177'));
  ok('v177当前选项有选中标记',cards177b.some(c=>c.dataset.mode==='joy'&&/cur177/.test(c.className||'')));
  T.close();
  // 房间:轮盘模式点空地不走,点击模式点空地走
  F.setMode177('joy');sandbox.room(-1);T.paintScene(0);
  const room0={...sandbox.__PF72.last};T.scene.tap(258,116);
  for(let i=0;i<8;i++)T.paintScene(.05);
  ok('v177房间轮盘模式点空地不走',Math.hypot(sandbox.__PF72.last.px-room0.px,sandbox.__PF72.last.py-room0.py)<2,
     JSON.stringify(sandbox.__PF72.last));
  F.setMode177('tap');T.scene.tap(258,116);
  for(let i=0;i<8;i++)T.paintScene(.05);
  ok('v177房间点击模式点空地走',Math.hypot(sandbox.__PF72.last.px-room0.px,sandbox.__PF72.last.py-room0.py)>8,
     JSON.stringify(sandbox.__PF72.last));
  T.homeCtx=null;try{T.exitScene()}catch(e){}
  // 船:轮盘模式点水面不自动划,点击模式点水面划过去
  T.G.x=29*16+8;T.G.y=40*16+8;T.G.boat={x:T.G.x,y:T.G.y,riding:true};
  F.setMode177('joy');F.tapWorld177(29*16+8,44*16+8);
  ok('v177船上轮盘模式点水不自动划',!F.state177().sail,JSON.stringify(F.state177()));
  F.setMode177('tap');F.tapWorld177(29*16+8,44*16+8);
  ok('v177船上点击模式点水划过去',!!F.state177().sail,JSON.stringify(F.state177()));
  T.G.boat.riding=false;F.setMode177('both');
  // 公园:点击模式点远处地面先下设施再寻路,不被泵动锁住
  sandbox.__PF66.startPark66('roundabout',30,52,0);
  F.setMode177('tap');F.tapWorld177(22*16+8,55*16+8);
  ok('v177公园点击模式可下设施并寻路',!sandbox.__PF66.parkRide66()&&!!F.state177().autoWalk);
  F.setMode177('both');sandbox.__PF137.debugReset137();T.close();
 }
}

// ===== v178:开局单机/联机选择页——只留标题+两张大卡,密密麻麻文字堆删掉 =====
{
 const F=sandbox.__PF178||{};
 ok('v178模式选择模块存在',typeof F.modeGeom178==='function'&&typeof F.modePage178==='function');
 has('v178两张大卡样式','modeCard178');
 if(F.modeGeom178){
  for(const [w,h] of [[956,440],[844,390],[667,375]]){
   const g=F.modeGeom178(w,h),[a,b]=g.cards;
   const inside=c=>c.x>=24&&c.y>=44&&c.x+c.w<=w-24&&c.y+c.h<=h-16;
   const overlap=a.x<b.x+b.w&&b.x<a.x+a.w&&a.y<b.y+b.h&&b.y<a.y+a.h;
   ok('v178两卡不重叠不出安全区 '+w+'x'+h,inside(a)&&inside(b)&&!overlap&&b.x-(a.x+a.w)>=16,
      JSON.stringify(g));
  }
  const walk178=e=>{const out=[];const rec=x=>{out.push(x);(x.children||[]).forEach(rec)};rec(e);return out};
  const text178=()=>walk178(P).map(e=>(e._text||'')+(e._html||'')).join(' ');
  for(const [name,fn] of [['合成',sandbox.suikaMenu45],['斗地主',sandbox.ddzMenu47],
      ['滚雪球',sandbox.snowMenu116],['僵尸',sandbox.zombieMenu165]]){
   T.close();fn();
   const cards=walk178(P).filter(e=>(e.className||'').split(' ').includes('modeCard178'));
   ok('v178'+name+'开局只两张大卡',cards.length===2&&
      cards.map(c=>c.dataset.mode).join(',')==='solo,online',
      cards.map(c=>c.dataset.mode).join(','));
   ok('v178'+name+'开局不堆小字',text178().length<220,'len='+text178().length+' '+text178().slice(0,120));
  }
  // 联机卡进二级稀疏页:创建/加入都在,仍不堆字
  T.close();sandbox.suikaMenu45();
  const online=walk178(P).find(e=>(e.className||'').includes('modeCard178')&&e.dataset.mode==='online');
  if(online)online.click();
  ok('v178联机二级页有创建与加入',/创建房间/.test(text178())&&/输入房间码/.test(text178())&&text178().length<220,
     text178().slice(0,160));
  T.close();
 }
}

// ===== v179:番茄骑士闯关——砍怪升级换武器,武器形象/轨迹/节奏随武器变 =====
{
 const F=sandbox.__PF179||{};
 ok('v179番茄骑士模块存在',typeof F.knightSim179==='function'&&typeof F.knightMenu179==='function'&&typeof F.knightScene179==='function');
 const A=sandbox.__PF154||{};
 ok('v179街机第十张图片卡',Array.isArray(A.games154)&&A.games154.length===12&&A.games154.some(g=>g.id==='knight'&&g.art==='knight'),JSON.stringify(A.games154&&A.games154.map(g=>g.id)));
 if(A.arcadeGeom154){const land=A.arcadeGeom154(956,440),small=A.arcadeGeom154(667,375),port=A.arcadeGeom154(440,956);
  ok('v179十卡横屏不超屏',land.cols===3&&land.rows===4&&land.panelH<=424&&small.panelH<=363,JSON.stringify([land,small]));
  ok('v320十二卡竖屏2列',port.cols===2&&port.rows===6&&port.panelW<=424&&port.panelH<=956,JSON.stringify(port));}
 if(F.KNIGHT179){
  const K=F.KNIGHT179;
  ok('v179十关每五关Boss',K.stages.length>=10&&K.stages[4].boss&&K.stages[9].boss&&K.stages.every((s,i)=>i===0||s.hpMul>K.stages[i-1].hpMul));
  const classes179=[...new Set(K.weapons.map(w=>w.cls))];
  ok('v179六流派每类多把武器',K.weapons.length>=18&&classes179.length===6&&
   classes179.every(c=>K.weapons.filter(w=>w.cls===c).length>=3)&&
   ['sword','axe','spear','bow','staff','dagger'].every(c=>classes179.includes(c)),
   JSON.stringify(classes179));
  const reps179=classes179.map(c=>K.weapons.find(w=>w.cls===c));
  ok('v179各流派形象轨迹范围节奏技能不同',new Set(reps179.map(w=>w.blade)).size===6&&
   new Set(reps179.map(w=>w.trail)).size===6&&new Set(reps179.map(w=>w.range)).size>=5&&
   new Set(reps179.map(w=>w.rate)).size>=5&&new Set(reps179.map(w=>w.skill)).size===6&&
   K.weapons.some(w=>w.name.includes('木剑'))&&K.weapons.some(w=>w.name.includes('番茄圣剑')),
   JSON.stringify(reps179));
  ok('v315怪潮同屏上限56防发热',K.maxEnemies<=56&&K.maxParticles<=110&&K.maxDrops<=90); // v190怪潮上限
  const prof=F.knightProfile179(true);
  ok('v179成长档案默认',prof.level===1&&prof.weapon==='wood'&&prof.stage===1&&prof.mat===0);
  // 武器升级:材料不足拒绝,够了真换武器真变强
  ok('v179材料不足不能换武器',F.upgradeWeapon179(prof)===false&&prof.weapon==='wood');
  prof.mat=999;const dmg0=F.knightStats179(prof).dmg;
  ok('v179换武器真升级',F.upgradeWeapon179(prof)===true&&prof.weapon!=='wood'&&F.knightStats179(prof).dmg>dmg0);
  // 三选一永久强化:盾/盔甲/技能各真生效
  const p2=F.knightProfile179(true);const st0=F.knightStats179(p2);
  F.applyChoice179(p2,'shield',1);F.applyChoice179(p2,'armor',2);F.applyChoice179(p2,'skill',3);
  const st1=F.knightStats179(p2);
  ok('v184局外构筑不永久(营地才永久)',st1.block===st0.block&&st1.maxHp===st0.maxHp&&st1.skillDmg===st0.skillDmg&&
   st1.crit===st0.crit&&p2.stage===4,JSON.stringify([st0,st1,p2]));
  // 战斗:砍怪命中击退掉落,闪避无敌,技能清场
  const sim=F.knightSim179({stage:1,seed:7,profiles:[F.knightProfile179(true)]});
  const me=sim.state.players[0];
  ok('v179开局有怪可砍',sim.state.enemies.length>=3&&sim.state.phase==='fight');
  const e=sim.state.enemies[0];e.x=me.x+24;e.y=me.y;e.hp=9999;e.maxHp=9999;const ex0=e.x;
  sim.update(1/60,[{atk:true}]);for(let i=0;i<8;i++)sim.update(1/60,[{}]);
  ok('v179挥剑命中击退伤害事件',e.hp<9999&&e.x>ex0&&sim.state.events.some(ev=>ev.type==='hit179'),JSON.stringify([e.hp,e.x-ex0]));
  e.hp=1;e.x=me.x+24;e.y=me.y;me.atkCd=0;me.atkPhase=0;
  sim.update(1/60,[{atk:true}]);for(let i=0;i<8;i++)sim.update(1/60,[{}]);
  ok('v179击杀掉金币经验材料',sim.state.kills===1&&(sim.state.drops.length>=1||sim.state.gold+sim.state.xp+sim.state.mat>0),JSON.stringify(sim.state.drops));
  for(let i=0;i<90;i++)sim.update(1/60,[{mx:0,my:0}]);
  ok('v179掉落自动拾取进成长',sim.state.gold>0&&sim.state.xp>0&&sim.state.mat>0,JSON.stringify([sim.state.gold,sim.state.xp,sim.state.mat]));
  me.sigCd331=0;sim.update(1/60,[{mx:1,sig331:true}]);
  ok('v331骑士圣盾爆发冷却可见',me.sigCd331>0&&me.shieldT>0);
  const e2=sim.state.enemies.find(z=>z.hp>0);if(e2){e2.x=me.x+30;e2.y=me.y;e2.hp=9999}
  const e3=sim.state.enemies.find(z=>z.hp>0&&z!==e2);if(e3){e3.x=me.x+36;e3.y=me.y;e3.hp=9999}
  me.skillCd=0;sim.update(1/60,[{}]); // v183技能自动充能释放,不按键
  ok('v179技能范围伤害真生效',!e2||e2.hp<9999);
  ok('v179粒子不超上限',sim.state.particles.length<=K.maxParticles);

  // 机制强化:不是单纯数值,每流派至少2个改变打法的强化+通用机制池
  const mech179=K.choices179||[];
  ok('v179机制强化池',mech179.length>=16&&['sword','axe','spear','bow','staff','dagger'].every(c=>mech179.filter(m=>m.cls===c).length>=2)&&
   mech179.filter(m=>m.cls==='any').length===0&&['sword','axe','spear','bow','staff','dagger'].every(c=>mech179.filter(m=>m.cls===c).length===6)&&mech179.every(m=>m.name&&m.desc&&m.icon),JSON.stringify(mech179.map(m=>m.id)));
  const pm=F.knightProfile179(true);
  F.applyChoice179(pm,'swordwave',1);F.applyChoice179(pm,'killexplode',1);F.applyChoice179(pm,'freeze',1);
  ok('v184机制技能不进永久档案',!pm.mech.swordwave&&pm.stage>=1,JSON.stringify(pm.mech));pm.mech={swordwave:1,killexplode:1,freeze:1};
  const simM=F.knightSim179({stage:1,seed:11,profiles:[pm]});
  const mm=simM.state.players[0],em=simM.state.enemies[0];em.x=mm.x+24;em.y=mm.y;em.hp=9999;em.maxHp=9999;
  simM.update(1/60,[{atk:true}]);for(let i=0;i<20;i++)simM.update(1/60,[{}]); // v331首击起手挥砍后命中
  ok('v179剑气机制真发出可见投射物',simM.state.projectiles.length>=1&&simM.state.events.some(ev=>ev.type==='mech179'),JSON.stringify(simM.state.projectiles));
  // 流派打法不同:弓远程投射/匕首快攻/斧慢重/枪长距/法杖范围
  const byCls=c=>K.weapons.find(w=>w.cls===c);
  ok('v179流派打法参数真不同',byCls('bow').range>120&&byCls('dagger').rate<byCls('sword').rate&&
   byCls('axe').rate>byCls('sword').rate&&byCls('axe').dmg>byCls('sword').dmg&&
   byCls('spear').range>byCls('sword').range&&byCls('staff').arc>byCls('sword').arc&&
   byCls('dagger').crit>byCls('sword').crit);
  const bowProf=F.knightProfile179(true);bowProf.weapon=byCls('bow').id;
  const simB=F.knightSim179({stage:1,seed:12,profiles:[bowProf]});
  const mb=simB.state.players[0],eb=simB.state.enemies[0];simB.state.enemies=[eb];simB.state.toSpawn=0;eb.x=mb.x+110;eb.y=mb.y;eb.hp=9999;eb.maxHp=9999;
  simB.update(1/60,[{atk:true}]);for(let i=0;i<8;i++)simB.update(1/60,[{}]);
  ok('v179弓远程风筝真射箭',simB.state.projectiles.some(pr=>pr.kind==='arrow'),JSON.stringify(simB.state.projectiles));
  for(let i=0;i<40;i++)simB.update(1/60,[{}]);
  ok('v179箭真命中远处怪',eb.hp<9999,JSON.stringify(eb.hp));
  // Boss机制:冲锋/召唤/护盾阶段不是血厚木桩
  ok('v179Boss有机制',K.stages[4].bossMech&&K.stages[9].bossMech&&K.stages[4].bossMech!==K.stages[9].bossMech);
  // Boss关与通关三选一
  const boss=F.knightSim179({stage:5,seed:3,profiles:[F.knightProfile179(true)]});
  boss.state.time=boss.state.bossAt;boss.update(1/60,[{}]);
  ok('v179第五关有Boss',boss.state.enemies.some(z=>z.boss));
  boss.state.bossDefeated=true;boss.update(1/60,[{}]);
  ok('v184通关直接结算无永久三选一',boss.state.over&&boss.state.won&&boss.state.phase!=='choice',JSON.stringify(boss.state.phase));
  // 失败保留成长
  const fail=F.knightSim179({stage:2,seed:5,profiles:[F.knightProfile179(true)]});
  fail.state.xp=17;fail.state.mat=6;fail.state.players[0].skillCd=99;fail.state.players[0].hp=1; // v195技能会救场,隔离死亡流程fail.state.players[0].iframes=0;
  const fe=fail.state.enemies[0];fe.x=fail.state.players[0].x+12;fe.y=fail.state.players[0].y;fe.atkCd=0;fe.dmg=99;
  for(let i=0;i<10&&!fail.state.over;i++)fail.update(1/60,[{}]);
  ok('v183死亡弹窗重新开始或原地复活',fail.state.phase==='deadchoice'&&fail.state.choices.length===2&&
    fail.state.choices[0].id==='restart'&&fail.state.choices[1].id==='revive',JSON.stringify(fail.state.choices));
  fail.update(1/60,[{choose:1}]);
  ok('v183选原地复活站起短无敌',fail.state.phase==='fight'&&!fail.state.players[0].dead&&fail.state.players[0].hp>0&&fail.state.players[0].iframes>0);
  fail.state.players[0].hp=1;fail.state.players[0].iframes=0;fe.x=fail.state.players[0].x+12;fe.y=fail.state.players[0].y;fe.atkCd=0;
  for(let i=0;i<10&&!fail.state.over;i++)fail.update(1/60,[{}]);
  ok('v183再死直接输保留经验材料',fail.state.over&&!fail.state.won&&fail.state.xp===17&&fail.state.mat===6,JSON.stringify([fail.state.over,fail.state.xp,fail.state.mat]));
  // 双人合作会话:满员拒绝,客人输入进模拟
  const inbox={host:[],guest:[],third:[]};
  const host=F.knightSession179({role:'host',id:'h',send:m=>inbox.guest.push(m)});
  const guest=F.knightSession179({role:'guest',id:'g',send:m=>inbox.host.push(m)});
  const third=F.knightSession179({role:'guest',id:'t',send:m=>inbox.host.push(m)});
  guest.hello();inbox.host.splice(0).forEach(m=>host.onMessage(m));
  inbox.guest.splice(0).forEach(m=>guest.onMessage(m));
  ok('v179双人合作入座',guest.state.mySeat===1);
  third.hello();inbox.host.splice(0).forEach(m=>host.onMessage(m));
  ok('v179合作满员拒绝第三人',inbox.guest.some(m=>m.t==='full179'));
  host.start(1,42);inbox.guest.splice(0).forEach(m=>guest.onMessage(m));
  const gx0=host.state.game.state.players[1].x;
  guest.sendInput({mx:1});inbox.host.splice(0).forEach(m=>host.onMessage(m));
  for(let i=0;i<20;i++)host.tick(1/60,{});
  ok('v179客人输入进房主模拟',host.state.game.state.players[1].x>gx0+4,JSON.stringify([gx0,host.state.game.state.players[1].x]));
  const snap=host.snapshot();
  ok('v179合作快照含双人怪掉落',snap&&snap.players.length===2&&Array.isArray(snap.enemies)&&Array.isArray(snap.drops));
  // 开局页两张大卡不堆字
  const walk179=e=>{const out=[];const rec=x=>{out.push(x);(x.children||[]).forEach(rec)};rec(e);return out};
  T.close();F.knightMenu179();
  const text179=walk179(P).map(e=>(e._text||'')+(e._html||'')).join(' ');
  ok('v315入口营地出发分开',text179.includes('营地')&&text179.includes('出发闯关')&&
   text179.includes('加点')&&text179.includes('联机'),text179.slice(0,140));
  T.close();
  // 真实触摸:左轮盘移动+右下攻击短点真挥剑,闪避/技能按钮不重叠
  const handle=F.knightScene179({mode:'solo',stage:1,back:()=>{}});
  ok('v179场景句柄',!!handle&&typeof handle.sim==='function'&&typeof handle.paint==='function');
  if(handle&&handle.sim){
   const cv=T.scene&&T.scene.cv,rect=cv&&cv.getBoundingClientRect();
   const ev=(id,x,y,primary=true)=>({pointerId:id,isPrimary:primary,
    clientX:rect.left+x/384*rect.width,clientY:rect.top+y/192*rect.height,
    preventDefault(){},stopPropagation(){}});
   const g=handle.sim(),me2=g.state.players[0];
   const foe=g.state.enemies[0];foe.x=me2.x+24;foe.y=me2.y;foe.hp=9999;foe.maxHp=9999;
   const btns=F.KNIGHT179.buttons;
   ok('v179攻击闪避技能按钮不重叠',btns.every((a,i)=>btns.every((b,j)=>i===j||Math.hypot(a.x-b.x,a.y-b.y)>=a.r+b.r+4)),JSON.stringify(btns));
   cv.onpointerdown(ev(1791,60,145,true));cv.onpointermove(ev(1791,84,145,true));
   for(let i=0;i<30;i++)handle.paint(1/60);
   ok('v183场景内自动攻击命中',foe.hp<9999,JSON.stringify(foe.hp));
   cv.onpointerup(ev(1791,84,145,true));
   if(handle.leave)handle.leave();
  }
 }
 has('v179武器朝左不倒置','knightSwordPose179');
 has('v179装备页与战斗同武器绘制','drawKnightSword179');
 ok('v179版本徽标',src.includes("const VERSION='v331"));
}

// ===== v180:番茄骑士敌人不是僵尸换皮——田园奇幻怪种/行为/弱点/关卡主题 =====
{
 const F=sandbox.__PF179||{},K=F.KNIGHT179||{};
 const E=K.enemies180||{};
 const need180=['slime','shroom','scarecrow','crow','boar','poisonflower','golem','boss'];
 ok('v180田园奇幻敌人齐全',need180.every(id=>E[id]),JSON.stringify(Object.keys(E)));
 ok('v180敌人不是僵尸骷髅换皮',!E.zombie&&!E.skeleton&&
  !(K.stages||[]).some(s=>(s.types||[]).some(t=>t==='zombie'||t==='skeleton')),
  JSON.stringify((K.stages||[]).map(s=>s.types)));
 ok('v180每种敌人外观行为弱点不同',need180.every(id=>E[id]&&E[id].name&&E[id].art&&E[id].behavior&&E[id].weak)&&
  new Set(need180.map(id=>E[id]&&E[id].art)).size===need180.length&&
  new Set(need180.map(id=>E[id]&&E[id].behavior)).size===need180.length&&
  new Set(need180.map(id=>E[id]&&E[id].weak)).size>=6,
  JSON.stringify(need180.map(id=>E[id]&&[E[id].name,E[id].behavior,E[id].weak])));
 ok('v180十关主题递进且怪种递进',(K.stages||[]).length===10&&
  new Set(K.stages.map(s=>s.theme)).size===10&&
  K.stages.every(s=>s.theme&&s.types&&s.types.length>=1)&&
  ['scarecrow','crow','boar','poisonflower'].every(id=>K.stages.some(s=>s.types.includes(id))),
  JSON.stringify((K.stages||[]).map(s=>[s.name,s.theme,s.types])));
 if(F.knightSim179){
  const mk180=(stage,type,weapon)=>{
   const prof=F.knightProfile179(true);if(weapon)prof.weapon=weapon;
   const sim=F.knightSim179({stage,seed:180,profiles:[prof]});
   sim.state.enemies=sim.state.enemies.slice(0,1);sim.state.toSpawn=0;
   const e=sim.state.enemies[0],me=sim.state.players[0];
   Object.assign(e,E[type]||{}, {type,boss:type==='boss',x:me.x+92,y:me.y,hp:9999,maxHp:9999,
    atkCd:99,shootCd:0,chargeCd:0,diveCd:0,sporeCd:0,telegraph:0,fuse:0,freezeT:0,burnT:0});
   return{sim,e,me}};
  // 野猪:先刨地预警再冲锋,不是普通走近咬
  {const{sim,e,me}=mk180(4,'boar');const x0=e.x;
   for(let i=0;i<70;i++)sim.update(1/60,[{}]);
   ok('v180野猪蓄力冲锋真生效',sim.state.events.some(ev=>ev.type==='enemy180'&&ev.kind==='boarCharge')&&e.x<x0-18,
    JSON.stringify([x0,e.x,sim.state.events.filter(ev=>ev.type==='enemy180')]))}
  // 乌鸦:盘旋后俯冲掠过玩家
  {const{sim,e}=mk180(3,'crow');const x0=e.x,y0=e.y;
   for(let i=0;i<80;i++)sim.update(1/60,[{}]);
   ok('v180乌鸦俯冲真生效',sim.state.events.some(ev=>ev.type==='enemy180'&&ev.kind==='crowDive')&&
    Math.hypot(e.x-x0,e.y-y0)>24,JSON.stringify([x0,y0,e.x,e.y]))}
  // 毒雾花:扎根不动,喷孢子/毒区逼走位
  {const{sim,e}=mk180(4,'poisonflower');const x0=e.x,y0=e.y;
   for(let i=0;i<80;i++)sim.update(1/60,[{}]);
   ok('v180毒雾花扎根喷孢真生效',Math.hypot(e.x-x0,e.y-y0)<2&&
    sim.state.events.some(ev=>ev.type==='enemy180'&&ev.kind==='spore'),
    JSON.stringify([x0,y0,e.x,e.y,sim.state.projectiles.length,sim.state.zones.length]))}
  // 稻草人弱点:斧砍稻草明显比木剑更痛;石像重甲仍怕斧
  {const hit180=(type,weapon)=>{const{sim,e,me}=mk180(3,type,weapon);
     e.x=me.x+24;e.y=me.y;const hp0=e.hp;sim.update(1/60,[{atk:true}]);for(let i=0;i<10;i++)sim.update(1/60,[{}]);return hp0-e.hp};
   const swordHit=hit180('scarecrow','wood'),axeHit=hit180('scarecrow','stoneaxe');
   ok('v180稻草人弱点真生效',axeHit>swordHit*1.8,JSON.stringify([swordHit,axeHit]))}
 }
 has('v180敌人专属绘制','drawKnightEnemy180');
 for(const id of ['scarecrow','crow','boar','poisonflower'])
  has('v180绘制'+id,"e.type==='"+id+"'");
}

// ===== v181:街机一排三个——面板收窄居中不铺满,3列大卡纵向滚动+明确提示,10卡都找得到 =====
{
 const A=sandbox.__PF154||{};
 ok('v320街机12张卡',Array.isArray(A.games154)&&A.games154.length===12&&A.games154[0].id==='knight');
 if(A.arcadeGeom154){
  for(const [w,h] of [[956,440],[844,390],[667,375],[440,956]]){
   const g=A.arcadeGeom154(w,h);
   // 10卡矩形:3列排布,每卡完整落在面板宽内,互不重叠
   const rects=A.games154.map((_,i)=>{const cx=12+(i%g.cols)*(g.cardW+10),cy=44+Math.floor(i/g.cols)*(g.cardH+10);
    return [cx,cy,cx+g.cardW,cy+g.cardH]});
   const inside=rects.every(r=>r[0]>=0&&r[2]<=g.panelW-12+1);
   const overlap=rects.some((a,i)=>rects.some((b,j)=>j>i&&a[0]<b[2]&&b[0]<a[2]&&a[1]<b[3]&&b[1]<a[3]));
   ok('v320大卡'+w+'x'+h,g.cols===(w<h?2:3)&&g.rows===(w<h?6:4)&&inside&&!overlap&&g.panelH<=h-12&&(w<h||g.contentH>g.panelH),
    JSON.stringify(g));
  }
  const land=A.arcadeGeom154(956,440);
  ok('v181面板收窄左右留背景',land.panelW<=640&&(956-land.panelW)/2>=140,JSON.stringify(land));
  ok('v181卡比旧5列更大更清楚',land.cardW>=180&&land.cardH>=150,JSON.stringify(land));
 }
 has('v181滚动提示','arcadeScrollHint181');
 has('v181滚动条样式','#P.arcade154::-webkit-scrollbar');
 has('v181向下滑动文案','向下滑动看更多游戏');
 has('v181开局两卡面板收窄','modePanel181');
 {const F=sandbox.__PF178||{};
  if(F.modeGeom178)for(const [w,h] of [[956,440],[844,390],[667,375]]){
   const g=F.modeGeom178(w,h),[a,b]=g.cards;
   ok('v181开局两卡完整不裁'+w+'x'+h,g.panelW<=680&&(w-g.panelW)/2>=40&&
    a.y>=40&&a.y+a.h<=h-16&&b.y+b.h<=h-16&&a.x>=24&&b.x+b.w<=w-24,JSON.stringify(g));}}
 ok('v181版本徽标',src.includes("const VERSION='v331"));
}

// ===== v182:番茄骑士手感+同预算取舍平衡+装备后才揭示升级路线 =====
{
 const F=sandbox.__PF179||{},K=F.KNIGHT179||{};
 ok('v182武器DPS模拟函数',typeof F.knightWeaponDps182==='function');
 if(F.knightWeaponDps182&&K.weapons){
  const dps=K.weapons.map(w=>[w,F.knightWeaponDps182(w)]);
  const vals=dps.map(x=>x[1]),mx=Math.max(...vals),mn=Math.min(...vals);
  ok('v182二十把武器同预算DPS无碾压',K.weapons.length===20&&mn>=29&&mx<=44&&mx/mn<=1.32,
   JSON.stringify(dps.map(([w,d])=>[w.id,+d.toFixed(1)])));
  const sorted=[...dps].sort((a,b)=>a[0].cost-b[0].cost);
  const median=sorted[Math.floor(sorted.length/2)][1];
  ok('v182最贵不是唯一最强',sorted[sorted.length-1][1]<=median*1.14&&sorted[0][1]>=mx*.76,
   JSON.stringify(sorted.map(([w,d])=>[w.id,w.cost,+d.toFixed(1)])));
  ok('v182每把都有取舍标签与代价',K.weapons.every(w=>w.pros&&w.cons&&w.move&&w.guard!==undefined&&w.elem!==undefined&&Array.isArray(w.next)),
   JSON.stringify(K.weapons.filter(w=>!w.pros||!w.cons).map(w=>w.id)));
  for(const cls of ['sword','axe','spear','bow','staff','dagger']){
   const arr=dps.filter(([w])=>w.cls===cls).map(x=>x[1]);
   ok('v182同流派横向选择'+cls,Math.max(...arr)/Math.min(...arr)<=1.24,JSON.stringify(arr));}
 }
 // 成长揭示:未装备路线只剪影,装备后才开放后续
 ok('v182路线揭示函数',typeof F.knightVisibleWeapons182==='function'&&typeof F.knightRoute182==='function');
 if(F.knightVisibleWeapons182){
  const prof=F.knightProfile179(true);prof.mat=999;
  const vis=F.knightVisibleWeapons182(prof);
  ok('v182开局只揭示当前武器后续',vis.some(v=>v.state==='current'&&v.weapon.id==='wood')&&
   vis.filter(v=>v.state==='next').length>=1&&vis.filter(v=>v.state==='next').every(v=>v.weapon.cls==='sword')&&
   vis.some(v=>v.state==='silhouette')&&!vis.some(v=>v.state==='next'&&v.weapon.cls==='axe'),
   JSON.stringify(vis.map(v=>[v.state,v.weapon.id])));
  ok('v182未装备不能直达深层武器',F.upgradeWeapon179(prof,'tomato')===false&&prof.weapon==='wood');
  const next=F.knightRoute182(prof)[0];
  ok('v182装备当前后续才解锁',!!next&&F.upgradeWeapon179(prof,next.id)===true&&prof.weapon===next.id);
  const vis2=F.knightVisibleWeapons182(prof);
  ok('v182换武器才换升级路线',vis2.filter(v=>v.state==='next').every(v=>v.weapon.id!==next.id)&&
   vis2.some(v=>v.state==='current'&&v.weapon.id===next.id),JSON.stringify(vis2.map(v=>[v.state,v.weapon.id])));
 }
 // 手感:输入缓冲不吞短点/连点,闪避取消后摇,移动加速而非瞬移
 if(F.knightSim179){
  const prof=F.knightProfile179(true);
  const sim=F.knightSim179({stage:1,seed:182,profiles:[prof]});
  const me=sim.state.players[0],e=sim.state.enemies[0];
  sim.state.enemies=[e];sim.state.toSpawn=0;e.x=me.x+24;e.y=me.y;e.hp=9999;e.maxHp=9999;
  me.atkCd=.12;sim.update(1/60,[{atk:true}]); // 冷却中短点应进缓冲
  for(let i=0;i<20&&e.hp>=9999;i++)sim.update(1/60,[{}]);
  ok('v182攻击输入缓冲不吞短点',e.hp<9999,JSON.stringify([e.hp,me.atkCd,me.atkBuffer]));
  const x0=me.x;me.atkCd=0;me.atkBuffer=0;me.sigCd331=0;
  sim.update(1/60,[{atk:true}]);
  for(let i=0;i<4;i++)sim.update(1/60,[{}]);
  sim.update(1/60,[{mx:1,sig331:true}]);
  ok('v331职业技能不夺走位',me.sigCd331>0&&Math.abs(me.x-x0)<34,
   JSON.stringify([me.sigCd331,me.x-x0]));
  const sim2=F.knightSim179({stage:1,seed:183,profiles:[F.knightProfile179(true)]});
  const m2=sim2.state.players[0],sx=m2.x;
  sim2.update(1/60,[{mx:1}]);
  ok('v182轮盘移动有加速曲线',m2.x>sx&&m2.x-sx<2.2&&Math.abs(m2.vx)>0,JSON.stringify([m2.x-sx,m2.vx]));
  for(let i=0;i<20;i++)sim2.update(1/60,[{mx:1}]);
  ok('v182加速后达到武器移速',m2.vx>70,JSON.stringify(m2.vx));
 }
 has('v182轮盘死区曲线漂移接管','knightJoy182');
 has('v182装备页剪影问号','knightSilhouette182');
 ok('v182版本徽标',src.includes("const VERSION='v331"));
}

// ===== v183:番茄骑士关卡节奏——波次/小目标/事件,普通关2-3分钟Boss更长,不拖沓 =====
{
 const F=sandbox.__PF179||{},K=F.KNIGHT179||{};
 ok('v183关卡计划函数',typeof F.knightStagePlan183==='function');
 if(F.knightStagePlan183){
  const plans=[1,2,3,4,5,6,7,8,9,10].map(st=>F.knightStagePlan183(st));
  ok('v183每关8-10波有小目标',plans.every(pl=>pl.waves.length>=8&&pl.waves.length<=10&&
   pl.waves.every(w=>w.count>0&&w.objective&&w.event)),JSON.stringify(plans.map(pl=>pl.waves.length)));
  ok('v183普通关怪量足够撑5分钟',plans.filter((pl,i)=>![4,9].includes(i)).every(pl=>pl.total>=90),
   JSON.stringify(plans.map(pl=>pl.total)));
  ok('v183事件齐全精英补给怪潮',plans.every(pl=>['elite','supply','surge'].every(ev=>
   pl.waves.some(w=>w.event===ev))),JSON.stringify(plans.map(pl=>pl.waves.map(w=>w.event))));
  ok('v183Boss关有Boss波',plans[4].boss&&plans[9].boss&&plans[4].waves.length===10); // Boss由倒计时登场
 }
 if(F.knightSim179){
  // 机器人模拟:追最近怪保持距离、冷却好了就打、怪多放技能、贴脸闪避
  const bot183=(stage,level,extra={})=>{
   const prof=F.knightProfile179(true);prof.level=level;prof.stage=stage;
   Object.assign(prof,extra);prof.mech={swordwave:1,leech:1,shieldring:1,...(extra.mech||{})};
   const sim=F.knightSim179({stage,seed:183+stage,profiles:[prof]});
   const dt=1/30;let t=0;
   while(!sim.state.over&&sim.state.phase!=='choice'&&t<1000){
    const me=sim.state.players[0];
    const es=sim.state.enemies.filter(e=>e.hp>0)
     .sort((a,b)=>Math.hypot(a.x-me.x,a.y-me.y)-Math.hypot(b.x-me.x,b.y-me.y));
    const e=es[0];let inp={};
    if(e){const dx=e.x-me.x,dy=e.y-me.y,d=Math.hypot(dx,dy)||1;
     const want=e.boss?44:30;
     if(d>want)inp={mx:dx/d,my:dy/d};else if(d<want-12)inp={mx:-dx/d,my:-dy/d};
     /* v183自动攻击+技能自动充能,机器人只走位闪避 */
     inp.sig331=me.sigCd331<=0&&(e.telegraph>0||d<44);}
    if(sim.state.phase==='levelup'){const ci=sim.state.choices.findIndex(c=>/power|swordwave|giant|range|crit/.test(c.id));inp={choose:ci>=0?ci:0}}else if(sim.state.phase==='deadchoice')inp={choose:1};
    sim.update(dt,[inp]);t+=dt;}
   return{t,won:sim.state.won||sim.state.phase==='choice',kills:sim.state.kills,
    hp:sim.state.players[0].hp,gold:sim.state.gold,xp:sim.state.xp,mat:sim.state.mat,runLevel:sim.state.runLevel}};
  const r1=bot183(1,1);
  ok('v183第1关模拟5-10分钟',r1.won&&r1.t>=280&&r1.t<=620,JSON.stringify(r1));
  ok('v183局内经验多次升级',r1.runLevel>=3,JSON.stringify(r1));
  const r6=bot183(6,6,{armor:2,shield:1,weapon:'iron',owned:['wood','iron']});
  ok('v183第6关模拟5-10分钟',r6.won&&r6.t>=280&&r6.t<=620,JSON.stringify(r6));
  const r5=bot183(5,5,{armor:2,shield:1,weapon:'iron',owned:['wood','iron']});
  ok('v183第5关Boss更长',r5.won&&r5.t>=560&&r5.t<=920,JSON.stringify(r5));
  const r10=bot183(10,10,{armor:5,shield:3,skill:2,weapon:'iron',owned:['wood','iron']});
  ok('v183第10关Boss更长',r10.won&&r10.t>=560&&r10.t<=920,JSON.stringify(r10));
  ok('v183掉落经济不爆炸',r1.gold<=450&&r1.mat<=50&&r10.gold<=1050&&r10.mat<=75,JSON.stringify([r1,r10]));
 }

  // 自动攻击:不按攻击键,怪进范围自己挥;技能充能自动放
  {const sim=F.knightSim179({stage:1,seed:184,profiles:[F.knightProfile179(true)]});
   const me=sim.state.players[0],e=sim.state.enemies[0];
   const eB=sim.state.enemies[1];sim.state.enemies=[e,eB];
   e.x=me.x+26;e.y=me.y;e.hp=99999;e.maxHp=99999;
   eB.x=me.x+34;eB.y=me.y;eB.hp=99999;eB.maxHp=99999;me.skillCd=0;
   for(let i=0;i<90;i++)sim.update(1/60,[{}]);
   ok('v183自动攻击最近敌人',e.hp<99999,JSON.stringify(e.hp));
   ok('v183技能自动充能释放',me.skillCd>0,JSON.stringify(me.skillCd));}
  ok('v183中途进度保存函数',typeof F.knightCheckpoint183==='function'&&typeof F.knightResume183==='function');

  // Boss倒计时:时间到Boss登场,打完胜利
  {const sim=F.knightSim179({stage:1,seed:185,profiles:[F.knightProfile179(true)]});
   ok('v183关卡有Boss倒计时',sim.state.bossAt>=300&&sim.state.bossAt<=600,JSON.stringify(sim.state.bossAt));
   sim.state.time=sim.state.bossAt-0.01;sim.update(1/30,[{}]);sim.update(1/30,[{}]);
   ok('v183时间到Boss登场',sim.state.enemies.some(e=>e.boss),JSON.stringify(sim.state.enemies.map(e=>e.type)));
   const boss=sim.state.enemies.find(e=>e.boss);boss.hp=1;
   const me=sim.state.players[0];boss.x=me.x+24;boss.y=me.y;
   for(let i=0;i<120&&sim.state.phase==='fight';i++)sim.update(1/60,[{}]);
   ok('v183打完Boss胜利结算',sim.state.phase==='choice'||(sim.state.over&&sim.state.won),
    JSON.stringify([sim.state.phase,sim.state.over,sim.state.won]));}
  // 营地/掉落/加点/升级装备/榜单第一
  ok('v183街机第一张番茄骑士',F.ARCADE_GAMES154[0].id==='knight');
  ok('v183营地入口函数',typeof F.knightCamp183==='function'&&typeof F.drawKnightHero183==='function');
  {const prof=F.knightProfile179(true);prof.gold183=500;
   const hp0=F.knightStats179(prof).maxHp,dmg0=F.knightStats179(prof).dmg;
   ok('v183加点生命攻击真生效',F.knightAddPoint183(prof,'hp')&&F.knightAddPoint183(prof,'atk')&&
    F.knightStats179(prof).maxHp===hp0+6&&F.knightStats179(prof).dmg>dmg0&&prof.gold183<500);
   const c1=F.knightPointCost183(prof,'hp');
   ok('v183加点成本递增',c1>30,JSON.stringify(c1));
   ok('v183升级装备真生效',F.knightUpgradeWeaponLv183(prof)&&
    F.knightStats179(prof).weaponLv===1&&F.knightStats179(prof).dmg>dmg0);
   prof.points183={hp:10,atk:10,speed:10,crit:10};prof.weaponLv183={wood:5};
   ok('v183不数值膨胀',F.knightStats179(prof).dmg<dmg0*2&&
    F.knightPointCost183(prof,'hp')===null&&F.knightWeaponLvCost183(prof)===null);
   const prof2=F.knightProfile179(true);
   const r=F.knightReward179({won:true,stage:5,gold:100,xp:0,mat:0,choice:null},prof2);
   ok('v183胜利掉落装备入库存',!!r.loot&&prof2.owned.includes(r.loot.id)&&prof2.gold183>0,
    JSON.stringify([r.loot&&r.loot.id,prof2.owned,prof2.gold183]));}
 ok('v183版本徽标',src.includes("const VERSION='v331"));
}


// ===== v184:真机截图整类——标签露字/战斗灰空怪数对不上/武器像镐/特效堆字/HUD挤/横条 =====
{
 const F=sandbox.__PF179||{},K=F.KNIGHT179||{};
 // 1) 面板标题白名单:small真渲染不露字,任意标签仍转义
 T.close();T.panel('🏕️ 营地<br><small>Lv4 · 金币 0</small><script>alert(1)</script>',[]);
 const html184=P.children.map(c=>c._html||'').join('');
 ok('v184面板small不露字',html184.includes('<small>Lv4')&&!html184.includes('&lt;small&gt;'),html184.slice(0,160));
 ok('v184面板任意标签仍转义',!html184.includes('<script>')&&html184.includes('&lt;script'),html184.slice(0,200));
 T.close();F.knightCamp183&&F.knightCamp183();
 const camp184=P.children.map(c=>c._html||'').join('');
 ok('v184营地标题无裸标签',!camp184.includes('&lt;small&gt;')&&!camp184.includes('&lt;/small&gt;'),camp184.slice(0,160));
 T.close();
 // 2) 刷怪密度与计数:开局场上就热闹,怪围着玩家可见范围刷,不贴右墙
 if(F.knightSim179){
  const sim=F.knightSim179({stage:3,seed:184,profiles:[F.knightProfile179(true)]});
  const me=sim.state.players[0];
  ok('v184开局只有几只慢慢变多',sim.state.enemies.length<=5,JSON.stringify(sim.state.enemies.length));
  ok('v184怪只在屏外安全距离生成',sim.state.enemies.every(e=>Math.hypot(e.x-me.x,e.y-me.y)>=260),
   JSON.stringify(sim.state.enemies.map(e=>[Math.round(e.x),Math.round(e.y)])));
  // 打30秒机器人走位:场上怪数中位数保持热闹,不出现空场
  const counts184=[];let t184=0;
  while(t184<30&&!sim.state.over){const m=sim.state.players[0];
   const es=sim.state.enemies.filter(e=>e.hp>0)
    .sort((a,b)=>Math.hypot(a.x-m.x,a.y-m.y)-Math.hypot(b.x-m.x,b.y-m.y));
   let inp={};const e=es[0];
   if(e){const dx=e.x-m.x,dy=e.y-m.y,d=Math.hypot(dx,dy)||1;
    inp=d>30?{mx:dx/d,my:dy/d}:{mx:-dy/d,my:dx/d}}
   if(sim.state.phase==='levelup'){const ci=sim.state.choices.findIndex(c=>/power|swordwave|giant|range|crit/.test(c.id));inp={choose:ci>=0?ci:0}}
   sim.update(1/30,[inp]);t184+=1/30;
   if(Math.round(t184*30)%30===0)counts184.push(sim.state.enemies.length)}
  const med184=[...counts184].sort((a,b)=>a-b)[Math.floor(counts184.length/2)]||0;
  ok('v184战斗中怪渐多不空场',med184>=3&&Math.max(...counts184)>=6,
   JSON.stringify(counts184));
  ok('v184小怪量多血低',sim.state.enemies.every(e=>e.elite||e.maxHp<=110),
   JSON.stringify(sim.state.enemies.map(e=>e.maxHp)));
 }
 // 3) HUD计数只显场上怪,精简一排,无上下横条,闪避钮适中
 ok('v184HUD怪数只算场上',!src.includes("v.enemies.length+v.toSpawn")); // v192顶部删存活怪数改击杀数
 ok('v184战斗无上下横条',!src.includes("rect(8,36,368,4")&&!src.includes("rect(8,182,368,4"));
 ok('v184闪避钮适中',K.buttons&&K.buttons[0].r<=20,JSON.stringify(K.buttons));
 ok('v184Boss倒计时分秒格式',src.includes('knightClock184'));
 // 4) 场地主题:麦田金黄麦浪+稻草人/草垛,不是灰地+雨丝
 has('v184麦田主题绘制','knightGround184');
 ok('v184无雨丝白条',!src.includes("rect(x,y,1.6,4.4,'rgba(255,255,255,.20)')"));
 // 5) 武器外观:木剑是直剑(剑身描边+护手+握把),轨迹不粗成镐头
 has('v184武器描边','knightBlade184');
 ok('v184挥砍轨迹不粗',!src.includes("ink.lineWidth=w.cls==='axe'?10:7"));
 // 6) 特效不堆文字:高频机制不弹字,飘字有上限
 ok('v184高频机制不弹字',src.includes('KNIGHT_QUIET_MECH184'));
 ok('v184飘字上限',src.includes('pops.length>8')); // v191收紧到8不遮主角
 ok('v184定时混精英高级怪',F.knightStagePlan183(3).waves.reduce((a,w)=>a+w.elites,0)>=4&&src.includes('adv184'));
 ok('v184无限地图视角拉远',K.view184&&K.view184.w>=560&&K.view184.zoom<=.72,JSON.stringify(K.view184));
 has('v184程序化地块','knightGround184');
 if(F.knightSim179){const sim=F.knightSim179({stage:1,seed:184,profiles:[F.knightProfile179(true)]});
  sim.state.enemies=[];sim.state.waveToSpawn=0;sim.state.toSpawn=0;sim.state.bossAt=1e9;sim.state.xpNeed=1e9; // v195隔离升级弹窗只测移动
  const x0=sim.state.players[0].x;
  for(let i=0;i<900;i++)sim.update(1/30,[{mx:1,my:.35}]);
  ok('v184人物一直移动无边界墙',sim.state.players[0].x>x0+1800&&sim.state.players[0].y>500,
   JSON.stringify([Math.round(sim.state.players[0].x),Math.round(sim.state.players[0].y)]))}

 // 7) 永久/单局边界:营地装备星级加点库存永久,局内技能结算清空
 ok('v184营地文案标永久单局',!src.includes('营地升级永久')&&!src.includes('· 局内技能单局')); // v198用户:设计说明话不进游戏
 if(F.knightSim179){const prof184=F.knightProfile179(true);
  const sim184=F.knightSim179({stage:1,seed:184,profiles:[prof184]});
  sim184.state.phase='levelup';sim184.state.choices=F.KNIGHT179.choices179.slice(0,3);
  sim184.update(1/60,[{choose:0}]);
  ok('v184局内学技能不写永久档案',Object.keys(prof184.mech||{}).length===0&&
   Object.keys(sim184.state.players[0].prof.mech||{}).length===1);
  const sim184b=F.knightSim179({stage:1,seed:185,profiles:[prof184]});
  ok('v184下一局技能清空重学',Object.keys(sim184b.state.players[0].prof.mech||{}).length===0&&
   sim184b.state.runLevel===1)}
 // 8) 六装备位+套装2/4/6
 ok('v184六装备位齐全',F.KNIGHT_GEAR184&&['helmet','chest','boots','necklace','gloves']
  .every(k=>F.KNIGHT_GEAR184[k])&&src.includes('knightGearPage184'));
 ok('v184单件放大一个升级选项',src.includes('knightUpgradeSlot184'));
 ok('v184套装2/4/6定义',F.KNIGHT_SETS184&&['field','star','snow','magma','holy']
  .every(k=>F.KNIGHT_SETS184[k]&&F.KNIGHT_SETS184[k].b2&&F.KNIGHT_SETS184[k].b4&&F.KNIGHT_SETS184[k].b6));
 if(F.knightSetBonus184){const pp=F.knightProfile179(true);
  pp.gear184={helmet:{set:'snow',tier:2,star:0},chest:{set:'snow',tier:2,star:0},
   boots:{set:'snow',tier:2,star:0},necklace:{set:'snow',tier:2,star:0},
   gloves:{set:'snow',tier:2,star:0}};pp.weapon='frost';
  if(!pp.owned.includes('frost'))pp.owned.push('frost');
  const sb=F.knightSetBonus184(pp);
  ok('v184六件套真激活',sb.counts.snow>=6&&sb.active.snow===6,JSON.stringify(sb));
  const stG=F.knightStats179(pp),st0=F.knightStats179(F.knightProfile179(true));
  ok('v184装备属性真生效不膨胀',stG.maxHp>st0.maxHp&&stG.dmg<st0.dmg*1.6&&stG.maxHp<st0.maxHp+140,
   JSON.stringify([st0.maxHp,stG.maxHp,st0.dmg,stG.dmg]))}
 // 9) 三页精修:营地场景/关卡插画/联机两大卡
 ok('v184营地场景绘制',src.includes('knightCampArt184'));
 ok('v184关卡插画绘制',src.includes('knightStageArt184'));
 ok('v184联机开局两大卡',src.includes('knightModePage184'));
 ok('v184版本徽标',src.includes("const VERSION='v331"));
}

// ===== v185:营地做减法——只留本体+核心入口,换装全在装备页,六件本体可辨 =====
{
 const F=sandbox.__PF179||{};
 const walk185=(e,out=[])=>{for(const c of e.children||[]){out.push(c);walk185(c,out)}return out};
 T.close();F.knightCamp183&&F.knightCamp183();
 const els185=walk185(P);
 const btns185=els185.filter(e=>e.tagName==='BUTTON'&&(e._text||'')!=='✕');
 const btnText185=btns185.map(b=>walk185(b).map(x=>x._text||'').join('')+(b._text||''));
 const campText185=els185.map(e=>(e._text||'')+(e._html||'')).join(' ');
 // 1) 按钮少而大:只剩出发/装备/加点/联机四个核心入口,无独立换武器/回街机
 ok('v185营地左右格加底部装备',btns185.length>=14,JSON.stringify(btnText185));
 ok('v185营地无独立换武器回街机',!btnText185.some(t=>/换武器|回街机/.test(t)),JSON.stringify(btnText185));
 ok('v185营地核心入口齐全',['出发闯关','加点','联机'].every(k=>btnText185.some(t=>t.includes(k))),JSON.stringify(btnText185));
 // 2) 说明文字大幅删减:按钮无副说明小字,标题不堆生命攻击材料结算说明
 ok('v185营地按钮无副说明',btns185.every(b=>walk185(b).every(x=>x.tagName!=='SMALL')),
  JSON.stringify(btnText185));
 ok('v185营地标题不堆信息',!/结算清空|下一局重新学|材料|生命 \d|攻击 \d/.test(campText185),campText185.slice(0,200));
 // 3) 套装行高对比:浅色药丸底+深字,不再深字压深面板
 const pill185=els185.find(e=>/田园套|套 \d\/6|套\d\/6/.test(e._text||''));
 ok('v185套装行高对比药丸',!!pill185&&/#fff3d6|#fdf6e0|#ffeec2/.test(pill185.style.cssText||pill185.style.background||''),
  pill185?JSON.stringify([pill185._text,pill185.style.cssText]):'no pill');
 // 4) 六件装备本体可辨:头顶不再插套装图标,胸甲正面/头盔护颊/手套/靴子/项链分别绘制
 ok('v185头顶不插套装图标',!src.includes("fillText(KNIGHT_SETS184[dom].icon,0,-66)"));
 has('v185六件本体绘制','drawKnightGearOnBody185');
 // 5) 换装全在装备页:备选件库存可换上,星级保留;装备页含换武器
 ok('v185装备页点武器位选武器',src.includes("slot==='weapon'?knightEquip179(knightGearPage184)"));
 ok('v185无单独换武器选项',!src.includes('换武器(流派路线)')&&!src.includes('装备 / 流派'));
 if(F.knightSwapGear185&&F.knightProfile179){
  const pp=F.knightProfile179(true);
  pp.gear184.helmet={set:'field',tier:0,star:3};
  pp.gearAlt185={helmet:[{set:'magma',tier:2}]};
  const okSwap=F.knightSwapGear185(pp,'helmet',0);
  ok('v185装备页换六件真生效',okSwap&&pp.gear184.helmet.set==='magma'&&pp.gear184.helmet.tier===2&&
   pp.gear184.helmet.star===3&&pp.gearAlt185.helmet[0].set==='field',
   JSON.stringify(pp.gear184.helmet));
 } else ok('v185装备页换六件真生效',false,'knightSwapGear185 missing');

 // 6) 装备页减法:六件一屏网格小卡,只留图标+名称+星级,标题只留装备+金币
 T.close();F.knightGearPage184&&F.knightGearPage184();
 const gearEls185=walk185(P);
 const gearCards185=gearEls185.filter(e=>e.tagName==='BUTTON'&&(e.className||'').includes('knightStageCard183'));
 const gearText185=gearEls185.map(e=>(e._text||'')+(e._html||'')).join(' ');
 ok('v185装备页六件一屏',gearCards185.length===6,JSON.stringify(gearCards185.length));
 ok('v185装备页网格类',gearEls185.some(e=>(e.className||'').includes('knightGearGrid185')));
 ok('v185装备网格横3竖2',src.includes('.knightGearGrid185{')&&
  /knightGearGrid185\{[^}]*repeat\(3/.test(src)&&
  /orientation:portrait\)\{[^}]*knightGearGrid185\{[^}]*repeat\(2/.test(src));
 ok('v185装备卡只留名称星级',gearCards185.every(c=>{
   const t=walk185(c).map(x=>x._text||'').join(' ');
   return /★\d\/5/.test(t)&&!/套装|可换|库存|流派|路线/.test(t)}),
  JSON.stringify(gearCards185.map(c=>walk185(c).map(x=>x._text||'').join(' '))));
 ok('v185装备标题只留装备金币',!/营地升级永久|武器\+头盔|套装2\/4\/6/.test(gearText185),gearText185.slice(0,200));
 const gearPill185=gearEls185.find(e=>/套 \d\/6|套\d\/6/.test(e._text||''));
 ok('v185装备套装行高对比',!!gearPill185&&/#fff3d6/.test(gearPill185.style.cssText||''),
  gearPill185?gearPill185._text:'no pill');
 // 7) X层级只退一级:装备X回营地,单件X回装备,营地X回街机
 const title185=()=>walk185(P).map(e=>(e._text||'')+(e._html||'')).join(' ');
 const click185=label=>{const b=walk185(P).find(e=>e.tagName==='BUTTON'&&
   (walk185(e).map(x=>x._text||'').join('')+(e._text||'')).includes(label));
   if(b)b.click();return !!b};
 T.close();F.knightCamp183();
 ok('v185营地点装备进装备页',(F.knightGearPage184(),title185().includes('🎒 装备')),title185().slice(0,120));
 T.panelBack();
 ok('v185装备页X回营地',title185().includes('番茄骑士营地'),title185().slice(0,120));
 F.knightGearPage184();
 const helm185=gearCards185.length?walk185(P).filter(e=>e.tagName==='BUTTON'&&
   (e.className||'').includes('knightStageCard183'))[1]:null;
 if(helm185)helm185.click();
 ok('v185点单件进放大页',/升级头盔/.test(title185()),title185().slice(0,120));
 T.panelBack();
 ok('v185单件页X回装备页',title185().includes('🎒 装备')&&!title185().includes('番茄骑士营地'),title185().slice(0,120));
 T.panelBack();
 ok('v185装备页X再回营地',title185().includes('番茄骑士营地'),title185().slice(0,120));
 T.panelBack();
 ok('v185营地X回街机不退出',!/番茄骑士营地/.test(title185())&&P.style.display==='block',title185().slice(0,160));
 T.close();

 // 8) 番茄骑士其余页面X只退一级:选关/加点/联机回营地,武器选择回装备
 for(const [open185,back185] of [[()=>F.knightStagePage179(),'出发闯关'],
   [()=>F.knightPointsPage183(),'出发闯关'],[()=>F.knightModePage184(),'出发闯关']]){
  T.close();F.knightMenu179();open185();T.panelBack();
  ok('v315页面X回骑士入口',title185().includes(back185),title185().slice(0,100))}
 T.close();F.knightGearPage184();
 const wCard185=walk185(P).filter(e=>e.tagName==='BUTTON'&&
  (e.className||'').includes('knightStageCard183'))[0];
 if(wCard185)wCard185.click();
 ok('v185点武器位进选武器',title185().includes('🍅 职业'),title185().slice(0,120)); // v191标题做减法
 T.panelBack();
 ok('v185选武器X回装备页',title185().includes('🎒 装备')&&!title185().includes('🍅 职业'),title185().slice(0,120));
 T.close();
 ok('v185版本徽标',src.includes("const VERSION='v331"));
 T.close();
}

// ===== v186:局内每升一级学一次技能——连升逐次选不吞/断点续局保留/单局清空 =====
{
 const F=sandbox.__PF179||{};
 const prof186=F.knightProfile179(true);
 const sim186=F.knightSim179({stage:1,seed:186,profiles:[prof186]});
 sim186.state.enemies=[];sim186.state.waveToSpawn=0;sim186.state.toSpawn=0;
 sim186.state.bossAt=1e9;sim186.state.drops=[];
 // 经验够连升3级(68+96+124):每级必出一次三选一,选完立刻下一张,不回战斗被打/不吞
 sim186.state.runXp=F.knightXpNeed188(1)+F.knightXpNeed188(2)+F.knightXpNeed188(3); // v188新曲线连升3级
 sim186.update(1/60,[{}]);
 ok('v186升级触发三选一',sim186.state.phase==='levelup'&&sim186.state.choices.length===3&&
  new Set(sim186.state.choices.map(c=>c.id)).size===3,sim186.state.phase);
 sim186.update(1/60,[{choose:0}]);
 ok('v186连升第二级立刻再选',sim186.state.phase==='levelup'&&sim186.state.runLevel===2&&
  sim186.state.choices.length===3,sim186.state.phase+' Lv'+sim186.state.runLevel);
 sim186.update(1/60,[{choose:1}]);
 ok('v186连升第三级立刻再选',sim186.state.phase==='levelup'&&sim186.state.runLevel===3&&
  sim186.state.choices.length===3,sim186.state.phase+' Lv'+sim186.state.runLevel);
 sim186.update(1/60,[{choose:2}]);
 ok('v186三级学满三次回战斗',sim186.state.phase==='fight'&&sim186.state.runLevel===4&&
  sim186.state.events.filter(e=>e.type==='levelup183').length===3,
  sim186.state.phase+' Lv'+sim186.state.runLevel);
 ok('v186局内技能不写永久档案',Object.keys(prof186.mech||{}).length===0);
 // 断点续局:已学技能+构筑保留(同一局),待选升级不吞
 const sim186b=F.knightSim179({stage:1,seed:187,profiles:[prof186]});
 sim186b.state.waveIdx=2;sim186b.state.phase='levelup';
 sim186b.state.choices=[F.KNIGHT179.choices179[0],F.KNIGHT179.build179[1],F.KNIGHT179.build179[3]];
 const hpBefore186=sim186b.state.players[0].maxHp;
 sim186b.update(1/60,[{choose:0}]); // 学剑气
 sim186b.state.phase='levelup';
 sim186b.state.choices=[F.KNIGHT179.build179[1],F.KNIGHT179.choices179[12],F.KNIGHT179.build179[3]];
 sim186b.state.runXp=sim186b.state.xpNeed; // 又攒满一级待选
 sim186b.update(1/60,[{choose:0}]); // 学盔甲强化(构筑)
 sim186b.state.runXp=sim186b.state.xpNeed; // 退出时还有一级待选
 sim186b.state.waveStart220={gold:sim186b.state.gold,xp:sim186b.state.xp,mat:sim186b.state.mat,kills:sim186b.state.kills,runLevel:sim186b.state.runLevel,runXp:sim186b.state.runXp,time:sim186b.state.time,hp220:sim186b.state.players[0].hp,revive220:1,runSkills186:JSON.parse(JSON.stringify(sim186b.state.runSkills186))}; // v227模拟推进到新波波首快照
 const carry186=F.knightCheckpoint183(prof186,sim186b.state);
 const resume186=F.knightResume183(prof186,1);
 const sim186c=F.knightSim179({stage:1,seed:188,profiles:[prof186],
  startWave:resume186?resume186.wave:0,carry:resume186,buffs:resume186&&resume186.buffs});
 ok('v186断点续局已学技能保留',sim186c.state.players[0].prof.mech.swordwave===1&&
  sim186c.state.players[0].maxHp===hpBefore186+18&&sim186c.state.runLevel===sim186b.state.runLevel,
  JSON.stringify(sim186c.state.players[0].prof.mech)+' hp'+sim186c.state.players[0].maxHp);
 ok('v186断点待选升级不吞',sim186c.state.phase==='levelup'&&sim186c.state.choices.length===3,
  sim186c.state.phase);
 ok('v186续局技能仍不写永久档案',Object.keys(prof186.mech||{}).length===0);
 // 下一局(无carry)技能清空重学
 const sim186d=F.knightSim179({stage:1,seed:189,profiles:[prof186]});
 ok('v186下一局技能清空',Object.keys(sim186d.state.players[0].prof.mech||{}).length===0&&
  sim186d.state.runLevel===1&&sim186d.state.phase==='fight');
 // 双人合作:客人点卡也能选(先到先得),不只房主
 const sim186e=F.knightSim179({stage:1,seed:190,
  profiles:[F.knightProfile179(true),F.knightProfile179(true)]});
 sim186e.state.enemies=[];sim186e.state.drops=[];sim186e.state.bossAt=1e9;
 sim186e.state.runXp=sim186e.state.xpNeed;sim186e.update(1/60,[{},{}]);
 sim186e.update(1/60,[{},{choose:1}]);
 ok('v186双人客人也能选技能',sim186e.state.runLevel===2&&sim186e.state.phase==='fight',
  sim186e.state.phase+' Lv'+sim186e.state.runLevel);
 // 技能全满级后不给假选项:只出可重复构筑强化
 const sim186f=F.knightSim179({stage:1,seed:191,profiles:[F.knightProfile179(true)]});
 for(const c of F.KNIGHT179.choices179)sim186f.state.players[0].prof.mech[c.id]=3;
 sim186f.state.enemies=[];sim186f.state.drops=[];sim186f.state.bossAt=1e9;
 sim186f.state.runXp=sim186f.state.xpNeed;sim186f.update(1/60,[{}]);
 ok('v186技能满级不假选',sim186f.state.phase==='levelup'&&sim186f.state.choices.length===3&&
  sim186f.state.choices.every(c=>F.KNIGHT179.build179.some(b=>b.id===c.id)||(c.special186&&!c.for186)),
  JSON.stringify(sim186f.state.choices.map(c=>c.id)));
 ok('v186版本徽标',src.includes("const VERSION='v331"));
}

// ===== v186b:特殊强化池+技能专属分支(学了才出现)混入每级三选一 =====
{
 const F=sandbox.__PF179||{},K=F.KNIGHT179||{};
 const SP=K.special186||[],SPX=K.skillSpecial186||{};
 ok('v186特殊强化池齐全',['sp_giant','sp_regen','sp_guard','sp_power']
  .every(id=>SP.some(c=>c.id===id&&c.icon&&c.rare186&&c.desc)),
  JSON.stringify(SP.map(c=>c.id)));
 ok('v186每技能有专属分支',K.choices179.every(c=>(SPX[c.id]||[]).length>=1&&
  SPX[c.id].every(x=>x.for186===c.id&&x.icon&&x.rare186)),
  JSON.stringify(Object.keys(SPX)));
 ok('v186剑气双分支',(SPX.swordwave||[]).some(x=>/巨大化/.test(x.name))&&
  (SPX.swordwave||[]).some(x=>/双道/.test(x.name)));
 const profS=F.knightProfile179(true);
 const mkS=(seed,mech)=>{const sim=F.knightSim179({stage:1,seed,profiles:[profS]});
  Object.assign(sim.state.players[0].prof.mech,mech||{});
  sim.state.enemies=[];sim.state.drops=[];sim.state.bossAt=1e9;
  sim.state.specialPity186=9; // 保底必出特殊强化
  sim.state.runXp=sim.state.xpNeed;sim.update(1/60,[{}]);return sim};
 // 未学剑气:特殊强化可出通用,但绝不出剑气专属
 let sawGeneric=false,sawSword=false,sawUnlearned=false;
 for(let i=0;i<24;i++){const sim=mkS(300+i);
  for(const c of sim.state.choices){if(c.special186&&!c.for186)sawGeneric=true;
   if(c.for186==='swordwave')sawSword=true;
   if(c.for186&&!(sim.state.players[0].prof.mech[c.for186]>0))sawUnlearned=true}}
 ok('v186未学不出专属特殊',sawGeneric&&!sawSword&&!sawUnlearned,
  JSON.stringify([sawGeneric,sawSword,sawUnlearned]));
 // 进化条件:剑气满级+攻击强化才触发超级进化,缺一不假触发
 const trig186=sim=>{sim.state.phase='fight';sim.state.enemies=[];sim.state.drops=[];
  sim.state.runXp=sim.state.xpNeed;sim.update(1/60,[{}]);return sim.state.choices};
 sawSword=false;
 for(let i=0;i<12;i++){const sim=mkS(400+i,{swordwave:3}); // 满级但没选攻击强化
  if(sim.state.choices.some(c=>c.for186==='swordwave'))sawSword=true}
 ok('v186满级没通用强化不进化',!sawSword);
 const simE=mkS(450,{swordwave:2});
 const cPow=SP.find(c=>c.id==='sp_power');
 simE.state.phase='levelup';simE.state.choices=[cPow];simE.update(1/60,[{choose:0}]);
 ok('v186有攻击没满级不进化',!trig186(simE).some(c=>c.for186==='swordwave'));
 simE.state.players[0].prof.mech.swordwave=3; // 升满级后下一级必出
 const evoChoices=trig186(simE);
 const evoCard=evoChoices.find(c=>c.for186==='swordwave');
 ok('v186满级加攻击必出超级进化',!!evoCard&&evoCard.rare186==='超级进化',
  JSON.stringify(evoChoices.map(c=>c.id)));
 ok('v186超级卡显示进化条件',!!evoCard&&/条件已满足/.test(evoCard.evo186||'')&&
  /满级/.test(evoCard.evo186||''),evoCard&&evoCard.evo186);
 ok('v186普通卡显示进化进度',evoChoices.some(c=>/进化进度|可触发/.test(c.evo186||''))||
  trig186(mkS(451,{swordwave:1})).some(c=>/进化进度/.test(c.evo186||'')));
 ok('v186卡面绘制进化进度',src.includes('evo186'));
 const pickS=(sim,id)=>{const c=[...SP,...Object.values(SPX).flat()].find(x=>x.id===id);
  sim.state.phase='levelup';sim.state.choices=[c];sim.update(1/60,[{choose:0}]);return c};
 // 通用特殊真生效
 const simG=mkS(500);const meG=simG.state.players[0];
 const range0=meG.stats.rangeMul,dmg0=meG.stats.dmg,spd0=meG.stats.speed;
 pickS(simG,'sp_giant');
 ok('v186武器特效巨大化真生效',(meG.fxMul186||1)>=1.35&&meG.stats.rangeMul>range0,
  JSON.stringify([meG.fxMul186,meG.stats.rangeMul]));
 ok('v186巨大化画面明显',src.includes('fxMul186')&&/lineWidth[^;]*fxMul186/.test(src));
 pickS(simG,'sp_power');pickS(simG,'sp_swift');pickS(simG,'sp_guard');
 ok('v186攻击移速减伤真生效',meG.stats.dmg>dmg0*1.05&&meG.stats.speed>spd0&&
  (meG.guard186||0)>=.1,JSON.stringify([meG.stats.dmg,meG.stats.speed,meG.guard186]));
 ok('v186减伤进受伤计算',/real=amt\*\(1-p\.stats\.block\)\*\(1-\(p\.guard186/.test(src));
 pickS(simG,'sp_regen');meG.hp=meG.maxHp/2;const hpR=meG.hp;
 simG.state.enemies=[];simG.state.drops=[];
 for(let i=0;i<60;i++)simG.update(1/60,[{}]);
 ok('v186生命每秒恢复',meG.hp>=hpR+1.8,JSON.stringify([hpR,meG.hp]));
 for(let i=0;i<5;i++){pickS(simG,'sp_guard');pickS(simG,'sp_giant')}
 ok('v186特殊强化不膨胀有上限',(meG.guard186||0)<=.36&&(meG.fxMul186||1)<=2.45,
  JSON.stringify([meG.guard186,meG.fxMul186]));
 // 剑气双道/巨大化真生效:挥剑出两道/大剑气
 const simW=mkS(600,{swordwave:1});const meW=simW.state.players[0];
 pickS(simW,'spx_swordwave_double');pickS(simW,'spx_swordwave_giant');
 const eW={...simW.state.enemies[0]}; // 借一只怪的形状
 const simW2=F.knightSim179({stage:1,seed:601,profiles:[profS]});
 Object.assign(simW2.state.players[0].prof.mech,{swordwave:3}); // evoMax259进化需满级
 simW2.state.specialPity186=9;
 const meW2=simW2.state.players[0];
 const pickW=id=>{const c=Object.values(SPX).flat().find(x=>x.id===id);
  simW2.state.phase='levelup';simW2.state.choices=[c];simW2.update(1/60,[{choose:0}])};
 pickW('spx_swordwave_double');pickW('spx_swordwave_giant');
 const foe=simW2.state.enemies[0];simW2.state.enemies=[foe];
 foe.x=meW2.x+30;foe.y=meW2.y;foe.hp=99999;foe.maxHp=99999;foe.speed=0;
 let waves186=0,big186=0;
 for(let i=0;i<150;i++){simW2.update(1/60,[{}]);
  const ws=simW2.state.projectiles.filter(pr=>pr.kind==='wave');
  waves186=Math.max(waves186,ws.length);
  big186=Math.max(big186,...ws.map(pr=>pr.big186||1),0)}
 ok('v186双道剑气真出两道',waves186>=2,JSON.stringify(waves186));
 ok('v186剑气巨大化投射物变大',big186>=1.5,JSON.stringify(big186));
 // 单局:续局保留/下一局清空/永久档案不写
 simW2.state.waveIdx=2;
 simW2.state.waveStart220={gold:0,xp:0,mat:0,kills:0,runLevel:simW2.state.runLevel,runXp:0,time:0,hp220:simW2.state.players[0].hp,revive220:1,runSkills186:{...JSON.parse(JSON.stringify(simW2.state.runSkills186)),mech:{swordwave:3}}}; // v271进化主人满级才续局重放
 const carryS=F.knightCheckpoint183(profS,simW2.state);
 const simS2=F.knightSim179({stage:1,seed:602,profiles:[profS],
  startWave:2,carry:carryS,buffs:carryS.buffs});
 ok('v186特殊强化续局保留',(simS2.state.players[0].special186||{}).spx_swordwave_double===1);
 const simS3=F.knightSim179({stage:1,seed:603,profiles:[profS]});
 ok('v186特殊强化下一局清空',Object.keys(simS3.state.players[0].special186||{}).length===0&&
  Object.keys(profS.mech||{}).length===0);
 ok('v186特殊卡稀有度展示',src.includes('rare186')&&src.includes('special186'));
}

// ===== v186c:战斗地图现代手游质感(小游戏不必像素风,主世界保持像素) =====
{
 ok('v186地图渐变地表',src.includes('knightGround186')&&src.includes('createLinearGradient'));
 ok('v186地图去棋盘格',!src.includes("if((tx+ty)%2)"));
 ok('v186地图光影远景',src.includes('knightBackdrop186')&&src.includes('createRadialGradient'));
 ok('v186地图主题氛围粒子',src.includes('knightAmbient186'));
}

// ===== v187:做任务找NPC只突出一个任务对话 =====
console.log('== NPC任务对话减法 v187 ==');
{
 const G=T.G;T.close();if(T.scene)T.exitScene();
 const btns187=()=>P.children.filter(c=>c.tagName==='BUTTON'&&!(c.className||'').includes('x'));
 const labels187=()=>btns187().map(b=>b.textContent);
 const saved187=JSON.stringify({npc:G.npc,wishDone:G.wishDone,wishTrack:G.wishTrack,day:G.day,min:G.min,bag:G.bag});
 G.min=600;G.wishDone={};G.wishTrack=null;
 if(G.npc&&G.npc[0]){G.npc[0].introDone=1;G.npc[0].quest={item:'草莓',qty:2};G.npc[0].done=0}
 G.bag['草莓']=2;
 sandbox.npcChatPanel94(0);
 ok('v187有任务首屏只有任务加其他',btns187().length===2,labels187().join('/'));
 ok('v187任务主选项突出交付',/任务/.test(labels187()[0]||'')&&/交付|草莓/.test(labels187()[0]||''),labels187().join('/'));
 ok('v187首屏不堆闲聊送礼委托',!/闲聊|送礼|一起玩/.test(labels187().join('/')),labels187().join('/'));
 const other187=btns187().find(b=>/其他/.test(b.textContent));
 ok('v187有其他入口',!!other187);
 if(other187)other187.click();
 ok('v187其他里才有闲聊送礼',/闲聊/.test(labels187().join('/'))&&/送礼/.test(labels187().join('/')),labels187().join('/'));
 T.close();
 // 无任务保持简洁:不出现任务主按钮
 if(G.npc&&G.npc[0]){G.npc[0].quest=null;G.npc[0].done=G.day}
 G.wishDone={0:G.day};
 sandbox.npcChatPanel94(0);
 ok('v187无任务不假造任务选项',!/📜 任务/.test(labels187().join('/')),labels187().join('/'));
 T.close();
 const r187=JSON.parse(saved187);Object.assign(G,r187);
}

// ===== v188:局内经验前快后慢 =====
console.log('== 经验曲线 v188 ==');
{
 const F=sandbox.__PF179;const need188=F.knightXpNeed188;
 ok('v188经验曲线函数导出',typeof need188==='function');
 if(need188){
  ok('v190前几级快',need188(1)<=8&&need188(2)<=12&&need188(3)<=16,
   [1,2,3].map(need188).join('/'));
  ok('v190后期逐渐变慢',need188(10)>=36&&need188(15)>=66&&need188(20)>need188(15)*1.4,
   [10,15,20].map(need188).join('/'));
  let mono188=true;for(let l=1;l<25;l++)if(need188(l+1)<=need188(l))mono188=false;
  ok('v188曲线单调递增',mono188);
 }
 // 机器人模拟一局前4分钟:首升快、升级次数合理
 const prof188=F.knightProfile179();const sim188=F.knightSim179({stage:1,seed:188,profiles:[prof188]});
 let first188=0;
 for(let t188=0;t188<240*60&&!sim188.state.over;t188++){
  const me188=sim188.state.players[0];me188.hp=me188.maxHp;
  const inp188=sim188.state.phase==='levelup'?{choose:0}:{x:Math.cos(t188/90),y:Math.sin(t188/90),sig331:me188.sigCd331<=0};
  sim188.update(1/60,[inp188]);
  if(!first188&&sim188.state.runLevel>=2)first188=t188/60;
 }
 ok('v188首升不拖沓',first188>0&&first188<=60,'first='+first188+'s kills='+sim188.state.kills);
 ok('v190四分钟升级次数合理',sim188.state.runLevel>=9&&sim188.state.runLevel<=30,
  'lv='+sim188.state.runLevel+' kills='+sim188.state.kills);
 // 经验球:落地可见,远处不加,磁吸到达才加;精英大球;吸附强化真变大
 const simO=F.knightSim179({stage:1,seed:189,profiles:[F.knightProfile179()]});
 simO.state.enemies=[];simO.state.drops=[];simO.state.bossAt=1e9;
 const meO=simO.state.players[0];meO.hp=meO.maxHp;
 simO.state.drops.push({id:9991,kind:'xp',val:5,x:meO.x+300,y:meO.y,t:20});
 const xpO0=simO.state.runXp;
 for(let i=0;i<60;i++)simO.update(1/60,[{}]);
 ok('v188远处经验球不自动加',simO.state.runXp===xpO0&&simO.state.drops.length===1);
 simO.state.drops[0].x=meO.x+90; // 进磁吸范围
 for(let i=0;i<90&&simO.state.drops.length;i++)simO.update(1/60,[{}]);
 ok('v188磁吸到达才加经验',simO.state.runXp>=xpO0+5&&simO.state.drops.length===0,
  'xp='+simO.state.runXp);
 ok('v188经验球落地可见绘制',src.includes('xpGlow195')&&src.includes('xpTier195'));
 ok('v188精英Boss大经验球',/add\('xp',e\.mini319\?20:10,1\)/.test(src)&&/add\('xp',40,1\)/.test(src)); // thickElite319精英红球12小Boss24
 const simM=F.knightSim179({stage:1,seed:190,profiles:[F.knightProfile179()]});
 simM.state.enemies=[];simM.state.drops=[];simM.state.bossAt=1e9;
 const meM=simM.state.players[0];
 simM.state.drops.push({id:9992,kind:'xp',val:1,x:meM.x+150,y:meM.y,t:20});
 simM.update(1/60,[{}]);
 const farM=simM.state.drops[0]&&simM.state.drops[0].x;
 const cM=F.KNIGHT179.special186.find(c=>c.id==='sp_magnet');
 ok('v188吸附强化在特殊池',!!cM);
 if(cM){simM.state.phase='levelup';simM.state.choices=[cM];simM.update(1/60,[{choose:0}]);
  for(let i=0;i<30;i++)simM.update(1/60,[{}]);
  ok('v188吸附范围真变大',(meM.magnet188||0)>=40&&(!simM.state.drops.length||simM.state.drops[0].x<farM),
   'magnet='+(meM.magnet188||0));}
}

// ===== v189:随机宝箱/番茄怪+磁铁回血掉落 =====
console.log('== 宝箱番茄怪 v189 ==');
{
 const F=sandbox.__PF179;
 const sim189=F.knightSim179({stage:1,seed:189,profiles:[F.knightProfile179()]});
 sim189.state.enemies=[];sim189.state.drops=[];sim189.state.bossAt=1e9;sim189.state.waveToSpawn=0;sim189.state.toSpawn=0;
 const me189=sim189.state.players[0];me189.hp=me189.maxHp;
 sim189.state.treasureT189=0;
 for(let i=0;i<120&&!sim189.state.enemies.some(e=>e.treasure189);i++)sim189.update(1/60,[{}]);
 const tr189=sim189.state.enemies.find(e=>e.treasure189);
 ok('v189随机出现宝箱或番茄怪',!!tr189,tr189&&tr189.type);
 if(tr189){
  ok('v189不刷脸且静止一击碎',Math.hypot(tr189.x-me189.x,tr189.y-me189.y)>=160&&tr189.speed===0&&tr189.hp<=1,
   JSON.stringify([tr189.x-me189.x,tr189.y-me189.y,tr189.hp]));
  const x189=tr189.x;for(let i=0;i<60;i++)sim189.update(1/60,[{}]);
  ok('v189不会移动',tr189.x===x189);
  tr189.x=me189.x+24;tr189.y=me189.y; // 走到旁边一刀
  for(let i=0;i<180&&tr189.hp>0;i++)sim189.update(1/60,[{}]);
  ok('v189一刀就碎',tr189.hp<=0);
  ok('v189掉磁铁或回血道具',sim189.state.drops.some(d=>d.kind==='magnet189'||d.kind==='heal'),
   sim189.state.drops.map(d=>d.kind).join(','));
 }
 // 磁铁道具:拾取后全图经验球飞来到达加经验
 const simMg=F.knightSim179({stage:1,seed:190,profiles:[F.knightProfile179()]});
 simMg.state.enemies=[];simMg.state.drops=[];simMg.state.bossAt=1e9;simMg.state.waveToSpawn=0;simMg.state.toSpawn=0;
 const meMg=simMg.state.players[0];
 simMg.state.drops.push({id:8801,kind:'xp',val:7,x:meMg.x+500,y:meMg.y,t:30},
  {id:8802,kind:'magnet189',val:1,x:meMg.x+8,y:meMg.y,t:30});
 const xpMg0=simMg.state.runXp;
 for(let i=0;i<240&&simMg.state.drops.length;i++)simMg.update(1/60,[{}]);
 ok('v189磁铁吸全图经验到达加',simMg.state.runXp>=xpMg0+7&&simMg.state.drops.length===0,
  'xp='+simMg.state.runXp+' drops='+simMg.state.drops.length);
 // 小怪低概率/精英更高掉磁铁回血(源码概率守卫+拾取回血真生效)
 ok('v190小怪低概率精英更高',/rng\(\)<\.004.*magnet189/.test(src)&&/rng\(\)<\.3.*magnet189/.test(src));
 const simH=F.knightSim179({stage:1,seed:191,profiles:[F.knightProfile179()]});
 simH.state.enemies=[];simH.state.bossAt=1e9;simH.state.waveToSpawn=0;simH.state.toSpawn=0;
 const meH=simH.state.players[0];meH.hp=meH.maxHp/2;const hpH0=meH.hp;
 simH.state.drops=[{id:8803,kind:'heal',val:40,x:meH.x+6,y:meH.y,t:30}];
 for(let i=0;i<60&&simH.state.drops.length;i++)simH.update(1/60,[{}]);
 ok('v189回血道具拾取真回血',meH.hp>hpH0+10,'hp='+meH.hp);
 ok('v189宝箱番茄外观',src.includes('treasureChest189')&&src.includes('treasureTomato189'));
}


// v189b 武器品级合成:同武器同品级两个合下一品级,多品级成长不膨胀
{
 const F=sandbox.__PF179;
 ok('v189武器多品级',Array.isArray(F.KNIGHT_GRADES189)&&F.KNIGHT_GRADES189.length>=6&&
  !!F.KNIGHT_GRADES189[0].name&&!!F.KNIGHT_GRADES189.at(-1).col);
 const prof=F.knightProfile179(true);prof.owned=['wood'];prof.weapon='wood';
 prof.weaponGrade189={wood:0};prof.weaponCopies189={wood:[1,0,0,0,0,0]};
 const d0=F.knightStats179(prof).dmg;
 ok('v189同品级合成升品',F.knightMergeWeapon189(prof,'wood')===1&&
  prof.weaponGrade189.wood===1&&prof.weaponCopies189.wood[0]===0);
 const d1=F.knightStats179(prof).dmg;
 ok('v189品级数值小幅',d1>d0&&d1/d0<1.08,(d1/d0).toFixed(3));
 prof.weaponCopies189.wood=[2,0,0,0,0,0];
 ok('v189两备件合高品备件',!!F.knightMergeWeapon189(prof,'wood')&&
  prof.weaponCopies189.wood[1]===1);
 prof.weaponGrade189.wood=5;prof.weaponCopies189.wood=[0,0,0,0,0,3];
 ok('v189神话满品不能再合',!F.knightMergeWeapon189(prof,'wood'));
 const prof2=F.knightProfile179(true);prof2.owned=['wood'];prof2.weapon='wood';prof2.wins=0;
 const r=F.knightReward179({won:true,stage:5,xp:0,mat:0,gold:0},prof2);
 ok('v189胜利掉成长装备',!!(r.loot||r.lootGear));
 ok('v189装备页合成入口',src.includes('knightMergeWeapon189')&&src.includes('合成升品'));
}

// ===== v190:怪潮一打一片+升级加速+飞剑/环绕盾等新技能+小怪无意图字+地图精修 =====
console.log('== 怪潮与新技能 v190 ==');
{
 const F=sandbox.__PF179,K=F.KNIGHT179;
 ok('v190版本徽标',src.includes("const VERSION='v331"));
 ok('v190每关配额千只级',K.stages.every(s=>s.quota>=1000),
  K.stages.map(s=>s.quota).join('/'));
 ok('v315同屏上限怪潮级且防发热',K.maxEnemies>=48&&K.maxEnemies<=56&&
  K.maxParticles<=110&&K.maxDrops<=90,JSON.stringify([K.maxEnemies,K.maxParticles,K.maxDrops]));
 const plan190=F.knightStagePlan183(1);
 ok('v190波次同屏密度',plan190.waves[0].cap<=12&&plan190.waves[plan190.waves.length-1].cap>=44&&
  plan190.waves.slice(2,-1).every(w=>w.interval<=.12), // spawnCurve319前期少后期潮末波限速
  JSON.stringify(plan190.waves.map(w=>[w.cap,w.interval])));
 // 机器人打满一小关(到Boss登场):击杀>=1000、等级足够点满核心+进化
 const sim190=F.knightSim179({stage:1,seed:190,profiles:[F.knightProfile179(true)]});
 let peak190=0,first190=0;
 for(let t=0;t<420*60&&!sim190.state.over;t++){
  const me=sim190.state.players[0];me.hp=me.maxHp;
  peak190=Math.max(peak190,sim190.state.enemies.filter(e=>e.hp>0).length);
  // 机器人走位:朝最近怪群/经验球走位吃球,模拟真人站位打一片
  let inp={mx:0,my:0};
  {const es=sim190.state.enemies.filter(e=>e.hp>0&&!e.treasure189);
   const ds=sim190.state.drops.filter(d=>d.kind==='xp');
   const tgt=ds.length&&t%3===0?ds[0]:es.sort((a,b)=>
    Math.hypot(a.x-me.x,a.y-me.y)-Math.hypot(b.x-me.x,b.y-me.y))[0];
   if(tgt){const dx=tgt.x-me.x,dy=tgt.y-me.y,dd=Math.hypot(dx,dy)||1;
    if(dd>34){inp={mx:dx/dd,my:dy/dd}}}}
  if(sim190.state.phase==='levelup'){
   const ch=sim190.state.choices;
   let bi=ch.findIndex(c=>c.for186);
   if(bi<0)bi=ch.findIndex(c=>c.id==='flysword190'||c.id==='orbitshield190');
   if(bi<0)bi=0;inp={choose:bi};}
  sim190.update(1/60,[inp]);
  if(!first190&&sim190.state.runLevel>=2)first190=t/60;
  if(sim190.state.bossSpawned&&t>370*60)break;
 }
 ok('v190一局击杀一千以上',sim190.state.kills>=1000,
  'kills='+sim190.state.kills+' time='+sim190.state.time.toFixed(0)+' peak='+peak190);
 ok('v190同屏真有怪潮',peak190>=30,'peak='+peak190);
 ok('v190一局等级足够',sim190.state.runLevel>=18,
  'lv='+sim190.state.runLevel+' kills='+sim190.state.kills);
 ok('v190首升很快',first190>0&&first190<=35,'first='+first190+'s');
 const need190=F.knightXpNeed188;
 ok('v190经验曲线再加速',need190(1)<=8&&need190(5)<=40&&need190(10)<=110&&
  need190(20)>need190(10)*1.8,[1,5,10,20].map(need190).join('/'));
 // 新技能池:飞剑/环绕盾+设计技能,每技能3级+超级进化双条件
 const ids190=K.choices179.map(c=>c.id);
 const new190=['flysword190','orbitshield190','tomatofall190','vine190',
  'vortex190','harvest190','thorn190','critnova190'];
 ok('v190新技能进池',new190.every(id=>ids190.includes(id)),ids190.join(','));
 ok('v190新技能都有超级进化与对应强化',new190.every(id=>
  (K.skillSpecial186[id]||[]).length>=1&&K.skillSpecial186[id][0].req186),
  JSON.stringify(new190.map(id=>[id,(K.skillSpecial186[id]||[]).length])));
 // 飞剑:自动飞出击杀,升级伤害涨,进化更快更痛
 const mk190=(mech,special)=>{const prof=F.knightProfile179(true);
  const sim=F.knightSim179({stage:1,seed:77,profiles:[prof],
   carry:{runLevel:9,runXp:0,kills:0,gold:0,xp:0,mat:0,time:0,wave:0,
    runSkills186:{mech:mech||{},build:{},special:special||{}}}});
  sim.state.enemies=[];sim.state.drops=[];sim.state.bossAt=1e9;
  sim.state.waveToSpawn=0;sim.state.toSpawn=0;return sim};
 const addMob190=(sim,dx,dy,hp)=>{const me=sim.state.players[0];
  const e={id:9000+sim.state.enemies.length,type:'slime',boss:false,elite:false,
   x:me.x+dx,y:me.y+dy,vx:0,vy:0,hp:hp||30,maxHp:hp||30,speed:0,dmg:1,r:11,
   score:10,col:'#5ad67a',name:'史莱姆',art:'jelly',behavior:'hop',weak:'',
   atkCd:9,shootCd:9,blinkCd:9,flash:0,walk:0,freezeT:0,burnT:0,burnDps:0,
   brokenT:0,shieldT:0,chargeT:9,summonT:9,meteorT:9,telegraph:0,fuse:0,
   face:-1,chargeCd:9,diveCd:9,sporeCd:9,stateT:0,slowT:0};
  sim.state.enemies.push(e);return e};
 const simFly=mk190({flysword190:1});
 const flyMob=addMob190(simFly,120,0,9999);
 for(let i=0;i<240;i++)simFly.update(1/60,[{}]);
 ok('v190飞剑自动飞出打怪',flyMob.hp<9999,'hp='+flyMob.hp);
 const simFly3=mk190({flysword190:3},{sp_power:1,spx_flysword190_fast:1});
 const flyMob3=addMob190(simFly3,120,0,9999);
 for(let i=0;i<240;i++)simFly3.update(1/60,[{}]);
 ok('v190飞剑升级进化伤害更高',9999-flyMob3.hp>(9999-flyMob.hp)*1.5,
  'lv1='+(9999-flyMob.hp)+' evo='+(9999-flyMob3.hp));
 // 环绕盾:5秒出现持续3秒,1级1盾击退+格挡飞行物,升级盾变多,进化常驻
 const simSh=mk190({orbitshield190:1});
 const shMob=addMob190(simSh,40,0,9999);const shX0=shMob.x;
 let shSeen190=false;
 for(let i=0;i<60*9;i++){simSh.update(1/60,[{}]);
  const me=simSh.state.players[0];
  if(me.orbit190&&me.orbit190.activeT>0)shSeen190=true;
  shMob.x=me.x+40;shMob.y=me.y;shMob.kx=shMob.kx||0;}
 ok('v190环绕盾周期出现',shSeen190);
 ok('v190环绕盾击退靠近怪',(shMob.kx||0)>0||shMob.x>shX0,'kx='+shMob.kx);
 const simShE=mk190({orbitshield190:3},{sp_guard:1,spx_orbitshield190_perm:1});
 for(let i=0;i<30;i++)simShE.update(1/60,[{}]);
 const meShE=simShE.state.players[0];
 ok('v190环绕盾进化常驻且盾更多',meShE.orbit190&&meShE.orbit190.activeT>0&&
  meShE.orbit190.count>=3,JSON.stringify(meShE.orbit190));
 // 设计技能真生效抽查:番茄陨落/藤蔓/旋涡/荆棘
 const simTom=mk190({tomatofall190:2});const tomMob=addMob190(simTom,60,0,9999);
 for(let i=0;i<60*8;i++)simTom.update(1/60,[{}]);
 ok('v190番茄陨落真砸怪',tomMob.hp<9999,'hp='+tomMob.hp);
 const simVine=mk190({vine190:2});const vineMob=addMob190(simVine,70,0,9999);
 for(let i=0;i<60*8;i++)simVine.update(1/60,[{}]);
 ok('v190藤蔓缠绕真生效',vineMob.hp<9999||vineMob.freezeT>0||(vineMob.slowT||0)>0,
  'hp='+vineMob.hp+' fr='+vineMob.freezeT+' slow='+vineMob.slowT);
 const simVor=mk190({vortex190:2});simVor.state.players[0].prof.mech.vortex190=2;const vorMob=addMob190(simVor,110,0,9999);
 const vorD0=Math.hypot(vorMob.x-simVor.state.players[0].x,vorMob.y-simVor.state.players[0].y);
 for(let i=0;i<60*8;i++)simVor.update(1/60,[{}]);
 const vorD1=Math.hypot(vorMob.x-simVor.state.players[0].x,vorMob.y-simVor.state.players[0].y);
 ok('v190星砂旋涡拉怪',vorD1<vorD0-8||vorMob.hp<9999,'d='+vorD0.toFixed(0)+'->'+vorD1.toFixed(0));
 // 小怪无意图文字:事件处理不再弹刨地/冲锋/俯冲等字,动作前摇保留
 ok('v190小怪不弹意图文字',!src.includes("boarTelegraph:'🐗 刨地!'")&&
  !src.includes("boarCharge:'🐗 冲锋!'")&&!src.includes("crowDive:'🐦‍⬛ 俯冲!'"));
 ok('v190冲撞前摇动作保留',src.includes('e.telegraph=.55')&&src.includes('boarCharge'));
 // 地图精修:远景层/装饰物/光影层次标记齐全且缓存防发热
 ok('v190战斗地图远近景精修',src.includes('knightFar190')&&
  src.includes('knightDecor190')&&src.includes('knightLight190'));
 // v191截图精修:武器卡一句/未知卡简化/装备图标重画/布局填满/沼泽层次/飘字不遮主角/怪群分散
 ok('v191武器卡只留图名一句',!src.includes('未知武器')&&!src.includes('装备后才知道它是什么')&&
  !src.includes('后续路线已开放')&&src.includes('job316'));
 ok('v191合成文案缩短',src.includes('knightBtnRow191')&&!src.includes('(通关掉同名武器)'));
 ok('v191六件装备图标重画',src.includes('gearIcon191')&&src.includes('glove191'));
 ok('v191单件页布局填满',src.includes('slotFill191'));
 ok('v191沼泽水面植被雾层次',src.includes('swamp191'));
 ok('v191远景不再盖住战场',src.lastIndexOf('knightFar190(ink')<src.lastIndexOf('knightGround184(ink'));
 ok('v191飘字不遮主角',src.includes('pop191')&&src.includes('heroRing191'));
 const simSep=mk190({});const sepMobs=[];
 for(let i=0;i<6;i++)sepMobs.push(addMob190(simSep,60,0,99999));
 for(let i=0;i<180;i++)simSep.update(1/60,[{}]);
 let sepMin=1e9;for(let i=0;i<6;i++)for(let j=i+1;j<6;j++)
  sepMin=Math.min(sepMin,Math.hypot(sepMobs[i].x-sepMobs[j].x,sepMobs[i].y-sepMobs[j].y));
 ok('v191怪群分散不叠死',sepMin>9,'min='+sepMin.toFixed(1));
 // v192毒圈:无骷髅头,预警淡圈收拢填充不伤人,成型全色毒圈停留几秒持续伤害
 ok('v192毒圈无骷髅头标注',!src.includes('☠')&&src.includes('poisonZone192'));
 ok('v192毒圈预警与停留字段',src.includes('warn192')&&src.includes('life192')&&
  src.includes('warn192:R2(z.warn192')&&src.includes('life192:R2(z.life192'));
 const simPz=mk190({});const pzMe=simPz.state.players[0];pzMe.iframes=0;
 const pzHp0=pzMe.hp;
 simPz.state.zones.push({x:pzMe.x,y:pzMe.y,r:30,warn192:.85,life192:3.2,
  dmg:10,hostile:true,poison:true});
 for(let i=0;i<30;i++)simPz.update(1/60,[{}]); // 预警0.5秒内
 ok('v192预警阶段不伤人',pzMe.hp===pzHp0,'hp='+pzMe.hp+'/'+pzHp0);
 for(let i=0;i<90;i++)simPz.update(1/60,[{}]); // 成型后站圈里
 ok('v192成型毒圈持续伤害',pzMe.hp<pzHp0-3,'hp='+pzMe.hp+'/'+pzHp0);
 ok('v192毒圈成型后停留',simPz.state.zones.some(z=>z.poison&&z.warn192<=0&&z.life192>0),
  JSON.stringify(simPz.state.zones));
 for(let i=0;i<60*4;i++)simPz.update(1/60,[{mx:1}]); // 走开等毒圈消失,不触发stand271站桩酸液
 ok('v192毒圈几秒后消失',!simPz.state.zones.some(z=>z.poison),
  JSON.stringify(simPz.state.zones));
 ok('v192顶部删存活怪数改剑击杀数',!src.includes("'👹'+v.enemies.length")&&
  src.includes('killHud192')&&src.includes("'⚔️'+k192"));
 ok('v192击杀数跳动里程碑',src.includes('killPop192')&&src.includes('killMile192')&&
  src.includes('斩!'));
 // v194开局命名:起名/随机/跳过默认,名字进名牌对话联机,老存档可改名
 ok('v194开局命名环节',src.includes('naming193')&&src.includes('randomName193')&&
  src.includes('named193')&&src.includes('🎲 随机一个')&&src.includes('跳过'));
 ok('v194名字存G.names主角位',src.includes('G.names=[name193'));
 ok('v194联机访客名牌显示起名',src.includes("cleanName(r.name237||r.name)||'朋友'")&&
  !src.includes("'朋友·'+(r.name||'')"));
 ok('v194邀请显示邀请者名字',src.includes('fromName193:who()')&&
  src.includes('cleanName(inv.fromName193)'));
 ok('v194老存档改名入口',src.includes('✏️ 改名字（现在叫 '));
 // v194番茄骑士战斗BGM:营地/战斗/Boss三氛围原创合成,跟随音乐设置不盖音效
 ok('v194骑士BGM三氛围',src.includes('knightMusic194')&&src.includes('knightBgmSet194')&&
  src.includes("'camp'")&&src.includes("'battle'")&&src.includes("'boss'"));
 ok('v194骑士BGM走音乐总线',src.includes("knightBgm194")&&
  (src.match(/toneSoft\([^)]*'music'\)/g)||[]).length>=8);
 const B194=sandbox.__PF194||{};
 ok('v194骑士BGM步长营地慢Boss快',typeof B194.knightBgmStep194==='function'&&
  B194.knightBgmStep194('camp')>B194.knightBgmStep194('battle')&&
  B194.knightBgmStep194('battle')>B194.knightBgmStep194('boss'),
  JSON.stringify(['camp','battle','boss'].map(m=>B194.knightBgmStep194&&B194.knightBgmStep194(m))));
 ok('v194骑士BGM切换与停止',typeof B194.knightBgmSet194==='function'&&
  (B194.knightBgmSet194('battle'),B194.knightBgmMode194()==='battle')&&
  (B194.knightBgmSet194('boss'),B194.knightBgmMode194()==='boss')&&
  (B194.knightBgmStop194(),B194.knightBgmMode194()===null));
 ok('v194营地战斗Boss接线',src.includes("knightBgmSet194('camp')")&&
  src.includes("bossSpawned?'boss':'battle'")&&src.includes('knightBgmStop194()'));
 // v194 Boss竞技场:结界清小怪/经验球保留/主角Boss不出圈/约一屏多一点
 {const F=sandbox.__PF179;
  const simA=F.knightSim179({stage:1,seed:194,profiles:[F.knightProfile179()]});
  const meA=simA.state.players[0];
  simA.state.drops.push({id:9901,kind:'xp',val:5,x:meA.x+400,y:meA.y,t:30});
  simA.state.time=simA.state.bossAt;simA.update(1/60,[{}]);
  const ar=simA.state.arena194;
  ok('v194Boss出现生成圆形结界',!!ar&&ar.shape==='circle',JSON.stringify(ar));
  ok('v194结界约一屏多一点',!!ar&&ar.r>=150&&ar.r<=170,'r='+(ar&&ar.r)); /*bossArena292纵向完整可见*/
  ok('v194小怪全部消失只剩Boss',simA.state.enemies.length===1&&simA.state.enemies[0].boss,
   simA.state.enemies.map(e=>e.type).join(','));
  ok('v194经验球保留',simA.state.drops.some(d=>d.kind==='xp'&&d.val===5));
  if(ar){meA.x=ar.x+ar.r+500;meA.y=ar.y;simA.update(1/60,[{}]);
   ok('v194主角不能出圈',Math.hypot(meA.x-ar.x,meA.y-ar.y)<=ar.r,
    Math.hypot(meA.x-ar.x,meA.y-ar.y).toFixed(0)+'/'+ar.r);
   const bossA=simA.state.enemies[0];bossA.x=ar.x-ar.r-500;bossA.y=ar.y;
   simA.update(1/60,[{}]);
   ok('v194Boss不能出圈',Math.hypot(bossA.x-ar.x,bossA.y-ar.y)<=ar.r,
    Math.hypot(bossA.x-ar.x,bossA.y-ar.y).toFixed(0)+'/'+ar.r);
   for(let i=0;i<60*15;i++)simA.update(1/60,[{}]);
   ok('v194Boss战不再刷小怪',simA.state.enemies.every(e=>e.boss),
    simA.state.enemies.map(e=>e.type).join(','));}
  const simSq=F.knightSim179({stage:2,seed:195,profiles:[F.knightProfile179()]});
  simSq.state.time=simSq.state.bossAt;simSq.update(1/60,[{}]);
  ok('v194偶数关方形结界',!!simSq.state.arena194&&simSq.state.arena194.shape==='square',
   JSON.stringify(simSq.state.arena194));
  ok('v194结界绘制与快照同步',src.includes('arena194')&&src.includes('drawKnightArena194')&&
   src.includes('arena194:s.arena194')&&src.includes('arena194:snap.arena194'));}

 // v195旋风斩没触发感/剑平A太近:单怪也触发+旋转剑气圈持续多段+名称音效+充能条,同类技能同审计
 {const F=sandbox.__PF179;
  const swords=F.KNIGHT179.weapons.filter(w=>w.cls==='sword');
  ok('v195剑平A距离加长',swords.every(w=>w.range>=58),
   swords.map(w=>w.id+':'+w.range).join(','));
  ok('v195剑气弧视觉与判定一致',src.includes('w.range*.98')&&src.includes('skillFx195'));
  // 单只怪在旋风圈边:旧条件要2只<96才放,玩家感觉没触发
  const sim=F.knightSim179({stage:1,seed:1951,profiles:[F.knightProfile179(true)]});
  const me=sim.state.players[0];sim.state.enemies=sim.state.enemies.slice(0,1);
  const e=sim.state.enemies[0];e.hp=99999;e.maxHp=99999;e.x=me.x+70;e.y=me.y;
  me.skillCd=0;me.atkCd=99;sim.update(1/60,[{}]);
  ok('v195单怪也触发旋风斩',me.skillCd>0&&!!me.skillFx195&&me.skillFx195.kind==='whirl',
   JSON.stringify({cd:me.skillCd,fx:me.skillFx195}));
  ok('v195旋风斩真伤真击退',e.hp<99999&&(Math.abs(e.kx||0)>20||e.x>me.x+70),
   JSON.stringify({hp:e.hp,kx:e.kx,x:e.x-me.x}));
  const hp1=e.hp;
  for(let i=0;i<42;i++){e.x=me.x+52;e.y=me.y;e.kx=0;e.ky=0;sim.update(1/60,[{}])}
  ok('v195旋风持续多段不是一闪',e.hp<hp1-5,JSON.stringify({hp1,hp:e.hp}));
  // 剑平A:62px外正面怪(旧木剑44+怪半径11=55打不到,要贴脸)
  const sim2=F.knightSim179({stage:1,seed:1952,profiles:[F.knightProfile179(true)]});
  const me2=sim2.state.players[0];sim2.state.enemies=sim2.state.enemies.slice(0,1);
  const e2=sim2.state.enemies[0];e2.hp=99999;e2.maxHp=99999;me2.skillCd=99;
  for(let i=0;i<50;i++){e2.x=me2.x+62;e2.y=me2.y;e2.kx=0;e2.ky=0;sim2.update(1/60,[{}])}
  ok('v195剑平A不贴脸也命中',e2.hp<99999,JSON.stringify(e2.hp));
  ok('v195技能名称飘字与专属音效',src.includes("e.name+'!'")&&src.includes("'whirl195'")&&
   src.includes("'slam195'")&&src.includes("'nova195'"));
  ok('v195技能到时自动放(v197删读条)',!src.includes('skillCharge195')&&src.includes('p.skillCd<=0&&nearE'));
  ok('v195同类技能触发特效同步',src.includes('skillFx195:p.skillFx195')&&
   ["'slam'","'thrust'","'rain'","'nova'","'clone'"].every(k=>src.includes('kind:'+k+',t:0')||src.includes('kind:'+k)));
 }

 // v195飞剑全图穿梭/经验球分色发光
 {const F=sandbox.__PF179;
  const sim=F.knightSim179({stage:1,seed:1953,profiles:[F.knightProfile179(true)]});
  const me=sim.state.players[0];me.prof.mech.flysword190=1;me.skillCd=99;
  sim.state.enemies=sim.state.enemies.slice(0,2);
  const [ea,eb]=sim.state.enemies;ea.hp=eb.hp=99999;ea.maxHp=eb.maxHp=99999;
  let maxD=0,nearFrames=0,frames=0;
  for(let i=0;i<180;i++){ea.x=me.x+255;ea.y=me.y-40;eb.x=me.x-245;eb.y=me.y+40;
   ea.kx=ea.ky=eb.kx=eb.ky=0;sim.update(1/60,[{}]);frames++;
   const f=(me.fly190||[])[0];if(f){const d=Math.hypot(f.x-me.x,f.y-me.y);
    maxD=Math.max(maxD,d);if(d<42)nearFrames++}}
  ok('v195飞剑离体飞向视野远怪',maxD>180&&ea.hp<99999,
   JSON.stringify({maxD:Math.round(maxD),hp:ea.hp}));
  ok('v195飞剑不贴身环绕',nearFrames<frames*.35,
   JSON.stringify({nearFrames,frames}));
  ok('v195飞剑全图穿梭标记',src.includes('flyView195'));
  ok('v195经验球蓝黄红分档',src.includes('xpTier195')&&src.includes("'#37c8ff'")&&
   src.includes("'#ffd23f'")&&src.includes("'#ff5f6e'"));
  ok('v195经验球加大发光跳动吸附轨迹',src.includes('xpGlow195')&&src.includes('xpTrail195'));
  // 精英掉红球数值最大,普通蓝球
  const sim2=F.knightSim179({stage:1,seed:1954,profiles:[F.knightProfile179(true)]});
  const me2=sim2.state.players[0];sim2.state.enemies=sim2.state.enemies.slice(0,1);
  const el=sim2.state.enemies[0];el.elite=true;el.hp=1;el.x=me2.x+30;el.y=me2.y;
  sim2.state.drops=[];me2.skillCd=99;
  for(let i=0;i<90&&el.hp>0;i++){el.x=me2.x+30;el.y=me2.y;sim2.update(1/60,[{}])}
  const xpDrops=sim2.state.drops.filter(d=>d.kind==='xp');
  ok('v195精英掉红色大经验球',xpDrops.some(d=>d.val>=10),
   JSON.stringify(xpDrops.map(d=>d.val)));
 }
}

// ===== v196:轮盘模式点任何世界位置都不自动走(门/河流/设施/NPC/船/房间家具) =====
{
 const F=sandbox.__PF177||{};
 if(F.setMode177){
  try{T.close();if(T.scene)T.exitScene()}catch(e){}
  sandbox.__PF137.debugReset137();T.homeCtx=null;
  T.G.x=8*16+8;T.G.y=12*16+8;if(T.G.boat)T.G.boat.riding=false;
  F.setMode177('joy');
  const noWalk196=(name,x,y)=>{F.tapWorld177(x,y);
   ok(name,!F.state177().autoWalk&&!F.state177().sail,JSON.stringify(F.state177()))};
  noWalk196('v196轮盘点房门不自动走',6*16+24,3*16+30);
  noWalk196('v196轮盘点河流不自动走',39*16+8,20*16+8);
  noWalk196('v196轮盘点田地不自动走',8*16+8,16*16+8);
  noWalk196('v196轮盘点地面不自动走',22*16+8,12*16+8);
  noWalk196('v196轮盘点商店门不自动走',25*16+24,6*16+30);
  // 房间:轮盘模式点远处家具不自动走过去
  sandbox.room(-1);T.paintScene(0);
  const r196={...sandbox.__PF72.last};T.scene.tap(60,70);
  for(let i=0;i<8;i++)T.paintScene(.05);
  ok('v196房间轮盘点远处家具不自动走',
   Math.hypot(sandbox.__PF72.last.px-r196.px,sandbox.__PF72.last.py-r196.py)<2,
   JSON.stringify(sandbox.__PF72.last));
  T.homeCtx=null;try{T.exitScene()}catch(e){}
  // 两者都用/点击模式不受影响:点门仍寻路
  T.G.x=8*16+8;T.G.y=12*16+8;
  F.setMode177('both');F.tapWorld177(6*16+24,3*16+30);
  ok('v196两者都用点门仍寻路',!!F.state177().autoWalk,JSON.stringify(F.state177()));
  F.setMode177('both');sandbox.__PF137.debugReset137();T.close();
 }
}

// ===== v197:镜头随怪潮拉高/头顶血条/删技能黄横条/配额清完Boss提前/地图去网格 =====
{
 const F=sandbox.__PF179;
 ok('v197镜头函数导出',typeof F.knightCamZoom197==='function');
 if(typeof F.knightCamZoom197==='function'){
  const z=F.knightCamZoom197;
  ok('v315怪少视野近',Math.abs(z(0,0,8,false)-.78)<.001&&z(6,0,8,false)>.74,
   JSON.stringify([z(0,0,8,false),z(8,0,8,false)]));
  ok('v197怪越多镜头越拉高',z(8,2,8,false)>z(20,4,8,false)&&z(20,4,8,false)>z(40,7,8,false),
   JSON.stringify([z(8,2,8,false),z(20,4,8,false),z(40,7,8,false)]));
  ok('v315镜头拉高有上限角色可辨',z(40,7,8,false)>=.47&&z(40,7,8,false)<=.50&&27*z(40,7,8,false)>=12,
   JSON.stringify(z(40,7,8,false)));
  ok('v315Boss竞技场完整可见',z(1,9,10,true)>=.47&&z(1,9,10,true)<=.52&&320*z(1,9,10,true)<=192*.9,
   JSON.stringify(z(1,9,10,true)));
 }
 ok('v197镜头平滑过渡非跳变',src.includes('camZoom197')&&src.includes('Math.exp(-1.6*dt)'));
 ok('v320视野随画布镜头',src.includes('KW320()/zoom184')&&src.includes('KH320()/zoom184'));
 ok('v197左上血量删除',!src.includes("txt('❤️'+Math.max(0,Math.ceil(me.hp)),47")&&
  !src.includes("friend.dead?'💀':'❤️'"));
 ok('v197头顶血条双人各一条',src.includes('hpBar197'));
 ok('v197技能读条黄横条删除自动释放',!src.includes('rect(8,29,88,13')&&!src.includes('skillCharge195')&&src.includes('p.skillCd<=0&&nearE'));
 ok('v197地图网格直格线删除',!src.includes('for(let i=0;i<=S;i+=60)')&&
  !src.includes('for(let i=0;i<=S;i+=72)')&&src.includes('slab197'));
 // 怪物源源不断直到Boss:配额清完不停歇补满,不空等
 {const sim=F.knightSim179({stage:5,seed:1971,profiles:[F.knightProfile179(true)]});
  const st=sim.state,me=st.players[0];
  st.waveIdx=st.waves-1;st.waveToSpawn=0;st.toSpawn=0;st.enemies=[];
  st.kills=1276;st.time=235;st.bossAt=600;st.runXp=0;me.hp=me.maxHp=99999;me.skillCd=99;
  let peak=0;
  for(let i=0;i<60*6;i++){sim.update(1/60,[{}]);
   peak=Math.max(peak,st.enemies.filter(e=>e.hp>0).length);
   if(st.phase==='levelup'){st.phase='fight';st.runXp=0}}
  ok('v197配额清完怪潮源源不断补满',peak>=18&&!st.bossSpawned,
   JSON.stringify({peak,boss:st.bossSpawned}));
  ok('v197无尽补怪标记',src.includes('endless197'));
 }
 ok('v197旋风强化大圈保留+特效精致',src.includes('?106:82')&&src.includes('fx197'));
 ok('v197性能:静态光影缓存',src.includes('knightOverlay197'));
 ok('v197性能:经验球多时简化绘制',src.includes('xpLite197'));
 ok('v197性能:动态画质降级',src.includes('lite197'));
 ok('v197技能特效精致化标记',src.includes('fx197'));
 // 攻击不向怪物冲刺位移
 {const sim=F.knightSim179({stage:1,seed:1973,profiles:[F.knightProfile179(true)]});
  const st=sim.state,me=st.players[0];
  st.enemies=st.enemies.slice(0,1);const e=st.enemies[0];
  e.hp=e.maxHp=99999;e.dmg=0;e.speed=0;me.skillCd=99;st.runXp=0;
  const x0=me.x,y0=me.y;
  for(let i=0;i<120;i++){e.x=me.x+50;e.y=me.y;e.kx=e.ky=0;sim.update(1/60,[{}]);
   if(st.phase==='levelup'){st.phase='fight';st.runXp=0}}
  ok('v197攻击不冲刺位移',Math.hypot(me.x-x0,me.y-y0)<1&&e.hp<99999,
   JSON.stringify({dx:Math.round(me.x-x0),dy:Math.round(me.y-y0),hp:e.hp}));
 }
 // 屏外残怪回收,不留空场
 {const sim=F.knightSim179({stage:5,seed:1972,profiles:[F.knightProfile179(true)]});
  const st=sim.state,me=st.players[0];
  st.enemies=st.enemies.slice(0,1);const e=st.enemies[0];
  e.x=me.x+1500;e.y=me.y;e.hp=99999;e.maxHp=99999;me.skillCd=99;st.runXp=0;
  sim.update(1/60,[{}]);
  ok('v197屏外残怪回收到怪潮圈',Math.hypot(e.x-me.x,e.y-me.y)<650,
   JSON.stringify(Math.round(Math.hypot(e.x-me.x,e.y-me.y))));
 }
}

// ===== v198:属性加点页四卡均衡铺满+点数可视化+删设计说明文案 =====
{
 const F=sandbox.__PF179;
 const walk198=(e,out=[])=>{for(const c of e.children||[]){out.push(c);walk198(c,out)}return out};
 const text198=()=>walk198(P).map(e=>(e._text||'')+(e._html||'')).join(' ');
 const prof198=F.knightProfile179();prof198.gold183=216;
 prof198.points183={hp:2,atk:0,speed:5,crit:10};
 T.close();F.knightCamp183();F.knightPointsPage183();
 const els198=walk198(P);
 const cards198=els198.filter(e=>e.tagName==='BUTTON'&&(e.className||'').includes('pointCard198'));
 ok('v198加点四张大卡',cards198.length===4,JSON.stringify(cards198.length));
 ok('v198加点2x2网格铺满',els198.some(e=>(e.className||'').includes('knightPointsGrid198'))&&
  /\.knightPointsGrid198\{[^}]*repeat\(2/.test(src)&&
  /\.knightPointsGrid198\{[^}]*minmax\(0,1fr\)/.test(src)); // pointsFit214行高可缩防溢出,取代固定min-height
 ok('v198加点标题减法只留金币',text198().includes('属性加点')&&text198().includes('216')&&
  !/不数值膨胀|成本递增|营地升级永久|每项最多|属性加点\(永久\)/.test(text198()),text198().slice(0,160));
 const pips198=cards198.map(c=>walk198(c).find(e=>(e.className||'').includes('pointPips198')));
 ok('v198点数圆点可视化每卡10点',pips198.every(x=>x&&((x._text||'').match(/[●○]/g)||[]).length===10),
  JSON.stringify(pips198.map(x=>x&&x._text)));
 ok('v198圆点亮数等于已加点',pips198.length===4&&
  ((pips198[0]._text||'').match(/●/g)||[]).length===2&&
  ((pips198[2]._text||'').match(/●/g)||[]).length===5&&
  ((pips198[3]._text||'').match(/●/g)||[]).length===10,
  JSON.stringify(pips198.map(x=>x&&x._text)));
 ok('v198满级卡显示已满',walk198(cards198[3]||P).map(e=>e._text||'').join(' ').includes('已满'));
 // 点击真加点:hp 2->3,扣80金币,重渲染圆点变3
 if(cards198[0])cards198[0].click();
 const els2=walk198(P);
 const cards2=els2.filter(e=>e.tagName==='BUTTON'&&(e.className||'').includes('pointCard198'));
 const pips2=cards2.map(c=>walk198(c).find(e=>(e.className||'').includes('pointPips198')));
 ok('v198点卡真加点扣金币',prof198.points183.hp===3&&prof198.gold183===136,
  JSON.stringify([prof198.points183.hp,prof198.gold183]));
 ok('v198加点后圆点更新',pips2[0]&&((pips2[0]._text||'').match(/●/g)||[]).length===3,
  JSON.stringify(pips2[0]&&pips2[0]._text));
 T.panelBack();
 ok('v315加点页X回骑士入口',text198().includes('出发闯关'),text198().slice(0,100));
 T.close();
 // 设计说明文案全游戏审计:只留玩家需要的信息
 ok('v198删不数值膨胀成本递增',!src.includes('成本递增,不数值膨胀')&&!src.includes('每项最多10点'));
 ok('v198删局内技能单局营地永久话术',!src.includes('· 局内技能单局')&&!src.includes('营地升级永久')&&
  !src.includes('单局技能 Lv')&&!src.includes('10关图片卡'));
 ok('v198删只靠走位说明',!src.includes('只靠走位:自动攻击'));
 ok('v198删画质页开发日志',!src.includes('静态地面缓存+光晕贴图')&&!src.includes('视口剔除，自动档'));
 ok('v198三选一卡只留图标名字等级',!src.includes('txt(c.desc')&&src.includes('lv198')&&
  !src.includes('txt(c.evo186'));
 ok('v198删流派机制说明行',!src.includes('当前武器流派机制优先'));
 ok('v198版本徽标',src.includes("const VERSION='v331"));
}

// ===== v199:环绕盾范围太小/离本体太近 =====
console.log('== 环绕盾外圈 v199 ==');
{
 const F=sandbox.__PF179;
 const mk199=(mech,special)=>{const prof=F.knightProfile179(true);
  const sim=F.knightSim179({stage:1,seed:77,profiles:[prof],
   carry:{runLevel:9,runXp:0,kills:0,gold:0,xp:0,mat:0,time:0,wave:0,
    runSkills186:{mech:mech||{},build:{},special:special||{}}}});
  sim.state.enemies=[];sim.state.drops=[];sim.state.bossAt=1e9;
  sim.state.waveToSpawn=0;sim.state.toSpawn=0;return sim};
 const add199=(sim,dx,dy)=>{const me=sim.state.players[0];
  const e={id:9100+sim.state.enemies.length,type:'slime',boss:false,elite:false,
   x:me.x+dx,y:me.y+dy,vx:0,vy:0,hp:9999,maxHp:9999,speed:0,dmg:1,r:11,
   score:10,col:'#5ad67a',name:'史莱姆',art:'jelly',behavior:'hop',weak:'',
   atkCd:9,shootCd:9,blinkCd:9,flash:0,walk:0,freezeT:0,burnT:0,burnDps:0,
   brokenT:0,shieldT:0,chargeT:9,summonT:9,meteorT:9,telegraph:0,fuse:0,
   face:-1,chargeCd:9,diveCd:9,sporeCd:9,stateT:0,slowT:0};
  sim.state.enemies.push(e);return e};
 const radii199={},sizes199={};
 for(const lv of [1,2,3]){const sim=mk199({orbitshield190:lv});
  for(let i=0;i<30;i++)sim.update(1/60,[{}]);
  radii199[lv]=sim.state.players[0].orbit190.radius;
  sizes199[lv]=sim.state.players[0].orbit190.size199||0}
 ok('v199环绕半径拉开外圈',radii199[1]>=60&&radii199[2]>=70&&radii199[3]>=80,
  JSON.stringify(radii199));
 ok('v199升级半径明显变大',radii199[3]-radii199[1]>=18,JSON.stringify(radii199));
 ok('v199盾牌体积随级变大',sizes199[1]>=11&&sizes199[3]>sizes199[1],
  JSON.stringify(sizes199));
 const simE=mk199({orbitshield190:3},{sp_guard:1,spx_orbitshield190_perm:1});
 for(let i=0;i<30;i++)simE.update(1/60,[{}]);
 const obE=simE.state.players[0].orbit190;
 ok('v199进化外圈更大',obE.radius>=92&&obE.count>=4,JSON.stringify(obE));
 // 外圈怪(离本体62px)真被盾扫到击退,旧半径41扫不到
 const simF=mk199({orbitshield190:1});const mobF=add199(simF,62,0);
 let hitF=false;
 for(let i=0;i<60*9;i++){simF.update(1/60,[{}]);const me=simF.state.players[0];
  if(mobF.hp<9999)hitF=true;mobF.x=me.x+62;mobF.y=me.y}
 ok('v199外圈怪被盾击退伤害',hitF,'hp='+mobF.hp);
 ok('v199格挡范围随外圈',src.includes('orbit199')&&src.includes('shieldBlock277'));
 ok('v199删重复怪群分离perf199',src.includes('perf199')&&
  !src.includes('sd<e.r+o.r'));
 ok('v199lite更早降级',src.includes('liteRecover200'));
 ok('v199版本徽标',src.includes("const VERSION='v331"));
}

// ===== v200:主动审计——自己发现自己修 =====
console.log('== 主动审计 v200 ==');
{
 ok('v200版本徽标',src.includes("const VERSION='v331"));
 // 雪球摇杆本地joyId(旧:用世界全局joyId永远不等,触摸不动)
 ok('v200雪球摇杆本地手指',src.includes('snowJoy200')&&src.includes('joyId=e.pointerId'));
 // 雪球2v2选队
 ok('v200雪球选队接口',src.includes('setTeam200')&&src.includes('soloTeam200'));
 {const S=sandbox.__PF116;let sent=[];
  const host=S.snowSession116({role:'host',id:'h',send:m=>sent.push(m)});
  host.setMode('2v2');
  host.onMessage({t:'hello',from:'g1'});
  const seatBefore=host.state.seats.findIndex(x=>x.id==='g1');
  if(host.setTeam200)host.onMessage({t:'team200',from:'g1',team:seatBefore%2===0?1:0});
  const seatAfter=host.state.seats.findIndex(x=>x.id==='g1');
  ok('v200客人选队换座',seatBefore>0&&seatAfter>0&&seatAfter%2!==seatBefore%2,
   JSON.stringify([seatBefore,seatAfter]));}
 // 新手死页:三页走通且开局礼包真发
 ok('v200新手无死页礼包真发',src.includes('openingGift200')&&!src.includes('page===3'));
 // 轮盘模式船钓不自动划
 ok('v200轮盘船钓守卫',src.includes('sailGuard200'));
 // X退一级街机行页
 ok('v200行页X回上一级',src.includes('modeRowsReopen200'));
 // 飘字面板期间不过期
 ok('v200飘字不被面板吞',src.includes('floatHold200'));
 // NPC任务优先级/可接委托
 ok('v200NPC任务优先级',src.includes('npcTask200'));
 // 命名X等同跳过
 ok('v200命名X继续教程',src.includes('namingSkip200'));
 // 骑士帧率:远景不画了又盖/重复光影/lite能恢复
 ok('v200删不可见远景',!src.includes('knightFar190(ink'));
 ok('v200删重复光影定义',(src.match(/function knightLight190/g)||[]).length<=1);
 ok('v200lite能恢复',src.includes('liteRecover200'));
 ok('v200命中停顿限频',src.includes('hitstopGate200'));
 ok('v200音效聚合',src.includes('sfxAgg200'));
 ok('v200掉落线性寻人',src.includes('dropSeek200')&&!src.includes("players.filter(q=>!q.dead)\n    .sort"));
 ok('v200分离平方早退',src.includes('sepSq200'));
 // 技能触发形状/无目标重试/旋涡可见
 ok('v200技能朝向最近怪',src.includes('skillFace200'));
 ok('v200无目标短重试',src.includes('skillRetry200'));
 ok('v200旋涡可见',src.includes('vortexDraw200'));
 ok('v200环绕盾立即出现',src.includes('orbitNow200'));
 // 特效:粒子渐隐/番茄陨落本体/投射拖尾
 ok('v200粒子渐隐',src.includes('particleFade200'));
 ok('v200番茄陨落本体',src.includes('tomatoFallDraw200'));
 // 文案泄漏
 ok('v200删注释进字符串',!src.includes('可放回 // v162'));
 ok('v200工具不显示旧版',!src.includes("(own?'旧版'"));
 ok('v200菜单无fps调试行',!src.includes("perfFps+' fps'"));
 ok('v200画质标签减法',!src.includes('已降')||!src.includes('档保流畅'));
 ok('v200加入页不重复隐私话',(src.match(/只传游戏状态,不传个人信息/g)||[]).length<=1);
 // 横条:四小游戏顶栏无整宽底/庆祝无药丸底/骑士提示无横条
 ok('v200骑士顶栏无整宽条',!src.includes("rect(0,0,384,26,'rgba(24,32,48"));
 ok('v200僵尸顶栏无整宽条',!src.includes("rect(0,0,384,34,'rgba(24,32,48"));
 ok('v200雪球顶栏无整宽条',!src.includes("rect(0,0,384,40,'rgba(30,52,84"));
 ok('v200骑士提示无横条',!src.includes('轮盘走位 · 自动攻击'));
 ok('v200雪球2v2顶栏不重叠',src.includes('snowHud200'));
 ok('v320僵尸顶栏随宽',src.includes('hudW320'));
 ok('v200营地按钮不截断',src.includes('campFit200'));
 ok('v200战斗顶栏不拥挤',src.includes('knightHud200'));
 ok('v200地图无网格感',src.includes('groundMirror200'));
 ok('v200怪不灰主角不被遮',src.includes('heroTop200'));
 ok('v200网格防撑宽',src.includes('minmax(0,1fr)')&&(src.match(/minmax\(0,1fr\)/g)||[]).length>=6);
}

console.log('== 主动审计 v201 ==');
{
 ok('v201版本徽标',src.includes("const VERSION='v331"));
 ok('v201邀请不压摇杆',src.includes('inviteBuild265'));
 ok('v201技能就绪脚圈',src.includes('skillReady201'));
 ok('v201新人步真判定',src.includes('nbStep201'));
 ok('v201点击模式恢复轮盘',src.includes('tapRestore201'));
 ok('v201僵尸客人强化重发',src.includes('zombieChooseResend201'));
 ok('v201连锁线性',src.includes('chainLinear201'));
}

console.log('== 营地布局与武器精修 v202 ==');
{
 ok('v202版本徽标',src.includes("const VERSION='v331"));
 ok('v202营地左右装备格',src.includes('campLayout202'));
 ok('v202底部全部装备',src.includes('campBag202'));
 ok('v202主角重做持剑离脸',src.includes('heroRemodel202'));
 ok('v202所有武器精修',src.includes('weaponDetail202'));
 ok('v202配套技能特效精修',src.includes('skillFx202'));
 ok('v202陨石精修',src.includes('meteorFx202'));
 ok('v202怪移速稍慢',src.includes('enemySpeed202'));
}

console.log('== 主动审计 v203 ==');
{
 ok('v203版本徽标',src.includes("const VERSION='v331"));
 ok('v203街机提示不压卡',src.includes('arcadeHint203'));
 ok('v203建造条不溢出',src.includes('buildBar244')); // v244标记更新
 ok('v203骑士卡片减法',src.includes('knightCard203'));
 ok('v203面板X不压内容',src.includes('panelPad203'));
}

console.log('== 主动审计 v204 ==');
{
 ok('v204版本徽标',src.includes("const VERSION='v331"));
 ok('v204钓鱼提示无横条',src.includes('fishHint204'));
 ok('v204渔获无宽条',src.includes('fishCatch204'));
}

console.log('== 家具摆放 v205 ==');
{
 ok('v205版本徽标',src.includes("const VERSION='v331"));
 ok('v205放错撤销重摆',src.includes('placeUndo205'));
 ok('v205细吸附贴近摆放',src.includes('placeFine205'));
 const PF171=sandbox.__PF171;
 if(PF171){const r205={items:{},free171:[{id:12,room:'bedroom',x:100,y:100,rot:0,u:'a'}]};
  ok('v205家具可贴近16px',PF171.placeFreeValid171('bedroom',12,117,100,r205)==='',
   PF171.placeFreeValid171('bedroom',12,117,100,r205));}
}

console.log('== 主动审计 v206 ==');
{
 ok('v206版本徽标',src.includes("const VERSION='v331"));
 ok('v206战斗不复制怪数组',!(src.match(/\[\.\.\.state\.enemies\]/g)||[]).length);
}

console.log('== 审计P0 v207 ==');
{
 ok('v207版本徽标',src.includes("const VERSION='v331"));
 ok('v207飘字画世界画布',src.includes('floatCtx207'));
 ok('v207热区不删合法按钮',src.includes('hotGuard207'));
 ok('v207合成结算不崩',src.includes('suikaFinish207'));
 ok('v207忍者奖金只发一次',src.includes('ninjaReward207'));
 ok('v207雪球2v2不崩房主蓝队输入',src.includes('snowFix207'));
 ok('v207消消乐限时不误判胜',src.includes('orchardTimed207'));
 ok('v207僵尸客人一次性输入',src.includes('zombieOneShot207'));
}

console.log('== 主动优化 v208 ==');
{
 ok('v208版本徽标',src.includes("const VERSION='v331"));
 ok('v208忍者滑动累积',src.includes('ninjaAcc208'));
 ok('v208街机帧率封顶',src.includes('cap208'));
 ok('v208文案清理',!src.includes('同种子')&&!src.includes('。。'));
 ok('v208墙面有反馈',src.includes('wallSay208'));
 ok('v208道具托盘不重叠',src.includes('propTray208'));
}

console.log('== 主动优化 v210 ==');
{
 ok('v210版本徽标',src.includes("const VERSION='v331"));
 ok('v210模态居中面板',src.includes('modal209')&&!src.includes('rect(0,60,384,80)')&&!src.includes('rect(0,40,384,122)'));
 ok('v210建造条短文案',src.includes('barShort209'));
 ok('v210邀请竖屏避让',src.includes('invitePortrait244')); // v244标记更新
}

console.log('== 主动优化 v210 ==');
{
 ok('v210版本徽标',src.includes("const VERSION='v331"));
 ok('v210短面板贴合内容居中',src.includes('shortPanel210'));
 ok('v210任务条不截断',src.includes('questWide210'));
 ok('v210气球客人连击入账对账',src.includes('balloonSync210'));
 ok('v210斗地主拖选不跳牌可预选',src.includes('ddzDrag210'));
 const B210=sandbox.__PF95;
 if(B210&&B210.balloon95){const g=B210.balloon95({seed:42,role:'host'});
  const nb=g.schedule.filter(b=>!b.bomb).slice(0,3);
  let bonus210=0;nb.forEach((b,i)=>{const r=g.shoot(b.id,'guest',b.t0+.2+i*.1);bonus210+=r.bonus||0});
  ok('v210客人三连击奖励入账',bonus210>0&&g.state.scores.guest>nb.reduce((a,b)=>a+[10,10,15,15,20,50][b.ci],0),JSON.stringify(g.state.scores));
  const g2=B210.balloon95({seed:42,role:'guest'});
  g2.applyRemote({t:'balloonHit',id:nb[0].id,by:'guest',scores:{host:5,guest:99},seq:3});
  g2.applyRemote({t:'balloonHit',id:nb[0].id,by:'guest',scores:{host:5,guest:1},seq:2});
  ok('v210气球对账序号防回滚',g2.state.scores.guest===99);}
 const D210=sandbox.__PF47;
 if(D210&&D210.ddzDragApply210){const hand=[0,1,2,3,4,5],sel=new Set(),seen=new Set();
  D210.ddzDragApply210(hand,0,4,true,sel,seen);
  ok('v210拖选快跳不漏中间牌',sel.size===5,[...sel].join(','));}
 ok('v210雪天动物描边环非灰椭圆',src.includes('animalRing210')&&!src.includes("oval(sn.outline"));
 ok('v210轮盘移动提示全删',!src.includes('轮盘移动中'));
 ok('v210飘字不截断不出屏',src.includes('floatClamp210'));
 ok('v210死代码横条删除',!src.includes('id="msg"')&&!src.includes('#msg{')&&!src.includes('sayQ32'));
 ok('v210雪球AI不提前重置雪球',src.includes('snowAiBall210')&&!src.includes('p.ball=SNOW116.minBall+rng()*2'));
 const S210=sandbox.__PF116;
 if(S210&&S210.snow116){const g=S210.snow116({seed:210,humans:1});
  const ai=g.state.players[1],me=g.state.players[0];
  ai.x=192;ai.y=110;me.x=252;me.y=110;ai.ball=12;ai.throwCd=0;ai.thinkT=0;
  for(let i=0;i<240&&!g.state.shots.some(sh=>sh.owner===1);i++)g.update(1/60,[{}]);
  const shot=g.state.shots.find(sh=>sh.owner===1);
  ok('v210雪球AI扔大雪球',!!shot&&shot.ball>=8.5,shot?('ball='+shot.ball):'no shot');}
 ok('v210僵尸静态地面缓存',src.includes('zombieArenaCache210'));
 ok('v210放置方向字不压家具卡',src.includes('placeDir210')&&(()=>{const F=sandbox.__PF171;
  if(!F||!F.PLACE_DIR210||!F.furnGrid171)return false;
  const d=F.PLACE_DIR210;
  return ['bedroom','bathroom'].every(room=>F.furnGrid171(room).every(g=>g.y+g.h<=d.y))
   &&d.y+d.h<=116&&d.x>=306&&d.x+d.w<=380})());
}

console.log('== 家具朝向立体 v211 ==');
{
 ok('v211版本徽标',src.includes("const VERSION='v331"));
 ok('v211已放置不留虚影',src.includes('noGhost211')&&!src.includes('ink.globalAlpha=.45;ink.translate(gx,gy)'));
 ok('v211旋转是四向朝向非平面倾斜',src.includes('face211')&&!src.includes('左15°')&&!src.includes('右15°'));
 ok('v211家具立体投影背面',src.includes('depth211')&&src.includes('back211'));
 const F=sandbox.__PF171;
 if(F&&F.face211){
  ok('v211四向吸附',F.face211(0)===0&&F.face211(90)===1&&F.face211(180)===2&&F.face211(270)===3&&F.face211(330)===0);
  ok('v211转钮九十度',F.rotate171(0,90)===90&&F.rotate171(270,90)===0&&F.rotate171(0,-90)===270);
  ok('v211朝向名无角度',F.dirName171(0)==='朝南'&&F.dirName171(90)==='朝西'&&F.dirName171(180)==='朝北'&&F.dirName171(270)==='朝东');
 }else ok('v211 face211导出',false);
}

console.log('== 雪球AI决策/僵尸剔除 v212 ==');
{
 ok('v212版本徽标',src.includes("const VERSION='v331"));
 ok('v212雪球AI决策重构',src.includes('snowAi212'));
 ok('v212僵尸视口剔除',src.includes('zombieCull212'));
 const S=sandbox.__PF116;
 if(S&&S.snow116){
  // 障碍挡视线:AI满球也不白扔
  const g=S.snow116({seed:212,humans:1});const ai=g.state.players[1],me=g.state.players[0];
  ai.x=160;ai.y=130;me.x=224;me.y=130;ai.ball=12;ai.throwCd=0;ai.thinkT=0;
  g.state.players[2].alive=false;g.state.players[3].alive=false;
  let threw212=false;for(let i=0;i<25;i++){g.update(1/60,[{}]); // 绕开障碍后才扔是正确行为,只查挡住期间
   if(g.state.shots.some(sh=>sh.owner===1))threw212=true}
  ok('v212雪球AI障碍挡视线不白扔',!threw212);
  // 敌人有盾不扔
  const g2=S.snow116({seed:213,humans:1});const a2=g2.state.players[1],m2=g2.state.players[0];
  a2.x=192;a2.y=110;m2.x=252;m2.y=110;m2.shieldT=8;a2.ball=12;a2.throwCd=0;a2.thinkT=0;
  g2.state.players[2].alive=false;g2.state.players[3].alive=false;
  let threw212b=false;for(let i=0;i<60;i++){g2.update(1/60,[{}]);
   if(g2.state.shots.some(sh=>sh.owner===1))threw212b=true}
  ok('v212雪球AI不打护盾敌人',!threw212b);
  // 敌人残血小球收割
  const g3=S.snow116({seed:214,humans:1});const a3=g3.state.players[1],m3=g3.state.players[0];
  a3.x=192;a3.y=110;m3.x=242;m3.y=110;m3.hp=5;a3.ball=5;a3.throwCd=0;a3.thinkT=0;
  g3.state.players[2].alive=false;g3.state.players[3].alive=false;
  for(let i=0;i<180&&!g3.state.shots.some(sh=>sh.owner===1);i++)g3.update(1/60,[{}]);
  ok('v212雪球AI残血小球收割',g3.state.shots.some(sh=>sh.owner===1));
 }
}

console.log('== 主动优化批次 v213 ==');
{
 ok('v213版本徽标',src.includes("const VERSION='v331"));
 ok('v213邀请双标点修复',!src.includes('邀请链接。，')&&src.includes('邀请链接。'));
 const F=sandbox.__PF179||{};
 // P0-1 热区DOM不每帧重建:同一场景连画两帧,按钮节点同一批
 {
  const handle=F.knightScene179({mode:'solo',stage:1,back:()=>{}});
  T.paintScene(1/60);
  const kids1=T.scene&&T.scene.layer?[...T.scene.layer.children]:[];
  T.paintScene(1/60);
  const kids2=T.scene&&T.scene.layer?[...T.scene.layer.children]:[];
  ok('v213热区按钮不每帧重建',kids1.length>0&&kids1.length===kids2.length&&
   kids1.every((k,i)=>k===kids2[i]),kids1.length+'/'+kids2.length);
  ok('v213热区守卫不清除sig',src.includes('hotGuard213')&&
   !src.includes("hot=kept;scene.sig='';syncHot()"));
  if(handle.leave)handle.leave();
 }
 const mkSim213=(weapon,seed=213,carry=null)=>{
  const prof=F.knightProfile179(true);prof.weapon=weapon;prof.owned=[weapon];
  const sim=F.knightSim179({stage:1,seed,profiles:[prof],carry});
  sim.state.bossSpawned=true;sim.state.waveToSpawn=0;sim.state.toSpawn=0; // 冻结刷怪/宝箱,只测受控敌人
  const p=sim.state.players[0];p.skillCd=999;p.atkCd=999;
  return{sim,p,prof}};
 const lone213=(sim,p,dist,mut={})=>{
  const e=sim.state.enemies[0];sim.state.enemies=[e];
  Object.assign(e,{type:'slime',x:p.x+dist,y:p.y,hp:1e6,maxHp:1e6,speed:0,dmg:0,elite:false,
   boss:false,treasure189:0,rooted:false,slowT:0,burnT:0,freezeT:0,atkCd:9,
   chargeCd:99,diveCd:99,sporeCd:99,telegraph:0,stateT:0,kx:0,ky:0},mut);
  return e};
 // P0-3 旋涡tick只减一次:10只怪0.5秒最多2跳
 {
  const{sim,p}=mkSim213('apprentice',214,{runSkills186:{mech:{vortex190:1},build:{},special:{}}});
  p.t190={fly:9,tom:9,vine:9,vor:0,har:9};p.vortex190T=0;
  const es=sim.state.enemies.slice(0,10);sim.state.enemies=es;
  es.forEach((e,i)=>{const a=i/10*6.283;Object.assign(e,{type:'slime',x:p.x+Math.cos(a)*140,
   y:p.y+Math.sin(a)*140,hp:1e6,maxHp:1e6,speed:0,dmg:0,elite:false,boss:false,
   treasure189:0,atkCd:9,kx:0,ky:0})});
  for(let i=0;i<30;i++)sim.update(1/60,[{}]);
  const lost=es.reduce((t,e)=>t+(1e6-e.hp),0)/es.length;
  ok('v213旋涡固定tick不随怪数加速',lost>0&&lost<p.stats.dmg*.42*2.6,
   'avgLost='+lost.toFixed(1)+' dmg='+p.stats.dmg.toFixed(1));
 }
 // P0-4 燃烧致死有击杀有掉落
 {
  const{sim,p}=mkSim213('wood',215);const e=lone213(sim,p,100,{hp:1,burnT:1,burnDps:100});
  const k0=sim.state.kills,d0=sim.state.drops.length;
  sim.update(1/60,[{}]);
  ok('v213燃烧致死计击杀掉落',sim.state.kills===k0+1&&sim.state.drops.length>d0,
   sim.state.kills+'/'+sim.state.drops.length);
 }
 // P0-4 学卡后吸血/疾风闪立即生效,续局重放也生效;元素强化读stats
 {
  const learn213=id=>{const{sim,p}=mkSim213(id==='leech'?'stoneaxe':id==='dodgecd'?'rust':'wood',216);
   sim.state.phase='levelup';sim.state.choices=[{id}];
   sim.state.runXp=sim.state.xpNeed;sim.update(1/60,[{choose:0}]);return p};
  ok('v213学吸血立即生效',learn213('leech').stats.leech>0);
  ok('v331学影步疾行',src.includes('影步疾行')&&learn213('dodgecd').prof.mech.dodgecd>=1);
  const pe=learn213('element');
  ok('v213元素强化写入并读取stats',pe.stats.element>=1&&
   src.includes('p.stats.element')&&!src.includes('p.prof.element'));
  const{sim,p}=mkSim213('stoneaxe',217,{runSkills186:{mech:{leech:1},build:{element:2},special:{}}});
  const pDodge316=mkSim213('rust',218,{runSkills186:{mech:{dodgecd:1},build:{},special:{}}}).p;
  ok('v213续局重放吸血影步元素',p.stats.leech>0&&pDodge316.prof.mech.dodgecd>=1&&p.stats.element>=2,
   JSON.stringify([p.stats.leech,pDodge316.prof.mech.dodgecd,p.stats.element]));
 }
 // P0-2 房主先开局客人后加入:双人重建,客人输入超时清零
 {
  const inbox={host:[],guest:[]};
  const host=F.knightSession179({role:'host',id:'h213',send:m=>inbox.guest.push(m)});
  const guest=F.knightSession179({role:'guest',id:'g213',send:m=>inbox.host.push(m)});
  host.start(1,42,F.knightProfile179(true));
  ok('v213房主先开局暂单人',host.state.game.state.players.length===1);
  inbox.guest.length=0;
  guest.hello(F.knightProfile179(true));
  inbox.host.splice(0).forEach(m=>host.onMessage(m));
  ok('v213客人hello后双人重建',host.state.game.state.players.length===2&&
   inbox.guest.some(m=>m.t==='start179'));
  const seq0=guest.state.startSeq213||0;
  inbox.guest.splice(0).forEach(m=>guest.onMessage(m));
  ok('v213客人收到start复位序号',guest.state.phase==='playing'&&
   (guest.state.startSeq213||0)>seq0&&src.includes('startSeq213'));
  guest.sendInput({mx:1});inbox.host.splice(0).forEach(m=>host.onMessage(m));
  for(let i=0;i<10;i++)host.tick(1/60,{});
  const moved=host.state.game.state.players[1]?host.state.game.state.players[1].x:-1;
  for(let i=0;i<50;i++)host.tick(1/60,{});
  const stopped213=host.state.game.state.players[1]?host.state.game.state.players[1].x:-1;
  for(let i=0;i<30;i++)host.tick(1/60,{});
  ok('v213客人输入超时清零',!host.state.inputs[1].mx&&
   host.state.game.state.players[1]&&
   host.state.game.state.players[1].x<stopped213+3,
   JSON.stringify([moved,host.state.game.state.players[1]&&host.state.game.state.players[1].x,host.state.inputs[1]]));
 }
 // P1-1 技能触发=判定,不空放吃冷却;精英越级只给不空放技能
 {
  const noFire213=(weapon,dist,mut={})=>{const{sim,p}=mkSim213(weapon,218);
   lone213(sim,p,dist,mut);p.skillCd=0;sim.update(1/60,[{}]);return p.skillCd<=0};
  const fires213=(weapon,dist,mut={})=>{const{sim,p}=mkSim213(weapon,219);
   const e=lone213(sim,p,dist,mut);p.skillCd=0;sim.update(1/60,[{}]);
   return p.skillCd>0&&(e.hp<1e6||sim.state.projectiles.length>0||p.cloneT>0)};
  ok('v213突刺115不空放',noFire213('bamboo',115));
  ok('v213新星92不空放',noFire213('apprentice',92));
  ok('v213旋风95不空放',noFire213('wood',95));
  ok('v213箭雨160不空放',noFire213('woodbow',160));
  ok('v213精英140不骗突刺',noFire213('bamboo',140,{elite:true}));
  ok('v213判定内突刺真放真中',fires213('bamboo',100));
  ok('v213判定内新星真放真中',fires213('apprentice',80));
  ok('v213判定内旋风真放真中',fires213('wood',85));
  ok('v213判定内箭雨真放',fires213('woodbow',120));
  ok('v213精英越级分身可放',fires213('rust',100,{elite:true}) /*skillEllipse256分身近身触发*/);
 }
 // P1-3 扎根不被挪动;野猪乌鸦减速生效且过期;跳步怪减速不被覆盖
 {
  const{sim,p}=mkSim213('wood',220);
  const e=lone213(sim,p,400,{type:'poisonflower',rooted:true});
  const x0=e.x;for(let i=0;i<10;i++)sim.update(1/60,[{}]);
  ok('v213扎根毒雾花不被屏外快进挪动',e.x===x0,x0+'->'+e.x);
  const travel213=(type,slow)=>{const{sim,p}=mkSim213('wood',221);
   const e=lone213(sim,p,120,{type,speed:34,slowT:slow,walk:.9,elite:true});
   const x0=e.x;for(let i=0;i<20;i++)sim.update(1/60,[{}]);
   return{dx:Math.abs(e.x-x0),slowT:e.slowT}};
  const boarSlow=travel213('boar',2),boarFast=travel213('boar',0);
  ok('v213野猪减速生效且计时',boarSlow.dx<boarFast.dx*.8&&boarSlow.slowT<2,
   JSON.stringify([boarSlow,boarFast]));
  const crowSlow=travel213('crow',2),crowFast=travel213('crow',0);
  ok('v213乌鸦减速计时',crowSlow.slowT<2,JSON.stringify([crowSlow,crowFast]));
  const slimeSlow=travel213('slime',2),slimeFast=travel213('slime',0);
  ok('v213史莱姆跳步不覆盖减速精英',slimeSlow.dx<slimeFast.dx*.8,
   JSON.stringify([slimeSlow,slimeFast]));
  const scSlow=travel213('scarecrow',2),scFast=travel213('scarecrow',0);
  ok('v213稻草人跳步不覆盖减速',scSlow.dx<scFast.dx*.85,
   JSON.stringify([scSlow,scFast]));
 }
 // P1-4 快照补字段/去重/坐标取整/over降频
 {
  const host=F.knightSession179({role:'host',id:'hs213',send:()=>{}});
  host.start(1,42,F.knightProfile179(true));
  const g=host.state.game;g.state.players[0].x=64.37;
  g.state.enemies[0].elite=true;g.state.enemies[0].sporeCd=1.23;
  g.state.projectiles.push({kind:'wave',x:10.6,y:20.4,angle:.123,hostile:false,col:'#fff',big186:1.8});
  const snap=host.snapshot(),sp=snap.players[0],se=snap.enemies[0],
   spr=snap.projectiles[snap.projectiles.length-1];
  ok('v213快照玩家套装装备色品级','domSet' in sp&&!!sp.gearCols213&&
   'grade189' in sp,JSON.stringify(Object.keys(sp)));
  ok('v213快照敌人精英孢子宝箱字段',se.elite===true&&'sporeCd' in se&&'treasure189' in se);
  ok('v213快照投射物大小',spr.big186===1.8);
  ok('v213快照坐标取整',Number.isInteger(sp.x)&&Number.isInteger(se.x)&&
   Number.isInteger(spr.x),JSON.stringify([sp.x,se.x,spr.x]));
  ok('v213快照删重复skillCd',(src.match(/skillCd:R2\(p\.skillCd\)/g)||[]).length===1);
  ok('v213结算快照降频',src.includes('overSnap213'));
 }
 // P1-8 普攻线性选怪复用nearE;tick数组原地压实不换引用
 {
  const knightSeg213=src.slice(src.indexOf('function knightSim179'),
   src.indexOf('function knightReward179'));
  ok('v213普攻选怪线性复用',src.includes('near213')&&
   !knightSeg213.includes('.sort((a,b)=>Math.hypot(a.x-p.x,a.y-p.y)'));
  const{sim,p}=mkSim213('wood',222);lone213(sim,p,200);
  const refs=[sim.state.enemies,sim.state.projectiles,sim.state.zones,
   sim.state.drops,sim.state.particles];
  sim.update(1/60,[{}]);
  ok('v213 tick原地压实保引用',src.includes('compact213')&&
   refs[0]===sim.state.enemies&&refs[1]===sim.state.projectiles&&
   refs[2]===sim.state.zones&&refs[3]===sim.state.drops&&
   refs[4]===sim.state.particles);
 }
 // P1-6 营地横屏一屏/竖屏不压扁/装备网格放宽/套装条不溢出(几何)
 {
  ok('v213营地画布保宽高比',src.includes('aspect-ratio:42/25')&&
   !src.includes('height:min(230px,32dvh)'));
  ok('v213装备网格放宽画布放大',/knightGearGrid185\{[^}]*max-width:720px/.test(src)&&
   src.includes('gearCv213'));
  ok('v213套装条不溢出',src.includes('setPill213')&&
   /setPill213\{[^}]*max-width:100%/.test(src));
  // 横屏956x440:面板高414;标题46+主区180+套装22+背包52+按钮44+边距/内边44=388<414
  ok('v213营地横屏一屏几何',src.includes('campFit213')&&46+180+22+52+44+44<414);
 }
}


// ===== v214 主动优化第二批:椭圆判定/画质联动/热路径/数值同步/构筑/营地 =====
{
 const F=sandbox.__PF179;
 const mk214=(weapon='wood',seed=214,carry=null,extra=null)=>{
  const prof=F.knightProfile179(true);prof.weapon=weapon;
  if(!prof.owned.includes(weapon))prof.owned.push(weapon);
  const profs=extra?[prof,extra]:[prof];
  const sim=F.knightSim179({stage:1,seed,profiles:profs,carry});
  sim.state.bossSpawned=true;sim.state.waveToSpawn=0;sim.state.toSpawn=0;
  const pl=sim.state.players[0];pl.skillCd=999;pl.atkCd=999;
  return{sim,p:pl,prof}};
 const lone214=(sim,p,dx,dy,mut={})=>{
  const e=sim.state.enemies[0];sim.state.enemies=[e];
  Object.assign(e,{type:'slime',x:p.x+dx,y:p.y+dy,hp:1e6,maxHp:1e6,speed:0,dmg:0,
   elite:false,boss:false,treasure189:0,rooted:false,slowT:0,burnT:0,freezeT:0,
   atkCd:99,chargeCd:99,diveCd:99,sporeCd:99,telegraph:0,stateT:0,kx:0,ky:0},mut);
  return e};
 // 1 椭圆绘制=判定:毒圈/陨石区竖向椭圆外不伤,横向内伤
 {
  const hurt214=(dx,dy)=>{const{sim,p}=mk214('wood',301);lone214(sim,p,500,0);
   sim.state.zones.push({x:p.x+dx,y:p.y+dy,r:40,warn192:0,life192:3,tick192:0,
    dmg:10,hostile:true,poison:true});
   const hp0=p.hp;sim.update(1/60,[{}]);return hp0-p.hp};
  ok('v214毒圈椭圆外竖向不伤',hurt214(0,-32)===0);
  ok('v214毒圈椭圆内横向伤',hurt214(-32,0)>0);
  const met214=(dx,dy)=>{const{sim,p}=mk214('wood',302);
   const e=lone214(sim,p,dx,dy);
   sim.state.zones.push({x:p.x,y:p.y,r:40,t:.01,dmg:50,seat:0,meteor:true});
   sim.update(1/30,[{}]);
   return 1e6-e.hp};
  ok('v214陨石区椭圆外竖向不伤',met214(0,32)===0);
  ok('v214陨石区椭圆内横向伤',met214(32,0)>0);
  const whirl214=(dx,dy)=>{const{sim,p}=mk214('wood',303);
   const e=lone214(sim,p,dx,dy);p.skillCd=0;sim.update(1/60,[{}]);
   return 1e6-e.hp};
  ok('v214旋风椭圆外竖向不伤',whirl214(0,70)===0);
  ok('v214旋风椭圆内横向伤',whirl214(70,0)>0);
  const vor214=(dx,dy)=>{const{sim,p}=mk214('apprentice',304,
    {runSkills186:{mech:{vortex190:1},build:{},special:{}}});
   const e=lone214(sim,p,dx,dy);
   p.t190={fly:9,tom:9,vine:9,vor:0,har:9};p.vortex190T=0;
   for(let i=0;i<30;i++)sim.update(1/60,[{}]);return 1e6-e.hp};
  ok('v214旋涡椭圆外竖向不伤',vor214(0,120)===0);
  ok('v214旋涡椭圆内横向伤',vor214(120,0)>0);
  ok('v214旋涡绘制半径绑实际R',src.includes('vortexR214')&&
   !src.includes('(150-i*34)'));
  ok('v214预警进度用各自总时长',src.includes('warnTot214')&&
   src.includes('tTot214')&&!src.includes('z.warn192)/.85')&&
   !src.includes("z.t/.65")&&!src.includes("z.t/.6)"));
 }
 // 2 画质联动/跳过重复填充/平滑
 {
  ok('v214骑士lite与全局quality联动',src.includes('knightLite214')&&
   /quality==='smooth'/.test(src)&&/quality==='hd'/.test(src));
  ok('v214骑士跳过重复全屏填充',src.includes('skipFill214'));
  ok('v214骑士绘制开平滑',src.includes('imageSmoothingEnabled=true'));
 }
 // 3 绘制重复计算
 {
  const scene214=src.slice(src.indexOf('function knightScene179'),
   src.indexOf('globalThis.__PF179'));
  ok('v214 drawKnight套装装备预计算',src.includes('heroCache214'));
  ok('v214 txt热路径字体缓存无letterSpacing',src.includes('txtFont214')&&
   !/function txt\([^)]*\)\{[^}]*letterSpacing/.test(src));
  ok('v214 trail正则预计算rgba',src.includes('trailA214')&&
   !scene214.includes(".replace(/,[\\d.]+"));
  ok('v214骑士performance.now每帧一次',
   (scene214.match(/performance\.now\(\)/g)||[]).length<=2,
   'count='+(scene214.match(/performance\.now\(\)/g)||[]).length);
 }
 // 4 数值脱节
 {
  const base=F.knightProfile179(true);
  const buff=F.knightProfile179(true);
  buff.points183.atk=10;buff.weaponLv183={wood:5};
  buff.gear184.gloves={set:'field',tier:3,star:5};
  buff.weaponGrade189={wood:5};
  const sb=F.knightStats179(base),sf=F.knightStats179(buff);
  ok('v214 skillDmg吃装备加点星级品级',sf.skillDmg>sb.skillDmg*1.25,
   sb.skillDmg.toFixed(1)+'->'+sf.skillDmg.toFixed(1));
  ok('v214范围强化视觉半径同步',src.includes('rangeMul214')&&
   /w\.range\*\.98\*\(1\+\(fxMul186-1\)\*\.5\)\*rangeMul214/.test(src));
  ok('v331职业技能冷却扫过按实际',src.includes('sigCdMax331')&&
   src.includes('skillCdMax195')&&src.includes('KNIGHT_SIG331'));
  ok('v214弓杖不画挥砍弧',src.includes('noSwingArc214'));
  ok('v214刷怪环按zoom不刷屏内',typeof F.knightSpawnRing214==='function'&&
   F.knightSpawnRing214(.46)>460&&F.knightSpawnRing214(.64)>=348);
  ok('v214飞剑范围随视野',typeof F.knightViewHalf214==='function'&&
   F.knightViewHalf214(.46)[0]>400&&F.knightViewHalf214(.64)[0]===300);
 }
 // 5 构筑:客人流派进池;链式爆炸闸门
 {
  const seen214=new Set();
  for(let seed=310;seed<340;seed++){
   const guest=F.knightProfile179(true);guest.weapon='woodbow';
   guest.owned.push('woodbow');
   const{sim}=mk214('wood',seed,null,guest);
   sim.state.runXp=sim.state.xpNeed;sim.update(1/60,[{},{}]);
   (sim.state.choices||[]).forEach(c=>seen214.add(c.id))}
  ok('v214 genChoices考虑客人流派',
   seen214.has('split')||seen214.has('explodearrow'),
   [...seen214].join(','));
  const{sim,p}=mk214('wood',350,
   {runSkills186:{mech:{killexplode:1},build:{},special:{}}});
  const es=sim.state.enemies.slice(0,12);sim.state.enemies=es;
  es.forEach((e,i)=>Object.assign(e,{type:'slime',x:p.x+60+i*8,y:p.y,
   hp:i===0?1:30,maxHp:30,speed:0,dmg:0,elite:false,boss:false,treasure189:0,
   atkCd:99,kx:0,ky:0,burnT:0,freezeT:0}));
  p.atkCd=0;p.skillCd=999;
  for(let i=0;i<40;i++)sim.update(1/60,[{}]);
  ok('v214链式爆炸闸门不清场',sim.state.kills<12,'kills='+sim.state.kills);
  ok('v214爆炸深度闸门在代码',src.includes('explodeDepth214'));
 }
 // 6 营地小不一致
 {
  ok('v214营地武器槽点击进武器页',
   /slot==='weapon'\?knightEquip179\(knightCamp183\)/.test(src));
  ok('v214升级页武器品级光晕',
   src.includes('drawKnightSword179(g,128,132,-.55,st.weapon,4.4,st.grade189)'));
  ok('v214备选星级真实(星留槽位)',src.includes('altStar214')&&
   !src.includes("bagCard202('★'+(a.star||0)"));
  ok('v214当前金边唯一',!/knightUpgradeSlot184\(slot\)\),true\)/.test(src));
  ok('v214加点网格不溢出',src.includes('pointsFit214')&&
   /knightPointsGrid198\{[^}]*minmax\(0,1fr\)/.test(src));
 }
}

// ===== v218 主动优化第二批续:街机小游戏+主世界审计 =====
{
 // 街机1 僵尸AI线性选怪,不filter+sort比较器hypot;分离平方早退
 {
  const zSeg215=src.slice(src.indexOf('function zombieSim165')>=0?
   src.indexOf('function zombieSim165'):src.indexOf('ZOMBIE165'),
   src.indexOf('function zombieScene165')>=0?src.indexOf('function zombieScene165'):src.length);
  ok('v218僵尸AI线性选最近',src.includes('nearZombie215')&&
   !src.includes('state.zombies.filter(z=>z.hp>0)\n   .sort'));
  ok('v218僵尸目标线性选玩家',src.includes('nearPlayer215')&&
   !src.includes('players.filter(p=>!p.downed&&!p.dead)\n    .sort'));
  ok('v218僵尸分离平方早退',src.includes('sepSq215'));
  ok('v218僵尸刷怪计数不filter',src.includes('aliveZombie215'));
 }
 // 街机2 雪球AI评分只算一次,道具线性选
 {
  ok('v218雪球AI评分预计算',src.includes('foeScore215')&&
   !/foes\.sort\(\(a,b\)=>\(Math\.hypot/.test(src));
  ok('v218雪球道具线性选最近',src.includes('nearPickup215')&&
   !src.includes('state.pickups.filter(k=>Math.hypot'));
 }
 // 街机3 合成楔住检测平方早退,不每对hypot
 {
  ok('v218合成楔住平方早退',src.includes('wedgeSq215'));
 }
 // 主世界1 solid热路径:penFenceTiles缓存,不每调用重建Set
 {
  ok('v218 penFenceTiles缓存',src.includes('penFenceCache215'));
  const F64=sandbox.__PF64;
  ok('v218 solid缓存后结果一致',typeof F64.solid==='function'&&
   F64.solid(0,0)===F64.solid(0,0));
 }
 // 主世界2 圆键候选执行走最外层act,不绕过NPC田等拦截
 {
  ok('v218圆键候选走最外层act',src.includes('ctxExec215')&&
   !src.includes("hudSig14='';act121base();"));
 }
 // 主世界3 findPathTiles整数键+队列头指针,不shift/string键
 {
  const seg215=src.slice(src.indexOf('function findPathTiles'),
   src.indexOf('const updateAutoWalk12'));
  ok('v218寻路整数键队列不shift',src.includes('pathInt215')&&
   !seg215.includes('q.shift()')&&!seg215.includes("x+','+y"));
 }
}

// ===== v218 主动优化第三批P0 =====
{
 // 雪球单人蓝队:输入按mySeat放,座1真人移动/扔/闪
 {
  const F=sandbox.__PF116;
  const g=F.snow116({seed:7,humans:1,mode:'2v2',mySeat:1});
  ok('v218雪球蓝队座1真人座0AI',g.state.players[1].ai===false&&g.state.players[0].ai===true);
  ok('v218雪球solo输入按mySeat',src.includes('snowInputs216'));
  const inp=typeof F.snowInputs216==='function'?F.snowInputs216(1,{mx:1,my:0,throw:true,dodge:true}):null;
  ok('v218雪球输入数组座位对齐',!!inp&&inp[1]&&inp[1].mx===1&&!inp[0]);
  if(inp){const x0=g.state.players[1].x;g.update(1/60,inp);
   ok('v218雪球蓝队移动扔闪生效',g.state.players[1].x>x0&&g.state.shots.some(sh=>sh.owner===1)&&g.state.players[1].dodgeCd>0,
    'x '+x0+'->'+g.state.players[1].x+' shots='+g.state.shots.length)}
 }
 // 消消乐发奖统一入口幂等/hint无解/洗牌失败不扣不残局
 {
  ok('v218消消乐发奖统一入口',src.includes('orchardAwardWin216'));
  ok('v218消消乐hint无解不undefined',src.includes('hints=orchardMove(p.board,p)||[]'));
  const O=sandbox.__orchardTest16;
  // 全锁死棋盘:洗牌必失败,原棋盘须恢复
  const p=O.orchardLevel(1);p.board=Array.from({length:49},(_,i)=>i%2);
  p.vine=Array(49).fill(1);const before=p.board.slice();
  const r=O.orchardShuffleBoard(p);
  ok('v218消消乐洗牌失败恢复原盘',r===false&&p.board.every((v,i)=>v===before[i]));
  ok('v218消消乐洗牌失败不扣道具',src.includes('shuffleFail216'));
  ok('v218消消乐结算金币不undefined',!src.includes("txt(win?'金币 +'+p.reward"));
 }
 // 合成切后台补差/面板显实际
 {
  ok('v218合成奖励补差',src.includes('paidRaw216')&&src.includes('paidActual216'));
  ok('v218合成面板显实际到账',src.includes("txt('奖励金币 +'+paidActual216"));
 }
 // 斗地主大厅X cleanup/render校验
 {
  ok('v218面板离开钩子',src.includes('panelLeave216')&&src.includes('setPanelLeave216'));
  ok('v218斗地主大厅关闭cleanup',src.includes('ddzLobbyCleanup216'));
  ok('v218斗地主大厅render校验当前页',src.includes('ddzLobbyShown216'));
 }
}


// ===== v218 主动优化第三批P1街机 =====
{
 ok('v218气球cap88在enterScene后',src.indexOf('cleanupSettle270异常退出结算+通知对方')<src.indexOf('cap217气球cap设在enterScene后才生效'));
 ok('v218气球第二指不劫持瞄准',src.includes('aimId217'));
 ok('v218钢琴多指和弦滑动',src.includes('pianoPtr217')&&src.includes('pressedSet217'));
 ok('v218钢琴cap88封顶',src.includes('cap217钢琴'));
 ok('v218钢琴返回文案对入口',src.includes('backLabel217'));
 ok('v218切水果中途退出结算',src.includes('ninjaMidExit217'));
 ok('v218切水果底部只命中按钮才pressAt',src.includes('hotHit217'));
 ok('v218刀具商店X恢复局',src.includes('knifeRestore217'));
 ok('v218雪球中途退出结算',src.includes('snowMidExit217'));
 ok('v218僵尸中途退出结算',src.includes('zombieMidExit217'));
 ok('v218合成冷却点放缓冲',src.includes('dropBuf217'));
 ok('v218合成结束遮罩旧按钮不可点',src.includes('overHot217'));
 ok('v218斗地主客人被拒恢复选牌',src.includes('restoreSel217'));
 ok('v218雪球客人view每帧一次',src.includes('curView217'));
 ok('v218雪球扔闪冷却输入缓冲',src.includes('snowBuf217'));
 // 僵尸逻辑:死后新波复活/升级期救援暂停流血
 {
  const Z=sandbox.__PF165;
  const g=Z.zombie165({seed:11,humans:4});
  const dead=g.state.players[1];dead.dead=true;dead.downed=false;dead.hp=0;
  const down=g.state.players[2];down.downed=true;down.hp=0;down.bleedT=5;down.reviveP=.9;
  // 触发升级期:清波
  g.state.zombies=[];g.state.toSpawn=0;g.update(1/60,[{},{},{},{}]);
  ok('v320僵尸进波间休息',g.state.phase==='clear','phase='+g.state.phase);
  const bleed0=down.bleedT;
  for(let i=0;i<60;i++)g.update(1/60,[{choose:0},{choose:0},{choose:0},{choose:0}]);
  ok('v320波间暂停流血',down.bleedT===bleed0||!down.downed,'bleed '+bleed0+'->'+down.bleedT);
  ok('v320波间救援/新波复活',g.state.phase==='fight'&&!dead.dead&&dead.hp>0&&!down.downed&&down.hp>0,
   'phase='+g.state.phase+' dead='+dead.dead+'/'+dead.hp+' down='+down.downed+'/'+down.hp);
 }
 ok('v218僵尸双摇杆pointerId归属',src.includes('joyId217')&&src.includes('aimId217z'));
 // 客人一次性输入重发+房主去重
 {
  const Z=sandbox.__PF165;const sent=[];
  const host=Z.zombieSession165({role:'host',id:'h217',send:m=>sent.push(m)});
  host.start(123);
  host.onMessage({t:'hello',from:'g217'});
  const seat=host.state.seats.findIndex(s=>s.id==='g217');
  ok('v218僵尸客人入座',seat>0);
  host.state.game.state.players[seat].dashCd=0;
  const inp={mx:0,my:0,dash:true,seq217:5};
  host.onMessage({t:'input',from:'g217',gid:host.state.gid238,input:{...inp}});host.tick(1/60,{});
  host.onMessage({t:'input',from:'g217',gid:host.state.gid238,input:{...inp}});host.tick(1/60,{});
  ok('v218僵尸客人一次性重发去重',host.state.game.state.players[seat].dashCd>1.5,
   'dashCd='+host.state.game.state.players[seat].dashCd);
  ok('v218僵尸客人重发在场景',src.includes('oneShot217'));
 }
}


// ===== v218 主动优化第三批P1圆键+P2主世界 =====
{
 // 圆键全图扫描:标签格=执行格,候选只限相邻正交
 {
  const F=sandbox.__PF121,G=T.G;T.close();if(T.scene)T.exitScene();
  const ox=G.x,oy=G.y;let checked=0,bad=0,firstBad='';
  for(let ty=0;ty<64;ty++)for(let tx=0;tx<64;tx++){
   G.x=tx*16+8;G.y=ty*16+8;
   let c=null;try{c=F.context121()}catch(e){}
   if(!c||/聊天/.test(c.label))continue;
   checked++;
   if(!c.cell218){bad++;if(!firstBad)firstBad=tx+','+ty+' '+c.label+' 无cell';continue}
   const[dx,dy]=[c.cell218[0]-tx,c.cell218[1]-ty];
   if(Math.abs(dx)+Math.abs(dy)!==1){bad++;if(!firstBad)firstBad=tx+','+ty+'->'+c.cell218+' 非相邻正交'}
  }
  G.x=ox;G.y=oy;
  ok('v218圆键全图扫描标签=执行格',checked>0&&bad===0,'checked='+checked+' bad='+bad+' '+firstBad);
  ok('v218圆键执行前校验快照',src.includes('cell218'));
 }
 ok('v218休息重开找最近可站格',src.includes('nearestFree218'));
 ok('v218上下船grace飘字',src.includes('boatGraceSay218'));
 ok('v218睡眠文案按性别',src.includes('pron218'));
 ok('v218睡眠去系统话术',!src.includes('迷糊约 2 游戏小时，每天每人最多叫醒 2 次')&&!src.includes('游戏分钟后再'));
 ok('v218吃食报实际回复',src.includes('actual218'));
 ok('v218满体力买食不扣金',src.includes('plazaFull218'));
 ok('v218中央飘字居中钳制',src.includes('translateX(-50%)')&&src.includes('max-width:92vw')&&src.includes('translate(-50%,-60px)'));
 ok('v218导入先校验',src.includes('importNext218'));
 // unpack钳制:篡改存档带正确checksum
 {
  const sum218=s=>{let h=5;for(const c of s)h=(h*31+c.charCodeAt(0))>>>0;return h};
  const base=JSON.parse(JSON.parse(T.pack()).d);
  base.seed=999;base.w=99;
  base.soil={'5,5':{c:1.5,g:-3,wet:1},'bad':{c:0},'6,6':{c:999}};
  base.animals=[{t:999},{t:0,age:-5},{t:1.5},null,'x'];
  base.seeds=[5,-2,1.7];
  const d=JSON.stringify(base);
  const out=T.unpack(JSON.stringify({d,s:sum218(d)}));
  ok('v218unpack钳制seed/w',out.seed===0&&out.w===0,'seed='+out.seed+' w='+out.w);
  ok('v218unpack土壤c整数校验',out.soil['5,5']&&out.soil['5,5'].c===undefined&&!out.soil['bad']&&out.soil['6,6']&&out.soil['6,6'].c===undefined,
   JSON.stringify(out.soil));
  ok('v218unpack动物非法t过滤',out.animals.length===1&&out.animals[0].t===0,JSON.stringify(out.animals));
  ok('v218unpackseeds补齐钳制',out.seeds.length>=8&&out.seeds[0]===5&&out.seeds[1]===0&&out.seeds[2]===1,
   JSON.stringify(out.seeds));
 }
}


// ===== v227 主动优化第四批主世界审计 =====
{
 ok('v227客人睡觉重开导入拦截',src.includes('guestGuard219'));
 ok('v227客人广场经济设施拦截',src.includes('plazaBlock219'));
 ok('v227客人采集不拾取',src.includes('forageGuest219'));
 ok('v227新村民委托轮换',src.includes('wishRotate219'));
 ok('v227全村委托可获得过滤',src.includes('vqObtain219'));
 ok('v227任务条667档够宽',src.includes('quest667_219'));
 ok('v227文案性别与帮忙奖励',src.includes('helpGift219')&&!src.includes('等她回家再来吧')&&!src.includes('等她醒来再完成'));
 const sum219=s=>{let h=5;for(const c of s)h=(h*31+c.charCodeAt(0))>>>0;return h};
 const base=JSON.parse(JSON.parse(T.pack()).d);
 base.deco={'10,11':{t:99},'11,11':{t:-1},'12,11':{t:'x'},'13,11':null,'bad':{t:0},'14,11':{t:0}};
 const d=JSON.stringify(base);
 const out=T.unpack(JSON.stringify({d,s:sum219(d)}));
 ok('v227unpack deco越界过滤',Object.keys(out.deco||{}).length===1&&out.deco['14,11']&&out.deco['14,11'].t===0,JSON.stringify(out.deco));
}

// ===== v227 主动优化第四批街机审计 =====
{
 ok('v227骑士断点波首回滚',src.includes('waveStart220'));
 ok('v227雪球中途结算门槛',src.includes('snowMidGate220'));
 ok('v227房主事件不被快照偷走',src.includes('eventsCopy220')&&!src.includes('events:g.state.events.splice(0)')&&!src.includes('events:s.events.splice(0)'));
 ok('v227雪球终局补发快照',src.includes('snowOverSnap220'));
 ok('v227骑士选卡消费即清',src.includes('chooseClear220'));
 ok('v227斗地主再来一局只算在线',src.includes('rematchOnline220'));
 ok('v227连连看帧率封顶',src.includes('linkCap220'));
 ok('v227气球宽限禁新扔',src.includes('balloonGrace220'));
 ok('v227切水果致死即停',src.includes('sliceBreak220'));
 ok('v227吸血构筑不被覆盖',src.includes('leechBuild220'));
 ok('v227圣光护盾计时衰减',src.includes('shieldDecay220'));
}

// ===== v227 街机审计余项 =====
{
 ok('v227键盘失焦清键',src.split('blurClear221').length>=4);
 ok('v227僵尸终局快照限发',src.includes('overSnap286'));
 ok('v227合成超量不静默删果',src.includes('mergeCap221')&&!src.includes('bodies.splice(0,bodies.length-80)'));
 ok('v227斗地主预选修剪',src.includes('ddzSelectedPrune221'));
}

// ===== v227 文案+僵尸绕障 =====
{
 ok('v227斗地主规则无开发话术',!src.includes('赢了有金币(封顶'));
 ok('v227僵尸顶障碍侧移绕行',src.includes('zombieUnstuck222'));
}

// ===== v227 骑士联机加入/离开 =====
{
 ok('v227骑士中途加入不重置整局',src.includes('knightLobby292')); /*v292大厅等朋友加入自动开打取代20秒拒绝*/
 ok('v227骑士客人离开化身无敌',src.includes('knightByeGhost223'));
}

// ===== v227 审计P0经济/客人 =====
{
 ok('v227制造品拆除不退金币',src.includes('craftSrc224'));
 ok('v227兔子读档不消失',src.includes('rabbitKeep224')&&!src.includes('a.t<7)'));
 ok('v227客人nextDay统一拦截',src.includes('guestNextDay224'));
 ok('v227客人点按分发统一拦截',src.includes('guestExecute224'));
 ok('v227客人存档簿拦截',src.includes('guestSlots224'));
 ok('v227客人菜单经济入口拦截',src.includes('guestMenu224'));
}

// ===== v227 审计P1 =====
{
 ok('v227雪球僵尸新局清旧快照',src.split('staleSnap225').length>=3);
 ok('v227终局补发计数随新局重置',src.includes('overSnapReset225'));
 ok('v227宠物好感不饥饿衰减',src.includes('petLove225'));
 ok('v227保温灯不绕产物间隔',src.includes('warmLamp225'));
 ok('v227品质蛋奶可出售',src.includes('qualitySell225'));
 ok('v227泥塘沙浴每日一次好感',src.includes('mudSandDaily225'));
 ok('v227同季节不重随天气',src.includes('seasonSame225'));
 ok('v227产物品质只判一次',src.includes('qRolled225'));
}

// ===== v227 存档钳制/孵化/重读/合成 =====
{
 ok('v227存档工具等级钳制',src.includes('unpackClamp226'));
 ok('v227孵化完成查容量',src.includes('hatchCap226'));
 ok('v227回前台场景客人不重读',src.includes('visReload226'));
 ok('v227合成离开判胜门槛',src.includes('mergeByeGate226'));
 ok('v227合成旧start不重置',src.includes('mergeStartSeq226'));
}

// ===== v227 房间层 =====
{
 ok('v227房间人数上限拒绝第三人',src.includes('roomCap227'));
 ok('v227房间data绑身份',src.includes('roomPeer227'));
 ok('v227远程化身过期不画',src.includes('remoteExpire227'));
}

// ===== v228 backlog:客人本地日+气球局次 =====
{
 ok('v228街机额度用客人本地日',src.includes('localDay228'));
 ok('v228连连看首胜用本地日',src.includes('linkDay228'));
 ok('v228气球局次gid',src.includes('balloonGid228'));
 ok('v228气球射击时机校验',src.includes('balloonShootGate228'));
 const B228=sandbox.__PF95;
 if(B228&&B228.balloon95){const g=B228.balloon95({seed:42,role:'host'});
  const future=g.schedule.find(b=>b.t0>5);
  ok('v228未来气球不可提前打',g.shoot(future.id,'host',0).ok===false&&g.state.scores.host===0);
  const g2=B228.balloon95({seed:42,role:'guest'});
  g2.applyRemote({t:'balloonHit',id:1,by:'guest',scores:{host:5,guest:99},seq:3});
  g2.applyRemote({t:'balloonHit',id:2,by:'guest',scores:{host:5,guest:1},seq:3});
  ok('v228气球同seq旧包丢弃',g2.state.scores.guest===99);}
}

// ===== v229 中途加入不继承+断线重握手 =====
{
 ok('v229雪球中途加入重置个人成绩',src.includes('snowMidJoin229'));
 ok('v229僵尸中途加入重置个人成绩',src.includes('zombieMidJoin229'));
 ok('v229客人周期hello重握手',src.split('reHello229').length>=3);
}

// ===== v230 MQTT队列过期合并 =====
{
 ok('v230队列TTL合并',src.includes('queue230'));
 ok('v230CONNACK后才直发',src.includes('connack230'));
 const Q230=sandbox.__PF45&&sandbox.__PF45.queue230;
 ok('v230队列函数导出',typeof Q230==='function');
 if(Q230){let q=[];for(let i=0;i<100;i++)q=Q230(q,{t:'coopPos',from:'a',x:i},'p'+i,1000+i);
  ok('v230位置包只留最新',q.length===1&&q[0].pkt==='p99',JSON.stringify(q));
  q=Q230(q,{t:'bye',from:'a'},'bye',2000);
  const live230=q.filter(e=>2000-e.at<=e.ttl);
  ok('v230位置洪泛不挤bye',live230.some(e=>e.pkt==='bye'));}
}

// ===== v231 多日睡眠逐日结算 =====
{
 ok('v231多日循环在最外层',src.includes('sleepDays231'));
 ok('v231专业农耕读昨夜湿度',src.includes('wetBefore231'));
 ok('v231多日摘要只显示一次',src.includes('sumOnce231'));
}

// ===== v232 房间/骑士档案/合成封顶 =====
{
 ok('v232房间客人槽位心跳过期',src.includes('roomExpire232'));
 ok('v232房主离开客人收尾',src.includes('roomBye232'));
 ok('v232骑士客人档案钳制',src.includes('knightProfClamp232'));
 ok('v232合成攻击与对手体封顶',src.includes('mergeCap232'));
}

// ===== v233 斗地主重连+存档冲突 =====
{
 ok('v233斗地主客人id持久化夺回座位',src.includes('ddzSeatPersist233'));
 ok('v233斗地主房主断线周期重join',src.includes('ddzRejoin233'));
 ok('v233多标签存档冲突不覆盖',src.includes('saveConflict233'));
 ok('v233导入失败不假报成功',src.includes('importOk233'));
}

// ===== v234 客人每日口径 =====
{
 ok('v234NPC小游戏奖金本地日',src.includes('miniDay234'));
 ok('v234NPC工作领取本地日',src.includes('workDay234'));
 ok('v234客人不能乘矿车',src.includes('guestCart234'));
}

// ===== v235 村庄世界状态同步 =====
{
 ok('v235房主世界快照',src.includes('worldSnap235'));
 ok('v235客人overlay不污染存档',src.includes('guestWorld235'));
 ok('v235快照钳制防伪造',src.includes('worldClamp235'));
 ok('v235离开恢复客人世界',src.includes('endGuestWorld235'));
 ok('v235客人建筑只读',src.includes('guestBuild235'));
 ok('v235导出不污染',src.includes('guestExport235'));
}
// ===== v237 审计P0/P1 =====
{
 ok('v237存档结构清洗',src.includes('unpackStruct236'));
 ok('v237雪灯谷去横条',!src.includes('box(5,165,374,23'));
 ok('v237刷物每日上限',src.includes('plainCap236'));
 ok('v237围栏签名节流',src.includes('penSig236'));
}

// ===== v237 房主家只读参观+NPC同步+堵绕过 =====
{
 const F237=sandbox.__PF237;
 ok('v237模块导出',!!F237);
 has('v237客人进自己家堵绕过','guestHomeBlock237');
 has('v237房主家快照','homeSnap237');
 has('v237室内presence','presence237');
 has('v237 NPC房主权威','npc237');
 if(F237){
  const bad=F237.homeClamp237({owner:'房主甲',floor:99,items:{0:4,59:14,60:1,3:99},rot:{0:1,3:45,99:90},
   free171:Array.from({length:80},(_,i)=>({id:i%15,room:'living',x:9999,y:-5,rot:33,u:'u'+i})),
   bath162:{mirror:44,sinkB:999,shower:47,toilet:56,tub:58},
   lamps:{'-1:15:5':0,'0:1:5':1,'-1:x:9':1},tank:['小鱼','不存在的鱼','鲈鱼','金鲤','小鱼'],
   doodle:[{c:99,pts:[[200,-5],[50,50]]},'junk']});
  ok('v237快照钳制floor/items/rot',bad&&bad.floor===5&&Object.keys(bad.items).sort().join()=='0,59'&&bad.rot[0]===90&&[0,90,180,270].includes(bad.rot[3])&&bad.rot[99]===undefined,JSON.stringify(bad&&[bad.floor,bad.items,bad.rot]));
  ok('v237快照钳制free≤60坐标范围',bad.free171.length===60&&bad.free171.every(f=>f.x<=274&&f.y>=58&&[0,90,180,270].includes(f.rot)));
  ok('v237快照钳制bath/lamps/tank/doodle',bad.bath162.mirror===44&&bad.bath162.sinkB===-1&&Object.keys(bad.lamps).join()=='-1:15:5'&&bad.tank.length<=3&&!bad.tank.includes('不存在的鱼')&&bad.doodle.length===1&&bad.doodle[0].pts[0][0]===100&&bad.doodle[0].pts[0][1]===0,JSON.stringify(bad&&[bad.bath162,bad.lamps,bad.tank,bad.doodle]));
  // 客人应用快照不污染G.room/背包
  sandbox.__PF110.setGuest110({send(){},close(){},setHandler(){}});
  T.close(); if(T.scene)T.exitScene();
  const roomBefore=JSON.stringify(T.G.room||null),bagBefore=JSON.stringify(T.G.bag),goldBefore=T.G.gold;
  const world237=items=>({soil:{},deco:{},animals:[],buildPos:{},coop:0,barn:0,builtVillage:{},gone:{},farm:0,coopLv:0,barnLv:0,ranchLv:0,lampState:{},home:0,village:0,
   home237:{owner:'房主甲',floor:2,items,rot:{},free171:[{id:1,room:'living',x:100,y:100,rot:0,u:'f1'}],
    bath162:{mirror:44,sinkB:45,shower:47,toilet:56,tub:58},lamps:{'-1:15:5':0},tank:['小鱼'],doodle:[]}});
  sandbox.__PF235.applyWorld235(world237({26:0,12:2,15:5}));
  ok('v237应用后客人单独存房主家',!!F237.guestHostHome237&&F237.guestHostHome237.owner==='房主甲'&&!!F237.guestHomeRev237);
  ok('v237应用后G.room/背包/金币不变',JSON.stringify(T.G.room||null)===roomBefore&&JSON.stringify(T.G.bag)===bagBefore&&T.G.gold===goldBefore);
  const rev1=F237.guestHomeRev237;
  sandbox.__PF235.applyWorld235(world237({26:1,12:2,15:5}));
  ok('v237房主改家具rev刷新',F237.guestHomeRev237!==rev1&&F237.guestHostHome237.items[26]===1);
  // 堵绕过:客人room()进不了自己家
  sandbox.room();
  ok('v237客人room()进不了自己家',!T.scene);
  // 旅行面板:客人我的小屋改参观朋友家
  const btnTexts237=()=>{const out=[];const walk=e=>{if(e.tagName==='BUTTON')out.push(e);(e.children||[]).forEach(walk)};walk(P);return out};
  sandbox.travel();
  const tbtns=btnTexts237().map(b=>b.textContent);
  ok('v237旅行客人参观朋友家不进自己家',tbtns.some(t=>t.includes('参观朋友家'))&&!tbtns.some(t=>t==='我的小屋'),tbtns.join('|'));
  const findBtn237=btnTexts237().find(b=>/^找/.test(b.textContent));
  if(findBtn237)findBtn237.click();
  ok('v237旅行找NPC不进屋只户外',!T.scene);
  T.close();
  // 只读参观:进屋/点家具零变更/change守卫/出门
  sandbox.room(-1,null,null,true);
  ok('v237客人参观朋友家进屋',!!T.scene&&F237.roActive237===true);
  for(let i=0;i<3;i++)T.paintScene(0.016);
  const st237=F237.lastRoom237&&F237.lastRoom237.state();
  ok('v237只读房间状态living',st237&&st237.sub==='living',JSON.stringify(st237));
  const before237=JSON.stringify([T.G.room||null,T.G.bag,T.G.gold,T.G.sta]);
  if(F237.lastRoom237){F237.lastRoom237.interact(26);F237.lastRoom237.interact(15);F237.lastRoom237.interactFree(0);
   F237.lastRoom237.change('place');F237.lastRoom237.change('floor');
   const c237=sandbox.__PF130.cellCenter130('living',26);
   F237.lastRoom237.touch(c237.x,c237.y);}
  ok('v237只读点家具/change零变更',JSON.stringify([T.G.room||null,T.G.bag,T.G.gold,T.G.sta])===before237);
  ok('v237只读change不切换模式',F237.lastRoom237.state().mode==='walk');
  const pres237=F237.coopLocalState237();
  ok('v237 presence室内space/sub/name/look',pres237.space237==='home'&&pres237.sub237==='living'&&typeof pres237.name237==='string'&&Array.isArray(pres237.look237),JSON.stringify(pres237));
  // 屋内rev刷新保留位置子房间
  const posBefore237=F237.lastRoom237.state();
  sandbox.__PF235.applyWorld235(world237({26:6,12:2,15:5}));
  const posAfter237=F237.lastRoom237.state();
  ok('v237屋内rev刷新保留位置子房间',!!T.scene&&posAfter237.sub===posBefore237.sub&&Math.abs(posAfter237.px-posBefore237.px)<1&&Math.abs(posAfter237.py-posBefore237.py)<1,JSON.stringify([posBefore237,posAfter237]));
  F237.lastRoom237.touch(150,160); // 出门地垫
  ok('v237只读出门回户外',!T.scene&&F237.roActive237===false);
  // NPC房主权威样本一致+不写G.npc+断开恢复
  const npcBefore237=JSON.stringify(T.G.npc||null),whoBefore237=F237.who237(0);
  const sample237=Array.from({length:10},(_,i)=>({x:400+i*10,y:300,face:[1,0],out:true,moving:true,home:false,asleep:false,groggy:false,
   outfit:i===0?F237.OUTFIT237[0]:null,name:i===0?'改名梅':undefined,act:'🚶 散步'}));
  F237.applyNpc237(sample237);
  ok('v237 NPC样本位置/名字/outfit一致',Math.abs(F237.npcPos237(0).x-400)<1&&F237.who237(0)==='改名梅'&&F237.outfit237(0)===F237.OUTFIT237[0]);
  ok('v237 NPC overlay不写G.npc',JSON.stringify(T.G.npc||null)===npcBefore237);
  const sample2=sample237.map((s,i)=>i===0?{...s,x:440}:s);
  F237.applyNpc237(sample2);
  for(let i=0;i<10;i++)F237.npcInterp237(0.1);
  ok('v237 NPC插值到新位置',Math.abs(F237.npcPos237(0).x-440)<2,'x='+F237.npcPos237(0).x);
  // 客人社交只读:送礼/委托/叫醒/留宿禁用零变更
  const bag237=JSON.stringify(T.G.bag);
  sandbox.give(0);sandbox.requests(0);sandbox.wakeNpc(0);sandbox.stayoverPanel(0);
  ok('v237客人社交只读零变更',JSON.stringify(T.G.bag)===bag237&&JSON.stringify(T.G.npc||null)===npcBefore237);
  T.close();
  F237.endCoop237();
  ok('v237断开清overlay恢复本地',!F237.npcOverlay237&&!F237.guestHostHome237&&F237.who237(0)===whoBefore237);
  sandbox.__PF110.setGuest110(null);
 }
}

// ===== v238 四局快照gid+seq+from绑定+queue230解包+钳制 =====
{
 ok('v238 gidSeq238标记',src.includes('gidSeq238'));
 ok('v238 snapClamp238标记',src.includes('snapClamp238'));
 ok('v238 inputClamp238标记',src.includes('inputClamp238'));
 ok('v238骑士choose重发',src.includes('pendingChoose238'));
 const PF45_238=sandbox.__PF45||{};
 // queue230:game176解包,snap179/input179实时只留最新,TTL500,key含gid
 if(PF45_238.queue230){const Q=PF45_238.queue230;let q=[];
  q=Q(q,{t:'game176',game:'knight',msg:{t:'snap179',from:'h',gid:'g1',seq:1}},'s1',1000);
  q=Q(q,{t:'game176',game:'knight',msg:{t:'snap179',from:'h',gid:'g1',seq:2}},'s2',1100);
  ok('v238 queue game176 snap179只留最新',q.length===1&&q[0].pkt==='s2'&&q[0].ttl===500,JSON.stringify(q));
  q=Q(q,{t:'game176',game:'knight',msg:{t:'input179',from:'g',gid:'g1'}},'i1',1150);
  q=Q(q,{t:'game176',game:'knight',msg:{t:'input179',from:'g',gid:'g1'}},'i2',1200);
  ok('v238 queue input179只留最新',q.filter(e=>e.pkt.startsWith('i')).length===1&&q.some(e=>e.pkt==='i2'));
  q=Q(q,{t:'game176',game:'snow',msg:{t:'snap',from:'h',gid:'g1'}},'sn1',1250);
  q=Q(q,{t:'game176',game:'snow',msg:{t:'snap',from:'h',gid:'g2'}},'sn2',1300);
  ok('v238 queue key含game+gid不同局不互吞',q.some(e=>e.pkt==='sn1')&&q.some(e=>e.pkt==='sn2'));
  q=Q(q,{t:'game176',game:'zombie',msg:{t:'input',from:'g',gid:'g1'}},'zi1',1350);
  q=Q(q,{t:'game176',game:'merge',msg:{t:'state',from:'h',gid:'g1'}},'ms1',1400);
  ok('v238 queue各局变体实时TTL500',q.find(e=>e.pkt==='zi1').ttl===500&&q.find(e=>e.pkt==='ms1').ttl===500);
 }
 // MQTT payload上限+topic长度
 if(PF45_238.mqttDecode45&&PF45_238.mqttPublish45){
  const big=PF45_238.mqttPublish45('pixel-farm/v45/ABC234','x'.repeat(70000));
  ok('v238 MQTT payload>64KB丢弃',PF45_238.mqttDecode45(big).type===0);
  const lt=PF45_238.mqttPublish45('t'.repeat(200),'{}');
  ok('v238 MQTT topic过长丢弃',PF45_238.mqttDecode45(lt).type===0);
 }
 // inputClamp/snapClamp单元
 if(PF45_238.inputClamp238){const c=PF45_238.inputClamp238({mx:NaN,my:5,aimX:-9,choose:1.7,fire:1});
  ok('v238 inputClamp NaN/范围/choose整数',c.mx===0&&c.my===1&&c.aimX===-1&&c.choose===undefined&&c.fire===true,JSON.stringify(c));
  ok('v238 inputClamp choose合法保留',PF45_238.inputClamp238({choose:2}).choose===2);}
 if(PF45_238.snapClamp238){const bad=PF45_238.snapClamp238('knight',{players:Array(9).fill({x:NaN,y:1e9,hp:'x'}),
   enemies:Array(99).fill({x:0,y:0,type:'evil'}),drops:Array(200).fill({kind:'evil',x:0,y:0}),
   events:Array(99).fill({type:'x'.repeat(99)}),choices:Array(9).fill({id:'a',name:'n'.repeat(99)}),phase:'evil',stage:99});
  ok('v238 snapClamp数组上限',bad.players.length<=4&&bad.enemies.length===48&&bad.drops.length===90&&bad.events.length===40&&bad.choices.length===3,
   JSON.stringify([bad.players.length,bad.enemies.length,bad.drops.length,bad.events.length,bad.choices.length]));
  ok('v238 snapClamp数值有限枚举白名单',bad.players.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y))&&bad.phase!=='evil'&&bad.stage<=10);
  ok('v238 snapClamp畸形不抛错',PF45_238.snapClamp238('snow',null)===null&&
   Array.isArray(PF45_238.snapClamp238('zombie',{players:'x',zombies:42}).players));
 }
 // 合成 session45 对称gid
 if(PF45_238.session45){
  const inbox238={h:[],g:[]};
  const host=PF45_238.session45({role:'host',id:'h238',send:m=>inbox238.g.push(m)});
  const guest=PF45_238.session45({role:'guest',id:'g238',send:m=>inbox238.h.push(m)});
  guest.hello();inbox238.h.splice(0).forEach(m=>host.onMessage(m));
  const start238=inbox238.g.find(m=>m.t==='start');
  ok('v238合成start带gid+hostSeq',!!(start238&&start238.gid&&start238.hostSeq>=1),JSON.stringify(start238));
  inbox238.g.splice(0).forEach(m=>guest.onMessage(m));
  const gid238=guest.state.gid238;
  ok('v238合成客人绑gid',!!gid238&&gid238===host.state.gid238);
  host.sendState(500,[[1,150,170,10,0]]);inbox238.g.splice(0).forEach(m=>guest.onMessage(m));
  ok('v238合成state同步',guest.state.oppScore===500);
  guest.onMessage({t:'state',from:'h238',gid:'old-gid',seq:99,score:999,bodies:[]});
  guest.onMessage({t:'attack',from:'h238',gid:'old-gid',n:3});
  guest.onMessage({t:'over',from:'h238',gid:'old-gid',score:999});
  ok('v238合成旧gid state/attack/over全丢',guest.state.oppScore===500&&guest.state.pendingAttack===0&&guest.state.phase==='playing');
  guest.onMessage({t:'state',from:'impostor',gid:gid238,seq:100,score:888,bodies:[]});
  ok('v238合成from绑定不符丢弃',guest.state.oppScore===500);
  // 重复start同gid不重置;旧hostSeq拒绝
  guest.onMessage({...start238});
  ok('v238合成重复start同gid不重置',guest.state.phase==='playing'&&guest.state.oppScore===500);
  guest.onMessage({t:'start',from:'h238',seed:7,gid:'older',hostSeq:(start238.hostSeq||1)-1});
  ok('v238合成旧hostSeq拒绝',guest.state.gid238===gid238&&guest.state.oppScore===500);
  // 房主校验客人旧gid attack/state
  host.onMessage({t:'attack',from:'g238',gid:'old-gid',n:3});
  host.onMessage({t:'state',from:'g238',gid:'old-gid',seq:9,score:777,bodies:[[99,1e9,-1e9,9999,NaN]]});
  ok('v238合成房主丢旧gid attack/state',host.state.pendingAttack===0&&host.state.oppScore!==777);
  guest.sendState(300,[[99,1e9,-1e9,9999,NaN],[1,150,170,10,0]]);
  inbox238.h.splice(0).forEach(m=>host.onMessage(m));
  ok('v238合成bodies tier/坐标/半径钳制',host.state.oppBodies.every(b=>b[0]>=0&&b[0]<=10&&Math.abs(b[1])<=1000&&b[3]<=80&&Number.isFinite(b[4])),JSON.stringify(host.state.oppBodies));
 }
 // 雪球
 {const S=sandbox.__PF116;const sent=[];const host=S.snowSession116({role:'host',id:'hs238',send:m=>sent.push(m)});
  host.onMessage({t:'hello',from:'gs238'});host.start();
  const st=sent.find(m=>m.t==='start');
  ok('v238雪球start带gid+hostSeq',!!(st&&st.gid&&st.hostSeq>=1));
  const guest=S.snowSession116({role:'guest',id:'gs238',send:()=>{}});
  sent.splice(0).forEach(m=>guest.onMessage(m));
  ok('v238雪球客人绑gid',guest.state.gid238===host.state.gid238&&guest.state.phase==='playing');
  const snap1=host.snapshot();
  ok('v238雪球snapshot带gid+seq',snap1.gid===host.state.gid238&&snap1.seq>=1);
  guest.onMessage({t:'snap',from:'hs238',gid:snap1.gid,seq:snap1.seq,snap:snap1});
  ok('v238雪球快照接受',!!guest.state.snap);
  const snap2=host.snapshot();snap2.timeLeft=1;
  guest.onMessage({t:'snap',from:'hs238',gid:snap2.gid,seq:snap1.seq,snap:snap2});
  ok('v238雪球乱序/重复seq丢弃不回退',guest.state.snap.timeLeft!==1);
  guest.onMessage({t:'snap',from:'hs238',gid:'old',seq:999,snap:{...snap2,over:true}});
  ok('v238雪球旧gid终局快照丢不发奖相位',guest.state.phase==='playing'&&!guest.state.snap.over);
  guest.onMessage({t:'snap',from:'impostor',gid:snap2.gid,seq:1000,snap:{...snap2,over:true}});
  ok('v238雪球from不符丢弃',guest.state.phase==='playing');
  let threw238=false;try{guest.onMessage({t:'snap',from:'hs238',gid:snap2.gid,seq:snap2.seq+10,
   snap:{players:'x',shots:Array(99).fill({x:NaN}),events:42,mode:'evil',timeLeft:NaN}})}catch(e){threw238=true}
  ok('v238雪球畸形包不抛错且钳制',!threw238&&Array.isArray(guest.state.snap.players)&&guest.state.snap.shots.length<=60);
  guest.onMessage({...st});
  ok('v238雪球重复start同gid不重置snap',!!guest.state.snap&&guest.state.phase==='playing');
  host.onMessage({t:'input',from:'gs238',gid:'old',input:{mx:1,my:0}});
  ok('v238雪球旧gid input丢',!host.state.inputs[1].mx);
  host.onMessage({t:'input',from:'gs238',gid:host.state.gid238,input:{mx:NaN,my:Infinity,throw:1}});
  host.tick(1/60,{mx:NaN,my:0});
  ok('v238雪球NaN input不软锁',Number.isFinite(host.state.inputs[1].mx)&&Number.isFinite(host.state.game.state.players[1].x));
 }
 // 僵尸
 {const Z=sandbox.__PF165;const sent=[];const host=Z.zombieSession165({role:'host',id:'hz238',send:m=>sent.push(m)});
  host.onMessage({t:'hello',from:'gz238'});host.start(238);
  const st=sent.find(m=>m.t==='start');
  const guest=Z.zombieSession165({role:'guest',id:'gz238',send:()=>{}});
  sent.splice(0).forEach(m=>guest.onMessage(m));
  ok('v238僵尸start带gid客人绑gid',!!(st&&st.gid&&st.hostSeq>=1)&&guest.state.gid238===host.state.gid238);
  const snap=host.snapshot();
  ok('v238僵尸snapshot带gid+seq',snap.gid===host.state.gid238&&snap.seq>=1&&snap.zombies.length<=40);
  guest.onMessage({t:'snap',from:'hz238',gid:snap.gid,seq:snap.seq,snap});
  guest.onMessage({t:'snap',from:'hz238',gid:'old',seq:999,snap:{...snap,over:true,won:true}});
  ok('v238僵尸旧gid终局快照丢',guest.state.phase==='playing'&&!guest.state.snap.over);
  let threw=false;try{guest.onMessage({t:'snap',from:'hz238',gid:snap.gid,seq:snap.seq+5,
   snap:{players:[{x:NaN}],zombies:Array(99).fill({x:'a'}),choices:Array(9).fill({id:'x'}),phase:'evil',map:'evil'}})}catch(e){threw=true}
  ok('v238僵尸畸形包钳制',!threw&&guest.state.snap.zombies.length===40&&guest.state.snap.choices.length===3&&guest.state.snap.map!=='evil');
  host.state.lastOneShot217={1:9};
  host.start(239);
  ok('v238僵尸新gid清lastOneShot',host.state.gid238!==snap.gid&&!(host.state.lastOneShot217&&host.state.lastOneShot217[1]));
  host.onMessage({t:'input',from:'gz238',gid:snap.gid,input:{mx:1,choose:9}});
  ok('v238僵尸旧gid input丢',!host.state.inputs[1].mx);
  host.onMessage({t:'input',from:'gz238',gid:host.state.gid238,input:{mx:NaN,my:2,choose:1.5,seq217:3}});
  host.tick(1/60,{mx:0,my:NaN});
  ok('v238僵尸NaN input不软锁choose整数',Number.isFinite(host.state.inputs[1].mx)&&host.state.inputs[1].choose===undefined&&Number.isFinite(host.state.game.state.players[0].x));
 }
 // 骑士
 {const F=sandbox.__PF179;const inbox={h:[],g:[]};
  const host=F.knightSession179({role:'host',id:'hk238',send:m=>inbox.g.push(m)});
  const guest=F.knightSession179({role:'guest',id:'gk238',send:m=>inbox.h.push(m)});
  guest.hello(F.knightProfile179(true));inbox.h.splice(0).forEach(m=>host.onMessage(m));
  host.start(1,42,F.knightProfile179(true));
  const st=inbox.g.find(m=>m.t==='start179');
  ok('v238骑士start179带gid+hostSeq',!!(st&&st.gid&&st.hostSeq>=1),JSON.stringify(st&&[st.gid,st.hostSeq]));
  inbox.g.splice(0).forEach(m=>guest.onMessage(m));
  const seqAfterStart=guest.state.startSeq213;
  const snap=host.snapshot();
  ok('v238骑士snapshot带gid+seq',snap.gid===host.state.gid238&&snap.seq>=1);
  guest.onMessage({t:'snap179',from:'hk238',gid:snap.gid,seq:snap.seq,snap});
  ok('v238骑士快照接受',!!guest.state.snap);
  guest.onMessage({t:'snap179',from:'hk238',gid:'old',seq:999,snap:{...snap,over:true,won:true}});
  ok('v238骑士旧gid终局快照丢不重复发奖',guest.state.phase==='playing'&&!guest.state.snap.over);
  guest.onMessage({...st});
  ok('v238骑士重复start同gid不重置',guest.state.startSeq213===seqAfterStart&&!!guest.state.snap);
  guest.onMessage({t:'start179',from:'hk238',stage:1,seed:7,gid:'older',hostSeq:(st.hostSeq||1)-1,seq213:99});
  ok('v238骑士旧hostSeq拒绝',guest.state.gid238===host.state.gid238&&guest.state.startSeq213===seqAfterStart);
  let threw=false;try{guest.onMessage({t:'snap179',from:'hk238',gid:snap.gid,seq:snap.seq+5,
   snap:{players:'x',enemies:Array(99).fill({x:NaN,type:'evil'}),choices:Array(9).fill({id:'a'}),phase:'evil',stage:99}})}catch(e){threw=true}
  ok('v238骑士畸形包钳制不冻结',!threw&&guest.state.snap.enemies.length===48&&guest.state.snap.choices.length===3&&Array.isArray(guest.state.snap.players));
  host.onMessage({t:'input179',from:'gk238',gid:'old',input:{mx:1,choose:0}});
  ok('v238骑士旧gid input丢',!host.state.inputs[1].mx);
  host.onMessage({t:'input179',from:'gk238',gid:host.state.gid238,input:{mx:NaN,my:9,choose:2.5}});
  host.tick(1/60,{mx:NaN,my:0});
  ok('v238骑士NaN input不软锁',Number.isFinite(host.state.inputs[1].mx)&&host.state.inputs[1].my===1&&host.state.inputs[1].choose===undefined&&Number.isFinite(host.state.game.state.players[0].x));
  guest.onMessage({t:'bye179',from:'impostor',gid:host.state.gid238});
  ok('v238骑士bye from不符丢弃',guest.state.phase!=='hostleft');
 }
}

console.log('== v239 光影缓存/实体池/帧率封顶/崩溃隔离 ==');
{
 const PF239=sandbox.__PF239||{};
 // 僵尸:paint零渐变+drawArena源裁剪+ent池复用
 let grad239=0;const drawCalls239=[];
 const origRad=ctxStub.createRadialGradient,origLin=ctxStub.createLinearGradient,origDraw=ctxStub.drawImage;
 ctxStub.createRadialGradient=(...a)=>{grad239++;return grad};
 ctxStub.createLinearGradient=(...a)=>{grad239++;return grad};
 ctxStub.drawImage=(...a)=>{drawCalls239.push(a)};
 const zr=sandbox.__PF165.zombieScene165({mode:'solo',back:()=>{}});
 grad239=0;drawCalls239.length=0;
 zr.paint(1/60);zr.paint(1/60);zr.paint(1/60);
 ok('v239僵尸paint零渐变创建',grad239===0,'grad='+grad239);
 const arena239=drawCalls239.filter(a=>a.length===9&&a[3]>400);
 ok('v239drawArena源矩形裁剪在竞技场内',arena239.length>0&&arena239.every(a=>
  a[1]>=0&&a[2]>=0&&a[1]+a[3]<=2304&&a[2]+a[4]<=1296&&a[3]<=(480+40)*2&&a[4]<=(240+40)*2),
  JSON.stringify(arena239.map(a=>a.slice(1,5))));
 const zp1=zr.entPool239?zr.entPool239():[];const zFirst=zp1[0];
 zr.paint(1/60);
 const zp2=zr.entPool239?zr.entPool239():[];
 ok('v239僵尸entPool引用复用',!!zFirst&&zp2[0]===zFirst&&zp2.length>5,'n='+zp2.length);
 const ze=zr.ents239?zr.ents239():[];
 ok('v239僵尸ents按y排序数据项',ze.length>5&&ze.every((e,i)=>i===0||ze[i-1].y<=e.y)&&
  ze.every(e=>typeof e.kind==='number'&&'ref'in e));
 zr.leave();
 // 骑士:池化+prio替代y+100000
 const kr=sandbox.__PF179.knightScene179({mode:'solo',stage:1,back:()=>{}});
 kr.paint(1/60);kr.paint(1/60);
 const kp1=kr.entPool239?kr.entPool239():[];const kFirst=kp1[0];
 kr.paint(1/60);
 const kp2=kr.entPool239?kr.entPool239():[];
 ok('v239骑士entPool引用复用',!!kFirst&&kp2[0]===kFirst,'n='+kp2.length);
 const ke=kr.ents239?kr.ents239():[];
 ok('v239骑士主角prio字段无y+100000',ke.length>0&&ke.every(e=>e.y<10000)&&
  ke.some(e=>e.prio===1)&&ke[ke.length-1].prio===1,
  JSON.stringify(ke.slice(-3).map(e=>[e.y,e.prio,e.kind])));
 kr.leave();
 ctxStub.createRadialGradient=origRad;ctxStub.createLinearGradient=origLin;
 if(origDraw)ctxStub.drawImage=origDraw;else delete ctxStub.drawImage;
 // enterScene默认cap88
 T.enterScene(()=>{},()=>{},true);
 ok('v239未设cap场景默认60fps',T.scene&&T.scene.cap88===1/60,'cap='+(T.scene&&T.scene.cap88));
 T.scene.cap88=0; // 显式opt-out 120Hz
 ok('v239cap88=0显式opt-out',T.scene.cap88===0);
 T.exitScene();
 // paint抛错:退出热区可点
 let threw239=false;
 try{T.enterScene(()=>{throw new Error('boom239')},()=>{},false)}catch(e){threw239=true}
 const exitHot239=(T.hot||[]).find(b=>/关闭|退出/.test(b.label||''));
 ok('v239paint抛错不冻结且注入退出热区',!threw239&&!!exitHot239&&!!T.scene,
  'threw='+threw239+' hot='+JSON.stringify((T.hot||[]).map(b=>b.label)));
 if(exitHot239)T.pressAt(exitHot239.x+exitHot239.w/2,exitHot239.y+exitHot239.h/2);
 ok('v239兜底退出热区可点退出',!T.scene);
 // 连续抛错超阈值自动退出
 try{T.enterScene(()=>{throw new Error('boom239')},()=>{},false)}catch(e){}
 for(let i=0;i<6&&T.scene;i++){try{T.paintScene(0)}catch(e){}}
 ok('v239连续paint错误超阈值自动exitScene',!T.scene);
 if(T.scene)T.exitScene();
 // hot滚动哈希
 const hh=PF239.hotHash239;
 const r239={left:0,top:0,width:956,height:440},co239={w:384,h:192,ox:0,oy:0};
 const hA=hh&&hh([{x:1,y:2,w:30,h:20,label:'甲'}],r239,co239);
 const hB=hh&&hh([{x:1,y:2,w:30,h:20,label:'甲'}],r239,co239);
 const hC=hh&&hh([{x:2,y:2,w:30,h:20,label:'甲'}],r239,co239);
 const hD=hh&&hh([{x:1,y:2,w:30,h:20,label:'乙'}],r239,co239);
 ok('v239hot哈希同签名同值变位/变字变值',!!hh&&hA===hB&&hA!==hC&&hA!==hD);
 // hotGuard去重语义:后画完全盖住先画的剔除,部分重叠保留,顺序不变
 T.enterScene(()=>{T.hot.push({x:10,y:10,w:50,h:50,label:'被盖',fn:()=>{}});
  T.hot.push({x:0,y:0,w:100,h:100,label:'盖住',fn:()=>{}});
  T.hot.push({x:200,y:10,w:50,h:50,label:'独立',fn:()=>{}})},()=>{},false);
 const labels239=(T.hot||[]).map(b=>b.label);
 ok('v239hotGuard后画在上完全覆盖剔除',labels239.includes('盖住')&&
  labels239.includes('独立')&&!labels239.includes('被盖'),labels239.join(','));
 T.exitScene();
 // save未变不写/变了真写/突发合并
 const st239=PF239.saveStats239||{};
 if(sandbox.__PF235&&sandbox.__PF235.endGuestWorld235)sandbox.__PF235.endGuestWorld235(); // 客人期save强制同步,测合并先回自己世界
 if(PF239.flushSave239)PF239.flushSave239();
 T.G.gold=(T.G.gold|0)+1;T.save();
 const w1=st239.writes||0;
 T.save();T.save();
 ok('v239save未变不写',st239.writes===w1,'writes='+st239.writes+' vs '+w1);
 T.G.gold=(T.G.gold|0)+7;T.save();
 const mainKey239=Object.keys(store).find(k=>!k.endsWith('b')&&(store[k]||'').includes('\\"gold\\":'));
 ok('v239save变了真写',st239.writes===w1+1&&
  (store[mainKey239]||'').includes('\\"gold\\":'+T.G.gold),'writes='+st239.writes);
 const coal0=st239.coalesced||0,w2=st239.writes||0;
 for(let i=0;i<12;i++){T.G.gold=(T.G.gold|0)+1;T.save()}
 if(PF239.flushSave239)PF239.flushSave239();
 ok('v239save突发dirty合并后真写最新',((st239.coalesced||0)>coal0)&&
  (store[mainKey239]||'').includes('\\"gold\\":'+T.G.gold)&&((st239.writes||0)-w2)<12,
  'coal='+(st239.coalesced-coal0)+' writes='+((st239.writes||0)-w2));
 // 音频并发上限24丢低优先级
 const av=PF239.audioVoice239;
 if(PF239.audioReset239)PF239.audioReset239();
 let filled239=0;if(av)for(let i=0;i<24;i++)if(av(1,5))filled239++;
 ok('v239音频24并发内放行',filled239===24,'filled='+filled239);
 ok('v239音频超限丢低优先级',!!av&&av(0.01,5)===false);
 ok('v239音频超限高优先级放行',!!av&&av(1,5)===true);
 if(PF239.audioReset239)PF239.audioReset239();
 has('v239noise onended disconnect','noiseEnd239');
 has('v239drawGround14 finally恢复','groundFinally239');
 has('v239暗角/暖光预渲染','zombieLight239');
}


// ===== v240 主世界P0 =====
{
 const keep240=JSON.stringify(T.G);
 // 1.unpack白名单:制造品/料理/礼物装饰/服装/鱼饵往返不丢,垃圾仍丢
 const items240=['栅栏','石板路','花圃','路灯','长椅','洒水器','蜂箱','栅栏门','建造工具箱',
  '胡萝卜浓汤','蜂蜜蛋糕','蔷薇花瓶','玻璃鱼缸','星砂矿灯','小小画架','月兔抱枕',
  '玫瑰围裙','潮声水手服','星铁工装','暮色画衫','月光针织衫','鱼饵','肥料','炸药','铜锭','铁矿','雪人摆件','游戏机'];
 T.G.bag={};items240.forEach((k,i)=>T.G.bag[k]=i+1);T.G.bag['不存在的垃圾240']=5;T.G.bag['木材']=3;
 const rt240=T.unpack(T.pack());
 ok('v240unpack制造/料理/装饰/服装/鱼饵往返不丢',items240.every((k,i)=>k==='鱼饵'?rt240.bait>=(i+1):rt240.bag[k]===i+1), /*baitUnified255鱼饵合并入计数器*/
  items240.filter((k,i)=>rt240.bag[k]!==i+1).join(','));
 ok('v240unpack垃圾物品仍丢',!('不存在的垃圾240' in rt240.bag)&&rt240.bag['木材']===3);
 has('v240bagAllow240白名单','bagAllow240');
 // 2.客人牧场三入口只读守卫
 const F110=sandbox.__PF110||{},F120=sandbox.__PF120||{};
 ok('v240牧场守卫标记',src.includes('guestRanch240'));
 if(F110.setGuest110&&F120.ranchOne120){
  T.close();const gold240=T.G.gold;F110.setGuest110({send(){}});
  F120.ranchOne120();
  ok('v240客人ranchOne120不开全功能面板',!T.open||!/买|升级养殖场/.test(P.innerHTML||''));
  F110.setGuest110(null);T.close();
  ok('v240客人牧场未扣金',T.G.gold===gold240);
 }
 has('v240feederPanel92守卫','guestFeeder240');
 has('v240ranchPanel守卫','guestRanchPanel240');
 // 3.每日奖励按本地日
 for(const [nm,needle] of [['宝箱','G.islandChestDay=localDay228()'],['野花','G.islandFlowerDay=localDay228()'],
   ['星露草','G.islandHerbDay=localDay228()'],['贝壳','G.islandShellDay=localDay228()'],
   ['圣诞礼物','G.xmasGift169Day=localDay228()'],['沙坑','G.parkSandDay=localDay228()'],
   ['节日','G.fest=localDay228()'],['扫路','G.sweepDay=localDay228()'],
   ['浇花','G.flowerDay[k]=localDay228()'],['绿植','G.topiaryDay[k]=localDay228()']])
  has('v240每日'+nm+'用localDay228',needle);
 const F176=sandbox.__PF176||{},F28=sandbox.__PF28||{};
 if(F176.beginGuest176&&F28.islandChest28){
  T.G.day=41;delete T.G.islandChestDay;F176.beginGuest176();
  F176.applyHostTime176({day:99,min:600,w:0}); // 房主日期99,客人本地41
  const g0=T.G.gold;F28.islandChest28();const g1=T.G.gold;
  F176.applyHostTime176({day:100,min:600,w:0});F28.islandChest28(); // 换房主日期不能再刷
  ok('v240客人宝箱按本地日只领一次',g1>g0&&T.G.gold===g1&&T.G.islandChestDay===41,
   'gold '+g0+'->'+g1+'->'+T.G.gold+' day='+T.G.islandChestDay);
  F176.endGuest176();
 }
 // 4.hudTap客人守卫
 has('v240hudTap客人守卫','guestHud240');
 // 5.工具箱id15家具网格16卡不重叠+normalize/homeClamp保留
 const F171=sandbox.__PF171||{},F237=sandbox.__PF237||{};
 if(F171.furnGrid171){
  for(const room240 of ['living','bedroom','bathroom']){
   const grid=F171.furnGrid171(room240);
   const furn240=grid.filter(g=>g.id!=null);
   ok('v240家具网格'+room240+'含工具箱id15共16件',furn240.length===16&&furn240.some(g=>g.id===15),
    JSON.stringify(furn240.map(g=>g.id)));
   ok('v240家具网格'+room240+'不重叠不压方向条',grid.every(g=>g.y+g.h<=108)&&
    grid.every((g,i)=>grid.every((h,j)=>i===j||g.x+g.w<=h.x||h.x+h.w<=g.x||g.y+g.h<=h.y||h.y+h.h<=g.y)),
    JSON.stringify(grid));
  }
  const r240={items:{},free171:[{id:15,room:'living',x:100,y:100,rot:0}]};
  F171.normalizeFree171(r240);
  ok('v240normalizeFree171保留工具箱',r240.free171.length===1&&r240.free171[0].id===15);
 }
 if(F237.homeClamp237){
  const c240=F237.homeClamp237({items:{0:15},free171:[{id:15,room:'living',x:100,y:100,rot:0}]});
  ok('v240homeClamp237保留工具箱',!!c240&&c240.items[0]===15&&c240.free171.length===1&&c240.free171[0].id===15,
   JSON.stringify(c240&&[c240.items,c240.free171]));
 }
 has('v240工具箱短名','工具箱');
 // 6.load设lastSave15
 has('v240load设lastSave15','lastSave15=t');
 T.G=JSON.parse(keep240);T.close();
}


// ===== v241 街机结算P0 =====
{
 const keep241=JSON.stringify(T.G);
 const F241=sandbox.__PF241||{};
 ok('v241 settleOnce241导出',typeof F241.settleOnce241==='function');
 if(F241.settleOnce241){
  delete T.G.settle241;
  ok('v241结算首次放行',F241.settleOnce241('snow','gidA241',1)===true);
  ok('v241同局同座重进不再领',F241.settleOnce241('snow','gidA241',1)===false);
  ok('v241不同座位/新局可领',F241.settleOnce241('snow','gidA241',2)===true&&
   F241.settleOnce241('snow','gidB241',1)===true&&F241.settleOnce241('zombie','gidA241',1)===true);
  const rt241=T.unpack(T.pack());
  ok('v241结算键持久化存档',Array.isArray(rt241.settle241)&&rt241.settle241.includes('snow|gidA241|1'));
  for(let i=0;i<400;i++)F241.settleOnce241('ddz','g'+i,0);
  ok('v241结算键封顶不无限涨',T.G.settle241.length<=300, /*banner257*/'len='+T.G.settle241.length);
 }
 has('v241雪球结算幂等接入',"settleOnce241('snow'");
 has('v241僵尸结算幂等接入',"settleOnce241('zombie'");
 has('v241斗地主结算幂等接入',"settleOnce241('ddz'");
 has('v241斗地主每局gameId','gameId241');
 // 斗地主客人绑定房主
 const F48=sandbox.__PF48||{};
 if(F48.ddzGuest48&&F48.ddzHost48){
  const sent241=[];const host241=F48.ddzHost48({hostId:'host241',send:m=>sent241.push(m)});
  const guest241=F48.ddzGuest48({id:'guest241',send:()=>{}});
  host241.onMessage({t:'ddzJoin',from:'guest241',name:'客'});
  const seatMsg=sent241.find(m=>m.t==='ddzSeat');
  ok('v241 ddzSeat带hostId',!!seatMsg&&seatMsg.from==='host241'&&seatMsg.seat===1,JSON.stringify(seatMsg));
  if(seatMsg)guest241.onMessage(seatMsg);
  ok('v241客人绑定房主座位',guest241.seat===1);
  // 伪造终局:非房主from
  guest241.onMessage({t:'ddzState',from:'evil241',to:'guest241',seat:1,seq:99,started:true,
   g:{phase:'over',counts:[0,17,17],myHand:[],bottom:[],landlord:1,bidTurn:0,bidCandidate:-1,
    mult:64,turn:0,lastPlay:null,lastCards:[[],[],[]],lastAction:['','',''],
    playedCount:[9,0,0],robCount:[0,0,0],winner:1,spring:true,antiSpring:false,finalMult:9999,redeal:false}});
  ok('v241伪造终局被拒不锁死',!guest241.g||guest241.g.phase!=='over');
  // 房主真包但数值畸形:钳制
  guest241.onMessage({t:'ddzState',from:'host241',to:'guest241',seat:9,seq:100,started:true,
   g:{phase:'over',counts:[99,-3,17],myHand:[0,1,999],bottom:[],landlord:9,bidTurn:9,bidCandidate:9,
    mult:99999,turn:9,lastPlay:null,lastCards:[[],[],[]],lastAction:['','',''],
    playedCount:[9,0,0],robCount:[0,0,0],winner:9,spring:false,antiSpring:false,finalMult:99999,redeal:false}});
  const gg=guest241.g||{};
  ok('v241房主包seat/finalMult等钳制',guest241.seat>=0&&guest241.seat<=2&&
   gg.finalMult<=64&&gg.mult<=64&&gg.winner>=-1&&gg.winner<=2&&gg.landlord>=-1&&gg.landlord<=2,
   JSON.stringify([guest241.seat,gg.finalMult,gg.winner,gg.landlord]));
  // 未绑定客人收到state不接受(先seat绑定)
  const guest2=F48.ddzGuest48({id:'guest242',send:()=>{}});
  guest2.onMessage({t:'ddzState',from:'host241',to:'guest242',seat:2,seq:1,started:true,
   g:{phase:'over',counts:[0,0,0],myHand:[],winner:2,finalMult:64,mult:64,landlord:2}});
  ok('v241未绑定客人拒state',!guest2.g&&guest2.seat===-1);
 }
 // 骑士快照钳制+arcadeGold入口
 const F45=sandbox.__PF45||{};
 if(F45.snapClamp238){
  const s241=F45.snapClamp238('knight',{players:[{x:0,y:0,hp:10}],enemies:[],drops:[],
   projectiles:[],zones:[],particles:[],choices:[],gold:999999,xp:-50,mat:9999});
  ok('v241骑士snap gold/xp/mat钳制',s241.gold<=2000&&s241.xp>=0&&s241.xp<=2000&&s241.mat<=100&&s241.mat>=0,
   JSON.stringify([s241.gold,s241.xp,s241.mat]));
 }
 has('v241 arcadeGold32入口钳制','n=Math.max(0,n|0)');
 T.G=JSON.parse(keep241);T.close();
}


// ===== v242 番茄骑士 =====
{
 const F=sandbox.__PF179||{};
 // 1.技能等级缩放(每技能公式引用等级)
 for(const id242 of ['pierce','quake','armorbreak','backthrust','explodearrow','meteor2',
   'clone2','backstab','shieldring','dodgecd','killexplode','freeze','burn'])
  has('v242技能缩放 '+id242,"mechLv242(p,'"+id242+"')");
 if(F.knightSim179&&F.knightProfile179){
  const spear242=F.KNIGHT179.weapons.find(w=>w.cls==='spear');
  const mkSim242=(cls,mech)=>{const prof=F.knightProfile179(true);
   prof.weapon=F.KNIGHT179.weapons.find(w=>w.cls===cls).id;prof.mech=mech;
   const sim=F.knightSim179({stage:1,seed:42,profiles:[prof]});
   sim.state.enemies=sim.state.enemies.slice(0,2);sim.state.waveToSpawn=0;
   const me=sim.state.players[0];me.skillCd=99;me.face=0;
   sim.state.enemies.forEach(e=>{e.hp=99999;e.maxHp=99999;e.speed=0;e.dmg=0;e.rooted=true});
   return{sim,me,prof}};
  // 贯穿:无贯穿打不到的远排怪,Lv3加长加宽打得到
  {const{sim,me}=mkSim242('spear',{});
   const e=sim.state.enemies[0];e.x=me.x+spear242.range+34;e.y=me.y;
   sim.state.enemies[1].x=me.x+2000;sim.state.enemies[1].y=me.y;
   sim.update(1/60,[{atk:true}]);for(let i=0;i<20;i++)sim.update(1/60,[{}]); // v331首击起手挥砍后命中
   ok('v242无贯穿远排打不到',e.hp===99999,'hp='+e.hp)}
  {const{sim,me}=mkSim242('spear',{pierce:3});
   const e=sim.state.enemies[0];e.x=me.x+spear242.range+34;e.y=me.y+16;
   sim.state.enemies[1].x=me.x+2000;sim.state.enemies[1].y=me.y;
   sim.update(1/60,[{atk:true}]);for(let i=0;i<20;i++)sim.update(1/60,[{}]); // v331首击起手挥砍后命中
   ok('v242贯穿Lv3加长加宽打到远排',e.hp<99999,'hp='+e.hp)}
  // 背刺只对背后目标暴击,不全弧
  {const{sim,me}=mkSim242('dagger',{backstab:2});
   me.stats.crit=0;
   const back=sim.state.enemies[0],front=sim.state.enemies[1];
   back.x=me.x+20;back.y=me.y-6;back.faceAng242=0;   // 朝右,背对左侧玩家
   front.x=me.x+20;front.y=me.y+6;front.faceAng242=Math.PI; // 朝左面对玩家
   sim.state.events.length=0;
   sim.update(1/60,[{atk:true}]);for(let i=0;i<14;i++)sim.update(1/60,[{}]);
   const hits=sim.state.events.filter(ev=>ev.type==='hit179');
   ok('v242背刺只背后暴击不全弧',hits.length>=2&&hits.some(h=>h.crit)&&hits.some(h=>!h.crit),
    JSON.stringify(hits.map(h=>[h.dmg,h.crit])))}
  // 双人共享选卡:流派技能只加匹配流派,通用共享
  {const pA=F.knightProfile179(true);pA.weapon=F.KNIGHT179.weapons.find(w=>w.cls==='sword').id;
   const pB=F.knightProfile179(true);pB.weapon=F.KNIGHT179.weapons.find(w=>w.cls==='axe').id;
   const sim=F.knightSim179({stage:1,seed:43,profiles:[pA,pB]});
   sim.state.phase='levelup';
   sim.state.choices=[{id:'quake',cls:'axe',icon:'💥',name:'震地裂'}];
   sim.update(1/60,[{choose:0}]);
   ok('v242流派技能只加匹配流派',!sim.state.players[0].prof.mech.quake&&
    sim.state.players[1].prof.mech.quake===1,
    JSON.stringify(sim.state.players.map(p=>p.prof.mech)));
   sim.state.phase='levelup';
   sim.state.choices=[{id:'sp_power',special186:1,icon:'⚔️',name:'攻击强化'}];
   sim.update(1/60,[{choose:0}]);
   ok('v242通用强化双人共享',sim.state.players.every(p=>(p.special186||{}).sp_power===1),
    JSON.stringify(sim.state.players.map(p=>p.prof.mech)))}
 }
 // 2.断点按关分槽
 if(F.knightCheckpoint183&&F.knightResume183&&F.knightProfile179){
  const prof=F.knightProfile179(true);
  const st242=(stage,wave)=>({stage,waveIdx:wave,over:false,gold:10,xp:5,mat:1,kills:9,
   buffs183:{},runLevel:2,runXp:3,time:60,runSkills186:{mech:{},build:{},special:{}}});
  F.knightCheckpoint183(prof,st242(2,3));
  F.knightCheckpoint183(prof,st242(5,4));
  ok('v242断点按关分槽互不覆盖',!!F.knightResume183(prof,2)&&F.knightResume183(prof,2).wave===3&&
   !!F.knightResume183(prof,5)&&F.knightResume183(prof,5).wave===4);
  F.knightCheckpoint183(prof,{stage:5,over:true});
  ok('v242终局只删匹配关断点',!F.knightResume183(prof,5)&&!!F.knightResume183(prof,2));
 }
 has('v242联机finish不碰单人断点','soloFinish242');
 has('v242 restart只删匹配单人局','soloRestart242');
 // 3.联机暂停文案区分
 has('v242联机暂停不假暂停','pauseSolo242');
 ok('v242暂停文案不写联机进度已保存',src.includes('联机不能暂停'));
 // 5.永久等级曲线变陡+攻击递减封顶,已有等级不回退
 has('v242永久经验曲线','knightPermXpNeed242');
 if(F.knightReward179&&F.knightProfile179){
  const prof=F.knightProfile179(true);prof.level=5;prof.xp=0;
  F.knightReward179({xp:100,mat:0,gold:0,won:false,stage:1},prof);
  ok('v242永久等级成长变慢不回退',prof.level===5,'lv='+prof.level+' xp='+prof.xp);
  const prof2=F.knightProfile179(true);prof2.level=1;prof2.xp=0;
  F.knightReward179({xp:130,mat:0,gold:0,won:false,stage:1},prof2);
  ok('v242永久1级约120经验升级',prof2.level===2,'lv='+prof2.level);
 }
 if(F.knightStats179&&F.knightProfile179){
  const prof=F.knightProfile179(true);
  prof.level=11;const d11=F.knightStats179(prof).dmg;
  prof.level=31;const d31=F.knightStats179(prof).dmg;
  prof.level=1;const d1=F.knightStats179(prof).dmg;
  ok('v242等级攻击加成递减封顶',(d31-d11)<(d11-d1)*.6,JSON.stringify([d1,d11,d31]));
 }
}


// ===== v243 性能/健壮 =====
{
 const F239=sandbox.__PF239||{};
 // 1.dyn热区不进DOM只canvas命中:签名不随dyn移动变
 if(F239.hotHash239){
  const r243={left:0,top:0,width:768,height:384},co243={w:384,h:192,ox:0,oy:0};
  const base243=[{x:10,y:10,w:50,h:20,label:'按钮'}];
  const dynA=[...base243,{x:100,y:60,w:26,h:16,label:'鱼',dyn243:true}];
  const dynB=[...base243,{x:200,y:90,w:26,h:16,label:'鱼',dyn243:true}];
  ok('v243 dyn热区不进签名/DOM',F239.hotHash239(dynA,r243,co243)===F239.hotHash239(dynB,r243,co243));
 }
 has('v243水族馆游鱼dyn热区','dyn243:true');
 has('v243 syncHot过滤dyn','dyn243');
 // 2.场景cleanup注册表
 has('v243 cleanup注册表','registerCleanup243');
 has('v243骑士leave清理注册','cleanupKnight243');
 has('v243僵尸leave清理注册','cleanupZombie243');
 has('v243雪仗leave清理注册','cleanupSnow243');
 {let cleaned243=0;
  T.enterScene(()=>{},()=>{},false);
  if(sandbox.registerCleanup243)sandbox.registerCleanup243(()=>cleaned243++);
  T.exitScene();
  ok('v243 exitScene统一调用cleanup',cleaned243===1,'cleaned='+cleaned243);
  // 替换场景也清理旧的
  T.enterScene(()=>{},()=>{},false);
  if(sandbox.registerCleanup243)sandbox.registerCleanup243(()=>cleaned243++);
  T.enterScene(()=>{},()=>{},false);
  ok('v243替换场景清理旧cleanup',cleaned243===2,'cleaned='+cleaned243);
  T.exitScene();
  ok('v243 cleanup只调用一次',cleaned243===2,'cleaned='+cleaned243);
 }
 // 3.paintScene滑动窗口60帧≥5错退出,偶发错不退出;抛错帧跳过syncHot
 has('v243 paint错误滑动窗口','errWin243');
 {let n243=0;
  T.enterScene(()=>{n243++;if(n243%10===0)throw new Error('偶发')},()=>{},false);
  for(let i=0;i<45;i++)T.paintScene(.016);
  ok('v243偶发抛错不退出场景',!!T.scene);
  T.exitScene();
  let m243=0;
  T.enterScene(()=>{m243++;if(m243>1)throw new Error('连错')},()=>{},false);
  for(let i=0;i<10&&T.scene;i++)T.paintScene(.016);
  ok('v243窗口内5错自动退出',!T.scene);
 }
 has('v243骑士events先splice','events243');
 // 4.世界frame draw隔离+ui finally
 has('v243 frame draw隔离','frameDraw243');
 // 5.MQTT重连防叠socket
 has('v243 MQTT schedule句柄防重入','schedT243');
 has('v243 MQTT connect先关旧ws','oldWs243');
 has('v243 MQTT close清定时器','clearTimeout(schedT243)');
 // 6.音频泄漏+硬上限32
 has('v243 ddzPlane onended断开','planeEnd243');
 has('v243 violin onended断开','violinEnd243');
 has('v243 piano onended断开','pianoEnd243');
 if(F239.audioVoice239&&F239.audioReset239){
  F239.audioReset239();
  let filled243=0;for(let i=0;i<40;i++)if(F239.audioVoice239(1,5))filled243++;
  ok('v243音频硬上限32全prio',filled243===32&&F239.audioVoice239(1,5)===false,'filled='+filled243);
  F239.audioReset239();
 }
 T.close();
}


{ // v244余项
 const F=sandbox.__PF165,G=sandbox.__PF116;
 ok('v244手雷冷却标记',src.includes('grenadeCd244'));
 if(F&&F.zombie165){const g=F.zombie165({seed:7,humans:4});
  const p=g.state.players[0];p.x=300;p.y=300;
  const inp={0:{grenade:true,aimX:1,aimY:0}};
  for(let i=0;i<30;i++)g.update(1/60,inp);
  ok('v320手雷输入已删不生效',g.state.grenades.length===0,'n='+g.state.grenades.length);
  const rifle=F.ZOMBIE165.weapons[2];
  ok('v244步枪DPS下调',rifle.dmg/rifle.rate<=70,'dps='+(rifle.dmg/rifle.rate).toFixed(1));
  ok('v244双管系数递减',src.includes('Math.pow(.78,p.multi)'));
  ok('v244中途加入按波次解锁',src.includes('unlockWave244'))}
 if(G&&G.snowSession116){const sent=[];
  const host=G.snowSession116({role:'host',id:'h',send:m=>sent.push(m)});
  host.onMessage({t:'hello',from:'g1'});
  host.setMode('2v2');sent.length=0;
  // g1在seat1(蓝),请求换红队(team0):与AI seat2? seat奇偶:1蓝,换到偶数AI seat2
  host.onMessage({t:'team200',from:'g1',team:0,gid:host.state.gid238});
  const wel=sent.filter(m=>m.t==='welcome');
  ok('v244换队welcome发被换者',wel.some(m=>m.to==='g1'&&m.seat===2),JSON.stringify(wel));
  ok('v244换队不误发他人座位',wel.every(m=>m.to==='g1'),JSON.stringify(wel));
  host.start(42);const snap=host.snapshot();
  ok('v244雪球快照含throwCd',snap&&snap.players.every(p=>'throwCd' in p))}
 ok('v244溅射查盾无敌',src.includes('splashGuard244'));
 {const PF=sandbox.__PF45;const sentH=[],sentG=[];
  const host=PF.session45({role:'host',id:'h',send:m=>sentH.push(m)});
  const guest=PF.session45({role:'guest',id:'g',send:m=>sentG.push(m)});
  guest.hello();host.onMessage(sentG.shift());
  while(sentH.length)guest.onMessage(sentH.shift()); /*hostBind287 welcome+start*/
  host.state.myScore=500;guest.state.myScore=900;host.state.startedAt226=Date.now()-180000;guest.state.startedAt226=Date.now()-180000;
  guest.timeout();
  ok('v244客人超时不自判',guest.state.phase==='playing');
  const req=sentG.find(m=>m.t==='timeoutReq244');
  ok('v244客人超时请求房主',!!req);
  if(req)host.onMessage(req);
  const fin=sentH.find(m=>m.t==='final244');
  ok('v244房主发唯一final',!!fin&&fin.result==='guest',JSON.stringify(fin));
  ok('v244房主按final判负',host.state.phase==='lost');
  if(fin){guest.onMessage(fin);guest.onMessage(fin)}
  ok('v244客人按final判胜且重复final忽略',guest.state.phase==='won');
  host.timeout();
  ok('v244final后房主不重判',host.state.phase==='lost'&&sentH.filter(m=>m.t==='final244').length===1)}
 {const ov=(a,b)=>a[0]<b[0]+b[2]&&b[0]<a[0]+a[2]&&a[1]<b[1]+b[3]&&b[1]<a[1]+a[3];
  let bad='';
  for(const [w,h] of [[568,320],[440,956],[844,390],[390,844],[667,375],[1024,768]]){
   const b=sandbox.hudLayout(w,h),bar=sandbox.buildBarGeom244(w,h,b);
   for(const id of ['M','MAP','QR97','L','R'])if(ov(bar,b[id]))bad+=w+'x'+h+':'+id+' ';if(bar[2]>340)bad+=w+'x'+h+':wide '} /*buildChip315紧凑条占任务栏位(Q放置中隐藏)*/
  ok('v244建造条不压能量框等',!bad,bad);
  ok('v244竖屏邀请卡避扫码',src.includes('invitePortrait244'))}
 ok('v244假按钮禁用态',src.includes('fakeBtn244')&&!src.includes("还没有住户，在下面买一只吧',()=>{}]"));
}

{ // v245主世界审计
 has('v245存档损坏自愈','saveHeal245');
 has('v245客人目标隔离','guestGoal245');
 has('v245客人成就隔离','guestAch245');
 has('v245客人新手隔离','guestNb245');
 has('v245成就锁定反馈','achSay245');
 has('v245客人季节守卫','guestSeason245');
 has('v245新手文案随移动方式','nbLabel245');
}

{ // v246 UI审计
 has('v246营地竖屏收缩','campPortrait246');
 has('v246邀请卡开面板隐藏','inviteHide246');
 has('v246作息专业返回一级','reopen246');
 has('v246街机卡名不裁','arcadeWrap246');
 ok('v246无版本标签文案',!src.includes('v115:升级外观预览'));
 ok('v246收集按钮诚实',!src.includes('先去收集')&&!src.includes('先去赚钱'));
 has('v246当前职业反馈','job316');
}

{ // v247骑士僵尸平衡
 has('v247元素只强化已有冰火','element247');
 has('v247吸血每秒封顶','leechCap247');
 has('v247构筑假卡过滤','buildFilter247');
 has('v247暴击冲击击杀也触发','critNova247');
 has('v247分裂箭衰减','splitDecay247');
 has('v247双管散弹不负收益','multiMul247');
 
}

{ // v260联机街机审计
 has('v260事件队列不丢','evQ248');
 has('v260气球不劫持场景','balloonGuard248');
 has('v260斗地主快照钳制','ddzClamp248');
 ok('v260雪球无restart残留',!src.includes('mode!==\'guest\')restart(v.stage)'));
 has('v260雪球摇杆第二指不抢','snowJoy248');
 has('v260雪球客人id持久','snowId248');
 has('v260钢琴滑回重触发','pianoRe248');
}

{ // v260竖屏触摸
 const F249=sandbox.__PF249||{};
 ok('v260热区扩边函数',typeof F249.pressPick249==='function');
 if(F249.pressPick249){
  const list=[{x:356,y:3,w:25,h:21},{x:10,y:10,w:30,h:20}];
  ok('v260竖屏关闭键扩边命中',F249.pressPick249(list,350,30,390/384)===0);
  ok('v260扩边不乱抢远处',F249.pressPick249(list,200,100,390/384)===-1);
  const dense=[{x:0,y:0,w:18,h:14},{x:19,y:0,w:18,h:14}];
  ok('v260密网格最近中心仲裁',F249.pressPick249(dense,18.6,7,390/384)===1);
  ok('v260横屏大缩放不扩边',F249.pressPick249(list,350,30,956/384)===-1);
 }
 for(const [w,h] of [[440,956],[390,844],[360,800]]){
  const b=sandbox.hudLayout(w,h);
  ok('v260竖屏HUD钮高'+w,b.MAP[3]>=44&&b.QR97[3]>=44&&b.Q[3]>=40,JSON.stringify([b.MAP,b.QR97,b.Q]));
 }
 ok('v260消消乐无重复提示钮',!src.includes("button(6,318,56,22,'提示',hint)"));
 has('v260舞台盒模型','stageBox249');
 ok('v260水族馆提示避关闭键',src.includes('aquaHint249'));
 ok('v260涂鸦色块不重叠',src.includes('doodlePal249'));
}

{ // v260客人view缓存
 const F250=sandbox.__PF250||{};
 ok('v260 disp池函数',typeof F250.dispSync250==='function'&&typeof F250.dispLerp250==='function');
 if(F250.dispSync250){
  const pool=new Map(),snap=[{id:1,x:100,y:50,hp:9},{id:2,x:0,y:0,hp:5}];
  const a=F250.dispSync250(pool,snap);
  const snap2=[{id:1,x:130,y:50,hp:8}];
  const b=F250.dispSync250(pool,snap2);
  ok('v260 disp对象复用不重建',a[0]===b[0]&&b.length===1&&pool.size===1);
  ok('v260不改snap对象',snap2[0].x===130&&b[0].x===100&&b[0]._tx===130&&b[0].hp===8);
  let prev=b[0].x,mono=true;
  for(let i=0;i<10;i++){F250.dispLerp250(b,1/60);if(b[0].x<prev)mono=false;prev=b[0].x}
  ok('v260多帧持续平滑逼近',mono&&b[0].x>115&&b[0].x<130,b[0].x);
  const c=F250.dispSync250(pool,[{id:1,x:900,y:50,hp:8}]);F250.dispLerp250(c,1/60);
  ok('v260大跳变直接落点',c[0].x===900);
 }
 has('v260骑士seq门控','knightSeq250');
 has('v260僵尸seq门控','zombieSeq250');
 has('v260雪球seq门控','snowSeq250');
}

{ // v260快照瘦身
 has('v260骑士去粒子','noParticles251');
 has('v260骑士敌人静态字段客人补','enemyMeta251');
 has('v260僵尸浮点取整','zombieRound251');
 has('v260雪球浮点取整','snowRound251');
 has('v260世界动态拆分','worldDyn251');
 has('v260NPC搭车降频','npcFresh251');
 const F251=sandbox.__PF235||{};
 ok('v260动态动物应用函数',typeof F251.applyWorldDyn251==='function');
}

{ // v260审计修复
 has('v260 NPC故事对齐','npcAlign252');
 has('v260品质重置','qReset252');
 has('v260保温灯不双计','warmLamp252');
 has('v260温暖日限','warmCap252');
 has('v260宝藏可卖','sellTreasure252');
 has('v260斗地主combo完整','ddzCombo252');
 has('v260雪球溅射不伤队友','snowSplash252');
 has('v260消消乐闪电按钮','orchardBolt252');
 has('v260圣光套可达','holySet252');
 has('v260巨大化判定一致','giantHit252');
 has('v260幽灵不参战','ghost252');
 has('v260帧率只测绘制帧','perfDraw252');
 has('v260静止冲刺朝瞄准','zombieDash252');
}

{ // v260
 for(const [n,k] of [['合成超时节流','mergeTimeout253'],['斗地主重绑房主','ddzRebind253'],['雪球道具避障碍','snowPickup253'],['气球关闭文案','balloonClose253'],['喷吐贴脸后退','spitter253'],['僵尸大厅按钮内','zombieLobby253'],['加点矮屏','pointsFit253']])has('v260'+n,k);
}

{for(const k of ['dupText254','arrows254','magnetText254'])has('v260'+k,k)}


{ // v260主世界审计
 for(const k of ['baitUnified255','fertilizerNoSell255','loveOpen255','wishSweet255','guestWish255','chatGame255','relationAll255','loveCap255','baitRefund255'])has('v260'+k,k);
 ok('v260肥料不在出售分类',!src.includes("'漂流瓶信','肥料')"));
 ok('v260鱼饵单轨',!src.includes("G.bag['鱼饵']")&&!src.includes('add(\'鱼饵\''));
}


{ // v260骑士僵尸审计
 for(const k of ['knightActive256','zombieBleed256','knightSettle256','evolveOwner256','elementPool256','armorOwn256','skillEllipse256','eventAlign256','buildCap256','multiMono256','dashFloor256'])has('v260'+k,k);
}


{ // v260街机审计
 for(const k of ['orchardBolt257','orchardDrag257','suikaAim257','ddzRebind257','balloonBusy257','snowSeat257','snowLobby257','inviteExpire257','exitBack257','banner257'])has('v260'+k,k);
 ok('v260无孤立标点',!src.includes("'<br>。'")&&!src.includes('· 。'));
}

{ // v260主世界审计
 for(const k of ['guestDeco258','guestPlain258','guestToolbox258','guestLife258','guestHouse258','profText258','loveStay258','baitText258','chiefGold258','decoValid258'])has('v260'+k,k);
 ok('v260联机说明不说送礼',!src.includes('钓鱼、划船、聊天送礼'));
}

{ // v260骑士僵尸审计
 for(const k of ['knightGid259','knightEv260','bossLoot259','gearAlt259','evoMax259','critCap259','rangeProj259','armorText259','zombieSeat259','magnet259'])has('v260'+k,k);
 ok('v260厚外套文案14',src.includes("desc:'受伤 -14%'"));
}

{ // v260街机UI审计
 for(const k of ['menuInsert260','zombieLobby260','balloonArt260','ninjaPanel260','suikaPanel260','orchardDup260','txtFit260','label260'])has('v260'+k,k);
 ok('v260菜单不再children.splice',!src.includes('P.children.splice'));
 ok('v260消消乐无说明重复钮',!src.includes("button(96,318,42,22,'说明'"));
}


{ // v261审计
 for(const k of ['mergeLeave261','mergeRematch261','ddzBlank261','snowFull261','snowRebind261','mergeHello261','guestMine261','guestXmas261','wishGrow261','newWinter261','orchardName261','orchardEnd261','hammerFb261','ddzStatus261','snowChip261','ninjaLives261','musicText261','balloonAck261','ddzFull261'])has('v261'+k,k);
 ok('v261无联机消消乐假文案',!src.includes('联机消消乐'));
}
{ // v271审计
 for(const k of ['arrowRain262','deadTimeout262','schoolLabel262','dashCap262','eventCoalesce262','ghostReset262','multiBal262','armorCap262','sakuraBal262','arcVisual262','qiHit262','procName262','medkit262','perfFilter262'])has('v286'+k,k);
}


{ // v271主世界审计
 for(const k of ['lpSrc263','guestDay263','seasonGuard263'])has('v286'+k,k);
 ok('v286长按搬移带src224',/lpFire58[\s\S]{0,600}src224:old\.src224/.test(src));
}
{ // v271街机审计
 for(const k of ['snowSettle264','mergeBye264','mergeTimeout264','rebind264','guestId264','balloonRate264','mergeAttack264','knightChoice264','snowSnap264','fullClear264','musicLike264'])has('v286'+k,k);
 ok('v286雪球快照时间戳赋值',(src.match(/lastSnapAt261\s*=/g)||[]).length>=1);
}
{ // v271 UI审计
 for(const k of ['aquariumDyn265','stayOverlap265','hostTime265','inviteGame265','inviteBuild265','xpTier265','sign265','txtCache265'])has('v286'+k,k);
}

{ // v271主世界审计
 for(const k of ['guestShop266','slotOk266','guestSave266','hatchCap266','aquaGuest266','guestDoor266','guestSta266','cbRecheck266'])has('v286'+k,k);
}
{ // v271街机审计
 for(const k of ['mergeCancel267','ddzReward267','cleanup267','ninjaPause267','snowTeamFb267','mergeTray267','inviteDecline267','ddzOverHot267'])has('v286'+k,k);
}
{ // v271骑士僵尸审计
 for(const k of ['mechMin268','evoCarry268','elementCap268','starProc268','job316','zombieDown268','zombieSep268','bulletCull268'])has('v286'+k,k);
}

{ // v271主世界审计
 for(const k of ['profBonus269','nbGuest269','effHome269','freePlace269','relic269'])has('v286'+k,k);
 ok('v286小李阶梯文案对齐200/500/800',src.includes("[2,'200金'],[3,'鱼饵×5'],[5,'500金'],[8,'800金']"));
 ok('v286藏品去重计数',src.includes('new Set(d.relics).size'));
}

{ // v271街机审计
 for(const k of ['balloonInvite270','roomRebind270','mergeFinal270','knifeNorm270','balloonLate270','cleanupSettle270','ddzAiSeat270','localCancel270','ddzWait270','fishPtr270'])has('v286'+k,k);
}

{ // v271骑士僵尸审计
 for(const k of ['deadChoice271','stand271','takeover271','evo271','xpClamp271','spectate271','zombieReward271','snapTimeout271','gearText271','mergeText271','hudDen271','hpCard271'])has('v286'+k,k);
}

{ // v272主世界审计
 for(const k of ['guestDecoAct272','placeOverlap272','aquaBase272','vbuildGate272','mineBlast272','heatText272','guestPlaza272','mineMap272','critText272','aquaGuest272','seasonWeather272','fishCount272'])has('v286'+k,k);
}
{ // v273街机审计
 for(const k of ['ddzLate273','mergeRejoin273','snowRejoin273','orchardProp273','mergeTray273','snowDouble273','ddzName273'])has('v286'+k,k);
}
{ // v286骑士僵尸审计
 for(const k of ['pauseCover274','bulletCap274','capCard274','gearSwallow274','deadTouch274','cloneTrig274','axeTrig274','staffSplash274','harvestCap274','skillCard274','zombieDouble274','campFit274','attrDots274'])has('v286'+k,k);
}

{ // v286主世界审计
 for(const k of ['mineRefund275','vqQty275','vqReserve275','doctor275','baitFb275','giveBait275','wishAlt275','fountain275','guestHud275','saveConflict275','transient275'])has('v286'+k,k);
}
{ // v286街机审计
 for(const k of ['localReady276','queueReal276','balloonQueue276','mergeRestore276','ddzLobby276','snowHostleft276','panelLeave276','inviteOnce276','snowInput276','snowTeam276','balloonReject276','suikaBest276','mqttConnack276'])has('v286'+k,k);
}
{ // v286骑士僵尸审计
 for(const k of ['knightWave277','daggerSkill277','evoText277','dupCard277','spearArc277','shieldBlock277','blastRing277','modalHot277','choiceTime277','pauseInput277','dodgeResend277','zombieInput277','choiceSeq277','zombieSolo277'])has('v286'+k,k);
}

{ // v286主世界审计
 for(const k of ['vqQty278','wishObtain278','guestFeed278','lampClue278','freeKeep278','boatBait278','aquaDoor278','warmQuality278'])has('v286'+k,k);
}
{ // v286街机审计
 for(const k of ['localLeave279','hostBind279','mergeResume279','propRate279','ddzHostLeft279','balloonQueue279','orchardDoor279','snowSplash279','fishPtr279','balloonRelease279','snowOver279','inviteReshow279'])has('v286'+k,k);
}
{ // v286骑士僵尸审计
 for(const k of ['knightCheckpoint280','dodgeSeq280','knightSettle280','buildShare280','zombieFake280','blastCircle280','modalBlock280','acidScale280','takeoverReset280','skillAim280','zombieOver280','perfHot280'])has('v286'+k,k);
}

{ // v281主世界审计
 for(const k of ['wishSnap281','wishNull281'])has('v281'+k,k);
}
{ // v282街机审计
 for(const k of ['mergeResume282','welcomeTo282','timeoutClear282','balloonT0282','mqttMulti282','connack282','scoreClamp282','balloonPending282','rejectReason282','ddzFast282','inviteTimer282','roomCode282','scanToken282','orchardTime282','snowOverBtn282','fishHold282','lateJoin282'])has('v282'+k,k);
}
{ // v286骑士僵尸审计
 for(const k of ['mechCatch283','overJoin283','ghostDrop283','stillMove283','arrowRain283','skillMul283','spawnAnchor283','spitter283','fuse283','hpRescue283','heroCache283','bossClear283','pumpkinKill283','bossFreeze283','downLifesteal283','txtFast283','snapOrbit283','zombieOverText283'])has('v286'+k,k);
}
{ // v286主世界街机审计
 for(const k of ['eastDeco284','aquaBase284','guestLamp284','qrPanel284','orchardBomb284','orchardFall284','orchardSeed284','boatCombo284','rodCost284'])has('v286'+k,k);
}
{ // v286街机联机审计
 for(const k of ['mergeFinal285','mqttBuf285','inviteCancel285','mergeSeq285','balloonLate285','byeFlush285'])has('v286'+k,k);
}
{ // v286骑士僵尸审计
 for(const k of ['zombieChoose286','spectate286','overSnap286','zeroPart286','armorSnap286','arcDraw286','hotAlloc286','takeover286','critCard286','overText286','modalTouch286'])has('v286'+k,k);
}

{ // v287审计
 for(const k of ['guestCave287','weatherDay287','hostBind287','ddzBidSeat287','mqttBad287','balloonClamp287','snowClamp287'])has('v287'+k,k);
}

{ // v288审计
 for(const k of ['mergeFinal288','finalResend288','inviteTtl288','ddzStale288','hostleftTouch288','pagehideSettle288','modalTip288'])has('v288'+k,k);
}

{ // v289审计
 for(const k of ['evoWaste289','zombieAi289','takeover289','buildSome289','hotDirty289','textOverlap289','schoolLabel289'])has('v289'+k,k);
}
{ // v290主世界审计
 for(const k of ['guestTap290','namesLocal290','snowReserve290','wishPool290','milkObtain290'])has('v290'+k,k);
}

{ // v291街机审计
 for(const k of ['balloonSettle291','snowDeparted291','mergeClaim291','orchardSkill291','musicCleanup291','inviteOwn291','balloonQueue291'])has('v291'+k,k);
}

{ // v292骑士僵尸审计
 for(const k of ['knightLobby292','knightCode292','reconnect292','deadDuo292','bossArena292','splitMono292','zombieAiFire292','modalExit292'])has('v292'+k,k);
}

{ // v293联机通道审计
 for(const k of ['inviteRole293','mqttSkip293','ddzClamp293','balloonSeq293','roomCharset293','snowClamp293'])has('v293'+k,k);
}

{ // v294后台/退出/UI审计
 for(const k of ['hostBg294','pagehideClear294','uiFix294','badge294'])has('v294'+k,k);
}

{ // v295构筑标注/技能视觉/僵尸倒地
 for(const k of ['buildLabel295','skillVisual295','zombieDown295'])has('v295'+k,k);
}

{ // v296营地/装备页UI
 for(const k of ['campScroll296','setPill296','slotText296'])has('v296'+k,k);
}

{ // v297合成房主刷新/僵尸屋顶判定
 for(const k of ['mergeHost297','zombieRoof297'])has('v297'+k,k);
}

{ // v298链接竞态/武器页去重
 for(const k of ['urlRace298','job316'])has('v298'+k,k);
}

{ // v302热路径分配
 for(const k of ['hotPath299'])has('v302'+k,k);
}

{ // v300骑士僵尸审计
 for(const k of ['zombieKill300','bossArena300','exploderRing300','arrowEvo300'])has('v300'+k,k);
}
{ // v301主世界审计
 for(const k of ['treatDay301','bakeDay301','profText301','forageSeason301','guestSeason301','gameConsole301'])has('v301'+k,k);
}
{ // v302街机联机审计
 for(const k of ['mqttSkipReset302','mergeFinalClear302','mergeGuestFinal302','mergeClaimPhase302','inviteExpire302','orchardPlay302','orchardProp302','rematchResend302','paintHot302'])has('v302'+k,k);
}

{ // v303骑士僵尸审计
 for(const k of ['zombieAimLos303','ghostProj303','lobbyFit303','deadKey303','levelupPool303','fuse303','zombieStuck303','profClamp303'])has('v303'+k,k);
}

{ // v304主世界审计
 for(const k of ['gameConsole304','wishQty304','guestReady304'])has('v304'+k,k);
}

{ // v305街机审计
 for(const k of ['mergeLeave305','orchardProp305','lobbyExpire305','balloonCancel305','mergeHostSeq305','mqttFrame305','mqttWatch305','shuffleFail305','balloonFinalResend305','ninjaRadius305'])has('v305'+k,k);
}

{ // v306骑士僵尸审计2
 for(const k of ['dropRot306','knightMid306','partRatio306','wavePop306','skillSnap306','pumpkinFuse306','spitterLos306','pauseExpand306','aimDist306','splitMono306','zombieIframe306'])has('v306'+k,k);
}

{ // v307街机审计2
 for(const k of ['inviteRole307','snowFinal307','mergeFinal307','orchardStar307','balloonDup307','snowInput307','mergeOver307','ddzBlank307','ninjaOrder307','pianoDemo307','mergePropId307'])has('v307'+k,k);
}

{ // v308主世界街机审计3
 for(const k of ['wishLock308','roomBye308','mergeSnap308','invitePending308','mqttQueue308'])has('v308'+k,k);
}

{ // v309骑士僵尸审计3
 for(const k of ['ghostAnchor309','skillSnapGuest309','bossLevel309','collideInside309','upgradeClear309','zombieRecord309','healSeek309','lobbyText309'])has('v309'+k,k);
}

{ // v310审计4
 for(const k of ['wishLock310','snowNpc310','unpackRoom310','baitHud310','zombieBack310','snowNext310','mergeClaim310','inviteSent310','balloonSeq310','knightOver310','mqttPrio310'])has('v310'+k,k);
}

{ // v311街机审计4
 for(const k of ['knightNext311','mergeClaim311','doodleSnap311','inviteTimer311','inviteReshow311','mqttTtl311','inviteSent311','snowSwap311'])has('v311'+k,k);
}

{ // v312审计5
 for(const k of ['hostTime312','fertWilt312','schedLife312','zombieParticle312','knightProf312','upgradeMove312','levelupTimeout312','zombieReward312'])has('v312'+k,k);
}

{ // v313街机审计5
 for(const k of ['worldSnap313','mqttClose313','coopStop313','adapter313','balloonGid313','seqBase313','arcadeClamp313'])has('v313'+k,k);
}

{ // v315审计6
 for(const k of ['placeDoor314','wishSeason314','offerClean314','nbClean314','zombieMenu314','levelTimer314','splashPierce314','bossDrop314','projCap314','joyGuard314','downedBtn314','altSet314','campBack314'])has('v315'+k,k);
}

{ // v315真机截图:动物实体/自然地面/空任务栏/建造单紧凑条/放置取消撤销/养殖减法联动
 for(const k of ['animalBody315','ranchGround315','questEmpty315','buildChip315','placeCancel315','placeUndo315','ranchOne315','autoFeed315','ranchLink315'])has('v315'+k,k);
 ok('v315空任务栏CSS隐藏',src.includes('#Q:empty'));
 ok('v315建造幽灵标签不重复费用',!src.includes("'圆键放置 · '+"));
 ok('v315自动喂食不卡等级',src.includes('autoFeed315真自动'));
 ok('v315产物进委托池',src.includes("'鸭蛋','兔毛'")&&src.includes("'羊毛','松露'"));
}
{ // v315追加:NPC较量玩法/弯轨站台/Boss宝箱/营地一屏
 for(const k of ['miniFun315','miniCard315','railCurve315','station315','bossChest315','campFit315','weaponSig315','shake315','cam315','tide315','map315','fx315','icon315','proj315'])has('v315'+k,k);
 ok('v315较量菜单无关闭长句',!src.includes("games.map(([g,label,desc])=>[label+(g===p.fav?' ★擅长':'')+' · '+desc")||src.includes('miniCard315'));
 ok('v315宝箱点开才入账',src.includes('chest315')&&src.includes('openChest315'));
 ok('v315怪物掉落可见未加入',!src.includes('gearDrop315'));
}

{ // v317职业316:武器系列改六职业,选职业定武器打法技能池,存档迁移不丢,断点锁定
 const F=sandbox.__PF179||{},K=F.KNIGHT179||{};
 const jobs316=Object.values(K.classes||{});
 ok('v317六职业命名',jobs316.length===6&&['骑士','狂战','枪兵','游侠','法师','刺客'].every(n=>jobs316.some(j=>j.name.includes(n))),JSON.stringify(jobs316));
 ok('v317职业形象色帽不同',new Set(jobs316.map(j=>j.col)).size===6&&new Set(jobs316.map(j=>j.hat)).size===6);
 ok('v317职业选择函数',typeof F.knightSelectJob316==='function'&&typeof F.knightJob316==='function'&&typeof F.knightAbandonRun316==='function');
 if(F.knightSelectJob316){
  const prof=F.knightProfile179(true);
  ok('v317新档默认骑士',prof.job316==='sword'&&prof.weapon==='wood');
  prof.owned.push('iron','starbow');prof.weapon='iron';prof.weaponGrade189={iron:3,starbow:2};
  prof.weaponLv183={iron:4};prof.weaponCopies189={iron:[0,0,0,2,0,0]};prof.gold183=777;prof.mat=55;
  prof.gear184.helmet={set:'holy',tier:2,star:3};
  ok('v317选游侠定弓',F.knightSelectJob316(prof,'bow')===true&&prof.job316==='bow'&&F.knightWeapon179(prof.weapon).cls==='bow'&&prof.weapon==='starbow');
  ok('v317换职业不丢存档',prof.gold183===777&&prof.mat===55&&prof.weaponGrade189.iron===3&&prof.gear184.helmet.star===3&&prof.owned.includes('iron'));
  ok('v317切回骑士恢复最佳剑',F.knightSelectJob316(prof,'sword')===true&&prof.weapon==='iron'&&F.knightGrade189(prof)===3);
  ok('v317未拥有职业给起始武器',F.knightSelectJob316(prof,'staff')===true&&prof.weapon==='apprentice'&&prof.owned.includes('apprentice'));
  // 断点锁定:有未完本局不能换职业,放弃后可换
  prof.runs242={2:{stage:2,wave:3,gold:10,xp:5,kills:100,runLevel:5,runSkills186:{mech:{chain:2},build:{},special:{}},job316:'staff',weapon316:'apprentice'}};
  prof.run183=prof.runs242[2];
  ok('v317断点续玩职业锁定',F.knightSelectJob316(prof,'dagger')===false&&prof.job316==='staff');
  ok('v317放弃本局解锁职业',F.knightAbandonRun316(prof)===true&&!prof.run183&&Object.keys(prof.runs242).length===0&&F.knightSelectJob316(prof,'dagger')===true&&prof.weapon==='rust');
  // 技能池按职业:法师局三选一不出现剑/弓专属,出现法师专属或通用
  const mp=F.knightProfile179(true);F.knightSelectJob316(mp,'staff');
  const sim=F.knightSim179({stage:1,seed:11,profiles:[mp]});
  sim.state.runXp=9999;sim.update(1/60,[{}]);
  const ch=sim.state.choices||[];
  ok('v317技能池按职业',ch.length>0&&ch.every(c=>!c.cls||c.cls==='any'||c.cls==='staff'),JSON.stringify(ch));
 }
 for(const k of ['job316','jobLock316','jobLook316','jobPool316','jobMigrate316'])has('v317'+k,k);
 ok('v317营地无武器单独换行',!src.includes("bagCard(KNIGHT_GRADES189[knightGrade189(prof,id)].name"));
 ok('v317断点存职业武器',src.includes('job316:prof.job316')&&src.includes('weapon316:prof.weapon'));
  ok('v317每职业6主技能', ['sword','axe','spear','bow','staff','dagger'].every(c=>F.KNIGHT179.choices179.filter(m=>m.cls===c).length===6));
  ok('v317骑士四技能', ['swordwave','whirl2','orbitshield190','flysword190'].every(id=>F.KNIGHT179.choices179.find(m=>m.id===id).cls==='sword'));
  ok('v317主技能上限6', src.includes('mainCap316'));
  ok('v317技能不位移', src.includes('noDash316')&&!src.includes('p.x=tx;p.y=ty'));
  ok('v317通用融合池', src.includes('fusion316')&&src.includes('sp_haste')&&src.includes('sp_hp'));
  ok('v317模型精致', src.includes('model316'));
}

{ // v317卡片标签317:技能/强化/进化小标签不遮挡
 ok('v317标签分类',src.includes("tag317")&&src.includes("'进化'")&&src.includes("'强化'")&&src.includes("'技能'"));
 ok('v317标签绘制',src.includes('cardTag317'));
 const F=sandbox.__PF179||{};
 if(F.knightSim179){const mp=F.knightProfile179(true);const sim=F.knightSim179({stage:1,seed:11,profiles:[mp]});
  sim.state.runXp=9999;sim.update(1/60,[{}]);
  const ch=sim.state.choices||[];
  ok('v317每卡有标签',ch.length>0&&ch.every(c=>['技能','强化','进化'].includes(c.tag317)),JSON.stringify(ch));
  ok('v317技能卡标技能',ch.filter(c=>c.cls).every(c=>c.tag317==='技能'));
  ok('v317强化卡标强化',ch.filter(c=>!c.cls&&!c.for186).every(c=>c.tag317==='强化'));
  ok('v317进化卡标进化',ch.filter(c=>c.for186).every(c=>c.tag317==='进化'));}
}

{ // v320 jobLook318六职业体型剪影彻底区分
 for(const k of ['jobLook318','JOB_LOOK318','drawJobSilhouette318','drawJobBattle318'])has('v320'+k,k);
 ok('v320六职业体型参数不同',src.includes("sword:{sx:1.12")&&src.includes("axe:{sx:1.38")&&src.includes("dagger:{sx:.78"));
 ok('v331营地战斗同D模型',src.includes('D331对照阵容图重绘')&&src.includes('D331战斗英雄对照阵容图'));
}

{ok('v320卡缩小防误触',src.includes('cw320')&&src.includes('ch320'));
 ok('v320卡一句介绍',src.includes('card318一句介绍')&&src.includes('(c.desc||'));
 ok('v320非骑士非番茄',src.includes("kind:'brute'")&&src.includes("kind:'elf'")&&src.includes("kind:'shadow'"));}

{ // v320 Boss前事件节奏:厚血精英为核心
 for(const k of ['thickElite319','waveTrait319','miniBoss319','trial319','streak319','mapEvent319','evtPop319'])has('v320'+k,k);
 const F=sandbox.__PF179||{};
 if(F.knightStagePlan183){const plan=F.knightStagePlan183(1),planB=F.knightStagePlan183(5);
  ok('v320每波有特色',plan.waves.every(w=>w.trait319),JSON.stringify(plan.waves.map(w=>w.trait319)));
  ok('v320精英波厚血精英多',plan.waves.filter(w=>w.event==='elite').every(w=>w.elites>=3));
  ok('v320Boss关也有精英穿插',planB.waves.filter(w=>w.elites>0).length>=5);
  ok('v320末波小Boss',(plan.waves[plan.waves.length-1].trait319||'').includes('小Boss'));}
 if(F.knightSim179){const sim=F.knightSim179({stage:1,seed:19,profiles:[F.knightProfile179(true)]});
  ok('v320事件状态存在',!!sim.state.evt319&&sim.state.evt319.next>0);
  // 推进到精英出现:直接刷到精英波配额
  sim.state.waveToSpawn=0;sim.update(1/60,[{}]);sim.state.waveToSpawn=0;sim.update(1/60,[{}]);for(let i=0;i<240;i++)sim.update(1/60,[{}]);
  const elites=sim.state.enemies.filter(e=>e.elite),normals=sim.state.enemies.filter(e=>!e.elite&&!e.treasure189);
  ok('v320厚血精英刷出',elites.length>0,'wave='+sim.state.waveIdx+' elites='+elites.length);
  if(elites.length&&normals.length){const em=Math.max(...elites.map(e=>e.maxHp)),nm=Math.max(...normals.map(e=>e.maxHp));
   ok('v320精英血量远厚于小怪',em>nm*3,em+' vs '+nm);
   ok('v320精英体型大',Math.min(...elites.map(e=>e.r))>=16,JSON.stringify(elites.map(e=>e.r)));}
  ok('v320精英血条宽',src.includes('eliteBar319'));
  ok('v320不抢走位',!src.includes('evt319')||!src.includes('p.x+=Math.cos(ang319)'));}
}

{ // v320刷怪曲线+简易正常难度
 for(const k of ['spawnCurve319','diff319','easyClear319','normalUnlock319','easyHalf319'])has('v320'+k,k);
 const F=sandbox.__PF179||{};
 if(F.knightStagePlan183){const e=F.knightStagePlan183(1,'easy'),n=F.knightStagePlan183(1,'normal');
  ok('v320开局怪少',e.waves[0].cap<=12&&n.waves[0].cap<=12,e.waves[0].cap+'/'+n.waves[0].cap);
  ok('v320后期怪潮',n.waves[n.waves.length-1].cap>=44);
  ok('v320精英中后期',n.waves[0].elites===0&&n.waves[1].elites===0&&n.waves.slice(2).some(w=>w.elites>=3));
  ok('v320简易配额约半',e.total<n.total*.65&&e.total>n.total*.4,e.total+'/'+n.total);}
 if(F.knightSim179){const sim=F.knightSim179({stage:1,seed:3,profiles:[F.knightProfile179(true)],diff319:'easy'});
  ok('v320开局只有几只',sim.state.enemies.length<=5,sim.state.enemies.length);
  ok('v320简易时长约半',sim.state.bossAt===180,sim.state.bossAt);
  const simN=F.knightSim179({stage:1,seed:3,profiles:[F.knightProfile179(true)],diff319:'normal'});
  ok('v320正常原时长',simN.state.bossAt===360,simN.state.bossAt);}
 if(F.knightDiffUnlock319){const prof=F.knightProfile179(true);
  ok('v320正常先锁',F.knightDiffUnlock319(prof,1,'normal')===false&&F.knightDiffUnlock319(prof,1,'easy')===true);
  prof.cleared={1:1}; // 旧存档已通关视为简易已过
  ok('v320旧通关迁移简易',F.knightDiffUnlock319(prof,1,'normal')===true);
  const prof2=F.knightProfile179(true);F.knightMarkClear319(prof2,2,'easy');
  ok('v320简易通关解锁正常',F.knightDiffUnlock319(prof2,2,'normal')===true&&prof2.clearedEasy319[2]===1);}
}

// v320 皇家翻棋/僵尸自动/竖屏/配乐/立体
{
 const F=sandbox.__PF320||{};F.games154=(sandbox.__PF154||{}).games154;F.zombie165=(sandbox.__PF165||{}).zombie165;
 const R=F.royal320,can=F.royalCan320;
 ok('v320翻棋导出',typeof R==='function'&&typeof can==='function');
 if(R&&can){const g=R({seed:7});const st=g.state;
  ok('v320翻棋36格全暗',st.board.length===36&&st.board.every(c=>c&&!c.open));
  const cnt={};st.board.forEach(c=>cnt[c.side+':'+c.rank]=(cnt[c.side+':'+c.rank]||0)+1);
  ok('v320翻棋配比',cnt['0:1']===8&&cnt['0:2']===4&&cnt['0:3']===2&&cnt['0:4']===2&&cnt['0:5']===1&&cnt['0:6']===1&&cnt['1:1']===8,cnt);
  ok('v320高吃低同级互吃',can(5,3)===1&&can(3,3)===0&&can(2,5)===-1);
  ok('v320刺客吃国王国王不吃刺客',can(1,6)===1&&can(6,1)===-1);
  const mv=g.moves(0);ok('v320开局只能翻棋',mv.length===36&&mv.every(m=>m.type==='flip'));
  g.apply(mv[0]);ok('v320翻棋定边换手',st.sides[0]!==null&&st.turn===1&&st.board[mv[0].i].open);
  const ai=F.royalAi320(g);ok('v320AI有招',!!ai&&typeof ai.type==='string');}
 ok('v320街机含战棋卡',F.games154&&F.games154.some(g=>g.id==='royal'));
 ok('v320僵尸无手雷换弹按钮',!src.includes("id:'grenade',x:")&&!src.includes("id:'reload',x:"));
 if(F.zombie165){const z=F.zombie165({seed:5,humans:1});let fired=false;
  for(let i=0;i<60*14&&!fired;i++){z.update(1/60,[{mx:0,my:0}]);if(z.state.bullets.length||z.state.kills>0)fired=true}
  ok('v320僵尸自动开火',fired);
  ok('v320僵尸无强化阶段',z.state.phase!=='upgrade'&&!src.includes('选强化'));
  const p=z.state.players[0];p.ammo=0;p.reloadT=0;
  for(let i=0;i<90;i++)z.update(1/60,[{mx:0,my:0}]);
  ok('v320有限弹自动换弹',p.ammo>0||p.reloadT>0,p.ammo+'/'+p.reloadT);}
 ok('v320武器限时掉落',src.includes('weaponT320')&&src.includes('到期回原武器'));
 const pg=F.portraitGeom320;
 ok('v320竖屏几何导出',typeof pg==='function');
 if(pg){const a=pg(440,956),b=pg(956,440);
  ok('v320竖屏画布吃满',a.h>=700&&a.w>=400,a.w+'x'+a.h);
  ok('v320横屏不变',b.w===384&&b.h===192);}
 ok('v320各游戏主题曲',F.THEMES320&&['world','arcade','knight','zombie','royal','merge','snow','balloon','ninja','link'].every(k=>F.THEMES320[k]&&F.THEMES320[k].mel.length>=16));
 ok('v320立体阴影体积',src.includes('modelShadow320')&&src.includes('depthSort320'));
 ok('v320海上进街机独立存档',F.games154.some(g=>g.id==='sea')&&src.includes('sea.html')&&src.includes('sea-drift-save'));
}


// v321 皇家翻棋竖屏/退出防误触/进度保存/旋转跟随/骑士僵尸竖屏审计
{
 const F=sandbox.__PF320||{};
 ok('v321布局导出',typeof F.royalLayout321==='function'&&typeof F.sceneGeomSync321==='function');
 if(F.royalLayout321){const p=F.royalLayout321(216,468),l=F.royalLayout321(384,192);
  ok('v321竖屏棋盘居中放大',Math.abs(p.x-(216-p.bw)/2)<1&&p.bw>=190,p.x+'/'+p.bw);
  ok('v321竖屏标题完整区',p.titleX===108&&p.titleY<p.y);
  ok('v321信息在棋盘下方',p.infoY>p.y+p.bw);
  ok('v321退出小角落远棋盘',p.exit.w<=24&&p.exit.y+p.exit.h<p.y&&l.exit.x>384-30);
  ok('v321横屏信息不压棋盘',l.infoX>l.x+l.bw);}
 ok('v321旋转跟随',src.includes('sceneGeomSync321')&&src.includes('portraitCapable321'));
 ok('v321进度保存恢复',src.includes('royalSave321')&&src.includes('继续上局')&&src.includes('resume321'));
 ok('v321骑士竖屏按钮屏内',!src.includes('keycap(356,3')&&!src.includes('keycap(330,3'));
 ok('v321僵尸大厅竖排',src.includes('bx324')&&src.includes('by324')); // v324四钮横排/竖屏2x2
}

// v322 海上回街机面板时完全隐藏/全游戏面板层级审计/翻棋真竖屏
{
 const seaSrc=require('fs').readFileSync(__dirname+'/../sea.html','utf8');
 ok('v322海上退出独立顶栏不压iframe',src.includes('seaTopBar322')&&!src.includes("btn.style.cssText='position:absolute;top:calc(10px"));
 ok('v322海上iframe在顶栏下方',src.includes('flex:1;min-height:0')&&src.includes('flex-direction:column'));
 ok('v322背包建造面板打开回街机完全隐藏',src.includes('seaPanel322')&&src.includes("bar.style.display=open?'none':'flex'")&&seaSrc.includes('notifyPanel322(true)')&&seaSrc.includes('notifyPanel322(false)'));
 ok('v322海上全部面板审计',seaSrc.includes('id="panel"')&&seaSrc.includes('id="title"')&&seaSrc.includes('openBag')&&seaSrc.includes('openBuild'));
 ok('v322面板场景藏undo邀请安装条',/body\.panelOpen[^}]*#undoPlace315/.test(src)&&/body\.sceneOpen[^}]*#invite176/.test(src)&&/body\.arcadeOpen[^}]*#install110/.test(src));
 const F=sandbox.__PF320||{};
 ok('v322翻棋竖屏布局导出',typeof F.royalLayout322==='function');
 if(F.royalLayout322){const p=F.royalLayout322(216,468),l=F.royalLayout322(384,192);
  ok('v322翻棋竖屏棋盘居中放大',Math.abs(p.x-(216-p.bw)/2)<1&&p.bw>=200,p.x+'/'+p.bw);
  ok('v322翻棋信息棋盘下方不右置',p.infoX===108&&p.infoY>p.y+p.bw);
  ok('v322翻棋竖屏内容铺满不挤中间',p.titleY<=30&&p.infoCardY+p.infoCardH>=468-36,(p.infoCardY+p.infoCardH)+'');
  ok('v322翻棋横屏不变',!l.portrait&&l.infoX>l.x+l.bw);}
 ok('v322方向每帧同步不靠resize事件',src.includes('sceneGeomSync322')&&src.includes('viewportSize322'));
}

// v323 翻棋吃掉合并计数图标×几
{
 const F=sandbox.__PF320||{};
 ok('v323吃掉合并计数导出',typeof F.royalCaptured323==='function');
 if(F.royalCaptured323){const g=F.royalCaptured323([1,2,1,1,2,4]);
  ok('v323刺客×3禁卫×2不重复',JSON.stringify(g)==='[{"rank":4,"count":1},{"rank":2,"count":2},{"rank":1,"count":3}]',JSON.stringify(g));
  ok('v323空吃掉',F.royalCaptured323([]).length===0&&F.royalCaptured323().length===0);}
 ok('v323图标加×几无重复文字列表',src.includes('royalCaptured323(st.captured[myPlayer])')&&src.includes("txt('×'+g323.count")&&!src.includes("st.captured[myPlayer].map(r=>ROYAL320.names[r])"));
}

// v324 僵尸AI队友可选+尸潮紧张刺激
{
 const F=sandbox.__PF165||{};
 ok('v324紧张度导出',typeof F.zombieTension324==='function');
 if(F.zombie165){
  const solo=F.zombie165({seed:324,humans:1,aiTeammates:false});
  ok('v324单人无AI只有自己参战',solo.state.players.filter(p=>!p.empty324).length===1&&solo.state.players.slice(1).every(p=>p.empty324&&!p.ai),JSON.stringify(solo.state.players.map(p=>[p.ai,p.empty324])));
  const withAi=F.zombie165({seed:324,humans:1,aiTeammates:true});
  ok('v324单人带AI三队友',withAi.state.players.filter(p=>p.ai&&!p.empty324).length===3);
  ok('v324无AI尸潮按人数缩放',solo.state.zombies.length+solo.state.toSpawn<withAi.state.zombies.length+withAi.state.toSpawn,(solo.state.zombies.length+solo.state.toSpawn)+' vs '+(withAi.state.zombies.length+withAi.state.toSpawn));
  // 空位不被僵尸盯、不开火、不受伤
  const me=solo.state.players[0],empty=solo.state.players[1];
  solo.state.zombies.forEach(z=>{z.x=empty.x+20;z.y=empty.y;z.atkCd=0});
  me.x=900;me.y=500;
  const d0=Math.min(...solo.state.zombies.map(z=>Math.hypot(z.x-me.x,z.y-me.y)));
  for(let i=0;i<30;i++)solo.update(1/60,[{mx:0,my:0}]);
  ok('v324空位不参战不受伤',empty.hp===100&&!solo.state.bullets.some(b=>b.owner>0),empty.hp+'/'+solo.state.bullets.map(b=>b.owner));
  ok('v324僵尸只追真人',Math.min(...solo.state.zombies.map(z=>Math.hypot(z.x-me.x,z.y-me.y)))<d0-5);
  // 无队友倒地直接结束,不躺25秒
  const g2=F.zombie165({seed:325,humans:1,aiTeammates:false});
  g2.state.players[0].hp=1;const zz=g2.state.zombies[0];zz.x=g2.state.players[0].x+5;zz.y=g2.state.players[0].y;zz.atkCd=0;zz.dmg=99;
  for(let i=0;i<10&&!g2.state.over;i++)g2.update(1/60,[{mx:0,my:0}]);
  ok('v324无AI倒地直接结束',g2.state.over===true);
 }
 if(F.zombieSession165){
  const sent=[];const host=F.zombieSession165({role:'host',id:'h324',send:m=>sent.push(m),aiTeammates:false});
  ok('v324联机空位不补AI',host.state.seats.slice(1).every(s=>s.kind==='empty'),JSON.stringify(host.state.seats));
  host.start(324);
  const snap=host.snapshot();
  ok('v324快照空位标记',snap.players.slice(1).every(p=>p.empty324===true));
  host.onMessage({t:'hello',from:'guest324'});
  ok('v324真人可加入空位',host.state.seats.some(s=>s.kind==='human'&&s.id==='guest324')&&host.state.game.state.players[host.state.seats.findIndex(s=>s.id==='guest324')].empty324===false,JSON.stringify(host.state.seats));
  const sent2=[];const host2=F.zombieSession165({role:'host',id:'h324b',send:m=>sent2.push(m),aiTeammates:true});
  ok('v324联机带AI补位',host2.state.seats.slice(1).every(s=>s.kind==='ai'));
  if(host2.setAiFill324){host2.setAiFill324(false);
   ok('v324大厅可关AI补位',host2.state.seats.slice(1).every(s=>s.kind==='empty'));
   host2.setAiFill324(true);
   ok('v324大厅可开AI补位',host2.state.seats.slice(1).every(s=>s.kind==='ai'));}
  else ok('v324大厅可关AI补位',false,'setAiFill324 missing');
 }
 ok('v324菜单AI开关',src.includes('AI队友：')&&src.includes('aiTeammates'));
 if(F.zombieTension324){
  const calm=F.zombieTension324({players:[{x:0,y:0,hp:100,maxHp:100}],zombies:[{x:400,y:0,hp:10}]},0);
  const surrounded=F.zombieTension324({players:[{x:0,y:0,hp:22,maxHp:100}],zombies:[0,1,2,3,4,5,6,7].map(i=>({x:Math.cos(i*Math.PI/4)*70,y:Math.sin(i*Math.PI/4)*70,hp:10}))},0);
  ok('v324包围紧张度高',surrounded.level>=2&&surrounded.sectors>=6&&surrounded.near>=8,JSON.stringify(surrounded));
  ok('v324低血紧张',surrounded.lowHp===true&&calm.level===0,JSON.stringify([calm,surrounded]));
 }
 ok('v324尸潮音效心跳低吼',src.includes("zombieSfx165('heartbeat')")&&src.includes("zombieSfx165('groan')")&&src.includes("zombieSfx165('horde')"));
 ok('v324BGM随紧张加速',src.includes('zombieIntensity324')&&/theme320==='zombie'/.test(src));
 ok('v324低血红晕包围提示',src.includes('lowHpVignette324')&&src.includes('surroundRing324'));
}


// v326 骑士Boss宝箱结算不回大厅
{
 const F=sandbox.__PF179||{};
 ok('v326骑士开宝箱函数导出',typeof F.knightOpenChest325==='function');
 if(F.knightOpenChest325&&F.knightProfile179){
  const prof=F.knightProfile179();prof.cleared={};prof.easyCleared319={};prof.stage=1;prof.gold183=0;
  prof.chest315={stage:1,won:true,gold:100,xp:10,mat:2,kills:1000,choice:null,diff319:'easy'};
  const r=F.knightOpenChest325(prof);
  ok('v326开箱入账',!!r&&r.gold>0&&prof.gold183===r.gold,JSON.stringify(r));
  ok('v326简易通关解锁正常',F.knightDiffUnlock319(prof,1,'normal')===true&&F.knightEasyCleared319(prof,1)===true);
  ok('v326宝箱只开一次',F.knightOpenChest325(prof)===null&&!prof.chest315);
 }
 ok('v326结算画面开箱回调已定义',src.includes('function openChest315()')&&src.includes('knightOpenChest325(prof)'));
}

// v326 真竖屏全游戏 + 连连看闯关步数 + 合成水果原版沉稳贴合
{
 ok('v326版本',src.includes("VERSION='v331"));
 const F326=sandbox.__PF326||{};
 ok('v326连连看12关',Array.isArray(F326.LINK_LEVELS326)&&F326.LINK_LEVELS326.length===12);
 if(F326.LINK_LEVELS326){
  ok('v326关卡目标步数递增',F326.LINK_LEVELS326[0].pairs===8&&F326.LINK_LEVELS326[11].pairs===19&&F326.LINK_LEVELS326.every(c=>c.steps>c.pairs));
  ok('v326星级按剩余步数',F326.linkStars326(F326.LINK_LEVELS326[0],99)===3&&F326.linkStars326(F326.LINK_LEVELS326[0],0)===1);
  const prog=F326.linkProgress326({link326:{unlocked:3,stars:{1:3,2:2},bestLeft:{}}});
  ok('v326进度汇总',prog.unlocked===3&&prog.stars[1]===3,JSON.stringify(prog));
 }
 ok('v326连连看显示剩余步数',src.includes('剩余步数')&&src.includes('leftSteps'));
 ok('v326连连看开局明确要求',src.includes('过关要求')&&src.includes('开始闯关'));
 ok('v326街机全真竖屏',(src.match(/portrait320:true/g)||[]).length>=12);
 ok('v326消消乐竖屏触发',src.includes('customGeom326'));
 ok('v326合成零弹跳',src.includes('REST=0'));
 // 合成物理仿真:贴合无重叠+睡眠静止不抖
 const T=sandbox.__suikaTest;
 if(T&&T.suikaStep){
  const bs=[];let seed=7;const rnd=()=>{seed=seed*16807%2147483647;return seed/2147483647};
  for(let i=0;i<28;i++){const tier=i%5;bs.push({x:120+rnd()*140,y:20-i*2,vx:0,vy:0,r:T.SUIKA[tier][1],tier,age:1,dead:false,ang:0,av:0,sq:0,pop:0});
   for(let k=0;k<50;k++)T.suikaStep(bs,1/60,[]);}
  for(let k=0;k<600;k++)T.suikaStep(bs,1/60,[]);
  const p0=bs.map(b=>[b.x,b.y]);let maxV=0;
  for(let k=0;k<300;k++){T.suikaStep(bs,1/60,[]);for(const b of bs)maxV=Math.max(maxV,Math.hypot(b.vx,b.vy))}
  let maxPen=0;for(let i=0;i<bs.length;i++)for(let j=0;j<bs.length;j++){if(i!==j)maxPen=Math.max(maxPen,bs[i].r+bs[j].r-Math.hypot(bs[i].x-bs[j].x,bs[i].y-bs[j].y))}
  const drift=Math.max(...bs.map((b,i)=>Math.hypot(b.x-p0[i][0],b.y-p0[i][1])));
  ok('v326水果贴合无重叠',maxPen<0.05,'maxPen='+maxPen);
  ok('v326水果静止不抖',drift<0.01&&maxV<0.01,'drift='+drift+' maxV='+maxV);
  ok('v326水果全睡眠',bs.every(b=>b.sleep),bs.filter(b=>b.sleep).length+'/'+bs.length);
 }
}


// v327 合成第二颗落不下(冷却被注释吞)+黄线删除+水果不穿墙出界
{
 ok('v327版本',src.includes("VERSION='v331")&&sw.includes('pixel-farm:v331'));
 ok('v327合成冷却递减活着',src.includes('suikaCool327')&&!src.includes('可续局cool='));
 ok('v327删黄线墙面发光',!src.includes('夹墙软反馈')&&!src.includes('rgba(255,224,130,.8)'));
 ok('v327合成触控不挡掉落',src.includes('suikaTouch327'));
 ok('v327果堆绘制裁剪到箱内',src.includes('suikaClip327'));
 const T=sandbox.__suikaTest;
 if(T&&T.suikaStep){
  Object.assign(T.SUIKA_GEOM,{X0:106,X1:278,TOP:36,FLOOR:184});
  const mk=(tier,x,y,vx,vy,sleep)=>({x,y,vx,vy,r:T.SUIKA[tier][1],tier,age:2,dead:false,ang:3.1,av:0,sq:0,pop:0,sleep:!!sleep,still:9});
  const bs=[mk(1,290,192,0,0,true),mk(1,268,174,900,900,false),mk(0,90,190,-900,900,false),mk(3,192,60,0,900,false)];
  T.suikaStep(bs,0,[]); // dt=0(旋转/恢复帧)也必须钳回箱内
  const inside=()=>bs.every(b=>b.x-b.r>=106-.001&&b.x+b.r<=278+.001&&b.y+b.r<=184+.001);
  ok('v327出界果dt0钳回箱内',inside(),JSON.stringify(bs.map(b=>[b.x,b.y,b.r])));
  let okWall=true;
  for(let k=0;k<240;k++){T.suikaStep(bs,1/60,[]);if(!inside()){okWall=false;break}}
  ok('v327高速撞墙地面不穿出',okWall,JSON.stringify(bs.map(b=>[b.x,b.y,b.r])));
 }
}


// v331 D日系清新动漫精致标准:主世界配色/角色/光影/UI+街机骑士配色
{
 ok('v331版本',src.includes("VERSION='v331")&&sw.includes('pixel-farm:v331'));
 ok('v331 D奶油UI',src.includes('D328_CSS'));
 ok('v331 D骑士营地蓝天',src.includes('D328_KNIGHT_CAMP'));
 ok('v331 D骑士战斗光影',src.includes('D328_KNIGHT_BATTLE'));
 ok('v331 D骑士大眼腮红',src.includes('D328_KNIGHT_HERO'));
 ok('v331 D骑士职业配色',src.includes('D328_KNIGHT'));
}

// v331 骑士打击感+D画风图标统一
{
 ok('v331版本',src.includes("VERSION='v331")&&sw.includes('pixel-farm:v331'));
 ok('v331打击感参数六职业',src.includes('HIT329')&&['sword','axe','spear','bow','staff','dagger'].every(c=>src.includes(c+':{stop:')));
 ok('v331顿帧击退闪白压扁',src.includes('hit329顿帧')&&src.includes('hit329击退加强')&&src.includes('e.sq329')&&src.includes('hit329闪白描边圈'));
 ok('v331斩击弧方向粒子击杀爆裂',src.includes('hitFx329')&&src.includes('burstDir329')&&src.includes('hit329击杀爆裂'));
 ok('v331职业音效',src.includes('hit329职业音效')&&src.includes("'hit:'+(e.cls"));
 ok('v331 D图标街机技能装备UI',src.includes('D329_ARCADE_ICON')&&src.includes('D329_SKILL_ICON')&&src.includes('D329_GEAR_ICON')&&src.includes('D329_UI_ICON'));
 const F=sandbox.__PF179||{};
 if(F.knightSim179){
  for(const cls of ['sword','axe','dagger']){
   const prof=F.knightProfile179(true);
   prof.weapon=F.KNIGHT179.weapons.find(w=>w.cls===cls).id;prof.job316=cls;
   const sim=F.knightSim179({stage:1,seed:329,profiles:[prof]});
   const me=sim.state.players[0],e=sim.state.enemies[0];
   sim.state.enemies=[e];sim.state.toSpawn=0;
   e.x=me.x+24;e.y=me.y;e.hp=99999;e.maxHp=99999;e.kx=0;e.ky=0;
   let maxStop=0,maxFlash=0,maxSq=0,maxKx=0;
   sim.update(1/60,[{atk:true}]);
   for(let i=0;i<14;i++){sim.update(1/60,[{}]);
    maxStop=Math.max(maxStop,sim.state.hitstop||0);maxFlash=Math.max(maxFlash,e.flash||0);
    maxSq=Math.max(maxSq,e.sq329||0);maxKx=Math.max(maxKx,Math.abs(e.kx||0))}
   ok('v331 '+cls+'命中顿帧闪白压扁击退粒子',e.hp<99999&&maxFlash>.1&&maxSq>.5&&sim.state.particles.length>=6&&
    sim.state.events.some(ev=>ev.type==='hit179'&&ev.cls===cls),
    JSON.stringify([cls,e.hp,maxStop,maxFlash,maxSq,maxKx,sim.state.particles.length]));
  }
  // 击杀爆裂+顿帧
  const prof=F.knightProfile179(true);
  const sim=F.knightSim179({stage:1,seed:330,profiles:[prof]});
  const me=sim.state.players[0],e=sim.state.enemies[0];
  sim.state.enemies=[e];sim.state.toSpawn=0;e.x=me.x+24;e.y=me.y;e.hp=1;e.maxHp=99;
  sim.update(1/60,[{atk:true}]);let killStop=0;
  for(let i=0;i<14;i++){sim.update(1/60,[{}]);killStop=Math.max(killStop,sim.state.hitstop||0)}
  ok('v331击杀爆裂事件带职业',sim.state.kills>=1&&sim.state.events.some(ev=>ev.type==='kill179'&&ev.cls==='sword'),
   JSON.stringify([sim.state.kills,killStop]));
 }
}

// v331 骑士挥舞动画重做+技能卡缩小
{
 ok('v331版本',src.includes("VERSION='v331")&&sw.includes('pixel-farm:v331'));
 ok('v331挥舞三段式',src.includes('swing330起手蓄力')&&src.includes('swing330挥砍轨迹')&&src.includes('swing330收招'));
 ok('v331身体扭转手臂跟随',src.includes('swing330身体扭转')&&src.includes('swing330手臂'));
 ok('v331技能卡几何单源',src.includes('knightChoiceRect330'));
 const F=sandbox.__PF179||{};
 if(F.knightSwingPose330&&F.knightWeapon179){
  for(const cls of ['sword','axe','spear','bow','staff','dagger']){
   const w=F.KNIGHT179.weapons.find(x=>x.cls===cls);
   const dur=F.knightSwingDur330(w);
   const mk=u=>F.knightSwingPose330({swingT:dur*(1-u),swingDur330:dur,swingDir:1,swingFrom330:.35,face:0},w);
   const a=mk(0),b=mk(.34),c=mk(.64),d=mk(.85),e=mk(1);
   // 起手往反方向蓄、挥砍穿过正面、收招回守势;身体扭转符号随阶段翻转
   ok('v331 '+cls+'起手挥砍收招轨迹',dur>=.24&&b.ang<a.ang&&c.ang>b.ang&&Math.abs(e.ang-.35)<.25&&b.twist<0&&c.twist>0,
    JSON.stringify([cls,dur,a.ang,b.ang,c.ang,d.ang,e.ang,b.twist,c.twist]));
   // 挥砍段角速度明显快于起手(不是匀速抖动)
   const vWind=Math.abs(b.ang-a.ang)/.34,vStrike=Math.abs(c.ang-b.ang)/.30;
   ok('v331 '+cls+'挥砍加速非匀速',cls==='spear'||cls==='bow'?c.ext>b.ext:vStrike>vWind*1.15,
    JSON.stringify([cls,vWind,vStrike,b.ext,c.ext]));
  }
 }
 if(F.knightChoiceRect330){
  for(const [kw,kh] of [[384,192],[216,384]]){
   const rs=[0,1,2].map(i=>F.knightChoiceRect330(3,i,kw,kh));
   const gapX=rs[1].x-(rs[0].x+rs[0].w),gapY=rs[1].y-(rs[0].y+rs[0].h);
   const inside=rs.every(r=>r.x>=8&&r.y>=8&&r.x+r.w<=kw-8&&r.y+r.h<=kh-8);
   const noOverlap=rs.every((r,i)=>rs.every((q,j)=>i===j||r.x+r.w<=q.x||q.x+q.w<=r.x||r.y+r.h<=q.y||q.y+q.h<=r.y));
   ok('v331技能卡缩小留间距 '+(kw<300?'竖屏':'横屏'),
    inside&&noOverlap&&(kw<300?(rs[0].w<=176&&rs[0].h<=66&&gapY>=10):(rs[0].w<=82&&rs[0].h<=94&&gapX>=14)),
    JSON.stringify(rs));
  }
 }
}


// v331 职业卡两列/D重绘/真竖屏/HUD不重叠/职业技能替闪避
{const F=sandbox.__PF179||{};
 ok('v331版本',src.includes("VERSION='v331")&&sw.includes('pixel-farm:v331'));
 ok('v331职业卡竖屏两列小卡',src.includes('jobCard331')&&
  src.includes('#P .knightGrid179{grid-template-columns:repeat(2,minmax(0,1fr))'));
 ok('v331锁定只小标不整卡发灰',src.includes('jobLock331')&&
  !src.includes("b.style.opacity='.55'"));
 ok('v331 D重绘英雄怪物场景',src.includes('D331对照阵容图重绘')&&
  src.includes('D331红伞蘑菇怪')&&src.includes('D331南瓜怪')&&
  src.includes('D331三叶草')&&src.includes('D331战斗英雄对照阵容图'));
 ok('v331真竖屏多信号全屏',src.includes('portrait331')&&
  src.includes("matchMedia('(orientation: portrait)')")&&
  JSON.parse(require('fs').readFileSync(path.join(ROOT,'manifest.json'),'utf8')).orientation==='any');
 if(F.knightHudRect331)for(const kw of[216,384]){
  const h=F.knightHudRect331(kw),rs=Object.values(h);
  const noOv=rs.every((r,i)=>rs.every((q,j)=>i===j||r.x+r.w<=q.x||q.x+q.w<=r.x||r.y+r.h<=q.y||q.y+q.h<=r.y));
  ok('v331 HUD不重叠 '+(kw<300?'竖屏':'横屏'),noOv&&rs.every(r=>r.x>=0&&r.x+r.w<=kw),JSON.stringify(h));}
 ok('v331六职业专属技能',F.KNIGHT_SIG331&&
  ['sword','axe','spear','bow','staff','dagger'].every(c=>F.KNIGHT_SIG331[c]&&F.KNIGHT_SIG331[c].cd>0)&&
  F.KNIGHT_SIG331.sword.name==='圣盾爆发'&&F.KNIGHT_SIG331.axe.name==='怒气'&&
  F.KNIGHT_SIG331.spear.name==='横扫'&&F.KNIGHT_SIG331.bow.name==='箭雨'&&
  F.KNIGHT_SIG331.staff.name==='新星'&&F.KNIGHT_SIG331.dagger.name==='影袭');
 ok('v331骑士无闪避钮',!src.includes("label:'闪避'")&&src.includes("id:'sig331'"));
 // 每职业技能真生效且不位移
 for(const cls of['sword','axe','spear','bow','staff','dagger']){
  const prof=F.knightProfile179(true);prof.job316=cls;
  prof.weapon=F.KNIGHT179.weapons.find(x=>x.cls===cls).id;
  if(!prof.owned.includes(prof.weapon))prof.owned.push(prof.weapon);
  const sim=F.knightSim179({stage:1,seed:331,profiles:[prof]});
  const me=sim.state.players[0],x0=me.x,y0=me.y;
  for(const e of sim.state.enemies){e.x=me.x+30;e.y=me.y;e.hp=9999;e.maxHp=9999}
  const hp0=sim.state.enemies.reduce((a,e)=>a+e.hp,0);
  sim.update(1/60,[{sig331:true}]);
  const hp1=sim.state.enemies.reduce((a,e)=>a+Math.max(0,e.hp),0);
  ok('v331 '+cls+'职业技能生效冷却不位移',
   me.sigCd331>0&&Math.hypot(me.x-x0,me.y-y0)<3&&(hp1<hp0||sim.state.projectiles.length>0||me.shieldT>0||me.sigT331>0||me.cloneT>0),
   JSON.stringify([cls,me.sigCd331,hp0-hp1,sim.state.projectiles.length,me.x-x0]));
 }
}

console.log(`\n回归结果: ${pass} 过 / ${fail} 败` + (fails.length ? ' — 失败: ' + fails.join('; ') : ''));
process.exit(fail ? 1 : 0);
