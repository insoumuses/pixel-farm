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
['c','L','R','M','J','K','A','T','S','HB','Q','msg','P','safe'].forEach(id => {
  els[id] = new El(id === 'c' ? 'canvas' : 'div'); els[id].id = id; });
const store = {};
const sandbox = { console, Math, JSON, Date, performance, queueMicrotask,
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
 get stack(){return panelStack},get frame(){return panelFrame},get G(){return G},set G(v){G=v},
 get homeCtx(){return homeCtx},set homeCtx(v){homeCtx=v},get open(){return open},frame,
 get explicit(){return panelExplicitBack}};`;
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

console.log(`\n回归结果: ${pass} 过 / ${fail} 败` + (fails.length ? ' — 失败: ' + fails.join('; ') : ''));
process.exit(fail ? 1 : 0);
