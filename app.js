const R = 700, PCI0 = 42;
const PARKS = [
  {n:'Ботанический сад', ll:[43.21937,76.91606]},
  {n:'Парк Первого Президента', ll:[43.18690,76.88700]},
  {n:'Центральный парк', ll:[43.26163,76.96929]},
  {n:'Роща Баума', ll:[43.30862,76.94994]},
  {n:'Терренкур', ll:[43.23000,76.95000]}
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
const SE = [['spring','Весна','#6FA86A'],['summer','Лето','#D9822B'],['autumn','Осень','#A04E1D']];
const SN = {spring:'весна', summer:'лето', autumn:'осень'};
const PL = [
  {n:'Крокус', t:'bed roof', s:{spring:'март–апр'}},
  {n:'Медуница', t:'bed', s:{spring:'апр–май'}},
  {n:'Клевер белый', t:'bed', s:{spring:'май', summer:'июн–авг', autumn:'сен'}},
  {n:'Лаванда узколистная', t:'bed roof', s:{summer:'июн–авг'}},
  {n:'Шалфей дубравный', t:'bed roof', s:{summer:'июн–июл', autumn:'повторно авг–сен'}},
  {n:'Тимьян ползучий', t:'roof', s:{summer:'июн–июл'}},
  {n:'Эхинацея пурпурная', t:'bed', s:{summer:'июл–авг', autumn:'сен'}},
  {n:'Очиток видный', t:'roof bed', s:{summer:'авг', autumn:'сен–окт'}},
  {n:'Астра новоанглийская', t:'bed', s:{autumn:'сен–окт'}},
  {n:'Липа мелколистная', t:'tree', s:{summer:'июн–июл'}}
];
const TYPE = {bed:'Клумба', roof:'Зелёная крыша'};

let pts = [], sel = null, pci = PCI0, shown = PCI0, raf = 0;
let manualPlan = null, demoPhase = '';
const DEMO_ROUTE = [
  [43.223, 76.858], [43.226, 76.873], [43.229, 76.886],
  [43.228, 76.900], [43.229, 76.914], [43.232, 76.930],
  [43.237, 76.946], [43.245, 76.953], [43.253, 76.961],
  [43.264, 76.952], [43.273, 76.945], [43.283, 76.953]
];
const $ = id => document.getElementById(id);
const fmt = m => m < 1000 ? Math.round(m) + ' м' : (m/1000).toFixed(1) + ' км';
const renderMapPoints = drawMap(addPoint);
const PLAN_KEY = 'almaty-bees-plan-v1';

function savePlan() {
  if (manualPlan) return;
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
    if (!Array.isArray(data)) return;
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
  let c = false;
  for (let i = 0, j = p.length-1; i < p.length; j = i++){
    const [a,b] = p[i], [x,y] = p[j];
    if ((b > ll.lng) != (y > ll.lng) && ll.lat < (x-a)*(ll.lng-b)/(y-b) + a) c = !c;
  }
  return c;
}

function analyze(pt){
  let best = null;
  PARKS.forEach(p => { const d = distance(pt.ll, coords(p.ll)); if (!best || d < best.d) best = {p, d}; });
  pt.park = best.p; pt.e = Math.max(0, best.d - R); pt.inPark = best.d <= R;
  pt.zone = ZONES.find(z => inPoly(pt.ll, z.p));
}

function setPCI(v){
  pci = v; cancelAnimationFrame(raf);
  const f = shown, t0 = performance.now();
  (function step(t){
    const k = Math.min(1, (t - t0)/700);
    shown = f + (v - f)*k;
    $('pci').textContent = Math.round(shown);
    $('bar').style.width = shown + '%';
    if (k < 1) raf = requestAnimationFrame(step);
  })(t0);
  $('delta').textContent = v > PCI0 ? '+' + (v - PCI0) : 'исходный';
}

function recalc(){
  let s = PCI0;
  pts.forEach((p, i) => {
    const neighbors = pts.slice(0, i).filter(other => distance(p.ll, other.ll) <= 600).length;
    const plants = recs(p);
    p.factors = {
      zone: p.zone ? 7 : 3,
      proximity: 6 * Math.max(0, 1 - p.e / 2500),
      seasons: SE.filter(([key]) => plants.some(plant => plant.s[key])).length,
      density: Math.max(0.35, 1 - 0.15 * neighbors)
    };
    const { zone, proximity, seasons, density } = p.factors;
    p.raw = p.inPark ? 1 : Math.max(1, Math.round((zone + proximity + seasons) * density));
    p.gain = Math.max(0, Math.min(p.raw, 95 - s));
    s += p.gain;
  });
  setPCI(s);
  if (manualPlan) {
    const label = demoPhase === 'after' ? 'После' : 'До';
    $('demo-status').textContent = `${label} · ${pts.length} точек · PCI ${PCI0} → ${pci}`;
  }
  renderList();
  renderInfo();
  renderMapPoints(pts, sel, select, demoPhase === 'after' && pts.length === DEMO_ROUTE.length && pts.every((point, index) =>
    point.ll.lat === DEMO_ROUTE[index][0] && point.ll.lng === DEMO_ROUTE[index][1]));
}

function makePoint(ll, type) {
  const point = { ll, type };
  analyze(point);
  return point;
}

function addPoint(ll) {
  const type = document.querySelector('[name=t]:checked').value;
  sel = makePoint(ll, type);
  pts.push(sel);
  recalc();
  savePlan();
}

function select(point) {
  sel = point;
  recalc();
}

function drop(point) {
  pts = pts.filter(item => item !== point);
  if (sel === point) sel = null;
  recalc();
  savePlan();
}

$('coordinate-form').onsubmit = event => {
  event.preventDefault();
  const form = event.currentTarget;
  addPoint({ lat: form.elements.lat.valueAsNumber, lng: form.elements.lng.valueAsNumber });
};

function recs(p){
  return PL.filter(x => x.t.includes(p.type) || (x.t === 'tree' && p.type === 'bed' && p.e <= 800));
}
function seasons(list){
  return SE.map(([k, l, c]) => {
    const a = list.filter(x => x.s[k]);
    return `<div class="se" style="--c:${c}"><h4>${l}</h4>${a.length ? a.map(x => `<div class="pl"><b>${x.n}</b><span>${x.s[k]}</span></div>`).join('') : '<div class="pl"><span>Цветущих видов нет</span></div>'}</div>`;
  }).join('');
}
const zoneText = p => p.inPark ? 'Внутри зелёной зоны парка' : p.zone ? 'Красная зона: ' + p.zone.n : 'Обычная застройка';

function renderInfo(){
  const el = $('info');
  if (!sel){
    el.innerHTML = '<div class="card"><h3>Подбор растений</h3><p class="empty">Поставьте точку на карте или выберите уже поставленную: здесь появится список медоносных растений по сезонам цветения.</p></div>';
    return;
  }
  const p = sel, i = pts.indexOf(p) + 1;
  const why = (p.type === 'roof'
    ? 'На крыше тонкий субстрат сильно прогревается, поэтому выбраны засухоустойчивые неприхотливые виды.'
    : 'Клумба объединяет растения с разными сроками цветения.')
    + (p.zone ? ' В красной зоне это даёт кормовую базу между парками.' : '')
    + ' Сроки цветения и уход зависят от места и погоды.';
  $('info').innerHTML = `
   <div class="ihead"><h2>Точка ${i}: ${TYPE[p.type].toLowerCase()}</h2><p>${zoneText(p)}</p></div>
   <div class="stats"><div><b>+${p.gain}</b>к индексу PCI</div><div><b>${p.inPark ? '0 м' : fmt(p.e)}</b>до парка «${p.park.n}»</div></div>
   <p class="note">${p.inPark ? 'Внутри парка · 1 балл' : `Зона ${p.factors.zone} · близость +${p.factors.proximity.toFixed(1)} · сезонность +${p.factors.seasons} · плотность ×${p.factors.density.toFixed(2)}`}${p.gain < p.raw ? ' · действует потолок PCI' : ''}</p>
   ${seasons(recs(p))}
   <p class="note">${why}</p>
   <p><a target="_blank" rel="noopener" href="https://www.openstreetmap.org/?mlat=${p.ll.lat}&mlon=${p.ll.lng}#map=15/${p.ll.lat}/${p.ll.lng}">Открыть координаты в OpenStreetMap</a></p>
   <button class="btn ghost" id="del">Удалить точку</button>`;
  $('del').onclick = () => drop(p);
}

function renderList(){
  $('list').innerHTML = pts.length ? '' : '<p class="empty">Пока пусто. Кликните по карте.</p>';
  pts.forEach((p, i) => {
    const b = document.createElement('button');
    b.className = 'item' + (p === sel ? ' on' : '');
    b.innerHTML = `<span>${i+1}. ${TYPE[p.type]}</span><b>+${p.gain}</b>`;
    b.onclick = () => select(p);
    $('list').appendChild(b);
  });
  if (pts.length >= 2) {
    const [first, second] = pts;
    $('list').insertAdjacentHTML('beforeend', `<details class="comparison"><summary>Сравнение первых двух точек</summary><p>Точка 1 · ${fmt(first.e)} до парка · +${first.gain}<br>Точка 2 · ${fmt(second.e)} до парка · +${second.gain}</p><p>Вклад зависит от зоны, расстояния, сезонности и уже добавленных соседних точек.</p></details>`);
  }
}

function openReport(){
  const m = $('modal');
  if (!pts.length){
    m.innerHTML = '<h2>Отчёт пока пуст</h2><p class="meta">Поставьте хотя бы одну точку на карте, затем сформируйте отчёт.</p><div class="acts"><button class="btn" id="cl">Закрыть</button></div>';
  } else {
    const used = new Map();
    pts.forEach(p => recs(p).forEach(x => used.set(x.n, x)));
    const rows = pts.map((p, i) => `<tr><td>${i+1}</td><td>${TYPE[p.type]}</td><td>${p.ll.lat.toFixed(5)}, ${p.ll.lng.toFixed(5)}</td><td>${zoneText(p)}</td><td>${p.park.n}, ${p.inPark ? 'внутри' : fmt(p.e)}</td><td>+${p.gain}</td></tr>`).join('');
    const plants = [...used.values()].map(x => `<tr><td>${x.n}</td><td>${Object.entries(x.s).map(([k, v]) => SN[k] + ' (' + v + ')').join(', ')}</td></tr>`).join('');
    const roofs = pts.filter(point => point.type === 'roof').length;
    const coveredSeasons = SE.filter(([key]) => [...used.values()].some(plant => plant.s[key])).map(([, label]) => label);
    m.innerHTML = `<h2>ESG-отчёт по озеленению жилого комплекса</h2>
     <p class="meta">Дата: ${new Date().toLocaleDateString('ru-RU')}. Точек: ${pts.length}. Учебная модель. Границы зон, радиусы парков и веса условные.</p>
     <div class="pcirow"><span>PCI был ${PCI0}, стал</span><b>${pci}/100</b><em>+${pci - PCI0}</em></div>
     <p><strong>E · Экология.</strong> Клумб: ${pts.length - roofs}. Зелёных крыш: ${roofs}. Сезоны цветения: ${coveredSeasons.join(', ')}.</p>
     <p><strong>S · Жители.</strong> Согласовать размещение посадок и доступ к ним с жителями, учесть проходы и зоны отдыха.</p>
     <p><strong>G · Управление.</strong> Назначить ответственного за уход и вести журнал осмотров. Отчёт содержит расчёт учебного сценария и предложения для проектирования.</p>
     <h3>Точки</h3>
     <table><tr><th>№</th><th>Тип</th><th>Координаты</th><th>Зона</th><th>Ближайший парк</th><th>PCI</th></tr>${rows}</table>
     <h3>Медоносные растения для посадки</h3>
     <table><tr><th>Растение</th><th>Цветение</th></tr>${plants}</table>
     <div class="acts"><button class="btn" id="pr">Печать / сохранить PDF</button><button class="btn ghost" id="cl">Закрыть</button></div>`;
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
  if (!manualPlan) manualPlan = { points: pts, selected: sel };
  demoPhase = demoPhase === 'after' ? 'before' : 'after';
  pts = demoPhase === 'after' ? DEMO_ROUTE.map(([lat, lng], index) =>
    makePoint({ lat, lng }, index % 3 === 1 ? 'roof' : 'bed')) : [];
  sel = pts[0] ?? null;
  $('exit-demo').hidden = false;
  $('example').textContent = demoPhase === 'after' ? 'Показать «До»' : 'Показать «После»';
  recalc();
};

$('exit-demo').onclick = () => {
  pts = manualPlan.points;
  sel = manualPlan.selected;
  manualPlan = null;
  demoPhase = '';
  $('exit-demo').hidden = true;
  $('example').textContent = 'Демо-сценарий (До / После)';
  $('demo-status').textContent = 'Готовый маршрут по схеме Алматы · 42 → 95';
  recalc();
};

restorePlan();
recalc();
