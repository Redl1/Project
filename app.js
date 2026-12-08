const R = 700, PCI0 = 42;
const PARKS = [
  {n:'Ботанический сад', ll:[43.2220,76.9120]},
  {n:'Парк Первого Президента', ll:[43.1990,76.9350]},
  {n:'Центральный парк', ll:[43.2580,76.9560]},
  {n:'Роща Баума', ll:[43.2740,76.9350]},
  {n:'Терренкур', ll:[43.2330,76.9790]}
];
const ZONES = [
  {n:'Алмалинский: Толе би и Райымбека', p:[[43.2520,76.9000],[43.2520,76.9200],[43.2440,76.9200],[43.2440,76.9000]]},
  {n:'Ауэзовский: проспект Саина', p:[[43.2300,76.8550],[43.2300,76.8800],[43.2180,76.8800],[43.2180,76.8550]]},
  {n:'Жетысуский: Суюнбая и Рыскулова', p:[[43.2900,76.9400],[43.2900,76.9700],[43.2780,76.9700],[43.2780,76.9400]]},
  {n:'Бостандыкский: Орбита и Сатпаева', p:[[43.2330,76.8780],[43.2330,76.8920],[43.2230,76.8920],[43.2230,76.8780]]},
  {n:'Медеуский: Достык и Абая', p:[[43.2420,76.9380],[43.2420,76.9560],[43.2320,76.9560],[43.2320,76.9380]]}
];
const LINES = [
  {n:'Река Есентай', l:[[43.1850,76.9420],[43.1990,76.9350],[43.2150,76.9290],[43.2300,76.9200],[43.2440,76.9130],[43.2580,76.9100]]},
  {n:'Река Малая Алматинка', l:[[43.2150,76.9900],[43.2330,76.9790],[43.2450,76.9690],[43.2580,76.9560],[43.2740,76.9350]]},
  {n:'Бульвар Аль-Фараби', l:[[43.2220,76.9120],[43.2150,76.9290],[43.2060,76.9330],[43.1990,76.9350]]},
  {n:'Проспект Абая и Достык', l:[[43.2220,76.9120],[43.2380,76.9250],[43.2400,76.9450],[43.2580,76.9560]]}
];
const SE = [['весна','Весна','#6FA86A'],['лето','Лето','#D9822B'],['осень','Осень','#A04E1D']];
const SN = {весна:'весна', лето:'лето', осень:'осень'};
const PL = [
  {n:'Крокус', t:'крыша кровати', s:{spring:'март–апрель'}},
  {n:'Медуница', t:'bed', s:{spring:'апр–май'}},
  {n:'Клевер белый', t:'bed', s:{весна:'май', лето:'июнь–авг', осень:'сен'}},
  {n:'Лаванда узколистная', t:'кроватная крыша', s:{summer:'июнь–авг'}},
  {n:'Шалфей дубравный', t:'кроватная крыша', s:{summer:'июнь–июл', осень:'повторно авг–сен'}},
  {n:'Тимьян ползучий', t:'roof', s:{summer:'июнь–июл'}},
  {n:'Эхинацея пурпурная', t:'bed', s:{summer:'июл–авг', осень:'сен'}},
  {n:'Очиток видный', t:'кровать на крыше', s:{summer:'авг', осень:'сен–окт'}},
  {n:'Астра новоанглийская', t:'bed', s:{autumn:'сен–окт'}},
  {n:'Липа мелколистная', t:'дерево', s:{summer:'июнь–июл'}}
];
const TYPE = {кровать:'Клумба', крыша:'Зелёная крыша'};
let pts = [], sel = null, pci = PCI0, shown = PCI0, raf = 0;
const $ = id => document.getElementById(id);
const fmt = m => m < 1000 ? Math.round(m) + ' м' : (m/1000).toFixed(1) + ' км';
const renderMapPoints = drawMap(addPoint);
const PLAN_KEY = 'almaty-bees-plan-v1';

function savePlan() {
  try {
    localStorage.setItem(PLAN_KEY, JSON.stringify(pts.map(({ ll, type }) => ({ ll, type }))));
    $('save-status').textContent = 'План сохранён в этом браузере.';
  } catch {
    $('save-status').textContent = 'Браузер запретил сохранение. План доступен до закрытия страницы.';
  }
}

