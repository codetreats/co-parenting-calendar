import ICAL from './vendor/ical.min.js';

const main = document.querySelector('main');
const legend = document.querySelector('#legend');
const dialog = document.querySelector('dialog');
const days = new Map();
const today = new Date();
today.setHours(0,0,0,0);
function add(date, count) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()+count);
}
const monday = date => add(date, -(date.getDay()+6)%7);
const first = monday(new Date(today.getFullYear()-1,today.getMonth(),today.getDate()));
const limit = add(monday(new Date(today.getFullYear()+2,today.getMonth(),today.getDate())),7);
function el(parent, tag, text) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  parent.append(node);
  return node;
}
const dateLabel = new Intl.DateTimeFormat('de-DE',{day:'2-digit',month:'2-digit'});
const weeks=[];
for (let week=first; week<limit; week=add(week,7)) {
  const row = el(main,'section');
  const axis = el(row,'aside');
  weeks.push(week);
  row.dataset.weekStart=+week;
  // ISO weeks belong to the year of their Thursday. Week 1 contains January 4.
  const year=add(week,3).getFullYear();
  const number=1+Math.round((week-monday(new Date(year,0,4)))/(7*86400000));
  row.id=year+'-KW'+String(number).padStart(2,'0');
  const label=el(axis,'b',year);
  const link=el(label,'a','KW'+String(number).padStart(2,'0'));
  link.href='#'+row.id;
  link.setAttribute('aria-label','Kalenderwoche '+number+' '+year);
  const scale = el(axis,'div');
  scale.className='track';
  for (const hour of ['00','06','12','18']) el(scale,'small',hour);
  for (let i=0;i<7;i++) {
    const day = add(week,i);
    const cell = el(row,'article');
    if (i>=5) cell.className='weekend';
    if (+day===+today) cell.className='current';
    const label = el(cell,'b',['Mo','Di','Mi','Do','Fr','Sa','So'][i]+' ');
    el(label,'span',dateLabel.format(day));
    const track = el(cell,'div');
    track.className='track';
    days.set(+day,{track,events:[]});
  }
}
const monthButton=document.querySelector('#today');
const monthName=new Intl.DateTimeFormat('de-DE',{month:'long',year:'numeric'});
let focusDate;
function setFocus(date) {
  focusDate=date;
  monthButton.textContent=monthName.format(date);
}
function showWeek(row,date) {
  setFocus(date);
  row.scrollIntoView({block:'start'});
}
function openAnchor() {
  const row=document.getElementById(location.hash.slice(1));
  if (row?.parentElement===main) {
    const start=new Date(+row.dataset.weekStart);
    const date=new Date(history.state?.focusDate);
    showWeek(row,+monday(date)===+start ? date : add(start,3));
  } else {
    showWeek(document.querySelector('.current').parentElement,today);
  }
}
function navigateTo(date) {
  const day=days.get(+date);
  if (!day) return;
  const hash='#'+day.track.closest('section').id;
  // Preserve the intended month when a week spans two months.
  history.pushState({focusDate:+date},'',hash);
  location.reload();
}
monthButton.onclick=()=>navigateTo(today);
for (const [id,delta] of [['back',-1],['next',1]]) {
  document.getElementById(id).onclick=()=>{
    const month=focusDate.getMonth()+delta;
    const year=focusDate.getFullYear();
    const lastDay=new Date(year,month+1,0).getDate();
    const date=new Date(year,month,Math.min(focusDate.getDate(),lastDay));
    navigateTo(date);
  };
}
main.addEventListener('scroll',()=>{
  const height=main.firstChild.getBoundingClientRect().height;
  const index=Math.round(main.scrollTop/height)+1;
  const week=weeks[index];
  if (week && +monday(focusDate)!==+week) setFocus(add(week,3));
});
window.addEventListener('hashchange',openAnchor);
openAnchor();

const coverage=[];
const minutes = d => d.getHours()*60+d.getMinutes();
function split(item, start, end, calendar) {
  if (item.component.getFirstPropertyValue('status')==='CANCELLED') return;
  const from=start.toJSDate(), to=end.toJSDate();
  if (to<=first || from>=limit) return;
  if (to>from) coverage.push({from,to});
  const regular=item.isRecurring() && !item.isRecurrenceException();
  const title=item.summary || calendar.name;
  const format = d => d.toLocaleString('de-DE',start.isDate ?
    {dateStyle:'medium'} : {dateStyle:'medium',timeStyle:'short'});
  const info=calendar.name+' · '+format(from)+' – '+format(start.isDate ? add(to,-1) : to);
  addBlocks(from,to,{title,info,calendar,regular});
}

function markGaps() {
  coverage.sort((x,y)=>x.from-y.from);
  const format = d=>d.toLocaleString('de-DE',{dateStyle:'medium',timeStyle:'short'});
  let coveredUntil;
  for (const {from,to} of coverage) {
    if (coveredUntil && from-coveredUntil>3600000) {
      addBlocks(coveredUntil,from,{
        gap:true,title:'Betreuungslücke',info:format(coveredUntil)+' – '+format(from)
      });
    }
    if (!coveredUntil || to>coveredUntil) coveredUntil=to;
  }
}

