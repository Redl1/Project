if (typeof L === 'undefined') {
  document.getElementById('map').innerHTML = '<p style="padding:20px">Не загрузилась библиотека Leaflet. Проверьте интернет и обновите страницу.</p>';
  throw new Error('Leaflet не загружен');
}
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
const map = L.map('map').setView([43.2400,76.9300], 12);
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {maxZoom:19, attribution:'&copy; участники <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'}).addTo(map);
L.control.scale({imperial:false}).addTo(map);

const G = {zones:L.layerGroup(), corr:L.layerGroup(), parks:L.layerGroup(), pts:L.layerGroup()};
ZONES.forEach(z => L.polygon(z.p, {color:'#C0392B', weight:2, fillColor:'#C0392B', fillOpacity:.28}).bindTooltip(z.n, {sticky:true}).addTo(G.zones));
LINES.forEach(x => L.polyline(x.l, {color:'#1F6F43', weight:4, dashArray:'10 8'}).bindTooltip(x.n, {sticky:true}).addTo(G.corr));
PARKS.forEach(p => L.circle(p.ll, {radius:R, color:'#2F7D4F', weight:2, fillColor:'#3E8E5A', fillOpacity:.38})
  .bindTooltip(p.n, {permanent:true, direction:'center', className:'lbl'}).addTo(G.parks));
Object.values(G).forEach(g => g.addTo(map));
document.querySelectorAll('[data-layer]').forEach(c => {
  c.onchange = () => c.checked ? G[c.dataset.layer].addTo(map) : map.removeLayer(G[c.dataset.layer]);
});

let pts = [], sel = null, uid = 0, pci = PCI0, shown = PCI0, raf = 0;
const $ = id => document.getElementById(id);
const fmt = m => m < 1000 ? Math.round(m/10)*10 + ' м' : (m/1000).toFixed(1) + ' км';
const pin = (i, on) => L.divIcon({className:'', html:`<div class="pin${on?' sel':''}">${i}</div>`, iconSize:[30,30], iconAnchor:[15,15]});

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
  PARKS.forEach(p => { const d = map.distance(pt.ll, p.ll); if (!best || d < best.d) best = {p, d}; });
  pt.park = best.p; pt.e = Math.max(0, best.d - R); pt.inPark = best.d <= R;
  pt.zone = ZONES.find(z => inPoly(pt.ll, z.p));
  pt.line.setLatLngs([pt.ll, best.p.ll]);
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
    const k = Math.max(.35, 1 - .05*i);
    const raw = p.inPark ? 1 : Math.max(1, Math.round(((p.zone ? 7 : 3) + 6*Math.max(0, 1 - p.e/2500))*k));
    p.gain = Math.max(0, Math.min(raw, 95 - s));
    s += p.gain;
    p.marker.setIcon(pin(i+1, p === sel));
  });
  setPCI(s); renderList(); renderInfo();
}

function addPoint(ll){
  const pt = {id:++uid, ll, type:document.querySelector('[name=t]:checked').value};
  pt.marker = L.marker(ll, {icon:pin(0)}).addTo(G.pts).on('click', () => select(pt));
  pt.line = L.polyline([], {color:'#D9822B', weight:3, dashArray:'6 6'}).addTo(G.pts);
  analyze(pt); pts.push(pt); sel = pt; recalc();
}
function select(pt){ sel = pt; recalc(); }
function drop(pt){
  G.pts.removeLayer(pt.marker); G.pts.removeLayer(pt.line);
  pts = pts.filter(p => p !== pt); if (sel === pt) sel = null; recalc();
}
map.on('click', e => addPoint(e.latlng));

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
    : 'Виды подобраны так, чтобы цветение шло с марта по октябрь и опылители не оставались без корма.')
    + (p.zone ? ' В красной зоне это даёт кормовую базу между парками.' : '')
    + ' Климат континентальный: жаркое сухое лето и холодная зима, все виды зимостойкие. В первый сезон нужен полив в июле и августе.';
  $('info').innerHTML = `
   <div class="ihead"><h2>Точка ${i}: ${TYPE[p.type].toLowerCase()}</h2><p>${zoneText(p)}</p></div>
   <div class="stats"><div><b>+${p.gain}</b>к индексу PCI</div><div><b>${p.inPark ? '0 м' : fmt(p.e)}</b>до парка «${p.park.n}»</div></div>
   ${seasons(recs(p))}
   <p class="note">${why}</p>
   <button class="btn ghost" id="del">Удалить точку</button>`;
  $('del').onclick = () => drop(p);
}

function renderList(){
  $('list').innerHTML = pts.length ? '' : '<p class="empty">Пока пусто. Кликните по карте.</p>';
  pts.forEach((p, i) => {
    const b = document.createElement('button');
    b.className = 'item' + (p === sel ? ' on' : '');
    b.innerHTML = `<span>${i+1}. ${TYPE[p.type]}</span><b>+${p.gain}</b>`;
    b.onclick = () => { map.panTo(p.ll); select(p); };
    $('list').appendChild(b);
  });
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
    m.innerHTML = `<h2>План точечного озеленения: Алматы</h2>
     <p class="meta">Дата: ${new Date().toLocaleDateString('ru-RU')}. Точек: ${pts.length}. Демонстрационный расчёт.</p>
     <div class="pcirow"><span>PCI был ${PCI0}, стал</span><b>${pci}/100</b><em>+${pci - PCI0}</em></div>
     <h3>Точки</h3>
     <table><tr><th>№</th><th>Тип</th><th>Координаты</th><th>Зона</th><th>Ближайший парк</th><th>PCI</th></tr>${rows}</table>
     <h3>Медоносные растения для посадки</h3>
     <table><tr><th>Растение</th><th>Цветение</th></tr>${plants}</table>
     <div class="acts"><button class="btn" id="pr">Печать или PDF</button><button class="btn ghost" id="cl">Закрыть</button></div>`;
    $('pr').onclick = () => window.print();
  }
  $('cl').onclick = closeReport;
  $('ov').hidden = false;
}
const closeReport = () => { $('ov').hidden = true; };
$('rep').onclick = openReport;
$('ov').onclick = e => { if (e.target.id === 'ov') closeReport(); };
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeReport(); });
$('clr').onclick = () => { [...pts].forEach(drop); };

recalc();

/* При открытии файла двойным кликом (file://) серверы OpenStreetMap могут не отдавать тайлы без Referer */
if (location.protocol === 'file:') {
  $('left').insertAdjacentHTML('afterbegin', '<div class="card"><h3>Карта пустая?</h3><p class="hint" style="margin:0">Страница открыта как файл, и OpenStreetMap может не отдавать тайлы. Запустите в папке проекта <b>python -m http.server 8000</b> и откройте http://localhost:8000 либо выложите сайт на GitHub Pages.</p></div>');
}