function restorePlan() {
  try {
    const data = JSON.parse(localStorage.getItem(PLAN_KEY) || '[]');
    Если (!Array.isArray(data)) вернуть;
    const { west, east, south, north } = MAP_BOUNDS;
    pts = data.filter(point => point?.ll && ['bed', 'roof'].includes(point.type) &&
      Number.isFinite(point.ll.lat) && Number.isFinite(point.ll.lng) &&
      point.ll.lat >= south && point.ll.lat <= north && point.ll.lng >= west && point.ll.lng <= east)
      .map(({ ll, type }) => makePoint(ll, type));
    if (pts.length) $('save-status').textContent = 'Сохранённый план восстановлен.';
  } catch {
    $('save-status').textContent = 'Сохранённый план недоступен.';
  }
}

function inPoly(ll, p){
  пусть c = false;
  for (let i = 0, j = p.length-1; i < p.length; j = i++){
    const [a,b] = p[i], [x,y] = p[j];
    if ((b > ll.lng) != (y > ll.lng) && ll.lat < (xa)*(ll.lng-b)/(yb) + a) c = !c;
  }
  return c;
}

function analyze(pt){
  let best = null;
  PARKS.forEach(p => { const d = distance(pt.ll, coords(p.ll)); if (!best || d < best.d) best = {p, d}; });
  пт.парк = лучший.п; pt.e = Math.max(0, best.d - R); pt.inPark = best.d <= R;
  pt.zone = ZONES.find(z => inPoly(pt.ll, zp));
}

function setPCI(v){
  pci = v; cancelAnimationFrame(raf);
  const f = shown, t0 = performance.now();
  (функция step(t){
    const k = Math.min(1, (t - t0)/700);
    показанное = f + (v - f)*k;
    $('pci').textContent = Math.round(shown);
    $('bar').style.width = shown + '%';
    if (k < 1) raf = requestAnimationFrame(step);
  })(t0);
  $('delta').textContent = v > PCI0? '+' + (v - PCI0): 'исходный';
}

function recalc(){
  пусть s = PCI0;
  pts.forEach((p, i) => {
    const k = Math.max(.35, 1 - .05*i);
    const raw = p.inPark ? 1 : Math.max(1, Math.round(((p.zone ? 7 : 3) + 6*Math.max(0, 1 - pe/2500))*k));
    p.gain = Math.max(0, Math.min(raw, 95 - s));
    s += p.gain;
  });
  setPCI(s);
  renderList();
  renderInfo();
  renderMapPoints(pts, sel, select);
}

function makePoint(ll, type) {
  const point = { ll, type };
  analyze(point);
  Точка возврата;
}

function addPoint(ll) {
  const type = document.querySelector('[name=t]:checked').value;
  sel = makePoint(ll, type);
  pts.push(sel);
  recalc();
  savePlan();
}

функция select(point) {
  sel = point;
  recalc();
}

function drop(point) {
  pts = pts.filter(item => item !== point);
  если (sel === point) sel = null;
  recalc();
  savePlan();
}

$('coordinate-form').onsubmit = event => {
  event.preventDefault();
  const form = event.currentTarget;
  addPoint({ lat: form.elements.lat.valueAsNumber, lng: form.elements.lng.valueAsNumber });
};

/* ---------- Подбор растений ---------- */
function recs(p){
  return PL.filter(x => xtincludes(p.type) || (xt === 'tree' && p.type === 'bed' && pe <= 800));
}
function seasons(list){
  return SE.map(([k, l, c]) => {
    const a = list.filter(x => xs[k]);
    return `<div class="se" style="--c:${c}"><h4>${l}</h4>${a.length ? a.map(x => `<div class="pl"><b>${xn}</b><span>${xs[k]}</span></div>`).join('') : '<div class="pl"><span>Цветующих видов нет</span></div>'}</div>`;
  }).join('');
}
const ZoneText = p => p.inPark? 'Внутризеленой зоны парка': p.zone ? 'Красная зона:' + p.zone.n : 'Обычная застройка';

