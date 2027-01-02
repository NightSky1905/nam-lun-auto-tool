// ==UserScript==
// @name         Nấm Lùn · Lite
// @namespace    mush.redeem.lite
// @version      2.24.0
// @description  Tự động hóa, tốc độ trận, chỉ số chiến đấu và đồ họa nhẹ cho Nấm Lùn.
// @updateURL    https://raw.githubusercontent.com/NightSky1905/nam-lun-auto-tool/main/Nam-Lun-Lite.user.js
// @downloadURL  https://raw.githubusercontent.com/NightSky1905/nam-lun-auto-tool/main/Nam-Lun-Lite.user.js
// @match        https://221-132-19-173.sslip.io/54bc54059afb777bd5b9ae55f6ccfbda92297c134ca28dad42ca094803d4bd814d133f04811436a21a0958741a2789f721718157643d7c775a7d6df342f3376b/play*
// @run-at       document-idle
// @grant        none
// @noframes
// ==/UserScript==

(() => {
  'use strict';
  if (location.origin + location.pathname !== 'https://221-132-19-173.sslip.io/54bc54059afb777bd5b9ae55f6ccfbda92297c134ca28dad42ca094803d4bd814d133f04811436a21a0958741a2789f721718157643d7c775a7d6df342f3376b/play') return;
  const KEY = '__nam_lun_lite_v2__';
  const OLD = '__redeem_ui_v1__';
  window[KEY]?.destroy?.();
  if (window[OLD]?.destroy) {
    console.warn('Nấm Lùn Lite: hãy tắt bản cũ rồi tải lại trang.');
    return;
  }
  const DEFAULT_CODES = [
    'DENQUANG | Đèn Thần: 1000, Đá: 10000',
    'BUATHANUY | Búa Thần Uy: 100000',
    'DATHUCTINH | Thuỷ Tinh Thức Tỉnh: 100000',
    'BANHRANG | Bánh Răng Tăng Cường: 100000'
  ].join('\n');

  const read = key => {
    try { return JSON.parse(localStorage.getItem(key)) || {}; } catch { return {}; }
  };
  const saved = read(KEY);
  const old = read(OLD);
  const list = key => {
    const a = saved[key] ?? old[key];
    return Array.isArray(a) ? [...new Set(a.map(Number).filter(Number.isFinite))] : [];
  };
  const number = (x, d, min, max) => Number.isFinite(+x) && x !== '' ?
    Math.min(max, Math.max(min, Math.trunc(+x))) : d;
  const mult = (x, fallback, max) => {
    const v = parseFloat(String(x ?? '').replace(',', '.'));
    return Number.isFinite(v) && v > 0 ? Math.min(max, Math.max(0.1, v)) : fallback;
  };
  const groups = [
    ['Hằng ngày', [['autoClaim','Nhận tất cả'],['autoEquip','Tự mặc đồ'],['autoMine','Đào mỏ'],['autoFarm','Trồng trọt'],['autoDungeon','Phó bản']]],
    ['Nâng cấp', [['autoSkills','Kỹ năng'],['autoPets','Thú cưng'],['autoPetTalent','Thiên phú đồng hành'],['autoLamp','Đèn thần'],['autoMount','Thú cưỡi'],['autoMountTalent','Talent thú cưỡi'],['autoParkingMount','Tân trang thú cưỡi'],['autoArtifact','Thần khí'],['autoTitle','Danh hiệu'],['autoEnhance','Thư viện'],['autoRelic','Di vật'],['autoScience','Nghiên cứu'],['autoFurnace','Lò ma pháp'],['autoStarTower','Tháp Sao'],['autoBadge','Huy hiệu'],['autoGuardian','Hộ vệ tinh linh'],['autoSpirit','Thủ hộ linh'],['autoWing','Đeo lưng']]],
    ['Tiện ích', [['autoSciSpeed','Tăng tốc nghiên cứu'],['autoDrawSkill','Triệu hồi kỹ năng'],['autoDrawPet','Triệu hồi thú cưng'],['autoPath','Con đường'],['autoPray','Cầu nguyện'],['autoFlyNurture','Bồi dưỡng thú bay'],['autoArtifactGem','Kiếm phụ ma'],['autoSpiritReshape','Tái tạo thủ hộ linh']]]
  ];
  const fateGroup = [['autoFate','Triệu hồi Võ Hồn'],['autoFateTower','Leo tháp'],['autoFateLevel','Nâng cấp Võ Hồn đang trang bị'],['autoFateFusion','Tự chế Võ Hồn hồng']];
  const flags = [...groups.flatMap(g => g[1]), ...fateGroup].map(row => row[0]);
  const state = {
    codesText: String(saved.codesText ?? old.codesText ?? DEFAULT_CODES),
    delayStep: number(saved.delayStep, 260, 20, 60000),
    delayClose: number(saved.delayClose, 450, 50, 60000),
    delayCycle: number(saved.delayCycle, 500, 20, 60000),
    maxCycles: number(saved.maxCycles, 1, 1, 100),
    apiMode: saved.apiMode !== false, coords: saved.coords || {},
    farmSeed: [101,102,103,105,106,107].includes(+saved.farmSeed) ? +saved.farmSeed : 0,
    dungeonType: number(saved.dungeonType, 0, 0, 9999),
    fateMode: ['1','10'].includes(saved.fateMode) ? saved.fateMode : 'auto',
    fateDType: number(saved.fateDType, 1, 1, 3), fateDismantle: saved.fateDismantle === true,
    pathKeep: list('pathKeep'), pathQuality: number(saved.pathQuality, 6, 1, 6), prayKeep: list('prayKeep'), flyBuffKeep: list('flyBuffKeep'),
    prayTab: number(saved.prayTab, 0, 0, 10), prayRarity: number(saved.prayRarity, 0, 0, 9),
    gemKeep: list('gemKeep'), gemQuality: number(saved.gemQuality, 8, 3, 8),
    gemTargets: (() => {
      const a = Array.isArray(saved.gemTargets) ? saved.gemTargets : [];
      const out = [];
      for (const t of a) {
        if (!t || !Number.isFinite(+t.main)) continue;
        const subs = [...new Set((Array.isArray(t.subs) ? t.subs : []).map(Number).filter(Number.isFinite))].slice(0, 4);
        out.push({ id: Number(t.id) || out.length + 1, main: +t.main, subs, done: t.done === true, kept: Number(t.kept) || 0 });
      }
      return out;
    })(),
    spiritTarget: number(saved.spiritTarget, 0, 0, 9999),
    fateKeep: (() => { const a = saved.fateKeep ?? old.fateKeep; return Array.isArray(a) ? [...new Set(a.map(String).filter(Boolean))] : []; })(),
    profile: ['lite','original'].includes(saved.profile) ? saved.profile : 'minimum',
    dimBattle: saved.dimBattle !== false, lessFx: saved.lessFx !== false,
    speedMult: mult(saved.speedMult ?? old.speedMult, 1, 50),
    dameMult: mult(saved.dameMult ?? old.dameMult, 1, 1000),
    defMult: mult(saved.defMult ?? old.defMult, 1, 1000),
    paused: saved.paused === true, minimized: saved.minimized === true,
    useGems: false
  };
  const upgrades = ['autoSkills','autoPets','autoPetTalent','autoLamp','autoEnhance','autoScience','autoRelic','autoFurnace','autoMount','autoMountTalent','autoParkingMount','autoArtifact','autoTitle','autoStarTower','autoBadge','autoGuardian','autoSpirit','autoWing'];
  for (const key of flags) state[key] = saved[key] === true;
  const previous = saved;
  for (const [key,pool] of [['autoDrawSkill','1'],['autoDrawPet','2']]) {
    state[key] = previous[key] === true || (previous[key] == null && ['both',pool].includes(previous.autoDraw));
  }
  const enabled = key => key === 'autoDraw' ? state.autoDrawSkill || state.autoDrawPet : state[key] === true;
  let disposed = false, saveId, picking = '', job, online = false;
  const life = new AbortController();
  const on = (node, type, fn, options) => node.addEventListener(type, fn, { ...options, signal: life.signal });
  const root = document.createElement('div');
  root.id = 'nam-lun-lite';
  const shadow = root.attachShadow({mode:'open'});
  const $ = id => shadow.getElementById(id);
  const all = selector => shadow.querySelectorAll(selector);
  const text = (node, value) => { if (node.textContent !== value) node.textContent = value; };
  const message = value => text($('message'), value);
  const reported = new Set();
  const report = (label, err) => {
    if (!reported.has(label)) {
      reported.add(label);
      console.warn('[Nấm Lùn Lite]', label, err?.name || 'Lỗi');
      message('Lỗi: ' + label);
    }
  };
  const flush = () => {
    clearTimeout(saveId);
    try { localStorage.setItem(KEY, JSON.stringify({...state, useGems:false})); }
    catch { message('Không thể lưu tùy chọn'); }
  };
  const save = () => { clearTimeout(saveId); saveId = setTimeout(flush, 180); };
  const toggle = ([key,label]) => `<label class="switch"><span>${label}</span><input id="${key}" type="checkbox" role="switch"></label>`;
  const row = (key, label, options) => `<label class="row">${label}<select id="${key}">${options.map(([v,l])=>`<option value="${v}">${l}</option>`).join('')}</select></label>`;
  const tabs = [['auto','Tự động'],['buff','Giữ buff'],['fate','Võ Hồn'],['lookup','Tra cứu'],['video','Đồ họa']];
  const icon = d => `<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="${d}"/></svg>`;
  shadow.innerHTML = `<style>:host{all:initial;--surface:#192321;--deep:#121b19;--rule:#35443f;--ink:#f2f4ec;--quiet:#b3c4bc;--accent:#a5e3bb;--warm:#ffbd90;font:14px/1.42 "Segoe UI",system-ui,sans-serif;color:var(--ink);color-scheme:dark}
*,*::before,*::after{box-sizing:border-box}
[hidden]{display:none!important}
aside{position:fixed;right:8px;top:8px;width:min(462px,calc(100vw - 16px));z-index:2147483647;overflow:hidden;background:var(--surface);border:1px solid #50615b;border-radius:15px;box-shadow:0 6px 22px #0004;user-select:none}
.mini{width:min(250px,calc(100vw - 16px))}
header,footer,nav,.row,.switch,.actions,#points,#profiles,h2{display:flex;align-items:center}
header{padding:5px 8px 5px 16px;gap:9px;cursor:move;touch-action:none;background:var(--deep)}
strong{font-size:17px;letter-spacing:-.35px;white-space:nowrap}
#connection{font-size:12px;color:var(--quiet);flex:1}
#connection.online{color:var(--accent)}
.mini #connection{font-size:0}
.mini #connection::before{display:block;content:"";width:7px;height:7px;border-radius:50%;background:currentColor}
button,input,textarea,select{font:inherit;color:inherit;margin:0}
button,select,textarea,input:not([type=checkbox]){border-radius:7px;background:var(--deep);border:1px solid #50615b;padding:7px 10px;min-width:0}
textarea,input:not([type=checkbox]){width:100%;user-select:text}
textarea{resize:vertical;min-height:82px;font:13px/1.6 Consolas,monospace}
button,select,.switch,input[type=checkbox]{cursor:pointer}
button{min-height:36px;font-weight:600}
button:hover{background:#30433b}
:focus-visible{outline:2px solid var(--warm);outline-offset:1px}
:disabled{cursor:default;opacity:.55}
header button{display:grid;place-items:center;padding:0;border:0;width:36px}
nav{background:var(--deep);padding:0 10px;gap:2px;border-bottom:1px solid var(--rule)}
nav button{flex:1;background:none;border:none;border-radius:0;border-bottom:2px solid transparent;color:var(--quiet);font-size:13px;padding:8px 0 10px;white-space:nowrap}
nav [aria-pressed=true]{color:var(--warm);border-color:currentColor}
main{max-height:calc(100vh - 176px);max-height:calc(100dvh - 176px);padding:0 17px 14px;overflow:auto;overscroll-behavior:contain;scrollbar-width:thin;scrollbar-color:#60756b transparent}
h2{font-size:12px;letter-spacing:.55px;text-transform:uppercase;font-weight:650;color:var(--warm);margin:16px 0 5px;gap:10px}
h2::after{content:"";flex:1;height:1px;background:var(--rule)}
h2 span{font-weight:400;color:var(--quiet);letter-spacing:0;text-transform:none}
.grid,.times,.buffs{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0 22px}
.row,.switch{gap:8px;justify-content:space-between;min-height:39px;padding:3px 0}
.row{margin-top:6px}
select{max-width:63%}
.switch:hover{color:var(--accent)}
.switch input{appearance:none;width:32px;height:18px;border-radius:12px;background:#455650;border:1px solid #80918a;flex:none;display:grid;align-items:center;padding:0 2px}
.switch input::after{content:"";background:#e9efeb;width:12px;height:12px;border-radius:50%}
.switch input:checked{background:var(--accent);border-color:var(--accent)}
.switch input:checked::after{background:#143729;justify-self:end}
footer{justify-content:space-between;gap:10px;font-size:13px;background:var(--deep);border-top:1px solid var(--rule);padding:8px 14px;color:var(--quiet)}
footer button{flex:none;color:var(--accent);font-size:13px}
.buffs{min-height:40px;max-height:152px;overflow:auto;gap:0 10px;display:flex;flex-wrap:wrap;align-items:center;font-size:13px;color:var(--quiet)}
.buffs label{display:flex;align-items:center;gap:6px;width:calc(50% - 6px);min-height:34px;cursor:pointer;overflow-wrap:anywhere}
.buffs input{accent-color:var(--accent);width:16px;height:16px;flex:none}
.times{grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;font-size:12px;color:var(--quiet);margin-top:8px}
.times input{margin-top:4px;padding:7px;color:var(--ink);font-size:14px}
.actions,#points,#profiles{gap:7px;margin:9px 0}
.actions button:first-child,#profiles button,#points button{flex:1}
.primary,#profiles [aria-pressed=true]{background:var(--accent);border-color:var(--accent);color:#142b21}
.primary:hover{background:#baf2ce}
#points [aria-pressed=true]{border-color:var(--warm);color:var(--warm)}
#points .set::before{content:"✓ "}
small{display:block;font-size:12px;font-weight:400;margin-top:3px}
p{color:var(--quiet);font-size:13px;line-height:1.5;overflow-wrap:anywhere;margin:8px 0}
#stage{position:fixed;inset:0;display:grid;place-items:center;pointer-events:none;z-index:2147483645;font-size:28px;font-variant-numeric:tabular-nums;color:white;text-shadow:0 1px 4px #000}
@media(max-width:430px){:host{font-size:13px}main{padding:0 12px 10px}.grid{column-gap:14px}nav{padding:0 5px}nav button{font-size:12px}header{gap:5px;padding-left:11px}button{padding:7px}#connection{font-size:11px}.times{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(max-width:355px){.grid{grid-template-columns:1fr}.buffs label{width:100%}header svg:first-child{display:none}#profiles small{font-size:10px}.actions{flex-wrap:wrap}}
@media(pointer:coarse){.switch,.buffs label,button{min-height:44px}header button{width:44px}main{max-height:calc(100dvh - 190px)}}
.bundle{border-bottom:1px solid var(--rule);padding:7px 0 10px}
.bundle .switch{font-weight:650;color:var(--accent);font-size:15px}
.bundle p,.feedback p{margin:0;font-size:12px}
.feedback:not(:has(p:not([hidden]))){display:none}
.feedback{padding-top:10px}
.feedback p{padding:3px 0}
main{touch-action:pan-y}
.battleRow,.battleChoices{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-top:10px}
.battleRow{font-variant-numeric:tabular-nums;color:var(--quiet);font-size:12px;justify-content:space-between}
.battleRow span{display:grid;gap:1px;min-width:46px}
.battleRow b{font-weight:600;font-size:14px;color:var(--ink)}
#battleSpeed{font-size:13px;color:var(--accent);padding:6px 9px}
#battleSpeed b{color:inherit;margin-left:3px}
.battleChoices button{flex:1;font-size:13px;padding:7px 4px}
#speedNote,#keepNote{font-size:12px;margin:6px 0}
@media(max-width:355px){.battleRow{column-gap:8px}.battleRow b{font-size:12px}.battleRow span:last-child{flex:1;overflow-wrap:anywhere}.battleChoices button{font-size:12px}}
#lookupName{max-width:64%}
#lookupResult{margin-top:8px;font-size:13px;user-select:text}
#lookupResult:empty{display:none}
#lookupResult h3{font-size:12px;letter-spacing:.45px;text-transform:uppercase;color:var(--warm);margin:14px 0 5px;border-bottom:1px solid var(--rule);padding-bottom:3px}
#lookupResult h3 small{font-weight:400;color:var(--quiet);letter-spacing:0;text-transform:none;margin-left:4px}
.lkRow{display:flex;justify-content:space-between;gap:10px;padding:3px 0;border-bottom:1px dashed #2c3a36}
.lkRow span{color:var(--quiet);flex:none}
.lkRow b{font-weight:600;text-align:right;overflow-wrap:anywhere}
.lkItem,.lkSrc{border:1px solid var(--rule);border-radius:7px;padding:5px 8px;margin:5px 0;background:var(--deep)}
.lkItemHead{display:flex;justify-content:space-between;gap:8px;align-items:baseline;flex-wrap:wrap}
.lkItemHead b{color:var(--accent);font-weight:600}
.lkItemHead span{font-size:12px;color:var(--quiet);font-variant-numeric:tabular-nums}
.lkSrc b{color:var(--warm);font-weight:600}
.lkSrc small{color:var(--quiet);font-weight:400;margin-left:5px;font-size:11px}
.lkAttrs{display:flex;flex-wrap:wrap;gap:3px 6px;margin-top:4px}
.lkAttrs span{font-size:12px;background:#1d2b27;border:1px solid #2f3f3a;border-radius:5px;padding:1px 5px;color:var(--ink)}
.lkNote{color:var(--quiet);font-size:12px;margin:4px 0}
#lookupResult .lkCand{display:block;width:100%;text-align:left;margin:4px 0;font-weight:500;font-size:13px}
details.lkMore{margin:6px 0;border:1px solid var(--rule);border-radius:7px;padding:5px 8px;background:var(--deep)}
details.lkMore summary{cursor:pointer;color:var(--accent);font-weight:600}
details.lkMore[open] summary{margin-bottom:5px}
.lkPre{white-space:pre-wrap;font:11px/1.5 Consolas,monospace;max-height:220px;overflow:auto;margin:0;color:var(--quiet);user-select:text}
</style>
    <div id="stage" hidden></div>
    <aside aria-label="Nấm Lùn Lite">
      <header>
        <svg aria-hidden="true" viewBox="0 0 20 18" width="30" height="27" shape-rendering="crispEdges">
          <path fill="#f29a66" d="M6 1h8v2h3v3h2v6H1V6h2V3h3z"/>
          <path fill="#bd5c42" d="M1 10h18v2H1z"/>
          <path fill="#ffe8c5" d="M4 5h3v3H4zM11 2h3v3h-3zM14 7h3v2h-3zM5 11h10v5h-2v1H7v-1H5z"/>
          <path fill="#312b28" d="M7 12h1v2H7zm5 0h1v2h-1z"/>
        </svg>
        <strong>Nấm Lùn</strong><span id="connection"></span>
        <button id="min" aria-controls="body" aria-label="Thu gọn"></button>
        <button id="close" aria-label="Đóng và dừng mọi tác vụ" title="Đóng và dừng mọi tác vụ">${icon('m6 6 12 12M6 18 18 6')}</button>
      </header>
      <div id="body">
        <nav aria-label="Công cụ">${tabs.map(([id,l])=>`<button data-page="${id}" aria-controls="${id}">${l}</button>`).join('')}</nav>
        <main>
          <section id="auto">
            <h2>Hệ số chiến đấu <span>nhân chỉ số</span></h2>
            <div class="times">
              <label>Tốc độ<input type="number" id="speedMult" min="0.1" max="50" step="0.5"></label>
              <label>Sát thương<input type="number" id="dameMult" min="0.1" max="1000" step="1"></label>
              <label>Phòng thủ<input type="number" id="defMult" min="0.1" max="1000" step="1"></label>
            </div>
            <div class="bundle">
              ${toggle(['upgradeAll','Nâng cấp tất cả & tăng chỉ số'])}
              <p id="upgradeHint"></p>
            </div>
            ${groups.map(([name,items])=>`<h2>${name}</h2><div class="grid">${items.map(toggle).join('')}</div>`).join('')}
            <div class="feedback" role="status">
              <p id="claimInfo" hidden></p><p id="equipInfo" hidden></p><p id="upgradeInfo" hidden></p><p id="dungeonInfo" hidden></p><p id="guardianInfo" hidden></p><p id="wingInfo" hidden></p><p id="flyInfo" hidden></p><p id="parkInfo" hidden></p><p id="prayInfo" hidden></p><p id="gemInfo" hidden></p><p id="spiritInfo" hidden></p>
            </div>
            <div id="farmOptions">${row('farmSeed','Hạt giống',[[0,'Tự chọn'],...[101,102,103,105,106,107].map(id=>[id,'Hạt '+id])])}</div>
            <div id="dungeonOptions">${row('dungeonType','Phó bản',[[0,'Tất cả'],[2,'Tập Kích Kẻ Trộm Đèn Thần'],[3,'Khiêu Chiến Hang Rồng Băng'],[9,'Tháp Thời Gian Hỗn Loạn'],[22,'Khám Phá Thần Điện Hỏa Diệm'],[57,'Đánh Dẹp U Linh Giả Tưởng']])}</div>
            <div id="spiritOptions">${row('spiritTarget','Thủ hộ linh',[[0,'Chọn thủ hộ linh'],[501,'Thánh Linh 501'],[502,'Thánh Linh 502'],[503,'Thánh Linh 503'],[504,'Thánh Linh 504'],[601,'Anh Linh 601'],[602,'Anh Linh 602'],[603,'Anh Linh 603'],[604,'Anh Linh 604']])}</div>
            <div id="gems">${toggle(['useGems','Dùng kim cương khi hết vật phẩm (phiên này)'])}</div>
          </section>
          <section id="buff" hidden>
            <h2>Thêm vào danh sách giữ</h2>
            <div class="battleChoices">
              <button data-keep="1001">Tấn công</button>
              <button data-keep="1002">Máu (HP)</button>
              <button data-keep="1024">Phòng thủ</button>
            </div>
            <p id="keepNote" role="status">Chỉ thêm thuộc tính có trong dữ liệu game. Các lựa chọn cũ vẫn được giữ.</p>
            <p>Chọn thuộc tính muốn giữ, rồi bật Con đường hoặc Cầu nguyện ở mục Tự động. Quay lại sẽ tốn nguyên liệu và có thể đổi các dòng chưa khóa.</p>
            <h2>Buff thú cưng bay <span id="flyBuffKeepCount"></span></h2>
            <p>Chọn các dòng buff muốn có đủ trên một thú. Tự bồi dưỡng ghép cặp theo buff và dừng khi thú nở có đủ các dòng đã chọn. Tối đa 4 dòng; các dòng xung đột sẽ báo lỗi.</p>
            <input type="search" id="flyBuffKeepQuery" aria-label="Tìm buff thú bay" placeholder="Tìm buff thú bay…">
            <div class="buffs" id="flyBuffKeep">Đang chờ dữ liệu game…</div>
            <p id="flyBuffNote" role="status"></p>
            <h2>Chế Võ Hồn <span id="fateKeepCount"></span></h2>
            <p>Chọn buff Võ Hồn muốn giữ khi chế. Khi ghép ra buff mới, script ưu tiên giữ buff có trong danh sách; cùng danh sách thì chọn phẩm chất cao hơn.</p>
            <input type="search" id="fateKeepQuery" aria-label="Tìm buff Võ Hồn" placeholder="Tìm buff Võ Hồn…">
            <div class="buffs" id="fateKeep">Đang chờ dữ liệu game…</div>
            <h2>Phụ ma cần kiếm <span id="gemKeepCount"></span></h2>
            <p>Chọn chỉ số chính và các chỉ số phụ cần có (tối đa 4). Phụ ma khớp đúng yêu cầu mới được giữ và chuyển sang mục tiêu kế tiếp; phụ ma thừa dòng không cần sẽ tự bán. Khi đã mở tối đa phó bản, script tự chọn trước 4 bộ phụ ma liên quan rồi càn quét bằng API.</p>
            <label class="row">Chỉ số chính<select id="gemMainSel"></select></label>
            <div class="buffs" id="gemSubPick">Đang chờ dữ liệu game…</div>
            <div class="battleChoices"><button id="gemAddTarget" type="button">Thêm mục tiêu</button></div>
            <p id="gemTargetNote" role="status"></p>
            <div id="gemTargetsBox"></div>
            ${row('gemQuality','Rarity tối thiểu giữ phụ ma',[[8,'Bất Diệt'],[7,'Huyền Thoại'],[6,'Sử Thi'],[5,'Trác Việt'],[4,'Hiếm Có'],[3,'Tinh Xảo']])}
            ${row('prayTab','Phương án cầu nguyện',[[0,'Theo game đang chọn'],...[1,2,3,4,5,6,7,8,9,10].map(n=>[n,'Phương án '+n])])}
            ${row('prayRarity','Rarity tối thiểu (cầu nguyện)',[[0,'Không yêu cầu'],[9,'SSS+ (Siêu Việt)'],[8,'SSS (Bất Diệt)'],[7,'SS (Huyền Thoại)'],[6,'S (Sử Thi)'],[5,'A (Trác Việt)'],[4,'B (Hiếm Có)'],[3,'C (Tinh Xảo)']])}
            ${row('pathQuality','Phẩm chất tối thiểu (ngăn cản)',[[1,'Cấp 1'],[2,'Cấp 2'],[3,'Cấp 3'],[4,'Cấp 4'],[5,'Cấp 5'],[6,'Cấp 6']])}
            ${[['pathKeep','Con đường sinh mệnh'],['prayKeep','Cầu nguyện']].map(([id,l])=>`
              <h2>${l} <span id="${id}Count"></span></h2>
              <input type="search" id="${id}Query" aria-label="Tìm buff ${l}" placeholder="Tìm thuộc tính…">
              <div class="buffs" id="${id}">Đang chờ dữ liệu game…</div>`).join('')}
            <h2>Mua Shop theo ID</h2>
            <p>Gửi trực tiếp <code>shop_buy_c2s</code> theo ID bảng Mall (kể cả vật phẩm sự kiện chưa mở). Server có kiểm tra điều kiện hay không sẽ hiện ở phản hồi bên dưới.</p>
            <label class="row">ID Shop<input type="number" id="shopBuyId" min="1" step="1" placeholder="VD 2440022"></label>
            <label class="row">Số lượng<input type="number" id="shopBuyNum" min="1" max="999" step="1" value="1"></label>
            <div class="battleChoices"><button id="shopBuyBtn" type="button">Mua theo ID</button></div>
            <p id="shopBuyNote" role="status"></p>
            <h2>Mua Goods theo ID</h2>
            <p>Gửi <code>goods_buy_c2s</code> theo Goods ID (dùng khi goods có giá trong configGoods; vd 1052).</p>
            <label class="row">ID Goods<input type="number" id="goodsBuyId" min="1" step="1" placeholder="VD 1052"></label>
            <label class="row">Số lượng<input type="number" id="goodsBuyNum" min="1" max="999" step="1" value="1"></label>
            <div class="battleChoices"><button id="goodsBuyBtn" type="button">Mua Goods</button></div>
            <p id="goodsBuyNote" role="status"></p>
          </section>
          <section id="fate" hidden>
            <h2>Võ Hồn</h2>${fateGroup.map(toggle).join('')}
            ${row('fateMode','Lượt triệu hồi',[['auto','Tự chọn ×1 / ×10'],['1','Mỗi lần ×1'],['10','Mỗi lần ×10']])}
            <h2>Phân tách</h2>${toggle(['fateDismantle','Tự động phân tách'])}
            ${row('fateDType','Phẩm chất tối đa',[[1,'Sử thi'],[2,'Hiếm'],[3,'Tinh xảo']])}
            <p>Khi bật triệu hồi, game dùng vé và đồng bộ tùy chọn phân tách. Tách vật phẩm không thể hoàn tác.</p>
          </section>
          <section id="code" hidden>
            <h2>Danh sách mã <span id="codeCount"></span></h2>
            <textarea id="codesText" rows="5" aria-label="Danh sách mã" spellcheck="false" placeholder="Mỗi dòng một mã"></textarea>
            ${toggle(['apiMode','Gửi qua API game'])}
            <div id="points">${[['input','Ô nhập'],['submit','Nút đổi'],['close','Đóng quà']].map(([k,l])=>`<button data-pick="${k}">${l}</button>`).join('')}</div>
            <div class="times">${[['delayStep','Bước (ms)',20],['delayClose','Quà (ms)',50],['delayCycle','Nghỉ (ms)',20],['maxCycles','Số vòng',1]].map(([id,l,m])=>`<label>${l}<input type="number" id="${id}" min="${m}" max="${m===1?100:60000}"></label>`).join('')}</div>
            <p id="codeHint"></p>
            <div class="actions"><button class="primary" id="start">Gửi mã · F8</button><button id="copy">Sao chép</button><button id="clear">Xóa</button></div>
            <p id="progress" role="status"></p>
          </section>
          <section id="lookup" hidden>
            <h2>Tra cứu người chơi <span>BXH &amp; hồ sơ ẩn</span></h2>
            <p>Nhập tên nhân vật (hoặc UID). Script tìm trong tìm kiếm bạn bè trước, nếu không có thì quét BXH, rồi gửi yêu cầu hồ sơ để lấy trang bị, thần khí, thú cưỡi, đeo lưng, thú cưng và nguồn buff ẩn. Quét BXH có thể mất vài chục giây — bấm nút để hủy.</p>
            <label class="row">Tên / UID<input type="search" id="lookupName" placeholder="VD: NấmCon hoặc 10234567" maxlength="40" autocomplete="off"></label>
            <div class="battleChoices"><button id="lookupBtn" class="primary" type="button">Tìm &amp; lấy dữ liệu</button><button id="lookupCopy" type="button">Sao chép</button></div>
            <p id="lookupNote" role="status"></p>
            <div id="lookupResult"></div>
          </section>
          <section id="video" hidden>
            <h2>Chất lượng hiển thị</h2>
            <div id="profiles">${[['minimum','Tối thiểu','15 FPS · 50%'],['lite','Nhẹ','30 FPS · 75%'],['original','Gốc','Theo game']].map(([id,l,n])=>`<button data-profile="${id}">${l}<small>${n}</small></button>`).join('')}</div>
            <p id="actual"></p>
            <h2>Trong trận</h2>
            ${toggle(['dimBattle','Ẩn cảnh chiến đấu, hiện số ải'])}
            ${toggle(['lessFx','Đơn giản hóa mô hình và ẩn số sát thương'])}
            <p>Chọn Gốc để trả lại cài đặt hiển thị của game. Giới hạn FPS thấp có thể làm thao tác kém mượt.</p>
            <button id="dump">Xuất cấu hình game (.json)</button>
          </section>
        </main>
        <footer><span id="message" role="status">Sẵn sàng</span><button id="pause"></button></footer>
      </div>
    </aside>`;
  document.body.append(root);
  const panel = shadow.querySelector('aside');
  const main = shadow.querySelector('main');
  const setMini = mini => {
    state.minimized = mini;
    $('body').hidden = mini;
    panel.classList.toggle('mini', mini);
    $('min').innerHTML = icon(mini ? 'M5 12h14M12 5v14' : 'M5 12h14');
    $('min').title = mini ? 'Mở bảng' : 'Thu gọn';
    $('min').setAttribute('aria-label', $('min').title);
    $('min').setAttribute('aria-expanded', String(!mini));
  };
  const select = id => {
    for (const b of all('[data-page]')) {
      const active = b.dataset.page === id;
      b.setAttribute('aria-pressed', String(active));
      $(b.dataset.page).hidden = !active;
    }
    main.scrollTop = 0;
  };
  for (const b of all('[data-page]')) on(b,'click',()=>{ cancelPick(); select(b.dataset.page); refreshLists(); battleStatus(); });
  select('auto');
  setMini(state.minimized);
  const header = shadow.querySelector('header');
  let drag;
  function place(x,y) {
    const r = panel.getBoundingClientRect();
    panel.style.left = Math.min(Math.max(6,x), Math.max(6,innerWidth-r.width-6))+'px';
    panel.style.top = Math.min(Math.max(6,y), Math.max(6,innerHeight-r.height-6))+'px';
  }
  function fit() {
    if (!panel.style.left) return;
    const r = panel.getBoundingClientRect();
    place(r.left,r.top);
  }
  on(header,'pointerdown', e=>{
    if (e.button || e.target.closest('button')) return;
    const r = panel.getBoundingClientRect();
    drag = [e.clientX-r.left,e.clientY-r.top];
    header.setPointerCapture(e.pointerId);
  });
  on(header,'pointermove',e=>{ if (drag) place(e.clientX-drag[0],e.clientY-drag[1]); });
  on(header,'lostpointercapture',()=>{ drag = null; });
  on(window,'resize',fit);
  const observer = new ResizeObserver(fit);
  observer.observe(panel);
  on($('min'),'click',()=>{ cancelPick(); setMini(!state.minimized); save(); });
  on(window,'pagehide',flush);
  // Tự ẩn tool khi chụp ảnh / chụp màn hình / game ẩn UI
  let shotHideUntil = 0, toolBlurred = false;
  function updateToolHidden() {
    let hide = document.hidden || toolBlurred || Date.now() < shotHideUntil;
    try { const mv = window.uiMgr?.getOpenView?.('MainView'); if (mv && mv.hideUI) hide = true; } catch {}
    const vis = hide ? 'hidden' : '';
    if (panel.style.visibility !== vis) panel.style.visibility = vis;
    const st = $('stage');
    if (st && st.style.visibility !== vis) st.style.visibility = vis;
  }
  const hideForShot = (ms=1200) => {
    shotHideUntil = Math.max(shotHideUntil, Date.now()+ms);
    updateToolHidden();
    setTimeout(updateToolHidden, ms + 80);
  };
  on(window,'blur',()=>{ toolBlurred = true; updateToolHidden(); });
  on(window,'focus',()=>{ toolBlurred = false; updateToolHidden(); });
  on(document,'visibilitychange',updateToolHidden);
  on(window,'keydown',e=>{
    const k = String(e.key || '');
    if (k === 'PrintScreen' || ((e.ctrlKey || e.metaKey) && e.shiftKey && (k === 's' || k === 'S'))) hideForShot(2000);
  });
  on(window,'beforeprint',()=>{ shotHideUntil = Date.now()+5000; updateToolHidden(); });
  on(window,'afterprint',()=>{ shotHideUntil = 0; updateToolHidden(); });
  try {
    for (const proto of [HTMLCanvasElement.prototype, window.OffscreenCanvas?.prototype].filter(Boolean)) {
      for (const method of ['toDataURL','toBlob']) {
        const orig = proto[method];
        if (typeof orig !== 'function') continue;
        proto[method] = function(...args) {
          hideForShot(500);
          try { return orig.apply(this, args); }
          finally { setTimeout(updateToolHidden, 80); }
        };
      }
    }
  } catch {}
  for (const type of ['keydown','keyup','keypress','pointerdown','mousedown','wheel']) {
    on(root,type,e=>{ if (e.key !== 'F8' && e.key !== 'Escape') e.stopPropagation(); });
  }

  const canSend = () => {
    try {
      const nm = window.netManager;
      return !!(nm && typeof nm.send === 'function' && nm._cnet && nm._cnet.state === 2);
    } catch { return false; }
  };

  // ============================================================
  // HỆ SỐ CHIẾN ĐẤU: tốc độ trận (gameLogic) + sát thương/phòng thủ (getAttrib)
  // ============================================================
  const ATTR_ATT = 1001;
  const DEF_ATTRS = new Set([1024, 1021, 1058, 1018, 1019, 1082]);
  const combat = { bm: null, origGameLogic: null, unitProto: null, origGetAttrib: null, origGetAttribInt: null, unitPatched: false, localRoleId: 0 };
  const scaleUnitAttrib = (unit, attrId, value) => {
    const dmg = state.dameMult, def = state.defMult;
    if (dmg === 1 && def === 1) return value;
    const rid = unit && unit.roleId;
    if (!rid) return value;
    if (!combat.localRoleId) {
      try { combat.localRoleId = window.battleMain?.mainCtr?.player?.data?.roleId || 0; } catch {}
    }
    if (!combat.localRoleId || rid !== combat.localRoleId) return value;
    if (dmg !== 1 && attrId === ATTR_ATT) return value * dmg;
    if (def !== 1 && DEF_ATTRS.has(attrId)) return value * def;
    return value;
  };
  const patchCombatSpeed = () => {
    const bm = window.battleMain;
    if (!bm || typeof bm.gameLogic !== 'function') return;
    if (combat.bm === bm) return;
    const orig = bm.gameLogic;
    combat.bm = bm;
    combat.origGameLogic = orig;
    bm.gameLogic = function (t) {
      try {
        if (this.isFastForwarding || !(t > 0)) return orig.call(this, t);
        const m = state.speedMult;
        if (!(m > 0) || m === 1) return orig.call(this, t);
        let left = t * m, guard = 0;
        while (left > 1e-5 && guard < 120) {
          const step = Math.min(t, left);
          orig.call(this, step);
          left -= step;
          guard++;
        }
        return;
      } catch { return orig.call(this, t); }
    };
  };
  const findCombatUnitProto = () => {
    try {
      const bm = window.battleMain;
      if (!bm) return null;
      const units = [
        bm.mainCtr?.player?.data,
        bm.data?.playerList?.[1]?.units?.[0],
        bm.data?.playerList?.[1]?.dummy
      ];
      for (const u of units) {
        if (u && typeof u.getAttrib === 'function') {
          const proto = Object.getPrototypeOf(u);
          if (proto && typeof proto.getAttrib === 'function') return proto;
        }
      }
    } catch {}
    return null;
  };
  const patchCombatUnit = () => {
    if (combat.unitPatched) return;
    const proto = findCombatUnitProto();
    if (!proto) return;
    if (proto.getAttrib && proto.getAttrib.__namLunMultWrapped) {
      combat.unitProto = proto;
      combat.unitPatched = true;
      return;
    }
    const origGet = proto.getAttrib;
    const origGetInt = proto.getAttribByInt;
    const wrappedGet = function (attrId) {
      const v = origGet.call(this, attrId);
      try { return scaleUnitAttrib(this, attrId, v); } catch { return v; }
    };
    wrappedGet.__namLunMultWrapped = true;
    proto.getAttrib = wrappedGet;
    if (typeof origGetInt === 'function') {
      proto.getAttribByInt = function (attrId) {
        const v = origGetInt.call(this, attrId);
        try { return Math.floor(scaleUnitAttrib(this, attrId, v)); } catch { return v; }
      };
    }
    combat.unitProto = proto;
    combat.origGetAttrib = origGet;
    combat.origGetAttribInt = origGetInt;
    combat.unitPatched = true;
  };
  const restoreCombat = () => {
    try {
      if (combat.bm && combat.origGameLogic && combat.bm.gameLogic && combat.bm.gameLogic !== combat.origGameLogic) {
        combat.bm.gameLogic = combat.origGameLogic;
      }
    } catch {}
    try {
      if (combat.unitProto && combat.unitPatched) {
        combat.unitProto.getAttrib = combat.origGetAttrib;
        if (combat.origGetAttribInt) combat.unitProto.getAttribByInt = combat.origGetAttribInt;
      }
    } catch {}
    combat.bm = null;
    combat.origGameLogic = null;
    combat.unitProto = null;
    combat.origGetAttrib = null;
    combat.origGetAttribInt = null;
    combat.unitPatched = false;
    combat.localRoleId = 0;
  };

  // ============================================================
  // TĂNG TỐC ROLL ĐÈN (MainView_BoxInfo / DrawResultView) như bản cũ
  // ============================================================
  const speedPatches = [];
  function patchLampSpeed() {
    const mi = window.ModuleInclude;
    if (!mi) return;
    for (const name of ['MainView_BoxInfo', 'DrawResultView']) {
      const cls = mi[name], proto = cls && cls.prototype;
      if (!proto || proto.__namLunSpeedPatched || typeof proto._update !== 'function') continue;
      const origUpdate = proto._update;
      const lamp = name === 'MainView_BoxInfo';
      proto._update = function(t) {
        const base = state.speedMult;
        const m = lamp ? Math.min(120, Math.max(2, base * 2)) : base;
        if (m > 0 && m !== 1) {
          let scaled = t;
          try { scaled = t * m; } catch {}
          return origUpdate.call(this, scaled);
        }
        return origUpdate.call(this, t);
      };
      let origOpen = null;
      if (lamp && typeof proto.onOpenView === 'function') {
        origOpen = proto.onOpenView;
        proto.onOpenView = function() {
          const r = origOpen.apply(this, arguments);
          try {
            const base = state.speedMult;
            const m = Math.min(120, Math.max(2, base * 2));
            if (m > 0) this.timeScale = Math.min(3, (this.timeScale || 1) * m);
          } catch {}
          return r;
        };
      }
      proto.__namLunSpeedPatched = true;
      speedPatches.push({proto, origUpdate, origOpen});
    }
  }
  function restoreLampSpeed() {
    for (const p of speedPatches) {
      try {
        p.proto._update = p.origUpdate;
        if (p.origOpen) p.proto.onOpenView = p.origOpen;
        delete p.proto.__namLunSpeedPatched;
      } catch {}
    }
    speedPatches.length = 0;
  }

  const bag = { byId: {}, counts: {}, lastReq: 0 };
  let netBound = null;
  let onGoodsInfo = null;
  let onGoodsChange = null;
  let onDrawInfoS2C = null;
  let onDrawCardS2C = null;
  let onRoleInfoS2C = null;
  let onRoleResS2C = null;
  let onCollInfoS2C = null;
  let onCollEnhanceS2C = null;
  const subscriptions = [];
  const unbindNet = () => {
    for (const [nm, name, fn] of subscriptions.splice(0)) {
      try { nm.removeEventListener(name, fn); } catch {}
    }
    netBound = null;
  };
  const listen = (name, fn) => {
    const nm = netBound;
    const handler = msg => { if (!disposed && nm === netBound && nm === window.netManager) {
        try { fn(msg); } catch (e) { report(name,e); }
      } };
    nm.addEventListener(name, handler);
    subscriptions.push([nm, name, handler]);
  };
  let onHeartBeatS2C = null;
  let onMineInfoS2C = null;
  let onMineUseS2C = null;
  let onMineRewardS2C = null;
  let onMineAutoS2C = null;
  let onSciInfoS2C = null;
  let onSciUpdateS2C = null;
  let onSciFinishS2C = null;
  let onFarmInfoS2C = null;
  let onFarmPlantS2C = null;
  let onFarmHarvestS2C = null;
  let onFarmPickS2C = null;
  let onFarmFertilizeS2C = null;
  let onDungListS2C = null;
  let onDungUpdateS2C = null;
  let onDungSweepS2C = null;
  let onDungBattleStartS2C = null;
  let onDungBattleResultS2C = null;
  let onDungResultS2C = null;
  let onRelicInfoS2C = null;
  let onRelicLevelS2C = null;
  let onRelicEquipS2C = null;
  let onRelicFindS2C = null;
  let onRefineInfoS2C = null;
  let onRefineS2C = null;
  let onRefineStageS2C = null;
  let onRefineResonateS2C = null;
  let onPathInfoS2C = null;
  let onPathEnlightenS2C = null;
  let onPathReplaceS2C = null;
  let onPathLockS2C = null;
  let onPathUsePlanS2C = null;
  let onPathAutoS2C = null;
  let onStatueInfoS2C = null;
  let onStatueLockS2C = null;
  let onFatePrayInfoS2C = null;
  let onFatePrayS2C = null;
  let onFateAutoS2C = null;
  let onFateInfoS2C = null;
  let onFateUpdateS2C = null;
  let onFatePosUpdateS2C = null;
  let onFateInlayS2C = null;
  let onFateLevelUpS2C = null;
  let onFateFusionS2C = null;
  let onFateFusionInfoS2C = null;
  let onFateFusionChooseS2C = null;
  let onFateLockS2C = null;
  let onFateResetS2C = null;
  let onEquipInfoS2C = null;
  let onEquipChangeS2C = null;
  let onEquipTabInfoS2C = null;
  let onFriendSearchS2C = null;
  let onRankDataS2C = null;
  let onRoleOthersS2C = null;
  let onRoleSpCmpS2C = null;
  // resources from role messages (gtid 1 = vàng, 2 = kim cương, 101.. = hạt giống...) + draw pool state
  const resCounts = {};
  let ownRoleId = 0;
  const drawPools = [];
  
  let drawPending = null;
  const drawBlocked = {};
  let drawCooldownUntil = 0;
  let drawLastInfoReq = 0;
  const player = {job:0, drawCursor:0};
  // Thư viện (collection): cfg_id -> { cfg_id, lv, state }
  const coll = { items: {}, pending: null, blocked: {}, lastReq: 0, lastEnhanceAt: 0, cursor: 0, ok: 0 };
  // Mỏ (home.home_mine_*)
  const mine = { blocks: {}, actives: {}, areaCfg: {}, hasActives: false, pending: null, blocked: {}, lastReq: 0, cooldownUntil: 0, baseline: 0, autoPending: null, autoBlockedUntil: 0, autoCooldownUntil: 0, infoAfterAuto: 0 };
  // Nghiên cứu (science.*)
  const sci = { trees: {}, blocked: {}, lastReq: 0, cooldownUntil: 0, serverTime: 0, serverAt: 0, speedSentKey: '', speedSentAt: 0, pending: null };
  // Trồng trọt (home.home_farm_*)
  const farm = { lands: {}, lastReq: 0, cooldownUntil: 0, pending: null, blocked: {} };
  const FARM_SEEDS = [101, 102, 103, 105, 106, 107];
  const MINE_AXE = 4001;
  const SPEED_GOODS = 1002;
  // Phó bản quét nhanh: type -> goods vé vào (ConfigGlobal.res_chapter)
  const DUNG_TICKET = { 2: 1003, 3: 1004, 9: 1011, 22: 1075, 57: 7004, 38: 1326 };
  const DUNG_TYPES = [2, 3, 9, 22, 57];
  const DUNG_NAMES = { 2: 'Tập Kích Kẻ Trộm Đèn Thần', 3: 'Khiêu Chiến Hang Rồng Băng', 9: 'Tháp Thời Gian Hỗn Loạn', 22: 'Khám Phá Thần Điện Hỏa Diệm', 57: 'Đánh Dẹp U Linh Giả Tưởng' };
  const dung = { list: {}, solo: {}, pending: null, blocked: {}, lastReq: 0, cooldownUntil: 0, lastEnterAt: 0, enterBlocked: {}, claimUntil: 0, soloReq: 0, status: '', ok: 0, fail: 0 };
  // Thủ Hộ Linh (angel.*): nâng sao tối đa cho các thẻ đang trang bị
  const guard = { cards: {}, byId: {}, equipped: [], formsLoaded: false, listReq: 0, formReq: 0, pending: null, cooldownUntil: 0, blocked: {}, ok: 0, status: '' };
  // Đeo lưng (wing.*): lông vũ, da, thiên phú, bộ sưu tập
  const wing = { loaded: false, feathers: {}, skins: {}, collections: {}, tabs: {}, curTab: 1, use: 0, lastReq: 0, pending: null, cooldownUntil: 0, blocked: {}, ok: 0, status: '' };
  let wingGlobal = null, wingGlobalTried = false, wingTalentTable = null, wingTalentIndex = null;
  // Thú cưng bay (fly.*): căn cứ bồi dưỡng, trứng, thú
  const fly = {
    pets: {}, eggs: {}, homes: {}, use: {}, usePet: {},
    loaded: { base: false, pet: false, egg: false, use: false },
    lastReq: { base: 0, pet: 0, egg: 0, use: 0 },
    pending: null, cooldownUntil: 0, status: '', done: false, found: null, hatchPending: [], hatchAt: 0, reqPetAt: 0, ok: 0,
    delPending: null, delBlocked: {}
  };
  // Tân trang thú cưỡi ở chỗ đỗ xe (car_park.car_park_car_up_c2s)
  const park = { cars: {}, loaded: false, lastReq: 0, mountReq: 0, pending: null, cooldownUntil: 0, blocked: {}, ok: 0, status: '' };
  const FATE_TOWER_TYPE = 11;
  const tower = { pending: null, blockedUntil: 0, cooldownUntil: 0, lastReq: 0, lastEnterAt: 0 };
  const MINE_TOOLS = [
    { gtid: 4003, min: 10 },
    { gtid: 4002, min: 15 },
    { gtid: 4001, min: 15 }
  ];
  // Di vật (relic.*)
  const relic = { items: {}, pending: null, blocked: {}, lastReq: 0, cooldownUntil: 0, cursor: 0 };
  // Lò Ma Pháp (equip.equip_refine_*)
  const furn = { info: null, pending: null, blockUntil: 0, lastReq: 0, cooldownUntil: 0 };
  // Con đường sinh mệnh (act2.act_path_*)
  const path = { usePlan: 1, plans: {}, unlock: {}, pending: null, cooldownUntil: 0, lastReq: 0, autoSynced: {} };
  // Cầu nguyện / Tượng (home.home_farm_statue_*)
  const pray = { info: null, pending: null, lastReq: 0, cooldownUntil: 0, opt: null, selected: 0, status: '' };
  // Phụ ma thần khí (artifact_gem.*)
  const gem = { list: {}, tabs: {}, equipped: {}, loaded: false, lastReq: 0, pending: null, cooldownUntil: 0, blocked: {}, found: {}, ok: 0, status: '', suitSig: null, suitPending: null, suitLastSent: null };
  // Thủ Hộ Linh (spirit.*): ghép, nâng sao, tái tạo
  const spirit = {
    spirits: {}, tabs: {}, curTab: 0, loaded: false, reshapeTimes: 0, resetTimes: 0,
    pending: null, cooldownUntil: 0, lastReq: 0, status: '', prepId: 0,
    goodsBlocked: {}, buyLast: null
  };
  const FLY_PET_MAX = 999;
  const GEM_MAX = 500;
  const shopBuy = { pending: null };
  const goodsBuy = { pending: null };
  // Võ Hồn (fate.*): cầu nguyện + phân tách + nâng cấp/chế
  const fate = { prayPoint: 0, isAuto: 0, dimType: 1, known: false, pending: null, lastReq: 0, cooldownUntil: 0, autoSig: '', items: {}, pos: {}, infoLoaded: false, infoReq: 0, levelPending: null, levelCooldown: 0, levelBlocked: {}, fusionPending: null, fusionCooldown: 0, fusionBlocked: {}, fusionChoice: null };
  // Tự mặc đồ (equip.*)
  const equip = { items: {}, tab: 1, pending: null, lastReq: 0, cooldownUntil: 0, blk: {}, cond: null, condAt: 0, lamp: { lastOpenAt: 0, lastTry: 0, tries: 0 } };
  const PATH_REFRESH_GOODS = 1324, PATH_REFRESH_COST = 10, PATH_LOCK_GOODS = 1325, PATH_LOCK_COST = 20;

  const serverNow = () => {
    if (!sci.serverTime) return Math.floor(Date.now() / 1000);
    return sci.serverTime + (Date.now() - sci.serverAt) / 1000;
  };

  // Túi đồ: cập nhật tổng theo gtid tăng dần (O(1) mỗi lần đổi, getCount O(1))
  const updateBag = (list) => {
    if (!Array.isArray(list)) return;
    for (let i = 0; i < list.length; i++) {
      const g = list[i];
      if (!g || g.goods_id == null || !Number.isFinite(Number(g.num))) continue;
      const id = g.goods_id;
      const prev = bag.byId[id];
      if (prev) {
        const c = bag.counts[prev.gtid] || 0;
        bag.counts[prev.gtid] = Math.max(0, c - prev.num);
      }
      if (g.num <= 0) {
        delete bag.byId[id];
      } else {
        bag.byId[id] = { gtid: g.goods_gtid, num: Number(g.num) };
        bag.counts[g.goods_gtid] = (bag.counts[g.goods_gtid] || 0) + Number(g.num);
      }
    }
  };

  const upsertPool = (pool) => {
    if (Array.isArray(pool)) { for (const row of pool) upsertPool(row); return; }
    if (!pool || pool.pool_id == null) return;
    const i = drawPools.findIndex((p) => p && p.pool_id === pool.pool_id);
    if (i === -1) drawPools.push(pool);
    else drawPools[i] = pool;
  };

  const getCount = (gtid) => {
    if (gtid < 1000) return resCounts[gtid] || 0;
    const n = bag.counts[gtid];
    if (n != null) return n;
    return resCounts[gtid] || 0;
  };

  const bindNet = () => {
    const nm = window.netManager;
    if (!nm || typeof nm.addEventListener !== 'function') return false;
    if (netBound === nm) return true;
    unbindNet();
    netBound = nm;
    onGoodsInfo = msg => {
      if (!Array.isArray(msg?.goods_list)) return;
      bag.byId = {}; bag.counts = {};
      updateBag(msg.goods_list);
    };
    onGoodsChange = (msg) => { try { updateBag(msg && msg.goods_list); } catch {} };
    onDrawInfoS2C = (msg) => {
      try {
        if (msg && Array.isArray(msg.pool_list)) {
          drawPools.length = 0;
          for (const p of msg.pool_list) upsertPool(p);
        }
      } catch {}
    };
    onDrawCardS2C = (msg) => {
      try {
        if (msg && msg.pool_list) upsertPool(msg.pool_list);
        if (drawPending) {
          closeResult('DrawResultView','autoDraw');
          const rewards = msg && msg.reward_list;
          if (!Array.isArray(rewards) || !rewards.length) drawBlocked[drawPending.key] = Date.now() + 60000;
          else delete drawBlocked[drawPending.key];
          drawPending = null;
        }
      } catch {}
    };
    onRoleInfoS2C = msg => roleInfo(msg?.role_info?.info_list?.kv);
    onRoleResS2C = (msg) => {
      try {
        const list = (msg && msg.change_info) || [];
        for (const it of list) {
          if (!it) continue;
          resCounts[it.gtid] = Number(it.num) || 0;
        }
      } catch {}
    };
    onCollInfoS2C = (msg) => {
      try {
        const types = msg && msg.type_list;
        if (!Array.isArray(types)) return;
        coll.items = {};
        for (const t of types) {
          if (!t || !Array.isArray(t.collection_list)) continue;
          for (const c of t.collection_list) {
            if (!c || c.cfg_id == null) continue;
            coll.items[c.cfg_id] = { cfg_id: c.cfg_id, lv: Number(c.lv) || 0, state: Number(c.state) || 0 };
          }
        }
      } catch {}
    };
    onCollEnhanceS2C = (msg) => {
      try {
        const c = msg && msg.collection;
        if (!c || c.cfg_id == null) return;
        const next = { cfg_id: c.cfg_id, lv: Number(c.lv) || 0, state: Number(c.state) || 0 };
        coll.items[c.cfg_id] = next;
        if (coll.pending && coll.pending.cfg_id === c.cfg_id) {
          if (next.lv > coll.pending.lv) {
            coll.ok++;
            delete coll.blocked[c.cfg_id];
          } else {
            coll.blocked[c.cfg_id] = Date.now() + 45000;
          }
          coll.pending = null;
        }
      } catch {}
    };
    onHeartBeatS2C = (msg) => {
      try {
        const t = Number(msg && msg.svr_time);
        if (t > 0) { sci.serverTime = t; sci.serverAt = Date.now(); }
      } catch {}
    };
    // ----- Mỏ -----
    const setBlock = (b) => {
      if (!b || b.id == null) return;
      const prev = mine.blocks[b.id] || {};
      mine.blocks[b.id] = {
        id: b.id,
        count: b.count != null ? Number(b.count) || 0 : prev.count,
        is_reward: b.is_reward != null ? Number(b.is_reward) || 0 : prev.is_reward
      };
    };
    const setActives = (list) => {
      if (!Array.isArray(list)) return;
      mine.actives = {};
      for (const id of list) mine.actives[id] = true;
      mine.hasActives = list.length > 0;
    };
    const setAreaCfg = (list) => {
      if (!Array.isArray(list)) return;
      if (!mine.areaCfg) mine.areaCfg = {};
      for (const it of list) if (it && it.k != null) mine.areaCfg[it.k] = it.v;
    };
    onMineInfoS2C = (msg) => {
      try {
        if (!msg) return;
        if (msg.baseline != null) mine.baseline = Number(msg.baseline) || 0;
        setActives(msg.actives);
        setAreaCfg(msg.area_info);
        if (Array.isArray(msg.blocks)) {
          mine.blocks = {};
          for (const b of msg.blocks) setBlock(b);
        }
      } catch {}
    };
    onMineUseS2C = (msg) => {
      try {
        if (!msg) return;
        if (msg.baseline != null) mine.baseline = Number(msg.baseline) || 0;
        if (Array.isArray(msg.actives)) {
          for (const id of msg.actives) mine.actives[id] = true;
          if (Object.keys(mine.actives).length) mine.hasActives = true;
        }
        setAreaCfg(msg.area_info);
        if (Array.isArray(msg.blocks)) for (const b of msg.blocks) setBlock(b);
        if (mine.pending) mine.pending = null;
      } catch {}
    };
    onMineRewardS2C = (msg) => {
      try {
        if (msg && msg.blocks) setBlock(msg.blocks);
        if (mine.pending && mine.pending.type === 'reward') mine.pending = null;
      } catch {}
    };
    onMineAutoS2C = (msg) => {
      try {
        if (msg && msg.add_baseline != null) mine.baseline = (Number(mine.baseline) || 0) + (Number(msg.add_baseline) || 0);
        if (mine.autoPending) mine.autoPending = null;
        mine.autoCooldownUntil = Date.now() + 1400;
        mine.infoAfterAuto = Date.now() + 900;
      } catch {}
    };
    // ----- Nghiên cứu -----
    const applySciTree = (t) => {
      if (!t || t.type == null) return;
      const cur = sci.trees[t.type] || { doing: 0, etime: 0, items: {} };
      if (t.doing != null) cur.doing = Number(t.doing) || 0;
      if (t.etime != null) cur.etime = Number(t.etime) || 0;
      if (!cur.items) cur.items = {};
      if (Array.isArray(t.science_list)) {
        for (const s of t.science_list) {
          if (s && s.science_id != null) cur.items[s.science_id] = { science_lv: Number(s.science_lv) || 0 };
        }
      }
      sci.trees[t.type] = cur;
    };
    onSciInfoS2C = (msg) => {
      try {
        const arr = msg && msg.science_info;
        if (Array.isArray(arr)) {
          sci.trees = {};
          for (const t of arr) applySciTree(t);
        }
      } catch {}
    };
    onSciUpdateS2C = (msg) => {
      try {
        const arr = msg && msg.update_list;
        if (Array.isArray(arr)) for (const t of arr) applySciTree(t);
      } catch {}
    };
    onSciFinishS2C = (msg) => {
      try {
        const id = Number(msg && msg.science_id) || 0;
        if (!id) return;
        for (const k in sci.trees) {
          const tr = sci.trees[k];
          if (tr && tr.doing === id) {
            tr.doing = 0; tr.etime = 0;
            if (tr.requested?.id === id) {
              tr.items[id] = {science_lv:Math.max(tr.items[id]?.science_lv || 0, tr.requested.lv)};
              tr.requested = null;
              levels.ok++;
            }
          }
        }
        if (sci.pending?.sid === id) sci.pending = null;
        delete sci.blocked[id];
      } catch {}
    };
    // ----- Trồng trọt (dùng lại logic bản cũ) -----
    const setLand = (l) => {
      if (l && l.id != null) farm.lands[l.id] = l;
    };
    onFarmInfoS2C = (msg) => {
      try {
        if (!msg) return;
        if (msg.role_id && (!ownRoleId || Number(msg.role_id) !== ownRoleId)) return; // vườn người khác
        if (Array.isArray(msg.land_list)) {
          farm.lands = {};
          for (const l of msg.land_list) setLand(l);
        }
      } catch {}
    };
    onFarmPlantS2C = (msg) => { try { if (!msg) return; if (msg.code) { farm.cooldownUntil = Date.now() + 2500; return; } if (msg.new_land) setLand(msg.new_land); } catch {} };
    onFarmHarvestS2C = (msg) => { try { if (!msg) return; if (msg.code) { farm.cooldownUntil = Date.now() + 2500; return; } if (msg.new_land) setLand(msg.new_land); } catch {} };
    onFarmPickS2C = (msg) => { try { if (!msg) return; if (msg.code) { farm.cooldownUntil = Date.now() + 2500; return; } if (msg.new_land) setLand(msg.new_land); } catch {} };
    onFarmFertilizeS2C = (msg) => {
      try {
        if (!msg) return;
        if (farm.pending) { if (msg.code) farm.blocked[farm.pending.land_id] = Date.now() + 4000; farm.pending = null; }
        if (msg.code) { farm.cooldownUntil = Date.now() + 1500; return; }
        if (msg.new_land) setLand(msg.new_land);
      } catch {}
    };
    // ----- Phó bản (vào trận, không quét) -----
    const setDungeon = (d) => {
      if (!d || d.type == null) return;
      const prev = dung.list[d.type] || {};
      dung.list[d.type] = {
        type: d.type,
        max_level: d.max_level != null ? Number(d.max_level) || 0 : prev.max_level,
        cur_level: d.cur_level != null ? Number(d.cur_level) || 0 : prev.cur_level,
        ext: d.ext || prev.ext || []
      };
    };
    onDungListS2C = (msg) => {
      try {
        const arr = msg && msg.dungeon_list;
        if (!Array.isArray(arr)) return;
        for (const d of arr) setDungeon(d);
      } catch {}
    };
    onDungUpdateS2C = (msg) => { try { if (msg && msg.dungeon) setDungeon(msg.dungeon); } catch {} };
    onDungSweepS2C = (msg) => {
      try {
        const wasSweep = !!(dung.pending && dung.pending.sweep);
        const sweepLevel = dung.pending?.level || 0;
        if (wasSweep) {
          dung.pending = null;
        } else if (dung.pending) {
          if (!msg || msg.dungeon_id == null || Number(msg.dungeon_id) === dung.pending.dungeon_id) {
            dung.pending = null;
          }
        }
        if (wasSweep) {
          const now = Date.now();
          dung.claimUntil = now + 1500;
          dung.cooldownUntil = now + 900;
          dung.status = `Đã càn quét Thần Điện Hỏa Diệm${sweepLevel ? ' · tầng ' + sweepLevel : ''}`;
        } else dung.cooldownUntil = Date.now() + 350;
      } catch {}
    };
    const handleDungBattleStartS2C = (msg) => {
      try {
        if (!msg || msg.type == null) return;
        const type = Number(msg.type);
        const now = Date.now();
        if (type === FATE_TOWER_TYPE) {
          tower.pending = null;
          if (Number(msg.code) !== 0) tower.blockedUntil = now + 180000;
          else tower.cooldownUntil = now + 1200;
          return;
        }
        if (DUNG_TYPES.includes(type)) {
          if (Number(msg.code) !== 0) {
            dung.blocked[type] = now + 15000;
            dung.pending = null;
            dung.status = `Không vào được ${DUNG_NAMES[type] || ('phó bản ' + type)}`;
          } else {
            dung.pending = null;
            dung.status = `Đang vào trận ${DUNG_NAMES[type] || ('phó bản ' + type)}...`;
          }
          dung.cooldownUntil = now + 1000;
        }
      } catch {}
    };
    const handleDungBattleEndedS2C = (msg) => {
      try {
        if (!msg || msg.type == null) return;
        const type = Number(msg.type);
        const now = Date.now();
        const lose = Number(msg.result) !== 0;
        if (type === FATE_TOWER_TYPE) {
          tower.pending = null;
          if (lose) tower.blockedUntil = now + 180000;
          else { tower.cooldownUntil = now + 1500; tower.lastReq = 0; }
          return;
        }
        if (DUNG_TYPES.includes(type)) {
          dung.pending = null;
          dung.claimUntil = now + 8000;
          dung.lastReq = 0;
          if (lose) {
            dung.blocked[type] = now + 12000;
            dung.fail = (dung.fail || 0) + 1;
            dung.status = `Thua ${DUNG_NAMES[type] || ('phó bản ' + type)}, thử lại sau`;
          } else {
            delete dung.blocked[type];
            dung.ok = (dung.ok || 0) + 1;
            dung.fail = 0;
            dung.cooldownUntil = now + 900;
            dung.status = `Đã thắng ${DUNG_NAMES[type] || ('phó bản ' + type)}, nhận thưởng`;
          }
        }
      } catch {}
    };
    onDungBattleStartS2C = handleDungBattleStartS2C;
    onDungBattleResultS2C = handleDungBattleEndedS2C;
    onDungResultS2C = handleDungBattleEndedS2C;

    // ----- Di vật -----
    const setRelic = (r) => {
      if (!r || r.id == null) return;
      relic.sorted = null;
      const prev = relic.items[r.id] || {};
      relic.items[r.id] = {
        id: r.id,
        cfg_id: r.cfg_id != null ? r.cfg_id : prev.cfg_id,
        lv: r.lv != null ? Number(r.lv) || 0 : (prev.lv || 0),
        location: r.location != null ? Number(r.location) || 0 : (prev.location || 0)
      };
    };
    function confirmRelic() {
      if (relic.pending && relic.items[relic.pending.id]?.lv > relic.pending.lv) {
        levels.ok++;
        relic.pending = null;
        relic.cooldownUntil = Date.now()+250;
      }
    }
    onRelicInfoS2C = (msg) => {
      try {
        const arr = msg && msg.relic_list;
        if (Array.isArray(arr)) { relic.sorted = null; relic.items = {}; for (const r of arr) setRelic(r); }
        confirmRelic();
      } catch {}
    };
    onRelicLevelS2C = (msg) => {
      try {
        if (msg && msg.relic) setRelic(msg.relic);
        confirmRelic();
      } catch {}
    };
    onRelicEquipS2C = (msg) => { try { if (msg && Array.isArray(msg.change_list)) for (const r of msg.change_list) setRelic(r); } catch {} };
    onRelicFindS2C = (msg) => { try { if (msg && msg.relic) setRelic(msg.relic); } catch {} };
    // ----- Lò Ma Pháp -----
    const updFurn = (msg) => {
      if (!msg) return;
      const cur = furn.info || { stage: 0, resonate: 0, levels: [] };
      if (msg.stage != null) cur.stage = Number(msg.stage) || 0;
      if (msg.resonate != null) cur.resonate = Number(msg.resonate) || 0;
      if (Array.isArray(msg.levels)) cur.levels = msg.levels.map((x) => ({ k: x.k, v: Number(x.v) || 0 }));
      furn.info = cur;
      if (furn.pending && (cur.stage > furn.pending.stage || cur.resonate > furn.pending.resonate ||
          cur.levels.reduce((sum,x)=>sum+x.v,0) > furn.pending.total)) {
        levels.ok++;
        furn.pending = null;
      }
    };
    onRefineInfoS2C = (msg) => { try { updFurn(msg); furn.cooldownUntil = Date.now() + 200; } catch {} };
    onRefineS2C = (msg) => { try { updFurn(msg); furn.cooldownUntil = Date.now() + 250; } catch {} };
    onRefineStageS2C = (msg) => { try { updFurn(msg); furn.cooldownUntil = Date.now() + 300; } catch {} };
    onRefineResonateS2C = (msg) => { try { updFurn(msg); furn.cooldownUntil = Date.now() + 250; } catch {} };
    // ----- Con đường sinh mệnh -----
    const applyPathInfo = (pi) => {
      if (!pi || pi.tab_id == null || pi.path_id == null || pi.id == null) return;
      const plans = path.plans;
      const tab = plans[pi.tab_id] || (plans[pi.tab_id] = {});
      const prev = tab[pi.path_id] || { nodes: {} };
      const nodes = {};
      if (Array.isArray(pi.node_list)) {
        for (const n of pi.node_list) {
          if (!n || n.slot_id == null) continue;
          nodes[n.slot_id] = {
            slot_id: n.slot_id,
            is_lock: Number(n.is_lock) || 0,
            entry_id: Number(n.entry_id) || 0,
            entry_val: Number(n.entry_attr_value) || 0,
            new_entry_id: Number(n.new_entry_id) || 0,
            new_val: Number(n.new_entry_attr_value) || 0
          };
        }
      }
      tab[pi.path_id] = {
        id: pi.id, tab_id: pi.tab_id, path_id: pi.path_id,
        nodes: Object.keys(nodes).length ? nodes : prev.nodes,
        auto: Array.isArray(pi.auto_interception)
          ? pi.auto_interception.map(x => ({ k: Number(x?.k) || 0, v: Number(x?.v) || 0 }))
          : (prev.auto || [])
      };
    };
    const applyPathUnlock = (list) => {
      if (!Array.isArray(list)) return;
      for (const tree of list) {
        if (!tree || !Array.isArray(tree.path_unlock_list)) continue;
        for (const pu of tree.path_unlock_list) {
          if (!pu || pu.path_id == null) continue;
          if (!path.unlock[pu.path_id]) path.unlock[pu.path_id] = { node_list: [], enlighten_times: 0 };
          if (Array.isArray(pu.node_list)) path.unlock[pu.path_id].node_list = pu.node_list.map(Number);
          if (pu.enlighten_times != null) path.unlock[pu.path_id].enlighten_times = Number(pu.enlighten_times) || 0;
        }
      }
    };
    onPathInfoS2C = (msg) => {
      try {
        if (!msg) return;
        if (msg.use_plan != null) path.usePlan = Number(msg.use_plan) || 1;
        if (Array.isArray(msg.path_list)) {
          path.plans = {};
          for (const pi of msg.path_list) applyPathInfo(pi);
        }
        applyPathUnlock(msg.unlock_path_list);
        path.pending = null;
      } catch {}
    };
    onPathEnlightenS2C = (msg) => { try { if (msg) { applyPathUnlock(msg.unlock_path_list); if (msg.path_info) applyPathInfo(msg.path_info); } path.pending = null; path.cooldownUntil = Date.now() + 250; } catch {} };
    onPathReplaceS2C = (msg) => { try { if (msg && msg.path_info) applyPathInfo(msg.path_info); path.pending = null; path.cooldownUntil = Date.now() + 250; } catch {} };
    onPathLockS2C = (msg) => { try { if (msg && msg.path_info) applyPathInfo(msg.path_info); path.pending = null; path.cooldownUntil = Date.now() + 180; } catch {} };
    onPathUsePlanS2C = (msg) => { try { if (msg && msg.id != null) path.usePlan = Number(msg.id) || path.usePlan; } catch {} };
    onPathAutoS2C = (msg) => {
      try {
        if (msg && msg.path_info) applyPathInfo(msg.path_info);
        const p = path.pending;
        if (p && p.type === 'auto' && p.trunkId != null && p.sig) path.autoSynced[p.trunkId] = p.sig;
        path.pending = null;
        path.cooldownUntil = Date.now() + 150;
      } catch {}
    };
    // ----- Cầu nguyện (Tượng) -----
    onStatueInfoS2C = (msg) => {
      try {
        if (msg && Array.isArray(msg.tab_list)) {
          pray.info = msg;
          if (msg.show_tab != null) pray.selected = Number(msg.show_tab) || pray.selected;
          pray.pending = null;
          pray.cooldownUntil = Date.now() + 120;
        }
      } catch {}
    };
    onStatueLockS2C = (msg) => {
      try {
        const a = msg && msg.attr;
        const tab = Number(msg?.tab ?? pray.pending?.tab ?? pray.info?.show_tab ?? pray.info?.tab ?? 1);
        if (a && pray.info && Array.isArray(pray.info.tab_list)) {
          for (const t of pray.info.tab_list) {
            if (!t || Number(t.tab) !== tab || !Array.isArray(t.attr_list)) continue;
            for (let i = 0; i < t.attr_list.length; i++) {
              const e = t.attr_list[i];
              if (e && e.pos === a.pos) t.attr_list[i] = { ...e, ...a };
            }
          }
        }
        const p = pray.pending;
        const target = p && p.type === 'lock' ? Number(p.target) : 1;
        if (p?.type === 'lock' && p.tab === tab && p.pos === a?.pos && Number(a.is_lock) === target) {
          pray.pending = null;
          pray.cooldownUntil = Date.now() + 80;
        }
      } catch {}
    };

    // ----- Võ Hồn (fate pray) -----
    const applyFateLottery = (msg) => {
      if (!msg) return;
      if (msg.pray_point != null) fate.prayPoint = Number(msg.pray_point) || 0;
      if (msg.is_auto_dismantle != null) fate.isAuto = Number(msg.is_auto_dismantle) ? 1 : 0;
      if (msg.dismantle_type != null) fate.dimType = Number(msg.dismantle_type) || 1;
      fate.known = true;
    };
    onFatePrayInfoS2C = (msg) => { try { applyFateLottery(msg); } catch {} };
    onFatePrayS2C = (msg) => { try { applyFateLottery(msg); if (fate.pending?.type === 'pray') { closeResult('FateWishGetView','autoFate'); fate.pending = null; fate.cooldownUntil = Date.now() + 350; } } catch {} };
    onFateAutoS2C = (msg) => { try { applyFateLottery(msg); if (fate.pending?.type === 'auto') { fate.pending = null; fate.autoSig = ''; fate.cooldownUntil = Date.now() + 400; } } catch {} };

    // ----- Võ Hồn: danh sách, vị trí, nâng cấp, chế -----
    const fateLvCfg = (cfgId, lv) => {
      try { return window.configFate_level?.getDataByKeys?.('fate_id', Number(cfgId), 'level', Number(lv)); } catch { return null; }
    };
    const setFateItem = (row) => {
      if (!row || row.id == null) return;
      const prev = fate.items[row.id] || {};
      const cfgId = Number(row.cfg_id ?? prev.cfg_id) || 0;
      const lv = row.lv != null ? Number(row.lv) || 0 : (prev.lv || 1);
      let cfg = null;
      try { cfg = window.configFate?.getDataByKey?.(cfgId) || null; } catch {}
      fate.items[row.id] = {
        id: row.id,
        cfg_id: cfgId,
        lv,
        cfg,
        lv_cfg: fateLvCfg(cfgId, lv),
        skill: row.skill !== undefined ? row.skill : (prev.skill ?? null),
        is_red: row.is_red != null ? (Number(row.is_red) ? 1 : 0) : (prev.is_red || 0),
        is_lock: row.is_lock != null ? (Number(row.is_lock) ? 1 : 0) : (prev.is_lock || 0)
      };
    };
    const applyFateList = (rows, full) => {
      if (!Array.isArray(rows)) return;
      if (full) fate.items = {};
      for (const row of rows) setFateItem(row);
      fate.infoLoaded = true;
    };
    const applyFatePos = (rows) => {
      if (!Array.isArray(rows)) return;
      const pos = {};
      for (const row of rows) if (row && row.pos_id != null) pos[row.pos_id] = { pos_id: row.pos_id, state: Number(row.state) || 0, id: Number(row.id) || 0 };
      fate.pos = pos;
    };
    onFateInfoS2C = (msg) => {
      try {
        if (!msg) return;
        applyFatePos(msg.fate_pos_list);
        applyFateList(msg.fate_list, true);
      } catch {}
    };
    onFateUpdateS2C = (msg) => {
      try {
        if (!msg) return;
        if (Number(msg.type) === 1) {
          for (const row of (msg.fate_list || [])) {
            const id = row && typeof row === 'object' ? row.id : row;
            if (id != null) delete fate.items[id];
          }
        } else {
          applyFateList(msg.fate_list, false);
          if (fate.fusionPending?.type === 'convert' && Array.isArray(msg.fate_list) && msg.fate_list.length) {
            fate.fusionPending = null;
            fate.fusionCooldown = Date.now() + 300;
          }
        }
      } catch {}
    };
    onFatePosUpdateS2C = (msg) => { try { if (msg) applyFatePos(msg.fate_pos_list); } catch {} };
    onFateInlayS2C = (msg) => {
      try {
        const p = msg && msg.fate_pos;
        if (p && p.pos_id != null) fate.pos[p.pos_id] = { pos_id: p.pos_id, state: Number(p.state) || 0, id: Number(p.id) || 0 };
      } catch {}
    };
    onFateLevelUpS2C = (msg) => {
      try {
        if (msg && msg.fate) setFateItem(msg.fate);
        if (fate.levelPending) { fate.levelPending = null; fate.levelCooldown = Date.now() + 180; }
      } catch {}
    };
    onFateFusionS2C = (msg) => {
      try {
        if (!msg) return;
        if (msg.new_fate) setFateItem(msg.new_fate);
        for (const id of (msg.id_list || [])) delete fate.items[id];
        fate.fusionPending = null; fate.fusionChoice = null;
        fate.fusionCooldown = Date.now() + 350;
        closeResult('FateMergeGetView','autoFateFusion');
      } catch {}
    };
    onFateFusionInfoS2C = (msg) => {
      try {
        if (!msg) return;
        for (const id of (msg.id_list || [])) delete fate.items[id];
        if (Number(msg.type) === 1 && msg.old_fate && msg.new_fate) {
          fate.fusionChoice = { old_fate: msg.old_fate, new_fate: msg.new_fate };
        } else if (msg.new_fate) {
          setFateItem(msg.new_fate);
        }
      } catch {}
    };
    onFateFusionChooseS2C = (msg) => {
      try {
        if (msg && msg.new_fate) setFateItem(msg.new_fate);
        for (const id of (msg.id_list || [])) delete fate.items[id];
        fate.fusionChoice = null; fate.fusionPending = null;
        fate.fusionCooldown = Date.now() + 350;
        closeResult('FateMergeGetView','autoFateFusion');
      } catch {}
    };
    onFateLockS2C = (msg) => { try { if (msg && msg.fate) setFateItem(msg.fate); } catch {} };
    onFateResetS2C = (msg) => { try { if (msg && msg.fate) setFateItem(msg.fate); } catch {} };
    // ----- Tự mặc đồ (equip) -----
    const setEquipItem = (e) => {
      equip.sorted = null;
      if (!e || e.equip_id == null || (e.config_id == null && !equip.items[e.equip_id])) return;
      const prev = equip.items[e.equip_id] || {};
      equip.items[e.equip_id] = {
        equip_id: e.equip_id,
        config_id: e.config_id ?? prev.config_id,
        location: e.location != null ? Number(e.location) || 0 : (prev.location || 0),
        tab: Number(e.tab ?? e.tab_id ?? (e.location > 0 && equip.pending?.id == e.equip_id ? equip.pending.tab : prev.tab) ?? 0),
        equip_lv: e.equip_lv != null ? Number(e.equip_lv) || 0 : (prev.equip_lv || 0),
        base: Array.isArray(e.base_attr) ? e.base_attr.map((x) => ({ k: Number(x.k), v: Number(x.v) })) : (prev.base || []),
        rand: Array.isArray(e.rand_attr) ? e.rand_attr.map((x) => ({ k: Number(x.k), v: Number(x.v) })) : (prev.rand || [])
      };
    };
    onEquipInfoS2C = msg => {
      if (!Array.isArray(msg?.equip_list)) return;
      equip.items = {};
      equip.sorted = null;
      for (const row of msg.equip_list) setEquipItem(row);
      equip.loaded = true;
      confirmWear();
    };
    onEquipChangeS2C = msg => {
      if (!Array.isArray(msg?.change_list)) return;
      for (const row of msg.change_list) {
        if (row?.equip_id == null) continue;
        if (+msg.type === 3) {
          delete equip.items[row.equip_id];
          delete equip.blk[row.equip_id];
          if (equip.pending?.id == row.equip_id) equip.pending = null;
        }
        else setEquipItem(row);
      }
      equip.sorted = null;
      confirmWear();
    };
    onEquipTabInfoS2C = msg => {
      if (+msg?.tab > 0) {
        equip.tab = +msg.tab;
        equip.sorted = null;
        equip.tabReady = true;
      }
    };
    try {
      bindActions();
      listen('goods.goods_info_s2c', onGoodsInfo);
      listen('goods.goods_change_s2c', onGoodsChange);
      listen('draw.draw_info_s2c', onDrawInfoS2C);
      listen('draw.draw_card_s2c', onDrawCardS2C);
      listen('role.role_info_s2c', onRoleInfoS2C);
      listen('role.role_resource_change_s2c', onRoleResS2C);
      listen('collection.collection_info_s2c', onCollInfoS2C);
      listen('collection.collection_enhance_s2c', onCollEnhanceS2C);
      // A general error does not identify which pending action failed.
      listen('login.heart_beat_s2c', onHeartBeatS2C);
      listen('home.home_mine_info_s2c', onMineInfoS2C);
      listen('home.home_mine_use_goods_s2c', onMineUseS2C);
      listen('home.home_mine_get_reward_s2c', onMineRewardS2C);
      listen('home.home_mine_auto_use_goods_s2c', onMineAutoS2C);
      listen('science.science_info_s2c', onSciInfoS2C);
      listen('science.science_update_s2c', onSciUpdateS2C);
      listen('science.science_finish_s2c', onSciFinishS2C);
      listen('home.home_farm_info_s2c', onFarmInfoS2C);
      listen('home.home_farm_plant_s2c', onFarmPlantS2C);
      listen('home.home_farm_harvest_s2c', onFarmHarvestS2C);
      listen('home.home_farm_pick_s2c', onFarmPickS2C);
      listen('home.home_farm_fertilize_s2c', onFarmFertilizeS2C);
      listen('dungeon.dungeon_list_s2c', onDungListS2C);
      listen('dungeon.dungeon_update_s2c', onDungUpdateS2C);
      listen('dungeon.dungeon_sweep_s2c', onDungSweepS2C);
      listen('dungeon.dungeon_battle_start_s2c', onDungBattleStartS2C);
      listen('dungeon.dungeon_battle_result_s2c', onDungBattleResultS2C);
      listen('dungeon.dungeon_result_s2c', onDungResultS2C);
      listen('dungeon.dungeon_league_hard_info_s2c', msg => { try { if (msg) Object.assign(dung.solo, msg); } catch {} });
      listen('dungeon.dungeon_league_hard_buff_s2c', msg => { try { if (msg) Object.assign(dung.solo, msg); } catch {} });
      // Thủ Hộ Linh: danh sách thẻ, đội hình đang dùng, nâng sao
      const mergeAngelCard = (row) => {
        if (!row) return null;
        const id = Number(row.id ?? row.config_id) || 0;
        const cfg = Number(row.config_id ?? row.id) || 0;
        if (!cfg) return null;
        const prev = guard.cards[cfg] || guard.byId[id] || { cfg, id: id || cfg, star: 0 };
        const card = {
          cfg,
          id: id || prev.id || cfg,
          star: row.star != null ? Number(row.star) || 0 : prev.star
        };
        guard.cards[cfg] = card;
        if (card.id) guard.byId[card.id] = card;
        return card;
      };
      listen('angel.angel_list_s2c', msg => {
        try {
          if (!Array.isArray(msg?.angel_list)) return;
          guard.cards = {};
          guard.byId = {};
          for (const row of msg.angel_list) mergeAngelCard(row);
          const p = guard.pending;
          if (p) {
            const card = guard.cards[p.cfg];
            if (card && card.star > p.star) {
              guard.ok++;
              delete guard.blocked[p.cfg];
              guard.pending = null;
              guard.cooldownUntil = Date.now() + 260;
              guard.status = `Đã nâng sao ${card.star}`;
            }
          }
        } catch {}
      });
      listen('angel.angel_list_update_s2c', msg => {
        try {
          if (Array.isArray(msg?.update_list)) for (const row of msg.update_list) mergeAngelCard(row);
          const p = guard.pending;
          if (p) {
            const card = guard.cards[p.cfg];
            if (card && card.star > p.star) {
              guard.ok++;
              delete guard.blocked[p.cfg];
              guard.pending = null;
              guard.cooldownUntil = Date.now() + 260;
              guard.status = `Đã nâng sao ${card.star}`;
            }
          }
        } catch {}
      });
      listen('angel.angel_star_array_s2c', msg => {
        try {
          if (!msg) return;
          const tab = Number(msg.tab) || 0;
          const list = Array.isArray(msg.tab_list) ? msg.tab_list : [];
          const cur = list.find(t => t && Number(t.tab) === tab) || list[0];
          const pos = cur && Array.isArray(cur.pos_list) ? cur.pos_list : [];
          guard.equipped = [...new Set(pos.map(x => Number(x && (x.v ?? x.k)) || 0).filter(Boolean))];
          guard.formsLoaded = true;
        } catch {}
      });
      listen('angel.angel_upgrade_star_s2c', msg => {
        try {
          const row = msg && (msg.angel || msg.card || msg);
          if (row && row.config_id != null) mergeAngelCard(row);
          const p = guard.pending;
          if (p) {
            const card = guard.cards[p.cfg];
            if (row && row.star != null && card) {
              const same = row.config_id != null
                ? Number(row.config_id) === p.cfg
                : (Number(row.id) === p.cfg || Number(row.id) === Number(p.id));
              if (same) card.star = Math.max(card.star, Number(row.star) || 0);
            }
            if (card && card.star > p.star) {
              guard.ok++;
              delete guard.blocked[p.cfg];
              guard.pending = null;
              guard.cooldownUntil = Date.now() + 260;
              guard.status = `Đã nâng sao ${card.star}`;
            }
          }
        } catch {}
      });
      // Đeo lưng (wing.*)
      listen('wing.wing_info_s2c', msg => {
        try {
          if (!msg) return;
          wing.use = Number(msg.use) || 0;
          wing.feathers = {};
          for (const row of (msg.feather_list || [])) if (row && row.cfg_id != null) wing.feathers[Number(row.cfg_id)] = { cfg_id: Number(row.cfg_id), level: Number(row.level) || 0, exp: Number(row.exp) || 0 };
          wing.curTab = Number(msg.tab) || 1;
          wing.tabs = {};
          for (const t of (msg.tab_list || [])) {
            if (!t || t.tab == null) continue;
            const dict = {};
            for (const grp of (t.talent_type_list || [])) for (const item of (grp?.talent_list || [])) if (item && item.k != null) dict[Number(item.k)] = Number(item.v) || 0;
            wing.tabs[Number(t.tab)] = { tab: Number(t.tab), name: t.name || '', count: Number(t.count) || 0, talents: dict };
          }
          wing.skins = {};
          for (const row of (msg.skin_list || [])) if (row && row.k != null) wing.skins[Number(row.k)] = Number(row.v) || 0;
          wing.collections = {};
          for (const id of (msg.collection_list || [])) wing.collections[Number(id)] = true;
          wing.loaded = true;
          wing.pending = null;
        } catch {}
      });
      listen('wing.wing_feather_level_up_s2c', msg => {
        try {
          const f = msg?.feather;
          const p = wing.pending;
          if (f && f.cfg_id != null) {
            wing.feathers[Number(f.cfg_id)] = { cfg_id: Number(f.cfg_id), level: Number(f.level) || 0, exp: Number(f.exp) || 0 };
            wing.ok++; wing.cooldownUntil = Date.now() + 160;
          } else if (p && p.type === 'feather') {
            wing.blocked['f' + p.id] = Date.now() + 15000; wing.cooldownUntil = Date.now() + 600;
          }
          wing.pending = null;
        } catch {}
      });
      listen('wing.wing_skin_level_up_s2c', msg => {
        try {
          const s = msg?.skin, p = wing.pending;
          if (s && s.k != null) {
            wing.skins[Number(s.k)] = Number(s.v) || 0;
            wing.ok++; wing.cooldownUntil = Date.now() + 160;
          } else if (p && p.type === 'skin') {
            wing.blocked['s' + p.id] = Date.now() + 15000; wing.cooldownUntil = Date.now() + 600;
          }
          wing.pending = null;
        } catch {}
      });
      listen('wing.wing_collection_active_s2c', msg => {
        try { if (msg?.cfg_id != null) wing.collections[Number(msg.cfg_id)] = true; wing.ok++; wing.pending = null; wing.cooldownUntil = Date.now() + 200; } catch {}
      });
      listen('wing.wing_talent_lev_up_s2c', msg => {
        try {
          const p = wing.pending;
          if (msg && msg.tab != null && msg.talent && msg.talent.k != null) {
            const tab = Number(msg.tab) || wing.curTab;
            if (!wing.tabs[tab]) wing.tabs[tab] = { tab, name: '', count: 0, talents: {} };
            if (msg.count != null) wing.tabs[tab].count = Number(msg.count) || 0;
            wing.tabs[tab].talents[Number(msg.talent.k)] = Number(msg.talent.v) || 0;
            wing.ok++; wing.cooldownUntil = Date.now() + 140;
          } else if (p && p.type === 'talent') {
            wing.blocked['t' + p.id] = Date.now() + 15000; wing.cooldownUntil = Date.now() + 600;
          }
          wing.pending = null;
        } catch {}
      });
      listen('wing.wing_talent_one_click_lev_up_s2c', msg => {
        try {
          const tab = Number(msg?.tab) || wing.curTab;
          if (!wing.tabs[tab]) wing.tabs[tab] = { tab, name: '', count: 0, talents: {} };
          if (msg?.count != null) wing.tabs[tab].count = Number(msg.count) || 0;
          for (const t of (msg?.talent || [])) if (t && t.k != null) wing.tabs[tab].talents[Number(t.k)] = Number(t.v) || 0;
          wing.ok++; wing.pending = null; wing.cooldownUntil = Date.now() + 140;
        } catch {}
      });
      // Thú cưng bay (fly.*)
      listen('fly.fly_pet_info_s2c', msg => {
        try {
          if (Array.isArray(msg?.pets)) for (const p of msg.pets) if (p && p.id != null) fly.pets[p.id] = p;
          fly.loaded.pet = true;
        } catch {}
      });
      listen('fly.fly_egg_info_s2c', msg => {
        try {
          if (Array.isArray(msg?.eggs)) {
            fly.eggs = {};
            for (const e of msg.eggs) if (e && e.id != null) fly.eggs[e.id] = e;
          }
          fly.loaded.egg = true;
        } catch {}
      });
      listen('fly.fly_egg_update_s2c', msg => {
        try { if (Array.isArray(msg?.eggs)) for (const e of msg.eggs) if (e && e.id != null) fly.eggs[e.id] = e; } catch {}
      });
      listen('fly.fly_hybrid_base_info_s2c', msg => {
        try {
          if (Array.isArray(msg?.base_list)) {
            fly.homes = {};
            for (const h of msg.base_list) if (h && h.id != null) fly.homes[h.id] = h;
          }
          if (msg?.use_list) {
            fly.use = {};
            const list = Array.isArray(msg.use_list) ? msg.use_list : Object.values(msg.use_list);
            for (const u of list) if (u && u.id != null) fly.use[u.id] = u;
          }
          fly.loaded.base = true;
        } catch {}
      });
      listen('fly.fly_hybrid_shelves_info_s2c', msg => {
        try {
          if (Array.isArray(msg?.shelves_list)) {
            fly.usePet = {};
            for (const s of msg.shelves_list) {
              const id = s?.info?.id ?? s?.info?.info?.id;
              if (id != null) fly.usePet[id] = s;
            }
          }
          fly.loaded.use = true;
        } catch {}
      });
      listen('fly.fly_hybrid_get_s2c', msg => {
        try {
          if (msg?.base_info && msg.base_info.id != null) fly.homes[msg.base_info.id] = msg.base_info;
          if (Array.isArray(msg?.egg)) for (const e of msg.egg) if (e && e.id != null) fly.eggs[e.id] = e;
          fly.pending = null; fly.ok++; fly.cooldownUntil = Date.now() + 300;
          fly.lastReq.egg = 0; fly.lastReq.base = 0;
          fly.status = 'Đã lấy trứng';
        } catch {}
      });
      listen('fly.fly_hybrid_start_s2c', msg => {
        try { fly.pending = null; fly.cooldownUntil = Date.now() + 1500; fly.lastReq.base = 0; fly.status = 'Đã bắt đầu bồi dưỡng'; } catch {}
      });
      listen('fly.fly_egg_incubate_s2c', msg => {
        try {
          if (!msg || Number(msg.error_code) !== 0) { fly.pending = null; fly.cooldownUntil = Date.now() + 800; return; }
          const ids = Array.isArray(msg.id) ? msg.id : (msg.id != null ? [msg.id] : []);
          for (const id of ids) delete fly.eggs[id];
          for (const id of (msg.pet_ids || [])) if (id != null && !fly.hatchPending.includes(id)) fly.hatchPending.push(id);
          fly.hatchAt = Date.now();
          fly.reqPetAt = Date.now() + 200; fly.lastReq.pet = 0;
          fly.pending = null; fly.cooldownUntil = Date.now() + 250;
        } catch {}
      });
      listen('fly.fly_pet_resolve_s2c', msg => {
        try {
          if (Number(msg?.error_code) === 0 && Array.isArray(msg?.id)) {
            for (const id of msg.id) delete fly.pets[id];
            fly.delPending = null;
            fly.cooldownUntil = Date.now() + 250;
          } else {
            fly.delPending = null;
            fly.cooldownUntil = Date.now() + 500;
          }
        } catch {}
      });
      // Thủ Hộ Linh (spirit.*)
      const applySpiritList = (list, replace = false) => {
        if (!Array.isArray(list)) return false;
        if (replace) spirit.spirits = {};
        let any = false;
        for (const s of list) {
          if (!s || s.id == null) continue;
          any = true;
          spirit.spirits[s.id] = {
            id: Number(s.id), config_id: Number(s.config_id) || 0, level: Number(s.level) || 1,
            is_lock: Number(s.is_lock) || 0, pos_list: Array.isArray(s.pos_list) ? s.pos_list.map(p => ({ ...p })) : []
          };
        }
        return any;
      };
      listen('spirit.spirit_info_s2c', msg => {
        try {
          if (!msg) return;
          applySpiritList(msg.spirit_list, true);
          spirit.tabs = {};
          for (const t of (msg.tab_list || [])) if (t && t.tab != null) spirit.tabs[Number(t.tab)] = { tab: Number(t.tab), name: t.name || '', spirit_id: Number(t.spirit_id) || 0 };
          spirit.curTab = Number(msg.tab) || 0;
          spirit.reshapeTimes = Number(msg.reshape_times) || 0;
          spirit.resetTimes = Number(msg.reset_times) || 0;
          spirit.loaded = true;
          spirit.pending = null;
          spirit.waitInfoUntil = 0;
          spirit.cooldownUntil = Date.now() + 100;
        } catch {}
      });
      listen('spirit.spirit_add_s2c', msg => {
        try {
          const any = applySpiritList(msg?.spirit_list, false);
          if (any) {
            spirit.loaded = true;
            spirit.pending = null;
            spirit.cooldownUntil = Date.now() + 150;
          } else if (spirit.pending) spirit.pending.softAt = Date.now();
        } catch {}
      });
      listen('spirit.spirit_update_s2c', msg => {
        try {
          const any = applySpiritList(msg?.spirit_list, false);
          if (any) {
            spirit.pending = null;
            spirit.cooldownUntil = Date.now() + 140;
          } else if (spirit.pending) spirit.pending.softAt = Date.now();
        } catch {}
      });
      listen('spirit.spirit_del_s2c', msg => {
        try {
          const ids = Array.isArray(msg?.id_list) ? msg.id_list : (Array.isArray(msg?.ids) ? msg.ids : []);
          let any = false;
          for (const id of ids) { if (spirit.spirits[id]) { delete spirit.spirits[id]; any = true; } }
          if (spirit.pending && spirit.pending.type === 'del') {
            spirit.pending = null;
            if (!any) spirit.delBlockedUntil = Date.now() + 30000;
            spirit.cooldownUntil = Date.now() + 280;
          }
        } catch {}
      });
      listen('spirit.spirit_active_s2c', msg => {
        try {
          const any = applySpiritList(msg?.spirit_list, false);
          if (any) {
            spirit.pending = null;
            spirit.cooldownUntil = Date.now() + 160;
          } else if (spirit.pending) spirit.pending.softAt = Date.now();
        } catch {}
      });
      listen('spirit.spirit_draw_s2c', msg => {
        try {
          applySpiritList(msg?.spirit_list, false);
          spirit.pending = null;
          spirit.lastReq = 0;
          spirit.cooldownUntil = Date.now() + 320;
        } catch {}
      });
      listen('spirit.spirit_craft_s2c', msg => {
        try {
          const any = applySpiritList(msg?.spirit_list, false);
          if (any) {
            spirit.pending = null;
            spirit.cooldownUntil = Date.now() + 160;
          } else if (spirit.pending) spirit.pending.softAt = Date.now();
        } catch {}
      });
      listen('spirit.spirit_level_s2c', msg => {
        try {
          const any = applySpiritList(msg?.spirit_list || (msg?.spirit ? [msg.spirit] : []), false);
          if (any) {
            spirit.pending = null;
            spirit.cooldownUntil = Date.now() + 150;
          } else if (spirit.pending) spirit.pending.softAt = Date.now();
        } catch {}
      });
      listen('spirit.spirit_reshape_s2c', msg => {
        try {
          if (!msg) return;
          if (msg.reshape_times != null) spirit.reshapeTimes = Number(msg.reshape_times) || 0;
          let applied = false;
          if (msg.spirit) applied = applySpiritList([msg.spirit], false) || applied;
          if (Array.isArray(msg.spirit_list)) applied = applySpiritList(msg.spirit_list, false) || applied;
          if (applied) {
            spirit.pending = null;
            spirit.cooldownUntil = Date.now() + 160;
          } else if (spirit.pending && spirit.pending.type === 'reshape') {
            spirit.pending.softAt = Date.now();
          }
        } catch {}
      });
      listen('spirit.spirit_reshape_replace_s2c', msg => {
        try {
          let applied = false;
          if (msg) {
            if (msg.spirit) applied = applySpiritList([msg.spirit], false) || applied;
            if (Array.isArray(msg.spirit_list)) applied = applySpiritList(msg.spirit_list, false) || applied;
          }
          if (applied) {
            spirit.pending = null;
            spirit.cooldownUntil = Date.now() + 170;
          } else if (spirit.pending) spirit.pending.softAt = Date.now();
        } catch {}
      });
      listen('spirit.spirit_lock_s2c', msg => {
        try { if (msg?.spirit) applySpiritList([msg.spirit], false); } catch {}
      });
      listen('shop.shop_buy_s2c', msg => {
        try {
          if (spirit.pending && spirit.pending.type === 'buy') {
            const gid = Number(spirit.pending.gid) || 0;
            spirit.buyLast = { gid, at: Date.now() };
            spirit.pending = null;
            spirit.lastReq = 0;
            spirit.cooldownUntil = Date.now() + 400;
          }
          if (shopBuy.pending) {
            const p = shopBuy.pending;
            if (!msg || msg.shop_id == null || Number(msg.shop_id) === p.id) {
              const note = $('shopBuyNote');
              if (note) text(note, `Server phản hồi mua #${p.id} x${p.num} thành công.`);
              shopBuy.pending = null;
            }
          }
        } catch {}
      });
      listen('goods.goods_buy_s2c', msg => {
        try {
          if (!goodsBuy.pending) return;
          const p = goodsBuy.pending;
          const note = $('goodsBuyNote');
          if (note) text(note, `Server phản hồi goods #${p.id} x${p.num}${msg?.goods_id != null ? ' · goods_id ' + msg.goods_id : ''}.`);
          goodsBuy.pending = null;
        } catch {}
      });
      listen('artifact_gem.artifact_gem_choose_suit_s2c', msg => {
        try {
          if (!Array.isArray(msg?.suit_list)) return;
          gem.suitSig = gemSuitSig(msg.suit_list);
          gem.suitPending = null;
        } catch {}
      });
      listen('car_park.car_park_car_info_s2c', msg => {
        try {
          if (!Array.isArray(msg?.car_list)) return;
          park.cars = {};
          for (const c of msg.car_list) {
            if (!c || c.mount_id == null) continue;
            park.cars[Number(c.mount_id)] = {
              mount_id: Number(c.mount_id),
              car_lev: Number(c.car_lev) || 0,
              car_exp: Number(c.car_exp) || 0
            };
          }
          park.loaded = true;
          park.pending = null;
        } catch {}
      });
      listen('car_park.car_park_car_up_s2c', msg => {
        try {
          const c = msg?.update_car;
          const p = park.pending;
          if (c && c.mount_id != null) {
            park.cars[Number(c.mount_id)] = {
              mount_id: Number(c.mount_id),
              car_lev: Number(c.car_lev) || 0,
              car_exp: Number(c.car_exp) || 0
            };
            park.ok++;
            park.cooldownUntil = Date.now() + 160;
          } else if (p && p.id != null) {
            park.blocked[p.id] = Date.now() + 10000;
            park.cooldownUntil = Date.now() + 600;
          }
          park.pending = null;
        } catch {}
      });
      // Phụ ma thần khí (artifact_gem.*)
      const normGem = (g) => {
        if (!g || g.id == null) return null;
        const attrs = (arr) => Array.isArray(arr) ? arr.filter(x => x && x.k != null).map(x => ({ k: Number(x.k), v: Number(x.v) || 0 })) : [];
        return {
          id: Number(g.id), quality: Number(g.quality) || 0, lv: Number(g.lv) || 1, exp: Number(g.exp) || 0,
          suit: Number(g.suit) || 0, is_lock: Number(g.is_lock) || 0, pos: Number(g.pos) || 0,
          base_attr: attrs(g.base_attr), rand_attr: attrs(g.rand_attr)
        };
      };
      const rebuildGemEquipped = () => {
        gem.equipped = {};
        for (const tab in gem.tabs) {
          const pos = gem.tabs[tab] || {};
          for (const k in pos) { const id = Number(pos[k]); if (id > 0) gem.equipped[id] = true; }
        }
      };
      listen('artifact_gem.artifact_gem_info_s2c', msg => {
        try {
          if (!msg) return;
          gem.tabs = {};
          const list = Array.isArray(msg.tab_list) ? msg.tab_list : (msg.tab_list && typeof msg.tab_list === 'object' ? Object.values(msg.tab_list) : []);
          for (const t of list) {
            if (!t || t.tab == null) continue;
            const pos = {};
            for (const p of (t.pos_list || [])) if (p && p.k != null) pos[Number(p.k)] = Number(p.v) || 0;
            gem.tabs[Number(t.tab)] = pos;
          }
          rebuildGemEquipped();
          gem.list = {};
          for (const g of (msg.gem_list || [])) { const ng = normGem(g); if (ng) gem.list[ng.id] = ng; }
          gem.loaded = true;
          gem.pending = null;
          gem.cooldownUntil = Date.now() + 150;
        } catch {}
      });
      listen('artifact_gem.artifact_gem_add_s2c', msg => {
        try {
          if (Array.isArray(msg?.gem_list)) for (const g of msg.gem_list) { const ng = normGem(g); if (ng) gem.list[ng.id] = ng; }
          gem.loaded = true;
        } catch {}
      });
      listen('artifact_gem.artifact_gem_split_s2c', msg => {
        try {
          for (const id of (msg?.cost_list || [])) delete gem.list[Number(id)];
          gem.pending = null; gem.ok++; gem.cooldownUntil = Date.now() + 160;
        } catch {}
      });
      listen('artifact_gem.artifact_gem_lock_s2c', msg => {
        try { const ng = normGem(msg?.gem); if (ng) gem.list[ng.id] = ng; } catch {}
      });
      listen('artifact_gem.artifact_gem_up_s2c', msg => {
        try {
          const ng = normGem(msg?.gem_info);
          if (ng) gem.list[ng.id] = ng;
          for (const id of (msg?.cost_list || [])) delete gem.list[Number(id)];
          gem.pending = null; gem.cooldownUntil = Date.now() + 150;
        } catch {}
      });
      listen('artifact_gem.artifact_gem_sub_s2c', msg => {
        try { const ng = normGem(msg?.gem_info); if (ng) gem.list[ng.id] = ng; } catch {}
      });
      listen('artifact_gem.artifact_gem_wear_s2c', msg => {
        try {
          if (!msg || msg.tab == null || msg.pos_id == null) return;
          const tab = Number(msg.tab);
          gem.tabs[tab] ||= {};
          gem.tabs[tab][Number(msg.pos_id)] = Number(msg.gem_id) || 0;
          rebuildGemEquipped();
        } catch {}
      });
      onFriendSearchS2C = msg => { if (!lookup.active || lookup.stage !== 'search') return; try { lookupHandleSearch(msg); } catch (e) { report('Tra cứu', e); } };
      onRankDataS2C = msg => { try { lookupHandleRank(msg); } catch (e) { report('Tra cứu', e); } };
      onRoleOthersS2C = msg => { try { lookupHandleOther(msg); } catch (e) { report('Tra cứu', e); } };
      onRoleSpCmpS2C = msg => { try { lookupHandleCmp(msg); } catch (e) { report('Tra cứu', e); } };
      listen('relic.relic_info_s2c', onRelicInfoS2C);
      listen('relic.relic_level_up_s2c', onRelicLevelS2C);
      listen('relic.relic_equip_s2c', onRelicEquipS2C);
      listen('relic.relic_find_s2c', onRelicFindS2C);
      listen('equip.equip_refine_info_s2c', onRefineInfoS2C);
      listen('equip.equip_refine_s2c', onRefineS2C);
      listen('equip.equip_refine_stage_s2c', onRefineStageS2C);
      listen('equip.equip_refine_resonate_s2c', onRefineResonateS2C);
      listen('act2.act_path_info_s2c', onPathInfoS2C);
      listen('act2.act_path_enlighten_s2c', onPathEnlightenS2C);
      listen('act2.act_path_replace_s2c', onPathReplaceS2C);
      listen('act2.act_path_lock_s2c', onPathLockS2C);
      listen('act2.act_path_use_plan_s2c', onPathUsePlanS2C);
      listen('act2.act_path_auto_interception_s2c', onPathAutoS2C);
      listen('home.home_farm_statue_info_s2c', onStatueInfoS2C);
      listen('home.home_farm_statue_attr_lock_s2c', onStatueLockS2C);
      listen('fate.fate_pray_info_s2c', onFatePrayInfoS2C);
      listen('fate.fate_pray_s2c', onFatePrayS2C);
      listen('fate.fate_pray_set_auto_s2c', onFateAutoS2C);
      listen('fate.fate_info_s2c', onFateInfoS2C);
      listen('fate.fate_update_s2c', onFateUpdateS2C);
      listen('fate.fate_pos_update_s2c', onFatePosUpdateS2C);
      listen('fate.fate_inlay_s2c', onFateInlayS2C);
      listen('fate.fate_level_up_s2c', onFateLevelUpS2C);
      listen('fate.fate_fusion_s2c', onFateFusionS2C);
      listen('fate.fate_fusion_info_s2c', onFateFusionInfoS2C);
      listen('fate.fate_fusion_choose_s2c', onFateFusionChooseS2C);
      listen('fate.fate_lock_s2c', onFateLockS2C);
      listen('fate.fate_reset_s2c', onFateResetS2C);
      listen('equip.equip_info_s2c', onEquipInfoS2C);
      listen('equip.equip_change_s2c', onEquipChangeS2C);
      listen('equip.equip_tab_info_s2c', onEquipTabInfoS2C);
      listen('friend.friend_search_s2c', onFriendSearchS2C);
      listen('rank.rank_data_list_s2c', onRankDataS2C);
      listen('role.role_others_s2c', onRoleOthersS2C);
      listen('role.role_sp_cmp_s2c', onRoleSpCmpS2C);
    } catch (err) {
      unbindNet();
      report('Kết nối', err);
      return false;
    }
    return true;
  };

  const requestBag = () => {
    try {
      if (!canSend() || Date.now() - bag.lastReq < 1000) return;
      bag.lastReq = Date.now();
      window.netManager.send('goods.goods_info_c2s', {});
    } catch {}
  };
  // ============================================================
  // AUTO SUMMON (draw.draw_card_c2s) via pool config + resources
  // ============================================================
  const autoDrawTick = () => {
    if (!enabled('autoDraw') || !canSend()) return;
    const nm = window.netManager;
    const now = Date.now();
    if (now < drawCooldownUntil) return;
    if (drawPending) {
      if (now - drawPending.at < 3000) return;
      drawPending = null;
      drawPools.length = 0;
    }
    if (!drawPools.length) {
      if (now - drawLastInfoReq > 2000) {
        drawLastInfoReq = now;
        try { nm.send('draw.draw_info_c2s', {}); } catch {}
      }
      if (now - bag.lastReq > 4000) requestBag();
      return;
    }
    if (now - bag.lastReq > 4000) requestBag();
    const table = window.configCard_pool_type;
    if (!table || typeof table.getDataByKey !== 'function') return;
    for (let offset=0; offset<drawPools.length; offset++) {
      const index = (player.drawCursor + offset) % drawPools.length;
      const p = drawPools[index];
      if (!p || p.pool_id == null) continue;
      const pid = Number(p.pool_id);
      if (!(pid === 1 && state.autoDrawSkill || pid === 2 && state.autoDrawPet)) continue;
      let cfg = null;
      try { cfg = table.getDataByKey(p.pool_id); } catch {}
      const treasures = cfg && cfg.treasure;
      if (!Array.isArray(treasures)) continue;
      const lv = Number(p.pool_lv) || 0;
      let best = null;
      for (const t of treasures) {
        if (!t) continue;
        const num = Number(t[0]) || 0;
        const cost = t[1];
        const reqLv = Number(t[2]) || 0;
        if (!(num > 0) || !Array.isArray(cost) || cost.length < 2) continue;
        if (lv < reqLv) continue;
        const key = p.pool_id + '_' + num;
        if (drawBlocked[key] && drawBlocked[key] > now) continue;
        if (!afford([cost])) continue;
        if (!best || num > best.num) best = { num, key };
      }
      if (best) {
        player.drawCursor = index+1;
        drawPending = { key: best.key, pool_id: p.pool_id, num: best.num, at: now };
        drawCooldownUntil = now + 450;
        try { nm.send('draw.draw_card_c2s', { pool_id: p.pool_id, num: best.num }); }
        catch { drawPending = null; }
        return;
      }
    }
    if (now - drawLastInfoReq > 2500) {
      drawLastInfoReq = now;
      try { nm.send('draw.draw_info_c2s', {}); } catch {}
    }
  };

  // ============================================================
  // Resources, equipment and upgrades are scoped to the current character.
  function roleInfo(rows) {
    if (!Array.isArray(rows)) return;
    const id = rows.find(x=>+x.k===1003)?.v;
    if (id && String(id) !== String(ownRoleId)) {
      if (ownRoleId) resetData();
      ownRoleId = String(id);
      equip.cond = null;
    }
    for (const {k,v} of rows) {
      if (+k === 1008) player.job = +v;
      if (k < 1000 && Number.isFinite(+v)) resCounts[k] = +v;
    }
  }
  function ensureRole(now) {
    if (!ownRoleId && now - (player.lastReq || 0) > 30000) {
      player.lastReq = now;
      window.netManager.send('role.role_info_c2s',{});
    }
  }
  function afford(cost, times=1) {
    if (!Array.isArray(cost) || !cost.length) return false;
    const totals = {};
    for (const row of cost) {
      if (!Array.isArray(row)) return false;
      const id = +row[0], n = +row[1];
      if (!Number.isInteger(id) || id <= 0 || id === 2 || id === 999 || !Number.isFinite(n) || n < 0) return false;
      totals[id] = (totals[id] || 0) + n*times;
      if (!(getCount(id) >= totals[id])) return false;
    }
    return true;
  }
  const newLevel = () => ({items:{},pending:null,lastReq:0,next:0,blocked:{}});
  const levels = {skill:newLevel(),pet:newLevel(),lamp:newLevel(),mount:newLevel(),artifact:newLevel(),title:newLevel(),ok:0};
  levels.stower = {...newLevel(), level:0, exp:0, loaded:false};
  levels.badge = {...newLevel(), map:{}, loaded:false};
  levels.mountTalent = {...newLevel(), info:null, loaded:false};
  levels.petTalent = {...newLevel(), pets:{}, loaded:false, maxByTable:null};
  const freshRewards = () => ({tasks:{},taskReq:0,points:0,boxes:{},days:[],day:0,cards:[],achievement:null,mail:null});
  const rewards = freshRewards();
  const claim = {};
  function resetClaims() {
    Object.assign(claim,{pending:{},blocked:{},last:{},next:0,ok:0});
  }
  resetClaims();
  function confirmClaim(key,ok) {
    if (!claim.pending[key]) return;
    delete claim.pending[key];
    if (ok) claim.ok++;
    else claim.blocked[key] = Date.now()+15000;
  }
  function updateTasks(rows,full) {
    if (!Array.isArray(rows)) return;
    if (full) rewards.tasks = {};
    for (const row of rows) {
      if (!(row?.type > 0 && row.task_id > 0)) continue;
      const key = `${row.type}:${row.task_id}`;
      rewards.tasks[key] = +row.state;
      if (+row.state === 3) confirmClaim(key,true);
    }
  }
  function requestTasks(now) {
    if (now - rewards.taskReq < 30000) return;
    rewards.taskReq = now;
    try { window.netManager?.send?.('task.task_all_c2s',{}); }
    catch { rewards.taskReq = 0; }
  }
  function bindActions() {
    listen('role.role_info_change_s2c',m=>roleInfo(m.change_list?.kv));
    listen('equip.equip_box_open_s2c',m=>{ equip.lamp.lastOpenAt = Date.now(); openedGear([m.equip_id]); });
    listen('equip.equip_box_open_all_s2c',m=>{ equip.lamp.lastOpenAt = Date.now(); openedGear(m.equip_ids); });
    // Tháp Sao
    listen('home.home_star_tower_info_s2c',m=>{
      const l=levels.stower;
      l.level = Number(m?.level)||0;
      l.exp = Number(m?.exp)||0;
      l.loaded = true;
      if (l.pending) {
        if (l.level > l.pending.lv) upgraded(l);
        else { l.pending=null; l.next=Date.now()+300; }
      }
    });
    // Huy hiệu
    listen('badge_dungeon.badge_info_s2c',m=>{
      const l=levels.badge, map={};
      for (const row of (m?.level_list||[])) if (row && row.type != null) map[Number(row.type)] = Number(row.level)||1;
      l.map=map; l.loaded=true;
      if (l.pending) {
        const nv = map[l.pending.id]||0;
        if (nv > l.pending.lv) upgraded(l);
        else { l.pending=null; l.next=Date.now()+300; }
      }
    });
    listen('badge_dungeon.badge_level_s2c',m=>{
      const l=levels.badge, b=m?.badge;
      if (!b || b.type == null) return;
      const type=Number(b.type);
      l.map=l.map||{};
      const old=Number(l.map[type])||0;
      l.map[type]=Math.max(old,Number(b.level)||0);
      l.loaded=true;
      if (l.pending && l.pending.id===type) {
        if (l.map[type] > l.pending.lv) { upgraded(l); closeResult('BadgeUpgradeSuccessView','autoBadge'); }
        else { l.pending=null; l.next=Date.now()+300; }
      }
    });
    // Talent thú cưỡi
    listen('mount.mount_info_s2c',m=>{
      const l=levels.mountTalent;
      l.info=m; l.loaded=true;
      if (l.pending) { l.pending=null; l.next=Date.now()+300; }
    });
    listen('mount.mount_talent_up_s2c',m=>{
      const l=levels.mountTalent;
      if (!m) return;
      if (Number(m.is_succ) === 0) {
        const info=l.info||{};
        const list=Array.isArray(info.talent_list)?info.talent_list:[];
        const tid=Number(m.talent_id), tlv=Number(m.talent_lev)||0;
        const row=list.find(x=>Number(x?.k)===tid);
        if (row) row.v=tlv; else list.push({k:tid,v:tlv});
        info.talent_list=list; l.info=info; l.loaded=true;
        if (l.pending) upgraded(l);
        closeResult('EnableResultView','autoMountTalent');
      } else if (l.pending) {
        l.blocked[l.pending.id]=Date.now()+5000;
        l.pending=null; l.next=Date.now()+600;
      }
    });
    listen('home.home_farm_statue_tab_use_s2c',m=>{ if (pray.info && +m.tab > 0) pray.info.tab = +m.tab; });
    listen('task.task_all_s2c',m=>updateTasks(m.task_list,true));
    listen('task.task_update_s2c',m=>updateTasks(m.task_list,false));
    listen('task.task_commit_s2c',m=>{
      const key = `${m.type}:${m.task_id}`;
      rewards.tasks[key] = 3;
      confirmClaim(key,true);
    });
    listen('task.task_daily_point_s2c',m=>{
      rewards.points = +m.daily_point;
      rewards.boxes = Object.fromEntries((m.box_list || []).map(x=>[x.k,+x.v]));
    });
    listen('task.task_req_daily_box_s2c',m=>{
      for (const id of m.box_list || []) rewards.boxes[id] = 2;
      confirmClaim('boxes',m.box_list?.length);
    });
    listen('mail.mail_list_s2c',m=>{rewards.mail = m.mail_list?.some(x=>+x.is_attach === 1);});
    listen('mail.mail_new_s2c',m=>{if (+m.mail_info?.is_attach === 1) rewards.mail = true;});
    listen('mail.mail_claim_s2c',m=>{
      rewards.mail = false;
      confirmClaim('mail',m.claim_list?.length || m.goods_list?.length);
    });
    listen('mail.mail_expired_reward_s2c',m=>confirmClaim('expired',m.reward_list?.length));
    listen('privilege.privilege_card_info_s2c',m=>{
      rewards.cards = (m.card_info || []).filter(c=>c.id>0 && ![5,6].includes(+c.id) && +c.status===0).map(c=>+c.id);
    });
    listen('privilege.privilege_card_get_all_s2c',m=>{
      const ids = (m.id || []).map(Number);
      rewards.cards = rewards.cards.filter(id=>!ids.includes(id));
      confirmClaim('cards',ids.length);
    });
    listen('role.role_seven_login_info_s2c',m=>{rewards.day = +m.day; rewards.days = (m.get_day || []).map(Number);});
    listen('role.role_seven_login_reward_s2c',m=>{
      if (!Array.isArray(m.get_day)) return;
      rewards.days = m.get_day.map(Number);
      for (const day of rewards.days) confirmClaim('day'+day,true);
    });
    listen('task.task_achievement_s2c',m=>{
      rewards.achievement = m;
      if (m.get_id > 0) confirmClaim('achievement'+m.get_id,true);
    });
    listen('skill.skill_system_info_s2c',m=>cards('skill',m.skills,true));
    listen('skill.skill_system_update_s2c',m=>cards('skill',m.skills,false));
    listen('pet.pet_list_s2c',m=>cards('pet',m.pet_list,true));
    listen('pet.pet_update_s2c',m=>cards('pet',m.pet_list,false));
    listen('pet.pet_unlock_s2c',m=>cards('pet',[{pet_id:m.pet_id,level:1}],false));
    // Thiên phú đồng hành: lưu full pet rows + proficiency
    const applyPetTalentRows = (rows, full) => {
      const l = levels.petTalent;
      if (!Array.isArray(rows) || !rows.length) return;
      if (full) l.pets = {};
      for (const row of rows) {
        if (!row || row.pet_id == null) continue;
        if (row.proficiency || full) l.pets[row.pet_id] = row;
        else if (l.pets[row.pet_id]) l.pets[row.pet_id] = {...l.pets[row.pet_id], ...row};
        else l.pets[row.pet_id] = row;
        l.loaded = true;
      }
      const p = l.pending;
      if (p) {
        const pet = l.pets[p.petId];
        const prof = Array.isArray(pet?.proficiency) ? pet.proficiency.find(x=>Number(x.worker_type)===p.workType) : null;
        if (prof && (Number(prof.proficiency_lv) > p.lv || Number(prof.proficiency_exp) > p.exp)) {
          l.pending = null; l.waitAt = 0; l.next = Date.now()+180; levels.ok++;
        }
      } else if (l.waitAt) l.waitAt = 0;
    };
    listen('pet.pet_list_s2c',m=>applyPetTalentRows(m.pet_list,true));
    listen('pet.pet_update_s2c',m=>applyPetTalentRows(m.pet_list,false));
    listen('pet.pet_work_data_update_s2c',m=>applyPetTalentRows(m.pet_list,false));
    listen('worker_base.worker_base_add_proficiency_exp_s2c',m=>{
      const l = levels.petTalent;
      if (!l.pending) return;
      if (m?.pet_id == null || Number(m.pet_id) === Number(l.pending.petId)) {
        l.pending = null; l.waitAt = Date.now()+1500; l.next = Date.now()+250; l.lastReq = 0; levels.ok++;
      }
    });
    listen('equip.equip_box_info_s2c',m=>{
      if (!(m.lv > 0 && m.exp >= 0)) return;
      const l = levels.lamp;
      l.info = m;
      if (l.pending && (+m.lv > l.pending.lv || +m.exp > l.pending.exp || +m.etime > 0)) upgraded(l);
    });
    for (const kind of ['mount','artifact']) {
      listen(`${kind}.${kind}_info_s2c`,m=>{
        const l = levels[kind];
        l.info = m;
        if (l.pending && +m.level > l.pending.lv) upgraded(l);
      });
      listen(`${kind}.${kind}_levup_s2c`,()=>{levels[kind].lastReq = 0;});
    }
    for (const event of ['info','level_up']) listen(`adventure_title.adventure_title_${event}_s2c`,m=>{
      const l = levels.title;
      l.info = m;
      if (l.pending && +m.level > l.pending.lv) upgraded(l);
    });
  }
  function autoClaimTick() {
    const now = Date.now(), nm = window.netManager;
    claim.next = now + 180;
    for (const [key,at] of Object.entries(claim.pending)) if (now-at > 5000) confirmClaim(key,false);
    function take(key,name,data={}) {
      if (claim.pending[key] || claim.blocked[key] > now) return false;
      claim.pending[key] = now;
      nm.send(name,data);
      return true;
    }
    if ((rewards.mail === true || rewards.mail == null && !claim.last.mail) && take('mail','mail.mail_claim_c2s',{mail_id:0,type:0})) {
      claim.last.mail = now;
      return;
    }
    for (const [key,value] of Object.entries(rewards.tasks)) {
      if (value !== 2) continue;
      const [type,task_id] = key.split(':').map(Number);
      if (take(key,'task.task_commit_c2s',{type,task_id})) return;
    }
    const boxes = window.configDaily_task_reward?.getDatas?.();
    if (boxes?.some(b=>rewards.points>=b.point && rewards.boxes[b.box_id]===1) && take('boxes','task.task_req_daily_box_c2s')) return;
    if (rewards.cards.length && take('cards','privilege.privilege_card_get_all_c2s')) return;
    const a = rewards.achievement;
    if (a?.now_id && a.now_id != a.get_id && +a.progress >= window.configAchievement_total?.getDataByKey(a.now_id)?.number &&
        take('achievement'+a.now_id,'task.task_achievement_reward_c2s')) return;
    if (rewards.day > rewards.days.length) {
      let day = 1;
      for (const d of rewards.days.slice().sort((a,b)=>a-b)) if (d === day) day++;
      if (day <= rewards.day && take('day'+day,'role.role_seven_login_reward_c2s',{day})) return;
    }
    if (now - rewards.taskReq >= 30000) return requestTasks(now);
    for (const [name,period,data] of [
      ['task.task_daily_point_c2s',30000], ['privilege.privilege_card_info_c2s',60000],
      ['role.role_seven_login_info_c2s',120000], ['task.task_achievement_c2s',30000],
      ['mail.mail_list_c2s',60000,{mail_id:0}], ['mail.mail_expired_reward_c2s',120000]
    ]) {
      if (now - (claim.last[name] || 0) < period) continue;
      claim.last[name] = now;
      if (name.includes('expired')) take('expired',name); else nm.send(name,data || {});
      return;
    }
    claim.next = now + 650;
  }
  function upgraded(l) {
    l.pending = null;
    l.next = Date.now()+350;
    levels.ok++;
  }
  function cards(kind,rows,full) {
    if (!Array.isArray(rows)) return;
    const l = levels[kind];
    if (full) l.items = {};
    for (const row of rows) {
      const id = +(kind==='skill' ? row.skill_id : row.pet_id), lv = +(kind==='skill' ? row.skill_lv : row.level);
      if (!(id>0 && Number.isInteger(lv))) continue;
      if (lv>0) l.items[id] = lv; else delete l.items[id];
      const p = l.pending;
      const match = p && (p.ids ? p.ids.includes(id) : p.id === id);
      const before = p && p.levels ? p.levels[id] : p?.lv;
      if (match && before != null && lv > before) {
        upgraded(l);
        if (kind==='skill') closeResult('SkillUpgradeFinishView','autoSkills');
        else closeResult('PetUpgradeFinishView','autoPets');
      }
    }
  }
  function refresh(l,event,now) {
    if (now - l.lastReq < 30000) return;
    l.lastReq = now;
    try { window.netManager?.send?.(event,{}); }
    catch { l.lastReq = 0; }
  }
  const cardEvents = {skill:'skill.skill_system_info_c2s',pet:'pet.pet_list_c2s'};
  function ready(l,event,now) {
    l.next = now+450;
    if (l.pending && now - l.pending.at >= 5000) {
      l.blocked[l.pending.id] = now+30000;
      if (l.info) l.info = null;
      else l.items = {};
      l.pending = null;
      l.lastReq = 0;
    }
    refresh(l,event,now);
    if (now - bag.lastReq > 5000) requestBag();
    ensureRole(now);
    return !l.pending && now >= (levels.spendAt || 0);
  }
  function spend(l,id,lv,name,data,exp=0) {
    const at = Date.now();
    l.pending = {id,lv,exp,at};
    levels.spendAt = at+180;
    try { window.netManager?.send?.(name,data); }
    catch { l.pending = null; levels.spendAt = 0; }
  }
  function cardTick(kind) {
    const now = Date.now(), l = levels[kind], skill = kind === 'skill';
    if (!ready(l,cardEvents[kind],now)) return;
    const table = skill ? window.configSkill_level : window.configPetlevel;
    if (!table?.getDataByKeys) return;
    const ids = Object.keys(l.items).map(Number);
    const up = [], levelsMap = {};
    for (const id of ids) {
      const lv = l.items[id];
      if (l.blocked[id] > now) continue;
      const cfg = table.getDataByKeys('id',id,'level',lv+1);
      if (!afford(cfg?.expend)) continue;
      up.push(id);
      levelsMap[id] = lv;
    }
    if (!up.length) { l.next = now + 400; return; }
    // Dùng nút nâng cấp nhanh ingame: kỹ năng gửi cả danh sách, thú cưng gửi pet_id 0
    l.pending = {id: up[0], lv: levelsMap[up[0]], ids: up, levels: levelsMap, at: now};
    levels.spendAt = now + 180;
    if (skill) window.netManager.send('skill.skill_lv_c2s', {skill_ids: up});
    else window.netManager.send('pet.pet_levup_c2s', {pet_id: 0});
  }
  function lampTick() {
    const now = Date.now(), l = levels.lamp;
    if (!ready(l,'equip.equip_box_info_c2s',now) || !l.info || l.blocked.lamp > now) return;
    const lv = +l.info.lv, exp = +l.info.exp, table = window.configTreasure_level;
    if (+l.info.etime > 0) {
      if (+l.info.etime <= serverNow() && now-l.lastReq>5000) l.lastReq = 0;
      return;
    }
    if (!table?.getDataByKey(lv+1)) return;
    const costs = table.getDataByKey(lv)?.expend;
    if (!Array.isArray(costs) || !Number.isInteger(exp) || exp<0 || exp>costs.length) return;
    if (exp<costs.length && !afford([costs[exp]])) return;
    spend(l,'lamp',lv,'equip.equip_box_lv_c2s',{},exp);
  }
  function expTick(kind) {
    const now = Date.now(), l = levels[kind], mount = kind==='mount';
    if (!ready(l,`${kind}.${kind}_info_c2s`,now) || !l.info || l.blocked[kind] > now) return;
    const table = mount ? window.configMount_level : window.configArtifact_level;
    const lv = +l.info.level, exp = +l.info.exp;
    if (!(lv>0 && exp>=0)) return;
    const cost = +table?.getDataByKey(lv+1)?.expend_exp - exp;
    if (!Number.isSafeInteger(cost) || cost<=0 || !afford([[mount?1008:1017,cost]])) return;
    // Nút nâng cấp nhanh ingame: type 1 tự tiêu hao đúng vật liệu cần thiết
    spend(l,kind,lv,`${kind}.${kind}_levup_c2s`,{type:1,cost:0});
  }
  function titleTick() {
    const now = Date.now(), l = levels.title;
    requestTasks(now);
    if (!ready(l,'adventure_title.adventure_title_info_c2s',now) || !l.info || l.blocked.title>now) return;
    const tasksMap = rewards.tasks || {};
    const lv = Number(l.info.level) || 0;
    let cfg = null;
    try { cfg = window.configAdventure_level?.getDataByKey?.(lv) || null; } catch {}
    if (!(cfg?.next_id>0) || !Array.isArray(cfg.task_group) || !cfg.task_group.every(id=>[2,3].includes(tasksMap['3:'+id]))) return;
    spend(l,'title',lv,'adventure_title.adventure_title_level_up_c2s',{});
  }
  function starTowerTick() {
    const now = Date.now(), l = levels.stower;
    if (!ready(l,'home.home_star_tower_info_c2s',now)) return;
    if (!l.loaded) return;
    const table = window.configStartower_level;
    if (!table?.getDataByKey || !table?.getDatas) return;
    const rows = table.getDatas();
    const lv = Number(l.level)||0, exp = Number(l.exp)||0;
    if (lv >= rows.length) { l.next = now + 1200; return; }
    const row = table.getDataByKey(lv + 1) || rows[lv];
    if (!row || !Array.isArray(row.cost) || row.cost.length < 2) { l.next = now + 1000; return; }
    const gid = Number(row.cost[0]), need = Math.max(0, Number(row.cost[1]) - exp);
    if (getCount(gid) < need) { l.next = now + 700; return; }
    spend(l, lv, lv, 'home.home_star_tower_upgrade_c2s', {type: 2});
  }
  function badgeTick() {
    const now = Date.now(), l = levels.badge;
    if (!ready(l,'badge_dungeon.badge_info_c2s',now)) return;
    if (!l.loaded) return;
    const table = window.configBadge;
    if (!table?.getDatas || !table?.getDataByKeys) return;
    const map = l.map || {};
    const ids = [...new Set(table.getDatas().map(r => Number(r?.badge_id)).filter(Boolean))];
    for (const id of ids) {
      if ((l.blocked[id]||0) > now) continue;
      const cur = Number(map[id]) || 1;
      const next = table.getDataByKeys('badge_id', id, 'level', cur + 1);
      if (!next) continue;
      const cost = next.expend_goods;
      if (!Array.isArray(cost) || !cost.length || !afford(cost)) continue;
      spend(l, id, cur, 'badge_dungeon.badge_level_c2s', {type: id});
      return;
    }
    l.next = now + 600;
  }
  function mountTalentTick() {
    const now = Date.now(), l = levels.mountTalent;
    if (!ready(l,'mount.mount_info_c2s',now)) return;
    if (!l.loaded || !l.info) return;
    const info = l.info;
    const list = Array.isArray(info.talent_list) ? info.talent_list : [];
    let total = 0;
    for (const row of list) total += Number(row?.v) || 0;
    const table = window.configMount_abilitycost;
    if (!table?.getDataByKey || !table?.getDatas) return;
    const rows = table.getDatas();
    const max = Number(rows[rows.length - 1]?.total_level) || 0;
    if (total >= max) { l.next = now + 1200; return; }
    const row = table.getDataByKey(total);
    const cost = row?.cost;
    if (!Array.isArray(cost) || !cost.length || !afford(cost)) { l.next = now + 600; return; }
    if ((l.blocked[0]||0) > now) { l.next = now + 600; return; }
    spend(l, 0, total, 'mount.mount_talent_up_c2s', {type: 0});
  }
  function petTalentTick() {
    const now = Date.now(), l = levels.petTalent;
    if (!ready(l,'pet.pet_list_c2s',now)) return;
    if (!l.loaded) return;
    if (l.waitAt && now < l.waitAt) { l.next = l.waitAt; return; }
    const table = window.configPet_proficiency;
    const per = Number(window.configGoods?.getDataByKey?.(1292)?.effect?.[0]) || 2500;
    const have = getCount(1292);
    if (have <= 0) { l.next = now + 1000; return; }
    if (!l.maxByTable || l.maxByTable.table !== table) {
      const max = {};
      for (const r of (table?.getDatas?.() || [])) {
        const id = Number(r?.id), lv = Number(r?.level) || 0, exp = Number(r?.exp) || 0;
        if (!id) continue;
        const m = max[id] || (max[id] = {lv:0, exp:0});
        if (lv > m.lv) m.lv = lv;
        if (exp > m.exp) m.exp = exp;
      }
      l.maxByTable = {table, max};
    }
    const max = l.maxByTable.max;
    const petCfg = window.configPet;
    for (const pid of Object.keys(l.pets)) {
      const pet = l.pets[pid];
      const types = new Set();
      for (const p of (Array.isArray(pet?.proficiency) ? pet.proficiency : [])) {
        const wt = Number(p?.worker_type); if (wt > 0) types.add(wt);
      }
      try {
        const cfg = petCfg?.getDataByKey?.(Number(pid));
        for (const row of (Array.isArray(cfg?.talent) ? cfg.talent : [])) {
          if (Array.isArray(row) && Number(row[0]) > 0) types.add(Number(row[0]));
        }
      } catch {}
      for (const wt of types) {
        const mx = max[wt]; if (!mx) continue;
        const prof = (Array.isArray(pet?.proficiency) ? pet.proficiency : []).find(x=>Number(x.worker_type)===wt);
        const lv = Number(prof?.proficiency_lv) || 1;
        const exp = Number(prof?.proficiency_exp) || 0;
        if (lv >= mx.lv || exp >= mx.exp) continue;
        const key = pid + ':' + wt;
        if ((l.blocked[key] || 0) > now) continue;
        const need = Math.max(1, Math.ceil((mx.exp - exp) / per));
        const num = Math.min(have, need);
        if (!(num > 0)) continue;
        l.pending = {id:key, petId:Number(pid), workType:wt, lv, exp, at:now};
        l.next = now + 350;
        try { window.netManager.send('worker_base.worker_base_add_proficiency_exp_c2s', {pet_id:Number(pid), work_type:wt, goods_num:num}); }
        catch { l.pending = null; }
        return;
      }
    }
    l.next = now + 800;
  }
  function autoEnhanceTick() {
    const now = Date.now();
    if (coll.pending) {
      if (now-coll.pending.at<5000) return;
      coll.blocked[coll.pending.cfg_id] = now+30000;
      coll.pending = null;
    }
    for (const kind of ['skill','pet']) refresh(levels[kind],cardEvents[kind],now);
    refresh(coll,'collection.collection_info_c2s',now);
    const table = window.configIllustrated;
    if (!table?.getDataByKeys) return;
    for (const it of Object.values(coll.items)) {
      if (it.state || coll.blocked[it.cfg_id] > now) continue;
      const cfg = table.getDataByKeys('id',it.cfg_id,'level',it.lv);
      if (!cfg || !table.getDataByKeys('id',it.cfg_id,'level',it.lv+1)) continue;
      if (!Array.isArray(cfg.condition) || !cfg.condition.every(([type,id,lv])=>
          (type===1 ? levels.skill : type===2 ? levels.pet : null)?.items[id] >= lv)) continue;
      if (cfg.cost?.length && !afford(cfg.cost)) continue;
      coll.pending = {cfg_id:it.cfg_id,lv:it.lv,at:now};
      coll.lastEnhanceAt = now;
      window.netManager.send('collection.collection_enhance_c2s',{cfg_id:it.cfg_id});
      return;
    }
    coll.lastEnhanceAt = now+200;
  }
  $('upgradeAll').setAttribute('aria-describedby','upgradeHint');
  function updateMaster() {
    const count = upgrades.filter(enabled).length;
    $('upgradeAll').checked = count===upgrades.length;
    text($('upgradeHint'),`${count}/${upgrades.length} mục · Dùng vàng và nguyên liệu. Không tự quay buff.`);
  }
  on($('upgradeAll'),'change',()=>{
    for (const key of upgrades) {
      state[key] = $(key).checked = $('upgradeAll').checked;
      tasks.find(([id])=>id===key).next = 0;
    }
    updateMaster(); schedule(); status(); save();
  });
  function feedback() {
    function line(id,show,value) {
      const node = $(id);
      if (node.hidden === !!show) node.hidden = !show;
      if (show) text(node,value);
    }
    line('claimInfo',state.autoClaim,`Thưởng · Đã nhận ${claim.ok} lượt${Object.keys(claim.pending).length ? ' · Chờ xác nhận' : ''}`);
    line('equipInfo',state.autoEquip,`Trang bị · Đã mặc ${equip.ok || 0} món · ${equip.pending?'Chờ xác nhận':equip.note || (!equip.tabReady || !equip.loaded || !ownRoleId?'Chờ dữ liệu':`Bộ ${equip.tab}`)}`);
    line('upgradeInfo',upgrades.some(enabled),`Nâng cấp · Đã xác nhận ${levels.ok+coll.ok} lượt`);
    line('dungeonInfo',state.autoDungeon || state.autoArtifactGem,`Phó bản · ${dung.status || 'Chờ dữ liệu'}${dung.ok ? ` · Thắng ${dung.ok}` : ''}`);
    line('guardianInfo',state.autoGuardian,`Hộ vệ tinh linh · ${guard.status || 'Chờ dữ liệu'}${guard.ok ? ` · Đã nâng ${guard.ok}` : ''}`);
    line('wingInfo',state.autoWing,`Đeo lưng · ${wing.status || 'Chờ dữ liệu'}${wing.ok ? ` · Đã nâng ${wing.ok}` : ''}`);
    line('flyInfo',state.autoFlyNurture,`Thú bay · ${fly.status || 'Chờ dữ liệu'}${fly.ok ? ` · Đã thu ${fly.ok}` : ''}`);
    line('parkInfo',state.autoParkingMount,`Tân trang thú cưỡi · ${park.status || 'Chờ dữ liệu'}${park.ok ? ` · Đã nâng ${park.ok}` : ''}`);
    line('prayInfo',state.autoPray,`Cầu nguyện · ${pray.status || 'Chờ dữ liệu'}`);
    line('gemInfo',state.autoArtifactGem,`Phụ ma · ${gem.status || 'Chờ dữ liệu'}${gem.ok ? ` · Đã bán ${gem.ok}` : ''}${Object.keys(gem.found || {}).length ? ` · Giữ ${Object.keys(gem.found).length}` : ''}`);
    line('spiritInfo',state.autoSpirit || state.autoSpiritReshape,`Thủ hộ linh · ${spirit.status || 'Chờ dữ liệu'}`);
  }

  // AUTO RELIC (Di vật): relic.relic_info_c2s / relic_level_up_c2s {id}
  // ============================================================
  const autoRelicTick = () => {
    if (!state.autoRelic || !canSend()) return;
    const nm = window.netManager;
    const now = Date.now();
    if (now < relic.cooldownUntil) return;
    if (relic.pending) {
      if (now - relic.pending.at > 4000) {
        relic.blocked[relic.pending.id] = now + 30000;
        relic.pending = null;
      } else return;
    }
    if (now - relic.lastReq > 10000) {
      relic.lastReq = now;
      try { nm.send('relic.relic_info_c2s', {}); } catch {}
    }
    if (now - bag.lastReq > 4000) requestBag();
    ensureRole(now);
    const table = window.configRelic;
    if (!table || typeof table.getDataByKeys !== 'function') return;
    const arr = relic.sorted ??= Object.values(relic.items).sort((a, b) => a.id - b.id);
    if (!arr.length) return;
    const total = arr.length;
    const start = (relic.cursor || 0) % total;
    for (let k = 0; k < total; k++) {
      const idx = (start + k) % total;
      const it = arr[idx];
      if (relic.blocked[it.id] && relic.blocked[it.id] > now) continue;
      let row = null;
      try { row = table.getDataByKeys('id', it.cfg_id, 'level', it.lv); } catch {}
      const cost = row && row.cost;
      if (!Array.isArray(cost) || !cost.length) continue;
      const first = cost[0];
      if (!Array.isArray(first) || first.length < 2) continue;
      if (!afford(cost)) continue;
      // còn level cao hơn mới nâng (row cost null ở max)
      relic.pending = { id: it.id, lv: it.lv, at: now };
      relic.cursor = (idx + 1) % total;
      relic.cooldownUntil = now + 220;
      try { nm.send('relic.relic_level_up_c2s', { id: it.id }); }
      catch { relic.pending = null; }
      return;
    }
  };

  // ============================================================
  // AUTO FURNACE (Lò Ma Pháp): truyền năng nhanh + đột phá + cộng hưởng
  // ============================================================
  const autoFurnaceTick = () => {
    if (!state.autoFurnace || !canSend()) return;
    const nm = window.netManager;
    const now = Date.now();
    if (now < furn.blockUntil || now < furn.cooldownUntil) return;
    if (furn.pending) {
      if (now - furn.pending.at > 5000) {
        furn.pending = null;
        furn.info = null;
        furn.lastReq = 0;
        furn.blockUntil = now + 2500;
        return;
      } else return;
    }
    if (now - furn.lastReq > 6000) {
      furn.lastReq = now;
      try { nm.send('equip.equip_refine_info_c2s', {}); } catch {}
    }
    if (now - bag.lastReq > 4000) requestBag();
    ensureRole(now);
    const info = furn.info;
    if (!info || !Array.isArray(info.levels) || !info.levels.length) return;
    const stage = Number(info.stage) || 0;
    const resonate = Number(info.resonate) || 0;
    const levels = info.levels.map((x) => Number(x.v) || 0);
    // 1) kích hoạt cộng hưởng kế tiếp nếu đủ stage
    const resTable = window.configEquipment_resonance;
    if (resTable && typeof resTable.getDatas === 'function') {
      let nextTier = null;
      for (const r of resTable.getDatas()) {
        if (!r || r.id <= resonate) continue;
        if (!nextTier || r.id < nextTier.id) nextTier = r;
      }
      if (nextTier && stage >= Number(nextTier.stage) && (!nextTier.cost?.length || afford(nextTier.cost))) {
        furn.pending = { type: 'res', at: now, stage, resonate, total:levels.reduce((a,b)=>a+b,0) };
        furn.cooldownUntil = now + 450;
        try { nm.send('equip.equip_refine_resonate_c2s', {}); } catch { furn.pending = null; }
        return;
      }
    }
    // 2) đột phá nếu tất cả trang bị bằng nhau & bằng limit của stage hiện tại
    const advTable = window.configEquipment_advancement;
    const refTable = window.configEquipment_refinement;
    let min = Infinity, max = -Infinity, minCount = 0;
    for (const v of levels) {
      if (v < min) { min = v; minCount = 1; } else if (v === min) minCount++;
      if (v > max) max = v;
    }
    if (!Number.isFinite(min)) return;
    const adv = advTable && advTable.getDataByKey(stage);
    const noAdv = advTable && !advTable.getDataByKey(stage + 1);
    if (adv && !noAdv && min === max && min === Number(adv.limit)) {
      const cost = adv.cost && adv.cost[0];
      if (Array.isArray(cost) && afford(adv.cost)) {
        furn.pending = { type: 'stage', at: now, stage, resonate, total:levels.reduce((a,b)=>a+b,0) };
        furn.cooldownUntil = now + 500;
        try { nm.send('equip.equip_refine_stage_c2s', {}); } catch { furn.pending = null; }
        return;
      }
    }
    if (adv && min >= Number(adv.limit)) return;
    // 3) truyền năng nhanh (type 2) — nâng tất cả trang bị đang ở cấp thấp nhất
    if (refTable && refTable.getDataByKey(min + 1)) {
      const row = refTable.getDataByKey(min);
      const cost = row && row.cost && row.cost[0];
      if (Array.isArray(cost)) {
        const c = (min === max ? levels.length : minCount) || 1;
        if (afford(row.cost,c)) {
          furn.pending = { type: 'refine', at: now, stage, resonate, total:levels.reduce((a,b)=>a+b,0) };
          furn.cooldownUntil = now + 380;
          try { nm.send('equip.equip_refine_c2s', { type: 2 }); } catch { furn.pending = null; }
          return;
        }
      }
    }
  };

  // ============================================================
  // AUTO PATH (Con đường sinh mệnh): giữ dòng đã khóa và thuộc tính đã chọn
  // ============================================================
  const pathAffix = (id) => {
    try {
      if (!id) return null;
      const a = window.configPath_affix?.getDataByKey?.(id);
      if (!a) return null;
      return { attr: Number(a.attr_id) || 0, quality: Number(a.quality) || 0 };
    } catch { return null; }
  };
  const pathUpper = (trunkId, attrId) => {
    try {
      const row = window.configPath_upper_limit?.getDataByKeys?.("trunk_id", trunkId, "attr_id", attrId);
      return Number(row?.upper_limit) || 0;
    } catch { return 0; }
  };
  const autoPathTick = () => {
    if (!state.autoPath || !canSend()) return;
    const nm = window.netManager;
    const now = Date.now();
    if (now < path.cooldownUntil) return;
    if (path.pending) {
      const wait = path.pending.bulk ? 8000 : 4000;
      if (now - path.pending.at > wait) {
        path.pending = null;
        path.plans = {};
        path.lastReq = 0;
        path.cooldownUntil = now + 800;
      }
      return;
    }
    if (!state.pathKeep.length) return;
    if (now - path.lastReq > 20000) {
      path.lastReq = now;
      try { nm.send("act2.act_path_info_c2s", {}); } catch {}
    }
    if (now - bag.lastReq > 4000) requestBag();
    const keep = new Set((state.pathKeep || []).map(Number));
    let tabId = path.usePlan || 1;
    try {
      const pv = window.uiMgr?.getOpenView?.('PathInfoView');
      if (pv && Number(pv.selectValue) > 0 && path.plans[Number(pv.selectValue)]) tabId = Number(pv.selectValue);
    } catch {}
    const plan = path.plans[tabId];
    if (!plan) return;
    let maxQuality = 0;
    try {
      for (const r of (window.configPath_affix?.getDatas?.() || [])) maxQuality = Math.max(maxQuality, Number(r?.quality) || 0);
    } catch {}
    const scoreOf = (trunk, node, idKey, valKey) => {
      const cfg = pathAffix(node[idKey]);
      if (!cfg) return null;
      const val = Number(node[valKey]) || 0;
      const upper = pathUpper(trunk.path_id, cfg.attr);
      const pct = upper > 0 ? val / upper : val;
      return { ...cfg, val, pct, desired: keep.has(cfg.attr) };
    };
    const better = (a, b) => {
      if (!a) return false;
      if (!a.desired) return false;
      if (!b || !b.desired) return true;
      if (a.quality !== b.quality) return a.quality > b.quality;
      return a.pct > b.pct + 1e-9;
    };
    const trunkKeys = Object.keys(plan).sort((a, b) => Number(a) - Number(b));
    for (const pk of trunkKeys) {
      const trunk = plan[pk];
      const un = path.unlock[trunk.path_id];
      const openSlots = un && Array.isArray(un.node_list) ? un.node_list : [];
      if (!openSlots.length) continue;
      const nodes = [];
      for (const sid of openSlots) {
        const n = trunk.nodes[sid];
        if (n) nodes.push(n);
      }
      if (nodes.length !== openSlots.length || !nodes.length) continue;
      if (nodes.some(n => n.entry_id && !pathAffix(n.entry_id))) continue;
      // Đồng bộ bảng "Tự Động Ngăn Cản" lên server theo buff giữ + phẩm chất tối thiểu
      const keepAttrs = [...keep].slice(0, 5);
      const minQ = Math.max(1, Math.min(6, Number(state.pathQuality) || 6));
      const wantAuto = [{ k: 1, v: minQ }];
      for (let j = 0; j < 5; j++) wantAuto.push({ k: j + 2, v: Number(keepAttrs[j]) || 0 });
      const curAuto = Array.isArray(trunk.auto) ? trunk.auto : [];
      const sameAuto = curAuto.length === 6 && wantAuto.every((x, i) =>
        Number(curAuto[i]?.k) === x.k && Number(curAuto[i]?.v) === x.v);
      if (!sameAuto) {
        trunk.auto = wantAuto;
        const wantSig = JSON.stringify(wantAuto.map(x => [x.k, x.v]));
        path.pending = { type: "auto", at: now, trunkId: trunk.id, sig: wantSig };
        path.cooldownUntil = now + 200;
        try {
          nm.send("act2.act_path_auto_interception_c2s", {
            tab_id: tabId, path_cfg_id: trunk.path_id, path_id: trunk.id, auto_interception: wantAuto
          });
        } catch { path.pending = null; }
        return;
      }
      const cur = nodes.map(n => scoreOf(trunk, n, "entry_id", "entry_val"));
      const cand = nodes.map(n => scoreOf(trunk, n, "new_entry_id", "new_val"));
      const allDesired = cur.every(c => c && c.desired);
      let desiredLocks = [];
      let action = "enlighten";
      if (!allDesired) {
        // Giai ?o?n 1: gi? c?c slot ?? ??ng buff, roll c?c slot c?n l?i
        desiredLocks = cur.map(c => (c && c.desired) ? 1 : 0);
        let replaceIdx = -1;
        for (let i = 0; i < nodes.length; i++) {
          if (!cand[i] || !cand[i].desired) continue;
          if ((cur[i] && cur[i].desired) || nodes[i].is_lock) continue;
          if (better(cand[i], cur[i])) { replaceIdx = i; break; }
        }
        action = replaceIdx >= 0 ? "replace" : "enlighten";
      } else {
        // Giai ?o?n 2: ?? buff r?i -> t?i ?u ch?t l??ng v? % cao nh?t cho slot y?u nh?t
        let worst = 0;
        for (let i = 1; i < nodes.length; i++) {
          const a = cur[i], b = cur[worst];
          if (a.quality < b.quality || (a.quality === b.quality && a.pct < b.pct - 1e-9)) worst = i;
        }
        if (cur[worst].quality >= maxQuality && cur[worst].pct >= 0.9999) continue;
        desiredLocks = cur.map((_, i) => i === worst ? 0 : 1);
        action = better(cand[worst], cur[worst]) ? "replace" : "enlighten";
      }
      // ??ng b? kh?a tr??c khi thay th? / roll
      let mismatch = -1;
      for (let i = 0; i < nodes.length; i++) {
        const curLock = Number(nodes[i].is_lock) ? 1 : 0;
        const wantLock = desiredLocks[i] ? 1 : 0;
        if (curLock !== wantLock) { mismatch = i; break; }
      }
      if (mismatch >= 0) {
        path.pending = { type: "lock", at: now };
        path.cooldownUntil = now + 180;
        try { nm.send("act2.act_path_lock_c2s", { id: trunk.id, slot_id: nodes[mismatch].slot_id, is_lock: desiredLocks[mismatch] ? 1 : 0 }); }
        catch { path.pending = null; }
        return;
      }
      if (action === "replace") {
        path.pending = { type: "replace", at: now };
        path.cooldownUntil = now + 220;
        try { nm.send("act2.act_path_replace_c2s", { id: trunk.id }); }
        catch { path.pending = null; }
        return;
      }
      let locked = 0;
      for (const n of nodes) if (n.is_lock) locked++;
      if (locked >= nodes.length) continue;
      const refreshHave = getCount(PATH_REFRESH_GOODS);
      const lockHave = getCount(PATH_LOCK_GOODS);
      if (refreshHave < PATH_REFRESH_COST) continue;
      if (locked > 0 && lockHave < PATH_LOCK_COST * locked) continue;
      // Dùng cơ chế "Cảm ứng x999" của game: tab_id = (10000 + số lần) * 10 + plan
      const wantSig = JSON.stringify(wantAuto.map(x => [x.k, x.v]));
      const bulkOk = path.autoSynced?.[trunk.id] === wantSig;
      let rolls = 1;
      if (bulkOk) {
        rolls = Math.min(999, Math.floor(refreshHave / PATH_REFRESH_COST));
        if (locked > 0) rolls = Math.min(rolls, Math.floor(lockHave / (PATH_LOCK_COST * locked)));
        rolls = Math.max(1, rolls);
      }
      path.pending = { type: "enlighten", at: now, bulk: rolls > 1 };
      path.cooldownUntil = now + (rolls > 1 ? 900 : 650);
      try {
        const tid = rolls > 1 ? (10000 + rolls) * 10 + tabId : tabId;
        nm.send("act2.act_path_enlighten_c2s", { tab_id: tid, path_cfg_id: trunk.path_id, path_id: trunk.id });
      } catch { path.pending = null; }
      return;
    }
  };

  // ============================================================
  // AUTO PRAY (Cầu nguyện / Tượng): giữ dòng đã khóa và thuộc tính đã chọn
  // ============================================================
  // Cầu nguyện (Tượng): theo phương án đang chọn, rarity tối thiểu, tối ưu % khi đủ 5 dòng giống nhau
  const statueRatio = (attr, level) => {
    try {
      if (!attr || attr.attr_id == null) return 0;
      const lvCfg = window.configStatue_level?.getDataByKey?.(Number(level) || 1);
      const pro = lvCfg?.pro_quality || [];
      let maxProduct = 1;
      for (let i = pro.length - 1; i >= 0; i--) {
        if (Number(pro[i]?.[1] || 0) > 0) { maxProduct = Number(pro[i][0]) || 1; break; }
      }
      const rows = (window.configStatue_attr?.getDatas?.() || []).filter(r => r && Number(r.attr_id) === Number(attr.attr_id));
      let maxVal = 0, bestProd = -1;
      for (const r of rows) {
        const p = Number(r.product) || 0;
        if (p <= maxProduct && p >= bestProd) {
          bestProd = p;
          maxVal = Number(r.value?.[1]) || 0;
        }
      }
      if (!(maxVal > 0)) return 0;
      return Math.min(100, Math.ceil(100 * (Number(attr.value) || 0) / maxVal));
    } catch { return 0; }
  };
  const autoPrayTick = () => {
    if (!state.autoPray || !canSend()) return;
    const nm = window.netManager;
    const now = Date.now();
    if (now < pray.cooldownUntil) return;
    if (pray.pending) {
      if (now - pray.pending.at > 4000) {
        pray.pending = null;
        pray.lastReq = 0;
        pray.cooldownUntil = now + 800;
      }
      return;
    }
    if (!state.prayKeep.length) { pray.status = 'Chọn buff cầu nguyện'; return; }
    if (now - pray.lastReq > 15000) {
      pray.lastReq = now;
      try { nm.send('home.home_farm_statue_info_c2s', {}); } catch {}
    }
    ensureRole(now);
    const info = pray.info;
    if (!info || !Array.isArray(info.tab_list)) return;
    const view = window.uiMgr?.getOpenView?.('StatueView');
    if (view && Number(view.curTab) > 0) pray.selected = Number(view.curTab);
    let tab = Number(state.prayTab) || 0;
    if (!tab) tab = Number(pray.selected) || Number(info.show_tab) || Number(info.tab) || 1;
    const tinfo = info.tab_list.find((t) => t && Number(t.tab) === tab);
    if (!tinfo || !Array.isArray(tinfo.attr_list)) { pray.status = `Chờ dữ liệu phương án ${tab}`; return; }
    const keep = new Set((state.prayKeep || []).map(Number));
    const minQ = Number(state.prayRarity) || 0;
    const attrs = tinfo.attr_list;
    const valid = [];
    let blocked2 = false;
    for (const e of attrs) {
      if (!e || e.pos == null || Number(e.pos) <= 0) continue;
      if ((Number(e.is_lock) || 0) >= 2) { blocked2 = true; continue; }
      valid.push(e);
    }
    if (!valid.length) return;
    if (blocked2) { pray.status = `Phương án ${tab}: có dòng bị khóa cấp`; return; }
    const good = e => keep.has(Number(e.attr_id)) && (Number(e.quality) || 0) >= minQ;
    let opt = pray.opt;
    if (opt && (opt.tab !== tab || !valid.some(e => Number(e.pos) === opt.pos))) { pray.opt = null; opt = null; }
    if (opt) {
      const cur = valid.find(e => Number(e.pos) === opt.pos);
      if (cur && good(cur) && Number(cur.attr_id) === opt.attrId && Number(cur.quality) === opt.quality) {
        const r = statueRatio(cur, info.level);
        if (r > opt.ratio) {
          pray.status = `Phương án ${tab}: đã tăng tỉ lệ ${r}%`;
          pray.opt = null;
          opt = null;
        }
      }
    }
    if (!opt) {
      const allGood = valid.every(good);
      if (allGood && valid.length >= 5) {
        const first = valid[0];
        const same = valid.every(e => Number(e.attr_id) === Number(first.attr_id) && Number(e.quality) === Number(first.quality));
        if (same) {
          let low = null, lowR = Infinity;
          for (const e of valid) {
            const r = statueRatio(e, info.level);
            if (r < lowR) { lowR = r; low = e; }
          }
          if (low && lowR < 100) {
            opt = { tab, pos: Number(low.pos), attrId: Number(low.attr_id), quality: Number(low.quality), ratio: lowR };
            pray.opt = opt;
          } else {
            pray.status = `Phương án ${tab}: đã tối đa tỉ lệ`;
            return;
          }
        }
      }
    }
    const targetLock = new Map();
    for (const e of valid) {
      const pos = Number(e.pos);
      if (opt) targetLock.set(pos, pos === opt.pos ? 0 : (good(e) ? 1 : 0));
      else targetLock.set(pos, good(e) ? 1 : 0);
    }
    let lockTarget = null;
    for (const e of valid) {
      const cur = Number(e.is_lock) === 1 ? 1 : 0;
      const target = targetLock.get(Number(e.pos)) ? 1 : 0;
      if (cur !== target) { lockTarget = { pos: Number(e.pos), target }; break; }
    }
    if (lockTarget) {
      pray.pending = { type: 'lock', tab, pos: lockTarget.pos, target: lockTarget.target, at: now };
      pray.cooldownUntil = now + 140;
      pray.status = `${lockTarget.target ? 'Khóa' : 'Mở khóa'} dòng ${lockTarget.pos}`;
      try { nm.send('home.home_farm_statue_attr_lock_c2s', { tab, pos: lockTarget.pos }); }
      catch { pray.pending = null; }
      return;
    }
    if (!opt) {
      const allGood = valid.every(good);
      if (allGood) {
        const first = valid[0];
        const same = valid.length >= 5 && valid.every(e => Number(e.attr_id) === Number(first.attr_id) && Number(e.quality) === Number(first.quality));
        pray.status = same ? `Phương án ${tab}: đã tối đa tỉ lệ` : `Phương án ${tab}: đã đủ buff/rarity`;
        return;
      }
    }
    let eligible = valid.length, locked = 0;
    for (const e of valid) if (Number(e.is_lock) === 1) locked++;
    if (locked >= eligible) return;
    let cost = [9, -1];
    try {
      const sp = window.configStatue_spend && window.configStatue_spend.getDataByKey(locked);
      if (sp && Array.isArray(sp.spend)) cost = sp.spend;
    } catch {}
    const goods = Number(cost[0]), qty = Number(cost[1]);
    if (!(qty > 0) || getCount(goods) < qty) { pray.status = 'Hết nguyên liệu cầu nguyện'; return; }
    pray.pending = { type: 'draw', tab, at: now };
    pray.cooldownUntil = now + 650;
    pray.status = opt ? `Phương án ${tab}: roll lại dòng ${opt.pos}` : `Phương án ${tab}: cầu nguyện`;
    try { nm.send('home.home_farm_statue_refresh_c2s', { tab }); }
    catch { pray.pending = null; }
  };

  // ============================================================
  // AUTO MINE (home.home_mine_*)
  // ============================================================
  const mineBlockFromCfg = (id) => {
    try {
      const grid = window.configMine_grid, tplTable = window.configMine_template;
      if (!grid || !tplTable || !mine.areaCfg) return null;
      const ROW = 7, COL = 6;
      const t = Math.floor(id / 100);
      const n = Math.floor((t - 1) / ROW) + 1;
      const dataIndex = (t - (n - 1) * ROW - 1) * COL + (id % 100) - 1;
      const cfgId = mine.areaCfg[n];
      if (!cfgId) return null;
      const tpl = tplTable.getDataByKey(cfgId);
      if (!tpl || !tpl.arrange) return null;
      const gridId = tpl.arrange[dataIndex];
      const s = grid.getDataByKey(gridId);
      if (!s) return null;
      const isReward = ((s.goods && s.goods.length > 0) || (s.reward && s.reward != 0)) ? 1 : 0;
      return { id, count: Number(s.num) || 0, is_reward: isReward };
    } catch { return null; }
  };

  const autoMineTick = () => {
    if (!state.autoMine || !canSend()) return;
    const nm = window.netManager;
    const now = Date.now();
    if (mine.infoAfterAuto && now >= mine.infoAfterAuto) {
      mine.infoAfterAuto = 0;
      mine.lastReq = 0;
    }
    if (now - mine.lastReq > 8000) {
      mine.lastReq = now;
      try { nm.send('home.home_mine_info_c2s', {}); } catch {}
    }
    if (mine.autoPending) {
      if (now - mine.autoPending.at > 2500) {
        mine.autoBlockedUntil = now + 60000;
        mine.autoPending = null;
      } else return;
    }
    if (mine.pending) {
      if (now - mine.pending.at > 1500) {
        mine.blocked[mine.pending.id] = now + 30000;
        mine.pending = null;
      } else return;
    }
    if (now < mine.cooldownUntil) return;
    if (now - bag.lastReq > 6000) requestBag();
    // 1) ưu tiên đào sâu: dùng "Đi Xuống Một Mạch" (auto_type 1) nếu đã mở auto mine & đủ đồ
    if (mine.baseline >= 1000 && now >= mine.autoCooldownUntil && now >= mine.autoBlockedUntil) {
      for (const tool of MINE_TOOLS) {
        const have = getCount(tool.gtid);
        if (have >= tool.min) {
          mine.autoPending = { at: now, gtid: tool.gtid };
          mine.autoCooldownUntil = now + 2500;
          try { nm.send('home.home_mine_auto_use_goods_c2s', { gtid: tool.gtid, auto_type: 1, num: have }); }
          catch { mine.autoPending = null; }
          return;
        }
      }
    }
    // 2) fallback thủ công: luôn ưu tiên hàng sâu nhất (id/100 lớn nhất), không đào ngang
    const actives = mine.hasActives ? Object.keys(mine.actives) : null;
    const ids = actives || Object.keys(mine.blocks);
    if (!ids.length) return;
    const blockedMap = mine.blocked;
    let rewardReady = null;
    let rewardReadyDepth = -1;
    let dig = null;
    let digDepth = -1;
    let digReward = -1;
    let digCount = Infinity;
    for (let i = 0; i < ids.length; i++) {
      const id = ids[i];
      if (blockedMap[id] && blockedMap[id] > now) continue;
      let b = mine.blocks[id];
      if (!b || b.count == null || b.is_reward == null) {
        const cfg = mineBlockFromCfg(Number(id));
        if (!cfg) continue;
        b = {
          id: Number(id),
          count: b && b.count != null ? b.count : cfg.count,
          is_reward: b && b.is_reward != null ? b.is_reward : cfg.is_reward
        };
      }
      const depth = Math.floor(Number(id) / 100);
      if (b.is_reward === 1 && b.count <= 0) {
        if (depth > rewardReadyDepth) { rewardReady = b; rewardReadyDepth = depth; }
        continue;
      }
      if (b.count > 0) {
        if (depth > digDepth ||
            (depth === digDepth && (b.is_reward === 1 ? 1 : 0) > digReward) ||
            (depth === digDepth && (b.is_reward === 1 ? 1 : 0) === digReward && b.count < digCount)) {
          dig = b; digDepth = depth; digReward = b.is_reward === 1 ? 1 : 0; digCount = b.count;
        }
      }
    }
    // 3) thu hoạch ô quà sâu nhất đã xong
    if (rewardReady) {
      mine.pending = { id: rewardReady.id, type: 'reward', at: now };
      mine.cooldownUntil = now + 200;
      try { nm.send('home.home_mine_get_reward_c2s', { block_id: rewardReady.id }); }
      catch { mine.pending = null; }
      return;
    }
    // 4) đào ô sâu nhất bằng cuốc
    if (dig && getCount(MINE_AXE) > 0) {
      mine.pending = { id: dig.id, type: 'dig', at: now };
      mine.cooldownUntil = now + 160;
      try { nm.send('home.home_mine_use_goods_c2s', { goods_id: MINE_AXE, block_id: dig.id }); }
      catch { mine.pending = null; }
    }
  };

  // ============================================================
  // AUTO SCIENCE (science.*) + auto speed-up (role_common_speed_c2s)
  // ============================================================
  let scienceTable;
  const scienceGroups = new Map();
  const scienceIds = (table, type) => {
    if (table !== scienceTable || !scienceGroups.size) {
      scienceGroups.clear();
      scienceTable = table;
      for (const row of table.getDatas?.() || []) {
        if (!row) continue;
        const key = Number(row.type);
        if (!scienceGroups.has(key)) scienceGroups.set(key, new Set());
        scienceGroups.get(key).add(Number(row.id));
      }
    }
    return scienceGroups.get(type) || [];
  };
  const autoScienceTick = () => {
    if ((!state.autoScience && !state.autoSciSpeed) || !canSend()) return;
    const nm = window.netManager;
    const now = Date.now();
    if (sci.pending) {
      const trp = sci.trees[sci.pending.treeKey];
      if (trp && trp.etime > 0 && trp.doing === sci.pending.sid) sci.pending = null;
      else if (now - sci.pending.at > 4000) {
        if (trp && trp.doing === sci.pending.sid && !trp.etime) trp.doing = 0;
        sci.blocked[sci.pending.sid] = now + 30000;
        sci.pending = null;
      }
    }
    if (sci.pending) return;
    if (now - sci.lastReq > 8000) {
      sci.lastReq = now;
      try { nm.send('science.science_info_c2s', {}); } catch {}
    }
    if (now - bag.lastReq > 4000) requestBag();
    ensureRole(now);
    const nowSec = serverNow();
    if (state.autoSciSpeed && now >= sci.cooldownUntil) {
      for (const k in sci.trees) {
        const tr = sci.trees[k];
        if (!tr || !tr.doing) continue;
        const remain = (Number(tr.etime) || 0) - nowSec;
        if (!(remain > 1)) continue;
        const key = tr.doing + ':' + tr.etime;
        if (sci.speedSentKey === key && now - sci.speedSentAt < 800) continue;
        let sent = false;
        const goods = getCount(SPEED_GOODS);
        if (goods > 0) {
          const n = Math.min(goods, Math.ceil(remain / 300));
          if (n > 0) {
            try { nm.send('role.role_common_speed_c2s', { type: 2, goods_id: SPEED_GOODS, use_num: n, args1: 1 }); sent = true; } catch {}
          }
        } else {
          const need = Math.ceil(remain / 10);
          if (state.useGems && need > 0 && getCount(2) >= need) {
            try { nm.send('role.role_common_speed_c2s', { type: 2, goods_id: 2, use_num: need, args1: 1 }); sent = true; } catch {}
          }
        }
        if (sent) { sci.speedSentKey = key; sci.speedSentAt = now; sci.cooldownUntil = now + 250; return; }
      }
    }
    if (!state.autoScience) return;
    const table = window.configScience;
    if (!table || typeof table.getDataByKeys !== 'function') return;
    if (now < sci.cooldownUntil) return;
    const typeKeys = Object.keys(sci.trees);
    if (!typeKeys.length) return;
    const levelOf = (id) => {
      let lv = 0;
      for (const k in sci.trees) {
        const it = sci.trees[k] && sci.trees[k].items && sci.trees[k].items[id];
        if (it && it.science_lv > lv) lv = it.science_lv;
      }
      return lv;
    };
    for (const k of typeKeys) {
      const tr = sci.trees[k];
      if (!tr || tr.doing) continue;
      const typeNum = Number(k);
      const allIds = new Set(Object.keys(tr.items || {}).map(Number));
      for (const id of scienceIds(table, typeNum)) allIds.add(id);
      for (const sid of allIds) {
        if (!sid) continue;
        if (sci.blocked[sid] && sci.blocked[sid] > now) continue;
        const lv = levelOf(sid);
        let nextCfg = null;
        try { nextCfg = table.getDataByKeys('id', sid, 'level', lv + 1); } catch {}
        if (!nextCfg) continue;
        let ok = true;
        const conds = nextCfg.condition || [];
        if (Array.isArray(conds)) {
          for (const c of conds) {
            if (!Array.isArray(c)) continue;
            if (levelOf(Number(c[0])) < (Number(c[1]) || 0)) { ok = false; break; }
          }
        }
        if (!ok) continue;
        const costs = nextCfg.cost || [];
        if (!Array.isArray(costs) || costs.length && !afford(costs)) continue;
        tr.doing = sid;
        tr.requested = {id:sid,lv:lv+1};
        tr.etime = 0;
        sci.pending = { sid, treeKey: k, at: now };
        sci.cooldownUntil = now + 250;
        try { nm.send('science.science_research_c2s', { science_id: sid, science_lv: lv + 1 }); }
        catch { tr.doing = 0; sci.pending = null; }
        return;
      }
    }
  };

  // ============================================================
  // AUTO FARM (home.home_farm_*)
  // ============================================================
  const FARM_FERTILIZERS = [112, 111, 113];
  const autoFarmTick = () => {
    if (!state.autoFarm || !canSend()) return;
    const nm = window.netManager;
    const now = Date.now();
    if (now < farm.cooldownUntil) return;
    if (farm.pending) {
      if (now - farm.pending.at > 1300) {
        farm.blocked[farm.pending.land_id] = now + 4000;
        farm.pending = null;
      } else return;
    }
    if (now - farm.lastReq > 6000) {
      farm.lastReq = now;
      try { nm.send('home.home_farm_info_c2s', { role_id: 0 }); } catch {}
    }
    if (now - bag.lastReq > 4000) requestBag();
    const ids = Object.keys(farm.lands);
    if (!ids.length) return;
    const cropOf = (l) => {
      const c = l && l.crop;
      if (!c || typeof c !== 'object' || c.state == null || !Number.isFinite(Number(c.state))) return null;
      return c;
    };
    const blocked = (id) => farm.blocked[id] && farm.blocked[id] > now;
    // 1) thu hoạch: MATURE(2) -> pick, WAIT_FETCH(4) -> harvest
    for (const id of ids) {
      const l = farm.lands[id];
      const c = cropOf(l);
      if (!c || blocked(l.id)) continue;
      const st = Number(c.state);
      if (st === 2) {
        farm.cooldownUntil = now + 160;
        try { nm.send('home.home_farm_pick_c2s', { role_id: 0, land_id: l.id }); } catch {}
        return;
      }
      if (st === 4) {
        farm.cooldownUntil = now + 160;
        try { nm.send('home.home_farm_harvest_c2s', { land_id: l.id }); } catch {}
        return;
      }
    }
    // 2) tăng tốc (bón phân): GROWING(1) + còn thời gian -> fertilize
    const nowSec = serverNow();
    const goodsTable = window.configGoods;
    for (const id of ids) {
      const l = farm.lands[id];
      const c = cropOf(l);
      if (!c || blocked(l.id) || Number(c.state) !== 1) continue;
      const remain = (Number(c.end_time) || 0) - (Number(c.acc_time) || 0) - nowSec;
      if (!(remain > 1)) continue;
      let fid = 0, per = 0, have = 0;
      for (const g of FARM_FERTILIZERS) {
        const cnt = getCount(g);
        if (cnt <= 0) continue;
        let eff = 0;
        try {
          const row = goodsTable && goodsTable.getDataByKey(g);
          eff = row && Array.isArray(row.effect) ? Number(row.effect[1]) || 0 : 0;
        } catch {}
        if (eff > 0) { fid = g; per = eff; have = cnt; break; }
      }
      if (!fid) continue;
      const num = Math.min(have, Math.max(1, Math.ceil(remain / per)));
      if (!(num > 0)) continue;
      farm.pending = { land_id: l.id, at: now };
      farm.cooldownUntil = now + 220;
      try { nm.send('home.home_farm_fertilize_c2s', { role_id: 0, land_id: l.id, fertilizer_id: fid, num }); }
      catch { farm.pending = null; }
      return;
    }
    // 3) gieo: chọn loại hạt (ưu tiên loại đã chọn trong UI, không có thì tự động)
    let seed = 0;
    const chosen = Number(state.farmSeed) || 0;
    if (chosen && getCount(chosen) > 0) seed = chosen;
    if (!seed) {
      for (const g of FARM_SEEDS) { if (getCount(g) > 0) { seed = g; break; } }
    }
    if (!seed) return;
    for (const id of ids) {
      const l = farm.lands[id];
      if (!l || blocked(l.id)) continue;
      const c = cropOf(l);
      if (c && Number(c.state) !== 0) continue;
      farm.cooldownUntil = now + 180;
      try { nm.send('home.home_farm_plant_c2s', { seed_id: seed, land_id: l.id }); } catch {}
      return;
    }
  };

  // ============================================================
  // AUTO THỦ HỘ LINH: nâng sao tối đa cho thẻ đang trang bị
  // ============================================================
  const angelMaxStar = (cfgId) => {
    try {
      let max = 0;
      const list = window.configAngel_star?.getDataListByKey?.(cfgId) || [];
      for (const row of list) max = Math.max(max, Number(row?.star) || 0);
      if (max > 0) return max;
      for (const row of (window.configAngel_star?.getDatas?.() || [])) {
        if (row && Number(row.id) === Number(cfgId)) max = Math.max(max, Number(row.star) || 0);
      }
      return max;
    } catch { return 0; }
  };
  const angelAltGoods = (cfgId) => {
    try {
      const q = Number(window.configAngel?.getDataByKey?.(cfgId)?.quality) || 1;
      return ({ 1: 1973, 2: 1974, 3: 1975 })[q] || 0;
    } catch { return 0; }
  };
  const autoGuardianTick = () => {
    if (!state.autoGuardian || !canSend()) return;
    const nm = window.netManager;
    const now = Date.now();
    if (now < guard.cooldownUntil) return;
    if (guard.pending) {
      if (now - guard.pending.at > 2500) {
        guard.pending = null;
        guard.listReq = 0;
        guard.cooldownUntil = now + 600;
      } else return;
    }
    if (!Object.keys(guard.cards).length || !guard.formsLoaded) {
      if (now - guard.listReq > 4000) {
        guard.listReq = now;
        try { nm.send('angel.angel_list_c2s', {}); } catch {}
        try { nm.send('angel.angel_star_array_c2s', {}); } catch {}
      }
      guard.status = 'Chờ dữ liệu thủ hộ linh';
      guard.cooldownUntil = now + 500;
      return;
    }
    if (now - guard.listReq > 10000) {
      guard.listReq = now;
      try { nm.send('angel.angel_list_c2s', {}); } catch {}
    }
    if (now - guard.formReq > 15000) {
      guard.formReq = now;
      try { nm.send('angel.angel_star_array_c2s', {}); } catch {}
    }
    if (now - bag.lastReq > 4000) requestBag();
    if (!guard.equipped.length) {
      guard.status = 'Chưa có thủ hộ linh trang bị';
      guard.cooldownUntil = now + 1000;
      return;
    }
    for (const rawId of guard.equipped) {
      const card = guard.cards[rawId] || guard.byId[rawId];
      if (!card) continue;
      const cfgId = card.cfg;
      const max = angelMaxStar(cfgId);
      if (!(max > 0) || card.star >= max) continue;
      if ((guard.blocked[cfgId] || 0) > now) continue;
      let cost = null;
      try { cost = window.configAngel_star?.getDataByKeys?.('id', cfgId, 'star', card.star); } catch {}
      const expend = cost && Array.isArray(cost.expend) ? cost.expend : null;
      const gid = expend ? Number(expend[0]) : 0;
      const need = expend ? Number(expend[1]) : 0;
      if (!gid || !(need > 0)) continue;
      const have = getCount(gid);
      const alt = angelAltGoods(cfgId);
      if (have < need && !(alt && getCount(alt) + have >= need)) {
        guard.blocked[cfgId] = now + 8000;
        continue;
      }
      const id = card.id || cfgId;
      guard.pending = { cfg: cfgId, id, star: card.star, at: now };
      guard.cooldownUntil = now + 320;
      guard.status = `Đang nâng sao ${card.star + 1}/${max}`;
      try { nm.send('angel.angel_upgrade_star_c2s', { id }); }
      catch { guard.pending = null; }
      return;
    }
    guard.status = 'Đã max thủ hộ linh trang bị';
    guard.cooldownUntil = now + 1200;
  };

  // ============================================================
  // AUTO ĐEO LƯNG: mở khóa bộ sưu tập, nâng lông vũ, da, thiên phú
  // ============================================================
  const ensureWingGlobal = () => {
    if (wingGlobalTried) return;
    wingGlobalTried = true;
    try {
      Promise.resolve(window.System.import('chunks:///_virtual/ConfigGlobal.ts')).then(m => {
        const cg = m?.ConfigGlobal || m?.default;
        if (!cg) return;
        wingGlobal = {
          unlock: cg.back_decoration_unlock || [],
          levels: cg.back_decoration_three_specify_level || [140, 200, 250],
          talentLimit: Number(cg.back_talent_limit) || 4
        };
      }).catch(() => {});
    } catch {}
  };
  const wingCfg = () => wingGlobal || {
    unlock: [[70001, [[1001, 20], [1002, 20], [1003, 20]]], [70002, [[1001, 60], [1002, 60], [1003, 60]]], [70003, [[1001, 120], [1002, 120], [1003, 120]]]],
    levels: [140, 200, 250], talentLimit: 4
  };
  const wingBookAddLev = () => {
    let add = 0;
    try {
      for (const b of (window.configBack_book?.getDatas?.() || [])) {
        if (b && wing.collections[Number(b.id)]) add += Number(b.level) || 0;
      }
    } catch {}
    return add;
  };
  const wingUnlocked = (decId) => {
    const entry = (wingCfg().unlock || []).find(x => x && Number(x[0]) === Number(decId));
    if (!entry) return true;
    const add = wingBookAddLev();
    for (const pair of (entry[1] || [])) {
      const fid = Number(pair?.[0]), lv = Number(pair?.[1]) || 0;
      if (((Number(wing.feathers[fid]?.level) || 0) + add) < lv) return false;
    }
    return true;
  };
  const wingTalentInfo = () => {
    const table = window.configBack_talent;
    if (!table || !table.getDatas) return null;
    if (table === wingTalentTable && wingTalentIndex) return wingTalentIndex;
    const rowsById = {}, firstByJob = {}, maxByJobColor = {};
    for (const r of (table.getDatas() || [])) {
      if (!r || r.id == null) continue;
      const id = Number(r.id), lv = Number(r.level) || 0;
      (rowsById[id] ||= []).push(r);
      if (lv === 1 && (!r.condition_1 || !r.condition_1.length)) {
        (firstByJob[Number(r.job_type)] ||= []).push(r);
      }
      const key = Number(r.job_type) + ':' + Number(r.color_type);
      if (!maxByJobColor[key] || id > maxByJobColor[key]) maxByJobColor[key] = id;
    }
    for (const id in rowsById) rowsById[id].sort((a, b) => Number(a.level) - Number(b.level));
    wingTalentTable = table;
    wingTalentIndex = { rowsById, firstByJob, maxByJobColor };
    return wingTalentIndex;
  };
  const wingTalentActive = (id, tabData, idx) => {
    const rows = idx.rowsById[id];
    if (!rows || !rows.length) return false;
    const getLv = tid => Number(tabData.talents[tid]) || 0;
    if (getLv(id) > 0) return true;
    const first = rows[0];
    const maxTalent = (job, color) => idx.maxByJobColor[Number(job) + ':' + Number(color)] || 0;
    const levFull = () => {
      if (maxTalent(first.job_type, first.color_type) === id) {
        let cnt = 0;
        for (let job = 1; job <= 4; job++) for (let color = 1; color <= 3; color++) {
          const m = maxTalent(job, color);
          if (m && getLv(m) > 0) cnt++;
        }
        if (cnt >= (wingCfg().talentLimit || 4)) return false;
      }
      return true;
    };
    const cond1 = first.condition_1 || [];
    if (!cond1.length) {
      for (const f of (idx.firstByJob[Number(first.job_type)] || [])) {
        if (getLv(f.id) > 0) {
          const m = maxTalent(f.job_type, f.color_type);
          if (m && getLv(m) === 0) return false;
        }
      }
      return true;
    }
    for (const key of ['condition_1', 'condition_2']) {
      const cond = first[key] || [];
      if (!cond.length) continue;
      let ok = true;
      for (const c of cond) {
        if (!Array.isArray(c)) continue;
        if (getLv(Number(c[0])) < Number(c[1])) { ok = false; break; }
      }
      if (ok) return levFull();
    }
    return false;
  };
  const autoWingTick = () => {
    if (!state.autoWing || !canSend()) return;
    ensureWingGlobal();
    const nm = window.netManager, now = Date.now();
    if (now < wing.cooldownUntil) return;
    if (wing.pending) {
      if (now - wing.pending.at > 3000) {
        const p = wing.pending;
        wing.pending = null;
        if (p && p.id != null) {
          const prefix = p.type === 'feather' ? 'f' : p.type === 'skin' ? 's' : p.type === 'talent' ? 't' : '';
          if (prefix) wing.blocked[prefix + p.id] = now + 15000;
        }
        wing.lastReq = 0;
        wing.cooldownUntil = now + 500;
      } else return;
    }
    if (!wing.loaded) {
      if (now - wing.lastReq > 3000) { wing.lastReq = now; try { nm.send('wing.wing_info_c2s', {}); } catch {} }
      wing.status = 'Chờ dữ liệu đeo lưng';
      wing.cooldownUntil = now + 500;
      return;
    }
    if (now - wing.lastReq > 10000) { wing.lastReq = now; try { nm.send('wing.wing_info_c2s', {}); } catch {} }
    if (now - bag.lastReq > 4000) requestBag();
    // 1) bộ sưu tập
    const books = window.configBack_book?.getDatas?.() || [];
    for (const b of books) {
      if (!b || b.id == null) continue;
      const id = Number(b.id);
      if (wing.collections[id]) continue;
      const cond = Array.isArray(b.condition) ? b.condition : [];
      if (!cond.length || !cond.every(dec => wingUnlocked(Number(dec)))) continue;
      wing.pending = { type: 'collection', id, at: now };
      wing.cooldownUntil = now + 320;
      wing.status = `Mở khóa bộ sưu tập ${id}`;
      try { nm.send('wing.wing_collection_active_c2s', { cfg_id: id }); } catch { wing.pending = null; }
      return;
    }
    // 2) lông vũ
    const levelTable = window.configBack_level;
    const featureIds = Object.keys(levelTable?.getDataListByMainKey?.('id') || {}).map(Number).filter(Boolean);
    if (featureIds.length) {
      const total = featureIds.reduce((s, id) => s + (Number(wing.feathers[id]?.level) || 0), 0);
      const thresholds = wingCfg().levels || [140, 200, 250];
      let cap = 0;
      for (const t of thresholds) { if (total < 3 * t) { cap = t; break; } }
      if (!cap) cap = 999;
      const goods1084 = getCount(1084);
      if (goods1084 > 0) {
        for (const id of featureIds) {
          if ((wing.blocked['f' + id] || 0) > now) continue;
          const info = wing.feathers[id] || { level: 0, exp: 0 };
          const lv = Number(info.level) || 0;
          if (lv >= cap) continue;
          const next = levelTable.getDataByKeys?.('id', id, 'level', lv + 1);
          if (!next || Number(next.era_level) === 1) continue;
          let target = next;
          const capRow = levelTable.getDataByKeys?.('id', id, 'level', Math.min(cap, lv + 50));
          if (capRow && Number(capRow.era_level) !== 1) target = capRow;
          const need = Math.max(1, (Number(target.expend_exp) || 0) - (Number(info.exp) || 0));
          const cost = Math.min(goods1084, need);
          if (!(cost > 0)) continue;
          wing.pending = { type: 'feather', id, at: now };
          wing.cooldownUntil = now + 180;
          wing.status = `Nâng lông vũ ${id} (+${cost})`;
          try { nm.send('wing.wing_feather_level_up_c2s', { cfg_id: id, type: 1, cost }); }
          catch { wing.pending = null; }
          return;
        }
      }
    }
    // 3) da / đeo lưng hóa hình
    const skinTable = window.configBack_skin;
    const skinIds = Object.keys(skinTable?.getDataListByMainKey?.('back_id') || {}).map(Number).filter(Boolean);
    for (const id of skinIds) {
      if ((wing.blocked['s' + id] || 0) > now) continue;
      const cur = Number(wing.skins[id]) || 0;
      const rows = skinTable.getDataListByKey?.(id) || [];
      if (!rows.length) continue;
      let maxLv = 0;
      for (const r of rows) maxLv = Math.max(maxLv, Number(r.skin_level) || 0);
      if (cur >= maxLv) continue;
      const next = skinTable.getDataByKeys?.('back_id', id, 'skin_level', cur);
      if (!next || !Array.isArray(next.expend) || !next.expend.length) continue;
      const gid = Number(next.expend[0]?.[0]) || 0, need = Number(next.expend[0]?.[1]) || 0;
      if (!gid || !(need > 0)) continue;
      const have = getCount(gid);
      if (have < need && have + getCount(1511) < need) continue;
      wing.pending = { type: 'skin', id, at: now };
      wing.cooldownUntil = now + 200;
      wing.status = `Nâng đeo lưng ${id} (${cur}→${cur + 1})`;
      try { nm.send('wing.wing_skin_level_up_c2s', { cfg_id: id }); }
      catch { wing.pending = null; }
      return;
    }
    // 4) thiên phú đeo lưng (tab hiện tại)
    const talentTable = window.configBack_talent;
    const idx = wingTalentInfo();
    const tab = Number(wing.curTab) || 1;
    const tabData = wing.tabs[tab];
    if (talentTable && idx && tabData) {
      const available = getCount(1085) - (Number(tabData.count) || 0);
      if (available > 0) {
        const ids = Object.keys(idx.rowsById).map(Number).sort((a, b) => a - b);
        for (const id of ids) {
          if ((wing.blocked['t' + id] || 0) > now) continue;
          const cur = Number(tabData.talents[id]) || 0;
          const rows = idx.rowsById[id];
          if (!rows || cur >= rows.length) continue;
          if (cur === 0 && !wingTalentActive(id, tabData, idx)) continue;
          const next = talentTable.getDataByKeys?.('id', id, 'level', cur + 1);
          if (!next) continue;
          const cost = Array.isArray(next.cost) ? next.cost : [];
          let ok = true;
          for (const c of cost) {
            if (!Array.isArray(c)) continue;
            const gid = Number(c[0]), need = Number(c[1]) || 0;
            if (gid === 1085) { if (need > available) { ok = false; break; } }
            else if (getCount(gid) < need) { ok = false; break; }
          }
          if (!ok) continue;
          wing.pending = { type: 'talent', id, at: now };
          wing.cooldownUntil = now + 150;
          wing.status = `Nâng thiên phú ${id} (${cur}→${cur + 1})`;
          try { nm.send('wing.wing_talent_lev_up_c2s', { type: Number(next.job_type), cfg_id: id, tab }); }
          catch { wing.pending = null; }
          return;
        }
      }
    }
    wing.status = 'Đã nâng tối đa đeo lưng có thể';
    wing.cooldownUntil = now + 1000;
  };

  // ============================================================
  // AUTO BỒI DƯỠNG THÚ BAY: ghép cặp, lấy trứng, ấp, tìm buff
  // ============================================================
  const flyBuffError = () => {
    const ids = [...new Set((state.flyBuffKeep || []).map(Number).filter(Boolean))];
    if (!ids.length) return '';
    if (ids.length > 4) return `Tối đa 4 dòng buff trên 1 thú (đang chọn ${ids.length})`;
    const table = window.configFly_entry;
    const getCfg = id => { try { return table?.getDataByKeys?.('id', id, 'level', 1) || table?.getDataByKey?.(id) || null; } catch { return null; } };
    const infos = ids.map(id => ({ id, cfg: getCfg(id) }));
    for (let i = 0; i < infos.length; i++) for (let j = i + 1; j < infos.length; j++) {
      const a = infos[i], b = infos[j];
      const ca = Array.isArray(a.cfg?.conflict_entry) ? a.cfg.conflict_entry.map(Number) : [];
      const cb = Array.isArray(b.cfg?.conflict_entry) ? b.cfg.conflict_entry.map(Number) : [];
      if (ca.includes(b.id) || cb.includes(a.id)) {
        return `Hai dòng không thể cùng có trên 1 thú: ${a.cfg?.name || a.id} + ${b.cfg?.name || b.id}`;
      }
    }
    return '';
  };
  const updateFlyBuffNote = () => {
    const node = $('flyBuffNote');
    if (!node) return;
    const err = flyBuffError();
    const n = (state.flyBuffKeep || []).length;
    node.textContent = err ? `Lỗi: ${err}` : (n ? `Đã chọn ${n} dòng; tối đa 4 dòng và không xung đột.` : 'Chưa chọn buff.');
  };
  const autoFlyTick = () => {
    if (!state.autoFlyNurture || !canSend()) return;
    const nm = window.netManager, now = Date.now();
    if (fly.done) { fly.status = fly.found ? `Đã ra thú có buff: ${fly.found}` : 'Đã xong'; return; }
    if (now < fly.cooldownUntil) return;
    try { window.uiMgr?.getOpenView?.('FlyPetEggGetView')?.close?.(); } catch {}
    if (fly.pending) {
      if (now - fly.pending.at > 3000) { fly.pending = null; fly.lastReq.base = 0; fly.cooldownUntil = now + 600; }
      else return;
    }
    if (now - bag.lastReq > 4000) requestBag();
    if (now - (fly.lastReq.base || 0) > 2500) { fly.lastReq.base = now; try { nm.send('fly.fly_hybrid_base_info_c2s', {}); } catch {} }
    if (now - (fly.lastReq.egg || 0) > 8000) { fly.lastReq.egg = now; try { nm.send('fly.fly_egg_info_c2s', {}); } catch {} }
    if (now - (fly.lastReq.pet || 0) > 8000 || (fly.reqPetAt && now >= fly.reqPetAt)) {
      fly.reqPetAt = 0; fly.lastReq.pet = now;
      try { nm.send('fly.fly_pet_info_c2s', {}); } catch {}
    }
    if (!fly.loaded.use && now - (fly.lastReq.use || 0) > 15000) { fly.lastReq.use = now; try { nm.send('fly.fly_hybrid_shelves_info_c2s', {}); } catch {} }
    if (!fly.loaded.base) { fly.status = 'Chờ dữ liệu căn cứ'; fly.cooldownUntil = now + 500; return; }
    const desired = new Set((state.flyBuffKeep || []).map(Number));
    if (!desired.size) { fly.status = 'Chọn buff thú bay cần tìm'; fly.cooldownUntil = now + 1000; return; }
    const buffErr = flyBuffError();
    if (buffErr) { fly.status = 'Lỗi: ' + buffErr; fly.cooldownUntil = now + 1000; return; }
    const entrySet = p => new Set((Array.isArray(p?.entry_list) ? p.entry_list : []).map(e => Number(e?.k)));
    const hasAllDesired = (p) => {
      const s = entrySet(p);
      for (const id of desired) if (!s.has(id)) return false;
      return true;
    };
    // Túi thú bay đầy: tự xóa thú không mang buff đã chọn
    if (fly.delPending) {
      if (now - fly.delPending.at > 3000) { fly.delPending = null; fly.cooldownUntil = now + 600; }
      else return;
    }
    if (Object.keys(fly.pets).length >= FLY_PET_MAX - 10) {
      const busyDel = new Set();
      for (const h of Object.values(fly.homes)) {
        if (!h) continue;
        if (Number(h.state) === 1 || Number(h.state) === 2) {
          if (h.fly_a?.id) busyDel.add(h.fly_a.id);
          if (h.fly_b?.id) busyDel.add(h.fly_b.id);
        }
      }
      for (const id in fly.use) { const u = fly.use[id]; if (u && (Number(u.state) === 1 || Number(u.state) === 2)) busyDel.add(Number(id)); }
      for (const id in fly.usePet) { const u = fly.usePet[id]; if (u && Number(u.state) === 1) busyDel.add(Number(id)); }
      const unwanted = Object.values(fly.pets).filter(p => {
        if (!p || p.id == null) return false;
        if (busyDel.has(p.id) || Number(p.fight) === 1) return false;
        if (Number(p.is_lock) === 1) return false;
        if (Array.isArray(p.ext) && p.ext.some(x => Number(x?.k) === 2 && Number(x?.v) === 1)) return false;
        const s = entrySet(p);
        for (const id of desired) if (s.has(id)) return false;
        return true;
      }).map(p => p.id);
      if (unwanted.length) {
        const ids = unwanted.slice(0, 50);
        fly.delPending = { ids, at: now };
        fly.cooldownUntil = now + 500;
        fly.status = `Túi thú bay đầy: xóa ${ids.length} thú không buff`;
        try { nm.send('fly.fly_pet_resolve_c2s', { id: ids }); }
        catch { fly.delPending = null; }
        return;
      }
    }
    if (fly.hatchPending.length) {
      for (const id of [...fly.hatchPending]) {
        const pet = fly.pets[id];
        if (!pet) continue;
        fly.hatchPending = fly.hatchPending.filter(x => x !== id);
        if (hasAllDesired(pet)) {
          const cfg = window.configFly?.getDataByKey?.(pet.config_id);
          fly.found = cfg?.name || ('#' + pet.config_id);
          fly.done = true;
          fly.status = `Đã ra thú đủ buff: ${fly.found}`;
          fly.cooldownUntil = now + 1000;
          return;
        }
      }
      if (fly.hatchPending.length && now - (fly.hatchAt || 0) > 8000) fly.hatchPending = [];
    }
    // 1) thu hoạch trứng từ căn cứ
    const homes = Object.values(fly.homes).sort((a, b) => Number(a.id) - Number(b.id));
    for (const h of homes) {
      if (!h || h.id == null) continue;
      const stateNum = Number(h.state) || 0;
      const end = Number(h.end_time) || 0;
      if (stateNum === 2 || (stateNum === 1 && end > 0 && end <= serverNow() + 1)) {
        fly.pending = { type: 'get', id: h.id, at: now };
        fly.cooldownUntil = now + 500;
        fly.status = `Thu hoạch căn cứ ${h.id}`;
        try { nm.send('fly.fly_hybrid_get_c2s', { id: h.id }); } catch { fly.pending = null; }
        return;
      }
    }
    // 2) ấp trứng
    const eggIds = Object.values(fly.eggs).filter(e => e && e.id != null).map(e => e.id);
    if (eggIds.length) {
      const ids = eggIds.slice(0, 100);
      fly.pending = { type: 'hatch', at: now };
      fly.cooldownUntil = now + 400;
      fly.status = `Đang ấp ${ids.length} trứng`;
      try { nm.send('fly.fly_egg_incubate_c2s', { id: ids }); } catch { fly.pending = null; }
      return;
    }
    // 3) bắt đầu bồi dưỡng ở căn cứ trống
    const busy = new Set();
    for (const h of homes) {
      if (!h) continue;
      if (Number(h.state) === 1 || Number(h.state) === 2) {
        if (h.fly_a?.id) busy.add(h.fly_a.id);
        if (h.fly_b?.id) busy.add(h.fly_b.id);
      }
    }
    for (const id in fly.use) { const u = fly.use[id]; if (u && (Number(u.state) === 1 || Number(u.state) === 2)) busy.add(Number(id)); }
    for (const id in fly.usePet) { const u = fly.usePet[id]; if (u && (Number(u.state) === 1 || Number(u.state) === 2)) busy.add(Number(id)); }
    const freeHome = homes.find(h => h && Number(h.state) === 0 && !(h.fly_b && h.fly_b.id) && !(h.fly_a && h.fly_a.id));
    if (!freeHome) { fly.status = 'Đang chờ căn cứ rảnh'; fly.cooldownUntil = now + 800; return; }
    const pets = Object.values(fly.pets).filter(p => p && p.id != null && !busy.has(p.id) && p.config_id != null);
    const buffCount = p => { const s = entrySet(p); let n = 0; for (const id of desired) if (s.has(id)) n++; return n; };
    const unionCovers = (a, b) => {
      const s = new Set([...entrySet(a), ...entrySet(b)]);
      for (const id of desired) if (!s.has(id)) return false;
      return true;
    };
    const typeOf = p => { try { return Number(window.configFly?.getDataByKey?.(p.config_id)?.type); } catch { return NaN; } };
    const costItem = t => ({ 0: 1163, 1: 1822, 2: 1859 })[t] || 0;
    for (const t of [0, 1, 2]) {
      const item = costItem(t);
      if (!item || getCount(item) <= 0) continue;
      const list = pets.filter(p => typeOf(p) === t).sort((a, b) =>
        buffCount(b) - buffCount(a) ||
        (Number(b.quality) || 0) - (Number(a.quality) || 0) ||
        (Number(b.generation) || 0) - (Number(a.generation) || 0) ||
        (Number(b.growth) || 0) - (Number(a.growth) || 0) ||
        (Number(b.level) || 0) - (Number(a.level) || 0));
      let a = null, b = null, bestScore = -1;
      for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
        if (!unionCovers(list[i], list[j])) continue;
        const score = buffCount(list[i]) * 100 + buffCount(list[j]) * 100 +
          (Number(list[i].quality) || 0) + (Number(list[j].quality) || 0) +
          (Number(list[i].generation) || 0) * 0.01 + (Number(list[j].generation) || 0) * 0.01;
        if (score > bestScore) { bestScore = score; a = list[i]; b = list[j]; }
      }
      if (!a || !b) continue;
      fly.pending = { type: 'start', base: freeHome.id, at: now };
      fly.cooldownUntil = now + 800;
      fly.status = `Bồi dưỡng căn cứ ${freeHome.id}`;
      try { nm.send('fly.fly_hybrid_start_c2s', { base_id: freeHome.id, fly_a_id: a.id, fly_b_id: b.id }); }
      catch { fly.pending = null; }
      return;
    }
    fly.status = 'Chưa có cặp bố mẹ mang đủ các buff đã chọn';
    fly.cooldownUntil = now + 1500;
  };

  // ============================================================
  // AUTO TÂN TRANG THÚ CƯỠI: nâng max exp/lv tất cả xe ở chỗ đỗ
  // ============================================================
  const autoParkingMountTick = () => {
    if (!state.autoParkingMount || !canSend()) return;
    const nm = window.netManager, now = Date.now();
    if (now < park.cooldownUntil) return;
    if (park.pending) {
      if (now - park.pending.at > 3000) {
        const p = park.pending;
        park.pending = null;
        if (p && p.id != null) park.blocked[p.id] = now + 12000;
        park.lastReq = 0;
        park.cooldownUntil = now + 600;
      } else return;
    }
    if (now - park.lastReq > 8000) {
      park.lastReq = now;
      try { nm.send('car_park.car_park_car_info_c2s', {}); } catch {}
    }
    if (now - bag.lastReq > 4000) requestBag();
    if (!park.loaded) { park.status = 'Chờ dữ liệu thú cưỡi'; park.cooldownUntil = now + 600; return; }
    if (!levels.mountTalent.info && now - (park.mountReq || 0) > 8000) {
      park.mountReq = now;
      try { nm.send('mount.mount_info_c2s', {}); } catch {}
    }
    const have = getCount(203);
    if (have <= 0) { park.status = 'Hết Hướng dẫn đổi trang phục'; park.cooldownUntil = now + 2000; return; }
    const table = window.configParking_mount;
    if (!table?.getDataListByKey) return;
    const skinList = levels.mountTalent.info?.skin_list;
    const owned = Array.isArray(skinList) && skinList.length ? new Set(skinList.map(x => Number(x?.k)).filter(Boolean)) : null;
    const ids = Object.keys(park.cars).map(Number).filter(Boolean).sort((a, b) => a - b);
    for (const id of ids) {
      if ((park.blocked[id] || 0) > now) continue;
      if (owned && !owned.has(id)) continue;
      const car = park.cars[id];
      if (!car) continue;
      const rows = table.getDataListByKey(id);
      if (!rows || !rows.length) continue;
      let maxRow = rows[0];
      for (const r of rows) if ((Number(r.level) || 0) >= (Number(maxRow.level) || 0)) maxRow = r;
      const maxLv = Number(maxRow.level) || 0;
      const maxExp = Number(maxRow.expend) || 0;
      const lv = Number(car.car_lev) || 0;
      const exp = Number(car.car_exp) || 0;
      if (lv >= maxLv || exp >= maxExp) continue;
      const remain = maxExp - exp;
      if (remain <= 0) continue;
      const cost = Math.min(have, Math.max(1, Math.ceil(remain / 2000)), 999);
      if (!(cost > 0)) continue;
      park.pending = { id, at: now };
      park.cooldownUntil = now + 250;
      park.status = `Tân trang thú cưỡi ${id} (+${cost * 2000} exp)`;
      try { nm.send('car_park.car_park_car_up_c2s', { mount_id: id, cost_num: cost }); }
      catch { park.pending = null; }
      return;
    }
    park.status = 'Đã max exp/lv tất cả thú cưỡi';
    park.cooldownUntil = now + 1500;
  };

  // ============================================================
  // AUTO PHỤ MA: kiểm tra buff đã chọn, bán/phân tách phụ ma dưới rarity
  // ============================================================
  const gemAttrName = (id) => {
    try { return window.configAttribute?.getDataByKey?.(Number(id))?.name || ('#' + id); } catch { return '#' + id; }
  };
  const gemTargetLabel = t => `${gemAttrName(t.main)} + [${(t.subs || []).map(gemAttrName).join(', ')}]`;
  const gemMatchesTarget = (g, t, minQ) => {
    if (!g || !t) return false;
    if ((Number(g.quality) || 0) < minQ) return false;
    const base = Number(g.base_attr?.[0]?.k);
    if (!Number.isFinite(base) || base !== Number(t.main)) return false;
    const have = [...new Set((g.rand_attr || []).map(a => Number(a?.k)).filter(Boolean))].sort((a, b) => a - b);
    const want = [...new Set((t.subs || []).map(Number).filter(Boolean))].sort((a, b) => a - b);
    if (!want.length || have.length !== want.length) return false;
    for (let i = 0; i < want.length; i++) if (have[i] !== want[i]) return false;
    return true;
  };
  const gemSuitRelated = {
    2009: [2008, 1038, 4003, 2009],
    2011: [2010, 2011],
    2033: [1045, 1038, 2033],
    2020: [1047, 4003, 2020],
    2031: [2018, 2031],
    2030: [2017, 2030],
    2023: [2022, 2023]
  };
  const gemSuitBonusFallback = { 101: 2031, 102: 2030, 103: 2023, 104: 2009, 105: 2011, 106: 2033, 107: 2020 };
  const gemSuitSig = (list) => [...new Set((list || []).map(Number).filter(Boolean))].sort((a, b) => a - b).join(',');
  const gemPendingTargets = () => (Array.isArray(state.gemTargets) ? state.gemTargets : []).filter(t => t && !t.done);
  const gemDesiredSuits = (targets) => {
    const pending = (targets || []).filter(t => t && !t.done);
    if (!pending.length) return [];
    const suits = [];
    try {
      for (const row of (window.configArtifact_gemsets?.getDatas?.() || [])) {
        const id = Number(row?.id) || 0;
        if (!id) continue;
        const bonuses = new Set();
        for (const pair of [...(row?.bonus2_attr || []), ...(row?.bonus4_attr || [])]) {
          const b = Array.isArray(pair) ? Number(pair[0]) : Number(pair);
          if (b) bonuses.add(b);
        }
        if (!bonuses.size && gemSuitBonusFallback[id]) bonuses.add(gemSuitBonusFallback[id]);
        suits.push({ id, bonuses: [...bonuses] });
      }
    } catch {}
    if (!suits.length) {
      for (const id of Object.keys(gemSuitBonusFallback)) suits.push({ id: Number(id), bonuses: [gemSuitBonusFallback[id]] });
    }
    const score = new Map();
    pending.forEach((t, i) => {
      const weight = Math.max(1, 6 - Math.min(5, i));
      const want = new Map();
      const main = Number(t.main) || 0;
      if (main) want.set(main, (want.get(main) || 0) + 3);
      for (const s of (t.subs || [])) {
        const a = Number(s) || 0;
        if (a) want.set(a, (want.get(a) || 0) + 1);
      }
      for (const s of suits) {
        let hit = 0;
        for (const [attr, mult] of want) {
          const related = s.bonuses.map(b => gemSuitRelated[b] || [b]);
          if (related.some(list => list.includes(attr))) hit += mult;
        }
        if (hit) score.set(s.id, (score.get(s.id) || 0) + hit * weight);
      }
    });
    if (!score.size) return [];
    const chosen = [...score.entries()].sort((a, b) => b[1] - a[1] || a[0] - b[0]).map(e => e[0]).slice(0, 4);
    for (const s of suits) {
      if (chosen.length >= 4) break;
      if (!chosen.includes(s.id)) chosen.push(s.id);
    }
    return chosen.sort((a, b) => a - b);
  };
  const gemSyncSuit = (targets, now = Date.now()) => {
    const pending = (targets || []).filter(t => t && !t.done);
    if (!pending.length) return true;
    const desired = gemDesiredSuits(pending);
    const sig = desired.join(',');
    if (gem.suitSig === sig) {
      if (gem.suitPending && gem.suitPending.sig === sig) gem.suitPending = null;
      return true;
    }
    if (gem.suitPending) {
      if (now - gem.suitPending.at < 1500) return false;
      gem.suitPending = null;
    }
    if (gem.suitLastSent && gem.suitLastSent.sig === sig && now - gem.suitLastSent.at < 4000) return false;
    gem.suitPending = { sig, at: now };
    gem.suitLastSent = { sig, at: now };
    try { window.netManager.send('artifact_gem.artifact_gem_choose_suit_c2s', { suit_list: desired }); }
    catch { gem.suitPending = null; return false; }
    return false;
  };
  const autoGemTick = () => {
    if (!state.autoArtifactGem || !canSend()) return;
    const nm = window.netManager, now = Date.now();
    if (now < gem.cooldownUntil) return;
    if (gem.pending) {
      if (now - gem.pending.at > 4000) {
        gem.pending = null;
        gem.lastReq = 0;
        gem.cooldownUntil = now + 700;
      } else return;
    }
    if (now - gem.lastReq > 8000) {
      gem.lastReq = now;
      try { nm.send('artifact_gem.artifact_gem_info_c2s', {}); } catch {}
    }
    if (now - bag.lastReq > 4000) requestBag();
    try { window.uiMgr?.getOpenView?.('GoodsGetView')?.close?.(); } catch {}
    if (!gem.loaded) { gem.status = 'Chờ dữ liệu phụ ma'; gem.cooldownUntil = now + 500; return; }
    const minQ = Number(state.gemQuality) || 8;
    const targets = Array.isArray(state.gemTargets) ? state.gemTargets : (state.gemTargets = []);
    let pending = targets.filter(t => t && !t.done);
    let justFound = null;
    for (const g of Object.values(gem.list)) {
      if (!g) continue;
      for (const t of pending) {
        if (!gemMatchesTarget(g, t, minQ)) continue;
        t.done = true; t.kept = g.id;
        gem.found[g.id] = true;
        justFound = { t, g };
        save();
        break;
      }
      if (justFound) break;
    }
    if (justFound) {
      gem.status = `Đã kiếm được: ${gemTargetLabel(justFound.t)} · chuyển mục tiêu tiếp theo`;
      gem.cooldownUntil = now + 220;
      pending = targets.filter(t => t && !t.done);
      refreshGemTargets();
    }
    let suitNote = '';
    if (pending.length) {
      gemSyncSuit(pending, now);
      const desired = gemDesiredSuits(pending);
      suitNote = desired.length ? ` · bộ ${desired.join(',')}` : ' · bộ ngẫu nhiên';
    }
    const keepIds = new Set();
    for (const t of targets) {
      if (!t) continue;
      if (t.kept) keepIds.add(Number(t.kept));
      if (!t.done) {
        for (const g of Object.values(gem.list)) if (g && gemMatchesTarget(g, t, minQ)) keepIds.add(Number(g.id));
      }
    }
    const sell = [];
    for (const id in gem.list) {
      const g = gem.list[id];
      if (!g) continue;
      if (gem.equipped[g.id] || Number(g.is_lock) === 1 || Number(g.pos) > 0) continue;
      if (keepIds.has(Number(g.id))) continue;
      if (targets.length) sell.push(g.id);
    }
    sell.sort((a, b) => (Number(gem.list[a]?.quality) || 0) - (Number(gem.list[b]?.quality) || 0) || a - b);
    if (sell.length) {
      const ids = sell.slice(0, 50);
      gem.pending = { type: 'split', ids, at: now };
      gem.cooldownUntil = now + 300;
      gem.status = `Bán ${ids.length} phụ ma không đúng yêu cầu`;
      try { nm.send('artifact_gem.artifact_gem_split_c2s', { cost_list: ids }); }
      catch { gem.pending = null; }
      return;
    }
    if (!targets.length) gem.status = 'Thêm mục tiêu phụ ma ở tab Giữ buff';
    else if (!pending.length) gem.status = 'Đã kiếm đủ phụ ma yêu cầu';
    else if (!justFound) gem.status = `Đang kiếm: ${gemTargetLabel(pending[0])} · giữ ${keepIds.size}${suitNote}`;
    gem.cooldownUntil = now + 800;
  };

  // ============================================================
  // AUTO THỦ HỘ LINH: ghép mục tiêu, nâng max 5 sao, tái tạo max % bảng giữ
  // ============================================================
  let spiritCostGlobal = null, spiritCostTried = false;
  const spiritCostCfg = () => {
    if (!spiritCostTried) {
      spiritCostTried = true;
      try {
        Promise.resolve(window.System.import('chunks:///_virtual/ConfigGlobal.ts')).then(m => {
          const cg = m?.ConfigGlobal || m?.default;
          if (Array.isArray(cg?.spirit_attrbonus_cost)) spiritCostGlobal = cg.spirit_attrbonus_cost;
        }).catch(() => {});
      } catch {}
    }
    return Array.isArray(spiritCostGlobal) ? spiritCostGlobal : [1331, 1];
  };
  let spiritAffixMaxTable = null, spiritAffixMaxMap = null;
  const spiritAffixMax = (attrId, group) => {
    const table = window.configSpirit_attrbonus_affix;
    if (!table?.getDatas) return 0;
    if (spiritAffixMaxTable !== table || !spiritAffixMaxMap) {
      spiritAffixMaxTable = table;
      spiritAffixMaxMap = new Map();
      for (const r of (table.getDatas() || [])) {
        if (!r) continue;
        const key = Number(r.affix_group) + ':' + Number(r.attr_id);
        const v = Number(r.value?.[1]) || 0;
        if (v > (spiritAffixMaxMap.get(key) || 0)) spiritAffixMaxMap.set(key, v);
      }
    }
    return spiritAffixMaxMap.get(Number(group) + ':' + Number(attrId)) || 0;
  };
  const spiritAutoCond = (group) => {
    try {
      if (!ownRoleId) return null;
      const raw = localStorage.getItem('spiritAuto_' + Number(group) + '_' + ownRoleId);
      if (!raw) return null;
      const c = JSON.parse(raw);
      if (!c || (!c.toggleQuality && !c.toggleAttr)) return null;
      return {
        quality: Number(c.quality) || 1,
        toggleQuality: !!c.toggleQuality,
        toggleAttr: !!c.toggleAttr,
        attrList: Array.isArray(c.attrList) ? c.attrList.map(Number) : []
      };
    } catch { return null; }
  };
  const spiritCandidateOk = (affixId, attrList) => {
    try {
      if (!affixId || !Array.isArray(attrList) || !attrList.length) return false;
      const cfg = window.configSpirit_attrbonus_affix?.getDataByKey?.(Number(affixId));
      const attr = attrList[0];
      if (!cfg || !attr) return false;
      const cond = spiritAutoCond(cfg.affix_group);
      if (!cond) return false;
      const k = Number(attr.k), v = Number(attr.v);
      if (cond.toggleQuality && cond.toggleAttr) {
        if (!(Number(cfg.quality) >= cond.quality && cond.attrList.includes(k))) return false;
      } else if (cond.toggleQuality) {
        if (!(Number(cfg.quality) >= cond.quality)) return false;
      } else if (cond.toggleAttr) {
        if (!cond.attrList.includes(k)) return false;
      }
      const max = spiritAffixMax(k, cfg.affix_group);
      return max > 0 && v >= max;
    } catch { return false; }
  };
  const spiritBattleIds = () => {
    const out = new Set();
    for (const tab in spirit.tabs) {
      const id = Number(spirit.tabs[tab]?.spirit_id);
      if (id > 0) out.add(id);
    }
    return out;
  };
  const spiritCfg = (id) => { try { return window.configSpirit?.getDataByKey?.(Number(id)) || null; } catch { return null; } };
  const spiritMaxLevel = (cfgId) => {
    let max = 0;
    try { for (const r of (window.configSpirit_level?.getDatas?.() || [])) if (Number(r?.spirit_id) === Number(cfgId)) max = Math.max(max, Number(r.spirit_level) || 0); } catch {}
    return max || 5;
  };
  const spiritFindTarget = (cfgId) => {
    const arr = Object.values(spirit.spirits).filter(s => s && Number(s.config_id) === Number(cfgId));
    arr.sort((a, b) => (Number(b.level) || 0) - (Number(a.level) || 0) || Number(a.id) - Number(b.id));
    return arr[0] || null;
  };
  const spiritLevelRow = (cfgId, level) => {
    try { return window.configSpirit_level?.getDataByKeys?.('spirit_id', Number(cfgId), 'spirit_level', Number(level)) || null; } catch { return null; }
  };
  const spiritEligible = (s, ctx) => {
    if (!s || s.id == null) return false;
    if (ctx.targetId && s.id === ctx.targetId) return false;
    if (ctx.used.has(s.id)) return false;
    if (Number(s.is_lock) === 1 || ctx.battle.has(s.id)) return false;
    return true;
  };
  const spiritSpecMatch = (s, spec) => {
    if (!s || Number(s.level) !== Number(spec.level)) return false;
    if (spec.cfgId) return Number(s.config_id) === Number(spec.cfgId);
    const cfg = spiritCfg(s.config_id);
    return !!cfg && Number(cfg.quality) === Number(spec.quality);
  };
  const spiritSpecName = (spec) => {
    if (spec.cfgId) return spiritCfg(spec.cfgId)?.mame || ('#' + spec.cfgId);
    return `chất lượng ${spec.quality} Lv.${spec.level}`;
  };
  const spiritPartOf = (cfgId) => {
    try {
      const cfg = spiritCfg(cfgId);
      const part = cfg?.spirit_part_amount?.[0];
      if (!Array.isArray(part)) return null;
      return { gid: Number(part[0]), need: Number(part[1]) || 50 };
    } catch { return null; }
  };
  const spiritCraftRows = () => {
    try { return window.configSpirit_craft?.getDatas?.() || []; } catch { return []; }
  };
  const spiritCraftForTarget = (cfgId) => {
    for (const c of spiritCraftRows()) {
      if (!c || Number(c.craft_type) !== 1) continue;
      const t = c.spirit_target_id;
      if (Array.isArray(t) && Number(t[0]) === Number(cfgId)) return c;
    }
    return null;
  };
  const spiritCraftCandidates = (spec) => {
    const rows = spiritCraftRows();
    if (spec.cfgId) { const c = spiritCraftForTarget(spec.cfgId); return c ? [c] : []; }
    const q = Number(spec.quality);
    if (q === 2) return rows.filter(c => Number(c?.craft_type) === 2 && Array.isArray(c.spirit_target_id) && Number(c.spirit_target_id[0]) === 2);
    if (q === 3) return rows.filter(c => Number(c?.craft_type) === 2 && Array.isArray(c.spirit_target_id) && Number(c.spirit_target_id[0]) === 3);
    if (q >= 4 && q <= 6) return rows.filter(c => Number(c?.craft_type) === 1 && Array.isArray(c.spirit_target_id) && Number(spiritCfg(c.spirit_target_id[0])?.quality) === q);
    return [];
  };
  const spiritSpecificScore = (sid, ctx, depth = 0) => {
    if (!sid || depth > 5) return 0;
    if (Object.values(spirit.spirits).some(m => spiritEligible(m, ctx) && Number(m.config_id) === sid && Number(m.level) === 1)) return 8;
    const part = spiritPartOf(sid);
    if (part && getCount(part.gid) >= part.need) return 6;
    const craft = spiritCraftForTarget(sid);
    if (craft) {
      let best = 0;
      for (const entry of (craft.minor_craft_material || [])) {
        if (!Array.isArray(entry) || Number(entry[0]) !== 1 || !Array.isArray(entry[1])) continue;
        const sub = spiritSpecificScore(Number(entry[1][0]), ctx, depth + 1) - 1;
        if (sub > best) best = sub;
      }
      if (best > 0) return best;
    }
    const cfg = spiritCfg(sid);
    if (cfg && Number(cfg.quality) <= 3) return 1;
    return 0;
  };
  const spiritRecipeScore = (craft, ctx) => {
    let score = 0;
    for (const entry of (craft?.minor_craft_material || [])) {
      if (!Array.isArray(entry) || Number(entry[0]) !== 1 || !Array.isArray(entry[1])) continue;
      const sid = Number(entry[1][0]);
      score += spiritSpecificScore(sid, ctx, 0);
    }
    try {
      const tgt = Number(craft?.spirit_target_id?.[0]) || 0;
      const cfg = tgt ? spiritCfg(tgt) : null;
      if (cfg && Number(cfg.quality) === 6) {
        const owned = Object.values(spirit.spirits).some(m => Number(m.config_id) === tgt);
        if (!owned) score += 1;
      }
    } catch {}
    return score;
  };
  const spiritActivateShards = (spec, ctx, now) => {
    const cfgs = [];
    try {
      for (const r of (window.configSpirit?.getDatas?.() || [])) {
        if (!r || r.spirit_id == null) continue;
        if (spec.cfgId) { if (Number(r.spirit_id) !== Number(spec.cfgId)) continue; }
        else if (Number(r.quality) !== Number(spec.quality)) continue;
        cfgs.push(r);
      }
    } catch {}
    let best = null, bestCount = 0;
    for (const cfg of cfgs) {
      const part = spiritPartOf(cfg.spirit_id);
      if (!part || !(part.need > 0)) continue;
      const count = Math.floor(getCount(part.gid) / part.need);
      if (count > bestCount) { best = { cfg, part }; bestCount = count; }
    }
    if (!best || !(bestCount > 0)) return false;
    const room = Math.max(0, 900 - Object.keys(spirit.spirits).length);
    const count = Math.min(bestCount, room, 30);
    if (!(count > 0)) return false;
    spirit.pending = { type: 'active', id: Number(best.cfg.spirit_id), at: now };
    spirit.cooldownUntil = now + 380;
    spirit.status = `Kích hoạt ${best.cfg.mame || best.cfg.spirit_id} x${count}`;
    try { window.netManager.send('spirit.spirit_active_c2s', { active_list: [{ k: Number(best.cfg.spirit_id), v: count }] }); }
    catch { spirit.pending = null; return false; }
    return true;
  };
  const spiritDrawTickets = (now) => {
    const have = getCount(1330);
    if (!(have > 0)) return false;
    let cost = 1;
    try { cost = Number(window.configSpirit_draw?.getDataByKey?.(1)?.cost?.[1]) || 1; } catch {}
    const room = Math.max(0, 900 - Object.keys(spirit.spirits).length);
    const n = Math.min(100, Math.floor(have / Math.max(1, cost)), room);
    if (!(n > 0)) return false;
    spirit.pending = { type: 'draw', at: now };
    spirit.cooldownUntil = now + 900;
    spirit.status = `Triệu hồi thủ hộ linh x${n}`;
    try { window.netManager.send('spirit.spirit_draw_c2s', { draw_id: 1, count: 10000 + n }); }
    catch { spirit.pending = null; return false; }
    return true;
  };

  const spiritEnsureSpirit = (spec, ctx, now) => {
    if (!spec || !(Number(spec.level) > 0)) return { ok: false, reason: 'Yêu cầu không hợp lệ' };
    if ((ctx.depth || 0) > 24) return { ok: false, reason: 'Đang chuẩn bị nguyên liệu' };
    let best = null;
    for (const s of Object.values(spirit.spirits)) {
      if (!spiritEligible(s, ctx)) continue;
      if (!spiritSpecMatch(s, spec)) continue;
      if (!best || Number(s.level) > Number(best.level) || (Number(s.level) === Number(best.level) && s.id < best.id)) best = s;
    }
    if (best) { ctx.used.add(best.id); return { ok: true, id: best.id }; }
    if (Number(spec.level) > 1) {
      const lowers = Object.values(spirit.spirits).filter(s => {
        if (!spiritEligible(s, ctx)) return false;
        if (Number(s.level) >= Number(spec.level)) return false;
        if (spec.cfgId) return Number(s.config_id) === Number(spec.cfgId);
        return Number(spiritCfg(s.config_id)?.quality) === Number(spec.quality);
      });
      lowers.sort((a, b) => Number(b.level) - Number(a.level) || a.id - b.id);
      if (lowers.length) {
        const res = spiritTryLevelUpOne(lowers[0], ctx, now);
        if (res.sent) return res;
        return res;
      }
    }
    if (spiritActivateShards(spec, ctx, now)) return { sent: true };
    let lastReason = '';
    const cands = spiritCraftCandidates(spec);
    if (cands.length) {
      cands.sort((a, b) => spiritRecipeScore(b, ctx) - spiritRecipeScore(a, ctx));
      for (const craft of cands) {
        const res = spiritEnsureCraft(craft, ctx, now);
        if (res.sent) return res;
        if (res.ok) return res;
        if (res.reason) lastReason = res.reason;
      }
    }
    if (spec.cfgId) {
      const cfg = spiritCfg(spec.cfgId);
      if (cfg && Number(cfg.quality) <= 3) {
        const q = Number(cfg.quality);
        const crafts = spiritCraftRows().filter(c => Number(c?.craft_type) === 2 && Array.isArray(c.spirit_target_id) && Number(c.spirit_target_id[0]) === q);
        for (const craft of crafts) {
          const res = spiritEnsureCraft(craft, ctx, now);
          if (res.sent) return res;
          if (res.ok) return res;
          if (res.reason) lastReason = res.reason;
        }
      }
    }
    if (spiritDrawTickets(now)) return { sent: true };
    return { ok: false, reason: lastReason || `Chờ thêm ${spiritSpecName(spec)}` };
  };

  const spiritEnsureGoods = (gid, need, ctx, now) => {
    gid = Number(gid); need = Number(need) || 0;
    if (!(need > 0)) return { ok: true };
    const have = getCount(gid);
    if (have >= need) return { ok: true };
    const missing = need - have;
    if ((spirit.goodsBlocked?.[gid] || 0) > now) return { ok: false, reason: `Chờ ${window.configGoods?.getDataByKey?.(gid)?.name || gid}` };
    if (gid !== 1337 && spirit.buyLast && spirit.buyLast.gid === gid) {
      const waited = now - spirit.buyLast.at;
      if (waited < 1600) return { ok: false, reason: `Chờ mua ${window.configGoods?.getDataByKey?.(gid)?.name || gid}` };
      spirit.goodsBlocked[gid] = now + 30000;
      spirit.buyLast = null;
      return { ok: false, reason: `Chờ ${window.configGoods?.getDataByKey?.(gid)?.name || gid}` };
    }
    if (gid === 1337) {
      const targetId = ctx.targetId;
      if (targetId && spirit.spirits[targetId] && Number(spiritCfg(targetId)?.quality) === 6) {
        const craft = spiritCraftForTarget(targetId);
        if (craft) return spiritEnsureCraft(craft, ctx, now, `Ghép trùng ${spiritCfg(targetId)?.mame || targetId} → Linh Huy`);
      }
      return { ok: false, reason: 'Chờ Linh Huy' };
    }
    try {
      const rows = window.configMall?.getDatas?.() || [];
      for (const row of rows) {
        if (!row || !Array.isArray(row.reward)) continue;
        if (!row.reward.some(x => Array.isArray(x) && Number(x[0]) === gid)) continue;
        const price = row.price;
        if (!Array.isArray(price) || !(Number(price[0]) > 0)) continue;
        const cur = Number(price[0]), per = Math.max(1, Number(price[1]) || 1);
        const limit = Number(row.limit) || missing;
        const num = Math.min(missing, Math.max(1, limit), 999);
        if (getCount(cur) < per * num) continue;
        spirit.pending = { type: 'buy', gid, at: now };
        spirit.cooldownUntil = now + 700;
        spirit.status = `Mua ${window.configGoods?.getDataByKey?.(gid)?.name || gid} x${num}`;
        try {
          window.netManager.send('shop.shop_info_c2s', { shop_type: Number(row.type) });
          window.netManager.send('shop.shop_buy_c2s', { shop_type: Number(row.type), shop_id: Number(row.id), num });
          return { sent: true };
        } catch { spirit.pending = null; }
      }
    } catch {}
    return { ok: false, reason: `Chờ ${window.configGoods?.getDataByKey?.(gid)?.name || gid}` };
  };

  const spiritEnsureCraft = (craft, ctx, now, statusLabel) => {
    if (!craft) return { ok: false, reason: 'Không có công thức' };
    const reqs = [];
    const main = craft.main_craft_material;
    if (!Array.isArray(main) || main.length < 2) return { ok: false, reason: 'Công thức lỗi' };
    if (Number(craft.craft_type) === 2) {
      const q = Number(main[0]), lv = Number(main[1]) || 1;
      let needPer = 1;
      for (const entry of (craft.minor_craft_material || [])) {
        if (!Array.isArray(entry) || Number(entry[0]) !== 2 || !Array.isArray(entry[1])) continue;
        if (Number(entry[1][0]) === q && (Number(entry[1][1]) || 1) === lv) needPer += Number(entry[1][2]) || 1;
      }
      const pool = Object.values(spirit.spirits)
        .filter(s => spiritEligible(s, ctx) && Number(s.level) === lv && Number(spiritCfg(s.config_id)?.quality) === q)
        .sort((a, b) => a.id - b.id);
      if (needPer > 1 && pool.length >= needPer) {
        const batches = Math.min(50, Math.floor(pool.length / needPer));
        const list = [];
        let idx = 0;
        for (let b = 0; b < batches; b++) {
          const ids = [];
          for (let i = 0; i < needPer; i++) { const s = pool[idx++]; ids.push(s.id); ctx.used.add(s.id); }
          list.push({ craft_id: Number(craft.id), main_spirit_id: ids[0], id_list: ids.slice(1) });
        }
        spirit.pending = { type: 'craft', at: now, id: 0 };
        spirit.cooldownUntil = now + 320;
        spirit.status = `Ghép thủ hộ linh chất lượng ${q + 1} x${batches}`;
        try {
          window.netManager.send('spirit.spirit_craft_c2s', { craft_list: list });
          return { sent: true };
        } catch { spirit.pending = null; }
      }
    }
    reqs.push({ kind: 0, quality: Number(main[0]), level: Number(main[1]), count: 1 });
    for (const entry of (craft.minor_craft_material || [])) {
      if (!Array.isArray(entry) || !Array.isArray(entry[1])) continue;
      const kind = Number(entry[0]), p = entry[1];
      if (kind === 1) reqs.push({ kind: 1, cfgId: Number(p[0]), level: Number(p[1]), count: Number(p[2]) || 1 });
      else if (kind === 2) reqs.push({ kind: 2, quality: Number(p[0]), level: Number(p[1]), count: Number(p[2]) || 1 });
      else if (kind === 3) reqs.push({ kind: 3, goodsId: Number(p[0]), count: Number(p[1]) || 1 });
    }
    for (const r of reqs) {
      if (r.kind !== 3) continue;
      const res = spiritEnsureGoods(r.goodsId, r.count, ctx, now);
      if (res.sent) return res;
      if (!res.ok) return res;
    }
    const cards = [];
    const childCtx = { used: new Set(ctx.used), battle: ctx.battle, targetId: ctx.targetId, depth: (ctx.depth || 0) + 1 };
    if (childCtx.depth > 24) return { ok: false, reason: 'Đang chuẩn bị nguyên liệu' };
    for (const r of reqs) {
      if (r.kind === 3) continue;
      for (let i = 0; i < r.count; i++) {
        const spec = r.kind === 0 ? { quality: r.quality, level: r.level }
          : r.kind === 1 ? { cfgId: r.cfgId, level: r.level }
          : { quality: r.quality, level: r.level };
        const res = spiritEnsureSpirit(spec, childCtx, now);
        if (res.sent) return res;
        if (!res.ok) return res;
        cards.push(res.id);
        childCtx.used.add(res.id);
      }
    }
    if (!cards.length) return { ok: false, reason: 'Công thức lỗi' };
    const targetCfgId = Number(craft.spirit_target_id?.[0]) || 0;
    spirit.pending = { type: 'craft', at: now, id: targetCfgId };
    spirit.cooldownUntil = now + 380;
    spirit.status = statusLabel || `Ghép ${spiritCfg(targetCfgId)?.mame || targetCfgId}`;
    try {
      window.netManager.send('spirit.spirit_craft_c2s', {
        craft_list: [{ craft_id: Number(craft.id), main_spirit_id: cards[0], id_list: cards.slice(1) }]
      });
    } catch { spirit.pending = null; return { ok: false, reason: 'Lỗi gửi ghép' }; }
    return { sent: true };
  };

  const spiritTryLevelUpOne = (s, ctx, now) => {
    if (!s) return { ok: false, reason: 'Không có thủ hộ linh' };
    if (ctx.used) ctx.used.add(s.id);
    const level = Number(s.level) || 1;
    const max = spiritMaxLevel(s.config_id);
    if (level >= max) return { ok: false, reason: 'Đã max sao' };
    const row = spiritLevelRow(s.config_id, level);
    const cost = row?.expend_cost;
    if (!Array.isArray(cost) || cost.length < 2) return { ok: false, reason: 'Chờ dữ liệu nâng sao' };
    const needTotal = Number(cost[0]) || 0;
    const reqs = Array.isArray(cost[1]) ? cost[1] : [];
    if (!(needTotal > 0)) return { ok: false, reason: 'Chờ dữ liệu nâng sao' };
    let need = needTotal;
    const useIds = [], itemIds = [];
    const goodsReqs = reqs.filter(r => Array.isArray(r) && Number(r[0]) === 2);
    const spiritReqs = reqs.filter(r => Array.isArray(r) && Number(r[0]) === 1);
    for (const r of goodsReqs) {
      if (need <= 0) break;
      const gid = Number(r[1]);
      const use = Math.min(need, getCount(gid));
      if (use > 0) { itemIds.push({ k: gid, v: use }); need -= use; }
    }
    for (const r of spiritReqs) {
      if (need <= 0) break;
      const q = Number(r[1]), lv = Number(r[2]) || 1;
      const cands = Object.values(spirit.spirits).filter(m => m && m.id !== s.id && spiritEligible(m, ctx) && Number(m.level) === lv && Number(spiritCfg(m.config_id)?.quality) === q);
      cands.sort((a, b) => a.id - b.id);
      for (const m of cands) {
        if (need <= 0) break;
        ctx.used.add(m.id);
        useIds.push(m.id); need--;
      }
    }
    let lastReason = '';
    if (need > 0) {
      for (const r of spiritReqs) {
        if (need <= 0) break;
        const q = Number(r[1]), lv = Number(r[2]) || 1;
        for (let guard = 0; guard < 20 && need > 0; guard++) {
          const childCtx = { used: new Set(ctx.used), battle: ctx.battle, targetId: ctx.targetId, depth: (ctx.depth || 0) + 1 };
          const res = spiritEnsureSpirit({ quality: q, level: lv }, childCtx, now);
          if (res.sent) return res;
          if (!res.ok) { if (res.reason) lastReason = res.reason; break; }
          ctx.used.add(res.id);
          useIds.push(res.id); need--;
        }
      }
    }
    if (need > 0) {
      for (const r of goodsReqs) {
        if (need <= 0) break;
        const gid = Number(r[1]);
        const childCtx = { used: new Set(ctx.used), battle: ctx.battle, targetId: ctx.targetId, depth: (ctx.depth || 0) + 1 };
        const res = spiritEnsureGoods(gid, need, childCtx, now);
        if (res.sent) return res;
        if (!res.ok) { if (res.reason) lastReason = res.reason; continue; }
        const use = Math.min(need, getCount(gid));
        if (use > 0) { itemIds.push({ k: gid, v: use }); need -= use; }
      }
    }
    if (need > 0) return { ok: false, reason: lastReason || `Chờ nguyên liệu nâng sao ${spiritCfg(s.config_id)?.mame || s.config_id}` };
    spirit.pending = { type: 'level', id: s.id, at: now };
    spirit.cooldownUntil = now + 380;
    spirit.status = `Nâng sao ${spiritCfg(s.config_id)?.mame || s.config_id} (${level}→${level + 1})`;
    try { window.netManager.send('spirit.spirit_level_c2s', { spirit_id: s.id, use_ids: useIds, item_ids: itemIds }); }
    catch { spirit.pending = null; return { ok: false, reason: 'Lỗi gửi nâng sao' }; }
    return { sent: true };
  };

  const spiritAffixCfg = (id) => { try { return window.configSpirit_attrbonus_affix?.getDataByKey?.(Number(id)) || null; } catch { return null; } };
  const spiritAffixAttrs = (group) => {
    try {
      const set = new Set();
      for (const r of (window.configSpirit_attrbonus_affix?.getDatas?.() || [])) if (r && Number(r.affix_group) === Number(group)) set.add(Number(r.attr_id));
      return [...set].filter(Boolean).sort((a, b) => a - b);
    } catch { return []; }
  };
  const spiritAffixPct = (affixId, attrList) => {
    const cfg = spiritAffixCfg(affixId), a = attrList?.[0];
    if (!cfg || !a) return 0;
    const max = Number(cfg.value?.[1]) || 0;
    return max > 0 ? Number(a.v) / max : 0;
  };
  const spiritBulkPos = (slot, lowest, wanted, attrs) => {
    let bits = 0;
    for (let i = 0; i < attrs.length && i < 16; i++) if (wanted.includes(attrs[i])) bits += 2 ** i;
    return Number(slot) + 64 * (1 + 2 * (Number(lowest) || 0) + 16 * bits);
  };
  const spiritTryReshape = (s, now) => {
    if (!s || !Array.isArray(s.pos_list) || !s.pos_list.length) return false;
    let slotAmount = 0;
    try { slotAmount = Number(spiritLevelRow(s.config_id, s.level)?.slot_amount) || 0; } catch {}
    const positions = s.pos_list.slice().sort((a, b) => Number(a.pos) - Number(b.pos));
    let anyCond = false, pendingSlot = null, allMax = true;
    for (const slot of positions) {
      const pos = Number(slot?.pos);
      if (!(pos > 0)) continue;
      if (slotAmount > 0 && pos > slotAmount) continue;
      let group = 0;
      try { group = Number(window.configSpirit_attrbonus_slot?.getDataByKey?.(pos)?.affix_group) || 0; } catch {}
      if (!group) continue;
      const cond = spiritAutoCond(group);
      const curCfg = spiritAffixCfg(slot.cur_id), curAttr = slot.cur_attr_list?.[0];
      if (cond) anyCond = true;
      const groupAttrs = spiritAffixAttrs(group);
      const wanted = cond && cond.toggleAttr && cond.attrList.length ? cond.attrList.map(Number).filter(a => groupAttrs.includes(a)) : (curAttr ? [Number(curAttr.k)] : []);
      const lowest = cond && cond.toggleQuality ? Number(cond.quality) || 0 : 0;
      const maxVal = curAttr ? spiritAffixMax(curAttr.k, group) : 0;
      const curMaxed = !!(curAttr && curCfg && maxVal > 0 && Number(curAttr.v) >= maxVal
        && (!cond || !cond.toggleQuality || Number(curCfg.quality) >= Number(cond.quality))
        && (!cond || !cond.toggleAttr || cond.attrList.includes(Number(curAttr.k))));
      if (curMaxed) continue;
      allMax = false;
      const candCfg = spiritAffixCfg(slot.reshape_id), candAttr = slot.reshape_attr_list?.[0];
      if (candCfg && candAttr) {
        const candPct = spiritAffixPct(slot.reshape_id, slot.reshape_attr_list);
        const curPct = curCfg && curAttr ? spiritAffixPct(slot.cur_id, slot.cur_attr_list) : 0;
        const curWanted = !cond || !cond.toggleAttr || !cond.attrList.length || (curAttr && cond.attrList.includes(Number(curAttr.k)));
        const candWanted = !cond || !cond.toggleAttr || !cond.attrList.length || cond.attrList.includes(Number(candAttr.k));
        const candQualityOk = !cond || !cond.toggleQuality || Number(candCfg.quality) >= Number(cond.quality);
        const better = candQualityOk && (!curAttr ? true : (candWanted && !curWanted ? true : (candWanted === curWanted && candPct > curPct + 1e-9)));
        const candMax = Number(candAttr.v) >= spiritAffixMax(candAttr.k, group);
        if (better || (candMax && candWanted && candQualityOk)) {
          spirit.pending = { type: 'replace', id: s.id, pos, at: now };
          spirit.cooldownUntil = now + 300;
          spirit.status = `Nhận tái tạo ô ${pos} (${Math.round(spiritAffixPct(slot.reshape_id, slot.reshape_attr_list) * 100)}%)`;
          try { window.netManager.send('spirit.spirit_reshape_replace_c2s', { spirit_id: s.id, pos }); }
          catch { spirit.pending = null; }
          return true;
        }
      }
      if (!pendingSlot) pendingSlot = { pos, group, cond, lowest, wanted, groupAttrs };
      else break;
    }
    if (!pendingSlot) {
      if (!allMax) { spirit.status = 'Chờ dữ liệu ô tái tạo'; spirit.cooldownUntil = now + 700; return false; }
      spirit.status = anyCond ? 'Đã max buff các ô theo bảng giữ' : 'Đã max buff thủ hộ linh';
      return false;
    }
    let stone = 1331, price = 1;
    try {
      const cfg = spiritCostCfg();
      if (Array.isArray(cfg)) { stone = Number(cfg[0]) || stone; price = Math.max(1, Number(cfg[1]) || 1); }
    } catch {}
    const affordable = Math.min(999, Math.floor(getCount(stone) / price));
    if (!(affordable > 0)) { spirit.status = 'Hết đá tái tạo'; spirit.cooldownUntil = now + 2000; return false; }
    const encoded = spiritBulkPos(pendingSlot.pos, pendingSlot.lowest, pendingSlot.wanted, pendingSlot.groupAttrs);
    spirit.pending = { type: 'reshape', id: s.id, pos: pendingSlot.pos, at: now };
    spirit.cooldownUntil = now + 700;
    spirit.status = `Tái tạo x${affordable} ô ${pendingSlot.pos}`;
    try { window.netManager.send('spirit.spirit_reshape_c2s', { spirit_id: s.id, pos: encoded }); }
    catch { spirit.pending = null; }
    return true;
  };

  const spiritAutoSell = (now, targetSpirit, targetCfgId) => {
    const count = Object.keys(spirit.spirits).length;
    if (count < 850) return false;
    if ((spirit.delBlockedUntil || 0) > now) return false;
    const battle = spiritBattleIds();
    const specifics = new Set();
    const seen = new Set();
    const visit = (cfgId) => {
      if (!cfgId || seen.has(cfgId)) return;
      seen.add(cfgId);
      const craft = spiritCraftForTarget(cfgId);
      if (!craft) return;
      for (const entry of (craft.minor_craft_material || [])) {
        if (!Array.isArray(entry) || Number(entry[0]) !== 1 || !Array.isArray(entry[1])) continue;
        const sid = Number(entry[1][0]);
        if (sid) { specifics.add(sid); visit(sid); }
      }
    };
    if (targetCfgId) visit(Number(targetCfgId));
    const list = Object.values(spirit.spirits).filter(Boolean).sort((a, b) => {
      const ca = Number(spiritCfg(a.config_id)?.quality) || 0;
      const cb = Number(spiritCfg(b.config_id)?.quality) || 0;
      return ca - cb || (Number(a.level) || 1) - (Number(b.level) || 1) || a.id - b.id;
    });
    const keepOne = new Map();
    for (const cfgId of specifics) {
      const arr = list.filter(s => Number(s.config_id) === cfgId);
      if (!arr.length) continue;
      const pick = arr.find(s => Number(s.level) === 1) || arr[0];
      keepOne.set(cfgId, pick.id);
    }
    const targetKeep = new Set();
    if (targetCfgId) {
      if (targetSpirit) targetKeep.add(targetSpirit.id);
      for (const s of list) {
        if (targetKeep.size >= 5) break;
        if (Number(s.config_id) === Number(targetCfgId)) targetKeep.add(s.id);
      }
    }
    const limit = Math.min(50, Math.max(0, count - 800));
    const ids = [];
    for (const s of list) {
      if (ids.length >= limit) break;
      if (!s || s.id == null) continue;
      if (s.id === targetSpirit?.id) continue;
      if (Number(s.is_lock) === 1 || battle.has(s.id)) continue;
      if (s.id === keepOne.get(Number(s.config_id))) continue;
      if (targetKeep.has(s.id)) continue;
      ids.push(s.id);
    }
    if (!ids.length) return false;
    spirit.pending = { type: 'del', at: now, ids };
    spirit.cooldownUntil = now + 650;
    spirit.status = `Bán ${ids.length} thủ hộ linh không cần thiết`;
    try {
      window.netManager.send('spirit.spirit_del_c2s', { id_list: ids });
      return true;
    } catch {
      spirit.pending = null;
      spirit.delBlockedUntil = now + 30000;
      return false;
    }
  };

  const autoSpiritTick = () => {
    if ((!state.autoSpirit && !state.autoSpiritReshape) || !canSend()) return;
    const nm = window.netManager, now = Date.now();
    if (now < spirit.cooldownUntil) return;
    if (now < (spirit.waitInfoUntil || 0)) return;
    if (spirit.pending) {
      const p = spirit.pending;
      if (p.softAt && now - p.softAt > 600) {
        spirit.pending = null;
        spirit.lastReq = 0;
        spirit.cooldownUntil = now + 160;
        return;
      }
      if (now - p.at > (p.type === 'reshape' ? 3200 : 3600)) {
        if (p.type === 'buy' && p.gid) spirit.goodsBlocked[p.gid] = now + 60000;
        if (p.type === 'del') spirit.delBlockedUntil = now + 60000;
        spirit.pending = null;
        spirit.lastReq = 0;
        spirit.cooldownUntil = now + 550;
      } else return;
    }
    if (now - bag.lastReq > 4000) requestBag();
    if (now - spirit.lastReq > 8000) {
      spirit.lastReq = now;
      spirit.waitInfoUntil = now + 600;
      try { nm.send('spirit.spirit_info_c2s', {}); } catch {}
      if (!spirit.loaded) { spirit.status = 'Chờ dữ liệu thủ hộ linh'; spirit.cooldownUntil = now + 500; }
      return;
    }
    if (!spirit.loaded) { spirit.status = 'Chờ dữ liệu thủ hộ linh'; spirit.cooldownUntil = now + 500; return; }
    try { window.uiMgr?.getOpenView?.('SpiritShowView')?.close?.(); } catch {}
    try { window.uiMgr?.getOpenView?.('SpiritUpgradeResultView')?.close?.(); } catch {}
    const target = Number(state.spiritTarget) || 0;
    ensureRole(now);
    const battle = spiritBattleIds();
    let targetSpirit = target ? spiritFindTarget(target) : null;
    if (!targetSpirit && state.autoSpiritReshape && !state.autoSpirit) {
      const curId = Number(spirit.tabs[spirit.curTab]?.spirit_id)
        || Number(Object.values(spirit.tabs).map(t => Number(t?.spirit_id)).find(Boolean)) || 0;
      if (curId && spirit.spirits[curId]) targetSpirit = spirit.spirits[curId];
    }
    const sellCfg = target || Number(targetSpirit?.config_id) || 0;
    if (sellCfg && spiritAutoSell(now, targetSpirit, sellCfg)) return;
    if (!target && !targetSpirit) { spirit.status = 'Chọn thủ hộ linh mục tiêu'; spirit.cooldownUntil = now + 1000; return; }
    if (!targetSpirit) {
      if (!target || !state.autoSpirit) { spirit.status = 'Chưa có thủ hộ linh đã chọn'; spirit.cooldownUntil = now + 1000; return; }
      const ctx = { used: new Set(), battle, targetId: 0, depth: 0 };
      const res = spiritEnsureSpirit({ cfgId: target, level: 1 }, ctx, now);
      if (res.sent) return;
      if (res.ok) targetSpirit = spirit.spirits[res.id] || spiritFindTarget(target);
      else { spirit.status = res.reason || 'Đang chuẩn bị nguyên liệu'; spirit.cooldownUntil = now + 1000; return; }
      if (!targetSpirit) { spirit.lastReq = 0; spirit.cooldownUntil = now + 260; return; }
    }
    const tctx = { used: new Set(), battle, targetId: targetSpirit.id, depth: 0 };
    if (state.autoSpirit) {
      const targetCfg = Number(target) || Number(targetSpirit.config_id) || 0;
      const max = spiritMaxLevel(targetCfg);
      if (Number(targetSpirit.level) < max) {
        const res = spiritTryLevelUpOne(targetSpirit, tctx, now);
        if (res.sent) return;
        spirit.status = res.reason || 'Đang chuẩn bị nâng sao';
        spirit.cooldownUntil = now + 1200;
        return;
      }
    }
    if (state.autoSpiritReshape) {
      if (!ownRoleId) { spirit.status = 'Chờ role để đọc bảng giữ'; spirit.cooldownUntil = now + 500; return; }
      if (spiritTryReshape(targetSpirit, now)) return;
      spirit.cooldownUntil = now + 1200;
      return;
    }
    spirit.status = `Thủ hộ linh ${spiritCfg(targetSpirit.config_id)?.mame || targetSpirit.config_id} đã max sao`;
    spirit.cooldownUntil = now + 1000;
  };

  // ============================================================
  // AUTO DUNGEON — vào trận tầng max, nhận thưởng, lặp lại (không quét)
  // ============================================================
  const closeDungeonReward = (now) => {
    const ui = window.uiMgr;
    if (!ui || typeof ui.getOpenView !== 'function') return false;
    let acted = false;
    const names = ['SoloHardResultView', 'SoloHardResultView2', 'MountDungeonRewardView', 'DungeonDefeatView'];
    if (now < (dung.claimUntil || 0)) names.push('GoodsGetView');
    for (const name of names) {
      const view = ui.getOpenView(name);
      if (!view) continue;
      acted = true;
      try { view.close?.(); } catch {}
    }
    return acted;
  };

  const autoDungeonTick = () => {
    if ((!state.autoDungeon && !state.autoArtifactGem) || !canSend()) return;
    const nm = window.netManager;
    const now = Date.now();
    const ui = window.uiMgr;
    if (!ui || typeof ui.openView !== 'function') return;
    // đang đánh / đang load trận thì chờ
    try {
      const bm = window.battleMain;
      if (bm && bm.runState !== 1) { // RunState.Stop = 1
        const type = Number(bm.data?.chapterType) || 0;
        const level = Number(bm.data?.chapterId) || 0;
        if (DUNG_TYPES.includes(type)) dung.status = `Đang đánh ${DUNG_NAMES[type] || ('phó bản ' + type)}${level ? ' · tầng ' + level : ''}`;
        return;
      }
      const cdc = window.chapterDataCache;
      if (cdc && Number(cdc.currentLoadType) !== 0) {
        dung.status = 'Đang vào trận...';
        return;
      }
    } catch {}
    // claim/đóng popup thưởng trước khi vào trận tiếp
    if (closeDungeonReward(now)) {
      dung.status = 'Đang nhận thưởng...';
      dung.cooldownUntil = Math.max(dung.cooldownUntil, now + 220);
      return;
    }
    if (now < dung.cooldownUntil) return;
    if (now - dung.lastReq > 6000) {
      dung.lastReq = now;
      try { nm.send('dungeon.dungeon_list_c2s', {}); } catch {}
    }
    if (now - bag.lastReq > 4000) requestBag();
    const wanted = state.autoArtifactGem ? 22 : (Number(state.dungeonType) || 0);
    if (wanted === 57 || wanted === 0) {
      if (now - (dung.soloReq || 0) > 8000) {
        dung.soloReq = now;
        try { nm.send('dungeon.dungeon_league_hard_info_c2s', {}); } catch {}
      }
    }
    if (dung.pending) {
      if (now - dung.pending.at > (dung.pending.sweep ? 3000 : 2500)) {
        const type = dung.pending.type;
        const wasSweep = !!dung.pending.sweep;
        dung.pending = null;
        if (wasSweep) dung.cooldownUntil = now + 1200;
        else dung.blocked[type] = now + 8000;
        try { ui.getOpenView?.('DungeonLevelView')?.close?.(); } catch {}
        try { ui.getOpenView?.('SoloHardEnterView')?.close?.(); } catch {}
        dung.status = wasSweep ? 'Càn quét chưa xong, thử lại...' : 'Không vào được, thử lại...';
      }
      return;
    }
    // đóng view cũ còn kẹt để mở lại sạch
    try { ui.getOpenView?.('DungeonLevelView')?.close?.(); } catch {}
    try { ui.getOpenView?.('SoloHardEnterView')?.close?.(); } catch {}
    if (wanted === 57 && !dung.list[57]) dung.list[57] = { type: 57, max_level: 1, cur_level: 0, ext: [] };
    if (wanted === 22 && state.autoArtifactGem) {
      const d22 = dung.list[22];
      if (d22) {
        const maxL = Number(d22.max_level) || 0;
        let totalMax = 25;
        try {
          const rows = window.configArtifact_gem_chapter?.getDatas?.() || [];
          if (rows.length) totalMax = rows.reduce((m, r) => Math.max(m, Number(r.id) || 0), 0) || totalMax;
        } catch {}
        const ticket = DUNG_TICKET[22];
        if (maxL >= totalMax && getCount(ticket) > 0) {
          let sweepLevel = maxL;
          const hasExt = Array.isArray(d22.ext) && d22.ext.some(x => Number(x?.k) === 9 && Number(x?.v) === maxL);
          if (!hasExt) sweepLevel = Math.max(2, maxL - 1);
          if (sweepLevel >= 2) {
            const pendingGem = gemPendingTargets();
            if (pendingGem.length) {
              const desired = gemDesiredSuits(pendingGem);
              const sig = desired.join(',');
              if (gem.suitSig !== sig) {
                gemSyncSuit(pendingGem, now);
                const at = gem.suitPending?.at || (gem.suitLastSent && gem.suitLastSent.sig === sig ? gem.suitLastSent.at : 0);
                if (at && now - at < 1200) {
                  dung.status = `Chọn trước bộ phụ ma (${desired.length ? desired.join(', ') : 'ngẫu nhiên'}) rồi càn quét...`;
                  dung.cooldownUntil = now + 150;
                  return;
                }
              }
            }
            if (now - dung.lastEnterAt < 1200) return;
            dung.lastEnterAt = now;
            dung.pending = { type: 22, level: sweepLevel, dungeon_id: 22, sweep: true, at: now };
            dung.cooldownUntil = now + 2200;
            dung.claimUntil = now + 3500;
            dung.status = `Càn quét Thần Điện Hỏa Diệm · tầng ${sweepLevel}`;
            try { nm.send('dungeon.dungeon_sweep_c2s', { type: 22, dungeon_id: sweepLevel, sweep_num: 1 }); }
            catch { dung.pending = null; }
            return;
          }
        }
      }
    }
    const types = Object.values(dung.list)
      .map(d => Number(d?.type))
      .filter(t => DUNG_TYPES.includes(t) && dung.list[t] && (!wanted || t === wanted))
      .sort((a, b) => (Number(dung.list[b]?.max_level) || 0) - (Number(dung.list[a]?.max_level) || 0));
    if (!types.length) {
      dung.status = wanted ? `Chờ dữ liệu ${DUNG_NAMES[wanted] || ('phó bản ' + wanted)}` : 'Chờ danh sách phó bản';
      return;
    }
    let reason = '';
    for (const type of types) {
      const d = dung.list[type];
      if (!d) continue;
      if ((dung.blocked[type] || 0) > now) continue;
      const maxL = Number(d.max_level) || 0;
      if (!(maxL > 0)) continue;
      const ticket = DUNG_TICKET[type];
      if (ticket && getCount(ticket) <= 0) {
        reason = `Hết vé ${DUNG_NAMES[type] || ('phó bản ' + type)}`;
        continue;
      }
      if (type === 57) {
        const s = dung.solo || {};
        if (Number(s.state) !== 1) {
          reason = 'U Linh Giả Tưởng chưa mở';
          continue;
        }
      }
      if (now - dung.lastEnterAt < 1200) return;
      dung.lastEnterAt = now;
      dung.pending = { type, level: maxL, at: now };
      dung.cooldownUntil = now + 3000;
      dung.status = `Đang vào ${DUNG_NAMES[type] || ('phó bản ' + type)} · tầng ${maxL}`;
      if (type === 57) {
        let view = null;
        try { view = ui.openView('SoloHardEnterView'); } catch {}
        if (!view || !view.btnGo) {
          dung.pending = null;
          dung.blocked[type] = now + 5000;
          dung.status = 'Chưa mở được U Linh Giả Tưởng';
          return;
        }
        try { view.data = d; view.curLevel = maxL; } catch {}
        later(() => {
          if (!state.autoDungeon || !canSend() || ui.getOpenView?.('SoloHardEnterView') !== view) return;
          if (Number(dung.solo?.state) !== 1) {
            try { view.close?.(); } catch {}
            dung.pending = null;
            dung.blocked[57] = Date.now() + 10000;
            return;
          }
          try { view.btnGo.emit('click'); } catch {}
          later(() => { try { if (ui.getOpenView?.('SoloHardEnterView') === view) view.close?.(); } catch {} }, 500);
        }, 180);
      } else {
        let view = null;
        try { view = ui.openView('DungeonLevelView', d); } catch {}
        if (!view || !view.btnGoto) {
          dung.pending = null;
          dung.blocked[type] = now + 5000;
          dung.status = 'Chưa mở được phó bản';
          return;
        }
        try {
          view.data = d;
          view.curLevel = maxL;
          if (typeof view.updateInfo === 'function') view.updateInfo();
        } catch {}
        later(() => {
          if (!state.autoDungeon || !canSend() || ui.getOpenView?.('DungeonLevelView') !== view) return;
          try { view.btnGoto.emit('click'); } catch {}
          later(() => { try { if (ui.getOpenView?.('DungeonLevelView') === view) view.close?.(); } catch {} }, 500);
        }, 160);
      }
      return;
    }
    dung.status = reason || 'Chờ phó bản khả dụng';
    dung.cooldownUntil = now + 1500;
  };

  // AUTO THÁP VÕ HỒN (dungeon type 11 = Fate): leo tầng max_level hiện tại
  const autoFateTowerTick = () => {
    if (!state.autoFateTower || !canSend()) return;
    const nm = window.netManager;
    const now = Date.now();
    try {
      const bm = window.battleMain;
      if (bm && bm.runState !== 1) return;
    } catch {}
    if (now < tower.blockedUntil || now < tower.cooldownUntil) return;
    if (now - Math.max(tower.lastReq, dung.lastReq) > 6000) {
      tower.lastReq = now;
      try { nm.send('dungeon.dungeon_list_c2s', {}); } catch {}
    }
    if (tower.pending) {
      if (now - tower.pending.at > 2500) {
        tower.pending = null;
        tower.blockedUntil = now + 60000;
      } else return;
    }
    const d = dung.list[FATE_TOWER_TYPE];
    if (!d) return;
    const level = Math.max(1, Number(d.max_level) || 1);
    let cfg = null;
    try { cfg = window.configFate_chapter && window.configFate_chapter.getDataByKey(level); } catch {}
    if (!cfg || !cfg.bossModel) {
      tower.blockedUntil = now + 300000;
      return;
    }
    const ui = window.uiMgr, cdc = window.chapterDataCache, bm = window.battleMain;
    if (!ui || !cdc || !bm || typeof bm.enterChapter !== 'function') return;
    if (Number(cdc.currentLoadType) !== 0) return;
    if (dung.pending || now - dung.lastEnterAt < 2500 || now - tower.lastEnterAt < 6000) return;
    try {
      if (typeof ui.closeAllView === 'function') ui.closeAllView(['MainView', 'MessageView', 'GuideView', 'BattleHubView']);
    } catch {}
    cdc.battleData = null;
    cdc.chapterType = FATE_TOWER_TYPE;
    cdc.currentLoadType = FATE_TOWER_TYPE;
    cdc.curDungeonId = level;
    tower.pending = { at: now, level };
    tower.lastEnterAt = now;
    tower.cooldownUntil = now + 2500;
    try {
      nm.send('dungeon.dungeon_battle_start_c2s', { type: FATE_TOWER_TYPE, level });
      bm.enterChapter(cfg.bossModel);
    } catch {
      cdc.currentLoadType = 0;
      tower.pending = null;
      tower.blockedUntil = now + 60000;
    }
  };
  // ============================================================
  // AUTO VÕ HỒN (fate pray): cầu nguyện + tự phân tách
  // ============================================================
  const autoFateTick = () => {
    if (!state.autoFate || !canSend()) return;
    const nm = window.netManager;
    const now = Date.now();
    if (now < fate.cooldownUntil) return;
    if (fate.pending) {
      const wait = fate.pending.bulk ? 5000 : 1600;
      if (now - fate.pending.at > wait) { fate.autoSig = ''; fate.pending = null; fate.cooldownUntil = now + 900; return; } else return;
    }
    if (now - fate.lastReq > (fate.known ? 12000 : 4000)) {
      fate.lastReq = now;
      try { nm.send('fate.fate_pray_info_c2s', {}); } catch {}
    }
    if (now - bag.lastReq > 4000) requestBag();
    // đồng bộ auto phân tách + filter
    if (!fate.known) return;
    const wantAuto = state.fateDismantle ? 1 : 0;
    const wantType = [1, 2, 3].includes(Number(state.fateDType)) ? Number(state.fateDType) : 1;
    if (fate.isAuto !== wantAuto || (wantAuto && fate.dimType !== wantType)) {
      const sig = wantAuto + ':' + wantType;
      if (fate.autoSig !== sig) {
        fate.autoSig = sig;
        fate.pending = { type: 'auto', at: now };
        fate.cooldownUntil = now + 300;
        try { nm.send('fate.fate_pray_set_auto_c2s', { is_auto_dismantle: wantAuto, dismantle_type: wantType }); }
        catch { fate.pending = null; fate.autoSig = ''; }
        return;
      }
      return;
    }
    const cnt = getCount(1021);
    const mode = state.fateMode;
    let type = 0;
    if (mode === '10') { if (cnt >= 10) type = 10; }
    else if (mode === '1') { if (cnt >= 1) type = 1; }
    else { if (cnt >= 1) type = 10000 + Math.min(999, cnt); }
    if (!type) return;
    fate.pending = { type: 'pray', at: now, bulk: type > 10 };
    fate.lastPrayAt = now;
    fate.cooldownUntil = now + (type > 10 ? 700 : 420);
    try { nm.send('fate.fate_pray_c2s', { type }); } catch { fate.pending = null; }
  };

  // ============================================================
  // VÕ HỒN: nâng cấp Võ Hồn đang trang bị + tự chế Võ Hồn hồng
  // ============================================================
  const fateSkillCfg = (skill) => {
    try {
      if (!skill || skill.skill_id == null) return null;
      return window.configSkill?.getDataByKey?.(skill.skill_id) || null;
    } catch { return null; }
  };
  const fateSkillQuality = (skill) => {
    try {
      if (!skill) return 0;
      if (skill.skill_id == null) return Number(skill.quality) || 0;
      const cfg = fateSkillCfg(skill);
      return Number(cfg?.quality) || Number(skill.quality) || 0;
    } catch { return 0; }
  };
  const fateSkillName = (skill) => {
    try {
      const cfg = fateSkillCfg(skill);
      return cfg?.name ? String(cfg.name) : '';
    } catch { return ''; }
  };
  const fateRequestInfo = (now, force = false) => {
    if (!force && now - (fate.infoReq || 0) < (fate.infoLoaded ? 12000 : 4000)) return;
    fate.infoReq = now;
    try { window.netManager.send('fate.fate_info_c2s', {}); } catch {}
  };
  const autoFateLevelTick = () => {
    if (!state.autoFateLevel || !canSend()) return;
    const nm = window.netManager, now = Date.now();
    if (now < (fate.levelCooldown || 0)) return;
    if (fate.levelPending) {
      if (now - fate.levelPending.at > 4000) {
        fate.levelBlocked[fate.levelPending.id] = now + 30000;
        fate.levelPending = null;
      } else return;
    }
    fateRequestInfo(now);
    if (now - bag.lastReq > 4000) requestBag();
    if (!fate.infoLoaded) return;
    const equipped = [];
    for (const p of Object.values(fate.pos || {})) {
      const id = Number(p?.id) || 0;
      if (id > 0 && fate.items[id]) equipped.push(fate.items[id]);
    }
    if (!equipped.length) { fate.levelCooldown = now + 500; return; }
    equipped.sort((a, b) => (Number(a.lv) || 0) - (Number(b.lv) || 0) || Number(a.id) - Number(b.id));
    for (const it of equipped) {
      if ((fate.levelBlocked[it.id] || 0) > now) continue;
      const lv = Number(it.lv) || 1;
      const curCfg = it.lv_cfg || (() => { try { return window.configFate_level?.getDataByKeys?.('fate_id', it.cfg_id, 'level', lv); } catch { return null; } })();
      let nextCfg = null;
      try { nextCfg = window.configFate_level?.getDataByKeys?.('fate_id', it.cfg_id, 'level', lv + 1); } catch {}
      if (!curCfg || !nextCfg) continue;
      const cost = curCfg.expend && curCfg.expend[0];
      if (!Array.isArray(cost) || cost.length < 2) continue;
      const gid = Number(cost[0]), need = Number(cost[1]) || 0;
      if (getCount(gid) < need) continue;
      fate.levelPending = { id: it.id, lv, at: now };
      fate.levelCooldown = now + 280;
      try { nm.send('fate.fate_level_up_c2s', { id: it.id }); }
      catch { fate.levelPending = null; }
      return;
    }
    fate.levelCooldown = now + 500;
  };
  const autoFateFusionTick = () => {
    if (!state.autoFateFusion || !canSend()) return;
    const nm = window.netManager, now = Date.now();
    // Chọn đặc kỹ tốt hơn khi ghép 2 Võ Hồn đã có đặc kỹ
    if (fate.fusionChoice) {
      const c = fate.fusionChoice;
      fate.fusionChoice = null;
      const oldQ = fateSkillQuality(c.old_fate?.skill);
      const newQ = fateSkillQuality(c.new_fate?.skill);
      const keep = new Set((state.fateKeep || []).map(String));
      const oldName = fateSkillName(c.old_fate?.skill);
      const newName = fateSkillName(c.new_fate?.skill);
      const oldKeep = keep.size > 0 && oldName && keep.has(oldName);
      const newKeep = keep.size > 0 && newName && keep.has(newName);
      let choose;
      if (oldKeep !== newKeep) choose = newKeep ? 0 : 1;
      else if (newQ !== oldQ) choose = newQ > oldQ ? 0 : 1;
      else choose = oldKeep ? 1 : 1;
      fate.fusionPending = { at: now, choice: true };
      fate.fusionCooldown = now + 500;
      closeResult('FateMergeChooseView','autoFateFusion');
      try { nm.send('fate.fate_fusion_choose_c2s', { choose }); }
      catch { fate.fusionPending = null; }
      return;
    }
    if (now < (fate.fusionCooldown || 0)) return;
    if (fate.fusionPending) {
      if (now - fate.fusionPending.at > 5000) {
        fate.fusionPending = null;
        fate.fusionCooldown = now + 1000;
      } else return;
    }
    fateRequestInfo(now);
    if (now - bag.lastReq > 4000) requestBag();
    if (!fate.infoLoaded) return;
    const table = window.configFate_fusion;
    if (!table || typeof table.getDatas !== 'function') return;
    const equippedIds = new Set();
    for (const p of Object.values(fate.pos || {})) { const id = Number(p?.id) || 0; if (id > 0) equippedIds.add(id); }
    const byCfg = new Map();
    for (const it of Object.values(fate.items)) {
      if (!it || it.is_lock || equippedIds.has(Number(it.id))) continue;
      if ((fate.fusionBlocked[it.id] || 0) > now) continue;
      const cfgId = Number(it.cfg_id) || 0;
      if (!byCfg.has(cfgId)) byCfg.set(cfgId, []);
      byCfg.get(cfgId).push(it);
    }
    const keepNames = new Set((state.fateKeep || []).map(String));
    const keepRank = (it) => keepNames.size && fateSkillName(it?.skill) && keepNames.has(fateSkillName(it.skill)) ? 1 : 0;
    for (const arr of byCfg.values()) arr.sort((a, b) =>
      keepRank(b) - keepRank(a) || (Number(a.lv) || 0) - (Number(b.lv) || 0) || Number(a.id) - Number(b.id));
    let pick = null;
    for (const recipe of table.getDatas()) {
      if (!recipe || !Array.isArray(recipe.material_fate_id)) continue;
      for (const pair of recipe.material_fate_id) {
        if (!Array.isArray(pair) || pair.length < 2) continue;
        const a = Number(pair[0]), b = Number(pair[1]);
        const la = byCfg.get(a), lb = byCfg.get(b);
        if (!la?.length || !lb?.length) continue;
        if (a === b) {
          if (la.length < 2) continue;
          pick = { recipeId: recipe.id, a: la[0], b: la[1] };
          break;
        }
        pick = { recipeId: recipe.id, a: la[0], b: lb[0] };
        break;
      }
      if (pick) break;
    }
    if (pick) {
      const ids = [pick.a.id, pick.b.id];
      fate.fusionPending = { at: now, ids, recipe: pick.recipeId };
      fate.fusionCooldown = now + 600;
      try { nm.send('fate.fate_fusion_c2s', { target_id: pick.recipeId, id_list: ids }); }
      catch { fate.fusionPending = null; }
      return;
    }
    // Không có cặp Võ Hồn sẵn: tự dùng vật phẩm chuyển đổi loại 20 để lấy Võ Hồn còn thiếu
    const goodsTable = window.configGoods;
    if (!goodsTable || typeof goodsTable.getDataByKey !== 'function' || typeof goodsTable.getDatas !== 'function') {
      fate.fusionCooldown = now + 700;
      return;
    }
    if (!fate.boxCache || fate.boxCache.table !== goodsTable) {
      const list = [];
      for (const g of goodsTable.getDatas()) {
        if (!g || Number(g.type) !== 20 || !Array.isArray(g.effect)) continue;
        const opts = [];
        for (const row of g.effect) {
          if (!Array.isArray(row)) continue;
          const optId = Number(row[0]);
          const og = goodsTable.getDataByKey(optId);
          const eff = og && Array.isArray(og.effect) ? og.effect : null;
          if (!eff || eff[0] == null) continue;
          opts.push({ optId, cfgId: Number(eff[0]) });
        }
        if (opts.length) list.push({ boxId: g.id, opts });
      }
      fate.boxCache = { table: goodsTable, list };
    }
    const boxes = (fate.boxCache.list || []).filter((b) => getCount(b.boxId) > 0);
    if (!boxes.length) { fate.fusionCooldown = now + 700; return; }
    const findOpt = (cfgId) => {
      for (const b of boxes) {
        for (const o of b.opts) if (o.cfgId === cfgId) return { boxId: b.boxId, optId: o.optId };
      }
      return null;
    };
    let conv = null;
    for (const recipe of table.getDatas()) {
      if (!recipe || !Array.isArray(recipe.material_fate_id)) continue;
      for (const pair of recipe.material_fate_id) {
        if (!Array.isArray(pair) || pair.length < 2) continue;
        const a = Number(pair[0]), b = Number(pair[1]);
        const ca = (byCfg.get(a) || []).length;
        const cb = (byCfg.get(b) || []).length;
        let needCfg = 0;
        if (a === b) {
          if (ca === 1) needCfg = a;
          else if (ca === 0) {
            const src = findOpt(a);
            if (!src || getCount(src.boxId) < 2) continue;
            needCfg = a;
          } else continue;
        } else if (ca > 0 && cb === 0) needCfg = b;
        else if (ca === 0 && cb > 0) needCfg = a;
        else if (ca === 0 && cb === 0) {
          if (!findOpt(a) || !findOpt(b)) continue;
          needCfg = a;
        } else continue;
        const src = findOpt(needCfg);
        if (!src || getCount(src.boxId) <= 0) continue;
        conv = { boxId: src.boxId, optId: src.optId, cfgId: needCfg };
        break;
      }
      if (conv) break;
    }
    if (!conv) { fate.fusionCooldown = now + 900; return; }
    fate.fusionPending = { type: 'convert', at: now, ...conv };
    fate.fusionCooldown = now + 900;
    try { nm.send('goods.goods_use_c2s', { goods_id: conv.boxId, num: 1, choose_gtid: conv.optId, choose_use: 0 }); }
    catch { fate.fusionPending = null; }
  };

  // ============================================================
  // AUTO EQUIP: theo bảng "Tự động thắp đèn" (localStorage autoOpenCondition_<roleId>)
  // ============================================================
  function gearFilter(now) {
    if (equip.cond && now < equip.condAt + 1000) return equip.cond;
    let cfg;
    try {
      const raw = localStorage.getItem('autoOpenCondition_' + ownRoleId);
      cfg = raw ? JSON.parse(raw) : {quality:3,attr:[]};
    } catch {}
    if (!cfg || !Array.isArray(cfg.attr)) {
      equip.note = 'Kiểm tra bộ lọc đèn';
      return null;
    }
    equip.note = '';
    const groups = cfg.attr.filter(g => +g?.isUsing === 1 && Array.isArray(g.attr))
      .map(g => g.attr.map(Number).filter(Boolean));
    equip.condAt = now;
    return equip.cond = {quality:Number(cfg.quality ?? 3),groups};
  }
  function equipMatchesFilter(item, cfg, filter) {
    if (!(+cfg.quality >= filter.quality)) return false;
    if (Number(cfg.wearable || 0) && +window.configJobs?.getDataByKey(player.job)?.type !== +cfg.wearable) return false;
    return !filter.groups.length || filter.groups.some(group => group.every(id => item.rand.some(x => x.k === id)));
  }
  function isBetterEquip(item, current) {
    if (!current) return true;
    if (!current.base.length || !item.base.length) return false;
    const stats = new Map(item.base.map(x => [x.k,x.v]));
    let better = false;
    for (const x of current.base) {
      const v = stats.get(x.k) ?? 0;
      if (!(v >= x.v)) return false;
      if (v > x.v) better = true;
    }
    return better;
  }
  function confirmWear() {
    const p = equip.pending;
    if (!p) return;
    const item = equip.items[p.id];
    if (item?.location !== p.part || item.tab !== p.tab) return;
    equip.pending = null;
    equip.ok = (equip.ok || 0) + 1;
    equip.note = '';
    const old = equip.items[p.old];
    if (old && old.location === p.part && old.tab === p.tab) old.location = 0;
    equip.sorted = null;
    if (p.view && state.lessFx && state.autoEquip) later(()=>{
      const view = window.uiMgr?.getOpenView?.('EquipEditView');
      if (state.autoEquip && state.lessFx && view === p.view && +view.curTab === p.tab &&
          (view.currentEquipId == p.id || view.wearingEquipId == p.id && view.currentEquipId == p.old)) view.close?.();
    },100);
  }
  function openedGear(ids) {
    if (!state.autoEquip || !Array.isArray(ids)) return;
    if (ids.some(id=>!equip.items[id]) && Date.now()-equip.lastReq > 1000) equip.lastReq = 0;
    equip.sorted = null;
  }
  function autoEquipTick() {
    const now = Date.now(), nm = window.netManager;
    if (equip.pending) {
      if (now - equip.pending.at < 4000) return;
      equip.blk[equip.pending.id] = now + 20000;
      equip.pending = null;
      equip.note = 'Chưa xác nhận, đang đồng bộ';
      equip.lastReq = 0;
      equip.loaded = false;
    }
    if (now - equip.lastReq > (equip.loaded && equip.tabReady ? 20000 : 5000)) {
      equip.lastReq = now;
      nm.send('equip.equip_tab_info_c2s',{});
      nm.send('equip.equip_info_c2s',{});
    }
    ensureRole(now);
    const table = window.configEquipment, tab = equip.tab;
    if (!equip.loaded || !equip.tabReady || !ownRoleId || !table?.getDataByKey) return;
    const filter = gearFilter(now);
    if (!filter) return;
    if (!equip.sorted || equip.sorted.table !== table || equip.sorted.tab !== tab) {
      const worn = {}, bag = [];
      let complete = true;
      for (const item of Object.values(equip.items)) {
        if (item.location && item.tab === tab) worn[item.location] = item;
        if (item.location || item.tab && item.tab !== tab) continue;
        const cfg = table.getDataByKey(item.config_id);
        if (cfg?.part > 0) bag.push({item,cfg}); else complete = false;
      }
      bag.sort((a,b)=> b.cfg.quality-a.cfg.quality || b.item.equip_lv-a.item.equip_lv);
      equip.sorted = {worn,bag,table:complete ? table : null,tab};
    }
    const {worn,bag} = equip.sorted;
    for (const {item,cfg} of bag) {
      const id = item.equip_id, part = +cfg.part, cur = worn[part];
      if (equip.blk[id] > now || !equipMatchesFilter(item,cfg,filter) || !isBetterEquip(item,cur)) continue;
      const view = window.uiMgr?.getOpenView?.('EquipEditView');
      if (view?.waitingBack) return;
      equip.pending = {id,part,tab,at:now,old:cur?.equip_id,view:view?.currentEquipId == id ? view : null};
      equip.cooldownUntil = now + 280;
      nm.send('equip.equip_wear_c2s',{tab_id:tab,equip_id:id});
      return;
    }
    equip.cooldownUntil = now + 350;
  }
  // Nâng số đèn mỗi lượt của auto roll lên mức mới (x500) nếu game hỗ trợ
  let lampMultiTried = false;
  function ensureLampMulti() {
    if (lampMultiTried) return;
    lampMultiTried = true;
    if (!window.LampBundles || !window.System?.import) return;
    try {
      Promise.resolve(window.System.import('chunks:///_virtual/EquipModel.ts')).then(mod => {
        try {
          const Cls = mod?.EquipModel || mod?.default;
          if (!Cls) return;
          const model = typeof window.IS === 'function' ? window.IS(Cls) : null;
          if (model && typeof model.getSelectAutoMultiNum === 'function' && typeof model.setSelectAutoMultiNum === 'function') {
            if ((Number(model.getSelectAutoMultiNum()) || 0) < 500) model.setSelectAutoMultiNum(500);
          }
        } catch {}
      }).catch(() => {});
    } catch {}
  }
  // Chạy ngầm khi bật Tự mặc đồ: nếu auto roll đèn của game ngừng thì vào bật lại
  function ensureLampRolling(now) {
    if (!state.autoEquip || state.paused || !online || !canSend()) {
      if (equip.lamp) { equip.lamp.lastOpenAt = 0; equip.lamp.lastTry = 0; }
      return;
    }
    ensureLampMulti();
    const ui = window.uiMgr;
    if (!ui || typeof ui.openView !== 'function') return;
    if (!ui.getOpenView?.('MainView')) return;
    const bm = window.battleMain;
    if (bm && bm.runState === 0) return;
    if (ui.getOpenView?.('EquipAutoOpenView') || equip.pending) { equip.lamp.lastOpenAt = now; return; }
    if (now - bag.lastReq > 4000) requestBag();
    // Chỉ roll khi còn hộp đèn trong túi (goods 1001)
    if (getCount(1001) <= 0) { equip.lamp.lastOpenAt = now; return; }
    if (!equip.lamp.lastOpenAt) equip.lamp.lastOpenAt = now;
    if (now - equip.lamp.lastOpenAt < 6000) return;
    if (now - equip.lamp.lastTry < 5000) return;
    equip.lamp.lastTry = now;
    equip.lamp.tries = (equip.lamp.tries || 0) + 1;
    // Đóng popup trang bị đang kẹt (nếu có) rồi mở Auto roll đèn của game và bấm Bắt đầu
    try {
      const ev = ui.getOpenView?.('EquipEditView');
      if (ev && typeof ev.close === 'function') ev.close();
    } catch {}
    let view = null;
    try { view = ui.openView('EquipAutoOpenView'); } catch {}
    try {
      const btn = view && (typeof view.findChild === 'function' ? view.findChild('content/btnStart') : null);
      if (btn && typeof btn.emit === 'function') btn.emit('click');
      else if (view && typeof view.onStartClick === 'function') view.onStartClick();
    } catch {}
    equip.lamp.lastOpenAt = now;
    equip.note = 'Đang bật lại auto roll đèn';
  }

  const statFormat = new Intl.NumberFormat('vi-VN',{notation:'compact',maximumFractionDigits:1});
  const fullFormat = new Intl.NumberFormat('vi-VN',{maximumFractionDigits:0});
  const compactStat = value => Number.isFinite(value) ? statFormat.format(value) : '—';
  const fullStat = value => Number.isFinite(value) ? fullFormat.format(value) : '—';
  function battleStatus() {}
  function speedMessage() {}
  for (const button of all('[data-keep]')) on(button,'click',()=>{
    refreshLists();
    const attr = Number(button.dataset.keep);
    const found = [];
    for (const [id] of lists) {
      const input = $(id).querySelector(`input[value="${attr}"]`);
      if (!input) continue;
      if (!input.checked) input.click();
      found.push(id==='pathKeep'?'Con đường':'Cầu nguyện');
    }
    text($('keepNote'),found.length ? `Đang giữ ${button.textContent}: ${found.join(', ')}.` : `Chưa có ${button.textContent} trong danh sách buff đã tải.`);
  });
  const currentStageText = () => {
    try {
      const bm = window.battleMain;
      const cdc = window.chapterDataCache;
      const type = Number((bm && bm.data && bm.data.chapterType) || (cdc && cdc.chapterType) || 0);
      if (type === 1) {
        const id = Number((bm && bm.data && bm.data.chapterId) || (cdc && cdc.curChapterId) || 0);
        if (!id) return '';
        let ch = null;
        try { ch = cdc && typeof cdc.getChapterConfig === 'function' ? cdc.getChapterConfig(id) : null; } catch {}
        if (ch && ch.chapter != null && ch.section != null) return `${ch.chapter} - ${ch.section}`;
        return 'Ải ' + id;
      }
      const id = Number((bm && bm.data && bm.data.chapterId) || (cdc && cdc.curDungeonId) || 0);
      return id > 0 ? 'Ải ' + id : '';
    } catch { return ''; }
  };

  // Preserve values owned by the game, including pre-existing simplified models.
  const overrides = new Map();
  const backdrop = document.getElementById('GameCanvas') && document.getElementById('backdrop');
  const originalBackdrop = backdrop?.style.display;
  function setBackdrop(hide) {
    if (!backdrop) return;
    if (hide && backdrop.style.display !== 'none') backdrop.style.display = 'none';
    else if (!hide && backdrop.style.display === 'none') backdrop.style.display = originalBackdrop;
  }
  function release(key) {
    const o = overrides.get(key);
    if (!o) return;
    overrides.delete(key);
    try {
      if (o.bit) o.obj[key] = (o.obj[key] & ~o.bit) | (o.before & o.bit);
      else if (o.obj[key] === o.value) o.obj[key] = o.before;
    } catch (e) { report(key,e); }
  }
  function adjust(obj,key,value,bit=0) {
    try {
      if (overrides.get(key)?.obj !== obj || value == null) release(key);
      if (!obj || value == null || !(key in obj)) return;
      const current = obj[key];
      if (typeof current !== typeof value || (typeof current === 'number' && !Number.isFinite(current))) return;
      const o = overrides.get(key) || {obj, before:current, bit};
      if (bit) value = current | bit;
      else if (key !== 'visibility' && typeof value === 'number') value = Math.min(o.before, value);
      if (current !== value) {
        obj[key] = value;
        o.value = value;
        overrides.set(key,o);
      }
    } catch (e) { report(key,e); }
  }
  let camera, scene;
  function visuals() {
    const cc = window.cc, bm = window.battleMain;
    const minimum = state.profile === 'minimum';
    const limited = state.profile !== 'original';
    setBackdrop(limited);
    const pipeline = cc?.director?.root?.pipeline;
    adjust(cc?.game,'frameRate',limited ? (minimum ? 15 : 30) : null);
    adjust(pipeline,'shadingScale',limited ? (minimum ? 0.5 : 0.75) : null);
    adjust(bm,'hideText',state.lessFx ? true : null);
    adjust(bm,'battleFlag',state.lessFx ? 16 : null,16);
    const hide = state.dimBattle && bm?.runState === 0;
    if (hide) {
      const current = cc?.director?.getScene?.();
      if (current !== scene || !camera || camera.isValid === false || camera.node?.isValid === false ||
        (window.cameraMgr?.battleCamera && camera !== window.cameraMgr.battleCamera)) {
        scene = current;
        camera = window.cameraMgr?.battleCamera ||
          (current && cc.find?.('BattleRoot/BattleCamera',current)?.getComponent?.(cc.Camera));
      }
    }
    adjust(hide ? camera : null,'visibility',hide ? 0 : null);
    const stage = hide && camera?.visibility === 0 ? currentStageText() : '';
    text($('stage'),stage);
    if ($('stage').hidden === !!stage) $('stage').hidden = !stage;
    if (!$('video').hidden) {
      const fps = cc?.game?.frameRate;
      const scale = pipeline?.shadingScale;
      const summary = fps ? `${fps} FPS · ${scale > 0 ? Math.round(scale*100)+'% dựng hình' : 'Chưa có tỷ lệ dựng hình'}` : 'Đang chờ bộ dựng hình…';
      text($('actual'), summary + (hide && !camera ? ' · Chưa tìm thấy camera trận' : ''));
    }
  }

  const fold = s => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replaceAll('đ','d').trim();
  const lists = [['pathKeep','configPath_affix'],['prayKeep','configStatue_attr']];
  const sources = new Map();
  const filter = id => {
    const query = fold($(id+'Query').value);
    for (const label of $(id).children) label.hidden = !label.dataset.search.includes(query);
  };
  const countKept = id => text($(id+'Count'),`${state[id].length} đã chọn`);
  for (const [id] of lists) {
    countKept(id);
    on($(id+'Query'),'input',()=>filter(id));
    on($(id),'change',({target})=>{
      const set = new Set(state[id]);
      if (target.checked) set.add(+target.value); else set.delete(+target.value);
      state[id] = [...set];
      if (id === 'prayKeep') { pray.opt = null; pray.pending = null; }
      countKept(id);
      save();
    });
  }
  countKept('fateKeep');
  on($('fateKeepQuery'),'input',()=>filter('fateKeep'));
  on($('fateKeep'),'change',({target})=>{
    if (!target || target.type !== 'checkbox') return;
    const name = String(target.value || '');
    const set = new Set(state.fateKeep || []);
    if (target.checked) set.add(name); else set.delete(name);
    state.fateKeep = [...set];
    countKept('fateKeep');
    save();
  });
  countKept('flyBuffKeep');
  on($('flyBuffKeepQuery'),'input',()=>filter('flyBuffKeep'));
  on($('flyBuffKeep'),'change',({target})=>{
    if (!target || target.type !== 'checkbox') return;
    const id = Number(target.value);
    const set = new Set((state.flyBuffKeep || []).map(Number));
    if (target.checked) set.add(id); else set.delete(id);
    state.flyBuffKeep = [...set].filter(Number.isFinite);
    countKept('flyBuffKeep');
    if (state.autoFlyNurture) {
      fly.done = false; fly.found = null; fly.hatchPending = []; fly.cooldownUntil = 0;
      fly.status = 'Đang chuẩn bị';
    }
    updateFlyBuffNote();
    save();
  });
  // Mục tiêu phụ ma: chọn chỉ số chính + chỉ số phụ, kiếm lần lượt
  let gemPickerSig = '';
  function refreshGemPicker() {
    const attrTable = window.configArtifact_gemattr;
    if (!attrTable?.getDatas) return;
    let rows = null;
    try { rows = attrTable.getDatas() || []; } catch {}
    if (!rows || !rows.length) return;
    const mains = new Map(), subs = new Map();
    for (const r of rows) {
      if (!r || r.attr_id == null || r.group_id == null) continue;
      const g = Number(r.group_id), id = Number(r.attr_id);
      if (!id) continue;
      if (g >= 1001 && g < 2000) { if (!mains.has(id)) mains.set(id, gemAttrName(id)); }
      else if (g >= 2000) { if (!subs.has(id)) subs.set(id, gemAttrName(id)); }
    }
    const sig = JSON.stringify([[...mains.entries()].sort(), [...subs.entries()].sort()]);
    const mainSel = $('gemMainSel'), subPick = $('gemSubPick');
    if (!mainSel || !subPick) return;
    if (sig === gemPickerSig && mainSel.options.length && subPick.children.length) return;
    gemPickerSig = sig;
    const prevMain = mainSel.value;
    const fragM = document.createDocumentFragment();
    for (const [id, name] of [...mains.entries()].sort((a, b) => a[1].localeCompare(b[1], 'vi'))) {
      const o = document.createElement('option');
      o.value = String(id); o.textContent = name;
      fragM.append(o);
    }
    mainSel.replaceChildren(fragM);
    if (prevMain && [...mainSel.options].some(o => o.value === prevMain)) mainSel.value = prevMain;
    const prevChecked = new Set([...all('#gemSubPick input:checked')].map(x => x.value));
    const fragS = document.createDocumentFragment();
    for (const [id, name] of [...subs.entries()].sort((a, b) => a[1].localeCompare(b[1], 'vi'))) {
      const label = document.createElement('label'), input = document.createElement('input');
      input.type = 'checkbox'; input.value = String(id);
      input.checked = prevChecked.has(String(id));
      label.dataset.search = fold(name);
      label.append(input, name);
      fragS.append(label);
    }
    subPick.replaceChildren(fragS);
  }
  function refreshGemTargets() {
    const box = $('gemTargetsBox');
    if (!box) return;
    const targets = Array.isArray(state.gemTargets) ? state.gemTargets : (state.gemTargets = []);
    text($('gemKeepCount'), `${targets.filter(t => t.done).length}/${targets.length} xong`);
    const fragment = document.createDocumentFragment();
    targets.forEach((t, i) => {
      const row = document.createElement('div');
      row.className = 'gemTargetRow';
      const label = document.createElement('span');
      label.textContent = `${i + 1}. ${t.done ? '✓ ' : ''}${gemTargetLabel(t)}`;
      const btn = document.createElement('button');
      btn.type = 'button'; btn.dataset.gemDel = String(t.id); btn.textContent = 'Xóa';
      row.append(label, btn);
      fragment.append(row);
    });
    box.replaceChildren(fragment);
    const pending = targets.filter(t => !t.done);
    text($('gemTargetNote'), targets.length ? (pending.length ? `Đang kiếm: ${gemTargetLabel(pending[0])}` : 'Đã kiếm đủ phụ ma yêu cầu') : 'Chưa có mục tiêu phụ ma.');
  }
  on($('gemAddTarget'), 'click', () => {
    const main = Number($('gemMainSel')?.value) || 0;
    const subs = [...all('#gemSubPick input:checked')].map(x => Number(x.value)).filter(Boolean);
    if (!main || !subs.length) { message('Chọn chỉ số chính và ít nhất 1 chỉ số phụ'); return; }
    if (subs.length > 4) { message('Tối đa 4 chỉ số phụ'); return; }
    const targets = Array.isArray(state.gemTargets) ? state.gemTargets : (state.gemTargets = []);
    targets.push({ id: Date.now(), main, subs: [...new Set(subs)].slice(0, 4), done: false, kept: 0 });
    gem.status = 'Đã thêm mục tiêu phụ ma';
    save();
    refreshGemTargets();
  });
  on($('gemSubPick'), 'change', ({ target }) => {
    if (!target || target.type !== 'checkbox') return;
    if ([...all('#gemSubPick input:checked')].length > 4) {
      target.checked = false;
      message('Tối đa 4 chỉ số phụ');
    }
  });
  on($('gemTargetsBox'), 'click', ({ target }) => {
    const btn = target?.closest?.('[data-gem-del]');
    if (!btn) return;
    const id = Number(btn.dataset.gemDel);
    state.gemTargets = (state.gemTargets || []).filter(t => Number(t.id) !== id);
    save();
    refreshGemTargets();
  });
  on($('shopBuyBtn'), 'click', () => {
    const note = $('shopBuyNote');
    const id = Number($('shopBuyId')?.value);
    const num = Math.max(1, Math.min(999, Number($('shopBuyNum')?.value) || 1));
    let row = null;
    try { row = window.configMall?.getDataByKey?.(id) || null; } catch {}
    if (!row) { text(note, `Không tìm thấy ID ${id || '?'} trong configMall.`); return; }
    const type = Number(row.type) || 0;
    let info = `#${row.id} ${row.name || ''} · shop_type ${type} · SL ${num}`;
    if (Array.isArray(row.price)) {
      const gid = Number(row.price[0]), per = Number(row.price[1]) || 1;
      const have = getCount(gid);
      const gname = window.configGoods?.getDataByKey?.(gid)?.name || gid;
      info += ` · giá ${per * num} ${gname} (có ${have})`;
      if (have < per * num) info += ' — client thấy thiếu tiền, vẫn gửi thử';
    }
    const cond = Array.isArray(row.condition) ? row.condition : [];
    if (cond.length) info += ` · điều kiện: ${cond.map(c => Array.isArray(c) ? c.join(':') : String(c)).join(', ')}`;
    try { window.netManager.send('shop.shop_info_c2s', { shop_type: type }); } catch {}
    try {
      window.netManager.send('shop.shop_buy_c2s', { shop_type: type, shop_id: Number(row.id), num });
      const p = { id: Number(row.id), num, at: Date.now() };
      shopBuy.pending = p;
      text(note, info + ' — đã gửi lệnh mua...');
      setTimeout(() => {
        if (shopBuy.pending === p) {
          shopBuy.pending = null;
          text(note, info + ' — chưa thấy phản hồi (server có thể đã từ chối).');
        }
      }, 2500);
    } catch (e) {
      text(note, info + ' — lỗi gửi: ' + e);
    }
  });
  on($('goodsBuyBtn'), 'click', () => {
    const note = $('goodsBuyNote');
    const id = Number($('goodsBuyId')?.value);
    const num = Math.max(1, Math.min(999, Number($('goodsBuyNum')?.value) || 1));
    let g = null;
    try { g = window.configGoods?.getDataByKey?.(id) || null; } catch {}
    if (!g) { text(note, `Không tìm thấy goods ${id || '?'}.`); return; }
    let info = `#${g.id} ${g.name || ''} · type ${g.type} · SL ${num}`;
    if (Array.isArray(g.price) && g.price.length) {
      const gid = Number(g.price[0]), per = Number(g.price[1]) || 1;
      const have = getCount(gid);
      const gname = window.configGoods?.getDataByKey?.(gid)?.name || gid;
      info += ` · giá ${per * num} ${gname} (có ${have})`;
      if (have < per * num) info += ' — client thấy thiếu tiền, vẫn gửi thử';
    } else {
      info += ' · price rỗng (client không có nút mua, vẫn gửi thử)';
    }
    try {
      window.netManager.send('goods.goods_buy_c2s', { goods_id: id, num });
      const p = { id, num, at: Date.now() };
      goodsBuy.pending = p;
      text(note, info + ' — đã gửi goods_buy_c2s...');
      setTimeout(() => {
        if (goodsBuy.pending === p) {
          goodsBuy.pending = null;
          text(note, info + ' — chưa thấy phản hồi (server có thể đã từ chối).');
        }
      }, 2500);
    } catch (e) {
      text(note, info + ' — lỗi gửi: ' + e);
    }
  });
  let fateKeepSig = '';
  function refreshFateKeep() {
    const table = window.configFate_fusion;
    const skills = window.configSkill;
    const container = $('fateKeep');
    if (!table?.getDatas || !skills?.getDataByKey || !container) return;
    const names = new Set();
    for (const recipe of table.getDatas()) {
      for (const entry of (recipe?.passive_skill_group || [])) {
        const rawId = Array.isArray(entry?.[0]) ? entry[0][0] : entry?.[0];
        const id = Number(rawId);
        if (!id) continue;
        let skill = null;
        try { skill = skills.getDataByKey(id); } catch {}
        if (skill?.name) names.add(String(skill.name));
      }
    }
    if (!names.size) return;
    const arr = [...names].sort((a,b) => a.localeCompare(b,'vi'));
    const signature = arr.join('|');
    if (signature === fateKeepSig && container.children.length) return;
    fateKeepSig = signature;
    const selected = new Set(state.fateKeep || []);
    const fragment = document.createDocumentFragment();
    for (const name of arr) {
      const label = document.createElement('label'), input = document.createElement('input');
      input.type = 'checkbox';
      input.value = name;
      input.checked = selected.has(name);
      label.dataset.search = fold(name);
      label.append(input,name);
      fragment.append(label);
    }
    container.replaceChildren(fragment);
    filter('fateKeep');
  }
  let flyBuffSig = '';
  function refreshFlyBuffs() {
    const table = window.configFly_entry;
    const container = $('flyBuffKeep');
    if (!table?.getDatas || !container) return;
    const names = new Map();
    for (const row of (table.getDatas() || [])) {
      const id = Number(row?.id);
      if (!id || names.has(id)) continue;
      const name = String(row?.name || ('Buff #' + id));
      names.set(id, name);
    }
    if (!names.size) return;
    const arr = [...names.entries()].sort((a, b) => a[1].localeCompare(b[1], 'vi'));
    const signature = arr.map(x => x[0] + ':' + x[1]).join('|');
    if (signature === flyBuffSig && container.children.length) return;
    flyBuffSig = signature;
    const selected = new Set((state.flyBuffKeep || []).map(Number));
    const fragment = document.createDocumentFragment();
    for (const [id, name] of arr) {
      const label = document.createElement('label'), input = document.createElement('input');
      input.type = 'checkbox';
      input.value = id;
      input.checked = selected.has(id);
      label.dataset.search = fold(name);
      label.append(input, name);
      fragment.append(label);
    }
    container.replaceChildren(fragment);
    filter('flyBuffKeep');
    updateFlyBuffNote();
  }
  function refreshLists() {
    if (state.minimized) return;
    if (!$('auto').hidden && state.autoFarm) {
      for (const option of $('farmSeed').options) {
        if (+option.value && !option.dataset.named) {
          const name = window.configGoods?.getDataByKey?.(+option.value)?.name;
          if (name) { option.textContent = name; option.dataset.named = '1'; }
        }
      }
    }
    if (!$('auto').hidden) {
      const sel = $('spiritTarget');
      if (sel) for (const option of sel.options) {
        if (+option.value && !option.dataset.named) {
          const cfg = window.configSpirit?.getDataByKey?.(+option.value);
          if (cfg?.mame) {
            option.textContent = (Number(cfg.quality) === 6 ? 'Anh Linh · ' : 'Thánh Linh · ') + cfg.mame;
            option.dataset.named = '1';
          }
        }
      }
    }
    if ($('buff').hidden) return;
    for (const [id,key] of lists) {
      const table = window[key], attrs = window.configAttribute;
      const last = sources.get(id);
      if (!table || (last?.table === table && last.attrs === attrs && last.complete)) continue;
      const rows = table.getDatas?.();
      if (!rows?.length) continue;
      const ids = new Set(rows.map(row=>Number(row?.attr_id)).filter(n=>n>0));
      let complete = true;
      const names = Array.from(ids, n=>{
        const label = attrs?.getDataByKey?.(n)?.name;
        if (!label) complete = false;
        return [n,String(label || 'Buff #'+n)];
      });
      const signature = JSON.stringify(names);
      sources.set(id,{table,attrs,complete,signature});
      if (last?.signature === signature) continue;
      const fragment = document.createDocumentFragment();
      for (const [n,name] of names.sort((a,b)=>a[1].localeCompare(b[1],'vi'))) {
        const label = document.createElement('label'), input = document.createElement('input');
        input.type = 'checkbox';
        input.value = n;
        input.checked = state[id].includes(n);
        label.dataset.search = fold(name);
        label.append(input,name);
        fragment.append(label);
      }
      $(id).replaceChildren(fragment);
      filter(id);
    }
    refreshGemPicker();
    refreshGemTargets();
    refreshFateKeep();
    refreshFlyBuffs();
  }

    const fireClick = (pt) => {
    if (!pt) return false;
    const prevPE = root.style.pointerEvents;
    root.style.pointerEvents = 'none';
    const el = document.elementFromPoint(pt.x, pt.y) || document.querySelector('canvas');
    root.style.pointerEvents = prevPE;
    if (!el) return false;

    const base = {
      bubbles: true,
      cancelable: true,
      view: window,
      clientX: pt.x,
      clientY: pt.y,
      button: 0,
      buttons: 1
    };

    try { el.dispatchEvent(new PointerEvent('pointerdown', { ...base, pointerId: 1, pointerType: 'mouse', isPrimary: true })); } catch {}
    el.dispatchEvent(new MouseEvent('mousedown', base));
    try { el.dispatchEvent(new PointerEvent('pointerup', { ...base, buttons: 0, pointerId: 1, pointerType: 'mouse', isPrimary: true })); } catch {}
    el.dispatchEvent(new MouseEvent('mouseup', { ...base, buttons: 0 }));
    el.dispatchEvent(new MouseEvent('click', { ...base, buttons: 0 }));
    return true;
  };

  const setNativeValue = (el, val) => {
    const proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
    if (setter) setter.call(el, val);
    else el.value = val;
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  };

  const confirmInput = (el) => {
    const ev = { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true, cancelable: true };
    el.dispatchEvent(new KeyboardEvent('keydown', ev));
    el.dispatchEvent(new KeyboardEvent('keypress', ev));
    el.dispatchEvent(new KeyboardEvent('keyup', ev));
    el.blur();
  };

  const codes = () => [...new Set(state.codesText.split(/\r?\n/).map(l=>l.split('|')[0].trim()).filter(l=>l && !l.startsWith('#')))];
  const progress = value => text($('progress'),value);
  function cancelPick() {
    if (!picking) return;
    picking = '';
    setMini(false);
    syncCode();
    message('Đã hủy chọn vị trí');
  }
  function syncCode() {
    text($('codeCount'),`${codes().length} mã`);
    $('points').hidden = state.apiMode;
    $('delayClose').disabled = state.apiMode || !!job;
    $('delayStep').min = state.apiMode ? 500 : 20;
    $('delayStep').value = Math.max(+$('delayStep').min,state.delayStep);
    text($('codeHint'),state.apiMode ? 'Bỏ qua mã trùng. Các lần gửi cách nhau ít nhất 500 ms.' : 'Mở màn hình đổi mã, rồi chọn các vị trí trên game.');
    for (const node of all('[data-pick]')) {
      node.setAttribute('aria-pressed',String(node.dataset.pick === picking));
      node.classList.toggle('set',!!state.coords[node.dataset.pick]);
    }
    for (const id of ['apiMode','clear','codesText','delayStep','delayCycle','maxCycles']) $(id).disabled = !!job;
    text($('start'),job ? 'Dừng · F8' : 'Gửi mã · F8');
  }
  for (const b of all('[data-pick]')) on(b,'click',()=>{
    if (job) return;
    picking = b.dataset.pick;
    syncCode();
    setMini(true);
    text($('connection'),'Chọn vị trí');
  });
  on(window,'click',e=>{
    if (!picking || e.composedPath().includes(root)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    state.coords[picking] = {x:e.clientX,y:e.clientY,w:innerWidth,h:innerHeight};
    picking = '';
    setMini(false);
    syncCode();
    save();
    message('Đã lưu vị trí');
  },{capture:true});
  const findInput = () => {
    const el = document.activeElement;
    if (!el?.matches('textarea,input[type=text],input:not([type])') || el.disabled || el.readOnly || !el.getClientRects().length) return;
    if (/password|username|email/i.test(el.autocomplete) || el.form?.querySelector('input[type=password]')) return;
    return el;
  };
  function stop(why='Đã dừng gửi mã') {
    if (!job) return;
    const oldJob = job;
    job = null;
    oldJob.abort();
    progress(why);
    message(why);
    syncCode();
  }
  async function run() {
    if (disposed || job || picking) return;
    const batch = codes(), api = state.apiMode, pts = state.coords;
    if (!batch.length) return message('Chưa có mã hợp lệ');
    if (state.paused) return message('Bấm Tiếp tục trước khi gửi');
    if (api && !canSend()) return message('Chưa kết nối game');
    if (!api && (!pts.input || !pts.submit)) return message('Hãy chọn ô nhập và nút đổi');
    const token = job = new AbortController();
    const {signal} = token;
    const wait = ms => new Promise((resolve,reject)=>{
      const abort = () => { clearTimeout(timer); reject(signal.reason); };
      const timer = setTimeout(()=>{ signal.removeEventListener('abort',abort); resolve(); }, ms);
      signal.addEventListener('abort',abort,{once:true});
      if (signal.aborted) abort();
    });
    const click = pt => {
      if (pt.w !== innerWidth || pt.h !== innerHeight) throw Error('Hãy chọn lại vị trí sau khi đổi kích thước');
      if (!fireClick(pt)) throw Error('Không bấm được vị trí đã chọn');
    };
    const nm = window.netManager;
    syncCode();
    message('Đang gửi mã…');
    let sent = 0;
    try {
      for (let cycle=0; cycle<state.maxCycles; cycle++) {
        for (const code of batch) {
          signal.throwIfAborted();
          if (api) {
            if (!canSend() || nm !== window.netManager) throw Error('Mất kết nối game');
            if (nm.send('goods.goods_gift_code_c2s',{gift_code:code}) === false) throw Error('Gửi mã thất bại');
          } else {
            click(pts.input);
            await wait(state.delayStep);
            const input = findInput();
            if (!input) throw Error('Không thấy ô nhập mã đang chọn');
            setNativeValue(input,code);
            await wait(60);
            confirmInput(input);
            await wait(state.delayStep);
            click(pts.submit);
          }
          sent++;
          progress(`Đã gửi ${sent}/${batch.length*state.maxCycles} · ${code}`);
          if (!api) {
            await wait(state.delayClose);
            if (pts.close) click(pts.close);
          }
          if (sent < batch.length*state.maxCycles) await wait(Math.max(api ? 500 : 20,state.delayStep));
        }
        if (cycle+1 < state.maxCycles) await wait(state.delayCycle);
      }
      message(`Đã gửi ${sent} mã`);
    } catch (e) {
      if (!signal.aborted) { message('Gửi mã bị gián đoạn'); progress(e.message || 'Lỗi gửi mã'); }
    } finally {
      if (job === token) { job = null; syncCode(); }
    }
  }
  on($('codesText'),'input',()=>{ state.codesText = $('codesText').value; save(); text($('codeCount'),`${codes().length} mã`); });
  on($('clear'),'click',()=>{ state.codesText = $('codesText').value = ''; progress(''); save(); syncCode(); });
  on($('copy'),'click',async()=>{
    const batch = codes().join('\n');
    if (!batch) return message('Chưa có mã hợp lệ');
    try { await navigator.clipboard.writeText(batch); message('Đã sao chép mã'); }
    catch {
      const field = document.createElement('textarea');
      field.value = batch;
      shadow.append(field);
      field.select();
      try { if (!document.execCommand('copy')) throw Error(); message('Đã sao chép mã'); }
      catch { $('codesText').select(); message('Nhấn Ctrl+C để sao chép danh sách'); }
      finally { field.remove(); }
    }
  });
  const toggleRun = ()=>job ? stop() : run();
  on($('start'),'click',toggleRun);
  on(window,'keydown',e=>{
    if (e.key === 'Escape') cancelPick();
  });
  on($('dump'),'click',()=>{
    try {
      const out = {};
      for (const name of Object.keys(window)) {
        if (!/^config[A-Z]/.test(name)) continue;
        try {
          const rows = window[name]?.getDatas?.();
          if (Array.isArray(rows)) out[name.slice(6)] = rows.map(r=>r?._data || r);
        } catch {}
      }
      if (!Object.keys(out).length) return message('Chưa có dữ liệu cấu hình');
      const a = document.createElement('a');
      a.download = 'nam-lun-config.json';
      a.href = URL.createObjectURL(new Blob([JSON.stringify(out)],{type:'application/json'}));
      a.click();
      setTimeout(()=>URL.revokeObjectURL(a.href),1500);
      message('Đã xuất cấu hình');
    } catch { message('Không thể xuất cấu hình'); }
  });

  const delayed = new Set();
  function later(fn,ms) {
    const id = setTimeout(()=>{
      delayed.delete(id);
      if (!disposed && !state.paused && canSend()) fn();
    },ms);
    delayed.add(id);
  }
  function clearDelayed() {
    delayed.forEach(clearTimeout);
    delayed.clear();
  }
  function closeResult(name,key) {
    if (!state.lessFx || !enabled(key) || state.paused) return;
    later(()=>{
      if (enabled(key) && state.lessFx) window.uiMgr?.getOpenView?.(name)?.close?.();
    },120);
  }
  const caches = [bag,resCounts,drawBlocked,coll,mine,sci,farm,dung,tower,relic,furn,path,pray,fate,equip,player,levels,rewards,guard,wing,fly,park,gem,spirit];
  const clean = JSON.stringify(caches);

  // ============================================================
  // TRA CỨU NGƯỜI CHƠI: tìm bạn bè + quét BXH + hồ sơ + nguồn buff
  // ============================================================
  const lookup = {
    active: false, token: 0, stage: '', note: '', copyText: '',
    query: '', folded: '', numericId: '',
    target: null, profile: null, cmp: null, candidates: [],
    rank: { types: [], index: 0, page: 1, cap: 20, maxPage: 0, scanned: 0, reqType: 0, reqPage: 0, sentAt: 0 }
  };
  const lkAttrSourceNames = {1:'Thuộc tính ban đầu',2:'Trang Bị',3:'Nghề',4:'Đồng Hành',5:'Kỹ năng',6:'Công nghệ',7:'Di vật',8:'Thư viện',9:'Thú cưỡi',10:'Trang Viên',11:'Tượng',13:'Thần khí',14:'Võ Hồn',15:'Thức Tỉnh Ấn Ký',16:'Thời trang',17:'Nâng Bậc Mạo Hiểm',18:'Chỗ Đỗ Xe',19:'Thẻ Đặc Quyền',20:'Phụ ma thần khí',21:'Đeo Lưng',22:'Nhẫn',23:'Mùa Giải Hàng Hải',24:'Thú Cưng Bay',25:'Tướng Tinh',26:'Thần Thụ Chúc Phúc',27:'Con Đường Thông Thần',28:'Thủ Hộ Linh',29:'Lò Ma Pháp',30:'Huy Hiệu',31:'Tháp Vòm Sao',32:'Bí Bảo'};
  const lkRankTypes = [1002, 1001, 1003, 1004, 1036, 1037];
  const lkRankFallback = {1001:'Cấp độ',1002:'Lực chiến',1003:'Ải',1004:'Đấu Trường',1036:'Ải liên server',1037:'Đấu Trường Thế Giới'};
  const lkEsc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const lkNum = n => { let x; try { x = Number(typeof n?.toNumber === 'function' ? n.toNumber() : n); } catch { x = NaN; } return Number.isFinite(x) ? x.toLocaleString('vi-VN') : String(n ?? ''); };
  const lkId = x => {
    if (x == null) return '';
    if (typeof x === 'object') {
      if (typeof x.toString === 'function') { const s = String(x); if (/^-?\d+$/.test(s)) return s; }
      if ('low' in x && 'high' in x) { try { return String((BigInt(x.high >>> 0) << 32n) + BigInt(x.low >>> 0)); } catch {} }
    }
    return String(x);
  };
  const lkCfg = (name, key) => { try { return window[name]?.getDataByKey?.(key) ?? null; } catch { return null; } };
  const lkCfg2 = (name, k1, v1, k2, v2) => { try { return window[name]?.getDataByKeys?.(k1, v1, k2, v2) ?? null; } catch { return null; } };
  const lkLang = id => {
    if (!id) return '';
    for (const name of ['configLanguage','configLanguage_vn','configLanguage_ui_vn','configLanguage_ui']) {
      try { const t = window[name]?.getDataByKey?.(Number(id))?.text; if (t) return String(t); } catch {}
    }
    return '';
  };
  const lkKvMap = list => { const o = {}; if (Array.isArray(list)) for (const e of list) if (e) o[Number(e.k)] = e.v; return o; };
  const lkKvGet = (list, key) => { if (Array.isArray(list)) for (const e of list) if (e && Number(e.k) === key) return e.v; return 0; };
  const lkAttrRow = id => { try { return window.configAttribute?.getDataByKey?.(Number(id)) || null; } catch { return null; } };
  const lkAttrName = id => lkAttrRow(id)?.name || ('#' + id);
  const lkAttrVal = (id, v) => {
    const row = lkAttrRow(id), n = Number(v), st = row ? Number(row.show_type) : 1;
    if (st === 2) return lkNum(n / 100) + '%';
    if (st === 3) return lkNum(Math.floor(n / 100) / 100);
    return lkNum(n);
  };
  const lkAttrPairs = list => (Array.isArray(list) ? list : []).filter(e => e).map(e => `${lkAttrName(e.k)}: ${lkAttrVal(e.k, e.v)}`);
  const lkSourceName = type => {
    try { const n = window.configAttr_source?.getDataByKey?.(Number(type))?.name; if (n) return String(n); } catch {}
    return lkAttrSourceNames[Number(type)] || ('Nguồn #' + type);
  };
  const lkRankName = type => {
    try { const n = window.configRanktype?.getDataByKey?.(Number(type))?.name; if (n) return String(n); } catch {}
    return lkRankFallback[type] || ('BXH #' + type);
  };
  const lkQuality = q => { const c = lkCfg('configColor', Number(q)); return c?.name ? String(c.name) : ''; };

  function lkSetNote(msg) {
    lookup.note = String(msg ?? '');
    const el = $('lookupNote');
    if (el) text(el, lookup.note);
  }
  function lkSetBusy(busy) {
    const btn = $('lookupBtn');
    if (!btn) return;
    const label = busy ? 'Hủy tra cứu' : 'Tìm & lấy dữ liệu';
    if (btn.textContent !== label) btn.textContent = label;
  }
  function lkClearTimers() {
    for (const id of lookup.timers || []) clearTimeout(id);
    if (lookup.timers) lookup.timers.clear();
  }
  lookup.timers = new Set();
  function lkLater(ms, fn) {
    const token = lookup.token;
    const id = setTimeout(() => {
      lookup.timers.delete(id);
      if (disposed || token !== lookup.token || !lookup.active) return;
      try { fn(); } catch (e) { report('Tra cứu', e); lkFail('Lỗi khi xử lý kết quả tra cứu.'); }
    }, ms);
    lookup.timers.add(id);
    return id;
  }
  function lkAlive(token) { return !disposed && lookup.active && token === lookup.token; }
  function lkSend(name, payload) {
    try {
      if (!canSend()) return false;
      window.netManager.send(name, payload);
      return true;
    } catch (e) { report('Tra cứu', e); return false; }
  }
  function lookupAbort(msg) {
    lookup.token++;
    lookup.active = false;
    lookup.stage = '';
    lkClearTimers();
    lkSetBusy(false);
    if (typeof msg === 'string' && msg) {
      lookup.target = lookup.profile = lookup.cmp = null;
      lookup.candidates = [];
      lookup.copyText = '';
      const box = $('lookupResult');
      if (box) box.innerHTML = '';
      lkSetNote(msg);
    }
  }

  function lkStart() {
    if (disposed) return;
    const input = $('lookupName');
    const q = String(input?.value ?? '').trim();
    if (!q) { lkSetNote('Nhập tên nhân vật hoặc UID trước.'); input?.focus(); return; }
    if (!online || !canSend()) { lkSetNote('Chưa kết nối game. Vào game rồi thử lại.'); return; }
    lookupAbort();
    lookup.token++;
    const token = lookup.token;
    lookup.active = true;
    lookup.stage = '';
    lookup.query = q;
    lookup.folded = fold(q);
    lookup.numericId = /^\d{5,20}$/.test(q) ? q : '';
    lookup.target = lookup.profile = lookup.cmp = null;
    lookup.candidates = [];
    lookup.copyText = '';
    lookup.note = '';
    Object.assign(lookup.rank, { types: [], index: 0, page: 1, cap: 20, maxPage: 0, scanned: 0, reqType: 0, reqPage: 0, sentAt: 0 });
    const box = $('lookupResult');
    if (box) box.innerHTML = '';
    lkSetBusy(true);
    message('Đang tra cứu ' + q);
    if (lookup.numericId) {
      lkFetchProfile(token, { id: lookup.numericId, name: '', via: 'UID' });
      return;
    }
    lookup.stage = 'search';
    lkSetNote(`Đang tìm "${q}" trong tìm kiếm bạn bè…`);
    if (!lkSend('friend.friend_search_c2s', { content: q })) { lkFail('Không gửi được yêu cầu tìm kiếm.'); return; }
    lkLater(4500, () => {
      if (lookup.stage !== 'search') return;
      lookup.stage = '';
      lkStartRank(token);
    });
  }

  function lookupHandleSearch(msg) {
    if (!lookup.active || lookup.stage !== 'search') return;
    const token = lookup.token;
    const list = Array.isArray(msg?.role_list) ? msg.role_list : [];
    if (!list.length) { lookup.stage = ''; lkStartRank(token); return; }
    let exact = null;
    for (const r of list) {
      if (r && r.name && fold(String(r.name)) === lookup.folded) { exact = r; break; }
    }
    if (exact) {
      lkFetchProfile(token, { id: exact.role_id, name: String(exact.name ?? ''), lv: exact.lv, score: exact.cur_power, via: 'Tìm bạn bè', fromFriend: true });
      return;
    }
    const cands = [];
    for (const r of list) {
      if (!r || !r.name) continue;
      if (cands.length >= 12) break;
      cands.push({ id: r.role_id, name: String(r.name), lv: r.lv, score: r.cur_power, via: 'Tìm bạn bè', fromFriend: true });
    }
    if (!cands.length) { lookup.stage = ''; lkStartRank(token); return; }
    lookup.stage = '';
    lookup.candidates = cands;
    lkFinish('Tìm bạn bè trả về vài kết quả gần giống — chọn ứng viên bên dưới.');
  }

  function lkStartRank(token) {
    if (!lkAlive(token)) return;
    lkClearTimers();
    Object.assign(lookup.rank, { types: lkRankTypes.slice(), index: 0, page: 1, cap: 20, maxPage: 0, scanned: 0, reqType: 0, reqPage: 0, sentAt: 0 });
    lookup.stage = 'rank';
    lkSendRankPage(token);
  }
  function lkSendRankPage(token) {
    if (!lkAlive(token) || lookup.stage !== 'rank') return;
    const r = lookup.rank;
    const type = r.types[r.index];
    if (!type) { lkRankDone(token); return; }
    const page = r.page;
    r.reqType = type;
    r.reqPage = page;
    r.sentAt = Date.now();
    const typeName = lkRankName(type);
    lkSetNote(`Đang quét BXH ${typeName} · trang ${page}${r.maxPage ? '/' + r.maxPage : ''} · đã xem ${r.scanned} người${lookup.candidates.length ? ' · ' + lookup.candidates.length + ' gần giống' : ''}`);
    if (!lkSend('rank.rank_data_list_c2s', { request: [{ type, server: 1, page }] })) { lkFail('Không gửi được yêu cầu BXH.'); return; }
    lkLater(4800, () => {
      if (lookup.stage !== 'rank' || lookup.token !== token) return;
      if (lookup.rank.reqType === type && lookup.rank.reqPage === page && lookup.rank.sentAt > 0) {
        lookup.rank.sentAt = 0;
        lkNextRankType(token);
      }
    });
  }
  function lkNextRankType(token) {
    if (!lkAlive(token) || lookup.stage !== 'rank') return;
    const r = lookup.rank;
    if (lookup.candidates.length) {
      lookup.candidates = lookup.candidates.slice(0, 12);
      lookup.stage = '';
      lkFinish(`Đã thấy ${lookup.candidates.length} người gần giống trên BXH (đã xem ${r.scanned} người). Chọn ứng viên bên dưới hoặc nhập đúng tên hơn.`);
      return;
    }
    r.index++;
    r.page = 1;
    r.maxPage = 0;
    r.reqType = 0;
    r.reqPage = 0;
    r.sentAt = 0;
    if (r.index >= r.types.length) { lkRankDone(token); return; }
    lkLater(200, () => lkSendRankPage(token));
  }
  function lkRankDone(token) {
    if (!lkAlive(token)) return;
    lookup.stage = '';
    const scanned = lookup.rank.scanned;
    if (lookup.candidates.length) {
      lookup.candidates = lookup.candidates.slice(0, 12);
      lkFinish(`Không thấy trùng khớp chính xác trên BXH (đã xem ${scanned} người). Chọn ứng viên gần giống bên dưới hoặc nhập đúng tên hơn.`);
    } else {
      lkFinish(`Không tìm thấy "${lookup.query}" trong tìm bạn bè/BXH (đã xem ${scanned} người). Người chơi có thể ngoài top ${lookup.rank.cap} trang mỗi bảng hoặc khác máy chủ.`);
    }
  }
  function lookupHandleRank(msg) {
    if (!lookup.active || lookup.stage !== 'rank') return;
    const token = lookup.token, r = lookup.rank;
    const list = Array.isArray(msg?.rank_data_list) ? msg.rank_data_list : [];
    for (const data of list) {
      if (!data) continue;
      if (Number(data.type) !== r.reqType || Number(data.page) !== r.reqPage) continue;
      r.sentAt = 0;
      const maxPage = Math.max(1, Number(data.max_page) || 1);
      r.maxPage = Math.min(maxPage, r.cap);
      const entries = Array.isArray(data.rank_info) ? data.rank_info : [];
      r.scanned += entries.length;
      const typeName = lkRankName(r.reqType);
      let exact = null;
      for (const e of entries) {
        if (!e) continue;
        const name = String(e.name ?? ''), f = fold(name);
        if (lookup.numericId) {
          if (lkId(e.belong_id) === lookup.numericId) { exact = e; break; }
          continue;
        }
        if (f === lookup.folded) { exact = e; break; }
        if (f && (f.includes(lookup.folded) || lookup.folded.includes(f))) {
          if (lookup.candidates.length < 12 && !lookup.candidates.some(c => lkId(c.id) === lkId(e.belong_id))) {
            lookup.candidates.push({ id: e.belong_id, name, rank: e.rank, score: e.score, rankType: r.reqType, rankTypeName: typeName, guildName: e.guild_name, servId: e.serv_id, figure: e.figure, head: e.head, via: 'BXH ' + typeName, fromRank: true });
          }
        }
      }
      if (exact) {
        lookup.candidates = [];
        lkFetchProfile(token, { id: exact.belong_id, name: String(exact.name ?? ''), rank: exact.rank, score: exact.score, rankType: r.reqType, rankTypeName: typeName, guildName: exact.guild_name, servId: exact.serv_id, figure: exact.figure, head: exact.head, via: 'BXH ' + typeName, fromRank: true });
        return;
      }
      if (r.page < r.maxPage) {
        r.page++;
        lkLater(280, () => lkSendRankPage(token));
      } else {
        lkNextRankType(token);
      }
      return;
    }
  }

  function lkFetchProfile(token, target) {
    if (!lkAlive(token)) return;
    lkClearTimers();
    lookup.stage = 'other';
    lookup.profile = null;
    lookup.cmp = null;
    lookup.target = target;
    lkSetNote(`Đang tải hồ sơ ${target.name || ('UID ' + lkId(target.id))}…`);
    lkRender();
    if (!lkSend('role.role_others_c2s', { role_id: [target.id], source: 0 })) { lkFail('Không gửi được yêu cầu hồ sơ.'); return; }
    lkLater(6500, () => {
      if (lookup.stage !== 'other') return;
      lookup.stage = '';
      if (target.fromRank) lkFinish('Không nhận được hồ sơ đầy đủ (server không trả lời); đang hiển thị dữ liệu lấy từ BXH.');
      else lkFail(`Không nhận được hồ sơ cho ${target.name || ('UID ' + lkId(target.id))}.`);
    });
  }
  function lookupHandleOther(msg) {
    if (!lookup.active || lookup.stage !== 'other') return;
    const list = Array.isArray(msg?.other_role_info) ? msg.other_role_info : [];
    if (!list.length) return;
    const tid = lkId(lookup.target?.id);
    let entry = list.find(e => lkId(e?.role_id) === tid);
    if (!entry && list.length === 1 && lookup.target?.via === 'UID') entry = list[0];
    if (!entry) return;
    lookup.profile = entry;
    lkClearTimers();
    lookup.stage = 'cmp';
    lkRender();
    lkSetNote('Đã có hồ sơ — đang tải nguồn buff…');
    if (!lkSend('role.role_sp_cmp_c2s', { target_id: lookup.target.id, source: 0 })) { lkFinish('Đã có hồ sơ nhưng không gửi được yêu cầu nguồn buff.'); return; }
    lkLater(6500, () => {
      if (lookup.stage !== 'cmp') return;
      lkFinish('Đã có hồ sơ nhưng không nhận được bảng nguồn buff (server không trả lời role_sp_cmp).');
    });
  }
  function lookupHandleCmp(msg) {
    if (!lookup.active || lookup.stage !== 'cmp') return;
    lookup.cmp = msg || {};
    lkFinish('Xong — đã lấy hồ sơ và nguồn buff.');
  }
  function lkChooseCandidate(c) {
    if (!c || disposed) return;
    if (!online || !canSend()) { lkSetNote('Chưa kết nối game.'); return; }
    lookupAbort();
    lkClearTimers();
    lookup.token++;
    const token = lookup.token;
    lookup.active = true;
    lookup.stage = 'other';
    lookup.candidates = [];
    lookup.copyText = '';
    lookup.profile = lookup.cmp = null;
    lookup.target = { ...c, fromRank: !!(c.fromRank || c.rank != null) };
    const box = $('lookupResult');
    if (box) box.innerHTML = '';
    lkSetBusy(true);
    lkFetchProfile(token, lookup.target);
  }
  function lkFinish(msg) {
    lkClearTimers();
    lookup.active = false;
    lookup.stage = '';
    lookup.token++;
    lkSetBusy(false);
    lkRender();
    lkSetNote(msg || '');
    message('Đã tra cứu xong');
  }
  function lkFail(msg) {
    lkClearTimers();
    lookup.active = false;
    lookup.stage = '';
    lookup.token++;
    lkSetBusy(false);
    lkRender();
    lkSetNote(msg || 'Tra cứu thất bại.');
    message('Tra cứu thất bại');
  }

  function lkInfoMap(p) {
    const map = {};
    const info = p?.info_list;
    if (info) {
      if (Array.isArray(info.kv)) for (const e of info.kv) if (e) map[Number(e.k)] = e.v;
      if (Array.isArray(info.ks)) for (const e of info.ks) if (e) map[Number(e.k)] = e.s;
    }
    return map;
  }
  function lkBasicRows(t, p) {
    const info = lkInfoMap(p), ext = lkKvMap(p?.ext), fig = p?.figure || t?.figure || {};
    const rows = [];
    const add = (l, v) => { if (v !== '' && v != null) rows.push([l, String(v)]); };
    const name = String(info[1004] ?? t?.name ?? '').trim();
    add('Tên', name || '(chưa rõ)');
    const uid = lkId(t?.id || info[1003]);
    if (uid) add('UID', uid);
    const server = Number(ext[6]) || Number(info[1006]) || Number(t?.servId) || 0;
    if (server) add('Máy chủ', 'S' + server);
    if (info[1001] != null) add('Cấp', 'Lv.' + info[1001]);
    else if (t?.lv != null) add('Cấp', 'Lv.' + t.lv);
    if (info[1007] != null) add('Lực chiến', lkNum(info[1007]));
    else if (t?.fromFriend && t?.score != null) add('Lực chiến', lkNum(t.score));
    if (Number(info[1005]) > 0) add('VIP', info[1005]);
    if (info[1008] != null) { const j = lkCfg('configJobs', Number(info[1008])); add('Nghề', j?.name || ('#' + info[1008])); }
    if (info[1012] != null) add('Giới tính', Number(info[1012]) === 2 ? 'Nữ' : Number(info[1012]) === 1 ? 'Nam' : info[1012]);
    if (info[1018]) {
      let g = String(info[1018]);
      if (info[1025]) g += ` · cấp ${info[1025]}`;
      if (info[1026]) g += ` · ${info[1026]} thành viên`;
      add('Gia tộc', g);
    }
    if (info[1024]) add('Bạn đời', info[1024]);
    if (info[1021]) { const mb = lkCfg('configMbti', Number(info[1021])); add('MBTI', mb?.type || info[1021]); }
    const titleId = Number(fig.current_title) || 0;
    if (titleId > 0) {
      const tt = lkCfg('configTitle', titleId);
      add('Danh hiệu', (tt && (lkLang(tt.language_ui_id) || lkLang(tt.id))) || ('Danh hiệu #' + titleId));
    }
    if (Number(ext[17]) > 0) add('Độ thân mật', lkNum(ext[17]));
    if (Number(ext[18]) > 0) {
      const ag = lkCfg('configAngel', Number(ext[18]));
      add('Hộ vệ thiên sứ', `${ag?.name || ('#' + ext[18])}${Number(ext[19]) > 0 ? ' · ' + ext[19] + ' sao' : ''}`);
    }
    if (t?.rank != null) add('BXH', `#${t.rank}${t.rankTypeName ? ' · ' + t.rankTypeName : ''}${t.score != null ? ' · ' + lkNum(t.score) : ''}`);
    return rows;
  }
  function lkFigureRows(t, p) {
    const fig = (p?.figure && Object.keys(p.figure).length ? p.figure : null) || t?.figure || {};
    const eq = Array.isArray(fig.equip_list) ? fig.equip_list : [];
    const rows = [];
    const add = (l, v) => { if (v !== '' && v != null) rows.push([l, String(v)]); };
    const jobId = Number(fig.job_figure) || 0;
    if (jobId > 0) { const j = lkCfg('configJobs', jobId); add('Nghề (model)', j?.name || ('#' + jobId)); }
    const skinId = Number(lkKvGet(Array.isArray(fig.skin_list) ? fig.skin_list : [], 2)) || 0;
    if (skinId > 0) { const sk = lkCfg('configSkin', skinId); add('Trang phục', sk?.name || ('Skin #' + skinId)); }
    const mountId = Number(fig.mount_figure) || 0;
    if (mountId > 0) { const m = lkCfg('configMount', mountId); add('Thú cưỡi', m?.name || ('#' + mountId)); }
    const artId = Number(fig.artifact_figure) || 0;
    if (artId > 0) {
      let a = lkCfg('configArtifact', artId);
      if (!a) { try { a = (window.configArtifact?.getDatas?.() || []).find(x => Array.isArray(x?.fashion) && x.fashion.includes(artId)); } catch {} }
      add('Thần khí', a?.name || ('#' + artId));
    }
    const fateId = Number(lkKvGet(eq, 4)) || 0;
    if (fateId > 0) { const f = lkCfg('configFate', fateId); add('Võ Hồn', f?.name || ('#' + fateId)); }
    const wingId = Number(lkKvGet(eq, 5)) || 0;
    if (wingId > 0) { const w = lkCfg('configBack_decoration', wingId); add('Đeo lưng', w?.name || ('#' + wingId)); }
    const relicId = Number(lkKvGet(eq, 6)) || 0;
    if (relicId > 0) { const r = lkCfg2('configRelic', 'id', relicId, 'level', 1); add('Di vật', r?.name || ('#' + relicId)); }
    const ringId = Number(lkKvGet(eq, 7)) || 0;
    if (ringId > 0) {
      const r = lkCfg('configRing', ringId);
      const q = r ? lkQuality(r.quality) : '';
      add('Nhẫn', `${r?.name || ('#' + ringId)}${q ? ' (' + q + ')' : ''}`);
    }
    const hair = Number(fig.hair_figure) || 0;
    const weapon = Number(lkKvGet(eq, 1)) || 0, orn = Number(lkKvGet(eq, 2)) || 0, face = Number(lkKvGet(eq, 3)) || 0;
    const extra = [];
    if (hair > 0) extra.push('Màu #' + hair);
    if (weapon > 0) extra.push('Vũ khí #' + weapon);
    if (orn > 0) extra.push('Phụ kiện #' + orn);
    if (face > 0) extra.push('Khuôn mặt #' + face);
    if (extra.length) add('Ngoại hình', extra.join(' · '));
    if (p?.lover_figure) add('Bạn đời (model)', 'Có');
    return rows;
  }
  function lkExtraRows(t, p) {
    const rows = [];
    if (!p) return rows;
    const add = (l, v) => { if (v !== '' && v != null) rows.push([l, String(v)]); };
    const fly = lkKvMap(p.fly_pet);
    const flyId = Number(fly[2]) || 0;
    if (flyId > 0) {
      const f = lkCfg('configFly', flyId);
      const q = lkQuality(Number(fly[3]) || Number(f?.quality) || 0);
      add('Thú cưng bay', `${f?.name || ('#' + flyId)}${q ? ' (' + q + ')' : ''}`);
    }
    if (Array.isArray(p.pet_list) && p.pet_list.length) {
      const pets = p.pet_list.filter(x => x && Number(x.pet_id) > 0).map(x => {
        const c = lkCfg('configPet', Number(x.pet_id));
        return `${c?.name || ('#' + x.pet_id)} Lv.${x.pet_lev ?? '?'}`;
      });
      if (pets.length) add('Thú cưng', pets.join(' · '));
    }
    if (Array.isArray(p.badge_level) && p.badge_level.length) {
      const badges = p.badge_level.filter(x => x && Number(x.type) > 0).map(x => {
        const c = lkCfg2('configBadge', 'badge_id', Number(x.type), 'level', Number(x.level));
        return `${c?.name || c?.all_name || ('Huy hiệu #' + x.type)}${c ? '' : ' (cấp ' + (x.level ?? '?') + ')'}`;
      });
      if (badges.length) add('Huy hiệu', badges.join(' · '));
    }
    return rows;
  }
  function lkEquipRows(p) {
    const list = Array.isArray(p?.other_equip_list) ? p.other_equip_list.slice() : [];
    list.sort((a, b) => (Number(a?.location) || 0) - (Number(b?.location) || 0) || (Number(a?.tab) || 0) - (Number(b?.tab) || 0));
    return list.map(e => {
      const cfg = lkCfg('configEquipment', Number(e.config_id));
      const name = cfg?.name || ('Trang bị #' + e.config_id);
      let meta = `Ô ${e.location ?? '?'} · Lv.${e.equip_lv ?? '?'}`;
      if (Number(e.refine_lv) > 0) meta += ` · CH +${e.refine_lv}`;
      if (Number(e.power) > 0) meta += ` · ${lkNum(e.power)} LC`;
      return { name, meta, base: lkAttrPairs(e.base_attr), rand: lkAttrPairs(e.rand_attr) };
    });
  }
  function lkBuffData(cmp, p) {
    const sources = [], objs = [], totals = [];
    const sys = Array.isArray(cmp?.target_system_sp) ? cmp.target_system_sp : [];
    for (const s of sys) {
      if (!s) continue;
      const attrs = lkAttrPairs(s.attr_list);
      if (!attrs.length) continue;
      const type = Number(s.type);
      sources.push({ type, name: lkSourceName(type), attrs });
    }
    sources.sort((a, b) => a.type - b.type);
    const objList = Array.isArray(cmp?.target_attr_obj) ? cmp.target_attr_obj : [];
    for (const o of objList) {
      if (!o) continue;
      const attrs = lkAttrPairs(o.attr_list);
      if (!attrs.length) continue;
      const type = Number(o.type), id = Number(o.id) || 0;
      let label;
      if (type === 1) label = id === 0 ? 'Thú cưng — chỉ số chung' : 'Thú cưng ' + (lkCfg('configPet', id)?.name || '#' + id);
      else if (type === 2) label = id === 0 ? 'Kỹ năng — chỉ số chung' : 'Kỹ năng #' + id;
      else label = `Nhóm ${type} #${id}`;
      objs.push({ label, attrs });
    }
    const totalSrc = Array.isArray(cmp?.target_attr) && cmp.target_attr.length ? cmp.target_attr : (Array.isArray(p?.sp_list) ? p.sp_list : []);
    for (const e of totalSrc) if (e) totals.push(`${lkAttrName(e.k)}: ${lkAttrVal(e.k, e.v)}`);
    return { sources, objs, totals };
  }
  function lkRowsHtml(rows) {
    return rows.map(([l, v]) => `<div class="lkRow"><span>${lkEsc(l)}</span><b>${lkEsc(v)}</b></div>`).join('');
  }
  function lkBuildCopy(t, p, cmp) {
    const out = [];
    const section = (title, rows) => {
      if (!rows || !rows.length) return;
      out.push('', '== ' + title + ' ==');
      for (const row of rows) out.push(row[0] + ': ' + row[1]);
    };
    section('HỒ SƠ', lkBasicRows(t, p));
    section('NGOẠI HÌNH & HỆ THỐNG', lkFigureRows(t, p));
    section('KHÁC', lkExtraRows(t, p));
    const eqs = lkEquipRows(p);
    if (eqs.length) {
      out.push('', `== TRANG BỊ (${eqs.length}) ==`);
      for (const e of eqs) {
        out.push(`- ${e.name} | ${e.meta}`);
        if (e.base.length) out.push('  Gốc: ' + e.base.join(', '));
        if (e.rand.length) out.push('  Phụ: ' + e.rand.join(', '));
      }
    }
    const buf = lkBuffData(cmp, p);
    if (buf.sources.length) {
      out.push('', `== BUFF TỪ ĐÂU (${buf.sources.length} nguồn) ==`);
      for (const s of buf.sources) out.push(`- ${s.name}: ${s.attrs.join(', ')}`);
    }
    if (buf.objs.length) {
      out.push('', '== THÚ CƯNG / KỸ NĂNG ==');
      for (const o of buf.objs) out.push(`- ${o.label}: ${o.attrs.join(', ')}`);
    }
    if (buf.totals.length) { out.push('', '== TỔNG CHỈ SỐ ==', buf.totals.join(', ')); }
    return out.join('\n').trim();
  }
  function lkRender() {
    const box = $('lookupResult');
    if (!box) return;
    const parts = [];
    const t = lookup.target, p = lookup.profile, cmp = lookup.cmp;
    if (lookup.candidates.length) {
      parts.push('<h3>Ứng viên gần giống <small>chọn để tải hồ sơ</small></h3>');
      parts.push(lookup.candidates.map((c, i) => {
        const extra = [c.via || '', c.guildName ? 'Gia tộc ' + c.guildName : '', c.lv ? 'Lv.' + c.lv : '', c.servId ? 'S' + c.servId : ''].filter(Boolean).join(' · ');
        const score = c.score != null ? ' · ' + lkNum(c.score) : '';
        return `<button type="button" class="lkCand" data-lk-cand="${i}"><b>${lkEsc(c.name || ('UID ' + lkId(c.id)))}</b>${c.rank != null ? ' · hạng #' + lkEsc(c.rank) : ''}${lkEsc(score)}<small>${lkEsc(extra)} · UID ${lkEsc(lkId(c.id))}</small></button>`;
      }).join(''));
    }
    if (t) {
      parts.push(`<h3>Hồ sơ <small>${lkEsc(t.via || '')}</small></h3>`);
      parts.push(lkRowsHtml(lkBasicRows(t, p)));
      const fig = lkFigureRows(t, p);
      if (fig.length) parts.push('<h3>Ngoại hình &amp; hệ thống</h3>', lkRowsHtml(fig));
      const extra = lkExtraRows(t, p);
      if (extra.length) parts.push('<h3>Khác</h3>', lkRowsHtml(extra));
      const eqs = lkEquipRows(p);
      if (eqs.length) {
        parts.push(`<h3>Trang bị <small>${eqs.length} món · từ hồ sơ</small></h3>`);
        parts.push(eqs.map(e => `<div class="lkItem"><div class="lkItemHead"><b>${lkEsc(e.name)}</b><span>${lkEsc(e.meta)}</span></div>${e.base.length ? `<div class="lkAttrs">${e.base.map(a => `<span>${lkEsc(a)}</span>`).join('')}</div>` : ''}${e.rand.length ? `<div class="lkAttrs">${e.rand.map(a => `<span>${lkEsc(a)}</span>`).join('')}</div>` : ''}</div>`).join(''));
      } else if (p) {
        parts.push('<h3>Trang bị</h3><p class="lkNote">Hồ sơ không kèm danh sách trang bị.</p>');
      }
      const buf = lkBuffData(cmp, p);
      if (p || cmp) {
        parts.push(`<h3>Buff từ đâu <small>${cmp ? buf.sources.length + ' nguồn' : 'chưa có dữ liệu so sánh'}</small></h3>`);
        if (buf.sources.length) {
          parts.push(buf.sources.map(s => `<div class="lkSrc"><b>${lkEsc(s.name)}</b><small>${s.attrs.length} chỉ số</small><div class="lkAttrs">${s.attrs.map(a => `<span>${lkEsc(a)}</span>`).join('')}</div></div>`).join(''));
        } else if (cmp) {
          parts.push('<p class="lkNote">Server không trả về phân rã nguồn buff (target_system_sp trống).</p>');
        }
        if (buf.objs.length) {
          parts.push(`<details class="lkMore"><summary>Thú cưng / kỹ năng · ${buf.objs.length} nhóm</summary>${buf.objs.map(o => `<div class="lkSrc"><b>${lkEsc(o.label)}</b><small>${o.attrs.length} chỉ số</small><div class="lkAttrs">${o.attrs.map(a => `<span>${lkEsc(a)}</span>`).join('')}</div></div>`).join('')}</details>`);
        }
        if (buf.totals.length) {
          parts.push(`<details class="lkMore"${buf.sources.length ? '' : ' open'}><summary>Tổng chỉ số hiện tại · ${buf.totals.length}</summary><div class="lkAttrs">${buf.totals.map(a => `<span>${lkEsc(a)}</span>`).join('')}</div></details>`);
        }
      }
      const raw = { target: { id: lkId(t.id), name: t.name, rank: t.rank, score: t.score, rankType: t.rankType, via: t.via }, profile: p, compare: cmp };
      parts.push(`<details class="lkMore"><summary>Dữ liệu gốc (debug)</summary><pre class="lkPre">${lkEsc(JSON.stringify(raw, null, 1))}</pre></details>`);
    }
    box.innerHTML = parts.join('');
    lookup.copyText = t ? lkBuildCopy(t, p, cmp) : '';
  }

  on($('lookupBtn'),'click',()=>{
    try {
      if (lookup.active) { lookupAbort('Đã hủy tra cứu.'); message('Đã hủy tra cứu'); return; }
      lkStart();
    } catch (e) { report('Tra cứu', e); lkFail('Lỗi tra cứu.'); }
  });
  on($('lookupName'),'keydown',e=>{
    if (e.key !== 'Enter') return;
    e.preventDefault();
    try {
      if (lookup.active) { lookupAbort('Đã hủy tra cứu.'); message('Đã hủy tra cứu'); return; }
      lkStart();
    } catch (err) { report('Tra cứu', err); lkFail('Lỗi tra cứu.'); }
  });
  on($('lookupResult'),'click',e=>{
    try {
      const btn = e.target?.closest?.('[data-lk-cand]');
      if (!btn) return;
      const c = lookup.candidates[Number(btn.dataset.lkCand)];
      if (c) lkChooseCandidate(c);
    } catch (err) { report('Tra cứu', err); }
  });
  on($('lookupCopy'),'click',async()=>{
    const out = lookup.copyText || '';
    if (!out) { message('Chưa có dữ liệu để sao chép'); return; }
    try { await navigator.clipboard.writeText(out); message('Đã sao chép kết quả tra cứu'); }
    catch {
      const field = document.createElement('textarea');
      field.value = out;
      shadow.append(field);
      field.select();
      try { if (!document.execCommand('copy')) throw Error(); message('Đã sao chép kết quả tra cứu'); }
      catch { message('Không sao chép được'); }
      finally { field.remove(); }
    }
  });

  function resetData() {
    clearDelayed();
    lookupAbort(lookup.active ? 'Đã đổi kết nối, hủy tra cứu.' : '');
    stop('Đã đổi kết nối');
    const defaults = JSON.parse(clean);
    caches.forEach((cache,i)=>{
      for (const k of Object.keys(cache)) delete cache[k];
      Object.assign(cache,defaults[i]);
    });
    resetClaims();
    for (const task of tasks) task.next = 0;
    ownRoleId = drawLastInfoReq = drawCooldownUntil = 0;
    drawPools.length = 0;
    drawPending = null;
    scienceGroups.clear();
    sources.clear();
    state.useGems = $('useGems').checked = false;
  }
  const tasks = [
    ['autoDraw',autoDrawTick,()=>drawCooldownUntil],
    ['autoClaim',autoClaimTick,()=>claim.next],
    ['autoSkills',()=>cardTick('skill'),()=>levels.skill.next],
    ['autoPets',()=>cardTick('pet'),()=>levels.pet.next],
    ['autoPetTalent',petTalentTick,()=>levels.petTalent.next],
    ['autoLamp',lampTick,()=>levels.lamp.next],
    ['autoMount',()=>expTick('mount'),()=>levels.mount.next],
    ['autoArtifact',()=>expTick('artifact'),()=>levels.artifact.next],
    ['autoTitle',titleTick,()=>levels.title.next],
    ['autoStarTower',starTowerTick,()=>levels.stower.next],
    ['autoMountTalent',mountTalentTick,()=>levels.mountTalent.next],
    ['autoBadge',badgeTick,()=>levels.badge.next],
    ['autoEnhance',autoEnhanceTick,()=>coll.lastEnhanceAt+280],
    ['autoMine',autoMineTick,()=>mine.cooldownUntil],
    ['autoScience',autoScienceTick,()=>sci.cooldownUntil],
    ['autoFarm',autoFarmTick,()=>farm.cooldownUntil],
    ['autoDungeon',autoDungeonTick,()=>dung.cooldownUntil],
    ['autoFateTower',autoFateTowerTick,()=>tower.cooldownUntil],
    ['autoRelic',autoRelicTick,()=>relic.cooldownUntil],
    ['autoFurnace',autoFurnaceTick,()=>furn.cooldownUntil],
    ['autoPath',autoPathTick,()=>path.cooldownUntil],
    ['autoPray',autoPrayTick,()=>pray.cooldownUntil],
    ['autoFate',autoFateTick,()=>fate.cooldownUntil],
    ['autoFateLevel',autoFateLevelTick,()=>fate.levelCooldown],
    ['autoFateFusion',autoFateFusionTick,()=>fate.fusionCooldown],
    ['autoGuardian',autoGuardianTick,()=>guard.cooldownUntil],
    ['autoParkingMount',autoParkingMountTick,()=>park.cooldownUntil],
    ['autoWing',autoWingTick,()=>wing.cooldownUntil],
    ['autoFlyNurture',autoFlyTick,()=>fly.cooldownUntil],
    ['autoArtifactGem',autoGemTick,()=>gem.cooldownUntil],
    ['autoSpirit',autoSpiritTick,()=>spirit.cooldownUntil],
    ['autoEquip',autoEquipTick,()=>equip.cooldownUntil]
  ];
  let active = [], taskTimer, pollTimer;
  function tick() {
    taskTimer = null;
    if (disposed || state.paused || !active.length || !canSend() || netBound !== window.netManager) return;
    const now = Date.now();
    let next = Infinity;
    for (const task of active) {
      const [key,fn,due] = task;
      if (now >= (task.next || 0)) {
        try { fn(); } catch (e) { report(key,e); }
        const deadline = due();
        task.next = deadline > now ? deadline : now + 120;
      }
      next = Math.min(next,task.next);
    }
    feedback();
    taskTimer = setTimeout(tick,Math.max(16,next-Date.now()));
  }
  function schedule() {
    clearTimeout(taskTimer);
    active = tasks.filter(([key])=>enabled(key) || (key === 'autoScience' && state.autoSciSpeed) || (key === 'autoDungeon' && state.autoArtifactGem) || (key === 'autoSpirit' && state.autoSpiritReshape));
    if (!state.paused && active.length && online) taskTimer = setTimeout(tick,0);
  }
  function status() {
    feedback();
    text($('connection'),picking ? 'Chọn vị trí' : !online ? 'Chờ game' : state.paused ? 'Đã dừng' : `${active.length} tác vụ`);
    $('connection').classList.toggle('online',online && !state.paused);
    text($('pause'),state.paused ? 'Tiếp tục' : 'Tạm dừng');
    $('farmOptions').hidden = !state.autoFarm;
    $('dungeonOptions').hidden = !state.autoDungeon;
    $('spiritOptions').hidden = !(state.autoSpirit || state.autoSpiritReshape);
    $('gems').hidden = !state.autoSciSpeed;
    $('fateDType').disabled = !state.fateDismantle;
    for (const b of all('[data-profile]')) b.setAttribute('aria-pressed',String(b.dataset.profile===state.profile));
  }
  function poll() {
    if (disposed) return;
    try {
      const changed = netBound && netBound !== window.netManager;
      if (changed || (online && !canSend())) { unbindNet(); resetData(); }
      const connected = bindNet() && canSend();
      if (online !== connected || changed || (connected && !state.paused && active.length && !taskTimer)) {
        online = connected;
        schedule();
        status();
      }
    } catch (e) { report('Kết nối',e); }
    try { patchCombatSpeed(); patchCombatUnit(); } catch (e) { report('Hệ số chiến đấu',e); }
    try { patchLampSpeed(); } catch (e) { report('Tốc độ đèn',e); }
    try { ensureLampRolling(Date.now()); } catch (e) { report('Auto roll đèn',e); }
    try { battleStatus(); } catch (e) { report('Chỉ số',e); }
    try { visuals(); } catch (e) { report('Đồ họa',e); }
    try { updateToolHidden(); } catch {}
    try { refreshLists(); } catch (e) { report('Danh sách',e); }
    pollTimer = setTimeout(poll,document.hidden ? 1000 : !netBound ? (performance.now() < 30000 ? 160 : 1000) : state.dimBattle ? 350 : 900);
  }
  on(document,'visibilitychange',()=>{ clearTimeout(pollTimer); poll(); if (document.hidden) flush(); });
  for (const input of all('input[id],select,textarea')) {
    const key = input.id;
    if (!(key in state)) continue;
    if (input.type === 'checkbox') input.checked = enabled(key);
    else input.value = state[key];
    if (key === 'codesText') continue;
    on(input,'change',()=>{
      if (input.type === 'checkbox') state[key] = input.checked;
      else if (input.type === 'number' && (key === 'speedMult' || key === 'dameMult' || key === 'defMult')) {
        state[key] = mult(input.value, state[key], +input.max);
        input.value = state[key];
      } else if (input.type === 'number') {
        state[key] = number(input.value,state[key],+input.min,+input.max);
        input.value = state[key];
      } else state[key] = key === 'fateMode' ? input.value : +input.value;
      if (key === 'autoSciSpeed' && !state.autoSciSpeed) state.useGems = $('useGems').checked = false;
      if (key === 'autoFate' || key === 'fateDismantle' || key === 'fateDType') fate.autoSig = '';
      if (key === 'autoFateLevel' || key === 'autoFateFusion') { fate.infoReq = 0; fate.levelPending = null; fate.fusionPending = null; fate.fusionChoice = null; }
      if (key === 'prayTab' || key === 'prayRarity' || key === 'gemQuality') { pray.opt = null; pray.pending = null; }
      if (key === 'spiritTarget') { spirit.pending = null; spirit.cooldownUntil = 0; spirit.status = 'Đang chuẩn bị'; }
      if (key === 'autoDungeon') {
        dung.pending = null; dung.blocked = {}; dung.enterBlocked = {}; dung.lastReq = 0; dung.lastEnterAt = 0;
        dung.cooldownUntil = 0; dung.claimUntil = 0; dung.soloReq = 0; dung.status = state.autoDungeon ? 'Đang chuẩn bị' : '';
        if (state.autoDungeon) {
          try { window.netManager.send('dungeon.dungeon_list_c2s', {}); } catch {}
          if ((Number(state.dungeonType) || 0) === 57 || !Number(state.dungeonType)) {
            try { window.netManager.send('dungeon.dungeon_league_hard_info_c2s', {}); } catch {}
          }
          requestBag();
        }
      }
      if (key === 'autoGuardian') {
        guard.pending = null; guard.listReq = 0; guard.formReq = 0; guard.cooldownUntil = 0; guard.blocked = {};
        guard.status = state.autoGuardian ? 'Đang chuẩn bị' : '';
        if (state.autoGuardian) {
          try {
            window.netManager.send('angel.angel_list_c2s', {});
            window.netManager.send('angel.angel_star_array_c2s', {});
          } catch {}
          requestBag();
        }
      }
      if (key === 'autoWing') {
        wing.pending = null; wing.lastReq = 0; wing.cooldownUntil = 0; wing.blocked = {};
        wing.status = state.autoWing ? 'Đang chuẩn bị' : '';
        if (state.autoWing) {
          try { window.netManager.send('wing.wing_info_c2s', {}); } catch {}
          requestBag();
        }
      }
      if (key === 'autoParkingMount') {
        park.pending = null; park.lastReq = 0; park.mountReq = 0; park.cooldownUntil = 0; park.blocked = {};
        park.status = state.autoParkingMount ? 'Đang chuẩn bị' : '';
        if (state.autoParkingMount) {
          try {
            window.netManager.send('car_park.car_park_car_info_c2s', {});
            window.netManager.send('mount.mount_info_c2s', {});
          } catch {}
          requestBag();
        }
      }
      if (key === 'autoArtifactGem') {
        gem.pending = null; gem.lastReq = 0; gem.cooldownUntil = 0; gem.blocked = {};
        gem.status = state.autoArtifactGem ? 'Đang chuẩn bị' : '';
        dung.pending = null; dung.blocked = {}; dung.lastReq = 0; dung.lastEnterAt = 0; dung.cooldownUntil = 0; dung.claimUntil = 0;
        if (state.autoArtifactGem) {
          try {
            window.netManager.send('artifact_gem.artifact_gem_info_c2s', {});
            window.netManager.send('dungeon.dungeon_list_c2s', {});
          } catch {}
          requestBag();
        }
      }
      if (key === 'autoPray') {
        pray.pending = null; pray.opt = null; pray.info = null; pray.lastReq = 0; pray.cooldownUntil = 0;
        pray.status = state.autoPray ? 'Đang chuẩn bị' : '';
        if (state.autoPray) {
          try { window.netManager.send('home.home_farm_statue_info_c2s', {}); } catch {}
          requestBag();
        }
      }
      if (key === 'autoSpirit' || key === 'autoSpiritReshape') {
        spirit.pending = null; spirit.lastReq = 0; spirit.cooldownUntil = 0;
        spirit.status = (state.autoSpirit || state.autoSpiritReshape) ? 'Đang chuẩn bị' : '';
        if (state.autoSpirit || state.autoSpiritReshape) {
          try { window.netManager.send('spirit.spirit_info_c2s', {}); } catch {}
          requestBag();
        }
      }
      if (key === 'autoFlyNurture') {
        fly.pending = null; fly.cooldownUntil = 0; fly.done = false; fly.found = null; fly.hatchPending = [];
        fly.lastReq = { base: 0, pet: 0, egg: 0, use: 0 };
        fly.status = state.autoFlyNurture ? 'Đang chuẩn bị' : '';
        if (state.autoFlyNurture) {
          try {
            window.netManager.send('fly.fly_hybrid_base_info_c2s', {});
            window.netManager.send('fly.fly_egg_info_c2s', {});
            window.netManager.send('fly.fly_pet_info_c2s', {});
            window.netManager.send('fly.fly_hybrid_shelves_info_c2s', {});
          } catch {}
          requestBag();
        }
      }
      if (key === 'apiMode') syncCode();
      if (flags.includes(key)) {
        if (key === 'autoClaim') resetClaims();
        if (key === 'autoEquip') { equip.lastReq = 0; equip.cond = null; equip.sorted = null; equip.tabReady = false; equip.loaded = false; equip.lamp = { lastOpenAt: state.autoEquip ? Date.now() : 0, lastTry: 0, tries: 0 }; }
        if (upgrades.includes(key)) updateMaster();
        const task = tasks.find(([id])=>id===(key==='autoSciSpeed'?'autoScience':key.startsWith('autoDraw')?'autoDraw':key==='autoSpiritReshape'?'autoSpirit':key));
        if (task) task.next = 0;
        if (key === 'autoArtifactGem') {
          const dt = tasks.find(([id])=>id==='autoDungeon');
          if (dt) dt.next = 0;
        }
        if (key === 'autoSpirit' || key === 'autoSpiritReshape') {
          const st = tasks.find(([id])=>id==='autoSpirit');
          if (st) st.next = 0;
        }
        schedule();
      }
      if (key === 'dimBattle' || key === 'lessFx') visuals();
      status();
      save();
    });
  }
  for (const b of all('[data-profile]')) on(b,'click',()=>{
    state.profile = b.dataset.profile;
    state.dimBattle = $('dimBattle').checked = state.profile === 'minimum';
    state.lessFx = $('lessFx').checked = state.profile !== 'original';
    visuals();
    status();
    save();
  });
  on($('pause'),'click',()=>{
    state.paused = !state.paused;
    if (state.paused) { stop(); clearDelayed(); } else { claim.next = 0; for (const task of tasks) task.next = 0; }
    message(state.paused ? 'Đã tạm dừng' : 'Sẵn sàng');
    schedule();
    status();
    save();
  });
  function destroy() {
    if (disposed) return;
    disposed = true;
    stop();
    clearDelayed();
    clearTimeout(pollTimer);
    clearTimeout(taskTimer);
    lookupAbort();
    flush();
    life.abort();
    observer.disconnect();
    unbindNet();
    restoreCombat();
    restoreLampSpeed();
    for (const key of overrides.keys()) release(key);
    setBackdrop(false);
    root.remove();
    delete window[KEY];
  }
  on($('close'),'click',destroy);
  window[KEY] = { destroy };
  updateMaster();
  syncCode();
  schedule();
  status();
  poll();
})();
