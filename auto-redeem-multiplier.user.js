// ==UserScript==
// @name         Auto Redeem + Multiplier (Speed / Dame / Defense)
// @namespace    mush.redeem.mult
// @version      1.10.0
// @description  Hub UI tab trái: Redeem API, auto triệu hồi nhanh, nhận tất cả, cường hóa Thư viện, Di vật, Lò Ma Pháp, Con đường, Cầu nguyện (tối đa rarity + % buff), Võ Hồn (Cầu nguyện + tự phân tách), leo Tháp Võ Hồn, Tự mặc đồ theo bảng Tự động thắp đèn, đào mỏ ưu tiên đào sâu, nghiên cứu, trồng trọt, phó bản leo cao nhất, tăng tốc roll đèn, nền đen hiện số ải, giảm hiệu ứng
// @updateURL    https://raw.githubusercontent.com/NightSky1905/nam-lun-auto-tool/main/auto-redeem-multiplier.user.js
// @downloadURL  https://raw.githubusercontent.com/NightSky1905/nam-lun-auto-tool/main/auto-redeem-multiplier.user.js
// @match        https://221-132-19-173.sslip.io/54bc54059afb777bd5b9ae55f6ccfbda92297c134ca28dad42ca094803d4bd814d133f04811436a21a0958741a2789f721718157643d7c775a7d6df342f3376b/play*
// @run-at       document-idle
// @grant        none
// ==/UserScript==

