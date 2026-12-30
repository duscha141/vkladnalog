function animTax(el,to){if(!el)return;const from=(el._v!==undefined)?el._v:to;el._v=to;if(from===to){el.textContent=fmt(to);return;}const t0=performance.now();function tick(now){const k=Math.min(1,(now-t0)/260);const e=1-Math.pow(1-k,3);el.textContent=fmt(from+(to-from)*e);if(k<1)requestAnimationFrame(tick);}requestAnimationFrame(tick);}
﻿const LIMITS = {
  2025: { rate: 21, limit: 210000, due: "до 1 декабря 2026 г." },
  2026: { rate: 16, limit: 160000, due: "до 1 декабря 2027 г." },
  2027: { rate: 16, limit: 160000, due: "удержит банк / доплата до 1 дек. 2028" }
};
let st = { year: 2027, mode: "interest", interest: 300000, deposit: 2000000, depRate: 15, termMonths: 12, payout: "monthly", salary: 1200000 };
const fmt = n => Math.round(n).toLocaleString("ru-RU") + " ₽";

function calcProgTax(base, salary, year) {
  if (base <= 0) return { tax: 0, rateLabel: "0%", agentPart: 0, fnsPart: 0 };
  if (year < 2027) {
    const low = Math.min(base, 2400000), high = Math.max(0, base - 2400000);
    const tax = low * 0.13 + high * 0.15;
    return { tax, rateLabel: high > 0 ? `13% (с 2,4 млн ₽) + 15% (с ${fmt(high)})` : "13%", agentPart: 0, fnsPart: tax };
  }
  const steps = [[2400000,0.13],[5000000,0.15],[20000000,0.18],[50000000,0.20],[Infinity,0.22]];
  let cur = salary, rem = base, tax = 0, minR = null, maxR = 0.13;
  for (const [cap, r] of steps) {
    if (rem <= 0) break;
    if (cur >= cap) continue;
    const slice = Math.min(rem, cap - cur);
    tax += slice * r;
    if (slice > 0) { if (minR === null) minR = r; maxR = r; }
    cur += slice; rem -= slice;
  }
  const agentPart = base * 0.13;
  const lbl = (minR && minR !== maxR) ? `${Math.round(minR*100)}% → ${Math.round(maxR*100)}% (шкала 2027)` : `${Math.round(maxR*100)}% (шкала 2027)`;
  return { tax, rateLabel: lbl, agentPart, fnsPart: Math.max(0, tax - agentPart) };
}