function renderInfo(){
  const el = $('info');
  если (!sel){
    el.innerHTML = '<div class="card"><h3>Подбор растений</h3><p class="empty">Поставьте точку на карте или выберите уже поставленную: здесь создается список медоносных растений по сезонам цветения.</p></div>';
    return;
  }
  const p = sel, i = pts.indexOf(p) + 1;
  const why = (p.type === 'roof'
    ? «На крыше тонкий субстрат сильно нагревается, поэтому выбраны засухоустойчивые неприхотливые виды».
    : «Клумба назначает растения с разными сроками цветения.»)
    + (p.zone ? 'В красной зоне это дает кормовые площадки между парками.' : '')
    + 'Сроки цветения и ухода зависят от места и погоды.';
  $('info').innerHTML = `
   <div class="ihead"><h2>Точка ${i}: ${TYPE[p.type].toLowerCase()}</h2><p>${zoneText(p)}</p></div>
   <div class="stats"><div><b>+${p.gain</b>к индексу PCI</div><div><b>${p.inPark ? '0 м' : fmt(pe)</b>до парка «${p.park.n}»</div></div>
   ${seasons(recs(p))}
   <p class="note">${why}</p>
   <p><a target="_blank" rel="noopener" href="https://www.openstreetmap.org/?mlat=${p.ll.lat}&mlon=${p.ll.lng}#map=15/${p.ll.lat}/${p.ll.lng}">Открыть координаты в OpenStreetMap</a></p>
   <button class="btn Ghost" id="del">Удалить точку</button>`;
  $('del').onclick = () => drop(p);
}

function renderList(){
  $('list').innerHTML = pts.length ? '' : '<p class="empty">Пока пусто. Нажмите на карту.</p>';
  pts.forEach((p, i) => {
    const b = document.createElement('button');
    b.className = 'item' + (p === sel ? ' on' : '');
    b.innerHTML = `<span>${i+1}. ${TYPE[p.type]}</span><b>+${p.gain}</b>`;
    b.onclick = () => select(p);
    $('list').appendChild(b);
  });
  if (pts.length >= 2) {
    const [first, second] = pts;
    $('list') и порядок добавления.</p></details>`);
  }
}

function openReport(){
  const m = $('modal');
  если (!pts.length){
    m.innerHTML = '<h2>Отчёт пока пуст</h2><p class="meta">Поставьте хотя бы одну точку на карте, затем сформируйте отчёт.</p><div class="acts"><button class="btn" id="cl">Закрыть</button></div>';
  } else {
    const used = new Map();
    pts.forEach(p => recs(p).forEach(x => used.set(xn, x)));
    const rows = pts.map((p, i) => `<tr><td>${i+1}</td><td>${TYPE[p.type]}</td><td>${p.ll.lat.toFixed(5)}, ${p.ll.lng.toFixed(5)}</td><td>${zoneText(p)}</td><td>${p.park.n}, ${p.inPark ? 'внутри' : fmt(pe)}</td><td>+${p.gain}</td></tr>`).join('');
    const plants = [...used.values()].map(x => `<tr><td>${xn}</td><td>${Object.entries(xs).map(([k, v]) => SN[k] + ' (' + v + ')').join(', ')}</td></tr>`).join('');
    m.innerHTML = `<h2>План точечного озеленения: Алматы</h2>
     <p class="meta">Данные: ${new Date().toLocaleDateString('ru-RU')}. Точек: ${pts.length}. Учебная модель. Границы зон, радиусы парковок и условные веса.</p>
     <div class="pcirow"><span>PCI был ${PCI0}, стал</span><b>${pci}/100</b><em>+${pci - PCI0}</em></div>
     <h3>Точки</h3>
     <table><tr><th>№</th><th>Тип</th><th>Координаты</th><th>Зона</th><th>Ближайший парк</th><th>PCI</th></tr>${rows}</table>
     <h3>Медоносные растения для посадки</h3>
     <table><tr><th>Растение</th><th>Цветение</th></tr>${plants}</table>
     <div class="acts"><button class="btn" id="pr">Печать или PDF</button><button class="btn Ghost" id="cl">Закрыть</button></div>`;
    $('pr').onclick = () => window.print();
  }
  $('cl').onclick = closeReport;
  $('ov').hidden = false;
}

const closeReport = () => { $('ov').hidden = true; };
$('rep').onclick = openReport;
$('ov').onclick = e => { if (e.target.id === 'ov') closeReport(); };
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeReport(); });
$('clr').onclick = () => {
  pts = [];
  sel = null;
  recalc();
  savePlan();
};

$('example').onclick = () => {
  if (pts.length && !window.confirm('Заменить текущий план двумя точками из каждого?')) return;
  pts = [
    makePoint({ lat: 43.248, lng: 76.910 }, 'кровать'),
    makePoint({ lat: 43.221, lng: 76.913 }, 'крыша')
  ];
  sel = pts[0];
  recalc();
  savePlan();
};
restorePlan();
recalc();