(() => {
  'use strict';

  // Chỉ chạy đúng link play của server này, không mở ở web/trang khác
  const ALLOWED_ORIGIN = 'https://221-132-19-173.sslip.io';
  const ALLOWED_PATH = '/54bc54059afb777bd5b9ae55f6ccfbda92297c134ca28dad42ca094803d4bd814d133f04811436a21a0958741a2789f721718157643d7c775a7d6df342f3376b/play';
  if (location.origin !== ALLOWED_ORIGIN || location.pathname !== ALLOWED_PATH) return;

  const KEY = '__redeem_ui_v1__';
  if (window[KEY]?.destroy) window[KEY].destroy();

  const clampMult = (v, max = 1000) => {
    v = parseFloat(v);
    if (!Number.isFinite(v) || v <= 0) return 1;
    return Math.min(max, Math.max(0.1, v));
  };

  const DEFAULT_CODES = [
    'DENQUANG | Đèn Thần: 1000, Đá: 10000',
    'BUATHANUY | Búa Thần Uy: 100000',
    'DATHUCTINH | Thuỷ Tinh Thức Tỉnh: 100000',
    'BANHRANG | Bánh Răng Tăng Cường: 100000'
  ].join('\n');

  const saved = (() => {
    try { return JSON.parse(localStorage.getItem(KEY) || '{}'); }
    catch { return {}; }
  })();

  const state = {
    running: false,
    picking: null,
    minimized: false,
    codesText: saved.codesText || DEFAULT_CODES,
    coords: saved.coords || { input: null, submit: null, close: null },
    delayStep: Number(saved.delayStep) || 260,
    delayClose: Number(saved.delayClose) || 450,
    delayCycle: Number(saved.delayCycle) || 200,
    maxCycles: Number(saved.maxCycles) || 0,
    speedMult: clampMult(saved.speedMult ?? 1, 50),
    dameMult: clampMult(saved.dameMult ?? 1, 1000),
    defMult: clampMult(saved.defMult ?? 1, 1000),
    apiMode: saved.apiMode !== false,
    autoBox: !!saved.autoBox,
    autoClaim: !!saved.autoClaim,
    autoEnhance: !!saved.autoEnhance,
    autoMine: !!saved.autoMine,
    autoScience: !!saved.autoScience,
    autoSciSpeed: !!saved.autoSciSpeed,
    autoFarm: !!saved.autoFarm,
    farmSeed: Number(saved.farmSeed) || 0,
    autoDungeon: !!saved.autoDungeon,
    autoRelic: !!saved.autoRelic,
    autoFurnace: !!saved.autoFurnace,
    autoPath: !!saved.autoPath,
    autoPray: !!saved.autoPray,
    autoFateTower: !!saved.autoFateTower,
    autoFate: !!saved.autoFate,
    fateDismantle: saved.fateDismantle !== false,
    fateDType: [1, 2, 3].includes(Number(saved.fateDType)) ? Number(saved.fateDType) : 1,
    fateMode: ['auto', '1', '10'].includes(saved.fateMode) ? saved.fateMode : 'auto',
    autoEquip: !!saved.autoEquip,
    pathKeep: Array.isArray(saved.pathKeep) ? saved.pathKeep : [],
    prayKeep: Array.isArray(saved.prayKeep) ? saved.prayKeep : [],
    autoDrawSkill: saved.autoDrawSkill !== undefined ? !!saved.autoDrawSkill : (saved.autoDraw === 'both' || saved.autoDraw === '1'),
    autoDrawPet: saved.autoDrawPet !== undefined ? !!saved.autoDrawPet : (saved.autoDraw === 'both' || saved.autoDraw === '2'),
    dimBattle: !!saved.dimBattle,
    dimOpacity: Number.isFinite(Number(saved.dimOpacity)) ? Math.min(90, Math.max(0, Number(saved.dimOpacity))) : 60,
    lessFx: !!saved.lessFx,
    boxCount: 0,
    hookState: 'off',
    lastCode: '-',
    status: 'Sẵn sàng',
    sniffing: false,
    lastNetLog: null
  };

  let abortTimer = null;
  let saveTimer = null;
  let origFetch = null;
  let origXhrOpen = null;
  let origXhrSend = null;

  const fmt = (n) => Number(n || 0).toLocaleString('vi-VN');

  const saveState = () => {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      try {
        localStorage.setItem(KEY, JSON.stringify({
          codesText: state.codesText,
          coords: state.coords,
          delayStep: state.delayStep,
          delayClose: state.delayClose,
          delayCycle: state.delayCycle,
          maxCycles: state.maxCycles,
          speedMult: state.speedMult,
          dameMult: state.dameMult,
          defMult: state.defMult,
          apiMode: state.apiMode,
          autoBox: state.autoBox,
          autoClaim: state.autoClaim,
          autoEnhance: state.autoEnhance,
          autoMine: state.autoMine,
          autoScience: state.autoScience,
          autoSciSpeed: state.autoSciSpeed,
          autoFarm: state.autoFarm,
          farmSeed: state.farmSeed,
          autoDungeon: state.autoDungeon,
          autoRelic: state.autoRelic,
          autoFurnace: state.autoFurnace,
          autoPath: state.autoPath,
          autoPray: state.autoPray,
          autoFateTower: state.autoFateTower,
          autoFate: state.autoFate,
          fateDismantle: state.fateDismantle,
          fateDType: state.fateDType,
          fateMode: state.fateMode,
          autoEquip: state.autoEquip,
          pathKeep: state.pathKeep,
          prayKeep: state.prayKeep,
          autoDrawSkill: state.autoDrawSkill,
          autoDrawPet: state.autoDrawPet,
          dimBattle: state.dimBattle,
          dimOpacity: state.dimOpacity,
          lessFx: state.lessFx
        }));
      } catch {}
    }, 300);
  };

  const parseCodes = (text) => {
    return text
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line && !line.startsWith('#'))
      .map((line) => {
        const [rawCode, rawRewards = ''] = line.split('|');
        const code = (rawCode || '').trim();
        const items = [];
        if (rawRewards.trim()) {
          rawRewards.split(',').forEach((part) => {
            const idx = part.lastIndexOf(':');
            if (idx === -1) return;
            const name = part.slice(0, idx).trim();
            const amt = Number(part.slice(idx + 1).replace(/[^\d.-]/g, ''));
            if (name && Number.isFinite(amt) && amt !== 0) items.push({ name, amt });
          });
        }
        return { code, items };
      })
      .filter((x) => x.code);
  };

  const sleep = (ms) => new Promise((resolve) => {
    abortTimer = setTimeout(resolve, Math.max(20, ms));
  });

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

  const findInput = () => {
    const active = document.activeElement;
    if (active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA') && !root.contains(active)) {
      return active;
    }
    const candidates = Array.from(document.querySelectorAll('input, textarea'))
      .filter((el) => !root.contains(el) && el.type !== 'hidden' && el.type !== 'checkbox' && el.type !== 'radio');
    return candidates.find((el) => {
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0;
    }) || candidates[candidates.length - 1] || null;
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

  // SVG Icons (no emojis)
  const SVG = {
    play: '<svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>',
    stop: '<svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="6" width="12" height="12" rx="1.5"/></svg>',
    target: '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/></svg>',
    reset: '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg>',
    minus: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 12h14"/></svg>',
    plus: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 5v14M5 12h14"/></svg>',
    close: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 6L6 18M6 6l12 12"/></svg>'
  };

  // Inject minimal stylesheet
  const style = document.createElement('style');
  style.textContent = `
    #rdm-root{position:fixed;top:16px;right:16px;width:640px;max-width:calc(100vw - 20px);background:#14171f;color:#e8ecf4;border:1px solid #2b3242;border-radius:10px;font:12px/1.4 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;z-index:2147483647;box-shadow:0 10px 28px rgba(0,0,0,.45);user-select:none;will-change:transform}
    #rdm-root *{box-sizing:border-box}
    #rdm-head{display:flex;align-items:center;justify-content:space-between;padding:8px 10px;border-bottom:1px solid #232936;cursor:move;background:#191d27;border-radius:10px 10px 0 0}
    #rdm-root.min #rdm-head{border-bottom:none;border-radius:10px}
    #rdm-root.min #rdm-body{display:none}
    .rdm-title{display:flex;align-items:center;gap:7px;font-weight:600;font-size:12px;color:#f3f6fc}
    .rdm-dot{width:7px;height:7px;border-radius:50%;background:#64748b;flex-shrink:0}
    .rdm-dot.on{background:#22c55e}
    .rdm-dot.pick{background:#f59e0b}
    .rdm-hbtns{display:flex;gap:4px}
    .rdm-ibtn{width:24px;height:24px;display:inline-flex;align-items:center;justify-content:center;border:1px solid transparent;border-radius:6px;background:transparent;color:#94a3b8;cursor:pointer;padding:0;transition:background .15s,color .15s}
    .rdm-ibtn:hover{background:#252c3b;color:#f1f5f9}
    #rdm-body{padding:0;display:flex;flex-direction:column}
    .rdm-shell{display:flex;min-height:380px;max-height:calc(100vh - 96px)}
    .rdm-content{flex:1;min-width:0;padding:10px;display:flex;flex-direction:column;gap:8px;overflow-y:auto}
    .rdm-note{font-size:11px;color:#8b97ad}
    .rdm-bigchk{font-size:13px;font-weight:700;color:#f8fafc;padding:2px 0}
    .rdm-stats{display:grid;grid-template-columns:1fr 1fr;gap:6px}
    .rdm-card{background:#1b202b;border:1px solid #272e3d;border-radius:7px;padding:6px 8px}
    .rdm-lbl{font-size:10px;color:#8b97ad;text-transform:uppercase;letter-spacing:.3px}
    .rdm-val{font-size:14px;font-weight:700;color:#f8fafc;margin-top:1px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .rdm-val.ok{color:#4ade80}
    .rdm-list{background:#10131a;border:1px solid #252c3a;border-radius:7px;padding:5px 8px;max-height:74px;overflow:auto;font-size:11px}
    .rdm-row{display:flex;justify-content:space-between;gap:8px;padding:2px 0;border-bottom:1px solid rgba(255,255,255,.04)}
    .rdm-row:last-child{border-bottom:none}
    .rdm-row span:first-child{color:#cbd5e1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .rdm-row span:last-child{color:#93c5fd;font-weight:600;flex-shrink:0}
    .rdm-empty{color:#64748b;font-style:italic}
    .rdm-ta{width:100%;height:92px;background:#0f1218;color:#e2e8f0;border:1px solid #2a3140;border-radius:7px;padding:6px 7px;font:11px/1.35 ui-monospace,SFMono-Regular,Consolas,monospace;resize:vertical;outline:none}
    .rdm-ta:focus,.rdm-in:focus{border-color:#3b82f6}
    .rdm-coords{display:grid;grid-template-columns:repeat(3,1fr);gap:5px}
    .rdm-grid4{display:grid;grid-template-columns:repeat(4,1fr);gap:5px}
    .rdm-grid3{display:grid;grid-template-columns:repeat(3,1fr);gap:5px}
    .rdm-fld{display:flex;flex-direction:column;gap:2px}
    .rdm-fld label{font-size:10px;color:#8b97ad}
    .rdm-in{width:100%;background:#0f1218;color:#f1f5f9;border:1px solid #2a3140;border-radius:7px;padding:7px 7px;font-size:12px;outline:none}
    .rdm-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;border:1px solid #2d3548;background:#1e2432;color:#e2e8f0;border-radius:8px;padding:9px 11px;font-size:12px;font-weight:700;font-family:inherit;cursor:pointer;transition:background .15s,border-color .15s}
    .rdm-btn:hover{background:#283042;border-color:#3d4861}
    .rdm-btn.primary{background:#16a34a;border-color:#15803d;color:#fff}
    .rdm-btn.primary:hover{background:#15803d}
    .rdm-btn.danger{background:#dc2626;border-color:#b91c1c;color:#fff}
    .rdm-btn.danger:hover{background:#b91c1c}
    .rdm-btn.set{border-color:#22c55e66;color:#86efac}
    .rdm-btn.active{border-color:#f59e0b;background:#451a03;color:#fde68a}
    .rdm-actions{display:grid;grid-template-columns:1fr auto auto;gap:6px}
    .rdm-foot{display:flex;justify-content:space-between;align-items:center;font-size:11px;color:#7c89a1;padding-top:6px;margin-top:auto;border-top:1px solid #232936}
    .rdm-chk{display:flex;align-items:center;gap:6px;cursor:pointer;color:#94a3b8;font-size:12px}
    .rdm-chk input{width:15px;height:15px}
    .rdm-chk input{accent-color:#16a34a;margin:0}
    .rdm-mult{background:#1b202b;border:1px solid #272e3d;border-radius:7px;padding:6px 8px;display:flex;flex-direction:column;gap:5px}
    .rdm-mult-head{display:flex;justify-content:space-between;align-items:center}
    .rdm-hook{font-size:10px;font-weight:600;color:#f87171}
    .rdm-hook.half{color:#fbbf24}
    .rdm-hook.on{color:#4ade80}
    .rdm-boxcount{color:#93c5fd;font-weight:600}
    select.rdm-in{padding:6px 6px;cursor:pointer}
    .rdm-sec{background:#1b202b;border:1px solid #272e3d;border-radius:8px;padding:7px 8px;display:flex;flex-direction:column;gap:6px}
    .rdm-sec-head{display:flex;justify-content:space-between;align-items:center;gap:6px}
    .rdm-sec-head>span:first-child{font-size:10px;font-weight:700;color:#94a3b8;text-transform:uppercase;letter-spacing:.4px}
    .rdm-toggles{display:grid;grid-template-columns:repeat(3,1fr);gap:4px 8px}
    .rdm-toggles .rdm-chk{font-size:12px;white-space:nowrap}
    .rdm-toggles{gap:6px 8px}
    .rdm-inline{display:flex;align-items:center;gap:6px}
    .rdm-inline .rdm-lbl{flex-shrink:0}
    .rdm-inline select{flex:1;min-width:0}
    #rdm-coords-wrap{display:flex;flex-direction:column}
    .rdm-sub{padding-left:18px;font-size:11px;color:#93c5fd}
    .rdm-details{padding:6px 8px}
    .rdm-details>summary{cursor:pointer;font-size:11px;font-weight:700;color:#cbd5e1;list-style:none;display:flex;justify-content:space-between;align-items:center;gap:6px}
    .rdm-details>summary::-webkit-details-marker{display:none}
    .rdm-details>summary::before{content:'▸';color:#60a5fa;margin-right:4px}
    .rdm-details[open]>summary::before{content:'▾'}
    .rdm-details[open]{gap:5px}
    .rdm-bufflist{display:grid;grid-template-columns:1fr 1fr;gap:2px 6px;max-height:118px;overflow:auto;background:#10131a;border:1px solid #252c3a;border-radius:6px;padding:5px 6px}
    .rdm-bufflist .rdm-chk{font-size:10.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .rdm-tabs{display:flex;flex-direction:column;gap:6px;width:106px;flex-shrink:0;padding:8px;background:#12161e;border-right:1px solid #232936;border-radius:0 0 0 10px;overflow-y:auto}
    .rdm-tab{display:block;width:100%;padding:11px 6px;font-size:12px;font-weight:700;font-family:inherit;border:1px solid #2a3140;border-radius:9px;background:#171c26;color:#94a3b8;cursor:pointer;text-align:center;transition:color .15s,background .15s,border-color .15s}
    .rdm-tab:hover{color:#e2e8f0;background:#1c2330}
    .rdm-tab.active{background:#16324a;color:#4ade80;border-color:#3b82f6}
    .rdm-pane{display:none;flex-direction:column;gap:8px}
    .rdm-pane.active{display:flex}
    .rdm-cardrow{display:flex;justify-content:space-between;align-items:center;gap:8px}
    .rdm-cardrow .rdm-val{margin-top:0}
    .rdm-autorow{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
    .rdm-autorow select{flex:1;min-width:130px}
    .rdm-buffwrap{display:grid;grid-template-columns:1fr 1fr;gap:8px;align-items:start}
    .rdm-buffwrap .rdm-bufflist{max-height:190px}
    .rdm-buffwrap .rdm-details{min-width:0}
    #rdm-stage{position:fixed;inset:0;display:none;align-items:center;justify-content:center;pointer-events:none;z-index:2147483645;color:#fff;font:700 46px/1.1 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;letter-spacing:2px;text-shadow:0 0 18px rgba(255,255,255,.35)}
  `;
  document.head.appendChild(style);

  const stageEl = document.createElement('div');
  stageEl.id = 'rdm-stage';

  const root = document.createElement('div');
  root.id = 'rdm-root';
  root.innerHTML = `
    <div id="rdm-head">
      <div class="rdm-title"><span class="rdm-dot" id="rdm-dot"></span><span>Auto Tool</span></div>
      <div class="rdm-hbtns">
        <button class="rdm-ibtn" id="rdm-min" title="Thu gọn">${SVG.minus}</button>
        <button class="rdm-ibtn" id="rdm-cls" title="Đóng">${SVG.close}</button>
      </div>
    </div>
    <div id="rdm-body">
      <div class="rdm-shell">
        <div class="rdm-tabs">
          <button class="rdm-tab active" data-tab="auto" type="button">Tự động</button>
          <button class="rdm-tab" data-tab="combat" type="button">Chiến đấu</button>
          <button class="rdm-tab" data-tab="buff" type="button">Buff giữ</button>
          <button class="rdm-tab" data-tab="fate" type="button">Võ Hồn</button>
          <button class="rdm-tab" data-tab="redeem" type="button">Redeem</button>
        </div>

        <div class="rdm-content">
          <div class="rdm-pane active" data-pane="auto">
            <div class="rdm-card rdm-cardrow"><span class="rdm-lbl">Mã vừa nhập</span><span class="rdm-val" id="rdm-last">-</span></div>
            <div class="rdm-sec">
              <div class="rdm-sec-head"><span>Tự động</span></div>
              <div class="rdm-toggles">
                <label class="rdm-chk"><input type="checkbox" id="rdm-autoclaim"> Nhận tất cả</label>
                <label class="rdm-chk"><input type="checkbox" id="rdm-autoenhance"> Cường hóa thư viện</label>
                <label class="rdm-chk"><input type="checkbox" id="rdm-automine"> Đào mỏ</label>
                <label class="rdm-chk"><input type="checkbox" id="rdm-autoscience"> Nghiên cứu</label>
                <label class="rdm-chk"><input type="checkbox" id="rdm-autofarm"> Trồng trọt</label>
                <label class="rdm-chk"><input type="checkbox" id="rdm-autodungeon"> Phó bản</label>
                <label class="rdm-chk"><input type="checkbox" id="rdm-autorelic"> Di vật</label>
                <label class="rdm-chk"><input type="checkbox" id="rdm-autofurnace"> Lò Ma Pháp</label>
                <label class="rdm-chk"><input type="checkbox" id="rdm-autopath"> Con đường</label>
                <label class="rdm-chk"><input type="checkbox" id="rdm-autopray"> Cầu nguyện</label>
                <label class="rdm-chk"><input type="checkbox" id="rdm-autoequip"> Tự mặc đồ</label>
                <label class="rdm-chk"><input type="checkbox" id="rdm-apimode"> Nhập mã API</label>
                <label class="rdm-chk" title="Tự động triệu hồi pool kỹ năng"><input type="checkbox" id="rdm-autodraw-skill"> Triệu hồi kỹ năng</label>
                <label class="rdm-chk" title="Tự động triệu hồi pool thú cưng"><input type="checkbox" id="rdm-autodraw-pet"> Triệu hồi thú cưng</label>
              </div>
              <div class="rdm-autorow">
                <label class="rdm-chk"><input type="checkbox" id="rdm-autoscispeed"> Tăng tốc nghiên cứu</label>
                <span class="rdm-lbl" style="margin-left:auto">Hạt</span>
                <select class="rdm-in" id="rdm-farmseed" style="flex:0 0 150px;min-width:0">
                  <option value="0">Tự động</option>
                  <option value="101">Hạt 101</option>
                  <option value="102">Hạt 102</option>
                  <option value="103">Hạt 103</option>
                  <option value="105">Hạt 105</option>
                  <option value="106">Hạt 106</option>
                  <option value="107">Hạt 107</option>
                </select>
              </div>
            </div>
          </div>

          <div class="rdm-pane" data-pane="combat">
            <div class="rdm-sec">
              <div class="rdm-sec-head"><span>Chiến đấu</span><span class="rdm-hook" id="rdm-hook">Hook: chưa</span></div>
              <div class="rdm-grid3">
                <div class="rdm-fld"><label>Tốc độ</label><input class="rdm-in" id="rdm-m-speed" type="number" min="0.1" max="50" step="0.5" title="Tốc độ trận đấu + tốc độ roll đèn"></div>
                <div class="rdm-fld"><label>Sát thương</label><input class="rdm-in" id="rdm-m-dame" type="number" min="0.1" max="1000" step="1"></div>
                <div class="rdm-fld"><label>Phòng thủ</label><input class="rdm-in" id="rdm-m-def" type="number" min="0.1" max="1000" step="1"></div>
              </div>
            </div>
            <div class="rdm-sec">
              <div class="rdm-sec-head"><span>Hiển thị</span></div>
              <div class="rdm-toggles">
                <label class="rdm-chk" title="Chỉ đen nền chiến đấu, UI vẫn hiện, kèm số ải hiện tại"><input type="checkbox" id="rdm-dimbattle"> Nền đen + số ải</label>
                <label class="rdm-chk"><input type="checkbox" id="rdm-lessfx"> Giảm hiệu ứng</label>
              </div>
              <div class="rdm-inline">
                <span class="rdm-note" style="flex:1">Chỉ đen vùng chiến đấu, giữ nguyên UI và hiện số ải.</span>
                <button class="rdm-btn" id="rdm-dump" title="Tải JSON toàn bộ bảng config (wiki)">Dump config</button>
              </div>
            </div>
          </div>

          <div class="rdm-pane" data-pane="buff">
            <div class="rdm-buffwrap">
              <details class="rdm-sec rdm-details" open>
                <summary>Buff giữ – Con đường sinh mệnh <span class="rdm-boxcount" id="rdm-pathkeep-n">(0)</span></summary>
                <input class="rdm-in" id="rdm-pathkeep-q" type="search" placeholder="Tìm buff...">
                <div class="rdm-bufflist" id="rdm-pathkeep-list"></div>
              </details>
              <details class="rdm-sec rdm-details" open>
                <summary>Buff giữ – Cầu nguyện <span class="rdm-boxcount" id="rdm-praykeep-n">(0)</span></summary>
                <input class="rdm-in" id="rdm-praykeep-q" type="search" placeholder="Tìm buff...">
                <div class="rdm-bufflist" id="rdm-praykeep-list"></div>
              </details>
            </div>
          </div>

          <div class="rdm-pane" data-pane="fate">
            <div class="rdm-sec">
              <div class="rdm-sec-head"><span>Cầu nguyện Võ Hồn</span></div>
              <label class="rdm-chk rdm-bigchk"><input type="checkbox" id="rdm-autofate"> Tự động triệu hồi Võ Hồn</label>
              <label class="rdm-chk rdm-bigchk"><input type="checkbox" id="rdm-autofatetower"> Tự động leo Tháp Võ Hồn</label>
              <div class="rdm-toggles">
                <label class="rdm-chk"><input type="checkbox" id="rdm-fatedismantle"> Tự động Phân Tách</label>
              </div>
              <div class="rdm-grid3">
                <div class="rdm-fld"><label>Phân tách tối đa</label>
                  <select class="rdm-in" id="rdm-fatedtype">
                    <option value="1">Sử Thi trở xuống</option>
                    <option value="2">Hiếm trở xuống</option>
                    <option value="3">Tinh Xảo trở xuống</option>
                  </select>
                </div>
                <div class="rdm-fld"><label>Kiểu triệu hồi</label>
                  <select class="rdm-in" id="rdm-fatemode">
                    <option value="auto">Tự động (x10 nếu đủ)</option>
                    <option value="10">Triệu Hồi x10</option>
                    <option value="1">Triệu Hồi x1</option>
                  </select>
                </div>
              </div>
              <div class="rdm-note">Dùng goods 1021 (1 vé x1 / 10 vé x10). Tự đặt chế độ phân tách lên server khi bật.</div>
            </div>
          </div>

          <div class="rdm-pane" data-pane="redeem">
            <div class="rdm-sec">
              <div class="rdm-sec-head"><span>Redeem</span><span class="rdm-lbl">CODE | Tên: SL</span></div>
              <textarea class="rdm-ta" id="rdm-codes" spellcheck="false"></textarea>
              <div class="rdm-grid4">
                <div class="rdm-fld"><label>Bước ms</label><input class="rdm-in" id="rdm-d-step" type="number" min="20" step="20"></div>
                <div class="rdm-fld"><label>Chờ quà</label><input class="rdm-in" id="rdm-d-close" type="number" min="50" step="50"></div>
                <div class="rdm-fld"><label>Lặp ms</label><input class="rdm-in" id="rdm-d-cycle" type="number" min="20" step="20"></div>
                <div class="rdm-fld"><label>Giới hạn</label><input class="rdm-in" id="rdm-max" type="number" min="0" step="1" title="0 = vô hạn"></div>
              </div>
              <div class="rdm-actions">
                <button class="rdm-btn primary" id="rdm-toggle">${SVG.play} Chạy (F8)</button>
                <button class="rdm-btn" id="rdm-reset" title="Xóa danh sách mã">${SVG.reset}</button>
                <button class="rdm-btn" id="rdm-copy" title="Copy danh sách mã">Copy</button>
              </div>
              <div id="rdm-coords-wrap">
                <div class="rdm-lbl" style="margin-bottom:3px">Tọa độ UI (khi tắt API)</div>
                <div class="rdm-coords">
                  <button class="rdm-btn" id="rdm-p-input" title="Chọn ô nhập mã">${SVG.target} Ô nhập</button>
                  <button class="rdm-btn" id="rdm-p-submit" title="Chọn nút Đổi">${SVG.target} Đổi</button>
                  <button class="rdm-btn" id="rdm-p-close" title="Chọn chỗ trống đóng quà">${SVG.target} Đóng</button>
                </div>
              </div>
            </div>
          </div>

          <div class="rdm-foot">
            <span id="rdm-status">Sẵn sàng</span>
            <label class="rdm-chk" title="Ghi log JSON response vào Console"><input type="checkbox" id="rdm-sniff"> Log API</label>
          </div>
        </div>
      </div>
    </div>
  `;
  document.body.appendChild(stageEl);
  document.body.appendChild(root);

  const $ = (id) => root.querySelector('#' + id);
  const el = {
    head: $('rdm-head'),
    dot: $('rdm-dot'),
    last: $('rdm-last'),
    codes: $('rdm-codes'),
    pInput: $('rdm-p-input'),
    pSubmit: $('rdm-p-submit'),
    pClose: $('rdm-p-close'),
    dStep: $('rdm-d-step'),
    dClose: $('rdm-d-close'),
    dCycle: $('rdm-d-cycle'),
    max: $('rdm-max'),
    toggle: $('rdm-toggle'),
    reset: $('rdm-reset'),
    copy: $('rdm-copy'),
    min: $('rdm-min'),
    cls: $('rdm-cls'),
    status: $('rdm-status'),
    sniff: $('rdm-sniff'),
    mSpeed: $('rdm-m-speed'),
    mDame: $('rdm-m-dame'),
    mDef: $('rdm-m-def'),
    hook: $('rdm-hook'),
    autoEquip: $('rdm-autoequip'),
    autoFate: $('rdm-autofate'),
    autoFateTower: $('rdm-autofatetower'),
    fateDismantle: $('rdm-fatedismantle'),
    fateDType: $('rdm-fatedtype'),
    fateMode: $('rdm-fatemode'),
    autoClaim: $('rdm-autoclaim'),
    autoEnhance: $('rdm-autoenhance'),
    autoMine: $('rdm-automine'),
    autoScience: $('rdm-autoscience'),
    autoSciSpeed: $('rdm-autoscispeed'),
    autoFarm: $('rdm-autofarm'),
    autoDungeon: $('rdm-autodungeon'),
    autoRelic: $('rdm-autorelic'),
    autoFurnace: $('rdm-autofurnace'),
    autoPath: $('rdm-autopath'),
    autoPray: $('rdm-autopray'),
    pathKeepList: $('rdm-pathkeep-list'),
    pathKeepQ: $('rdm-pathkeep-q'),
    pathKeepN: $('rdm-pathkeep-n'),
    prayKeepList: $('rdm-praykeep-list'),
    prayKeepQ: $('rdm-praykeep-q'),
    prayKeepN: $('rdm-praykeep-n'),
    autoDrawSkill: $('rdm-autodraw-skill'),
    autoDrawPet: $('rdm-autodraw-pet'),
    farmSeed: $('rdm-farmseed'),
    apiMode: $('rdm-apimode'),
    coordsWrap: $('rdm-coords-wrap'),
    dimBattle: $('rdm-dimbattle'),
    lessFx: $('rdm-lessfx'),
    dump: $('rdm-dump')
  };

  // Init inputs
  el.codes.value = state.codesText;
  el.dStep.value = state.delayStep;
  el.dClose.value = state.delayClose;
  el.dCycle.value = state.delayCycle;
  el.max.value = state.maxCycles;
  el.mSpeed.value = state.speedMult;
  el.mDame.value = state.dameMult;
  el.mDef.value = state.defMult;
  el.autoClaim.checked = state.autoClaim;
  el.autoEnhance.checked = state.autoEnhance;
  el.autoMine.checked = state.autoMine;
  el.autoScience.checked = state.autoScience;
  el.autoSciSpeed.checked = state.autoSciSpeed;
  el.autoFarm.checked = state.autoFarm;
  el.autoDungeon.checked = state.autoDungeon;
  el.autoRelic.checked = state.autoRelic;
  el.autoFurnace.checked = state.autoFurnace;
  el.autoPath.checked = state.autoPath;
  el.autoPray.checked = state.autoPray;
  el.autoEquip.checked = state.autoEquip;
  el.autoFate.checked = state.autoFate;
  el.autoFateTower.checked = state.autoFateTower;
  el.fateDismantle.checked = state.fateDismantle;
  el.fateDType.value = String(state.fateDType);
  el.fateMode.value = state.fateMode;
  el.autoDrawSkill.checked = state.autoDrawSkill;
  el.autoDrawPet.checked = state.autoDrawPet;
  el.farmSeed.value = String(state.farmSeed || 0);
  if (el.farmSeed.value !== String(state.farmSeed || 0)) el.farmSeed.value = '0';
  el.apiMode.checked = state.apiMode;
  el.coordsWrap.style.display = state.apiMode ? 'none' : '';
  el.dimBattle.checked = state.dimBattle;
  el.lessFx.checked = state.lessFx;

  // Tabs
  const tabButtons = root.querySelectorAll('.rdm-tab');
  const tabPanes = root.querySelectorAll('.rdm-pane');
  const switchTab = (name) => {
    tabButtons.forEach((b) => b.classList.toggle('active', b.dataset.tab === name));
    tabPanes.forEach((p) => p.classList.toggle('active', p.dataset.pane === name));
  };
  tabButtons.forEach((b) => b.addEventListener('click', () => switchTab(b.dataset.tab)));

  let lastRenderedLast = '';
  let lastRenderedStatus = '';
  let lastRenderedHook = '';

  const render = () => {
    if (lastRenderedLast !== state.lastCode) {
      el.last.textContent = state.lastCode;
      lastRenderedLast = state.lastCode;
    }
    if (lastRenderedStatus !== state.status) {
      el.status.textContent = state.status;
      lastRenderedStatus = state.status;
    }

    const hookKey = state.hookState;
    if (lastRenderedHook !== hookKey) {
      lastRenderedHook = hookKey;
      el.hook.textContent = 'Hook: ' + (hookKey === 'on' ? 'đã hook' : hookKey === 'half' ? 'chờ vào trận...' : 'chưa hook');
      el.hook.className = 'rdm-hook' + (hookKey === 'on' ? ' on' : hookKey === 'half' ? ' half' : '');
    }

    el.dot.className = 'rdm-dot' + (state.picking ? ' pick' : state.running ? ' on' : '');
    el.toggle.className = 'rdm-btn ' + (state.running ? 'danger' : 'primary');
    el.toggle.innerHTML = state.running ? `${SVG.stop} Dừng (F8)` : `${SVG.play} Chạy (F8)`;

    el.pInput.className = 'rdm-btn' + (state.picking === 'input' ? ' active' : state.coords.input ? ' set' : '');
    el.pSubmit.className = 'rdm-btn' + (state.picking === 'submit' ? ' active' : state.coords.submit ? ' set' : '');
    el.pClose.className = 'rdm-btn' + (state.picking === 'close' ? ' active' : state.coords.close ? ' set' : '');
  };

  // Drag panel (transform3d -> zero reflow)
  let dx = 0, dy = 0, sx = 0, sy = 0, dragging = false;
  const onHeadDown = (e) => {
    if (e.target.closest('button')) return;
    dragging = true;
    sx = e.clientX - dx;
    sy = e.clientY - dy;
    el.head.setPointerCapture?.(e.pointerId);
  };
  const onHeadMove = (e) => {
    if (!dragging) return;
    dx = e.clientX - sx;
    dy = e.clientY - sy;
    root.style.transform = `translate3d(${dx}px,${dy}px,0)`;
  };
  const onHeadUp = () => { dragging = false; };
  el.head.addEventListener('pointerdown', onHeadDown);
  window.addEventListener('pointermove', onHeadMove, { passive: true });
  window.addEventListener('pointerup', onHeadUp, { passive: true });

  // Coordinate picker
  const onPickClick = (e) => {
    if (!state.picking || root.contains(e.target)) return;
    e.preventDefault();
    e.stopPropagation();
    const targetKey = state.picking;
    state.coords[targetKey] = { x: Math.round(e.clientX), y: Math.round(e.clientY) };
    state.picking = null;
    state.status = `Đã lưu tọa độ: ${targetKey}`;
    window.removeEventListener('click', onPickClick, true);
    saveState();
    render();
  };

  const startPick = (key) => {
    if (state.running) stop();
    if (state.picking === key) {
      state.picking = null;
      window.removeEventListener('click', onPickClick, true);
      state.status = 'Đã hủy chọn';
      render();
      return;
    }
    state.picking = key;
    state.status = `Bấm vị trí [${key}] trên game...`;
    window.removeEventListener('click', onPickClick, true);
    window.addEventListener('click', onPickClick, true);
    render();
  };

  // Optional lightweight network sniffer
  const toggleSniff = (enable) => {
    state.sniffing = enable;
    if (enable && !origFetch) {
      origFetch = window.fetch;
      window.fetch = async function (...args) {
        const res = await origFetch.apply(this, args);
        try {
          const url = String(args[0]?.url || args[0] || '');
          if (/code|gift|redeem|cdk|exchange/i.test(url)) {
            const clone = res.clone();
            clone.text().then((body) => {
              state.lastNetLog = { type: 'fetch', url, body };
              console.log('[Redeem][fetch]', url, body);
            }).catch(() => {});
          }
        } catch {}
        return res;
      };

      origXhrOpen = XMLHttpRequest.prototype.open;
      origXhrSend = XMLHttpRequest.prototype.send;
      XMLHttpRequest.prototype.open = function (method, url) {
        this.__rdmUrl = String(url || '');
        return origXhrOpen.apply(this, arguments);
      };
      XMLHttpRequest.prototype.send = function (payload) {
        if (/code|gift|redeem|cdk|exchange/i.test(this.__rdmUrl || '')) {
          this.addEventListener('load', () => {
            state.lastNetLog = { type: 'xhr', url: this.__rdmUrl, payload, body: this.responseText };
            console.log('[Redeem][xhr]', this.__rdmUrl, payload, this.responseText);
          }, { once: true });
        }
        return origXhrSend.apply(this, arguments);
      };
      state.status = 'Đang bắt log API (F12)';
    } else if (!enable && origFetch) {
      window.fetch = origFetch;
      XMLHttpRequest.prototype.open = origXhrOpen;
      XMLHttpRequest.prototype.send = origXhrSend;
      origFetch = origXhrOpen = origXhrSend = null;
      state.status = 'Đã tắt bắt log API';
    }
    render();
  };

  // ============================================================
  // GAME HOOKS (no System.import — never touch SystemJS!)
  // ============================================================
  // - Battle speed: wrap battleMain.gameLogic(dt).
  // - Damage/defense: patch the live UnitData prototype's getAttrib
  //   (found via Object.getPrototypeOf(battleMain...units[0])).
  //   Only reads state at call time; MetaAttrib stays untouched so
  //   the game's own checkCheat() still passes.
  const ATTR_ATT = 1001;
  const DEF_ATTRS = new Set([1024, 1021, 1058, 1018, 1019, 1082]);

  const HOOK = {
    bm: null,
    origGameLogic: null,
    unitProto: null,
    origGetAttrib: null,
    origGetAttribInt: null,
    unitPatched: false,
    localRoleId: 0
  };

  const canSend = () => {
    try {
      const nm = window.netManager;
      return !!(nm && typeof nm.send === 'function' && nm._cnet && nm._cnet.state === 2);
    } catch { return false; }
  };

  const getLocalRoleId = () => {
    try {
      const id = window.battleMain?.mainCtr?.player?.data?.roleId;
      if (id) return id;
    } catch {}
    return 0;
  };

  const scaleUnitAttrib = (unit, attrId, value) => {
    const dmg = state.dameMult;
    const def = state.defMult;
    if (dmg === 1 && def === 1) return value;
    const rid = unit && unit.roleId;
    if (!rid) return value;
    if (!HOOK.localRoleId) HOOK.localRoleId = getLocalRoleId();
    if (!HOOK.localRoleId || rid !== HOOK.localRoleId) return value;
    if (dmg !== 1 && attrId === ATTR_ATT) return value * dmg;
    if (def !== 1 && DEF_ATTRS.has(attrId)) return value * def;
    return value;
  };

  const patchSpeed = () => {
    const bm = window.battleMain;
    if (!bm || typeof bm.gameLogic !== 'function') return false;
    if (HOOK.bm === bm) return true;
    const orig = bm.gameLogic;
    HOOK.bm = bm;
    HOOK.origGameLogic = orig;
    bm.gameLogic = function (t) {
      try {
        if (this.isFastForwarding || !(t > 0)) return orig.call(this, t);
        const mult = state.speedMult;
        if (!(mult > 0) || mult === 1) return orig.call(this, t);
        // gameLogic advances at most 2 logic frames per call, so feed it
        // in dt-sized chunks to get a real N-times speed-up.
        let left = t * mult;
        let guard = 0;
        while (left > 1e-5 && guard < 120) {
          const step = Math.min(t, left);
          orig.call(this, step);
          left -= step;
          guard++;
        }
        return;
      } catch (err) {
        return orig.call(this, t);
      }
    };
    return true;
  };

  const findUnitProto = () => {
    try {
      const bm = window.battleMain;
      if (!bm) return null;
      const cands = [
        bm.mainCtr?.player?.data,
        bm.data?.playerList?.[1]?.units?.[0],
        bm.data?.playerList?.[1]?.dummy
      ];
      for (const u of cands) {
        if (u && typeof u.getAttrib === 'function') {
          const proto = Object.getPrototypeOf(u);
          if (proto && typeof proto.getAttrib === 'function') return proto;
        }
      }
    } catch {}
    return null;
  };

  const patchUnit = () => {
    if (HOOK.unitPatched) return true;
    const proto = findUnitProto();
    if (!proto) return false;
    if (proto.getAttrib && proto.getAttrib.__multWrapped) {
      HOOK.unitProto = proto;
      HOOK.unitPatched = true;
      return true;
    }
    const origGet = proto.getAttrib;
    const origGetInt = proto.getAttribByInt;
    const wrappedGet = function (attrId) {
      const v = origGet.call(this, attrId);
      try { return scaleUnitAttrib(this, attrId, v); }
      catch { return v; }
    };
    wrappedGet.__multWrapped = true;
    proto.getAttrib = wrappedGet;
    if (typeof origGetInt === 'function') {
      proto.getAttribByInt = function (attrId) {
        const v = origGetInt.call(this, attrId);
        try { return Math.floor(scaleUnitAttrib(this, attrId, v)); }
        catch { return v; }
      };
    }
    HOOK.unitProto = proto;
    HOOK.origGetAttrib = origGet;
    HOOK.origGetAttribInt = origGetInt;
    HOOK.unitPatched = true;
    return true;
  };

  // ============================================================
  // AUTO OPEN EQUIPMENT BOXES (gtid 1001) via netManager
  // ============================================================
  const BOX_GTID = 1001;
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
  let onErrorS2C = null;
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
  let onEquipInfoS2C = null;
  let onEquipChangeS2C = null;
  let onEquipTabInfoS2C = null;
  let onEquipBoxOpenS2C = null;
  let onEquipBoxOpenAllS2C = null;
  let boxPendingUntil = 0;

  // resources from role messages (gtid 1 = vàng, 2 = kim cương, 101.. = hạt giống...) + draw pool state
  const resCounts = {};
  let ownRoleId = 0;
  const drawPools = [];
  let drawAutoPending = false;
  let drawPending = null;
  const drawBlocked = {};
  let drawCooldownUntil = 0;
  let drawLastInfoReq = 0;
  let claimCooldownUntil = 0;
  let claimRound = 0;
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
  const DUNG_TYPES = [2, 3, 9, 22, 57, 38];
  const dung = { list: {}, pending: null, blocked: {}, lastReq: 0, cooldownUntil: 0, lastEnterAt: 0, enterBlocked: {} };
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
  const path = { usePlan: 1, plans: {}, unlock: {}, pending: null, cooldownUntil: 0, lastReq: 0 };
  // Cầu nguyện / Tượng (home.home_farm_statue_*)
  const pray = { info: null, pending: null, lastReq: 0, cooldownUntil: 0 };
  // Võ Hồn (fate.*): cầu nguyện + phân tách
  const fate = { prayPoint: 0, isAuto: 0, dimType: 1, known: false, pending: null, lastReq: 0, cooldownUntil: 0, autoSig: '' };
  // Tự mặc đồ (equip.*)
  const equip = { items: {}, tab: 1, pending: null, pendingSell: null, lastReq: 0, cooldownUntil: 0, blk: {}, cond: null, condAt: 0, handled: {}, newAt: {}, clickedId: 0, clickAt: 0 };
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
      if (!g) continue;
      const id = g.goods_id;
      const prev = bag.byId[id];
      if (prev) {
        const c = bag.counts[prev.gtid] || 0;
        bag.counts[prev.gtid] = Math.max(0, c - prev.num);
      }
      if (g.num <= 0) {
        delete bag.byId[id];
      } else {
        bag.byId[id] = { gtid: g.goods_gtid, num: g.num };
        bag.counts[g.goods_gtid] = (bag.counts[g.goods_gtid] || 0) + g.num;
      }
    }
    const boxes = bag.counts[BOX_GTID] || 0;
    if (boxes !== state.boxCount) {
      state.boxCount = boxes;
      render();
    }
  };

  const upsertPool = (pool) => {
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
    netBound = nm;
    onGoodsInfo = (msg) => { try { updateBag(msg && msg.goods_list); } catch {} };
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
          const rewards = msg && msg.reward_list;
          if (!Array.isArray(rewards) || !rewards.length) drawBlocked[drawPending.key] = Date.now() + 60000;
          else delete drawBlocked[drawPending.key];
          drawPending = null;
        }
        if (drawAutoPending) {
          drawAutoPending = false;
          setTimeout(() => {
            try { window.uiMgr?.getOpenView?.('DrawResultView')?.close?.(); } catch {}
          }, 100);
        }
      } catch {}
    };
    onRoleInfoS2C = (msg) => {
      try {
        const kv = (msg && msg.role_info && msg.role_info.info_list && msg.role_info.info_list.kv) || [];
        for (const it of kv) {
          if (!it) continue;
          const v = Number(it.v) || 0;
          if (it.k === 1003) ownRoleId = v;
          else if (it.k < 1000) resCounts[it.k] = v;
        }
      } catch {}
    };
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
        const prev = coll.items[c.cfg_id] || { cfg_id: c.cfg_id, lv: 0, state: 0 };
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
        } else if (next.lv > prev.lv) {
          coll.ok++;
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
          if (tr && tr.doing === id) { tr.doing = 0; tr.etime = 0; }
        }
        delete sci.blocked[id];
      } catch {}
    };
    // ----- Trồng trọt -----
    const setLand = (l) => {
      if (l && l.id != null) farm.lands[l.id] = l;
    };
    onFarmInfoS2C = (msg) => {
      try {
        if (!msg) return;
        if (msg.role_id && (!ownRoleId || msg.role_id !== ownRoleId)) return; // vườn người khác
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
    // ----- Phó bản (quét) -----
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
        if (dung.pending) {
          if (!msg || msg.dungeon_id == null || Number(msg.dungeon_id) === dung.pending.dungeon_id) {
            dung.pending = null;
          }
        }
        dung.cooldownUntil = Date.now() + 350;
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
            dung.blocked[type] = now + 180000;
            dung.pending = null;
          }
          dung.cooldownUntil = now + 1200;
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
          if (lose) dung.blocked[type] = now + 180000;
          else dung.cooldownUntil = now + 1500;
          dung.lastReq = 0;
        }
      } catch {}
    };
    onDungBattleStartS2C = handleDungBattleStartS2C;
    onDungBattleResultS2C = handleDungBattleEndedS2C;
    onDungResultS2C = handleDungBattleEndedS2C;

    // ----- Di vật -----
    const setRelic = (r) => {
      if (!r || r.id == null) return;
      const prev = relic.items[r.id] || {};
      relic.items[r.id] = {
        id: r.id,
        cfg_id: r.cfg_id != null ? r.cfg_id : prev.cfg_id,
        lv: r.lv != null ? Number(r.lv) || 0 : (prev.lv || 0),
        location: r.location != null ? Number(r.location) || 0 : (prev.location || 0)
      };
    };
    onRelicInfoS2C = (msg) => {
      try {
        const arr = msg && msg.relic_list;
        if (Array.isArray(arr)) { relic.items = {}; for (const r of arr) setRelic(r); }
        relic.pending = null;
      } catch {}
    };
    onRelicLevelS2C = (msg) => {
      try {
        if (msg && msg.relic) setRelic(msg.relic);
        if (relic.pending) { relic.pending = null; relic.cooldownUntil = Date.now() + 200; }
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
    };
    onRefineInfoS2C = (msg) => { try { updFurn(msg); furn.pending = null; furn.cooldownUntil = Date.now() + 200; } catch {} };
    onRefineS2C = (msg) => { try { updFurn(msg); furn.pending = null; furn.cooldownUntil = Date.now() + 250; } catch {} };
    onRefineStageS2C = (msg) => { try { updFurn(msg); furn.pending = null; furn.cooldownUntil = Date.now() + 300; } catch {} };
    onRefineResonateS2C = (msg) => { try { updFurn(msg); furn.pending = null; furn.cooldownUntil = Date.now() + 250; } catch {} };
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
            new_entry_id: Number(n.new_entry_id) || 0
          };
        }
      }
      tab[pi.path_id] = { id: pi.id, tab_id: pi.tab_id, path_id: pi.path_id, nodes: Object.keys(nodes).length ? nodes : prev.nodes };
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
    onPathAutoS2C = (msg) => { try { if (msg && msg.path_info) applyPathInfo(msg.path_info); } catch {} };
    // ----- Cầu nguyện (Tượng) -----
    onStatueInfoS2C = (msg) => {
      try { if (msg && Array.isArray(msg.tab_list)) { pray.info = msg; pray.pending = null; pray.cooldownUntil = Date.now() + 200; } } catch {}
    };
    onStatueLockS2C = (msg) => {
      try {
        const a = msg && msg.attr;
        if (a && pray.info && Array.isArray(pray.info.tab_list)) {
          for (const t of pray.info.tab_list) {
            if (!t || !Array.isArray(t.attr_list)) continue;
            for (let i = 0; i < t.attr_list.length; i++) {
              const e = t.attr_list[i];
              if (e && e.pos === a.pos) t.attr_list[i] = a;
            }
          }
        }
        pray.pending = null;
        pray.cooldownUntil = Date.now() + 160;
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
    onFatePrayS2C = (msg) => { try { applyFateLottery(msg); if (fate.pending) { fate.pending = null; fate.cooldownUntil = Date.now() + 350; } } catch {} };
    onFateAutoS2C = (msg) => { try { applyFateLottery(msg); } catch {} };
    // ----- Tự mặc đồ (equip) -----
    const setEquipItem = (e) => {
      if (!e || e.equip_id == null || e.config_id == null) return;
      const prev = equip.items[e.equip_id] || {};
      if (!prev.equip_id && !equip.newAt[e.equip_id]) equip.newAt[e.equip_id] = Date.now();
      equip.items[e.equip_id] = {
        equip_id: e.equip_id,
        config_id: e.config_id,
        location: e.location != null ? Number(e.location) || 0 : (prev.location || 0),
        tab: e.tab != null ? Number(e.tab) || 1 : (prev.tab || 1),
        equip_lv: e.equip_lv != null ? Number(e.equip_lv) || 0 : (prev.equip_lv || 0),
        base: Array.isArray(e.base_attr) ? e.base_attr.map((x) => ({ k: Number(x.k), v: Number(x.v) })) : (prev.base || []),
        rand: Array.isArray(e.rand_attr) ? e.rand_attr.map((x) => ({ k: Number(x.k), v: Number(x.v) })) : (prev.rand || [])
      };
    };
    const pruneEquipHandled = () => {
      for (const id in equip.handled) {
        const it = equip.items[id];
        if (!it || it.location) delete equip.handled[id];
      }
      for (const id in equip.newAt) if (!equip.items[id]) delete equip.newAt[id];
      if (equip.clickedId && !equip.items[equip.clickedId]) { equip.clickedId = 0; equip.clickAt = 0; }
    };
    onEquipInfoS2C = (msg) => {
      try {
        const arr = msg && msg.equip_list;
        if (Array.isArray(arr)) {
          equip.items = {};
          for (const e of arr) setEquipItem(e);
          pruneEquipHandled();
        }
        equip.pending = null;
      } catch {}
    };
    onEquipChangeS2C = (msg) => {
      try {
        const arr = msg && msg.change_list;
        if (Array.isArray(arr)) {
          for (const e of arr) {
            if (!e || e.equip_id == null) continue;
            if (e.config_id == null && e.location == null && e.tab == null) delete equip.items[e.equip_id];
            else setEquipItem(e);
          }
          pruneEquipHandled();
        }
        if (equip.pending) { equip.pending = null; equip.cooldownUntil = Date.now() + 250; }
      } catch {}
    };
    onEquipTabInfoS2C = (msg) => { try { if (msg && msg.tab != null) equip.tab = Number(msg.tab) || equip.tab; } catch {} };
    onEquipBoxOpenS2C = (msg) => {
      try {
        if (msg && msg.equip_id != null) equip.newAt[msg.equip_id] = Date.now();
        equip.lastReq = 0;
        equip.cooldownUntil = Date.now() + 250;
      } catch {}
    };
    onEquipBoxOpenAllS2C = (msg) => {
      try {
        const ids = (msg && msg.equip_ids) || [];
        for (const id of ids) equip.newAt[id] = Date.now();
        equip.lastReq = 0;
        equip.cooldownUntil = Date.now() + 250;
      } catch {}
    };

    onErrorS2C = () => {
      try {
        const now = Date.now();
        if (coll.pending) {
          coll.blocked[coll.pending.cfg_id] = now + 45000;
          coll.pending = null;
        }
        if (drawPending) {
          drawBlocked[drawPending.key] = now + 60000;
          drawPending = null;
          drawAutoPending = false;
        }
        if (mine.pending) {
          mine.blocked[mine.pending.id] = now + 30000;
          mine.pending = null;
        }
        if (mine.autoPending) {
          mine.autoBlockedUntil = now + 60000;
          mine.autoPending = null;
        }
        if (tower.pending) {
          tower.blockedUntil = now + 60000;
          tower.pending = null;
        }
        if (sci.pending) {
          const trp = sci.trees[sci.pending.treeKey];
          if (trp && trp.doing === sci.pending.sid && !trp.etime) trp.doing = 0;
          sci.blocked[sci.pending.sid] = now + 30000;
          sci.pending = null;
        }
        if (dung.pending) {
          dung.blocked[dung.pending.type] = now + 300000;
          dung.pending = null;
        }
        if (relic.pending) {
          relic.blocked[relic.pending.id] = now + 30000;
          relic.pending = null;
        }
        if (furn.pending) {
          furn.blockUntil = now + 3000;
          furn.pending = null;
        }
        if (path.pending) {
          path.cooldownUntil = now + 1500;
          path.pending = null;
        }
        if (pray.pending) {
          pray.cooldownUntil = now + 1500;
          pray.pending = null;
        }
        if (fate.pending) {
          fate.cooldownUntil = now + 1500;
          fate.pending = null;
        }
        if (equip.pending) {
          equip.blk[equip.pending.id] = now + 30000;
          equip.pending = null;
        }
      } catch {}
    };
    try {
      nm.addEventListener('goods.goods_info_s2c', onGoodsInfo);
      nm.addEventListener('goods.goods_change_s2c', onGoodsChange);
      nm.addEventListener('draw.draw_info_s2c', onDrawInfoS2C);
      nm.addEventListener('draw.draw_card_s2c', onDrawCardS2C);
      nm.addEventListener('role.role_info_s2c', onRoleInfoS2C);
      nm.addEventListener('role.role_resource_change_s2c', onRoleResS2C);
      nm.addEventListener('collection.collection_info_s2c', onCollInfoS2C);
      nm.addEventListener('collection.collection_enhance_s2c', onCollEnhanceS2C);
      nm.addEventListener('error.error_info_s2c', onErrorS2C);
      nm.addEventListener('login.heart_beat_s2c', onHeartBeatS2C);
      nm.addEventListener('home.home_mine_info_s2c', onMineInfoS2C);
      nm.addEventListener('home.home_mine_use_goods_s2c', onMineUseS2C);
      nm.addEventListener('home.home_mine_get_reward_s2c', onMineRewardS2C);
      nm.addEventListener('home.home_mine_auto_use_goods_s2c', onMineAutoS2C);
      nm.addEventListener('science.science_info_s2c', onSciInfoS2C);
      nm.addEventListener('science.science_update_s2c', onSciUpdateS2C);
      nm.addEventListener('science.science_finish_s2c', onSciFinishS2C);
      nm.addEventListener('home.home_farm_info_s2c', onFarmInfoS2C);
      nm.addEventListener('home.home_farm_plant_s2c', onFarmPlantS2C);
      nm.addEventListener('home.home_farm_harvest_s2c', onFarmHarvestS2C);
      nm.addEventListener('home.home_farm_pick_s2c', onFarmPickS2C);
      nm.addEventListener('home.home_farm_fertilize_s2c', onFarmFertilizeS2C);
      nm.addEventListener('dungeon.dungeon_list_s2c', onDungListS2C);
      nm.addEventListener('dungeon.dungeon_update_s2c', onDungUpdateS2C);
      nm.addEventListener('dungeon.dungeon_sweep_s2c', onDungSweepS2C);
      nm.addEventListener('dungeon.dungeon_battle_start_s2c', onDungBattleStartS2C);
      nm.addEventListener('dungeon.dungeon_battle_result_s2c', onDungBattleResultS2C);
      nm.addEventListener('dungeon.dungeon_result_s2c', onDungResultS2C);
      nm.addEventListener('relic.relic_info_s2c', onRelicInfoS2C);
      nm.addEventListener('relic.relic_level_up_s2c', onRelicLevelS2C);
      nm.addEventListener('relic.relic_equip_s2c', onRelicEquipS2C);
      nm.addEventListener('relic.relic_find_s2c', onRelicFindS2C);
      nm.addEventListener('equip.equip_refine_info_s2c', onRefineInfoS2C);
      nm.addEventListener('equip.equip_refine_s2c', onRefineS2C);
      nm.addEventListener('equip.equip_refine_stage_s2c', onRefineStageS2C);
      nm.addEventListener('equip.equip_refine_resonate_s2c', onRefineResonateS2C);
      nm.addEventListener('act2.act_path_info_s2c', onPathInfoS2C);
      nm.addEventListener('act2.act_path_enlighten_s2c', onPathEnlightenS2C);
      nm.addEventListener('act2.act_path_replace_s2c', onPathReplaceS2C);
      nm.addEventListener('act2.act_path_lock_s2c', onPathLockS2C);
      nm.addEventListener('act2.act_path_use_plan_s2c', onPathUsePlanS2C);
      nm.addEventListener('act2.act_path_auto_interception_s2c', onPathAutoS2C);
      nm.addEventListener('home.home_farm_statue_info_s2c', onStatueInfoS2C);
      nm.addEventListener('home.home_farm_statue_attr_lock_s2c', onStatueLockS2C);
      nm.addEventListener('fate.fate_pray_info_s2c', onFatePrayInfoS2C);
      nm.addEventListener('fate.fate_pray_s2c', onFatePrayS2C);
      nm.addEventListener('fate.fate_pray_set_auto_s2c', onFateAutoS2C);
      nm.addEventListener('equip.equip_info_s2c', onEquipInfoS2C);
      nm.addEventListener('equip.equip_change_s2c', onEquipChangeS2C);
      nm.addEventListener('equip.equip_tab_info_s2c', onEquipTabInfoS2C);
      nm.addEventListener('equip.equip_box_open_s2c', onEquipBoxOpenS2C);
      nm.addEventListener('equip.equip_box_open_all_s2c', onEquipBoxOpenAllS2C);
    } catch {}
    return true;
  };

  const requestBag = () => {
    try {
      if (!canSend()) return;
      bag.lastReq = Date.now();
      window.netManager.send('goods.goods_info_c2s', {});
    } catch {}
  };

  const autoBoxTick = () => {
    if (!state.autoBox || !canSend()) return;
    const now = Date.now();
    if (now < boxPendingUntil) return;
    if (state.boxCount > 0) {
      const n = state.boxCount;
      boxPendingUntil = now + 1500;
      try {
        window.netManager.send('equip.equip_box_open_all_c2s', { num: n, quality: 0 });
      } catch {}
      setTimeout(() => { try { if (canSend()) window.netManager.send('goods.goods_info_c2s', {}); } catch {} }, 900);
      return;
    }
    if (now - bag.lastReq > 4000) requestBag();
  };

  // ============================================================
  // AUTO SUMMON (draw.draw_card_c2s) via pool config + resources
  // ============================================================
  const autoDrawTick = () => {
    const wantSkill = !!state.autoDrawSkill;
    const wantPet = !!state.autoDrawPet;
    if ((!wantSkill && !wantPet) || !canSend()) return;
    const nm = window.netManager;
    const now = Date.now();
    if (now < drawCooldownUntil) return;
    if (!drawPools.length) {
      if (now - drawLastInfoReq > 2000) {
        drawLastInfoReq = now;
        try { nm.send('draw.draw_info_c2s', {}); } catch {}
      }
      if (now - bag.lastReq > 4000) requestBag();
      return;
    }
    const table = window.configCard_pool_type;
    if (!table || typeof table.getDataByKey !== 'function') return;
    for (const p of drawPools) {
      if (!p || p.pool_id == null) continue;
      const pid = Number(p.pool_id);
      if (pid === 1 && !wantSkill) continue;
      if (pid === 2 && !wantPet) continue;
      if (pid !== 1 && pid !== 2) continue;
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
        const gtid = Number(cost[0]);
        const need = Number(cost[1]) || 0;
        const key = p.pool_id + '_' + num;
        if (drawBlocked[key] && drawBlocked[key] > now) continue;
        if (getCount(gtid) < need) continue;
        if (!best || num > best.num) best = { num, key };
      }
      if (best) {
        drawAutoPending = true;
        drawPending = { key: best.key, pool_id: p.pool_id, num: best.num, at: now };
        drawCooldownUntil = now + 450;
        setTimeout(() => { if (drawAutoPending) drawAutoPending = false; if (drawPending && drawPending.key === best.key) drawPending = null; }, 3000);
        try { nm.send('draw.draw_card_c2s', { pool_id: p.pool_id, num: best.num }); }
        catch { drawAutoPending = false; drawPending = null; }
        return;
      }
    }
    if (now - drawLastInfoReq > 2500) {
      drawLastInfoReq = now;
      try { nm.send('draw.draw_info_c2s', {}); } catch {}
    }
  };

  // ============================================================
  // AUTO CLAIM EVERYTHING (mail / tasks / privilege / daily box)
  // ============================================================
  const autoClaimTick = () => {
    if (!state.autoClaim || !canSend()) return;
    const now = Date.now();
    if (now < claimCooldownUntil) return;
    claimCooldownUntil = now + 20000;
    claimRound++;
    const nm = window.netManager;
    const send = (name, data) => { try { nm.send(name, data || {}); } catch {} };
    // all mail attachments + expired rewards
    send('mail.mail_claim_c2s', { mail_id: 0, type: 0 });
    setTimeout(() => send('mail.mail_expired_reward_c2s', {}), 350);
    // claim all completed tasks (main / daily / title / marry / rebet / kungfu / achievement / flypet)
    const taskTypes = [1, 2, 3, 6, 7, 8, 9, 10];
    taskTypes.forEach((type, i) => setTimeout(() => send('task.task_commit_all_c2s', { type }), 300 + i * 220));
    const tail = 300 + taskTypes.length * 220 + 150;
    setTimeout(() => send('privilege.privilege_card_get_all_c2s', {}), tail);
    if (claimRound % 2 === 1) setTimeout(() => send('task.task_req_daily_box_c2s', {}), tail + 250);
  };

  // ============================================================
  // AUTO ENHANCE LIBRARY (Thư viện: Kỹ năng + Đồng hành)
  // collection.collection_info_c2s -> list {cfg_id, lv, state}
  // collection.collection_enhance_c2s {cfg_id} -> server checks card levels
  // ============================================================
  const autoEnhanceTick = () => {
    if (!state.autoEnhance || !canSend()) return;
    const nm = window.netManager;
    const now = Date.now();
    if (coll.pending) {
      if (now - coll.pending.at > 900) {
        coll.blocked[coll.pending.cfg_id] = now + 120000;
        coll.pending = null;
      } else {
        return;
      }
    }
    if (now - coll.lastReq > 10000) {
      coll.lastReq = now;
      try { nm.send('collection.collection_info_c2s', {}); } catch {}
    }
    if (now - coll.lastEnhanceAt < 280) return;
    const table = window.configIllustrated;
    if (!table || typeof table.getDataByKeys !== 'function') return;
    if (!coll.maxLv) {
      coll.maxLv = {};
      try {
        for (const r of table.getDatas()) {
          if (!r) continue;
          const id = r.id, lv = Number(r.level) || 0;
          if (coll.maxLv[id] == null || lv > coll.maxLv[id]) coll.maxLv[id] = lv;
        }
      } catch {}
    }
    const ids = Object.keys(coll.items);
    if (!ids.length) return;
    coll.cursor = (coll.cursor + 1) % Math.max(1, ids.length);
    for (let k = 0; k < ids.length; k++) {
      const id = ids[(coll.cursor + k) % ids.length];
      const it = coll.items[id];
      if (!it || it.cfg_id == null) continue;
      const maxLv = coll.maxLv[it.cfg_id];
      if (maxLv == null || it.lv >= maxLv) continue;
      if (coll.blocked[id] && coll.blocked[id] > now) continue;
      coll.pending = { cfg_id: it.cfg_id, lv: it.lv, at: now };
      coll.lastEnhanceAt = now;
      try { nm.send('collection.collection_enhance_c2s', { cfg_id: it.cfg_id }); }
      catch { coll.pending = null; }
      return;
    }
  };

  // ============================================================
  // AUTO RELIC (Di vật): relic.relic_info_c2s / relic_level_up_c2s {id}
  // ============================================================
  const autoRelicTick = () => {
    if (!state.autoRelic || !canSend()) return;
    const nm = window.netManager;
    const now = Date.now();
    if (now < relic.cooldownUntil) return;
    if (relic.pending) {
      if (now - relic.pending.at > 1200) {
        relic.blocked[relic.pending.id] = now + 30000;
        relic.pending = null;
      } else return;
    }
    if (now - relic.lastReq > 10000) {
      relic.lastReq = now;
      try { nm.send('relic.relic_info_c2s', {}); } catch {}
    }
    if (now - bag.lastReq > 4000) requestBag();
    const table = window.configRelic;
    if (!table || typeof table.getDataByKeys !== 'function') return;
    const ids = Object.keys(relic.items);
    if (!ids.length) return;
    // Tất cả di vật sở hữu (kể cả KHÔNG trang bị, location=0): xoay vòng để không bỏ sót
    const arr = ids.map((k) => relic.items[k]).filter(Boolean)
      .sort((a, b) => (a.id - b.id));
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
      const goods = Number(first[0]), need = Number(first[1]) || 0;
      if (getCount(goods) < need) continue;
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
      if (now - furn.pending.at > 1500) {
        furn.blockUntil = now + 2500;
        furn.pending = null;
      } else return;
    }
    if (now - furn.lastReq > 6000) {
      furn.lastReq = now;
      try { nm.send('equip.equip_refine_info_c2s', {}); } catch {}
    }
    if (now - bag.lastReq > 4000) requestBag();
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
      if (nextTier && stage >= Number(nextTier.stage)) {
        furn.pending = { type: 'res', at: now };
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
      if (Array.isArray(cost) && getCount(Number(cost[0])) >= (Number(cost[1]) || 0)) {
        furn.pending = { type: 'stage', at: now };
        furn.cooldownUntil = now + 500;
        try { nm.send('equip.equip_refine_stage_c2s', {}); } catch { furn.pending = null; }
        return;
      }
    }
    // 3) truyền năng nhanh (type 2) — nâng tất cả trang bị đang ở cấp thấp nhất
    if (refTable && refTable.getDataByKey(min + 1)) {
      const row = refTable.getDataByKey(min);
      const cost = row && row.cost && row.cost[0];
      if (Array.isArray(cost)) {
        const c = (min === max ? levels.length : minCount) || 1;
        const need = (Number(cost[1]) || 0) * Math.max(1, c);
        if (getCount(Number(cost[0])) >= need) {
          furn.pending = { type: 'refine', at: now };
          furn.cooldownUntil = now + 380;
          try { nm.send('equip.equip_refine_c2s', { type: 2 }); } catch { furn.pending = null; }
          return;
        }
      }
    }
  };

  // ============================================================
  // AUTO PATH (Con đường sinh mệnh): roll + lock/unlock theo danh sách giữ
  // ============================================================
  const affixInfo = (id) => {
    try {
      if (!id) return null;
      const a = window.configPath_affix && window.configPath_affix.getDataByKey(id);
      if (!a) return null;
      return { attr: Number(a.attr_id) || 0, quality: Number(a.quality) || 0, value: Number(a.value) || 0 };
    } catch { return null; }
  };

  const autoPathTick = () => {
    if (!state.autoPath || !canSend()) return;
    const nm = window.netManager;
    const now = Date.now();
    if (now < path.cooldownUntil) return;
    if (path.pending) {
      if (now - path.pending.at > 2200) { path.pending = null; path.cooldownUntil = now + 800; } else return;
    }
    if (now - path.lastReq > 20000) {
      path.lastReq = now;
      try { nm.send('act2.act_path_info_c2s', {}); } catch {}
    }
    if (now - bag.lastReq > 4000) requestBag();
    const keep = new Set((state.pathKeep || []).map(Number));
    const tabId = path.usePlan || 1;
    const plan = path.plans[tabId];
    if (!plan) return;
    const trunkKeys = Object.keys(plan).sort((a, b) => Number(a) - Number(b));
    for (const pk of trunkKeys) {
      const trunk = plan[pk];
      const un = path.unlock[trunk.path_id];
      const openSlots = un && Array.isArray(un.node_list) ? un.node_list : [];
      if (!openSlots.length) continue;
      // node active
      const nodes = [];
      for (const sid of openSlots) {
        const n = trunk.nodes[sid];
        if (n) nodes.push(n);
      }
      if (!nodes.length) continue;
      // 1) lock/unlock
      const byAttr = new Map();
      for (const n of nodes) {
        if (!n.entry_id) continue;
        const ai = affixInfo(n.entry_id);
        if (!ai) continue;
        if (!byAttr.has(ai.attr)) byAttr.set(ai.attr, []);
        byAttr.get(ai.attr).push({ n, ai });
      }
      let lockChange = null;
      for (const [attr, arr] of byAttr) {
        let maxQ = 0;
        for (const x of arr) if (x.ai.quality > maxQ) maxQ = x.ai.quality;
        const wanted = keep.has(attr);
        for (const x of arr) {
          const target = (wanted && x.ai.quality === maxQ) ? 1 : 0;
          if ((x.n.is_lock ? 1 : 0) !== target) { lockChange = { slot_id: x.n.slot_id, is_lock: target }; break; }
        }
        if (lockChange) break;
      }
      if (lockChange) {
        path.pending = { type: 'lock', at: now };
        path.cooldownUntil = now + 180;
        try { nm.send('act2.act_path_lock_c2s', { id: trunk.id, slot_id: lockChange.slot_id, is_lock: lockChange.is_lock }); }
        catch { path.pending = null; }
        return;
      }
      // 2) thay thế nếu có candidate tốt (thuộc danh sách giữ)
      let hasCand = false, goodCand = false;
      for (const n of nodes) {
        if (!n.new_entry_id) continue;
        hasCand = true;
        const ci = affixInfo(n.new_entry_id);
        if (ci && keep.has(ci.attr) && !n.is_lock) { goodCand = true; break; }
      }
      if (goodCand) {
        path.pending = { type: 'replace', at: now };
        path.cooldownUntil = now + 220;
        try { nm.send('act2.act_path_replace_c2s', { id: trunk.id }); }
        catch { path.pending = null; }
        return;
      }
      // 3) roll (cảm ứng) nếu còn slot chưa khóa
      let locked = 0;
      for (const n of nodes) if (n.is_lock) locked++;
      if (locked >= openSlots.length) continue; // kín slot
      const needRefresh = PATH_REFRESH_COST;
      const needLock = PATH_LOCK_COST * locked;
      if (getCount(PATH_REFRESH_GOODS) < needRefresh) continue;
      if (needLock > 0 && getCount(PATH_LOCK_GOODS) < needLock) continue;
      path.pending = { type: 'enlighten', at: now };
      path.cooldownUntil = now + 650;
      try { nm.send('act2.act_path_enlighten_c2s', { tab_id: tabId, path_cfg_id: trunk.path_id, path_id: trunk.id }); }
      catch { path.pending = null; }
      return;
    }
  };

  // ============================================================
  // AUTO PRAY (Cầu nguyện / Tượng): roll + lock/unlock theo danh sách giữ
  // ============================================================
  // Cầu nguyện (Tượng): rarity cao nhất theo cấp + tối ưu % chỉ số buff
  const statueMaxQuality = (level) => {
    try {
      const row = window.configStatue_level && window.configStatue_level.getDataByKey(Number(level) || 1);
      const arr = row && row.pro_quality;
      let maxQ = 0;
      if (Array.isArray(arr)) {
        for (const it of arr) {
          if (!it) continue;
          const q = Number(it[0]) || 0, p = Number(it[1]) || 0;
          if (p > 0 && q > maxQ) maxQ = q;
        }
      }
      return maxQ;
    } catch { return 0; }
  };
  const statueMaxValue = (attrId, maxQ) => {
    try {
      const table = window.configStatue_attr;
      if (!table || typeof table.getDatas !== 'function') return 0;
      const datas = table.getDatas();
      for (let i = datas.length - 1; i >= 0; i--) {
        const r = datas[i];
        if (!r) continue;
        if (Number(r.attr_id) === Number(attrId) && Number(r.product) <= maxQ) {
          const v = r.value && Number(r.value[1]);
          if (v > 0) return v;
        }
      }
      return 0;
    } catch { return 0; }
  };
  const autoPrayTick = () => {
    if (!state.autoPray || !canSend()) return;
    const nm = window.netManager;
    const now = Date.now();
    if (now < pray.cooldownUntil) return;
    if (pray.pending) {
      if (now - pray.pending.at > 1800) { pray.pending = null; pray.cooldownUntil = now + 800; } else return;
    }
    if (now - pray.lastReq > 20000) {
      pray.lastReq = now;
      try { nm.send('home.home_farm_statue_info_c2s', {}); } catch {}
    }
    const info = pray.info;
    if (!info || !Array.isArray(info.tab_list)) return;
    const tab = Number(info.tab) || 1;
    const tinfo = info.tab_list.find((t) => t && Number(t.tab) === tab) || info.tab_list[0];
    if (!tinfo || !Array.isArray(tinfo.attr_list)) return;
    const keep = new Set((state.prayKeep || []).map(Number));
    const attrs = tinfo.attr_list;
    const valid = [];
    let levelBlocked = false;
    for (const e of attrs) {
      if (!e || e.pos == null || e.pos === -1) continue;
      const il = Number(e.is_lock) || 0;
      if (il >= 2) { levelBlocked = true; continue; } // level lock/blocked
      valid.push(e);
    }
    if (levelBlocked || !valid.length) return;
    const level = Number(tinfo.level) || Number(info.level) || 1;
    const maxQ = statueMaxQuality(level);
    let desired = null; // pos -> 1/0
    if (maxQ > 0) {
      const rich = valid.map((e) => {
        const q = Number(e.quality) || 0;
        const aid = Number(e.attr_id) || 0;
        const val = Number(e.value) || 0;
        const want = keep.size === 0 || keep.has(aid);
        const maxV = statueMaxValue(aid, maxQ);
        const ratio = maxV > 0 ? Math.ceil(100 * val / maxV) : 0;
        return { e, q, want, ratio };
      });
      const fullRarity = rich.every((x) => x.want && x.q >= maxQ);
      desired = {};
      if (!fullRarity) {
        // Chưa full rarity tối đa -> khóa slot đạt rarity tối đa, mở các slot còn lại để roll tiếp
        for (const x of rich) desired[x.e.pos] = (x.want && x.q >= maxQ) ? 1 : 0;
      } else {
        // Đã full rarity -> roll các slot có % thấp hơn mức cao hơn kế tiếp (min + 1%)
        let minRatio = 100;
        for (const x of rich) if (x.ratio < minRatio) minRatio = x.ratio;
        const target = minRatio < 100 ? minRatio + 1 : 100;
        for (const x of rich) desired[x.e.pos] = x.ratio >= target ? 1 : 0;
      }
    } else {
      // fallback: giữ buff theo danh sách, chất lượng cao nhất mỗi loại
      const byAttr = new Map();
      for (const e of valid) {
        const aid = Number(e.attr_id) || 0;
        if (!byAttr.has(aid)) byAttr.set(aid, []);
        byAttr.get(aid).push(e);
      }
      const maxQa = new Map();
      for (const [aid, arr] of byAttr) {
        let mq = 0;
        for (const e of arr) if ((Number(e.quality) || 0) > mq) mq = Number(e.quality) || 0;
        maxQa.set(aid, mq);
      }
      desired = {};
      for (const e of valid) {
        const aid = Number(e.attr_id) || 0;
        const wanted = keep.size === 0 || keep.has(aid);
        desired[e.pos] = (wanted && (Number(e.quality) || 0) === (maxQa.get(aid) || 0)) ? 1 : 0;
      }
    }
    // 1) áp dụng lock/unlock theo mục tiêu
    let lockTarget = null;
    for (const e of valid) {
      const cur = Number(e.is_lock) === 1 ? 1 : 0;
      const target = desired[e.pos] ? 1 : 0;
      if (cur !== target) { lockTarget = { pos: e.pos, target }; break; }
    }
    if (lockTarget) {
      pray.pending = { type: 'lock', at: now };
      pray.cooldownUntil = now + 160;
      try { nm.send('home.home_farm_statue_attr_lock_c2s', { tab, pos: lockTarget.pos }); }
      catch { pray.pending = null; }
      return;
    }
    // 2) draw nếu còn slot chưa khóa & đủ phí
    let eligible = valid.length, locked = 0;
    for (const e of valid) if (Number(e.is_lock) === 1) locked++;
    if (locked >= eligible) return;
    let cost = [9, -1];
    try {
      const sp = window.configStatue_spend && window.configStatue_spend.getDataByKey(locked);
      if (sp && Array.isArray(sp.spend)) cost = sp.spend;
    } catch {}
    const goods = Number(cost[0]), qty = Number(cost[1]);
    if (qty > 0 && getCount(goods) < qty) return;
    if (qty === -1) return; // không hợp lệ / hết lượt
    pray.pending = { type: 'draw', at: now };
    pray.cooldownUntil = now + 700;
    try { nm.send('home.home_farm_statue_refresh_c2s', { tab }); }
    catch { pray.pending = null; }
  };

  // ============================================================
  // SPEED UP UI ANIMATIONS: roll đèn (MainView_BoxInfo) + DrawResultView
  // ============================================================
  const UI_SPEED_TARGETS = ['MainView_BoxInfo', 'DrawResultView'];
  const uiSpeedPatches = [];

  const patchUiSpeed = () => {
    const mi = window.ModuleInclude;
    if (!mi) return;
    for (const name of UI_SPEED_TARGETS) {
      const cls = mi[name];
      const proto = cls && cls.prototype;
      if (!proto || proto.__rdmSpeedPatched) continue;
      if (typeof proto._update !== 'function') continue;
      const origUpdate = proto._update;
      const lampBoost = name === 'MainView_BoxInfo';
      proto._update = function (t) {
        const base = state.speedMult;
        const m = lampBoost ? Math.min(120, Math.max(2, base * 2)) : base;
        if (m > 0 && m !== 1) {
          let scaled = t;
          try { scaled = t * m; } catch {}
          return origUpdate.call(this, scaled);
        }
        return origUpdate.call(this, t);
      };
      let origOpen = null;
      if (name === 'MainView_BoxInfo' && typeof proto.onOpenView === 'function') {
        origOpen = proto.onOpenView;
        proto.onOpenView = function () {
          const r = origOpen.apply(this, arguments);
          try {
            const base = state.speedMult;
            const m = Math.min(120, Math.max(2, base * 2));
            if (m > 0) this.timeScale = Math.min(3, (this.timeScale || 1) * m);
          } catch {}
          return r;
        };
      }
      proto.__rdmSpeedPatched = true;
      uiSpeedPatches.push({ proto, origUpdate, origOpen });
    }
  };

  let uiMgrWrapped = null;
  let uiMgrOrigOpen = null;
  const wrapUiMgr = () => {
    const ui = window.uiMgr;
    if (!ui || typeof ui.openView !== 'function' || ui.__rdmWrapped) return;
    const orig = ui.openView;
    ui.openView = function (name, ...args) {
      try {
        // auto triệu hồi: bỏ hẳn UI kết quả, không mở cho nhanh
        if (name === 'DrawResultView' && drawAutoPending) {
          drawAutoPending = false;
          return null;
        }
        // auto Võ Hồn: bỏ UI kết quả khi vừa cầu nguyện tự động
        if (name === 'FateWishGetView' && fate.lastPrayAt && Date.now() - fate.lastPrayAt < 3000) {
          return null;
        }
      } catch {}
      const r = orig.call(this, name, ...args);
      try {
        if (name === 'DrawResultView' && drawAutoPending) {
          drawAutoPending = false;
          setTimeout(() => {
            try { window.uiMgr?.getOpenView?.('DrawResultView')?.close?.(); } catch {}
          }, 100);
        } else if (name === 'FateWishGetView' && fate.lastPrayAt && Date.now() - fate.lastPrayAt < 3000) {
          setTimeout(() => {
            try { window.uiMgr?.getOpenView?.('FateWishGetView')?.close?.(); } catch {}
          }, 100);
        } else if (name === 'GoodsGetView' && state.autoClaim) {
          setTimeout(() => {
            try { window.uiMgr?.getOpenView?.('GoodsGetView')?.close?.(); } catch {}
          }, 200);
        }
      } catch {}
      return r;
    };
    ui.__rdmWrapped = true;
    uiMgrWrapped = ui;
    uiMgrOrigOpen = orig;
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
  const autoScienceTick = () => {
    if ((!state.autoScience && !state.autoSciSpeed) || !canSend()) return;
    const nm = window.netManager;
    const now = Date.now();
    if (sci.pending) {
      const trp = sci.trees[sci.pending.treeKey];
      if (trp && trp.etime > 0 && trp.doing === sci.pending.sid) sci.pending = null;
      else if (now - sci.pending.at > 900) {
        if (trp && trp.doing === sci.pending.sid && !trp.etime) trp.doing = 0;
        sci.blocked[sci.pending.sid] = now + 30000;
        sci.pending = null;
      }
    }
    if (now - sci.lastReq > 8000) {
      sci.lastReq = now;
      try { nm.send('science.science_info_c2s', {}); } catch {}
    }
    if (now - bag.lastReq > 4000) requestBag();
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
          if (need > 0 && getCount(2) >= need) {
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
      try { for (const row of table.getDatas()) { if (row && Number(row.type) === typeNum) allIds.add(row.id); } } catch {}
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
        if (Array.isArray(costs)) {
          for (const c of costs) {
            if (!Array.isArray(c)) continue;
            if (getCount(Number(c[0])) < (Number(c[1]) || 0)) { ok = false; break; }
          }
        }
        if (!ok) continue;
        tr.doing = sid;
        tr.etime = 0;
        sci.pending = { sid, treeKey: k, at: now };
        sci.cooldownUntil = now + 250;
        try { nm.send('science.science_research_c2s', { science_id: sid, science_lv: lv + 1 }); }
        catch { tr.doing = 0; }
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
  // AUTO DUNGEON — quét phó bản nhanh (dungeon_sweep_c2s)
  // ============================================================
  const enterDungeonBattle = (d, level) => {
    try {
      const ui = window.uiMgr;
      if (!ui || typeof ui.openView !== 'function') return false;
      const existing = typeof ui.getOpenView === 'function' ? ui.getOpenView('DungeonLevelView') : null;
      if (existing) { try { existing.close && existing.close(); } catch {} return false; }
      const view = ui.openView('DungeonLevelView', d);
      if (!view || !view.btnGoto) return false;
      try { view.data = d; } catch {}
      try { view.curLevel = Math.max(1, Number(level) || Number(d.max_level) || 1); } catch {}
      try { if (typeof view.updateInfo === 'function') view.updateInfo(); } catch {}
      setTimeout(() => {
        try { view.btnGoto.emit('click'); } catch {}
        setTimeout(() => { try { if (view.close) view.close(); } catch {} }, 700);
      }, 150);
      return true;
    } catch { return false; }
  };

  const autoDungeonTick = () => {
    if (!state.autoDungeon || !canSend()) return;
    const nm = window.netManager;
    const now = Date.now();
    // đang đánh/đang load trận thì chờ
    try {
      const bm = window.battleMain;
      if (bm && bm.runState !== 1) return; // RunState.Stop = 1
    } catch {}
    if (now < dung.cooldownUntil) return;
    if (now - dung.lastReq > 8000) {
      dung.lastReq = now;
      try { nm.send('dungeon.dungeon_list_c2s', {}); } catch {}
    }
    if (dung.pending) {
      if (now - dung.pending.at > 2000) {
        dung.blocked[dung.pending.type] = now + 300000;
        dung.pending = null;
      } else return;
    }
    if (now - bag.lastReq > 4000) requestBag();
    for (let i = 0; i < DUNG_TYPES.length; i++) {
      const type = DUNG_TYPES[i];
      const d = dung.list[type];
      if (!d) continue;
      if (dung.blocked[type] && dung.blocked[type] > now) continue;
      const maxL = Number(d.max_level) || 0;
      if (!(maxL > 0)) continue;
      const ticket = DUNG_TICKET[type];
      if (ticket && getCount(ticket) <= 0) continue;
      if (dung.enterBlocked[type] && dung.enterBlocked[type] > now) continue;
      if (now - dung.lastEnterAt < 5000) continue;
      // Luôn vào tầng cao nhất đang mở để leo max
      const ok = enterDungeonBattle(d, maxL);
      dung.lastEnterAt = now;
      if (ok) { dung.cooldownUntil = now + 2000; return; }
      dung.enterBlocked[type] = now + 15000;
    }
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
    if (now - tower.lastReq > 6000 || !dung.list[FATE_TOWER_TYPE]) {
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
    if (now - tower.lastEnterAt < 6000) return;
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

  // Bắt netManager ngay khi game khởi tạo (trước khi login xong) để không miss s2c đầu tiên
  let netHooked = false;
  const hookNetManager = () => {
    if (netHooked) return;
    netHooked = true;
    try {
      if (window.netManager) return;
      let val;
      Object.defineProperty(window, 'netManager', {
        configurable: true,
        enumerable: true,
        get() { return val; },
        set(v) {
          val = v;
          setTimeout(() => { try { bindNet(); } catch {} }, 0);
        }
      });
    } catch {}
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
      if (now - fate.pending.at > 1600) { fate.pending = null; fate.cooldownUntil = now + 900; } else return;
    }
    if (now - fate.lastReq > 12000 || !fate.known) {
      fate.lastReq = now;
      try { nm.send('fate.fate_pray_info_c2s', {}); } catch {}
    }
    if (now - bag.lastReq > 4000) requestBag();
    // đồng bộ auto phân tách + filter
    const wantAuto = state.fateDismantle ? 1 : 0;
    const wantType = [1, 2, 3].includes(Number(state.fateDType)) ? Number(state.fateDType) : 1;
    if (fate.known && (fate.isAuto !== wantAuto || fate.dimType !== wantType)) {
      const sig = wantAuto + ':' + wantType;
      if (fate.autoSig !== sig) {
        fate.autoSig = sig;
        fate.pending = { type: 'auto', at: now };
        fate.cooldownUntil = now + 300;
        try { nm.send('fate.fate_pray_set_auto_c2s', { is_auto_dismantle: wantAuto, dismantle_type: wantType }); }
        catch { fate.pending = null; }
        return;
      }
    }
    const cnt = getCount(1021);
    const mode = state.fateMode;
    let type = 0;
    if (mode === '10') { if (cnt >= 10) type = 10; }
    else if (mode === '1') { if (cnt >= 1) type = 1; }
    else { if (cnt >= 10) type = 10; else if (cnt >= 1) type = 1; }
    if (!type) return;
    fate.pending = { type: 'pray', at: now };
    fate.lastPrayAt = now;
    fate.cooldownUntil = now + 420;
    try { nm.send('fate.fate_pray_c2s', { type }); } catch { fate.pending = null; }
  };

  // ============================================================
  // AUTO EQUIP: theo bảng "Tự động thắp đèn" (localStorage autoOpenCondition_<roleId>)
  // ============================================================
  const readAutoOpenCond = () => {
    try {
      const now = Date.now();
      if (equip.cond && now - equip.condAt < 5000) return equip.cond;
      let raw = null;
      if (ownRoleId) raw = localStorage.getItem('autoOpenCondition_' + ownRoleId);
      if (!raw) {
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          if (k && k.indexOf('autoOpenCondition_') === 0) { raw = localStorage.getItem(k); break; }
        }
      }
      let o = null;
      if (raw) { try { o = JSON.parse(raw); } catch {} }
      if (!o || !Array.isArray(o.attr)) o = { quality: 3, attr: [{ isUsing: true, attr: [0, 0] }, { isUsing: true, attr: [0, 0] }] };
      equip.cond = o; equip.condAt = now;
      return o;
    } catch { return { quality: 3, attr: [{ isUsing: true, attr: [0, 0] }, { isUsing: true, attr: [0, 0] }] }; }
  };
  const equipStats = (it) => {
    const m = {};
    if (it && Array.isArray(it.base)) for (const x of it.base) m[x.k] = (m[x.k] || 0) + (Number(x.v) || 0);
    return m;
  };
  const equipRandMap = (it) => {
    const m = {};
    if (it && Array.isArray(it.rand)) for (const x of it.rand) m[x.k] = (m[x.k] || 0) + (Number(x.v) || 0);
    return m;
  };
  const equipQuality = (it) => {
    try { const c = window.configEquipment.getDataByKey(it.config_id); return c ? Number(c.quality) || 0 : 0; } catch { return 0; }
  };
  const equipMatchesFilter = (it, cond, randMap) => {
    if (equipQuality(it) < (Number(cond.quality) || 0)) return null;
    const groups = [];
    let anyUsed = false;
    for (let t = 0; t < 2; t++) {
      const g = cond.attr && cond.attr[t];
      if (!g) continue;
      const uses = !!g.isUsing && Array.isArray(g.attr) && (Number(g.attr[0]) || 0 || Number(g.attr[1]) || 0);
      if (g.isUsing) anyUsed = true;
      if (!g.isUsing) continue;
      const a = Number(g.attr && g.attr[0]) || 0;
      const b = Number(g.attr && g.attr[1]) || 0;
      if (!a && !b) continue;
      const okA = !a || randMap[a] != null;
      const okB = !b || randMap[b] != null;
      if (okA && okB) groups.push([a, b]);
    }
    if (!anyUsed) return { groups: [], buff: 0 };
    if (!groups.length) return null;
    let buff = 0;
    for (const [a, b] of groups) buff += (randMap[a] || 0) + (b ? (randMap[b] || 0) : 0);
    return { groups, buff };
  };
  const isBetterEquip = (cand, cur, cond) => {
    const cQ = equipQuality(cand), uQ = equipQuality(cur);
    const cR = equipRandMap(cand), uR = equipRandMap(cur);
    const cM = equipMatchesFilter(cand, cond, cR);
    const uM = equipMatchesFilter(cur, cond, uR);
    if (cM && !uM) return true;
    if (!cM && uM) return false;
    if (cM && uM) {
      if (cM.buff > uM.buff + 1e-9) return true;
      if (cM.buff < uM.buff - 1e-9) return false;
    }
    const cS = equipStats(cand), uS = equipStats(cur);
    const cAtk = cS[1001] || 0, cHp = cS[1002] || 0;
    const uAtk = uS[1001] || 0, uHp = uS[1002] || 0;
    // atk & hp đều không kém và hơn ít nhất 1
    if (cAtk >= uAtk && cHp >= uHp && (cAtk > uAtk || cHp > uHp)) return true;
    // rarity cao hơn + chỉ số không kém
    if (cQ > uQ && cAtk >= uAtk && cHp >= uHp) return true;
    return false;
  };
  const autoEquipTick = () => {
    if (!state.autoEquip || !canSend()) return;
    const nm = window.netManager;
    const now = Date.now();
    if (now < equip.cooldownUntil) return;
    if (equip.pending) {
      if (now - equip.pending.at > 1500) { equip.blk[equip.pending.id] = now + 30000; equip.pending = null; } else return;
    }
    // Sau khi thay trang bị: bán trang bị cũ vừa bị thay ra
    if (equip.pendingSell) {
      const ps = equip.pendingSell;
      const oldIt = equip.items[ps.id];
      const newIt = equip.items[ps.newId];
      if (oldIt && oldIt.location === 0) {
        equip.pendingSell = null;
        equip.cooldownUntil = now + 300;
        delete equip.handled[ps.id];
        try { nm.send('equip.equip_shop_c2s', { equip_ids: [ps.id] }); } catch {}
        return;
      }
      if (!oldIt || (newIt && newIt.location) || now - ps.at > 2500) {
        if (oldIt && oldIt.location === 0) {
          equip.pendingSell = null;
          equip.cooldownUntil = now + 300;
          delete equip.handled[ps.id];
          try { nm.send('equip.equip_shop_c2s', { equip_ids: [ps.id] }); } catch {}
          return;
        }
        equip.pendingSell = null;
      } else {
        return;
      }
    }
    const keys = Object.keys(equip.items);
    if (now - equip.lastReq > 12000 || !keys.length) {
      equip.lastReq = now;
      try { nm.send('equip.equip_info_c2s', {}); } catch {}
    }
    const table = window.configEquipment;
    if (!table || typeof table.getDataByKey !== 'function') return;
    const cond = readAutoOpenCond();
    const tab = equip.tab || 1;
    const equippedByTab = {};
    const cands = [];
    for (const k of keys) {
      const it = equip.items[k];
      if (!it) continue;
      const itTab = Number(it.tab) || 1;
      if (it.location) equippedByTab[itTab + '_' + it.location] = it;
      else cands.push(it);
    }
    if (!cands.length) return;
    cands.sort((a, b) => (equipQuality(b) - equipQuality(a)) || (b.equip_lv - a.equip_lv) || (a.equip_id - b.equip_id));

    // 1) Có trang bị hợp lệ (đèn dừng auto roll): bấm mở trang bị rồi kiểm tra có nên mặc không
    const valid = [];
    for (const it of cands) {
      const rm = equipRandMap(it);
      if (equipMatchesFilter(it, cond, rm)) valid.push(it);
    }
    const target = valid.find((it) => !equip.handled[it.equip_id]);
    if (target) {
      const id = target.equip_id;
      const ui = window.uiMgr;
      if (!equip.newAt[id]) equip.newAt[id] = now;
      if (now - equip.newAt[id] < 450) { equip.cooldownUntil = now + 150; return; }
      const getEditView = () => { try { return ui && typeof ui.getOpenView === 'function' ? ui.getOpenView('EquipEditView') : null; } catch { return null; } };
      const editIdOf = (v) => { try { return Number(v && (v.currentEquipId != null ? v.currentEquipId : (v.openArgs && v.openArgs[0]))) || 0; } catch { return 0; } };
      const closeEditView = (onlyId) => {
        try {
          const v = getEditView();
          if (v && (!onlyId || editIdOf(v) === Number(onlyId))) v.close && v.close();
        } catch {}
      };
      if (equip.clickedId !== id) {
        const view = getEditView();
        const vid = editIdOf(view);
        if (view && vid && vid !== Number(id)) {
          // đang mở trang bị khác -> đóng rồi bấm trang bị hợp lệ này
          closeEditView(0);
          equip.clickedId = 0; equip.clickAt = 0;
          equip.cooldownUntil = now + 200;
          return;
        }
        if (view && vid === Number(id)) {
          equip.clickedId = id;
          equip.clickAt = now;
        } else {
          if (ui && typeof ui.openView === 'function') {
            const openTab = Number(target.tab) || 1;
            try { ui.openView('EquipEditView', id, openTab); } catch {}
            equip.clickedId = id;
            equip.clickAt = now;
            equip.cooldownUntil = now + 350;
            return;
          }
          return;
        }
      }
      if (now - equip.clickAt < 300) return;
      let cfg = null;
      try { cfg = table.getDataByKey(target.config_id); } catch {}
      const part = Number(cfg && cfg.part) || 0;
      if (!part) {
        equip.handled[id] = true;
        equip.clickedId = 0; equip.clickAt = 0;
        closeEditView(id);
        return;
      }
      const itTab = Number(target.tab) || 1;
      const cur = equippedByTab[itTab + '_' + part];
      let better = false;
      if (!cur) better = true;
      else better = isBetterEquip(target, cur, cond);
      if (better) {
        equip.pending = { id, at: now };
        equip.pendingSell = cur ? { id: cur.equip_id, newId: id, at: now } : null;
        equip.cooldownUntil = now + 450;
        equip.clickedId = 0; equip.clickAt = 0;
        delete equip.handled[id];
        try { nm.send('equip.equip_wear_c2s', { tab_id: itTab, equip_id: id }); }
        catch { equip.pending = null; equip.pendingSell = null; }
        setTimeout(() => closeEditView(id), 480);
      } else {
        // không nên mặc: đánh dấu đã kiểm tra, đóng view để đèn không bị kẹt
        equip.handled[id] = true;
        equip.clickedId = 0; equip.clickAt = 0;
        closeEditView(id);
        equip.cooldownUntil = now + 250;
      }
      return;
    }

    // 2) Dự phòng: tự mặc trang bị khác tốt hơn trong túi
    for (const cand of cands) {
      if (equip.handled[cand.equip_id]) continue;
      if (equip.blk[cand.equip_id] && equip.blk[cand.equip_id] > now) continue;
      let cfg = null;
      try { cfg = table.getDataByKey(cand.config_id); } catch {}
      if (!cfg) continue;
      const part = Number(cfg.part) || 0;
      if (!part) continue;
      const candTab = Number(cand.tab) || 1;
      const cur = equippedByTab[candTab + '_' + part];
      let better = false;
      if (!cur) better = true;
      else better = isBetterEquip(cand, cur, cond);
      if (!better) continue;
      equip.pending = { id: cand.equip_id, at: now };
      equip.pendingSell = cur ? { id: cur.equip_id, newId: cand.equip_id, at: now } : null;
      equip.cooldownUntil = now + 280;
      try { nm.send('equip.equip_wear_c2s', { tab_id: candTab, equip_id: cand.equip_id }); }
      catch { equip.pending = null; equip.pendingSell = null; }
      return;
    }
  };

  // Nền đen vùng chiến đấu (tắt render camera trận, vẫn clear đen) + hiện số ải; giảm hiệu ứng
  const visual = { cam: null, camNode: null, origVis: null, black: false };
  const getBattleCamera = () => {
    try {
      const cc = window.cc;
      if (!cc || typeof cc.find !== 'function') return null;
      if (visual.cam && visual.camNode && visual.camNode.isValid) return visual.cam;
      const scene = cc.director && cc.director.getScene ? cc.director.getScene() : null;
      if (!scene) return null;
      const node = cc.find('BattleRoot/BattleCamera', scene);
      if (!node || !node.getComponent) return null;
      const cam = node.getComponent(cc.Camera);
      if (!cam) return null;
      if (visual.camNode !== node) {
        visual.camNode = node;
        visual.cam = cam;
        visual.origVis = null;
        visual.black = false;
      }
      return cam;
    } catch { return null; }
  };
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
  const applyVisuals = () => {
    try {
      const bm = window.battleMain;
      const inBattle = !!bm && bm.runState === 0;
      const wantBlack = state.dimBattle && inBattle;
      const cam = getBattleCamera();
      if (cam) {
        if (wantBlack) {
          if (!visual.black) {
            visual.origVis = cam.visibility;
            visual.black = true;
          }
          if (cam.visibility !== 0) cam.visibility = 0;
        } else if (visual.black) {
          try { cam.visibility = visual.origVis != null ? visual.origVis : 1073741824; } catch {}
          visual.black = false;
        }
      }
      if (wantBlack) {
        const text = currentStageText();
        if (stageEl.textContent !== text) stageEl.textContent = text;
        if (stageEl.style.display !== 'flex') stageEl.style.display = 'flex';
      } else if (stageEl.style.display !== 'none') {
        stageEl.style.display = 'none';
      }
      if (bm) {
        if (state.lessFx) {
          if (!bm.hideText) bm.hideText = true;
          if ((bm.battleFlag | 16) !== bm.battleFlag) bm.battleFlag = bm.battleFlag | 16;
          bm.__rdmLessFx = true;
        } else if (bm.__rdmLessFx) {
          bm.hideText = false;
          bm.battleFlag = bm.battleFlag & ~16;
          bm.__rdmLessFx = false;
        }
      }
    } catch {}
  };

  // --- Buff pickers (Con đường / Cầu nguyện) ---
  const buffNames = {};
  const attrName = (id) => {
    try {
      const a = window.configAttribute && window.configAttribute.getDataByKey(id);
      if (a && a.name) return String(a.name);
    } catch {}
    return buffNames[id] || ('Buff #' + id);
  };
  const fillBuffList = (container, ids, keepArr, countEl) => {
    if (!container || !ids.length) return;
    const set = new Set(keepArr.map(Number));
    container.innerHTML = ids.map((id) => {
      const name = attrName(id);
      const safe = String(name).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
      return `<label class="rdm-chk" title="${safe}"><input type="checkbox" data-attr="${id}"${set.has(Number(id)) ? ' checked' : ''}> ${safe}</label>`;
    }).join('');
    if (countEl) countEl.textContent = '(' + set.size + ')';
    container.addEventListener('change', (e) => {
      const cb = e.target;
      if (!cb || cb.type !== 'checkbox' || cb.dataset.attr == null) return;
      const id = Number(cb.dataset.attr);
      const i = keepArr.indexOf(id);
      if (cb.checked && i === -1) keepArr.push(id);
      if (!cb.checked && i !== -1) keepArr.splice(i, 1);
      if (countEl) countEl.textContent = '(' + keepArr.length + ')';
      saveState();
    });
  };
  let pickersBuilt = false;
  const buildBuffPickers = () => {
    if (pickersBuilt) return;
    try {
      const pathAttrs = new Set();
      const pa = window.configPath_affix;
      if (pa && typeof pa.getDatas === 'function') for (const r of pa.getDatas()) { if (r && r.attr_id != null) pathAttrs.add(Number(r.attr_id)); }
      const prayAttrs = new Set();
      const sa = window.configStatue_attr;
      if (sa && typeof sa.getDatas === 'function') for (const r of sa.getDatas()) { if (r && r.attr_id != null) prayAttrs.add(Number(r.attr_id)); }
      if (!pathAttrs.size && !prayAttrs.size) return;
      const g = window.configAttribute;
      const all = new Set([...pathAttrs, ...prayAttrs]);
      if (g && typeof g.getDataByKey === 'function') {
        for (const id of all) {
          try { const a = g.getDataByKey(id); if (a && a.name) buffNames[id] = String(a.name); } catch {}
        }
      }
      const sortIds = (s) => [...s].sort((a, b) => attrName(a).localeCompare(attrName(b), 'vi'));
      if (pathAttrs.size) fillBuffList(el.pathKeepList, sortIds(pathAttrs), state.pathKeep, el.pathKeepN);
      if (prayAttrs.size) fillBuffList(el.prayKeepList, sortIds(prayAttrs), state.prayKeep, el.prayKeepN);
      pickersBuilt = true;
    } catch {}
  };
  let seedLabelsDone = false;
  const fillSeedLabels = () => {
    if (seedLabelsDone) return;
    try {
      const sel = el.farmSeed, g = window.configGoods;
      if (!sel || !g || typeof g.getDataByKey !== 'function') return;
      for (const opt of sel.options) {
        const id = Number(opt.value);
        if (!id) continue;
        let name = '';
        try { const row = g.getDataByKey(id); if (row && row.name) name = String(row.name); } catch {}
        if (name) opt.textContent = id + ' – ' + name;
      }
      seedLabelsDone = true;
    } catch {}
  };

  // Việc nhẹ (patch/hook) chạy thưa; việc tự động chạy vòng riêng nhanh, bỏ qua khi tắt
  const ensureHooks = () => {
    let changed = false;
    try { hookNetManager(); } catch {}
    try { patchSpeed(); } catch {}
    try { patchUnit(); } catch {}
    try { bindNet(); } catch {}
    try { patchUiSpeed(); } catch {}
    try { wrapUiMgr(); } catch {}
    try { applyVisuals(); } catch {}
    try { buildBuffPickers(); } catch {}
    try { fillSeedLabels(); } catch {}
    const next = HOOK.bm && HOOK.unitPatched ? 'on' : HOOK.bm ? 'half' : 'off';
    if (next !== state.hookState) {
      state.hookState = next;
      changed = true;
    }
    if (changed) render();
  };

  const fastTick = () => {
    try { applyVisuals(); } catch {}
    if (state.autoDrawSkill || state.autoDrawPet) { try { autoDrawTick(); } catch {} }
    if (state.autoClaim) { try { autoClaimTick(); } catch {} }
    if (state.autoEnhance) { try { autoEnhanceTick(); } catch {} }
    if (state.autoMine) { try { autoMineTick(); } catch {} }
    if (state.autoScience || state.autoSciSpeed) { try { autoScienceTick(); } catch {} }
    if (state.autoFarm) { try { autoFarmTick(); } catch {} }
    if (state.autoDungeon) { try { autoDungeonTick(); } catch {} }
    if (state.autoFateTower) { try { autoFateTowerTick(); } catch {} }
    if (state.autoRelic) { try { autoRelicTick(); } catch {} }
    if (state.autoFurnace) { try { autoFurnaceTick(); } catch {} }
    if (state.autoPath) { try { autoPathTick(); } catch {} }
    if (state.autoPray) { try { autoPrayTick(); } catch {} }
    if (state.autoFate) { try { autoFateTick(); } catch {} }
    if (state.autoEquip) { try { autoEquipTick(); } catch {} }
  };

  let hookTimer = null;
  let fastTimer = null;

  // Core async loop
  const run = async () => {
    if (state.running) return;
    const codes = parseCodes(el.codes.value);
    if (!codes.length) {
      state.status = 'Chưa có mã hợp lệ';
      render();
      return;
    }

    // Direct API mode: no UI opening / coordinate picking required
    if (state.apiMode) {
      if (!canSend()) {
        state.status = 'Chưa kết nối server';
        render();
        return;
      }
      state.running = true;
      state.status = 'Đang chạy (API)...';
      render();

      let cycle = 0;
      while (state.running) {
        cycle++;
        for (let i = 0; i < codes.length; i++) {
          if (!state.running) break;
          if (!canSend()) { state.status = 'Mất kết nối'; break; }
          const entry = codes[i];
          try {
            window.netManager.send('goods.goods_gift_code_c2s', { gift_code: entry.code });
          } catch {}
          state.lastCode = entry.code;
          saveState();
          render();
          await sleep(Math.max(500, state.delayStep));
        }
        if (state.maxCycles > 0 && cycle >= state.maxCycles) {
          state.status = `Hoàn tất ${cycle} vòng`;
          break;
        }
        if (state.running) await sleep(Math.max(20, state.delayCycle));
      }

      state.running = false;
      if (state.status === 'Đang chạy (API)...') state.status = 'Đã dừng';
      render();
      return;
    }

    // Legacy UI click mode
    if (!state.coords.input || !state.coords.submit) {
      state.status = 'Hãy chọn tọa độ Ô nhập & Đổi';
      render();
      return;
    }

    state.running = true;
    state.status = 'Đang chạy...';
    render();

    let cycle = 0;
    while (state.running) {
      cycle++;
      for (let i = 0; i < codes.length; i++) {
        if (!state.running) break;
        const entry = codes[i];

        fireClick(state.coords.input);
        await sleep(state.delayStep);
        if (!state.running) break;

        const inputEl = findInput();
        if (inputEl) {
          inputEl.focus();
          setNativeValue(inputEl, entry.code);
          await sleep(60);
          confirmInput(inputEl);
        } else {
          state.status = 'Không thấy ô <input>';
        }

        await sleep(state.delayStep);
        if (!state.running) break;

        fireClick(state.coords.submit);

        state.lastCode = entry.code;
        saveState();
        render();

        await sleep(state.delayClose);
        if (!state.running) break;

        if (state.coords.close) {
          fireClick(state.coords.close);
          await sleep(Math.min(state.delayStep, 180));
        }
      }

      if (state.maxCycles > 0 && cycle >= state.maxCycles) {
        state.status = `Hoàn tất ${cycle} vòng`;
        break;
      }
      if (state.running) await sleep(state.delayCycle);
    }

    state.running = false;
    if (state.status === 'Đang chạy...') state.status = 'Đã dừng';
    render();
  };

  const stop = () => {
    state.running = false;
    clearTimeout(abortTimer);
    state.status = 'Đã dừng';
    render();
  };

  // Events
  el.codes.addEventListener('input', () => { state.codesText = el.codes.value; saveState(); });
  el.dStep.addEventListener('change', () => { state.delayStep = Math.max(20, Number(el.dStep.value) || 260); saveState(); });
  el.dClose.addEventListener('change', () => { state.delayClose = Math.max(50, Number(el.dClose.value) || 450); saveState(); });
  el.dCycle.addEventListener('change', () => { state.delayCycle = Math.max(20, Number(el.dCycle.value) || 200); saveState(); });
  el.max.addEventListener('change', () => { state.maxCycles = Math.max(0, Number(el.max.value) || 0); saveState(); });

  el.mSpeed.addEventListener('change', () => {
    state.speedMult = clampMult(el.mSpeed.value, 50);
    el.mSpeed.value = state.speedMult;
    saveState();
  });
  el.mDame.addEventListener('change', () => {
    state.dameMult = clampMult(el.mDame.value, 1000);
    el.mDame.value = state.dameMult;
    saveState();
  });
  el.mDef.addEventListener('change', () => {
    state.defMult = clampMult(el.mDef.value, 1000);
    el.mDef.value = state.defMult;
    saveState();
  });

  el.autoEquip.addEventListener('change', () => {
    state.autoEquip = el.autoEquip.checked;
    saveState();
    if (state.autoEquip) { equip.lastReq = 0; equip.pending = null; equip.pendingSell = null; equip.cooldownUntil = 0; equip.blk = {}; equip.handled = {}; equip.newAt = {}; equip.clickedId = 0; equip.clickAt = 0; }
  });
  el.autoFate.addEventListener('change', () => {
    state.autoFate = el.autoFate.checked;
    saveState();
    if (state.autoFate) { fate.lastReq = 0; fate.pending = null; fate.cooldownUntil = 0; fate.autoSig = ''; requestBag(); }
  });
  el.autoFateTower.addEventListener('change', () => {
    state.autoFateTower = el.autoFateTower.checked;
    saveState();
    if (state.autoFateTower) {
      tower.pending = null; tower.blockedUntil = 0; tower.cooldownUntil = 0; tower.lastReq = 0; tower.lastEnterAt = 0;
      try { if (canSend()) window.netManager.send('dungeon.dungeon_list_c2s', {}); } catch {}
    }
  });
  el.fateDismantle.addEventListener('change', () => {
    state.fateDismantle = el.fateDismantle.checked;
    fate.autoSig = '';
    saveState();
  });
  el.fateDType.addEventListener('change', () => {
    state.fateDType = [1, 2, 3].includes(Number(el.fateDType.value)) ? Number(el.fateDType.value) : 1;
    fate.autoSig = '';
    saveState();
  });
  el.fateMode.addEventListener('change', () => {
    const v = el.fateMode.value;
    state.fateMode = ['auto', '1', '10'].includes(v) ? v : 'auto';
    saveState();
  });
  el.autoClaim.addEventListener('change', () => {
    state.autoClaim = el.autoClaim.checked;
    saveState();
    if (state.autoClaim) claimCooldownUntil = 0;
  });
  el.autoEnhance.addEventListener('change', () => {
    state.autoEnhance = el.autoEnhance.checked;
    saveState();
    if (state.autoEnhance) {
      coll.lastReq = 0;
      coll.blocked = {};
      coll.pending = null;
    }
  });
  el.autoMine.addEventListener('change', () => {
    state.autoMine = el.autoMine.checked;
    saveState();
    if (state.autoMine) { mine.lastReq = 0; mine.blocked = {}; mine.pending = null; mine.cooldownUntil = 0; mine.autoPending = null; mine.autoCooldownUntil = 0; mine.autoBlockedUntil = 0; mine.infoAfterAuto = 0; requestBag(); }
  });
  el.autoScience.addEventListener('change', () => {
    state.autoScience = el.autoScience.checked;
    saveState();
    if (state.autoScience) { sci.lastReq = 0; sci.blocked = {}; sci.cooldownUntil = 0; requestBag(); }
  });
  el.autoSciSpeed.addEventListener('change', () => {
    state.autoSciSpeed = el.autoSciSpeed.checked;
    saveState();
    if (state.autoSciSpeed) { sci.lastReq = 0; sci.cooldownUntil = 0; }
  });
  el.autoFarm.addEventListener('change', () => {
    state.autoFarm = el.autoFarm.checked;
    saveState();
    if (state.autoFarm) { farm.lastReq = 0; farm.cooldownUntil = 0; requestBag(); }
  });
  el.farmSeed.addEventListener('change', () => {
    state.farmSeed = Number(el.farmSeed.value) || 0;
    saveState();
  });
  el.autoDungeon.addEventListener('change', () => {
    state.autoDungeon = el.autoDungeon.checked;
    saveState();
    if (state.autoDungeon) { dung.lastReq = 0; dung.blocked = {}; dung.pending = null; dung.cooldownUntil = 0; dung.lastEnterAt = 0; dung.enterBlocked = {}; requestBag(); }
  });
  el.autoRelic.addEventListener('change', () => {
    state.autoRelic = el.autoRelic.checked;
    saveState();
    if (state.autoRelic) { relic.lastReq = 0; relic.blocked = {}; relic.pending = null; relic.cooldownUntil = 0; requestBag(); }
  });
  el.autoFurnace.addEventListener('change', () => {
    state.autoFurnace = el.autoFurnace.checked;
    saveState();
    if (state.autoFurnace) { furn.lastReq = 0; furn.pending = null; furn.blockUntil = 0; furn.cooldownUntil = 0; requestBag(); }
  });
  el.autoPath.addEventListener('change', () => {
    state.autoPath = el.autoPath.checked;
    saveState();
    if (state.autoPath) { path.lastReq = 0; path.pending = null; path.cooldownUntil = 0; requestBag(); }
  });
  el.autoPray.addEventListener('change', () => {
    state.autoPray = el.autoPray.checked;
    saveState();
    if (state.autoPray) { pray.lastReq = 0; pray.pending = null; pray.cooldownUntil = 0; requestBag(); }
  });
  const bindBuffFilter = (qEl, listEl) => {
    if (!qEl || !listEl) return;
    qEl.addEventListener('input', () => {
      const s = (qEl.value || '').trim().toLowerCase();
      for (const lbl of listEl.querySelectorAll('label')) {
        lbl.style.display = (!s || lbl.textContent.toLowerCase().includes(s)) ? '' : 'none';
      }
    });
  };
  bindBuffFilter(el.pathKeepQ, el.pathKeepList);
  bindBuffFilter(el.prayKeepQ, el.prayKeepList);
  el.dimBattle.addEventListener('change', () => {
    state.dimBattle = el.dimBattle.checked;
    saveState();
    applyVisuals();
  });
  el.lessFx.addEventListener('change', () => {
    state.lessFx = el.lessFx.checked;
    saveState();
    applyVisuals();
  });
  el.dump.addEventListener('click', () => {
    try {
      const out = {};
      const keys = Object.keys(window).filter((k) => /^config[A-Z]/.test(k));
      for (const k of keys) {
        try {
          const t = window[k];
          if (t && typeof t.getDatas === 'function') {
            const datas = t.getDatas();
            if (Array.isArray(datas)) out[k.slice(6)] = datas.map((r) => (r && r._data ? r._data : r));
          }
        } catch {}
      }
      const blob = new Blob([JSON.stringify(out)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'game-config-dump.json';
      document.body.appendChild(a);
      a.click();
      setTimeout(() => { try { URL.revokeObjectURL(a.href); a.remove(); } catch {} }, 1500);
      state.status = `Đã dump ${Object.keys(out).length} bảng config`;
      render();
    } catch (err) {
      state.status = 'Dump lỗi: ' + (err && err.message ? err.message : err);
      render();
    }
  });
  const onDrawToggle = () => {
    state.autoDrawSkill = el.autoDrawSkill.checked;
    state.autoDrawPet = el.autoDrawPet.checked;
    drawCooldownUntil = 0;
    drawLastInfoReq = 0;
    drawPools.length = 0;
    saveState();
    if (state.autoDrawSkill || state.autoDrawPet) requestBag();
  };
  el.autoDrawSkill.addEventListener('change', onDrawToggle);
  el.autoDrawPet.addEventListener('change', onDrawToggle);
  el.apiMode.addEventListener('change', () => {
    state.apiMode = el.apiMode.checked;
    el.coordsWrap.style.display = state.apiMode ? 'none' : '';
    saveState();
  });

  el.pInput.addEventListener('click', () => startPick('input'));
  el.pSubmit.addEventListener('click', () => startPick('submit'));
  el.pClose.addEventListener('click', () => startPick('close'));

  el.toggle.addEventListener('click', () => (state.running ? stop() : run()));
  el.reset.addEventListener('click', () => {
    el.codes.value = '';
    state.codesText = '';
    state.lastCode = '-';
    state.status = 'Đã xóa danh sách mã';
    saveState();
    render();
  });

  el.copy.addEventListener('click', () => {
    const lines = String(el.codes.value || '').split('\n').map((s) => s.split('|')[0].trim()).filter(Boolean);
    navigator.clipboard?.writeText(lines.join('\n')).then(() => {
      state.status = 'Đã copy danh sách mã';
      render();
    }).catch(() => {});
  });

  el.min.addEventListener('click', () => {
    state.minimized = !state.minimized;
    root.classList.toggle('min', state.minimized);
    el.min.innerHTML = state.minimized ? SVG.plus : SVG.minus;
  });

  el.sniff.addEventListener('change', () => toggleSniff(el.sniff.checked));

  const onKeyDown = (e) => {
    if (e.key === 'F8') {
      e.preventDefault();
      state.running ? stop() : run();
    }
  };
  window.addEventListener('keydown', onKeyDown);

  const restoreHooks = () => {
    try {
      if (HOOK.bm && HOOK.origGameLogic) HOOK.bm.gameLogic = HOOK.origGameLogic;
    } catch {}
    try {
      if (HOOK.unitProto && HOOK.unitPatched) {
        HOOK.unitProto.getAttrib = HOOK.origGetAttrib;
        if (HOOK.origGetAttribInt) HOOK.unitProto.getAttribByInt = HOOK.origGetAttribInt;
      }
    } catch {}
    try {
      if (netBound && onGoodsInfo) netBound.removeEventListener('goods.goods_info_s2c', onGoodsInfo);
      if (netBound && onGoodsChange) netBound.removeEventListener('goods.goods_change_s2c', onGoodsChange);
      if (netBound && onDrawInfoS2C) netBound.removeEventListener('draw.draw_info_s2c', onDrawInfoS2C);
      if (netBound && onDrawCardS2C) netBound.removeEventListener('draw.draw_card_s2c', onDrawCardS2C);
      if (netBound && onRoleInfoS2C) netBound.removeEventListener('role.role_info_s2c', onRoleInfoS2C);
      if (netBound && onRoleResS2C) netBound.removeEventListener('role.role_resource_change_s2c', onRoleResS2C);
      if (netBound && onCollInfoS2C) netBound.removeEventListener('collection.collection_info_s2c', onCollInfoS2C);
      if (netBound && onCollEnhanceS2C) netBound.removeEventListener('collection.collection_enhance_s2c', onCollEnhanceS2C);
      if (netBound && onErrorS2C) netBound.removeEventListener('error.error_info_s2c', onErrorS2C);
      if (netBound && onHeartBeatS2C) netBound.removeEventListener('login.heart_beat_s2c', onHeartBeatS2C);
      if (netBound && onMineInfoS2C) netBound.removeEventListener('home.home_mine_info_s2c', onMineInfoS2C);
      if (netBound && onMineUseS2C) netBound.removeEventListener('home.home_mine_use_goods_s2c', onMineUseS2C);
      if (netBound && onMineRewardS2C) netBound.removeEventListener('home.home_mine_get_reward_s2c', onMineRewardS2C);
      if (netBound && onMineAutoS2C) netBound.removeEventListener('home.home_mine_auto_use_goods_s2c', onMineAutoS2C);
      if (netBound && onSciInfoS2C) netBound.removeEventListener('science.science_info_s2c', onSciInfoS2C);
      if (netBound && onSciUpdateS2C) netBound.removeEventListener('science.science_update_s2c', onSciUpdateS2C);
      if (netBound && onSciFinishS2C) netBound.removeEventListener('science.science_finish_s2c', onSciFinishS2C);
      if (netBound && onFarmInfoS2C) netBound.removeEventListener('home.home_farm_info_s2c', onFarmInfoS2C);
      if (netBound && onFarmPlantS2C) netBound.removeEventListener('home.home_farm_plant_s2c', onFarmPlantS2C);
      if (netBound && onFarmHarvestS2C) netBound.removeEventListener('home.home_farm_harvest_s2c', onFarmHarvestS2C);
      if (netBound && onFarmPickS2C) netBound.removeEventListener('home.home_farm_pick_s2c', onFarmPickS2C);
      if (netBound && onFarmFertilizeS2C) netBound.removeEventListener('home.home_farm_fertilize_s2c', onFarmFertilizeS2C);
      if (netBound && onDungListS2C) netBound.removeEventListener('dungeon.dungeon_list_s2c', onDungListS2C);
      if (netBound && onDungUpdateS2C) netBound.removeEventListener('dungeon.dungeon_update_s2c', onDungUpdateS2C);
      if (netBound && onDungSweepS2C) netBound.removeEventListener('dungeon.dungeon_sweep_s2c', onDungSweepS2C);
      if (netBound && onDungBattleStartS2C) netBound.removeEventListener('dungeon.dungeon_battle_start_s2c', onDungBattleStartS2C);
      if (netBound && onDungBattleResultS2C) netBound.removeEventListener('dungeon.dungeon_battle_result_s2c', onDungBattleResultS2C);
      if (netBound && onDungResultS2C) netBound.removeEventListener('dungeon.dungeon_result_s2c', onDungResultS2C);
      if (netBound && onRelicInfoS2C) netBound.removeEventListener('relic.relic_info_s2c', onRelicInfoS2C);
      if (netBound && onRelicLevelS2C) netBound.removeEventListener('relic.relic_level_up_s2c', onRelicLevelS2C);
      if (netBound && onRelicEquipS2C) netBound.removeEventListener('relic.relic_equip_s2c', onRelicEquipS2C);
      if (netBound && onRelicFindS2C) netBound.removeEventListener('relic.relic_find_s2c', onRelicFindS2C);
      if (netBound && onRefineInfoS2C) netBound.removeEventListener('equip.equip_refine_info_s2c', onRefineInfoS2C);
      if (netBound && onRefineS2C) netBound.removeEventListener('equip.equip_refine_s2c', onRefineS2C);
      if (netBound && onRefineStageS2C) netBound.removeEventListener('equip.equip_refine_stage_s2c', onRefineStageS2C);
      if (netBound && onRefineResonateS2C) netBound.removeEventListener('equip.equip_refine_resonate_s2c', onRefineResonateS2C);
      if (netBound && onPathInfoS2C) netBound.removeEventListener('act2.act_path_info_s2c', onPathInfoS2C);
      if (netBound && onPathEnlightenS2C) netBound.removeEventListener('act2.act_path_enlighten_s2c', onPathEnlightenS2C);
      if (netBound && onPathReplaceS2C) netBound.removeEventListener('act2.act_path_replace_s2c', onPathReplaceS2C);
      if (netBound && onPathLockS2C) netBound.removeEventListener('act2.act_path_lock_s2c', onPathLockS2C);
      if (netBound && onPathUsePlanS2C) netBound.removeEventListener('act2.act_path_use_plan_s2c', onPathUsePlanS2C);
      if (netBound && onPathAutoS2C) netBound.removeEventListener('act2.act_path_auto_interception_s2c', onPathAutoS2C);
      if (netBound && onStatueInfoS2C) netBound.removeEventListener('home.home_farm_statue_info_s2c', onStatueInfoS2C);
      if (netBound && onStatueLockS2C) netBound.removeEventListener('home.home_farm_statue_attr_lock_s2c', onStatueLockS2C);
      if (netBound && onFatePrayInfoS2C) netBound.removeEventListener('fate.fate_pray_info_s2c', onFatePrayInfoS2C);
      if (netBound && onFatePrayS2C) netBound.removeEventListener('fate.fate_pray_s2c', onFatePrayS2C);
      if (netBound && onFateAutoS2C) netBound.removeEventListener('fate.fate_pray_set_auto_s2c', onFateAutoS2C);
      if (netBound && onEquipInfoS2C) netBound.removeEventListener('equip.equip_info_s2c', onEquipInfoS2C);
      if (netBound && onEquipChangeS2C) netBound.removeEventListener('equip.equip_change_s2c', onEquipChangeS2C);
      if (netBound && onEquipTabInfoS2C) netBound.removeEventListener('equip.equip_tab_info_s2c', onEquipTabInfoS2C);
      if (netBound && onEquipBoxOpenS2C) netBound.removeEventListener('equip.equip_box_open_s2c', onEquipBoxOpenS2C);
      if (netBound && onEquipBoxOpenAllS2C) netBound.removeEventListener('equip.equip_box_open_all_s2c', onEquipBoxOpenAllS2C);
    } catch {}
    try {
      for (const p of uiSpeedPatches) {
        p.proto._update = p.origUpdate;
        if (p.origOpen) p.proto.onOpenView = p.origOpen;
        delete p.proto.__rdmSpeedPatched;
      }
      uiSpeedPatches.length = 0;
    } catch {}
    try {
      if (uiMgrWrapped && uiMgrOrigOpen) {
        uiMgrWrapped.openView = uiMgrOrigOpen;
        delete uiMgrWrapped.__rdmWrapped;
      }
    } catch {}
    uiMgrWrapped = null;
    uiMgrOrigOpen = null;
    HOOK.bm = null;
    HOOK.origGameLogic = null;
    HOOK.unitProto = null;
    HOOK.unitPatched = false;
    HOOK.localRoleId = 0;
    netBound = null;
  };

  const destroy = () => {
    stop();
    toggleSniff(false);
    clearTimeout(saveTimer);
    clearInterval(hookTimer);
    clearInterval(fastTimer);
    restoreHooks();
    window.removeEventListener('click', onPickClick, true);
    window.removeEventListener('pointermove', onHeadMove);
    window.removeEventListener('pointerup', onHeadUp);
    window.removeEventListener('keydown', onKeyDown);
    try {
      const bm = window.battleMain;
      if (bm && bm.__rdmLessFx) { bm.hideText = false; bm.battleFlag = bm.battleFlag & ~16; bm.__rdmLessFx = false; }
    } catch {}
    try {
      if (visual.black && visual.cam) visual.cam.visibility = visual.origVis != null ? visual.origVis : 1073741824;
    } catch {}
    try { stageEl.remove(); } catch {}
    root.remove();
    style.remove();
    delete window[KEY];
  };

  const dumpConfig = (name) => {
    try {
      const t = window['config' + name];
      if (!t || typeof t.getDatas !== 'function') return null;
      return t.getDatas().map((r) => (r && r._data ? r._data : r));
    } catch { return null; }
  };

  el.cls.addEventListener('click', destroy);
  window[KEY] = { destroy, state, run, stop, dump: dumpConfig };
  render();

  // Poll for game globals; never imports game modules
  ensureHooks();
  hookTimer = setInterval(ensureHooks, 700);
  fastTimer = setInterval(fastTick, 120);
})();