function renderCalc() {
  const cfg = LIMITS[st.year];
  const gross = st.mode === "interest" ? st.interest : Math.round(st.deposit * (st.depRate / 100) * (st.termMonths / 12));
  const excess = Math.max(0, gross - cfg.limit);
  const res = calcProgTax(excess, st.year === 2027 ? st.salary : 0, st.year);
  const net = gross - res.tax;

  const taxEl = document.getElementById("resTax");
  animTax(taxEl, res.tax);
  taxEl.className = "res-mega mono" + (res.tax === 0 ? " zero" : "");
  document.getElementById("resSub").textContent = res.tax === 0
    ? `Весь доход укладывается в необлагаемый лимит ${fmt(cfg.limit)} — налог 0 ₽`
    : `Срок уплаты: ${cfg.due} · Ставка: ${res.rateLabel}`;

  // Сегментный прогресс-бар распределения дохода
  const tot = Math.max(1, gross);
  const limShown = Math.min(gross, cfg.limit);
  const netExcess = Math.max(0, excess - res.tax);
  const pLim = Math.round((limShown / tot) * 100);
  const pTax = Math.round((res.tax / tot) * 100);
  const pNet = Math.max(0, 100 - pLim - pTax);
  document.getElementById("segLim").style.width = pLim + "%";
  document.getElementById("segNet").style.width = pNet + "%";
  document.getElementById("segTax").style.width = pTax + "%";
  animTax(document.getElementById("legLim"), cfg.limit);
  animTax(document.getElementById("legBase"), excess);
  animTax(document.getElementById("legNet"), net);

  // Сравнение До / После (ИИС-3)
  const iisContrib = Math.min(400000, Math.ceil(res.tax / 0.13));
  const iisReturn = Math.round(iisContrib * (st.year === 2027 && st.salary > 2400000 ? 0.15 : 0.13));
  const afterTax = Math.max(0, res.tax - iisReturn);
  document.getElementById("baBefore").textContent = fmt(res.tax) + " налога";
  const spL=document.getElementById("sparkLine"),spE=document.getElementById("sparkEnd");if(spL&&spE){const yEnd=res.tax===0?8:Math.round(8+22*(1-afterTax/Math.max(1,res.tax)));spL.setAttribute("d",`M4,8 C44,8 72,${yEnd} 114,${yEnd}`);spE.setAttribute("cy",yEnd);const sc=document.getElementById("sparkCap");if(sc)sc.textContent=res.tax===0?"Налог 0 ₽ (в лимите)":`${fmt(res.tax)} → ${fmt(afterTax)} с ИИС-3`; }
  document.getElementById("baAfter").textContent = res.tax === 0 ? "0 ₽ (лимит не превышен)" : (afterTax === 0 ? "0 ₽ (перекрыто вычетом)" : fmt(afterTax) + " остаток");

  // Подсветка активного года в таблице сравнения
  [2025, 2026, 2027].forEach(y => {
    const tr = document.getElementById("rowYr" + y);
    if (tr) tr.className = (y === st.year) ? "yr-act" : "";
  });

  // Предупреждение о подводных камнях
  const trapEl = document.getElementById("trapBox");
  if (st.mode === "deposit" && st.termMonths > 12 && st.payout === "end") {
    trapEl.style.display = "block";
    trapEl.innerHTML = `<b>Подводный камень (вклад на ${st.termMonths} мес. в конце срока):</b> ФНС учтёт все проценты в год закрытия вклада. Лимиты за прошлые годы сгорят. Выбирайте ежемесячную капитализацию!`;
  } else if (st.year === 2027 && res.fnsPart > 0) {
    trapEl.style.display = "block";
    trapEl.innerHTML = `<b>Важно для 2027 года:</b> Банк удержит 13% (${fmt(res.agentPart)}) автоматически при выплате, а из-за дохода свыше 2,4 млн ₽ ФНС доначислит ещё <b>${fmt(res.fnsPart)}</b> по уведомлению.`;
  } else {
    trapEl.style.display = "none";
  }

  // План шагов по экономии
  const advEl = document.getElementById("adviceList");
  if (res.tax === 0) {
    advEl.innerHTML = `<div class="plan-step"><div><div class="plan-num">Статус · Налог не начисляется</div><div class="plan-title">Ваш доход полностью защищён лимитом</div><p class="plan-desc">Запас до лимита составляет <b>${fmt(cfg.limit - gross)}</b>. Можно разместить ещё около <b>${fmt((cfg.limit - gross) / 0.15)}</b> под 15% годовых без уплаты НДФЛ.</p><div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px"><a class="btn-bank" href="go/yandex-save.html" target="_blank" rel="nofollow sponsored" onclick="if(window.ym)ym(116387275,'reachGoal','ya_save')">Яндекс Сейв →</a><a class="btn-bank" href="go/finuslugi.html" target="_blank" rel="nofollow sponsored" onclick="if(window.ym)ym(116387275,'reachGoal','finuslugi')">Финуслуги →</a><a class="btn-bank" href="go/gazprombank.html" target="_blank" rel="nofollow sponsored" onclick="if(window.ym)ym(116387275,'reachGoal','gpb')">Газпромбанк →</a></div><div style="font-size:10.5px;color:var(--dim);margin-top:6px">Реклама · Яндекс Банк (erid: 2SDnjck9Tog) · ПАО Московская Биржа (erid: LjN8K926V) · Банк ГПБ (АО) (erid: 2SDnjdkWobf)</div></div><div class="plan-save"><small>Налог ФНС</small><b>0 ₽</b></div></div>`;
    return;
  }

  const spouseSave = Math.min(res.tax, Math.round(cfg.limit * 0.13));
  advEl.innerHTML = `
    <div class="plan-step">
      <div><div class="plan-num">Шаг 1 · Для работающих (с НДФЛ)</div><div class="plan-title">Компенсировать налог вычетом по ИИС-3</div><p class="plan-desc">Возврат НДФЛ с зарплаты: до ${fmt(iisReturn)} (${st.year === 2027 && st.salary > 2400000 ? 15 : 13}% от взноса ${fmt(iisContrib)} на ИИС-3). Вычет работает при наличии зарплаты с НДФЛ (макс. 52 000–88 000 ₽ в год); доход внутри ИИС до 30 млн ₽ также не облагается налогом.</p><a class="btn-cta" href="kak-umenshit-nalog-na-vklady-iis-3.html">Условия вычета по ИИС-3 →</a></div>
      <div class="plan-save"><small>Возврат с зарплаты</small><b>до ${fmt(iisReturn)}</b></div>
    </div>
    <div class="plan-step">
      <div><div class="plan-num">Шаг 2 · Семейный лимит</div><div class="plan-title">Оформить часть вкладов на супруга</div><p class="plan-desc">Лимит привязан к ИНН каждого вкладчика и не передаётся. Если у супруга есть свои вклады и он сам получает проценты — у него действует свой лимит ${fmt(cfg.limit)} (суммарно на семью до <b>${fmt(cfg.limit * 2)}</b> без налога).</p><div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px"><a class="btn-bank" href="go/yandex-save.html" target="_blank" rel="nofollow sponsored" onclick="if(window.ym)ym(116387275,'reachGoal','ya_save')">Яндекс Сейв →</a><a class="btn-bank" href="go/finuslugi.html" target="_blank" rel="nofollow sponsored" onclick="if(window.ym)ym(116387275,'reachGoal','finuslugi')">Финуслуги →</a><a class="btn-bank" href="go/gazprombank.html" target="_blank" rel="nofollow sponsored" onclick="if(window.ym)ym(116387275,'reachGoal','gpb')">Газпромбанк →</a></div><div style="font-size:10.5px;color:var(--dim);margin-top:6px">Реклама · Яндекс Банк (erid: 2SDnjck9Tog) · ПАО Московская Биржа (erid: LjN8K926V) · Банк ГПБ (АО) (erid: 2SDnjdkWobf)</div></div>
      <div class="plan-save"><small>При вкладах супруга</small><b>до ${fmt(spouseSave)}</b></div>
    </div>
    <div class="plan-step">
      <div><div class="plan-num">Шаг 3 · Пенсионерам</div><div class="plan-title">Социальный вычет на лечение и ДМС</div><p class="plan-desc">Неработающий пенсионер без облагаемого НДФЛ дохода оформляет вычет на лечение и лекарства через работающего супруга/детей. При включении процентов в общую базу НДФЛ появляется право заявить вычет напрямую в пределах уплаченного налога.</p><a class="btn-bank" href="nalog-na-vklady-dlya-pensionerov.html">Инструкция для пенсионеров →</a></div>
      <div class="plan-save"><small>Возврат на лечение</small><b>до ${fmt(res.tax)}</b></div>
    </div>`;
}