function addBlocks(from,to,details) {
  for (let day=from<first ? first : add(from,0); day<to && day<limit; day=add(day,1)) {
    const a=from<=day ? 0 : minutes(from);
    const b=to>=add(day,1) ? 1440 : minutes(to);
    days.get(+day).events.push({a,b:Math.max(a+1,b),...details});
  }
}

function parse(data,calendar) {
  const root=new ICAL.Component(ICAL.parse(data));
  const events=root.getAllSubcomponents('vevent').map(c=>new ICAL.Event(c,{exceptions:[]}));
  const overrides=events.filter(e=>e.isRecurrenceException());
  for (const event of events) {
    if (event.isRecurrenceException() || !event.isRecurring()) {
      split(event,event.startDate,event.endDate,calendar);
      continue;
    }
    const changed=new Set(overrides.filter(e=>e.uid===event.uid)
      .map(e=>+e.recurrenceId.toJSDate()));
    const iterator=event.iterator();
    for (let time; (time=iterator.next()) && time.toJSDate()<limit;) {
      if (changed.has(+time.toJSDate())) continue;
      const end=time.clone();
      end.addDuration(event.duration);
      split(event,time,end,calendar);
    }
  }
}

function showDetails(e) {
  dialog.querySelector('h2').textContent=e.title;
  dialog.querySelector('p').textContent=e.info;
  dialog.showModal();
}

function draw(track,events) {
  events.sort((x,y)=>x.a-y.a || y.b-x.b);
  for (let i=0;i<events.length;) {
    const group=[], ends=[];
    let until=events[i].b;
    while (i<events.length && events[i].a<until) {
      const e=events[i++];
      until=Math.max(until,e.b);
      group.push(e);
    }
    // Keep chronological order within each calendar and reuse its free columns.
    group.sort((x,y)=>x.calendar.order-y.calendar.order);
    let firstColumn=0;
    for (const [index,e] of group.entries()) {
      if (e.calendar!==group[index-1]?.calendar) firstColumn=ends.length;
      let column=firstColumn;
      while (column<ends.length && ends[column]>e.a) column++;
      e.column=column;
      ends[column]=e.b;
    }
    for (const e of group) {
      const button=el(track,'button');
      for (const part of e.title.split(/([,: ])/)) {
        if (!part) continue;
        button.append(part);
        if (/^[,: ]$/.test(part)) button.append(document.createElement('wbr'));
      }
      button.className='event';
      if (e.regular) button.classList.add('regular');
      button.title=e.title+' · '+e.info;
      button.setAttribute('aria-label',button.title);
      Object.assign(button.style,{
        top:e.a/14.4+'%',height:(e.b-e.a)/14.4+'%',
        left:100*e.column/ends.length+'%',width:100/ends.length+'%',
        backgroundColor:e.calendar.color,color:e.calendar.ink
      });
      button.onclick=()=>showDetails(e);
    }
  }
}

function redraw() {
  for (const {track,events} of days.values()) {
    if (!events.length) continue;
    track.replaceChildren();
    for (const e of events) {
      if (!e.gap) continue;
      const warning=el(track,'button','⚠︎');
      warning.className='gap';
      warning.title=e.title+' · '+e.info;
      warning.setAttribute('aria-label',warning.title);
      warning.style.top=e.a/14.4+'%';
      warning.style.height=(e.b-e.a)/14.4+'%';
      warning.onclick=()=>showDetails(e);
    }
    draw(track,events.filter(event=>event.calendar?.visible));
  }
}

async function request(path) {
  const response=await fetch('proxy.php'+path);
  if (!response.ok) throw Error();
  return response;
}
async function load() {
  const calendars=await (await request('')).json();
  legend.replaceChildren();
  const ctx=document.createElement('canvas').getContext('2d');
  const loaded=await Promise.all(calendars.map(async (calendar,i)=>{
    const label=el(legend,'label');
    const checkbox=el(label,'input');
    checkbox.type='checkbox';
    checkbox.checked=true;
    calendar.order=i;
    calendar.visible=true;
    checkbox.onchange=()=>{
      calendar.visible=checkbox.checked;
      redraw();
    };
    const name=el(label,'span',calendar.name+' …');
    ctx.fillStyle=calendar.color;
    ctx.fillRect(0,0,1,1);
    const [r,g,b]=ctx.getImageData(0,0,1,1).data;
    calendar.ink=.299*r+.587*g+.114*b>145 ? '#102030':'white';
    label.style.setProperty('--color',calendar.color);
    try {
      parse(await (await request('?id='+i)).text(),calendar);
      name.textContent=calendar.name;
      return true;
    } catch {
      name.textContent=calendar.name+' (Laden fehlgeschlagen)';
    }
  }));
  if (loaded.every(Boolean)) markGaps();
  else el(legend,'span','Lückenprüfung nicht verfügbar');
  redraw();
}
load().catch(()=>legend.textContent='Kalenderkonfiguration konnte nicht geladen werden.');