document.querySelectorAll(".yr-btn").forEach(b => b.onclick = () => {
  document.querySelectorAll(".yr-btn").forEach(x => x.classList.remove("on"));
  b.classList.add("on");
  st.year = +b.dataset.yr;
  document.getElementById("salWrap").style.display = st.year === 2027 ? "block" : "none";
  const inpDep = document.getElementById("inpDeposit"), rngDep = document.getElementById("rngDeposit");
inpDep.oninput = () => { st.deposit = +inpDep.value || 0; rngDep.value = Math.min(30000000, st.deposit); renderCalc(); };
rngDep.oninput = () => { st.deposit = +rngDep.value || 0; inpDep.value = st.deposit; renderCalc(); };
renderCalc();
});
document.getElementById("modeSel").onchange = e => {
  st.mode = e.target.value;
  document.getElementById("boxInterest").style.display = st.mode === "interest" ? "block" : "none";
  document.getElementById("boxDeposit").style.display = st.mode === "deposit" ? "block" : "none";
  renderCalc();
};
const inpInt = document.getElementById("inpInterest"), rngInt = document.getElementById("rngInterest");
inpInt.oninput = () => { st.interest = +inpInt.value || 0; rngInt.value = Math.min(15000000, st.interest); renderCalc(); };
rngInt.oninput = () => { st.interest = +rngInt.value || 0; inpInt.value = st.interest; renderCalc(); };
[["inpRate","depRate"],["inpTerm","termMonths"],["inpSalary","salary"]].forEach(([id, k]) => {
  const el = document.getElementById(id);
  if (el) el.oninput = () => { st[k] = +el.value || 0; renderCalc(); };
});
document.getElementById("inpPayout").onchange = e => { st.payout = e.target.value; renderCalc(); };
document.querySelectorAll(".scen-tile").forEach(p => p.onclick = () => {
  document.querySelectorAll(".scen-tile").forEach(x => x.classList.remove("on"));
  p.classList.add("on");
  st.mode = "interest";
  document.getElementById("modeSel").value = "interest";
  document.getElementById("boxInterest").style.display = "block";
  document.getElementById("boxDeposit").style.display = "none";
  st.interest = +p.dataset.val;
  inpInt.value = st.interest;
  rngInt.value = st.interest;
  renderCalc();
});
renderCalc();
const _inpSal = document.getElementById("inpSalary"), _rngSal = document.getElementById("rngSalary");
if (_inpSal && _rngSal) {
  _inpSal.oninput = () => { st.salary = +_inpSal.value || 0; _rngSal.value = Math.min(10000000, st.salary); renderCalc(); };
  _rngSal.oninput = () => { st.salary = +_rngSal.value || 0; _inpSal.value = st.salary; renderCalc(); };
}
renderCalc();
