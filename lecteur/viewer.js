'use strict';
const AWW_ANNUAL_VIEW=(()=>{function windowStats(rows,from,to,columns=[1,2,3]){
 const lower=date=>{let a=0,b=rows.length;while(a<b){const m=(a+b)>>1;if(rows[m][0]<date)a=m+1;else b=m;}return a;};
 const first=from&&to?lower(from):rows.length,last=from&&to?lower(to+'\uffff')-1:-1;
 if(first>last)return {from:null,to:null,performance:columns.map(()=>({stats:{cagr:null,maxDrawdown:null,troughDate:null},mae:null}))};
 const a=rows[first],b=rows[last],years=(Date.parse(b[0])-Date.parse(a[0]))/(365.2425*86400000);
 const performance=columns.map(column=>{
  let peak=a[column],dd=0,troughDate=null,mae=null;
  for(let j=first;j<=last;j++){
   const r=rows[j],value=r[column];peak=Math.max(peak,value);
   const loss=peak>0?100*(value/peak-1):0;
   if(loss<dd){dd=loss;troughDate=r[0];}
   const adverse=column===1?null:r[column+2];
   if(Number.isFinite(adverse)&&(!mae||adverse<mae.percent))mae={percent:adverse,date:r[0]};
  }
  const cagr=years>0&&a[column]>0&&b[column]>=0?100*(Math.pow(b[column]/a[column],1/years)-1):null;
  // New exports carry two public outcome flags, never private signal rules.
  // Legacy six-column exports retain their old reducer until refreshed.
  if(column>1&&a.length>=8&&!rows.slice(first,last+1).some(r=>r[column+4]===1))mae=null;
  return {stats:{from:a[0],to:b[0],cagr,maxDrawdown:dd,troughDate},mae};
 });
 return {from:a[0],to:b[0],performance};
}
/** Display an interval only as far as the visible right endpoint. Completed
 * values use exact execution observations supplied by the private observer;
 * an unfinished / clipped interval reads existing DAILY capital closes.
 * New intervals compare system growth / Nasdaq growth, in percent, including
 * progressive reentry. Legacy exports without metric retain percentage points.
 * No signals, thresholds or fund rules are calculated by this public helper.
 */
function periodValues(period,rows,to){
 if(period.complete&&period.to<=to)return {values:period.values,partial:false};
 let lo=0,hi=rows.length;while(lo<hi){const mid=(lo+hi)>>1;if(rows[mid][0]<=to)lo=mid+1;else hi=mid;}
 const row=rows[lo-1];if(!row||row[0]<period.from)return null;
 const returns=period.bases.map((base,i)=>base>0?100*(row[i+1]/base-1):null);
 return {values:returns.slice(1).map((v,i)=>period.tone==='b'&&i===0?null:v!==null&&returns[0]!==null?(period.metric==='relative'?(returns[0]>-100?100*((1+v/100)/(1+returns[0]/100)-1):null):v-returns[0]):null),partial:true};
}
/** Compact one-line rail above the plot, shared verbatim by PC/public reader.
 * Whole-history / phone views cannot fit every short interval's text. Preserve
 * its coloured tick and reveal that interval on hover/touch, or when zoomed.
 * Prioritise the pointed interval, then red intervals, then available width;
 * never overlap labels or cover the capital curves or right-axis heading.
 */
function drawPeriods(c,m,g,x,indexAt,hoverDay,visible=true){
 m.periodLabels=[];m.periodTicks=[];if(!visible||!m.capitalPeriods?.length)return;
 const from=m.windowPerformance?.from,to=m.windowPerformance?.to;if(!from||!to)return;
 const small=g.w<600,font=(small?'600 10px':'600 11px')+' Segoe UI,Arial,sans-serif';
 c.save();c.font=font;c.textAlign='center';c.textBaseline='middle';
 // This rail is outside the cached plot. Clear it on hover too, without
 // repainting price data or the axis title at top - 11.
 c.clearRect(g.left,0,g.right-g.left,31);
 const signed=v=>Number.isFinite(v)?(v>0?'+':'')+v.toLocaleString('fr-FR',{minimumFractionDigits:1,maximumFractionDigits:1}):'—';
 const candidates=[];
 for(const p of m.capitalPeriods){
  if(p.from>to||p.to<from)continue;
  const left=Math.max(g.left,x(indexAt(p.from))),right=Math.min(g.right,p.complete?x(indexAt(p.to)):g.right);
  if(right<=left)continue;
  const observation=periodValues(p,m.windowData,to);if(!observation)continue;
  // Same inverse fund, but entry dates can now differ. Show the selected
  // system's observed difference; retain both values for audits.
  const suffix=observation.partial?'*':'',lines=['Δ '+signed(observation.values[m.periodSystemIndex??(p.tone==='r'?0:1)])+(p.metric==='relative'?' %':' pt')+suffix];
  const width=Math.max(...lines.map(s=>c.measureText(s).width))+10,center=(left+right)/2,color=p.tone==='r'?'#ad4052':'#246fa9';
  const tick={from:p.from,to:p.to,tone:p.tone,left,right,center,color};m.periodTicks.push(tick);
  c.strokeStyle=color;c.globalAlpha=.55;c.lineWidth=2;c.beginPath();c.moveTo(center,g.top-5);c.lineTo(center,g.top);c.stroke();c.globalAlpha=1;
  candidates.push({...tick,lines,width,partial:observation.partial,values:observation.values,hover:!!hoverDay&&hoverDay>=p.from&&(hoverDay<p.to||!p.complete)});
 }
 candidates.sort((a,b)=>Number(b.hover)-Number(a.hover)||Number(b.tone==='r')-Number(a.tone==='r')||(b.right-b.left)-(a.right-a.left));
 for(const p of candidates){
  const left=Math.max(g.left,Math.min(g.right-p.width,p.center-p.width/2)),right=left+p.width;
  if(right>g.right||m.periodLabels.some(l=>left<l.right+5&&right>l.left-5))continue;
  const center=(left+right)/2,top=7,bottom=20;
  c.fillStyle=p.tone==='r'?'rgba(193,77,91,.06)':'rgba(22,117,197,.06)';c.fillRect(left,top,p.width,bottom-top);
  c.fillStyle=p.color;p.lines.forEach((line,i)=>c.fillText(line,center,top+7+i*13));
  c.strokeStyle=p.color;c.lineWidth=.7;c.globalAlpha=.5;c.beginPath();c.moveTo(center,bottom+2);c.lineTo(p.center,g.top-5);c.stroke();c.globalAlpha=1;
  m.periodLabels.push({...p,left,right,top,bottom});
 }c.restore();
}
/** H4 result, from the true entry base even when entry lies outside the zoom.
 * Final executions are separate from marks: at a reversal the exit-bar close
 * already includes the NEXT position. A clipped/open period reads only marks
 * known by `to`; the full-history final return must not leak into that prefix.
 */
function h4PeriodValues(period,series,to){
 if(to<period.from)return null;
 if(period.complete&&period.to<=to)return {values:period.values,partial:false};
 const values=series.map((s,j)=>{
  const ps=s.points;let lo=0,hi=ps.length;
  while(lo<hi){const mid=(lo+hi)>>1;if(ps[mid].date<=to)lo=mid+1;else hi=mid;}
  const row=ps[lo-1],base=period.bases[j];
  return row&&row.date>=period.from&&base>0?100*(row.v/base-1):null;
 });
 return {values,partial:true};
}
/** Read-only H4 window statistics from existing marked capital and entry bases.
 * No price/trade reconstruction: exits use their already-accounted result,
 * because the exit-bar close may belong to a new position. MAE samples H4
 * closes plus final executions, not unknown intrabar paths. Entry bases survive
 * a clipped window and partial TP. A depleted account cannot start a new MAE.
 */
function h4WindowStats(series,periods,from,to){
 const performance=series.map((s,j)=>{
  const points=s.points.filter(p=>p.date>=from&&p.date<=to&&Number.isFinite(p.v));
  const first=points[0],last=points.at(-1);let peak=first?.v,dd=0,mae=null,ddDate=null,maeDate=null;
  for(const p of points){peak=Math.max(peak,p.v);const v=peak>0?100*(p.v/peak-1):0;if(v<dd){dd=v;ddDate=p.date;}}
  const observe=(v,date)=>{if(Number.isFinite(v)){if(v<(mae??0))maeDate=date;mae=Math.min(mae??0,0,v);}};
  for(const period of periods){
   const base=period.bases[j];if(!(base>0)||period.from>to||period.to<from)continue;
   for(const p of points)if(p.date>=period.from&&(p.date<period.to||!period.complete&&p.date===period.to))observe(100*(p.v/base-1),p.date);
   if(period.complete&&period.to>=from&&period.to<=to)observe(period.values[j],period.to);
  }
  const years=first&&last?(Date.parse(last.date)-Date.parse(first.date))/(365.2425*86400000):0;
  const cagr=years>0&&first.v>0&&last.v>=0?100*(Math.pow(last.v/first.v,1/years)-1):null;
  return {from:first?.date||null,to:last?.date||null,cagr:Number.isFinite(cagr)?cagr:null,maxDrawdown:first?dd:null,mae,ddDate,maeDate};
 });
 return {from:performance[0]?.from||null,to:performance[0]?.to||null,performance};
}
/** Price-axis readout only, shared with the public viewer. `right` is the
 * exclusive viewport endpoint (including fractional pan), not the hover date.
 * The peak is fixed by the model over its full source, never the zoom window.
 * Above that peak a new high would have no drawdown. No trading rule is read. */
/** Hollow extrema at their true curve coordinates. White under-stroke keeps
 * markers legible over intersecting curves; no displaced text or leaders. */
function drawRiskSymbol(c,x,y,kind,color,u=1){
 c.save();c.setLineDash([]);c.beginPath();if(kind==='DD')c.arc(x,y,4*u,0,2*Math.PI);else{c.moveTo(x,y-5*u);c.lineTo(x+5*u,y+4*u);c.lineTo(x-5*u,y+4*u);c.closePath();}c.strokeStyle=color;c.lineWidth=1.5*u;c.stroke();c.restore();
}
function drawRiskLegendLine(c,text,x,y,color,u=1){
 c.save();c.fillStyle=color;c.textAlign='left';c.textBaseline='middle';let xx=x;
 for(const part of text.split(/([○△])/)){
  if(part==='○'||part==='△'){drawRiskSymbol(c,xx+5*u,y,part==='○'?'DD':'MAE',color,u);xx+=12*u;}
  else{c.fillText(part,xx,y);xx+=c.measureText(part).width;}
 }c.restore();
}
function drawEquitySymbols(c,m,g,marks){
 const u=1/(g.uiScale||1),r=4*u;m.equityMarkLayout=[];
 c.save();c.beginPath();c.rect(g.left,g.top,g.right-g.left,g.bottom-g.top);c.clip();
 for(const mark of marks){const {x,y,kind}=mark;if(!Number.isFinite(x+y)||x<g.left-r||x>g.right+r||y<g.top-r||y>g.bottom+r)continue;
  const path=()=>{c.beginPath();if(kind==='DD')c.arc(x,y,r,0,Math.PI*2);else{c.moveTo(x,y-r-1*u);c.lineTo(x+r+1*u,y+r);c.lineTo(x-r-1*u,y+r);c.closePath();}};
  c.setLineDash([]);path();c.strokeStyle='#fff';c.lineWidth=3.5*u;c.stroke();path();c.strokeStyle=mark.color;c.lineWidth=1.5*u;c.stroke();
  m.equityMarkLayout.push({...mark,shape:kind==='DD'?'circle':'triangle',left:x-r-2*u,right:x+r+2*u,top:y-r-2*u,bottom:y+r+2*u,opacity:1});
 }c.restore();
}
function drawH4Extremes(c,m,g,x,y,indexAt){
 const marks=[];for(const [i,p]of (m.h4WindowPerformance?.performance||[]).entries())for(const [kind,date,percent]of [['DD',p.ddDate,p.maxDrawdown],['MAE',p.maeDate,p.mae]]){
  if(!date||!(percent<0))continue;const point=m.series[i].points.find(q=>q.date>=date&&Number.isFinite(q.v));if(!point)continue;
  marks.push({key:m.series[i].key||String(i),kind,date,plotDate:point.date,percent,color:m.series[i].color,x:x(point.idx??point.i??indexAt(point.date)),y:(m.seriesY?.[i]||y)(point.v)});
 }drawEquitySymbols(c,m,g,marks);
}
function cursorPeakAt(points,date){
 if(!points?.length||!date)return null;
 let lo=0,hi=points.length;while(lo<hi){const mid=(lo+hi)>>1;if(points[mid][0]<=date)lo=mid+1;else hi=mid;}
 return lo?points[lo-1][1]:null;
}
function cursorDrawdown(peak,value){
 if(!Number.isFinite(peak)||peak<=0||!Number.isFinite(value)||value<0)return null;
 const percent=100*(value/peak-1),rounded=Math.round(Math.abs(percent)*100)/100;
 return {peak,value,percent,text:(rounded===0?'':percent<0?'−':'+')+rounded.toLocaleString('fr-FR',{minimumFractionDigits:2,maximumFractionDigits:2})+' %'};
}
// Test the line segments actually drawn inside the default bottom-right card.
function capitalTraceOverlaps(box,g,x,{points,y,step,gap,min=-Infinity,max=Infinity,width=1.7}){
 const pad=width/2+1/(g.uiScale||1);
 const left=Math.max(g.left,box.left-pad),right=Math.min(g.right,box.right+pad);
 const top=Math.max(g.top,box.top-pad),bottom=Math.min(g.bottom,box.bottom+pad);
 for(let i=points.length-1;i>0;i--){
  const a=points[i-1],b=points[i],ai=a.idx??a.i,bi=b.idx??b.i;
  if(bi>max)continue;
  if(ai<min)break;
  const ax=x(ai),bx=x(bi);
  if(bx<left)break;
  if(ax>right||!Number.isFinite(a.v)||!Number.isFinite(b.v)||gap&&Date.parse(b.date)-Date.parse(a.date)>gap)continue;
  const ay=y(a.v),by=y(b.v);
  if(!Number.isFinite(ay)||!Number.isFinite(by))continue;
  if(step&&ay>=top&&ay<=bottom)return true;
  if(step&&bx>right)continue;
  if(step||ax===bx){
   if(Math.min(ay,by)<=bottom&&Math.max(ay,by)>=top)return true;
   continue;
  }
  const slope=(by-ay)/(bx-ax),yl=ay+(Math.max(ax,left)-ax)*slope,yr=ay+(Math.min(bx,right)-ax)*slope;
  if(Math.min(yl,yr)<=bottom&&Math.max(yl,yr)>=top)return true;
 }
 return false;
}
function capitalCardPlacement(canvas,g,x,traces,desktopArrowSize){
 const u=1/(g.uiScale||1),nav=canvas?.parentElement?.querySelector?.('.chart-history-overlay');
 const small=canvas?.ownerDocument?.defaultView?.matchMedia?.('(max-width:760px)').matches??g.insetAxes;
 const navBottom=nav?.offsetHeight?nav.offsetTop+nav.offsetHeight:10+(small?40:desktopArrowSize);
 let checked=null,overlap=false;
 return box=>{
  if(!checked||checked.left!==box.left||checked.top!==box.top||checked.right!==box.right||checked.bottom!==box.bottom){
   checked=box;overlap=traces.some(trace=>capitalTraceOverlaps(box,g,x,trace));
  }
  if(!overlap)return box;
  const left=Math.max(g.left,12*u),top=Math.max(g.top,navBottom*u)+6*u;
  return {...box,left,right:left+box.width,top,bottom:top+box.height,placement:'top-left'};
 };
}
/** Compact phone table; read-only formatting of already computed results.
 * Explicit columns avoid repeating CAGR/MDD/MAE on every line. All dimensions
 * are screen pixels, independent of the private canvas' virtual width. */
function compactPerformanceCard(c,g,rows,period){
 const u=1/(g.uiScale||1),pad=6*u,gap=9*u,font=10*u+'px Segoe UI,Arial,sans-serif';
 const number=v=>Number.isFinite(v)?v.toLocaleString('fr-FR',{minimumFractionDigits:1,maximumFractionDigits:1}):'—';
 const unit=(v,suffix)=>Number.isFinite(v)?number(v)+suffix:'—';
 const header=['','CAGR','DD','MAE'],cells=rows.map(r=>[r.label,unit(r.cagr,' %/an'),unit(r.dd,' %'),unit(r.mae,' %')]);
 c.save();c.font=font;const widths=header.map((h,i)=>Math.max(c.measureText(h).width+(i>1?13*u:0),...cells.map(r=>c.measureText(r[i]).width)));
 let width=Math.max(widths.reduce((a,b)=>a+b,0)+gap*3+2*pad,c.measureText(period).width+2*pad);
 width=Math.min(width,g.right-g.left-8*u);c.restore();
 const right=g.right-4*u,bottom=g.bottom-5*u,height=(31+14*rows.length)*u;
 return {compactTable:true,left:right-width,right,top:bottom-height,bottom,width,height,pad,gap,font,u,header,cells,widths,rows,period};
}
function drawCompactPerformanceCard(c,b){
 const {u,pad}=b;c.save();c.fillStyle='rgba(255,255,255,.94)';c.fillRect(b.left,b.top,b.width,b.height);c.strokeStyle='#dbe2ec';c.lineWidth=u;c.strokeRect(b.left,b.top,b.width,b.height);c.textBaseline='middle';c.font=b.font;
 const xs=[b.left+pad];for(let i=1;i<4;i++)xs[i]=xs[i-1]+b.widths[i-1]+b.gap;
 // Light cell rules separate numeric columns without enlarging the inset.
 const tableBottom=b.top+(17+14*b.cells.length)*u;c.strokeStyle='#e1e7ef';c.lineWidth=.6*u;c.beginPath();
 for(let i=1;i<4;i++){const x=xs[i]-b.gap/2;c.moveTo(x,b.top);c.lineTo(x,tableBottom);}
 for(let i=0;i<=b.cells.length;i++){const y=b.top+(17+14*i)*u;c.moveTo(b.left,y);c.lineTo(b.right,y);}c.stroke();
 const paint=(row,y,color)=>{c.fillStyle=color;row.forEach((t,i)=>{c.textAlign=i?'right':'left';c.fillText(t,i?xs[i]+b.widths[i]:xs[i],y,b.widths[i]);});};
 paint(b.header,b.top+10*u,'#52677c');
 for(const i of [2,3])drawRiskSymbol(c,xs[i]+b.widths[i]-c.measureText(b.header[i]).width-8*u,b.top+10*u,i===2?'DD':'MAE','#52677c',u);b.cells.forEach((r,i)=>paint(r,b.top+(24+14*i)*u,b.rows[i].color));
 c.textAlign='right';c.fillStyle='#697b8c';c.font=9*u+'px Segoe UI,Arial,sans-serif';c.fillText(b.period,b.right-pad,b.bottom-7*u,b.width-2*pad);c.restore();
}
function drawH4Card(c,m,g,from,to,{compact=false,publicView=false,firstLabel=null,statsSeries=m.series,periods=m.h4Periods}={}){
 const key=from+'|'+to;
 if(m.h4WindowKey!==key){m.h4WindowPerformance=h4WindowStats(statsSeries,periods,from,to);m.h4WindowKey=key;}
 const result=m.h4WindowPerformance,u=1/(g.uiScale||1),small=g.w/u<600,pad=8*u;
 const fmt=v=>Number.isFinite(v)?v.toLocaleString('fr-FR',{minimumFractionDigits:2,maximumFractionDigits:2}):'—';
 const day=d=>d?d.slice(8,10)+'/'+d.slice(5,7)+'/'+d.slice(0,4):'—';
 const lines=result.performance.map((p,i)=>({color:m.series[i].color,main:'CAGR '+(publicView?'C'+(i+1):i?m.series[i].label.replace(/^Capital /,''):(firstLabel||'Sans levier'))+' : '+fmt(p.cagr)+' %/an',sub:(publicView?'○ MDD':'○ Max Drawdown')+' '+fmt(p.maxDrawdown)+' % · △ MAE '+fmt(p.mae)+' %'}));
 const period='Période : '+day(result.from)+' – '+day(result.to);
 if(small){const rows=result.performance.map((p,i)=>({label:publicView?'C'+(i+1):i?'Lev.':(firstLabel||'×1'),color:m.series[i].color,cagr:p.cagr,dd:p.maxDrawdown,mae:p.mae}));const box=compactPerformanceCard(c,g,rows,day(result.from)+' – '+day(result.to));const b=m.placeCapitalCard?.(box)??box;m.equityCardBounds={...b,lines};drawCompactPerformanceCard(c,b);return;}
 const mainFont=(small?'700 ':'600 ')+(small?10:12)*u+'px Segoe UI,Arial,sans-serif',subFont='500 '+(small?9:10)*u+'px Segoe UI,Arial,sans-serif';
 c.save();let width=0;c.font=mainFont;for(const l of lines)width=Math.max(width,c.measureText(l.main).width);c.font=subFont;for(const l of lines)width=Math.max(width,c.measureText(l.sub).width);width=Math.max(width,c.measureText(period).width);
 const cardRight=g.right-4*u;width=Math.min(width+2*pad,cardRight-g.left-4*u);const height=(24+29*lines.length)*u,cardBottom=g.bottom-5*u;
 const box={left:cardRight-width,right:cardRight,top:cardBottom-height,bottom:cardBottom,width,height,lines,period};
 const {left,right,top,bottom}=m.equityCardBounds=m.placeCapitalCard?.(box)??box;
 c.fillStyle=compact?'rgba(255,255,255,.9)':'rgba(248,250,253,.94)';c.fillRect(left,top,width,height);c.strokeStyle=compact?'rgba(89,113,138,.2)':'#dbe2ec';c.lineWidth=u;c.strokeRect(left,top,width,height);c.textAlign='left';c.textBaseline='middle';
 lines.forEach((l,i)=>{const y=top+(13+29*i)*u;c.fillStyle=l.color;c.font=mainFont;c.fillText(l.main,left+pad,y,width-2*pad);c.font=subFont;drawRiskLegendLine(c,l.sub,left+pad,y+12*u,l.color,u);});
 c.fillStyle='#52677c';c.font=9*u+'px Segoe UI,Arial,sans-serif';c.fillText(period,left+pad,bottom-9*u,width-2*pad);c.restore();
}
// Year-end cards share one row and are painted after the source transitions.
function drawH4AnnualReturns(c,m,g,boundaryX,lastBarX){
 const labels=m.h4AnnualLabels=[];
 if(!m.h4AnnualReturns?.length)return;
 const u=1/(g.uiScale||1),small=g.w/u<600,gap=3*u,line=(small?11:12)*u;
 const top=g.top+4*u,limit=small?Math.min(g.left,2*u):g.left;
 c.save();c.font='600 '+(small?9:10)*u+'px Segoe UI,Arial,sans-serif';c.textBaseline='middle';c.textAlign='right';
 const percent=v=>Number.isFinite(v)?(v>0?'+':'')+v.toLocaleString('fr-FR',{minimumFractionDigits:1,maximumFractionDigits:1})+(small?'%':' %'):'—';
 for(const item of m.h4AnnualReturns){
  const january=item.year+1,last=lastBarX(january),edge=boundaryX(january);
  if(!Number.isFinite(edge)||!Number.isFinite(last)||last<g.left||last>g.right||edge<g.left)continue;
  const boundary=Math.min(edge,g.right),right=boundary-gap;
  const rows=[[String(item.year),'#53687e']];
  if('benchmark' in item)rows.push([percent(item.benchmark),'#647383']);
  rows.push([percent(item.values[0]),'#246baf'],[percent(item.values[1]),'#ae5b16']);
  const padding=(small?2:4)*u;
  const naturalWidth=Math.max(...rows.map(([t])=>c.measureText(t).width))+2*padding;
  // Fit tight neighbouring years horizontally before allowing overlap at deep zoom-out.
  const span=boundary-boundaryX(item.year)-gap;
  const width=Math.min(naturalWidth,right-limit,Math.max(28*u,Number.isFinite(span)?span:naturalWidth));
  // The first visible year has less room at the left edge of a long phone history.
  if(width<(small?14:24)*u)continue;
  const left=right-width,height=rows.length*line+4*u,bottom=top+height;
  if(bottom>g.bottom)continue;
  c.fillStyle='rgba(255,255,255,.96)';c.fillRect(left,top,width,height);
  c.strokeStyle='#cbd6e0';c.lineWidth=.7*u;c.strokeRect(left,top,width,height);
  rows.forEach(([t,color],i)=>{c.fillStyle=color;c.fillText(t,right-padding,top+(i+.5)*line+2*u,width-2*padding);});
  labels.push({...item,left,right,top,bottom,boundary});
 }
 c.restore();
}
/** H4 position returns, valued at both ends of the visible interval. */
function drawH4Periods(c,m,g,x,indexAt,from,to,hoverDay){
 m.h4PeriodLabels=[];m.h4PeriodTicks=[];if(!m.h4Periods?.length||!from||!to)return;
 const u=1/(g.uiScale||1),small=g.w/u<600;
 c.save();c.font='600 '+(small?10:11)*u+'px Segoe UI,Arial,sans-serif';c.textAlign='center';c.textBaseline='middle';
 c.clearRect(g.left,0,g.right-g.left,g.top-3*u);
 const signed=v=>Number.isFinite(v)?(v>0?'+':'')+v.toLocaleString('fr-FR',{minimumFractionDigits:1,maximumFractionDigits:1})+' %':'—';
 const candidates=[];
 for(const p of m.h4Periods){
  if(p.from>to||p.to<from)continue;
  const a=x(indexAt(p.from)),b=x(indexAt(p.to)+(p.complete?0:.5));
  if(b<g.left||a>g.right)continue;
  const left=Math.max(g.left,a),right=Math.min(g.right,b),center=(left+right)/2,observation=h4PeriodValues(p,m.series,to);
  if(!observation)continue;
  const lines=observation.values.map(v=>'Δ '+signed(v)+(observation.partial?'*':'')),colors=m.series.map(s=>s.color);
  const width=Math.max(...lines.map(s=>c.measureText(s).width))+8*u,color=p.tone==='v'?'#13846c':'#c14d5b';
  const tick={from:p.from,to:p.to,left,right,center,color};m.h4PeriodTicks.push(tick);
  c.strokeStyle=color;c.globalAlpha=.55;c.lineWidth=1.5*u;c.beginPath();c.moveTo(center,g.top-4*u);c.lineTo(center,g.top);c.stroke();c.globalAlpha=1;
  // A position opened and closed during one bar still has a selectable return.
  const hover=!!hoverDay&&hoverDay>=p.from&&(hoverDay<p.to||!p.complete||p.from===p.to&&hoverDay===p.from);
  candidates.push({...tick,lines,colors,width,values:observation.values,partial:observation.partial,hover});
 }
 candidates.sort((a,b)=>Number(b.hover)-Number(a.hover)||(b.right-b.left)-(a.right-a.left));
 for(const p of candidates){
  const left=Math.max(g.left,Math.min(g.right-p.width,p.center-p.width/2)),right=left+p.width;
  if(right>g.right||m.h4PeriodLabels.some(l=>left<l.right+4*u&&right>l.left-4*u))continue;
  const center=(left+right)/2,top=5*u,bottom=top+p.lines.length*13*u;
  p.lines.forEach((line,j)=>{c.fillStyle=p.colors[j];c.fillText(line,center,top+(6+j*13)*u);});
  c.strokeStyle=p.color;c.lineWidth=.6*u;c.globalAlpha=.45;c.beginPath();c.moveTo(center,bottom);c.lineTo(p.center,g.top-4*u);c.stroke();
  c.globalAlpha=1;m.h4PeriodLabels.push({...p,left,right,top,bottom});
 }c.restore();
}
/** Endpoint return of the visible capital window (not CAGR or period Δ).
 * Shared PC/public drawing, using their existing series and coordinate maps.
 * Exclude padded offscreen observations; no rebasing, signal or ledger mutation.
 * A zero starting balance has no defined percentage; a zero ending balance
 * from a positive base is -100%. Thin leaders preserve the exact endpoint when
 * nearby labels need separation. No new public data or trading rule is needed. */
function endGainFont(g,u){return (g.w/u<600?10:11)*u+'px Segoe UI,Arial,sans-serif';}
function prepareEndGains(c,g,curves,x,start,end){
 const u=1/(g.uiScale||1),labels=[];
 c.save();c.font=endGainFont(g,u);
 for(const s of curves){
  const valid=p=>(p.idx??p.i)>=start-.5&&(p.idx??p.i)<=end+.5&&Number.isFinite(p.v);
  const first=s.points.find(valid),last=s.points.findLast(valid),base=s.base??first?.v;
  if(!(base>0)||!last)continue;
  const percent=(last.v/base-1)*100,xx=x(last.idx??last.i),yy=s.y(last.v);
  if(!Number.isFinite(percent)||!Number.isFinite(yy)||xx<g.left||xx>g.right||yy<g.top||yy>g.bottom)continue;
  const text=(percent>0?'+':'')+percent.toLocaleString('fr-FR',{maximumFractionDigits:Math.abs(percent)<1000?1:0})+' %',points=s.base>0?100*last.v/s.base:last.v,pointsText=points.toLocaleString('fr-FR',{maximumFractionDigits:1})+' pt',width=Math.max(c.measureText(text).width,c.measureText(pointsText).width)+6*u;
  labels.push({key:s.key,color:s.color,from:first.date,to:last.date,percent,text,points,pointsText,x:xx,y:yy,width});
 }
 c.restore();return labels.sort((a,b)=>a.y-b.y);
}
function placeRaisedEndGain(l,box,g,card,labels,button,u){
 const height=28*u,gap=4*u,minX=g.left+2*u,maxX=g.right-l.width-2*u;
 const minY=g.top+2*u,maxY=g.bottom-height-2*u;
 const preferredTop=Math.min(l.y-12*u,card.top-gap)-height,obstacles=[card,...labels];
 if(button)obstacles.push(button);
 const lefts=[box.left,...obstacles.flatMap(b=>[b.left-l.width-gap,b.right+gap])].map(v=>Math.max(minX,Math.min(maxX,v)));
 const tops=[preferredTop,...obstacles.flatMap(b=>[b.top-height-gap,b.bottom+gap]),minY,maxY].map(v=>Math.max(minY,Math.min(maxY,v)));
 const slots=tops.flatMap(top=>lefts.map(left=>({left,right:left+l.width,top,bottom:top+height})));
 slots.sort((a,b)=>Number(a.top>preferredTop)-Number(b.top>preferredTop)||
  (Math.abs(a.top-preferredTop)+Math.abs(a.left-box.left))-(Math.abs(b.top-preferredTop)+Math.abs(b.left-box.left)));
 return chooseLeaderSlot(slots,b=>b.right<=g.right&&b.bottom<=g.bottom&&!obstacles.some(o=>textBoxesOverlap(b,o,3*u)),
  b=>labelLeader(b,l.x,l.y),labels.flatMap(b=>b.leader?[b.leader]:[]));
}
function drawEndGainArrow(c,l,leader,u){
 const {x1,y1,x2,y2}=leader,angle=Math.atan2(y2-y1,x2-x1),head=5*u;
 c.strokeStyle=l.color;c.globalAlpha=.75;c.lineWidth=.8*u;
 c.beginPath();c.moveTo(x1,y1);c.lineTo(x2,y2);
 c.moveTo(x2-head*Math.cos(angle-.55),y2-head*Math.sin(angle-.55));c.lineTo(x2,y2);
 c.lineTo(x2-head*Math.cos(angle+.55),y2-head*Math.sin(angle+.55));c.stroke();
 c.globalAlpha=1;
}
function drawEndGains(c,m,g,labels){
 m.endGainLabels=[];
 const u=1/(g.uiScale||1),card=m.equityCardBounds;
 c.save();c.font=endGainFont(g,u);c.textBaseline='middle';c.textAlign='right';
 // Keep the original split across the curve unless the statistics card covers it.
 for(const l of labels){
  let right=Math.min(g.right-5*u,l.x-4*u),left=right-l.width;
  const top=Math.max(g.top,l.y-14*u),bottom=Math.min(g.bottom,l.y+14*u);
  while(m.endGainLabels.some(b=>textBoxesOverlap({left,right,top,bottom},b,3*u))&&left-l.width-8*u>=g.left){right=left-8*u;left=right-l.width;}
  left=Math.max(g.left+2*u,left);right=left+l.width;
  const box={left,right,top,bottom},raised=card&&textBoxesOverlap(box,card,u)?placeRaisedEndGain(l,box,g,card,m.endGainLabels,m.latestButtonBounds,u):null;
  const center=raised?(raised.top+raised.bottom)/2:l.y,leader=raised?labelLeader(raised,l.x,l.y):null;
  if(leader)drawEndGainArrow(c,l,leader,u);
  else{c.strokeStyle=l.color;c.globalAlpha=.6;c.lineWidth=.7*u;c.setLineDash([2*u,3*u]);c.beginPath();c.moveTo(left,l.y);c.lineTo(g.right,l.y);c.stroke();c.setLineDash([]);c.globalAlpha=1;}
  c.strokeStyle='rgba(255,255,255,.88)';c.lineWidth=3.5*u;c.fillStyle=l.color;
  const slot=raised||box;
  for(const [text,dy] of [[l.pointsText,-8*u],[l.text,8*u]]){const yy=Math.max(g.top+6*u,Math.min(g.bottom-6*u,center+dy));c.strokeText(text,slot.right,yy);c.fillText(text,slot.right,yy);}
  m.endGainLabels.push({...l,...slot,center,horizontal:!raised,leader});
 }
 c.restore();
}
// Observation coverage is a display-only mask. Never synthesize zero, carry a
// missing weekly histogram into the next week, or feed this mask to an engine.
// The price calendar defines the visible cells; weekends add no daily cells.
// H4 cash context refers to the preceding completed weekday (UTC).
function observationGaps(calendar, groups, weekly=false, h4=false){
 const day=86400000,bucket=d=>{let t=Date.parse(d.slice(0,10)+'T00:00:00Z');if(weekly)t-=((new Date(t).getUTCDay()+6)%7)*day;return t;};
 const known=groups.map(points=>new Set(points.filter(p=>Number.isFinite(p.v)).map(p=>bucket(p.date))));
 const out=[];let gap=null;
 for(const d of calendar){let ref=d;
  if(h4){let t=Date.parse(d.slice(0,10)+'T00:00:00Z')-day;while([0,6].includes(new Date(t).getUTCDay()))t-=day;ref=new Date(t).toISOString();}
  const absent=known.some(set=>!set.has(bucket(ref)));
  if(absent){if(gap)gap.to=d;else{gap={from:d,to:d};out.push(gap);}}else gap=null;
 }return out;
}
function drawObservationGaps(c,m,g,x,index,publicView=false){
 m.missingLayout=[];const u=1/(g.uiScale||1);
 c.save();c.beginPath();c.rect(g.left,g.top,g.right-g.left,g.bottom-g.top);c.clip();
 for(const gap of m.missing||[]){const a=index(gap.from),b=index(gap.to),left=Math.max(g.left,x(a-.5)),right=Math.min(g.right,x(b+.5));if(right<=left)continue;
  c.fillStyle='rgba(123,137,151,.18)';c.fillRect(left,g.top,right-left,g.bottom-g.top);
  c.strokeStyle='rgba(104,119,134,.22)';c.lineWidth=.7*u;c.setLineDash([]);
  c.save();c.beginPath();c.rect(left,g.top,right-left,g.bottom-g.top);c.clip();
  for(let q=left-(g.bottom-g.top);q<right;q+=12*u){c.beginPath();c.moveTo(q,g.bottom);c.lineTo(q+g.bottom-g.top,g.top);c.stroke();}c.restore();
  const label=publicView?'N/D':'Donnée absente';c.font=(g.uiScale<1?'700 '+Math.max(11,10*u):'400 10')+'px Segoe UI,Arial,sans-serif';c.fillStyle='#52677c';c.textAlign='center';c.textBaseline='top';
  if(right-left>c.measureText(label).width+8*u)c.fillText(label,(left+right)/2,g.top+5*u);
  else if(right-left>=10*u)c.fillText('—',(left+right)/2,g.top+5*u);
  m.missingLayout.push({...gap,left,right,top:g.top,bottom:g.bottom});
 }c.restore();
}
// Same S&P framing and snug value tags on PC, browser and phone. Inset phone
// labels stay inside the plot; only the measured digits receive a light box.
// Screen-space connector preference, after every text/curve constraint.
// Proper intersections only: two labels may legitimately share an anchor.
// Bound the search to 32 valid slots so dense histories stay responsive.
function leaderCrossings(line,leaders=[]){
 const turn=(a,b,c)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
 const a={x:line.x1,y:line.y1},b={x:line.x2,y:line.y2};
 return leaders.reduce((n,l)=>{const c={x:l.x1,y:l.y1},d={x:l.x2,y:l.y2};return n+(turn(a,b,c)*turn(a,b,d)<-1e-6&&turn(c,d,a)*turn(c,d,b)<-1e-6?1:0);},0);
}
function labelLeader(box,px,py,radial=false){
 const x=(box.left+box.right)/2,y=(box.top+box.bottom)/2;
 if(!radial)return {x1:x,y1:y<py?box.bottom:box.top,x2:px,y2:py};
 const dx=px-x,dy=py-y,t=1/Math.max(Math.abs(dx)/((box.right-box.left)/2+3),Math.abs(dy)/((box.bottom-box.top)/2+3),1);
 return {x1:x+dx*t,y1:y+dy*t,x2:px,y2:py};
}
function chooseLeaderSlot(slots,fits,connector,leaders=[]){
 let best=null,crossings=Infinity,valid=0;
 for(const box of slots){if(!fits(box))continue;const n=leaderCrossings(connector(box),leaders);if(n<crossings){best=box;crossings=n;}if(n===0||++valid>=32)break;}
 return best;
}
function drawValuationLevels(c,m,g,values){
 const u=1/(g.uiScale||1);m.valuationLabelLayout=[];
 c.save();c.font='700 '+Math.max(g.uiScale<1?11:10,10*u)+'px Segoe UI,Arial,sans-serif';c.textBaseline='middle';c.globalAlpha=1;
 for(const v of values){
  if(!Number.isFinite(v.v)||!Number.isFinite(v.py)||v.py<g.top||v.py>g.bottom)continue;
  const label=v.v.toLocaleString('fr-FR',{maximumFractionDigits:0}),width=Math.ceil(c.measureText(label).width)+4*u,left=g.insetAxes?g.right-width-8*u:g.right+8*u;
  // Exact levels take priority over rounded grid captions (07/11 request).
  // The snug light backing may cover a tick, but never shift the value or add
  // an oblique leader. One implementation serves all three timeframes/readers.
  c.fillStyle='#f7f9fc';c.fillRect(left,v.py-8*u,width,16*u);c.fillStyle=v.color;c.textAlign='left';c.fillText(label,left+2*u,v.py);
  m.valuationLabelLayout.push({key:v.key,value:v.v,text:label,color:v.color,levelY:v.py,left,right:left+width,top:v.py-8*u,bottom:v.py+8*u});
 }c.restore();
}
/** Calendar price return, display only. Cash uses daily observations even in
 * weekly view: a week crossing January must not move the year-end reference.
 * H4 uses its own quoted series. Missing prior-year data is not a zero return. */
function yearToDate(rows){
 const last=rows.at(-1);if(!last||!Number.isFinite(last.close)||last.close<=0)return null;
 const year=last.date.slice(0,4),base=rows.findLast(r=>r.date<year+'-01-01'&&Number.isFinite(r.close)&&r.close>0);
 return {year:Number(year),asOf:last.date,percent:base?100*(last.close/base.close-1):null};
}
/** Fixed, small price-chart overlay. It describes the latest loaded year,
 * independently of panning, hover and the capital's zoom-relative return. */
// Display graduations only. Nice linear steps preserve a labelled zero; a
// semi-logarithmic axis selects rounded levels in value space, never rounded
// pixel positions. Neither the domain nor the financial observations change.
// Stable toolbar slots, different calendar spans only in H4. No bar-count
// approximation: month subtraction clamps the day at the end of the month.
// Device distinction only for the entry preset: resizing a PC window must not
// turn its requested three-month H4 entry into the phone's one-month entry.
function phoneDevice(){return typeof navigator!=='undefined'&&/iPhone|iPod|Android.*Mobile/i.test(navigator.userAgent||'');}
function periodOption(value,h4,phone=phoneDevice()){
 if(value==='composite')return {key:value,label:'NDX │→',from:'1971-02-05',title:'Depuis le lancement du Nasdaq Composite, le 5 février 1971'};
 const explicit=/^months:(\d+)$/.exec(String(value));
 const months=explicit?Number(explicit[1]):!h4&&phone?({'1':6,'5':12,'10':36}[value]):h4?{ytd:1,'1':3,'3':6,'5':12,'10':24}[value]:null;
 return months?{key:'months:'+months,label:({12:'1 an',24:'2 ans',36:'3 ans'}[months]||(phone?months+'m':months+' mois')),months}:{key:String(value),label:value==='all'?'Tout':value==='ytd'?'YTD':value==='1'?'1 an':value+' ans'};
}
// Timeframe entry defaults belong to the display only, not engine settings.
function entryPeriod(previous,next,phone=phoneDevice()){
 if(previous===next)return null;
 if(next==='h4')return phone?'ytd':1;
 if(phone)return next==='daily'?'months:6':'months:36';
 return previous==='h4'?(next==='daily'?5:10):null;
}
function monthsBefore(day,months){
 const d=new Date(day.slice(0,10)+'T12:00:00Z'),n=d.getUTCDate();d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()-months);
 const last=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).getUTCDate();d.setUTCDate(Math.min(n,last));return d.toISOString().slice(0,10);
}
function roundTicks(lo,hi,count=5,log=false,anchors=[]){
 if(!Number.isFinite(lo)||!Number.isFinite(hi)||!(hi>lo))return [];
 let values=[];
 if(log&&lo>0&&hi/lo>8){
  const a=Math.log(lo),b=Math.log(hi),candidates=[];
  for(let e=Math.floor(Math.log10(lo));e<=Math.ceil(Math.log10(hi));e++)for(const n of [1,2,5]){const v=n*10**e;if(v>=lo&&v<=hi)candidates.push(v);}
  for(let i=0;i<count;i++){const t=a+(b-a)*i/(count-1),v=candidates.reduce((best,v)=>best===null||Math.abs(Math.log(v)-t)<Math.abs(Math.log(best)-t)?v:best,null);if(v!==null)values.push(v);}
 }else{
  const raw=(hi-lo)/Math.max(1,count-1),power=10**Math.floor(Math.log10(raw)),step=[1,2,2.5,5,10].map(n=>n*power).reduce((best,v)=>Math.abs(Math.log(v/raw))<Math.abs(Math.log(best/raw))?v:best,power);
  for(let i=Math.ceil(lo/step-1e-10);i<=Math.floor(hi/step+1e-10);i++)values.push(Number((i*step).toPrecision(12)));
 }
 for(const v of anchors)if(v>=lo&&v<=hi)values.push(v);
 return [...new Set(values)].sort((a,b)=>a-b);
}
function textBoxesOverlap(a,b,gap=3){return a.left<b.right+gap&&a.right>b.left-gap&&a.top<b.bottom+gap&&a.bottom>b.top-gap;}
// Remember the physical footprint of inset tick labels before placing DD,
// YTD, endpoint returns or cards. Prices and symbols may pass through ticks.
// Base caption is reserved before annotations and repainted last so curves,
// hover guides and performance labels cannot obscure it. An off-screen H4
// base is explicitly indicated by an arrow instead of inventing a grid level.
function equityBaseLabel(c,m,g,lineY,paintOnly=false){
 const u=1/(g.uiScale||1);
 if(!paintOnly){
  if(!Number.isFinite(lineY)){m.equityBaseLabelBounds=null;return;}
  const text='100',left=g.left+8*u,top=Math.max(g.top+2*u,Math.min(g.bottom-16*u,lineY-17*u));
  c.save();c.font=10*u+'px Segoe UI,Arial,sans-serif';const width=c.measureText(text).width+6*u;c.restore();
  m.equityBaseLabelBounds={left,right:left+width,top,bottom:top+16*u,width,height:16*u,text,lineY,plain:true};
  return; // reserve only: paint once after all curves and hover layers
 }
 const b=m.equityBaseLabelBounds;if(!b)return;
 c.save();c.font=10*u+'px Segoe UI,Arial,sans-serif';c.textAlign='left';c.textBaseline='middle';
 c.strokeStyle='rgba(255,255,255,.86)';c.lineWidth=4*u;c.strokeText('100',b.left,b.top+8*u);c.fillStyle='#52677c';c.fillText('100',b.left,b.top+8*u);c.restore();
}
function axisText(c,m,g,text,x,y,align,extra={}){
 c.save();c.textAlign=align;c.textBaseline='alphabetic';
 const width=c.measureText(text).width,u=1/(g.uiScale||1),left=align==='right'?x-width:align==='center'?x-width/2:x;
 const box={left,right:left+width,top:y-11*u,bottom:y+3*u,...extra};
 c.fillText(text,x,y);c.restore();(m.axisTextBoxes||(m.axisTextBoxes=[])).push(box);return box;
}
// The photo control is fixed at top:10/right:12, 30x30 CSS pixels. Reserve
// its footprint (+8px gap) in canvas coordinates, including private UI scaling.
// Keep this consistent with .chart-share in the private/public stylesheets.
function chartActionRight(g,top,bottom,right=g.right){
 const u=1/(g.uiScale||1);
 return top<44*u&&bottom>6*u?Math.min(right,g.w-50*u):right;
}
function drawYtd(c,m,g,measureOnly=false){
 m.ytdLayout=null;if(m.kind!=='price'||!m.ytd)return;
 const p=m.ytd.percent,label='YTD '+(Number.isFinite(p)?(p>=0?'+':'')+p.toLocaleString('fr-FR',{minimumFractionDigits:2,maximumFractionDigits:2})+' %':'—');
 const u=1/(g.uiScale||1);c.save();c.font='400 '+(g.insetAxes?9:10)*u+'px Segoe UI,Arial,sans-serif';
 const w=c.measureText(label).width+8*u,h=16*u,top=g.top+5*u;let right=chartActionRight(g,top,top+h,g.right-6*u);
 if(g.insetAxes)for(const b of (m.axisTextBoxes||[]).slice().sort((a,b)=>b.right-a.right))if(textBoxesOverlap({left:right-w,right,top,bottom:top+h},b,4*u))right=Math.min(right,b.left-5*u);
 if(!measureOnly){c.fillStyle='rgba(255,255,255,.72)';c.fillRect(right-w,top,w,h);c.fillStyle='#5b6f82';c.textAlign='right';c.textBaseline='middle';c.fillText(label,right-4*u,top+h/2);}c.restore();
 m.ytdLayout={label,percent:p,left:right-w,right,top,bottom:top+h};
}
/** Viewport-only LQQ alignment; raw accounts and episode statistics stay intact.
 * Reanchor only the episode already underway at the leftmost LVR2 observation.
 * Later episodes keep their original BUY anchor. Explicit spans distinguish a
 * missing quote from a position exit; 50 -> 100% never starts a new span.
 * Return raw-coordinate values so curve, axis extent, hover and collision
 * geometry all use exactly the same projection before the shared LVR2 /100.
 */
function referenceWindow(reference,sys2,from){
 if(!reference)return null;
 const span=reference.spans?.find(([a,b])=>a<from&&from<=b);
 if(!span)return reference;
 const values=new Map(sys2.map(p=>[p.date,p.v]));
 const anchor=reference.points.find(p=>p.date>=from&&p.date<=span[1]&&p.v>0&&values.get(p.date)>0);
 if(!anchor)return reference;
 const factor=values.get(anchor.date)/anchor.v;
 return {...reference,points:reference.points.map(p=>p.date>=span[0]&&p.date<=span[1]&&p.v>0?{...p,v:p.v*factor}:p)};
}
/** Other real ETF overlays use the same projection as LQQ, on their parent
 * strategy's axis. Cache only geometry; never mutate the source account. */
function prepareReferences(m){
 for(const r of m.references||[]){const source=m.series[r.axis].points,from=m.equityBases[r.axis]?.date;
  if(r.cache?.from!==from||r.cache?.source!==source){const projected=referenceWindow(r,source,from);r.window={points:projected.points,color:r.color};r.cache={from,source};}
 }
}
function activeReferences(m,hidden){return (m.references||[]).filter(r=>!hidden.has(r.toggle)&&!hidden.has(r.parent));}
/** Already computed observations only. Use LVR2's exact axis and rebasing,
 * and break the path at every missing/flat/short point. No extra capital stats. */
function drawReference(c,m,g,x,y,start,end,traces){
 m.lqqDrawn=[];if(!m.lqq||typeof y!=='function')return;
 const points=(m.lqqWindow||m.lqq).points;
 traces?.push({points,y,min:start-1,max:end+1,width:3});
 c.save();c.beginPath();c.rect(g.left,g.top,g.right-g.left,g.bottom-g.top);c.clip();
 c.strokeStyle=m.lqq.color;c.lineWidth=1.8;c.setLineDash([5,3]);c.beginPath();let previous=null,last=null;
 for(const p of points){const i=p.idx??p.i;
  if(i<start-1||i>end+1||!(p.v>0)){previous=null;continue;}
  const xx=x(i),yy=y(p.v);if(previous)c.lineTo(xx,yy);else c.moveTo(xx,yy);
  previous=p;if(i>=start&&i<=end){last={date:p.date,x:xx,y:yy,value:p.v};m.lqqDrawn.push(last);}
 }c.stroke();c.setLineDash([]);
 if(last){c.fillStyle=m.lqq.color;c.beginPath();c.arc(last.x,last.y,2.5,0,Math.PI*2);c.fill();}
 c.restore();
}
/** H4 presentation only: supplied activated corridors stay crisp at the plot
 * edge. The short horizontal bridge repeats the last observed threshold; it
 * never projects a new trading level into a fictitious future candle. */
function drawH4BamArrow(c,x,wickY){
 const tip=wickY+3;
 c.save();c.setLineDash([]);c.lineWidth=1.7;c.strokeStyle='#d33543';c.lineJoin='round';
 c.beginPath();c.moveTo(x,tip+11);c.lineTo(x,tip);c.moveTo(x-3.5,tip+4);c.lineTo(x,tip);c.lineTo(x+3.5,tip+4);c.stroke();c.restore();
}
function h4LevelColor(color,ready){return ready?(color==='#198561'?'#125d44':'#842e42'):'#65717d';}
// Screen-space H4 aids only: 20 actual bar intervals ending at the last candle,
// never a forecast or an order. Shared by private and public renderers.
function h4TriggerGuide(g,right,py,step,color){
 return {left:Math.max(g.left,right-20*Math.abs(step)),right,y:py,below:color!=='#198561'};
}
function placeH4TriggerCard(g,guide,w,h,blocked,preferred=null){
 if(preferred)return preferred; // Keep annotations attached while dragging.
 const min=g.left+w/2+4,max=g.right-w/2-4;if(min>max)return null;
 const center=Math.max(min,Math.min(max,(guide.left+guide.right)/2));
 const xs=[center,Math.max(min,Math.min(max,guide.right-w/2-12)),Math.max(min,Math.min(max,guide.left+w/2))];
 for(let gap=10;gap<g.bottom-g.top;gap+=6)for(const x of xs){
  const top=guide.below?guide.y+gap:guide.y-gap-h;
  const box={left:x-w/2,right:x+w/2,top,bottom:top+h};
  if(box.top<g.top+3||box.bottom>g.bottom-3||blocked(box))continue;
  return box;
 }
 return null;
}
function drawActivatedLevels(c,m,g,lines,y,{annotations=true}={}){
 m.activatedLevelLayout=[];
 for(const line of lines){
  const {left,right,lower,upper,level,color,id}=line;
  if(right<g.left||left>g.right||right<=left)continue;
  c.save();c.beginPath();c.rect(g.left,g.top,g.right-g.left,g.bottom-g.top);c.clip();
  c.strokeStyle=color;c.globalAlpha=1;c.lineWidth=1.5;c.setLineDash([7,4]);
  for(const values of [lower,upper]){c.beginPath();c.moveTo(left,y(values[0]));c.lineTo(right,y(values[1]));if(right<=g.right)c.lineTo(g.right,y(values[1]));c.stroke();}c.restore();
  // Keep the visible part of the 20-bar guide during a pan. Its arrow follows
  // the true last candle and clips naturally; only the margin badge requires
  // that candle on screen. Never snap an offscreen trigger to the plot edge.
  if(!annotations)continue; // Keep the corridor, hide trigger leaders/arrows/badges.
  const py=y(level);if(py<g.top||py>g.bottom)continue;
  const guide=h4TriggerGuide(g,right,py,line.barStep||0,color);
  c.save();c.beginPath();c.rect(g.left,g.top,g.right-g.left,g.bottom-g.top);c.clip();
  c.strokeStyle=color;c.fillStyle=color;c.globalAlpha=.85;c.lineWidth=1;c.setLineDash([2,3]);
  c.beginPath();c.moveTo(guide.left,py);c.lineTo(right,py);c.stroke();
  const arrowHeight=2*(line.arrowHeight||11),ax=right-(g.insetAxes?12/(g.uiScale||1):6),ay=py+(guide.below?arrowHeight:-arrowHeight);c.setLineDash([]);c.beginPath();c.moveTo(ax,py);c.lineTo(ax,ay);c.stroke();
  c.beginPath();c.moveTo(ax,ay);c.lineTo(ax-3.5,ay+(guide.below?-4:4));c.lineTo(ax+3.5,ay+(guide.below?-4:4));c.closePath();c.fill();c.restore();
  if(right>g.right+.5)continue;
  c.save();c.globalAlpha=1;c.setLineDash([]);c.font='600 10px Segoe UI,Arial,sans-serif';
  const text=Number(level).toLocaleString('fr-FR',{maximumFractionDigits:0}),w=c.measureText(text).width+10,h=19;
  const inside=g.insetAxes||g.w-g.right<w+4,x=inside?g.right-w:g.right+2;
  // The adapter supplies only the evaluated display tone, never a new rule.
  c.fillStyle=line.levelColor||'#65717d';c.fillRect(x,py-h/2,w,h);c.fillStyle='#fff';c.textAlign='center';c.textBaseline='middle';c.fillText(text,x+w/2,py);
    c.restore();const box={id,level,text,x,y:py-h/2,w,h,edge:g.right,guide,arrowHeight};m.activatedLevelLayout.push(box);
  if(m.annotationRects)m.annotationRects.push(box);
 }
}
return {drawRiskLegendLine,drawEquitySymbols,drawH4Extremes,capitalCardPlacement,compactPerformanceCard,drawCompactPerformanceCard,h4TriggerGuide,placeH4TriggerCard,drawH4BamArrow,drawActivatedLevels,prepareReferences,activeReferences,observationGaps,drawObservationGaps,drawValuationLevels,windowStats,periodValues,drawPeriods,h4PeriodValues,h4WindowStats,drawH4Card,cursorPeakAt,cursorDrawdown,drawH4Periods,drawH4AnnualReturns,prepareEndGains,drawEndGains,yearToDate,drawYtd,referenceWindow,drawReference,roundTicks,axisText,equityBaseLabel,entryPeriod,chartActionRight,textBoxesOverlap,phoneDevice,periodOption,monthsBefore,leaderCrossings,labelLeader,chooseLeaderSlot};})();
/* Historical landmarks, presentation only. Dates are not trading inputs.
 * 1971/1985: index inception; 1926/1930/1938: starts of the proxy segments.
 */
(function(root){'use strict';
const milestones=[
 {date:'1926-01-04',label:'Dow Jones',kind:'proxy'},
 {date:'1930-01-02',label:'SP500',kind:'proxy'},
 {date:'1938-01-03',label:'Techno',kind:'proxy'},
 {date:'1971-02-05',label:'Nasdaq Composite',kind:'inception'},
 {date:'1985-01-31',label:'Nasdaq 100',kind:'inception'}
];
function visible(dates,start,end,points=milestones){
 if(!dates.length)return [];
 // Weekly charts are dated on their last session: keep a segment beginning
 // inside the first displayed week (e.g. 4 January, candle dated 8 January).
 return points.filter(p=>(p.date>=dates[0]||Date.parse(dates[0])-Date.parse(p.date)<=6*86400000)&&p.date<=dates.at(-1)).map(p=>{
  let lo=0,hi=dates.length;while(lo<hi){const mid=(lo+hi)>>1;if(dates[mid]<p.date)lo=mid+1;else hi=mid;}
  return {...p,index:lo};
 }).filter(p=>p.index>=start&&p.index<=end);
}
function drawH4Splice(c,o,rawDate,label,leftLabel=''){
 const timestamp=Date.parse(rawDate);
 if(!Number.isFinite(timestamp)||!o.dates.length)return [];
 const i=o.dates.findIndex(d=>Date.parse(d)===timestamp);
 if(i<1)return [];
 // Mark the seam between sources. Fit or shift the label on narrow plots.
 const xx=o.x(i-.5);
 if(xx<o.left||xx>o.right)return [];
 const yy=o.h4SourceY??(o.top+(o.h4SourceOffset??29));
 c.save();c.strokeStyle='#50677d';c.fillStyle='#50677d';c.lineWidth=1;
 c.setLineDash([3,4]);c.beginPath();c.moveTo(xx,o.top+2);
 c.lineTo(xx,Number.isFinite(o.bottom)?o.bottom:yy+9);c.stroke();c.setLineDash([]);
 c.textAlign='left';c.textBaseline='bottom';c.font='bold 10px Arial,sans-serif';
 const width=Math.max(20,c.measureText(label).width+8);
 const tip=Math.min(xx+Math.max(43,width),o.right-2);
 const inline=tip-xx>=width;
 const arrowStart=inline||!leftLabel?xx:Math.min(xx,tip-17);
 const textLeft=Math.max(o.left,Math.min(xx+2,o.right-width));
 if(leftLabel){
  const leftWidth=c.measureText(leftLabel).width+8;
  const leftEdge=Math.min(xx-4,textLeft-5)-leftWidth;
  if(leftEdge>=o.left){
   c.fillStyle='#ffffffe0';c.fillRect(leftEdge,yy-14,leftWidth,13);
   c.fillStyle='#50677d';c.fillText(leftLabel,leftEdge+4,yy-2);
  }
 }
 if(tip-arrowStart>16){
  c.fillStyle='#ffffffe0';c.fillRect(textLeft,yy-14,width,13);
  c.fillStyle='#50677d';c.fillText(label,textLeft+3,yy-2);
  c.beginPath();c.moveTo(arrowStart,yy);c.lineTo(tip,yy);c.lineTo(tip-4,yy-3);
  c.moveTo(tip,yy);c.lineTo(tip-4,yy+3);c.stroke();
 }
 c.restore();return [{date:o.dates[i],label,kind:'splice',index:i,x:xx,y:yy,...(leftLabel?{leftLabel}:{})}];
}
function draw(c,o){
 if(o.index!=='ndx')return [];
 if(o.timeframe==='h4'){
  const source=o.h4SourceName||'CFD';
  return [...drawH4Splice(c,o,o.h4NqSplice,source+' reconstitué','Futures NQ'),...drawH4Splice(c,o,o.h4Splice,source)];
 }
 const out=[];let occupied=-Infinity,row=0;
 c.save();c.font='10px Arial,sans-serif';c.textAlign='left';c.textBaseline='bottom';c.setLineDash([]);
 for(const p of visible(o.dates,o.start,o.end)){
  const xx=o.x(p.index),w=c.measureText(p.label).width+12;
  if(xx<occupied)row=(row+1)%3;else row=0;
  const belowPager=xx-o.left<110?24:0;
  const yy=o.top+52+belowPager+row*24,len=Math.min(Math.max(40,w),o.right-xx-2);
  if(len<10)continue;
  c.fillStyle='#ffffffe0';c.fillRect(xx+2,yy-15,w,13);
  c.fillStyle='#50677d';c.strokeStyle='#50677d';c.lineWidth=1;
  c.fillText(p.label,xx+5,yy-3);c.beginPath();c.moveTo(xx,yy-5);c.lineTo(xx,yy+5);
  c.moveTo(xx,yy);c.lineTo(xx+len,yy);c.lineTo(xx+len-4,yy-3);c.moveTo(xx+len,yy);c.lineTo(xx+len-4,yy+3);c.stroke();
  occupied=xx+w+8;out.push({...p,x:xx,y:yy,w});
 }
 // Private LVR2 exceptions, supplied only when they are actual book fills.
 for(const p of visible(o.dates,o.start,o.end,o.closeExecutions||[])){
  const xx=o.x(p.index),yy=o.bottom-12;
  if(xx<o.left||xx>o.right||!Number.isFinite(yy))continue;
  c.textAlign='center';c.font='bold 11px Arial,sans-serif';
  c.fillStyle='#fffffff0';c.fillRect(xx-5,yy-10,10,12);
  c.fillStyle='#845269';c.fillText('†',xx,yy+1);
  c.strokeStyle='#845269';c.beginPath();c.moveTo(xx,yy+2);c.lineTo(xx,o.bottom-2);c.stroke();
  out.push({...p,label:'†',kind:'close-execution',x:xx,y:yy});
 }
 c.restore();return out;
}
function drawLevelTick(c,g,tail,py,dotted=true,cards=[]){
 const u=1/(g.uiScale||1);
 if(!Number.isFinite(py)||tail<g.left||tail>g.right+2*u||py<g.top||py>g.bottom)return false;
 let end=g.right-6*u;
 const length=(dotted?18:11)*u;
 for(const box of cards.slice().sort((a,b)=>b.x-a.x)){
  if(py>=box.y-2*u&&py<=box.y+box.h+2*u&&end>=box.x&&end-length<=box.x+box.w)end=box.x-4*u;
 }
 c.save();c.beginPath();c.moveTo(Math.max(g.left,end-length),py);c.lineTo(end,py);
 if(dotted){c.strokeStyle='rgba(255,255,255,.9)';c.lineWidth=4*u;c.setLineDash([]);c.stroke();}
 c.strokeStyle='#536b85';c.lineWidth=2*u;c.setLineDash(dotted?[2*u,2*u]:[]);c.stroke();c.restore();
 return true;
}
// The risk ribbon is presentation only. Both readers supply the class at
// each displayed close, never a later/current snapshot for an older date.
const riskNames={LOW:'Faible',MEDIUM:'Modéré',HIGH:'Élevé',MAXIMAL:'Maximal'};
function riskCss(style){return `
.ri{margin:1px 0 10px;font-size:13px;font-variant-numeric:tabular-nums}
.ri button{display:flex;align-items:center;flex-wrap:wrap;gap:4px 9px;width:100%;padding:5px 0;min-height:44px;background:transparent;color:var(--ink);border:0;text-align:left;font-size:inherit}
.ri b,.ri strong{display:inline-flex;align-items:center;gap:5px}
.ri b svg{color:var(--green)}.ri strong{padding:4px 8px;border-radius:6px;white-space:nowrap;font-size:12px}
.ri time{margin-left:auto;color:var(--sub);font-size:12px}
.ri svg.riBand{display:block;width:100%;height:13px;overflow:visible}
.riScale{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px;margin:12px 0 18px;font-size:13px}
.riScale span{padding:10px;border-radius:7px;line-height:1.55}.riScale b{display:block}
`+Object.keys(riskNames).map(k=>`.riScale .ri-${k}{background:${style(k).fill};color:${style(k).ink}}`).join('')}
function riskView({items,style,format,info}){
 const last=items.length-1,segments=[];
 for(let i=0;i<items.length;i++){
  const label=items[i][1],prev=segments.at(-1);
  if(prev&&prev.label===label)prev.to=i;
  else segments.push({from:i,to:i,label});
 }
 const name=k=>riskNames[k]||'Indisponible';
 const markup='<section class="ri"><button type="button" data-a="risk" aria-haspopup="dialog"><b>Risk Index '+info+'</b><strong></strong><time></time></button><svg class="riBand" aria-hidden="true"></svg></section>';
 function mount(block,left,right,width){
  const badge=block.querySelector('strong'),date=block.querySelector('time'),band=block.querySelector('.riBand');
  const x=i=>last>0?left+(right-left)*Math.min(last,Math.max(0,i))/last:(left+right)/2;
  band.setAttribute('viewBox','0 0 '+width+' 13');
  band.setAttribute('preserveAspectRatio','none');
  band.innerHTML=segments.map(({from,to,label})=>{
   const a=last?x(from-.5):left,b=last?x(to+.5):right;
   return '<rect x="'+a+'" y="2" width="'+(b-a)+'" height="9" fill="'+style(label).fill+'"/>';
  }).join('')+'<path d="M0 0V13" stroke="#132f40" stroke-width="2.5"/>';
  const marker=band.lastElementChild;
  function show(i){
   const [day,label]=items[i],tone=style(label);
   badge.textContent=label?name(label)+' · '+label:name(label);
   badge.style.backgroundColor=tone.fill;badge.style.color=tone.ink;
   date.dateTime=day;date.textContent=format(day);
   marker.setAttribute('transform','translate('+x(i)+' 0)');
   return '<div>Risk Index<strong>'+name(label)+'</strong></div>';
  }
  show(last);
  return show;
 }
 return {markup,mount};
}
function riskGuide(){
 return '<p>Le Risk Index donne un repère sur le risque de marché. Il décrit le contexte du Nasdaq, même si vous regardez un autre indice. Il ne mesure ni la perte attendue ni le risque propre à votre levier.</p><div class="riScale">'+
 Object.entries(riskNames).map(([label,name])=>{
  return '<span class="ri-'+label+'"><b>'+name+'</b>'+label+'</span>';
 }).join('')+'</div><p>Le ruban se lit de gauche à droite. Sa couleur indique le niveau à chaque date. Le gris indique une donnée manquante. Touchez la courbe ou utilisez les flèches du clavier pour relire une date.</p><p>Un niveau faible reste compatible avec une forte baisse. Le Risk Index ne déclenche aucun achat ni aucune vente.</p>';
}
const api={riskView,riskGuide,riskCss,milestones,visible,draw,drawLevelTick};root.AWW_HISTORY_MARKERS=api;if(typeof module!=='undefined')module.exports=api;
})(typeof window!=='undefined'?window:globalThis);

// Public shortcut: no notice below Capital, unlike the fully documented PC.
// Its top cannot always reach the sticky header before the page ends. Compare
// against the reachable scroll destination, not an unreachable viewport edge.
(()=>{
 if(typeof document==='undefined'||!document.body)return;
 function mount(){
  const charts=document.getElementById('charts');if(!charts)return;
  const nav=document.createElement('nav'),button=document.createElement('button');
  nav.id='chart-shortcuts';nav.setAttribute('aria-label','Accès rapide aux graphiques');
  button.id='chart-return';button.type='button';nav.append(button);document.body.append(nav);
  let target=null,frame=0;
  const desktop=matchMedia('(min-width:761px)');
  const offset=()=>Math.max(0,document.querySelector(desktop.matches?'.site-controls':'#mobile-navigation')?.getBoundingClientRect().bottom||0)+12;
  const destination=element=>{
   const end=Math.max(0,document.documentElement.scrollHeight-innerHeight);
   // On mobile the blue header scrolls away above .quick. Its current bottom
   // is not a stable offset: the first tap used to stop short of Capital.
   // Capital is the last panel: target page end, also used by update() below.
   if(!desktop.matches&&element===charts.querySelector('[data-panel="equity"]'))return end;
   return Math.min(end,Math.max(0,scrollY+element.getBoundingClientRect().top-offset()));
  };
  function update(){
   frame=0;
   // Index/timeframe changes replace the panels: always resolve current nodes.
   const price=charts.querySelector('.panel.price'),capital=charts.querySelector('[data-panel="equity"]');
   if(!price||!capital){target=null;nav.hidden=true;return;}
   const atCapital=scrollY>=destination(capital)-24;
   target=atCapital?price:capital;nav.hidden=false;
   const index=document.getElementById('index')?.selectedOptions[0]?.textContent||'Cours';
   const label=atCapital?(index==='Nasdaq 100'?'Nasdaq':index):'Capital';
   button.textContent=(atCapital?'↑ ':'↓ ')+label;
   button.title='Aller à · '+label;button.setAttribute('aria-label',button.title);
  }
  const schedule=()=>{if(!frame)frame=requestAnimationFrame(update);};
  addEventListener('scroll',schedule,{passive:true});addEventListener('resize',schedule);
  new MutationObserver(schedule).observe(charts,{childList:true});
  button.addEventListener('click',()=>{if(target)scrollTo({top:destination(target),behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});});
  update();
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});else mount();
})();
// End public shortcut.
// Public gesture help: display-only text, never private rules or model fields.
// One delegated mouse tooltip survives panel replacement; touch remains clear.
(()=>{
 if(!document.body)return; // Calculation-only test DOM.
 function mount(){
  const charts=document.getElementById('charts');if(!charts)return;
  const help=document.createElement('div');help.id='chart-gesture-help';help.hidden=true;
  help.setAttribute('role','tooltip');document.body.append(help);let timer=0;
  const hide=()=>{clearTimeout(timer);help.hidden=true;};
  function queue(event){
   hide();const canvas=event.target.closest?.('canvas[data-chart-help]');
   if(!canvas||event.buttons||event.pointerType==='touch')return;
   const {clientX:x,clientY:y}=event;
   timer=setTimeout(()=>{
    if(!canvas.isConnected)return;
    help.replaceChildren(...canvas.dataset.chartHelp.split('\n').map(text=>{
     const line=document.createElement('div'),colon=text.indexOf(':');
     if(colon<0)line.textContent=text;
     else{const label=document.createElement('strong');label.textContent=text.slice(0,colon+1);line.append(label,document.createTextNode(text.slice(colon+1)));}
     return line;
    }));help.hidden=false;
    help.style.left=Math.max(8,Math.min(x+16,innerWidth-help.offsetWidth-8))+'px';
    help.style.top=Math.max(8,Math.min(y+18,innerHeight-help.offsetHeight-8))+'px';
   },900);
  }
  for(const name of ['pointermove','pointerup'])charts.addEventListener(name,queue,{passive:true});
  for(const name of ['pointerdown','pointerleave','pointercancel','wheel'])charts.addEventListener(name,hide,{passive:true});
  for(const name of ['scroll','resize','blur','keydown'])addEventListener(name,hide,{passive:true});
  new MutationObserver(hide).observe(charts,{childList:true});
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});else mount();
})();
// End public gesture help.
/** Public display-only reader. Its inputs are already-computed curves, labels
 * and drawing geometry. No calls to a financial engine or external data API. */
// Canvas font lists must match viewer.css, including Arial/sans-serif fallback:
// iPhone has no Segoe UI. A single-family font can silently fall back to serif.
(()=>{
const $=id=>document.getElementById(id),N=AWW_VIEW_NAV,compact=()=>innerWidth<=760;
const formats=new Map();
function fmt(value,digits=2){
 if(!Number.isFinite(value))return '—';
 if(!formats.has(digits))formats.set(digits,new Intl.NumberFormat('fr-FR',{maximumFractionDigits:digits}));
 return formats.get(digits).format(value);
}
const date=s=>s?s.slice(8,10)+'/'+s.slice(5,7)+'/'+s.slice(0,4)+(s.length>10?' '+s.slice(11,16)+' UTC':''):'—';
// Month names only in cursor labels; ISO dates and data navigation are unchanged.
const cursorDateFormat=new Intl.DateTimeFormat('fr-FR',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'});
const cursorWeekdayFormat=new Intl.DateTimeFormat('fr-FR',{weekday:'long',timeZone:'UTC'});
const cursorDate=(d,weekday=false)=>{if(!d)return '—';const day=new Date(d.slice(0,10)+'T00:00:00Z'),hour=d.length>10?' '+Number(d.slice(11,13))+'h'+(d.slice(14,16)==='00'?'':d.slice(14,16))+' UTC':'';return (weekday?cursorWeekdayFormat.format(day)+' ':'')+cursorDateFormat.format(day)+hour;};
let h4ShowLabels=true;
function h4LabelsEnabled(m){return !(state.view?.tf==='h4'&&state.view?.index==='ndx'&&m.kind==='price')||h4ShowLabels;}
const state={cashSystem:'sys2',catalog:null,view:null,dates:[],times:[],panels:[],start:0,count:80,hover:null,cursor:null,raf:0,request:0,log:false};
const cache=new Map(),pointers=new Map();
const chunkPattern=/^data\/[a-f0-9]{64}\.json$/;
const decoder=new TextDecoder();
let cachedBytes=0,gesture=null,observer=null;
// Display-only session history: ten actions plus the current view. Store tiny
// geometry snapshots, never panel data, signals or cursor movements. A gesture
// (pan, pinch, axis drag, navigator, wheel burst) commits once on release.
const viewHistory={context:'',items:[],index:-1,interaction:null,timer:null,restoring:false};
function rememberView(){
 if(!state.view||!state.dates.length)return;
 const h=viewHistory,context=[state.view.index,state.view.tf,state.view.calendar].join('|');
 const item={start:state.start,count:state.count,scales:state.panels.filter(m=>m.yZoom&&m.yZoom!==1).map(m=>[m.id,m.yZoom]),preset:state.periodPreset??null};
 item.key=JSON.stringify([item.start,item.count,item.scales]);
 if(h.context!==context){clearTimeout(h.timer);Object.assign(h,{context,items:[item],index:0,interaction:null,timer:null});}
 else if(!h.restoring&&!h.interaction){
  if(h.items[h.index]?.key===item.key)h.items[h.index]=item;
  else{h.items=h.items.slice(0,h.index+1);h.items.push(item);if(h.items.length>11)h.items.shift();h.index=h.items.length-1;}
 }
 $('view-back').disabled=h.index<=0;$('view-forward').disabled=h.index>=h.items.length-1;
}
function beginViewAction(kind){if(viewHistory.interaction===kind)return;endViewAction();rememberView();viewHistory.interaction=kind;}
function endViewAction(){clearTimeout(viewHistory.timer);viewHistory.timer=null;if(viewHistory.interaction){viewHistory.interaction=null;rememberView();}}
function moveViewHistory(direction){
 endViewAction();rememberView();const h=viewHistory,next=h.index+direction;if(next<0||next>=h.items.length)return;
 const item=h.items[next];h.index=next;h.restoring=true;
 try{
  state.start=item.start;state.count=item.count;state.hover=null;state.cursor=null;
  const scales=new Map(item.scales);for(const m of state.panels){m.yZoom=scales.get(m.id)||1;delete m.sliderMarkers;}
  setPeriodPreset(item.preset);sync(true);
 }finally{h.restoring=false;}
}
async function response(url,fresh=false){
 const r=await fetch(url,{cache:fresh?'no-cache':'default'});
 if(!r.ok)throw Error('Fichier indisponible ('+r.status+') : '+url);
 return r;
}
async function json(url){return JSON.parse(await (await response(url,true)).text());}
async function readChunk(url,entry){
 const bytes=await (await response(url)).arrayBuffer();
 const digest=await crypto.subtle.digest('SHA-256',bytes);
 const hex=Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('');
 if(url!=='data/'+hex+'.json')throw Error('Données incomplètes : rechargez la page.');
 const value=JSON.parse(decoder.decode(bytes));
 entry.bytes=bytes.byteLength;
 cachedBytes+=entry.bytes;
 for(const [key,old] of cache){
  if(cache.size<=24&&cachedBytes<=32*1024*1024)break;
  if(!old.bytes||old===entry)continue;
  cachedBytes-=old.bytes;
  cache.delete(key);
 }
 return value;
}
function chunk(url){
 if(!chunkPattern.test(url))throw Error('Chemin de données invalide');
 const cached=cache.get(url);
 if(cached){
  cache.delete(url);cache.set(url,cached);
  return cached.promise;
 }
 const entry={bytes:0};
 cache.set(url,entry);
 entry.promise=readChunk(url,entry).catch(error=>{cache.delete(url);throw error;});
 return entry.promise;
}
let warmedNasdaqH4=false;
function warmNasdaqH4(){
 if(warmedNasdaqH4||document.hidden||state.view?.index!=='ndx'||state.view.tf==='h4')return;
 const connection=navigator.connection;
 if(connection?.saveData||(connection?.effectiveType&&connection.effectiveType!=='4g'))return;
 const v=state.catalog.views.find(item=>item.index==='ndx'&&item.tf==='h4'&&item.scenario==='aww'&&Boolean(item.variant)===$('h4-variant').checked);
 if(!v)return;
 warmedNasdaqH4=true;
 for(const url of [v.calendar,v.panels[0],v.panels.at(-2)])chunk(url).catch(()=>{});
}
// V/R/V+R stay abbreviated. The additional Nasdaq view is explicitly named
// Régime AWW by the user; its financial selection is already computed privately.
function bothDirectionText(){return 'V+R';}
function hasH4Regime(index=$('index').value){return index==='ndx'&&!!state.catalog?.views.some(v=>v.index===index&&v.tf==='h4'&&v.scenario==='aww');}
function h4Directions(index=$('index').value){return [['v','V'],['r','R'],['vr',bothDirectionText()],...(hasH4Regime(index)?[['aww','Régime AWW']]:[])];}
const shortDate=value=>String(value).slice(0,10).split('-').reverse().join('/');
const h4ModelName=variant=>variant?'120 barres ×4/×2':'Cassure ATR ×5';
// Use only whole-year starts with an aggregate through the last settled bar.
// Other zooms keep using the points available in the public chart.
function exactH4Window(stats,from,to){
 return stats?.windows?.find(row=>row.from===from&&to>=row.to&&row.performance?.length===2);
}
function syncDirectionText(){for(const id of ['scenario','chart-direction']){const o=$(id)?.querySelector('option[value="vr"]');if(o)o.textContent=bothDirectionText();}}
function scenarios(){
 const h4=$('unit').value==='h4',old=$('scenario').value,items=h4?h4Directions():[['sys1','LVR1'],['classic','LVR2']];
 $('h4-variant-control').hidden=!(h4&&$('index').value==='ndx'&&state.catalog?.views.some(v=>v.id==='ndx-h4-aww-alt'));
 $('scenario-control').hidden=true;$('scenario').replaceChildren(...items.map(([value,text])=>new Option(text,value)));
 if(h4)$('scenario').value=items.some(x=>x[0]===old)?old:hasH4Regime()?'aww':'vr';
 if(!h4)$('scenario').value=state.cashSystem==='sys2'?'classic':'sys1';
 for(const [id,key] of [['system-1','sys1'],['system-2','sys2']]){const b=$(id);b.disabled=h4;b.classList.toggle('active',state.cashSystem===key);b.setAttribute('aria-pressed',String(state.cashSystem===key));}
}
function setSystem(system){if($('unit').value==='h4')return;state.cashSystem=system;scenarios();return loadView();}
function setStatus(text){$('status').textContent=text;}
function setCalendar(dates){
 if(state.dates===dates)return;
 state.dates=dates;
 state.times=dates.map(Date.parse);
 state.dateIndices=new Map(dates.map((date,i)=>[date,i]));
}
function preparePanel(raw,view,retained){
 const first=state.dates[0].slice(0,10),last=state.dates.at(-1)+'\uffff';
 const point=([date,v])=>({date,v,i:pos(date)});
 const m={...raw,performance:raw.performance?.slice(),yZoom:retained?.scales.get(raw.id)||1,
  references:raw.references?.map(r=>({...r,points:r.points.map(point)})),
  missing:['ad','net','hl','valuation'].includes(raw.id)?AWW_ANNUAL_VIEW.observationGaps(state.dates,
   raw.series.filter(s=>s.axis!=='secondary').map(s=>s.points.map(([date,v])=>({date,v}))),raw.id==='hl',view.tf==='h4'):[],
  series:raw.series.map(s=>{
   const points=s.points.filter(r=>r[0]>=first&&r[0]<=last).map(point);
   return {...s,points,indices:points.map(p=>p.i),dates:points.map(p=>p.date)};
  }),
  candles:raw.candles?.map(([date,open,high,low,close,provisional,boost,estimated])=>(
   {date,open,high,low,close,provisional,boost,estimated:!!estimated,i:pos(date)})),
 };
 if(raw.dynCapital&&!equityView.hidden.has('dyn'))setDynSeries(m,true);
 if(raw.lqq)m.lqq={...raw.lqq,points:raw.lqq.points.map(point)};
 if(raw.capitalPeriods){
  m.capitalPeriods=raw.capitalPeriods[view.scenario==='sys1'?'sys1':'sys2'];
  m.periodSystemIndex=view.scenario==='sys1'?0:1;
 }
 m.candleDates=m.candles?.map(r=>r.date);
 m.candleIndices=m.candles?.map(r=>r.i);
 m.riskRibbonDates=m.riskRibbon?.map(r=>r[0]);
 m.dcaDates=m.dca?.map(r=>r[0]);
 m.drawdownDates=m.drawdownSeries?.map(r=>r[0]);
 if(m.nqRaster)m.nqRaster=m.nqRaster.map(tile=>({...tile,index:pos(tile.from)}));
 return m;
}
async function loadView(initial=false,periodYears=null,followWeekly=false,restored=null){
 endViewAction();
 if(initial&&!state.periodPreset&&AWW_ANNUAL_VIEW.phoneDevice())periodYears=AWW_ANNUAL_VIEW.entryPeriod(null,$('unit').value);
 syncViewButtons();updatePeriodControls();
 const request=++state.request,oldFrom=state.dates[Math.floor(state.start)]?.slice(0,10),oldTo=state.dates[Math.min(state.dates.length-1,Math.ceil(state.start+state.count)-1)]?.slice(0,10);
 // When following the newest prices, keep following them across timeframes:
 // an intraday snapshot can be newer than the last imported cash session. A user
 // inspecting the past keeps the historical window instead.
 const followLatest=state.dates.length>0&&state.start+state.count>=state.dates.length-1e-6;
 if($('unit').value==='h4'&&(initial||followWeekly)&&hasH4Regime())$('scenario').value='aww';
 const variant=!$('h4-variant-control').hidden&&$('h4-variant').checked;
 const v=state.catalog.views.find(v=>v.index===$('index').value&&v.tf===$('unit').value&&v.scenario===$('scenario').value&&Boolean(v.variant)===variant);if(!v)return;
 setStatus('Chargement des résultats précalculés…');$('charts').classList.add('loading');
 try{
  // The export starts with price and ends with exposure and capital.
  // Exposure supplies the shading on the first chart.
  const [priceUrl]=v.panels,positionUrl=v.panels.at(-2);
  const links=v.tf==='h4'?[priceUrl,...v.panels.slice(-2)]:v.panels;
  const [dates,price,position]=await Promise.all([chunk(v.calendar),chunk(priceUrl),chunk(positionUrl)]);
  if(request!==state.request)return;
  if(v.tf==='h4'&&(initial||followWeekly)){
   const regime=price.regimes?.[0]?.position;
   const direction=hasH4Regime(v.index)?'aww':Number.isFinite(regime)?regime>0?'v':regime<0?'r':'vr':v.scenario;
   if(direction!==v.scenario){$('scenario').value=direction;return loadView(initial,periodYears,followWeekly);}
  }
  // H4 creates only its three panels; no hidden DOM/canvases. Existing shared
  // history chunks and daily/weekly views remain compatible with older exports.
  const sameCalendar=state.view?.index===v.index&&state.view?.tf===v.tf&&state.view?.calendar===v.calendar;
  const retained=restored?{scales:new Map(restored.scales)}:sameCalendar?{start:state.start,count:state.count,scales:new Map(state.panels.map(m=>[m.id,m.yZoom||1]))}:null;
  state.view=v;
  const hasNdxPeriod=v.index==='ndx'&&v.tf!=='h4';
  if(state.periodPreset==='composite'&&!hasNdxPeriod)setPeriodPreset();
  const ndx=hasNdxPeriod&&state.periodPreset==='composite';
  if(!ndx&&!AWW_ANNUAL_VIEW.phoneDevice()&&state.periodPreset&&state.periodPreset!=='all'&&!calendarBounds()&&(state.periodPreset.startsWith('months:')!==(v.tf==='h4')))setPeriodPreset();
  setCalendar(dates);
  const firstPanel=preparePanel(price,v,retained),exposure=preparePanel(position,v,retained);
  state.panels=[firstPanel];
  state.exposure=exposure.series[0].points;
  state.hover=null;gesture=null;pointers.clear();
  let range=(sameCalendar&&!restored?retained:null)||(!initial&&oldFrom?N.windowFor(dates,oldFrom,followLatest?v.to.slice(0,10):oldTo):null);if(!range)range=compact()?{start:Math.max(0,dates.length-80),count:Math.min(80,dates.length)}:N.windowFor(dates,(+v.to.slice(0,4)-3)+v.to.slice(4,10),v.to.slice(0,10));
  let bounds=calendarBounds();const ytd=state.periodPreset==='ytd';
  if(bounds){
   // H4 may start decades later than cash. Clamp the requested years to its
   // coverage, or drop a disjoint selection rather than displaying stale years.
   bounds=[String(Math.max(+bounds[0],+dates[0].slice(0,4))),String(Math.min(+bounds[1],+dates.at(-1).slice(0,4)))];
   setPeriodPreset(bounds[0]<=bounds[1]?'calendar:'+bounds.join(':'):null);bounds=calendarBounds();
  }
  if(bounds||ytd){const selected=bounds?N.calendarYears(dates,...bounds):N.sinceYear(dates,dates.at(-1).slice(0,4));if(selected)range=selected;else setPeriodPreset();}
  if(v.tf==='h4'&&(initial||followWeekly)){
   range={start:0,count:dates.length};
   setPeriodPreset('all');
  }else if(ndx||periodYears!==null){
   const option=AWW_ANNUAL_VIEW.periodOption(ndx?'composite':periodYears,v.tf==='h4',compact());
   range=periodWindow(option,v,dates);
   setPeriodPreset(option.key);
  }
  if(restored){
   const savedRange=v.calendar===restored.calendar?{start:restored.start,count:restored.count}:N.windowFor(dates,restored.from,restored.to);
   if(savedRange)range=savedRange;
   setPeriodPreset(restored.preset??null);
  }
  Object.assign(state,N.clamp(range?.start||0,range?.count||dates.length,dates.length,calendarBounds()||state.periodPreset==='ytd'||state.periodPreset==='latest'?1:5));
  $('coverage').textContent=shortDate(v.from)+' → '+shortDate(v.to)+' · '+fmt(v.bars)+' bougies · export du '+shortDate(state.catalog.generatedAt);
  for(const id of ['from','to']){$(id).min=v.from.slice(0,4)+'-01-01';$(id).max=v.to.slice(0,4)+'-12-31';}
  const years=[...new Set(dates.map(d=>d.slice(0,4)))].reverse();
  $('since-year').replaceChildren(new Option('Année',''),...years.map(y=>new Option(y,y)));
  $('end-year').replaceChildren(new Option('Année',''),...years.map(y=>new Option(y,y)));
  updatePeriodControls();createPanels([firstPanel],true);sync(true);
  $('charts').classList.remove('loading');
  setStatus('Chargement des autres graphiques…');
  const otherPanels=Promise.all(links.slice(1).map(url=>url===positionUrl?position:chunk(url)));
  // Allow the price frame to paint before preparing the remaining H4 panels,
  // even when all of their verified data is already cached.
  const priceFrame=v.tf==='h4'&&document.visibilityState==='visible'
   ?new Promise(resolve=>requestAnimationFrame(()=>setTimeout(resolve,0))):null;
  const [rest]=await Promise.all([otherPanels,priceFrame]);
  if(request!==state.request)return;
  const remaining=rest.map(raw=>raw===position?exposure:preparePanel(raw,v,retained));
  state.panels.push(...remaining);
  createPanels(remaining);sync(true);setStatus('');
  if(v.index==='ndx'&&v.tf!=='h4'&&!warmedNasdaqH4&&typeof requestIdleCallback==='function')requestIdleCallback(warmNasdaqH4);
 }catch(e){if(request===state.request)setStatus('Impossible de charger cette vue. '+e.message);}
 finally{if(request===state.request)$('charts').classList.remove('loading');}
}
function textNode(tag,text,cls){const e=document.createElement(tag);e.textContent=text;if(cls)e.className=cls;return e;}
function createPanels(panels,reset=false){
 const charts=$('charts');
 if(reset){
  observer?.disconnect();charts.replaceChildren();
  charts.dataset.timeframe=state.view.tf;
  observer='IntersectionObserver' in window?new IntersectionObserver(entries=>{
   let repaint=false;
   for(const e of entries){
    const panel=state.panels.find(m=>m.canvas===e.target);
    if(panel&&e.isIntersecting!==panel.visible){panel.visible=e.isIntersecting;repaint||=panel.visible;}
   }
   if(repaint)schedule();
  },{rootMargin:'250px'}):null;
 }
 for(const m of panels){
  const article=document.createElement('article');article.className='panel '+(m.kind==='price'?'price':m.performance?'equity-comparison':m.id);if(m.performance){const header=textNode('div','','equity-head');header.append(textNode('h2','Capital'),equityControls(m));article.append(header);}else article.append(textNode('h2',m.title));
  article.dataset.panel=m.id;
  if(m.kind==='price'){m.riskTitle=textNode('span','','price-title-risk');m.ddTitle=textNode('span','','price-title-dd');article.querySelector('h2').append(m.riskTitle,m.ddTitle);}
  if(m.regimes){
   const bar=textNode('div','','h4-chart-tools'),label=textNode('label','','h4-direction-control'),select=document.createElement('select');select.id='chart-direction';select.setAttribute('aria-label','Filtre du graphique');
   label.append(textNode('span','Filtre','h4-direction-caption'));
   for(const [value,text] of h4Directions(state.view.index))select.append(new Option(text,value));select.value=state.view.scenario;select.onchange=()=>{$('scenario').value=select.value;return loadView();};label.append(select);bar.append(label);const choices=textNode('div','','h4-direction-choices');choices.setAttribute('role','radiogroup');choices.setAttribute('aria-label','Filtre');for(const [value,caption] of h4Directions(state.view.index)){const l=textNode('label',''),input=document.createElement('input');input.type='radio';input.name='h4-direction';input.value=value;input.checked=value===state.view.scenario;input.onchange=()=>{if(input.checked){$('scenario').value=value;loadView();}};l.append(input);if(value==='aww'){input.setAttribute('aria-label',caption);l.title=caption;l.append(textNode('span',caption,'h4-regime-full'),textNode('span','AWW','h4-regime-compact'));}else l.append(textNode('span',caption));choices.append(l);}bar.append(choices);
   if(state.view.tf==='h4'&&state.view.index==='ndx'){const l=textNode('label','','h4-label-toggle'),input=document.createElement('input');input.type='checkbox';input.id='h4-show-labels';input.checked=h4ShowLabels;input.setAttribute('aria-label','Afficher les étiquettes et seuils H4');l.title='Afficher les étiquettes et seuils H4';input.onchange=()=>{h4ShowLabels=input.checked;m.sliderMarkers=null;schedule();};l.append(input,textNode('span','ETQ'));bar.append(l);}
   if(m.h4Lines){const key=textNode('div','','h4-line-key');key.setAttribute('aria-label','TL');for(const code of ['EX','AC','PT'])key.append(textNode('span',code,code.toLowerCase()));bar.append(key);}
   const regimes=textNode('div','','h4-regimes');regimes.append(textNode('span','NDX'));
   for(const r of m.regimes){const box=textNode('div','','regime '+(r.position>0?'long':r.position<0?'short':'flat')),text=r.position===null?'—':r.position>0?'V':r.position<0?'R':'B';box.append(textNode('strong',text),textNode('small',date(r.asOf),'h4-wide'));regimes.append(box);}bar.append(regimes);const heading=textNode('div','','h4-heading');if(hasH4Regime(state.view.index))heading.dataset.regimeChoice='true';heading.append(article.querySelector('h2'),bar);article.prepend(heading);
  }
  const metrics=textNode('div','','metrics');m.metrics=metrics;article.append(metrics);
  if(m.id==='equity'&&state.view.index==='ndx'&&state.view.tf==='h4'){
   // The chart card follows the visible window. Fixed periods belong to the separate comparison view.
   const heading=article.querySelector('h2');
   heading.className='h4-capital-title';
   heading.append(textNode('span',h4ModelName(state.view.variant),'h4-model-caption'));
   if(m.nqExactCapitalFrom){
    heading.title='Avant le '+shortDate(m.nqExactCapitalFrom)+', le capital quotidien est arrondi. '+
     (m.stats?.windows?.length?'Les indicateurs sont exacts du début d’une année à la dernière clôture.':'Les indicateurs de la période sont approximatifs.');
    heading.setAttribute('aria-description',heading.title);
   }
  }
  const plot=textNode('div','','chart'),canvas=document.createElement('canvas');canvas.tabIndex=0;canvas.setAttribute('role','img');canvas.setAttribute('aria-label',m.title+' : flèches pour parcourir, + et − pour zoomer');canvas.dataset.panel=m.id;plot.append(canvas);article.append(plot);m.canvas=canvas;
  { // Same return-to-latest overlay on every chart, outside the canvas export.
   const button=textNode('button','','chart-latest');button.type='button';button.id='latest-'+m.id;button.hidden=true;
   button.title='Dernière bougie · même recul · prix ajustés';button.setAttribute('aria-label','Revenir à la dernière bougie et ajuster les prix');
   button.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 4L16 12L4 20Z"/><path d="M18 4H21V20H18Z"/></svg>';
   button.onclick=returnToLatest;plot.append(button);m.latestButton=button;
  }
  {const nav=textNode('div','','navigator');nav.append(textNode('span','Parcourir'));const input=document.createElement('input');input.type='range';input.id=m.kind==='price'?'navigator':'navigator-'+m.id;m.navigator=input;input.setAttribute('aria-label','Parcourir l’historique · '+m.title);input.min=0;input.step=.1;bindNavigator(input);nav.append(input);article.append(nav);}
  charts.append(article);m.article=article;bind(m);
  m.visible=!observer||m.kind==='price';
  observer?.observe(canvas);
 }
}
// Every panel slider mirrors the same window, including after pan, pinch or a view change.
// Only an explicit preset selection is highlighted. Any manual date/zoom/pan
// action clears it, including at the data boundary; repaint/hover do not.
function setPeriodPreset(value=null){
 const preset=value===null?null:String(value);
 if(state.periodPreset===preset)return;
 state.periodPreset=preset;
 updatePeriodControls();
}
function updatePeriodControls(){
 const [since='',end='']=calendarBounds()||[];
 $('since-year').value=since;$('since-year').dataset.active=String(!!since);
 $('end-year').value=end;$('end-year').dataset.active=String(!!end);
 const h4=$('unit').value==='h4',phone=compact();
 document.querySelectorAll('[data-years]').forEach(b=>{
  const option=AWW_ANNUAL_VIEW.periodOption(b.dataset.years,h4,phone),on=option.key===state.periodPreset;
  if(option.from)b.hidden=$('index').value!=='ndx'||h4;
  b.title=option.title||(option.months?'Afficher les '+option.months+' derniers mois':option.label);
  b.textContent=phone&&!h4&&option.months===6?'6 mois':option.label;
  b.setAttribute('aria-label',option.from?option.title:option.key==='ytd'?'Depuis le début de l’année':b.textContent);
  b.classList.toggle('active',on);b.setAttribute('aria-pressed',String(on));
 });
}
// One serializable preset carries both calendar bounds through history and
// timeframe changes. Manual navigation clears it; no financial data is rebuilt.
function calendarBounds(){return state.periodPreset?.match(/^calendar:(\d{4}):(\d{4})$/)?.slice(1)||null;}
function sync(keepPreset=false){
 if(!keepPreset)setPeriodPreset();const bounds=calendarBounds(),ytd=state.periodPreset==='ytd';
 Object.assign(state,N.clamp(state.start,state.count,state.dates.length,bounds||ytd||state.periodPreset==='latest'?1:5));
 $('from').value=bounds?bounds[0]+'-01-01':ytd?state.dates.at(-1).slice(0,4)+'-01-01':state.dates[Math.floor(state.start)]?.slice(0,10)||'';
 $('to').value=bounds?bounds[1]+'-12-31':state.dates[Math.min(state.dates.length-1,Math.ceil(state.start+state.count)-1)]?.slice(0,10)||'';
 for(const m of state.panels){const slider=m.navigator;slider.max=Math.max(0,state.dates.length-state.count);slider.value=state.start;slider.disabled=state.count>=state.dates.length;slider.setAttribute('aria-valuetext',date($('from').value)+' → '+date($('to').value));}
 rememberView();schedule();
}
function schedule(){if(!state.raf)state.raf=requestAnimationFrame(()=>{state.raf=0;for(const m of state.panels){if(m.visible)paint(m);}});}
function zoom(f,anchor=.5){Object.assign(state,N.zoom(state.start,state.count,state.dates.length,f,anchor));state.hover=null;sync();}
function zoomRight(f){endViewAction();Object.assign(state,N.zoomRight(state.start,state.count,state.dates.length,f));state.hover=null;state.cursor=null;sync();}
// Pure navigation: same visible bar count, latest bar at right, automatic prices.
// The internal preset permits a one-bar window and highlights no range button.
function returnToLatest(){
 if(!state.dates.length)return;endViewAction();rememberView();
 for(const m of state.panels){if(m.kind==='price'||m.id==='equity')m.yZoom=1;delete m.sliderMarkers;}
 state.start=state.dates.length-state.count;state.hover=null;state.cursor=null;
 setPeriodPreset('latest');sync(true);
}
function updateLatestButton(m){
 const button=m.latestButton,g=m.geom;if(!button||!g)return;
 button.hidden=!(state.start+state.count<state.dates.length-1e-6||state.panels.some(p=>(p.kind==='price'||p.id==='equity')&&Math.abs((p.yZoom||1)-1)>1e-9));
 const size=compact()?40:32,card=m.id==='equity'&&m.equityCardBounds?.placement!=='top-left'?m.equityCardBounds:null;
 const top=Math.max(g.top+4,(card?.top??g.bottom)-size-6),right=(card?.right??g.right)-4;
 button.style.right=(g.w-(card?.right??g.right)+4)+'px';
 button.style.top=top+'px';
 if(m.id==='equity')m.latestButtonBounds=button.hidden?null:{left:right-size,right,top,bottom:top+size};
}
// Remember an early YTD tap while the first calendar is still loading.
// loadView applies this calendar preset once the actual latest year is known.
function periodWindow(option,view,dates){
 if(option.key==='all')return {start:0,count:dates.length};
 const to=view.to.slice(0,10);
 const from=option.from||(option.months?AWW_ANNUAL_VIEW.monthsBefore(to,option.months):(+to.slice(0,4)-Number(option.key))+to.slice(4));
 return N.windowFor(dates,from,to);
}
function years(value){const option=AWW_ANNUAL_VIEW.periodOption(value,state.view?.tf==='h4',compact());if(value==='ytd'&&!option.months){if(!state.dates.length){setPeriodPreset(value);return;}sinceYear(state.dates.at(-1).slice(0,4),'ytd');return;}endViewAction();const v=state.view;if(!v)return;const range=periodWindow(option,v,state.dates);if(range){
 // Presets also release manual price-axis stretching on desktop and phone.
 for(const m of state.panels)if(m.kind==='price')m.yZoom=1;
 Object.assign(state,range);state.hover=null;state.cursor=null;setPeriodPreset(option.key);sync(true);}}
// Since starts on 1 January, End stops on 31 December. Changing one retains
// the other. A crossed bound moves its counterpart to the same year. Without
// a pair, Since ends in the latest year; End starts in the first visible year.
function calendarYear(side,year){
 endViewAction();if(year===''){setPeriodPreset();return;}
 if(!/^\d{4}$/.test(String(year)))return;
 const bounds=calendarBounds()||[state.dates[Math.floor(state.start)].slice(0,4),state.dates.at(-1).slice(0,4)];
 bounds[side]=String(year);if(bounds[0]>bounds[1])bounds[1-side]=String(year);
 const range=N.calendarYears(state.dates,...bounds);if(!range)return;
 for(const m of state.panels){m.yZoom=1;delete m.sliderMarkers;}
 Object.assign(state,range);state.hover=null;state.cursor=null;setPeriodPreset('calendar:'+bounds.join(':'));sync(true);
}
function sinceYear(year,preset){
 if(preset!=='ytd'){calendarYear(0,year);return;}
 endViewAction();const range=N.sinceYear(state.dates,year);if(!range)return;
 for(const m of state.panels){m.yZoom=1;delete m.sliderMarkers;}
 Object.assign(state,range);state.hover=null;state.cursor=null;setPeriodPreset('ytd');sync(true);
}
function endAtYear(year){calendarYear(1,year);}
const pos=date=>state.dateIndices?.get(date)??N.position(state.times,Date.parse(date));
// Calendar span, independent of bar count or zoom. Clamp month ends rather than
// letting Date roll e.g. 31 October back into July when subtracting four months.
// Precomputed confirmed outcomes only; no trading rule or threshold in this reader.
// Cash decisions belong to the following UTC day on CFD H4, like the native
// dailyPlotIndex. Filter outside the calendar before position() clamps its ends.
const regimePlotDate=d=>state.view.tf==='h4'?new Date(Date.parse(d)+86400000).toISOString():d;
function drawADRegimeMarkers(c,m,g,x,end){
 m.regimeMarkerLayout=[];if(!m.regimeMarkers?.length)return;
 end=state.view.tf==='h4'?new Date(Date.parse(end.slice(0,10))-86400000).toISOString().slice(0,10):end;
 c.save();c.lineWidth=1.5;c.globalAlpha=.8;c.lineCap='round';
 for(const mark of m.regimeMarkers){
  const plotted=regimePlotDate(mark.date),time=Date.parse(plotted);
  if(mark.knownAt>end||time<state.times[0]||time>state.times.at(-1))continue;
  const xx=x(pos(plotted));if(xx<g.left+4||xx>g.right-4)continue;
  const yy=g.top+28,dir=mark.side==='up'?-1:1;
  c.strokeStyle=mark.color;c.beginPath();c.moveTo(xx,yy-dir*6);c.lineTo(xx,yy+dir*6);c.moveTo(xx-3.5,yy+dir*2);c.lineTo(xx,yy+dir*6);c.lineTo(xx+3.5,yy+dir*2);c.stroke();
  m.regimeMarkerLayout.push({...mark,x:xx,y:yy});
 }
 c.restore();
}
function visibleZones(zones,end){const groups=new Map();for(const z of zones||[])if(z.knownAt<=end){const old=groups.get(z.group);if(!old||old.knownAt<=z.knownAt)groups.set(z.group,z);}return [...groups.values()].filter(z=>!z.hidden);}
// Coordinates and codes are supplied by the PC. This renderer only clips and
// styles them: no detection, eligibility/counting, projection or market rule.
// Reusable annotation-only canvas. The edge mask never alters price pixels.
function paintH4Layer(c,m,g,draw){
 if(!document.createElement||!c.canvas)return draw(c);
 const layer=m.h4Layer||(m.h4Layer=document.createElement('canvas')),dpr=Math.min(devicePixelRatio||1,3);
 if(layer.width!==c.canvas.width||layer.height!==c.canvas.height){layer.width=c.canvas.width;layer.height=c.canvas.height;}const pen=layer.getContext('2d');
 if(!pen?.setTransform)return draw(c);
 pen.setTransform(1,0,0,1,0,0);pen.clearRect(0,0,layer.width,layer.height);pen.setTransform(dpr,0,0,dpr,0,0);pen.save();pen.beginPath();pen.rect(g.left,g.top,g.right-g.left,g.bottom-g.top);pen.clip();draw(pen);
 pen.restore(); // Geometry is clipped, never faded at the edges.

 c.drawImage(layer,0,0,layer.width/dpr,layer.height/dpr);
}
function drawH4Lines(c,m,g,x,y,end){
 m.h4LineLayout=[];
 for(const l of m.h4Lines||[]){
  const [u,v]=l.ends,a=pos(u[0]),b=pos(v[0]);
  const fade=1;
  // Intersect the actual corridor, never hide it because the terminal bar is
  // outside the viewport. This is display geometry, not a past-state replay.
  if(b<state.start-1||a>state.start+state.count||x(b)<g.left-42||x(a)>g.right+42)continue;
  if(l.code!=='EX'&&l.knownAt!==state.dates.at(-1))continue;
  const left=Math.max(a,state.start-1),right=Math.min(b,state.start+state.count),value=(i,k)=>u[k]+(v[k]-u[k])*(i-a)/(b-a);
  const executed=l.code==='EX',dash=executed?[]:l.code==='AC'?[7,4]:[2,4],alpha=executed?1:l.code==='AC'?.9:.66;
  c.save();c.strokeStyle=l.color;c.lineWidth=executed?2:l.code==='AC'?1.5:1.15;c.globalAlpha=alpha*fade;c.setLineDash(dash);
  if(executed){c.fillStyle=l.color+'1f';c.beginPath();c.moveTo(x(left),y(value(left,2)));c.lineTo(x(right),y(value(right,2)));c.lineTo(x(right),y(value(right,3)));c.lineTo(x(left),y(value(left,3)));c.closePath();c.fill();}
  for(const k of executed?[1]:l.code==='AC'?[]:[2,3]){c.beginPath();c.moveTo(x(left),y(value(left,k)));c.lineTo(x(right),y(value(right,k)));c.stroke();}
  c.setLineDash([]);c.fillStyle=executed?l.color:'#fff';
  for(const [d,v] of l.dots){const xx=x(pos(d));if(xx<g.left||xx>g.right)continue;c.beginPath();c.arc(xx,y(v),executed?2.4:2.6,0,2*Math.PI);c.fill();if(!executed)c.stroke();}
  c.restore();m.h4LineLayout.push({line:l,dash,alpha,fade,x:x(b),y:y(l.labelAt[1])});
 }
}
function drawH4LineLabels(c,m,g,candles){
 // Inset mobile graduations are text obstacles too: a tiny AC/PT card must
 // remain readable instead of landing on an axis number or the YTD readout.
 const previous=m.h4LabelLayout||[],boxes=[...(m.markerLayout||[]).map(p=>p.box).filter(Boolean),...(m.axisTextBoxes||[]),...(m.ytdLayout?[m.ytdLayout]:[])];m.h4LabelLayout=[];m.h4LabelPaints=[];if(!h4LabelsEnabled(m))return;
 for(const p of m.h4LineLayout||[])if(p.line.code==='AC'&&p.x>=g.left&&p.x<=g.right)boxes.push({left:g.right-68,right:g.right,top:p.y-13,bottom:p.y+13});
 const hits=box=>candles.some(p=>box.left<p.right+8&&box.right>p.left-8&&box.top<p.bottom+8&&box.bottom>p.top-8);
 c.save();c.font='600 10px Segoe UI,Arial,sans-serif';c.textAlign='center';c.textBaseline='middle';
 for(const p of m.h4LineLayout||[]){
  if(p.line.code==='EX')continue; // Existing EX # marker identifies this line.
  const old=previous.find(v=>v.line===p.line),preferred=old?{left:old.left+p.x-old.x,right:old.right+p.x-old.x,top:old.top+p.y-old.y,bottom:old.bottom+p.y-old.y}:null;
  const guide=AWW_ANNUAL_VIEW.h4TriggerGuide(g,p.x,p.y,(g.right-g.left)/state.count,p.line.color);
  const box=p.line.code==='AC'?AWW_ANNUAL_VIEW.placeH4TriggerCard(g,guide,c.measureText(p.line.code).width+10,17,b=>hits(b)||boxes.some(a=>AWW_ANNUAL_VIEW.textBoxesOverlap(a,b,4)),gesture?preferred:null):placeEquityLabel(p.x,p.y,c.measureText(p.line.code).width+10,17,g,boxes,hits,preferred);if(!box)continue;
  boxes.push(box);const xx=(box.left+box.right)/2,yy=(box.top+box.bottom)/2;
  c.strokeStyle=p.line.color;c.lineWidth=1;c.globalAlpha=.65*p.fade;c.setLineDash([3,3]);c.beginPath();if(p.line.code!=='AC'){c.moveTo(xx,yy);c.lineTo(p.x,p.y);c.stroke();}c.setLineDash([]);c.globalAlpha=p.fade;
  m.h4LabelPaints.push(pen=>{pen.save();pen.globalAlpha=p.fade;pen.setLineDash([]);pen.font='600 10px Segoe UI,Arial,sans-serif';pen.textAlign='center';pen.textBaseline='middle';pen.fillStyle='rgba(255,255,255,.82)';pen.fillRect(box.left,box.top,box.right-box.left,box.bottom-box.top);pen.strokeStyle='#d5e0eb';pen.lineWidth=.7;pen.strokeRect(box.left,box.top,box.right-box.left,box.bottom-box.top);pen.fillStyle=p.line.color;pen.fillText(p.line.code,xx,yy);pen.restore();});
  m.h4LabelLayout.push({...p,...box});
 }c.restore();
}
// Historical decoration only. The builder supplies dates and final colours;
// historical completed outcome stays visible while panning; no private rule.
function drawDivergenceFrames(c,m,g,x,end){
 m.divergenceFrameLayout=[];if(m.id!=='ad')return;
 c.save();c.font='bold 10px Segoe UI,Arial,sans-serif';c.textAlign='center';c.setLineDash([]);c.lineWidth=.8;
 const lanes=[[],[]];
 for(const z of visibleZones(m.zones,end)){
  if(!z.framedAt||regimePlotDate(z.framedAt)>end)continue;
  const a=x(pos(z.from)),b=x(pos(z.to));if(b<g.left||a>g.right)continue;
  const outcome=z.outcome||null;
  const label='D−'+(outcome?' · NDX '+fmt(outcome.percent,1)+' %':''),w=c.measureText(label).width+10,cx=Math.max(g.left+w/2+2,Math.min(g.right-w/2-2,(Math.max(g.left,a)+Math.min(g.right,b))/2));
  const lane=lanes.findIndex(items=>items.every(q=>cx+w/2+4<q[0]||cx-w/2-4>q[1]));if(lane<0)continue;
  lanes[lane].push([cx-w/2,cx+w/2]);const yy=g.top+4+lane*18;
  if(outcome){c.fillStyle=outcome.fill;c.fillRect(cx-w/2,yy,w,15);}
  c.fillStyle=outcome?.ink||z.color;c.strokeStyle=z.color;c.strokeRect(cx-w/2,yy,w,15);c.fillText(label,cx,yy+11);
  m.divergenceFrameLayout.push({from:z.from,to:z.to,framedAt:z.framedAt,label,outcome,x:cx-w/2,y:yy,w,h:15});
 }c.restore();
}
function drawDowKey(c,m,g){
 const s=m.series.find(s=>s.key==='dow');if(!s)return;
 c.save();c.font='10px Segoe UI,Arial,sans-serif';c.fillStyle=s.color;c.strokeStyle=s.color;c.lineWidth=1.4;c.setLineDash([]);
 const xx=g.left+7,yy=g.bottom-(compact()?25:9);c.beginPath();c.moveTo(xx,yy-3);c.lineTo(xx+12,yy-3);c.stroke();c.textAlign='left';c.fillText('Dow',xx+16,yy);c.restore();
}
function getSlice(series){const a=Math.max(0,N.lower(series.indices,state.start)-1),b=N.lower(series.indices,state.start+state.count)+1;return series.points.slice(a,b);}
function* primaryValues(series,candles,tiles,price){
 for(const s of series){
  if(s.axis==='secondary'||price&&s.key==='close')continue;
  for(const p of s.visible)yield p.v;
 }
 for(const items of [candles,tiles])for(const point of items){yield point.low;yield point.high;}
}
function scale(values,log,zero){let lo=Infinity,hi=-Infinity;for(const v of values)if(Number.isFinite(v)&&(!log||v>0)){lo=Math.min(lo,v);hi=Math.max(hi,v);}if(lo===Infinity){lo=0;hi=1;log=false;}if(zero&&!log){lo=Math.min(0,lo);hi=Math.max(0,hi);}if(log){lo=Math.log(lo);hi=Math.log(hi);}const margin=(hi-lo)*.10||Math.abs(hi)*.05||1;return {lo:lo-margin,hi:hi+margin,log};}
/** Place a symbol + caption outside nearby candle wicks. This is screen-space
 * layout only: dates, execution prices and financial results never change.
 * Crowded zoomed-out views keep symbols; captions reappear as space permits. */
// Presentation palette only. Classification is computed privately, never here.
function riskIndexStyle(label){
 const palette={LOW:['#e6f1fa','#174c78','#b0c9de'],MEDIUM:['#b9d7ef','#123e62','#689dc3'],'HIGH':['#f4c9cd','#7c2030','#d58b96'],MAXIMAL:['#9f3549','#ffffff','#7c2030']};
 const [fill,ink,border]=palette[label]||['#e4e9ee','#52677c','#c4cdd6'];return {fill,ink,border};
}
function markerLayout(items,candles,bounds,measure,showText){
 const placed=[],overlaps=(a,b)=>a.left<b.right+3&&a.right>b.left-3&&a.top<b.bottom+3&&a.bottom>b.top-3;
 const priority=m=>m.peer?2:m.shape==='arrow'?3:m.shape==='bam'||m.shape==='bam-reference'?1:0;
 for(const item of [...items].sort((a,b)=>Number(!!b.emphasized)-Number(!!a.emphasized)||priority(a.mark)-priority(b.mark)||a.x-b.x)){
  const mark=item.mark,above=mark.side==='down'||mark.side==='neutral'||mark.shape==='exit';
  let candidate=null;
  // Compact captions only. No trading instructions exist in the public data.
  const variants=showText||item.emphasized||item.outcome||mark.risk?[true,...(!mark.labelOnly?[false]:[])]:mark.labelOnly?[]:[false];
  for(const caption of variants){
   const width=caption?Math.max(14,measure(mark.label)+10,item.outcome?measure('Top-bottom '+fmt(item.outcome.percent,1)+' %')+10:0,mark.risk?measure('RI · '+mark.risk)+10:0):12,height=caption?30+(item.outcome?14:0)+(mark.risk?14:0):12;
   if(width>bounds.right-bounds.left-4)continue;
   // A numeric TP caption near the right edge can be trapped between the
   // last candle and an earlier signal. Try adjacent columns before hiding it.
   // The dashed leader stays attached to the original date/level.
   const centers=[...new Set(((item.emphasized||mark.shape==='tp'||mark.risk)&&caption?[item.x,item.x-width-8,item.x+width+8,item.x-2*(width+8),item.x+2*(width+8)]:[item.x]).map(x=>Math.max(bounds.left+width/2+2,Math.min(bounds.right-width/2-2,x))))];
   for(const center of centers){
   const near=candles.filter(r=>r.right>=center-width/2-3&&r.left<=center+width/2+3);
   const high=Math.min(item.y,...near.map(r=>r.top)),low=Math.max(item.y,...near.map(r=>r.bottom));
   for(const sign of [above?-1:1,above?1:-1]){
    for(let lane=0;lane<10;lane++){
     const tip=(sign<0?high-12:low+12)+sign*lane*(height+4);
     const box={left:center-width/2,right:center+width/2,top:sign<0?tip-height:tip,bottom:sign<0?tip:tip+height};
     if(box.top<bounds.top+2||box.bottom>bounds.bottom-2)continue;
     if(placed.some(p=>overlaps(box,p.box))||near.some(r=>overlaps(box,r)))continue;
     candidate={...item,center,tip,sign,caption,box};break;
    }if(candidate)break;
   }if(candidate)break;
   }if(candidate)break;
   // An early-history outcome can sit against the top boundary while a free
   // slot exists beside the candles. Keep its dated leader and use that slot
   // before degrading this information-rich caption to a bare symbol.
   if(!candidate&&caption&&(item.emphasized||item.outcome||mark.risk)){
    for(const center of centers){
     for(let top=bounds.top+2;top+height<=bounds.bottom-2;top+=8){
      const box={left:center-width/2,right:center+width/2,top,bottom:top+height};
      if(placed.some(p=>overlaps(box,p.box))||candles.some(r=>overlaps(box,r)))continue;
      const sign=(box.top+box.bottom)/2<item.y?-1:1,tip=sign<0?box.bottom:box.top;
      candidate={...item,center,tip,sign,caption,box};break;
     }if(candidate)break;
    }
   }if(candidate)break;
  }
  if(candidate)placed.push(candidate);
 }
 return placed;
}
/** Range sliders move every chart. Keep already placed/hidden captions stable
 * relative to their candles until release, instead of re-solving collisions on
 * every input tick. This memory is presentation only and never exported.
 * Known labels may finish crossing the edge; release restores the date cutoff. */
function bindNavigator(input){
 let active=false;
 const begin=()=>{if(active)return;beginViewAction('slider');active=true;const asOf=state.dates[Math.min(state.dates.length-1,Math.floor(state.start+state.count-1))];
  for(const m of state.panels)if(m.kind==='price'){
   const placements=new Map((m.markerItems||[]).map(p=>[p.mark,null]));
   for(const p of m.markerLayout||[])placements.set(p.mark,p);
   m.sliderMarkers={asOf,placements,currentCorrection:m.currentCorrectionLayout};
  }
 };
 const end=()=>{if(!active)return;active=false;for(const m of state.panels)delete m.sliderMarkers;endViewAction();schedule();};
 input.onpointerdown=e=>{if(e.button===0)begin();};
 input.onkeydown=e=>{if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','PageUp','PageDown','Home','End'].includes(e.key))begin();else if(e.key==='Escape')end();};
 input.oninput=()=>{begin();state.start=+input.value;state.hover=null;state.cursor=null;sync();};
 input.onchange=input.onpointerup=input.onpointercancel=input.onlostpointercapture=input.onblur=end;
}
function sliderMarkerLayout(m,items,candles,bounds,measure,showText){
 if(!m.sliderMarkers)return markerLayout(items,candles,bounds,measure,showText);
 const cache=m.sliderMarkers.placements,placed=[];
 for(const item of items){
  if(!cache.has(item.mark))cache.set(item.mark,markerLayout([item],candles,bounds,measure,showText)[0]||null);
  const old=cache.get(item.mark);if(!old)continue;
  const dx=item.x-old.x,dy=item.y-old.y,box={left:old.box.left+dx,right:old.box.right+dx,top:old.box.top+dy,bottom:old.box.bottom+dy};
  // Retain the leader as well as the caption until the whole drawing leaves.
  if(Math.max(item.x,box.right)<bounds.left||Math.min(item.x,box.left)>bounds.right||Math.max(item.y,box.bottom)<bounds.top||Math.min(item.y,box.top)>bounds.bottom)continue;
  placed.push({...old,x:item.x,y:item.y,center:old.center+dx,tip:old.tip+dy,box});
 }
 return placed;
}
/** Current observed correction, not the latest closing-price decline.
 * Daily troughs attach to their containing weekly candle (ceil, not a date
 * interpolation). The engine supplies the result; the reader only places it.
 * Slider drags preserve the label offset until the drawing leaves the plot. */

function drawMarkerSymbol(c,mark,xx,cy){
 if(mark.labelOnly)return;
 c.strokeStyle=mark.color;c.fillStyle=(mark.hollow??mark.peer)?'white':mark.color;c.lineWidth=1.5;
 c.setLineDash(mark.provisional||mark.hollow?[2,2]:[]);c.beginPath();
 if(mark.shape==='exit'){c.moveTo(xx-4,cy-4);c.lineTo(xx+4,cy+4);c.moveTo(xx-4,cy+4);c.lineTo(xx+4,cy-4);}
 else if(mark.shape==='arrow'){
  const dir=mark.side==='up'?-1:1,tip=cy+dir*5;
  c.moveTo(xx,cy-dir*5);c.lineTo(xx,tip);c.moveTo(xx-4,tip-dir*4);c.lineTo(xx,tip);c.lineTo(xx+4,tip-dir*4);
 }else if(mark.shape==='bam'||mark.shape==='bam-reference'){c.moveTo(xx,cy-5);c.lineTo(xx+5,cy);c.lineTo(xx,cy+5);c.lineTo(xx-5,cy);c.closePath();c.fill();}
 else if(mark.shape==='circle'||mark.shape==='tp'){c.arc(xx,cy,5,0,Math.PI*2);c.fill();}
 else if(mark.shape==='square'){c.rect(xx-5,cy-5,10,10);c.fill();}
 else{const direction=mark.side==='down'||mark.side==='neutral'?1:-1;c.moveTo(xx,cy+5*direction);c.lineTo(xx-5,cy-4*direction);c.lineTo(xx+5,cy-4*direction);c.closePath();c.fill();}
 c.stroke();c.setLineDash([]);
}
// Display only: no financial calculation. The fixed card uses canvas bounds;
// the five historical arrows follow their own curve and disappear outside zoom.
// Presentation preferences survive timeframe/scenario changes, never enter the
// financial cache or public data export. Hidden series retain their original data.
const equityView={hidden:new Set(['lqq','eqac','dsp5','dyn']),singleScale:true};
function setDynSeries(m,show){
 if(!show){m.series.pop();m.performance.pop();return;}
 const label='DYN',key='dyn',color='#a04b21';
 if(!m.dynSeries){
  const points=[],rows=m.dynCapital,through=rows.at(-1)[0];
  let j=0;
  for(const [i,date] of state.dates.entries()){
   if(date>through)break;
   while(j+1<rows.length&&rows[j+1][0]<=date)j++;
   const [day,v]=rows[j];
   if(day<=date)points.push({date,v,i});
  }
  m.dynSeries={key,label,color,points,width:1.75,indices:points.map(p=>p.i),dates:points.map(p=>p.date)};
 }
 m.series.push(m.dynSeries);
 m.performance.push({key,label,color});
}
function equityEntries(m){return m.performance.map((p,i)=>({p,i})).filter(({p})=>!equityView.hidden.has(p.key));}
function equityStats(m,p,i){
 return p.key==='dyn'?m.dynWindow.result.performance[0]:m.windowPerformance?.performance[i]||p;
}
function equityMargin(m,w){const n=equityEntries(m).length;return n?(w<600?31:42)*(equityView.singleScale?1:n)+6:8;}
// Display-only rebasing. Keep raw points and raw-coordinate ranges so curves,
// historical DD/MAE arrows and collision geometry all retain the same mapping.
// The first visible observation is 100, independently for each strategy.
function equityValue(m,i,value){const base=m.equityBases?.[i]?.value;return base>0?value/(base/100):value;}
function equityRanges(m,points,start,end=Infinity){
 const slices=m.series.map(points);
 m.equityBases=slices.map(ps=>{const p=ps.find(p=>(p.idx??p.i)>=start-.5&&Number.isFinite(p.v));return {value:p?.v,date:p?.date};});
 // Bind statistics to the actual plotted endpoint dates, not padded calendar
 // limits. All daily closes inside those endpoints remain available in weekly.
 const from=m.equityBases[0]?.date,to=slices[0]?.findLast(p=>(p.idx??p.i)<=end+.5&&Number.isFinite(p.v))?.date;
 const cache=m.windowCache;
 if(m.windowData&&(!cache||cache.data!==m.windowData||cache.from!==from||cache.to!==to)){
  m.windowPerformance=AWW_ANNUAL_VIEW.windowStats(m.windowData,from,to);
  m.windowCache={data:m.windowData,from,to};
 }
 if(m.dynCapital&&!equityView.hidden.has('dyn')&&(!m.dynWindow||m.dynWindow.from!==from||m.dynWindow.to!==to)){
  m.dynWindow={from,to,result:AWW_ANNUAL_VIEW.windowStats(m.dynCapital,from,to,[1])};
 }
 // Reuse the display projection while only the cursor/right edge changes.
 const referenceCache=m.lqqWindowCache,referenceFrom=m.equityBases[2]?.date;
 if(m.lqq&&(!referenceCache||referenceCache.source!==m.lqq||referenceCache.series!==m.series[2].points||referenceCache.from!==referenceFrom)){
  m.lqqWindow=AWW_ANNUAL_VIEW.referenceWindow(m.lqq,m.series[2].points,referenceFrom);
  m.lqqWindowCache={source:m.lqq,series:m.series[2].points,from:referenceFrom};
 }
 AWW_ANNUAL_VIEW.prepareReferences(m);
 const offsets=m.equityBases.map(b=>b.value>0?Math.log(b.value/100):0);
 const values=slices.map((ps,i)=>ps.map(p=>p.v).filter(v=>Number.isFinite(v)&&v>0).map(v=>Math.log(v)-offsets[i]));
 const extent=series=>{
  let lo=Infinity,hi=-Infinity;
  for(const values of series)for(const v of values){lo=Math.min(lo,v);hi=Math.max(hi,v);}
  if(lo===Infinity){lo=0;hi=1;}
  const pad=(hi-lo)*.09||.1;
  return {min:lo-pad,max:hi+pad};
 };
 if(m.lqq&&!equityView.hidden.has('lqq')&&!equityView.hidden.has('sys2'))values[2].push(...m.lqqWindow.points.filter(p=>p.i>=start&&p.i<=end&&p.v>0).map(p=>Math.log(p.v)-offsets[2]));
 for(const r of AWW_ANNUAL_VIEW.activeReferences(m,equityView.hidden))values[r.axis].push(...r.window.points.filter(p=>p.i>=start&&p.i<=end&&p.v>0).map(p=>Math.log(p.v)-offsets[r.axis]));
 const shared=equityView.singleScale?extent(equityEntries(m).map(({i})=>values[i])):null;
 return values.map((vs,i)=>{const r=shared||extent([vs]);return {min:r.min+offsets[i],max:r.max+offsets[i]};});
}
function setEquityDisplay(key,checked){
 if(key==='singleScale')equityView.singleScale=checked;
 else if(checked)equityView.hidden.delete(key);else equityView.hidden.add(key);
 if(key==='eqac'&&checked)equityView.hidden.delete('equity');if(key==='dsp5'&&checked&&equityView.hidden.has('equity')&&equityView.hidden.has('sys2'))equityView.hidden.delete('sys2');
 if(key==='lqq'&&checked)equityView.hidden.delete('sys2');if(key==='sys2'&&!checked)equityView.hidden.add('lqq');
}
function equityControls(m){
 const controls=textNode('div','','equity-controls');controls.setAttribute('role','group');controls.setAttribute('aria-label','Courbes et échelle des courbes de capital');
 const choices=m.performance.filter(p=>p.key!=='dyn').map(p=>({key:p.key,label:p.label,title:p.label,color:p.color,checked:!equityView.hidden.has(p.key)}));
 if(m.dynCapital){
  const button=textNode('button','DYN','equity-dyn');button.type='button';
  const update=()=>button.setAttribute('aria-pressed',String(!equityView.hidden.has('dyn')));
  button.onclick=()=>{
   const show=equityView.hidden.has('dyn');
   setEquityDisplay('dyn',show);setDynSeries(m,show);update();paint(m);
  };
  update();controls.append(button);
 }
 if(m.lqq)choices.push({key:'lqq',label:'LQQ',title:'LQQ · EUR brut · '+m.lqq.from+' — '+m.lqq.through,color:m.lqq.color,checked:!equityView.hidden.has('lqq')});
 for(const [key,label] of [['eqac','EQAC'],['dsp5','DSP5']]){const r=m.references?.find(r=>r.toggle===key);if(r)choices.push({key,label,title:r.label+' · '+r.currency+' · '+r.from+' — '+r.through,color:r.color,checked:!equityView.hidden.has(key)});}
 choices.push({key:'singleScale',label:'Échelle unique',title:'Cochée : graphe semi-logarithmique avec une échelle commune. Décochée : une échelle adaptative par courbe.',color:'#52677c',checked:equityView.singleScale});
 for(const o of choices){const label=textNode('label',''),input=document.createElement('input');label.title=o.title;label.style.color=o.color;input.type='checkbox';input.id='equity-show-'+o.key;input.checked=o.checked;input.onchange=()=>{setEquityDisplay(o.key,input.checked);for(const key of ['lqq','eqac','dsp5','equity','sys2']){const el=document.getElementById('equity-show-'+key);if(el)el.checked=!equityView.hidden.has(key);}paint(m);};label.append(input,textNode('span',o.label));controls.append(label);}
 return controls;
}
// Context uses the already plotted exposure, not new trade rules. The steps
// match the panel above (end-of-day / end-of-week), including intermediate 50% -> 100%.
// Shared backdrop for Nasdaq, exposure and capital. Read only the selected
// exposure series (cash LVR1/LVR2, or the 4-hour system); never infer trades from
// price colours. Cached steps retain the regime already active at the left edge.
// Keep the historic equityExposure* cache names for the rendering contract.
function drawEquityExposure(c,m,g,x,points=[]){
 // H4 uses only the selected, already exported position series. Zero has no
 // tint; positive/negative use green/red. Cash daily/weekly stays red/blue.
 const h4=state.view.tf==='h4';
 if(m.equityExposureSource!==points){
  m.equityExposureSource=points;m.equityExposureSteps=[];let previous=null;
  for(const p of points){if(!Number.isFinite(p.v)||p.v===previous)continue;m.equityExposureSteps.push({index:p.idx??p.i,value:p.v,buy:p.v>0&&(previous===null||p.v>previous)});previous=p.v;}
 }
 const steps=m.equityExposureSteps;m.equityExposureLayout=[];
 if(m.performance&&!equityEntries(m).length)return;
 c.save();c.beginPath();c.rect(g.left,g.top,g.right-g.left,g.bottom-g.top);c.clip();
 for(let i=0;i<steps.length;i++){
  const p=steps[i],a=x(p.index),b=i+1<steps.length?x(steps[i+1].index):g.right;
  const left=Math.max(g.left,a),right=Math.min(g.right,b);
  if(right>left&&(h4?p.value!==0:p.value<=0)){
   const kind=p.value<0?'short':p.value>0?'long':'flat';
   c.fillStyle=kind==='short'?'rgba(193,77,91,.07)':kind==='long'?'rgba(19,132,108,.07)':'rgba(22,117,197,.085)';
   c.fillRect(left,g.top,right-left,g.bottom-g.top);m.equityExposureLayout.push({kind,left,right,index:p.index});
  }
  if(m.performance&&p.buy&&a>=g.left&&a<=g.right){c.strokeStyle='rgba(19,132,108,.25)';c.lineWidth=1;c.setLineDash(p.value<100?[3,3]:[]);c.beginPath();c.moveTo(a,g.top);c.lineTo(a,g.bottom);c.stroke();m.equityExposureLayout.push({kind:'buy',x:a,index:p.index,value:p.value});}
 }c.restore();
}
// Hover labels read existing capital observations. Labels share a compact
// right-hand stack when curves are close; connector dots retain their true y.
// Both readers call this on the interaction layer so mouse movement does not
// invalidate the private renderer's cached financial/annotation background.
function drawEquityHover(c,m,g,x,index,day){
 m.equityHoverLabels=[];
 if(index===null||index===undefined||x(index)<g.left||x(index)>g.right)return;
 const labels=[],height=20,gap=3;
 c.save();c.font=(g.w<600?'600 10px':'600 11px')+' Segoe UI,Arial,sans-serif';c.textBaseline='middle';
 const entries=equityEntries(m);for(const r of AWW_ANNUAL_VIEW.activeReferences(m,equityView.hidden))entries.push({p:{key:r.key,color:r.color},i:r.axis,reference:r.window});if(m.lqq&&!equityView.hidden.has('lqq')&&!equityView.hidden.has('sys2'))entries.push({p:{key:'lqq',color:m.lqq.color},i:2,reference:m.lqqWindow});
 for(const {p,i,reference} of entries){
  const points=reference?reference.points:m.series[i].points;let a=0,b=points.length;
  while(a<b){const mid=(a+b)>>1;if((points[mid].idx??points[mid].i)<=index)a=mid+1;else b=mid;}
  const point=points[a-1],range=m.seriesRanges[i];if(!point||!(point.v>0)||(reference&&point.date!==day))continue;
  const xx=x(point.idx??point.i),yy=g.bottom-(Math.log(point.v)-range.min)/(range.max-range.min)*(g.bottom-g.top);
  if(xx<g.left||xx>g.right||yy<g.top||yy>g.bottom)continue;
  const value=equityValue(m,i,point.v),text=(reference?(p.key==='lqq'?'LQQ':p.key==='eqac'?'EQAC':'DSP5·'+(i===1?'1':'2')):p.label)+' '+fmt(value,0),width=Math.min(g.w-20,c.measureText(text).width+12),right=compact()?g.right-3:g.w-3;
  labels.push({key:p.key,color:p.color,value,date:point.date,index:point.idx??point.i,x:xx,y:yy,text,width,right,left:right-width,top:Math.max(g.top,Math.min(g.bottom-height,yy-height/2))});
 }
 labels.sort((a,b)=>a.y-b.y);
 for(let i=1;i<labels.length;i++)labels[i].top=Math.max(labels[i].top,labels[i-1].top+height+gap);
 for(let i=labels.length-1;i>=0;i--)labels[i].top=Math.min(labels[i].top,i===labels.length-1?g.bottom-height:labels[i+1].top-height-gap);
 for(const l of labels){
  c.save();c.beginPath();c.rect(g.left,g.top,g.right-g.left,g.bottom-g.top);c.clip();c.strokeStyle=l.color;c.globalAlpha=.45;c.lineWidth=1;c.setLineDash([3,3]);c.beginPath();c.moveTo(l.x,l.y);c.lineTo(g.right,l.y);c.stroke();c.restore();
  c.fillStyle=l.color;c.beginPath();c.arc(l.x,l.y,3,0,Math.PI*2);c.fill();
  c.strokeStyle=l.color;c.lineWidth=1;c.setLineDash([]);c.beginPath();c.moveTo(g.right,l.y);c.lineTo(l.left,l.top+height/2);c.stroke();
  c.fillStyle=compact()?'rgba(255,255,255,.4)':l.color;c.fillRect(l.left,l.top,l.width,height);c.fillStyle=compact()?l.color:'#fff';c.textAlign='left';c.fillText(l.text,l.left+6,l.top+height/2,l.width-12);
  l.bottom=l.top+height;
 }
 if(labels.length){const text=cursorDate(day,state.view.tf!=='weekly'||state.view.index==='ndx'),width=c.measureText(text).width+12,xx=Math.max(g.left+width/2,Math.min(g.right-width/2,x(index)));c.fillStyle='#15356b';c.fillRect(xx-width/2,g.bottom+(compact()?15:5),width,compact()?14:20);c.fillStyle='#fff';c.textAlign='center';c.fillText(text,xx,g.bottom+(compact()?22:15));}
 c.restore();m.equityHoverLabels=labels;
}
function equityTick(v){return v>=1e9?fmt(v/1e9,0)+'G':v>=1e6?fmt(v/1e6,0)+'M':v>=1e3?fmt(v/1e3,0)+'k':fmt(v,0);}
// Measure each inset axis including its title, rather than allocating a
// fixed 48 px column. Preserve the B&H/LVR1/LVR2 order with a 4 px clear gap.
// All positions are drawing coordinates: no financial series are transformed.
function drawEquityAxes(c,m,g){
 const {left,right,top,bottom,w}=g,inside=g.insetAxes,step=w<600?31:42;
 c.save();c.font=(w<600?'700 9px':'600 10px')+' Segoe UI,Arial,sans-serif';
 const entries=equityEntries(m).filter(({i})=>m.equityBases[i].value>0),axes=equityView.singleScale?entries.slice(0,1):entries;
 m.equityBaseLine=null;
 const columns=axes.map(({p,i})=>{const r=m.seriesRanges[i],base=m.equityBases[i].value,title=equityView.singleScale?'Base 100':p.label;
  const values=AWW_ANNUAL_VIEW.roundTicks(equityValue(m,i,Math.exp(r.min)),equityValue(m,i,Math.exp(r.max)),4,true,[100]);
  const lineYs=values.map(v=>bottom-(Math.log(v*base/100)-r.min)/(r.max-r.min)*(bottom-top)),ticks=values.map(equityTick);
  const tickYs=lineYs.map(yy=>inside?Math.max(top+11,Math.min(bottom+9,yy+4)):yy+4);
  return {p,i,title,values,lineYs,ticks,tickYs,width:Math.ceil(Math.max(...[title,...ticks].map(t=>c.measureText(t).width)))};});
 let edge=right-4;
 for(let j=columns.length-1;j>=0;j--){const col=columns[j];col.x=inside?edge:right+step*(j+.5)+3;col.left=inside?edge-col.width:col.x-col.width/2;col.right=inside?edge:col.x+col.width/2;edge=col.left-4;}
 m.equityAxisCount=columns.length;m.equityAxisLayout=columns.map(({p,i,...layout})=>layout);
 // One full-width grid, referenced to the first visible axis. Independent
 // axes retain their own round ticks and short tick marks, not a false alignment.
 m.insetAxisWidth=inside&&columns.length?right-Math.min(...columns.map(col=>col.left))+5:0;
 // The period rail clears pixels 0..31. Keep the whole heading below it,
 // including when the share button shifts the title inside the plot.
 const titleY=Math.max(44,top-4),titleEdge=Math.max(0,...columns.map(col=>col.right)),titleShift=Math.max(0,titleEdge-AWW_ANNUAL_VIEW.chartActionRight(g,titleY-11,titleY+3,titleEdge));
 for(const [j,col] of columns.entries()){
  col.lineYs.forEach((yy,k)=>{c.strokeStyle=col.values[k]===100?'#bdcbd9':'#e9eef4';c.beginPath();c.moveTo(j===0?left:col.left,yy);c.lineTo(j===0?right:col.right,yy);c.stroke();
   if(j===0&&col.values[k]===100)m.equityBaseLine={value:100,y:yy};});
  c.globalAlpha=inside?.7:1;c.fillStyle=equityView.singleScale?'#52677c':col.p.color;
  if(!equityView.singleScale)AWW_ANNUAL_VIEW.axisText(c,m,g,col.title,col.x-titleShift,titleY,inside?'right':'center');
  col.ticks.forEach((label,k)=>AWW_ANNUAL_VIEW.axisText(c,m,g,label,col.x,col.tickYs[k],inside?'right':'center',{value:col.values[k],lineY:col.lineYs[k]}));
 }c.restore();
 const first=columns[0];
 const r=first&&m.seriesRanges[first.i],base=first&&m.equityBases[first.i].value;
 AWW_ANNUAL_VIEW.equityBaseLabel(c,m,g,r?bottom-(Math.log(base)-r.min)/(r.max-r.min)*(bottom-top):NaN);
}
function equityCard(c,m,g){
 if(g.w*(g.uiScale||1)<600){const rows=equityEntries(m).map(({p,i})=>{const {stats,mae}=equityStats(m,p,i);return {label:p.label,color:p.color,cagr:stats.cagr,dd:stats.maxDrawdown,mae:p.key==='buyHold'?null:mae?.percent};});const p=m.windowPerformance||m.stats;const b=AWW_ANNUAL_VIEW.compactPerformanceCard(c,g,rows,date(p.from)+' – '+date(p.to));b.lines=rows.map(r=>({color:r.color,main:'CAGR '+r.label+' : '+fmt(r.cagr,2)+' %/an',sub:'○ Max Drawdown '+fmt(r.dd,2)+' %'+(r.label==='B&H'||r.label==='DYN'?'':' · △ MAE '+fmt(r.mae,2)+' %')}));return b;}
 const small=g.w<600,pad=8,main=(small?'700 10px':'600 12px')+' Segoe UI,Arial,sans-serif',sub=(small?'600 9px':'500 10px')+' Segoe UI,Arial,sans-serif';
 const lines=equityEntries(m).map(({p,i})=>{const {stats,mae}=equityStats(m,p,i);return {color:p.color,main:'CAGR '+p.label+' : '+fmt(stats.cagr,2)+' %/an',sub:'○ MDD '+fmt(stats.maxDrawdown,2)+' %'+(p.key==='buyHold'||p.key==='dyn'?'':' · △ MAE '+fmt(mae?.percent,2)+' %')};});
 const period='Période : '+date((m.windowPerformance||m.stats).from)+' – '+date((m.windowPerformance||m.stats).to);let width=0;
 c.save();c.font=main;for(const l of lines)width=Math.max(width,c.measureText(l.main).width);c.font=sub;for(const l of lines)width=Math.max(width,c.measureText(l.sub).width);width=Math.max(width,c.measureText(period).width);c.restore();
 const cardRight=g.right-4;width=Math.min(width+pad*2,cardRight-g.left-4);const height=24+29*lines.length;
 // Bottom ticks are below the mobile plot. Keep a small gap above its axis,
 // with the card fixed in the viewport while dates move underneath it.
 const bottomGap=5;
 return {left:cardRight-width,right:cardRight,top:g.bottom-height-bottomGap,bottom:g.bottom-bottomGap,width,height,pad,main,sub,lines,period};
}
function drawEquityCard(c,m,g){
 if(!equityEntries(m).length){m.equityCardBounds=null;c.save();c.fillStyle='#52677c';c.font='12px Segoe UI,Arial,sans-serif';c.textAlign='center';c.fillText('Sélectionnez une courbe dans le titre.',(g.left+g.right)/2,(g.top+g.bottom)/2);c.restore();return;}
 const box=equityCard(c,m,g),b=m.equityCardBounds=m.placeCapitalCard?.(box)??box;
 if(b.compactTable){AWW_ANNUAL_VIEW.drawCompactPerformanceCard(c,b);return;}
 c.save();c.fillStyle=compact()?'rgba(255,255,255,.9)':'rgba(248,250,253,.94)';c.fillRect(b.left,b.top,b.width,b.height);c.strokeStyle=compact()?'rgba(89,113,138,.2)':'#dbe2ec';c.strokeRect(b.left,b.top,b.width,b.height);c.textAlign='left';c.textBaseline='middle';
 b.lines.forEach((l,i)=>{const yy=b.top+13+i*29;c.fillStyle=l.color;c.font=b.main;c.fillText(l.main,b.left+b.pad,yy,b.width-2*b.pad);c.font=b.sub;AWW_ANNUAL_VIEW.drawRiskLegendLine(c,l.sub,b.left+b.pad,yy+12,l.color);});
 c.fillStyle='#52677c';c.font='9px Segoe UI,Arial,sans-serif';c.fillText(b.period,b.left+b.pad,b.bottom-9,b.width-2*b.pad);c.restore();
}
// Project every visible curve into narrow screen columns once per redraw.
// Keeping separate envelopes per curve preserves empty space between curves.
// Candidate labels then avoid all traces (including segments between samples),
// the fixed statistics card and one another, with an 8 px visual clearance.
function equityCurveObstacles(m,g,x){
 const step=4,n=Math.ceil((g.right-g.left)/step)+1,bands=[];
 for(const {i,points} of [...equityEntries(m).map(e=>({...e,points:m.series[e.i].points})),...AWW_ANNUAL_VIEW.activeReferences(m,equityView.hidden).map(r=>({i:r.axis,points:r.window.points})),...(m.lqq&&!equityView.hidden.has('lqq')&&!equityView.hidden.has('sys2')?[{i:2,points:m.lqqWindow.points}]:[])]){
  const lo=new Float64Array(n).fill(Infinity),hi=new Float64Array(n).fill(-Infinity),r=m.seriesRanges[i];let prev=null;
  for(const p of points){
   if(!(p.v>0)||!Number.isFinite(p.v)){prev=null;continue;}
   const q={x:x(p.idx??p.i),y:g.bottom-(Math.log(p.v)-r.min)/(r.max-r.min)*(g.bottom-g.top)};
   const a=prev||q,b=q;prev=q;
   if(b.x<g.left||a.x>g.right)continue;
   const left=Math.max(g.left,a.x),right=Math.min(g.right,b.x),first=Math.max(0,Math.floor((left-g.left)/step)),last=Math.min(n-1,Math.floor((right-g.left)/step));
   for(let j=first;j<=last;j++){
    const l=Math.max(left,g.left+j*step),rr=Math.min(right,g.left+(j+1)*step),dy=b.y-a.y,dx=b.x-a.x;
    const yl=dx?a.y+(l-a.x)*dy/dx:a.y,yr=dx?a.y+(rr-a.x)*dy/dx:b.y;
    lo[j]=Math.min(lo[j],yl,yr);hi[j]=Math.max(hi[j],yl,yr);
   }
  }bands.push({lo,hi});
 }
 return box=>{
  const pad=8,first=Math.max(0,Math.floor((box.left-pad-g.left)/step)),last=Math.min(n-1,Math.floor((box.right+pad-g.left)/step));
  for(const {lo,hi} of bands)for(let j=first;j<=last;j++)if(lo[j]<=box.bottom+pad&&hi[j]>=box.top-pad)return true;
  return false;
 };
}
function placeEquityLabel(px,py,width,height,g,boxes,hitsCurve,preferred){
 // Keep the same 8 px clearance at the plot edges as around curves;
 // a clipped label near the edge must not touch a curve entering the viewport.
 const clampX=v=>Math.max(g.left+8,Math.min(g.right-width-8,v)),xs=new Set([clampX(px-width/2)]),ys=new Set(),candidates=[];
 for(let left=g.left+8;left<=g.right-width-8;left+=Math.max(24,width/2))xs.add(left);
 xs.add(g.right-width-8);
 for(const dy of [-50,50,-76,76])ys.add(py+dy-height/2);
 for(let top=g.top+8;top<=g.bottom-height-8;top+=height+7)ys.add(top);
 const overlap=(a,b)=>a.left<b.right+5&&a.right>b.left-5&&a.top<b.bottom+5&&a.bottom>b.top-5;
 // Reuse the offset while it is still clear: hover and small pans must not
 // shuffle labels merely because another candidate became slightly closer.
 const fits=box=>box.left>=g.left+8&&box.right<=g.right-8&&box.top>=g.top+8&&box.bottom<=g.bottom-8&&!boxes.some(b=>overlap(box,b))&&!hitsCurve(box),connector=box=>AWW_ANNUAL_VIEW.labelLeader(box,px,py),leaders=boxes.leaders??=[];
 if(preferred&&fits(preferred)&&!AWW_ANNUAL_VIEW.leaderCrossings(connector(preferred),leaders)){leaders.push(connector(preferred));return preferred;}
 for(const left of xs)for(const top of ys){
  if(left<g.left+8||top<g.top+8||top+height>g.bottom-8)continue;
  const dx=left+width/2-px,dy=top+height/2-py;
  if(Math.abs(dy)<34&&Math.abs(dx)<width/2+34)continue;
  const box={left,right:left+width,top,bottom:top+height};
  candidates.push({box,score:Math.hypot(dx,dy)+(dy>0?12:0)});
 }
 candidates.sort((a,b)=>a.score-b.score);
 const selected=AWW_ANNUAL_VIEW.chooseLeaderSlot([...(preferred?[preferred]:[]),...candidates.map(p=>p.box)],fits,connector,leaders);
 if(selected)leaders.push(connector(selected));
 return selected; // Never force text onto a trace; the fixed card retains the value.
}
function drawEquityExtremes(c,m,g,x){
 m.equityHitsCurve=equityCurveObstacles(m,g,x);const marks=[];
 equityEntries(m).forEach(({p,i})=>{
  const ps=m.series[i].points,r=m.seriesRanges[i],{stats,mae}=equityStats(m,p,i);
  for(const [kind,eventDate,percent]of [['DD',stats.troughDate,stats.maxDrawdown],['MAE',mae?.date,mae?.percent]]){
   if(!eventDate||!(percent<0)||(p.key==='buyHold'&&kind==='MAE'))continue;
   // Same containing weekly sample as before; preserve the daily statistic.
   let a=0,b=ps.length;while(a<b){const mid=(a+b)>>1;if(ps[mid].date<eventDate)a=mid+1;else b=mid;}
   const point=ps[a];if(!point||!(point.v>0))continue;
   marks.push({key:p.key,kind,date:eventDate,plotDate:point.date,percent,color:p.color,x:x(point.idx??point.i),y:g.bottom-(Math.log(point.v)-r.min)/(r.max-r.min)*(g.bottom-g.top)});
  }
 });AWW_ANNUAL_VIEW.drawEquitySymbols(c,m,g,marks);
}

// Free cursor level: display geometry only. Unlike a series value, this follows
// the pointer vertically so a wick's high/low can be read on mouse or touch.
function drawLevelHover(c,m,g,primary,secondary,hasSecondary,primaryLeft){
 m.levelHoverLabels=[];m.cursorDrawdownLabel=null;
 const pointer=state.cursor;
 if(m.performance||state.hover===null||pointer?.panel!==m.id||pointer.x<g.left||pointer.x>g.right||pointer.y<g.top||pointer.y>g.bottom)return;
 const yy=pointer.y,inside=compact(),height=18;
 c.save();c.font=(inside?'600 10px':'600 11px')+' Segoe UI,Arial,sans-serif';c.textBaseline='middle';c.strokeStyle='rgba(63,94,130,.6)';c.lineWidth=1;c.setLineDash([3,3]);c.beginPath();c.moveTo(g.left,yy);c.lineTo(g.right,yy);c.stroke();c.setLineDash([]);
 function label(s,isLeft){const raw=s.hi-(yy-g.top)/(g.bottom-g.top)*(s.hi-s.lo),value=s.log?Math.exp(raw):raw,text=fmt(value,0)+(m.id==='position'?' %':'');
  const dd=m.kind==='price'&&!isLeft?AWW_ANNUAL_VIEW.cursorDrawdown(AWW_ANNUAL_VIEW.cursorPeakAt(m.cursorPeaks,state.dates[state.hover]),value):null,mainFont=c.font,subFont=(inside?'600 9px':'600 10px')+' Segoe UI,Arial,sans-serif';
  // Match the private badge: actual font widths, 5px side padding, common centre.
  let textWidth=c.measureText(text).width;if(dd){c.font=subFont;textWidth=Math.max(textWidth,c.measureText(dd.text).width);c.font=mainFont;}
  const width=Math.ceil(textWidth)+10,bh=dd?32:height;
  const left=isLeft?(inside?g.left+3:Math.max(0,g.left-width-3)):(inside?g.right-width-3:Math.min(g.w-width,g.right+3)),top=Math.max(g.top,Math.min(g.bottom-bh,yy-height/2));
  const tx=dd?left+width/2:left+5;c.fillStyle=inside?'rgba(255,255,255,.4)':'#15356b';c.fillRect(left,top,width,bh);c.fillStyle=inside?'#294d74':'white';c.textAlign=dd?'center':'left';c.fillText(text,tx,top+height/2);m.levelHoverLabels.push({value,text,left,right:left+width,top,bottom:top+height});
  // Light yellow on navy; keep amber on the translucent light inset badge.
  if(dd){c.font=subFont;c.fillStyle=inside?'#cd7a16':'#ffe66d';c.fillText(dd.text,tx,top+25);m.cursorDrawdownLabel={...dd,left,right:left+width,top:top+height,bottom:top+bh};c.font=mainFont;}
 }
 label(primary,primaryLeft);if(hasSecondary)label(secondary,!primaryLeft);
 // One line in the original axis margin; weekday and hour use the candle's UTC date.
 const text=cursorDate(state.dates[state.hover],state.view.tf!=='weekly'||state.view.index==='ndx'),width=c.measureText(text).width+10,xx=Math.max(g.left+width/2,Math.min(g.right-width/2,g.x(state.hover))),dateTop=g.h-24;c.fillStyle='#15356b';c.fillRect(xx-width/2,dateTop,width,18);c.fillStyle='white';c.textAlign='center';c.fillText(text,xx,dateTop+9);c.restore();
}
// Shared calendar geometry aligns Jan 1 across every panel, even when the
// displayed series is daily/weekly within another price timeframe. Interpolate
// a holiday between sessions; never use an arbitrary tick as an annual boundary.
function drawCalendarYears(c,m,g){
 m.yearSeparators=[];c.save();c.strokeStyle=m.kind==='price'?'#b9c7d7':'#d5dbe2';c.lineWidth=1;
 const first=state.times[0],last=state.times.at(-1);
 for(let year=+state.dates[0].slice(0,4);year<=+state.dates.at(-1).slice(0,4);year++){
  const day=year+'-01-01',time=Date.parse(day+'T00:00:00Z');if(time<first||time>last)continue;
  const xx=g.x(N.position(state.times,time));if(xx<g.left||xx>g.right)continue;
  c.beginPath();c.moveTo(xx,g.top);c.lineTo(xx,g.bottom);c.stroke();m.yearSeparators.push({date:day,x:xx});
 }c.restore();
}
// Paint into the canvas (not CSS), so PNG exports retain public attribution.
// Private NAS/PC charts do not receive this watermark.
function drawChartWatermark(c,g){
 const label='aww365.github.io',width=g.right-g.left,height=g.bottom-g.top;
 if(width<=0||height<=0)return;
 c.save();c.globalAlpha=.095;c.fillStyle='#365879';c.textAlign='center';c.textBaseline='middle';
 let size=Math.min(height*.24,width*.11);c.font='600 '+size+'px Segoe UI,Arial,sans-serif';
 size*=Math.min(1,width*.82/Math.max(1,c.measureText(label).width));c.font='600 '+size+'px Segoe UI,Arial,sans-serif';
 c.fillText(label,(g.left+g.right)/2,(g.top+g.bottom)/2);c.restore();
}
// Read the dedicated red drawing pixels at native resolution once, so arrows
// keep their screen size even when the licensed image is squeezed vertically.
let nqBamCanvas;
function nqBamAnchors(tile,image){
 // The fixed-length IHDR ends at byte 32. The PLTE length ends at byte 36.
 if(atob(tile.image.slice(0,52)).charCodeAt(36)!==24)return [];
 const w=image.naturalWidth,h=image.naturalHeight;
 nqBamCanvas??=document.createElement('canvas');
 if(nqBamCanvas.width!==w||nqBamCanvas.height!==h){nqBamCanvas.width=w;nqBamCanvas.height=h;}
 const pen=nqBamCanvas.getContext('2d',{willReadFrequently:true});
 pen.clearRect(0,0,w,h);pen.drawImage(image,0,0);
 const pixels=pen.getImageData(0,0,w,h).data,step=w/tile.count,anchors=[];
 for(let bar=0;bar<tile.count;bar++){
  const center=Math.floor((bar+.5)*step);
  for(let row=0;row<h;row++){
   const offset=4*(row*w+center);
   if(pixels[offset]===211&&pixels[offset+1]===53&&pixels[offset+2]===67){
    anchors.push({bar,row});break;
   }
  }
 }
 return anchors;
}
// Place raster tiles with the same calendar and log axis as the exact candles.
// Crop both axes before drawing, including at very high touch zoom levels.
function drawNqRaster(c,m,tiles,x,y){
 const g=m.geom,spacing=x(1)-x(0);
 for(const tile of tiles){
  if(!tile.bitmap){
   const img=tile.bitmap=new Image();
   m.rasterPending=(m.rasterPending||0)+1;
   img.onload=()=>{
    tile.bamAnchors=nqBamAnchors(tile,img);
    m.rasterPending--;
    schedule();
   };
   img.onerror=()=>{
    m.rasterPending--;
    if(m.canvas.isConnected)setStatus('Le graphique NQ historique est indisponible.');
   };
   img.src='data:image/png;base64,'+tile.image;
  }
  const image=tile.bitmap,iw=image.naturalWidth,ih=image.naturalHeight;
  if(!iw||!ih)continue;
  const left=x(tile.index)-spacing/2,right=left+spacing*tile.count,top=y(tile.high),bottom=y(tile.low);
  const a=Math.max(g.left,left),b=Math.min(g.right,right),t=Math.max(g.top,top),d=Math.min(g.bottom,bottom);
  if(a>=b||t>=d)continue;
  const sw=iw/(right-left),sh=ih/(bottom-top);
  c.drawImage(image,(a-left)*sw,(t-top)*sh,(b-a)*sw,(d-t)*sh,a,t,b-a,d-t);
 }
 // Draw last so a neighbouring tile cannot cover an arrow at its edge.
 for(const tile of tiles){
  if(!tile.bamAnchors?.length)continue;
  const top=y(tile.high),height=y(tile.low)-top,lastRow=tile.bitmap.naturalHeight-1;
  for(const {bar,row} of tile.bamAnchors){
   const xx=x(tile.index+bar);
   if(xx>=g.left&&xx<=g.right)AWW_ANNUAL_VIEW.drawH4BamArrow(c,xx,top+height*row/lastRow);
  }
 }
}
function riskAt(panel,date){
 if(!panel.riskRibbonDates)return undefined;
 const i=N.lower(panel.riskRibbonDates,date);
 return panel.riskRibbonDates[i]===date?panel.riskRibbon[i][1]:undefined;
}
function paintBase(m,c,w,h){
 m.axisTextBoxes=[];m.insetAxisWidth=0;
 const small=w<600,inside=compact(),left=inside?10:m.performance?24:68,right=inside?w-10:w-(m.performance?equityMargin(m,w):79),top=(m.performance||m.h4Periods)?48:16,bottom=h-(m.dca?82:30)-(m.riskRibbon?16:0)-(m.h4Splice?16:0),width=right-left,height=bottom-top;if(width<10||height<10)return;
 const x=i=>left+(i-state.start+.5)/state.count*width,at=i=>state.dates[Math.max(0,Math.min(state.dates.length-1,Math.floor(i)))],end=at(state.start+state.count-1),hasLast=state.start+state.count>=state.dates.length-.1;
 const from=state.start-1,to=state.start+state.count;
 const candles=m.candles?.slice(N.lower(m.candleIndices,from),N.lower(m.candleIndices,to,true))||[];
 // The CFD average starts years after the first NQ tiles. In an NQ-only
 // window its first value is outside the plot and must not stretch the price axis.
 const all=m.series.map(s=>({...s,visible:m.nqRaster&&s.indices[0]>=state.start+state.count?[]:getSlice(s)}));
 const tiles=(m.nqRaster||[]).filter(tile=>tile.index+tile.count>state.start&&tile.index<state.start+state.count);
 const primary=scale(primaryValues(all,candles,tiles,m.kind==='price'),m.kind==='price'||m.log,m.zero);
 if(m.kind==='price'){const space=(primary.hi-primary.lo)*.055;primary.lo-=space;primary.hi+=space;}
 if(m.kind==='price'&&m.yZoom){const mid=(primary.hi+primary.lo)/2,half=(primary.hi-primary.lo)*m.yZoom/2;primary.lo=mid-half;primary.hi=mid+half;}
 if(m.id==='position'){primary.lo=-110;primary.hi=110;primary.log=false;}
 const secondary=scale(all.filter(s=>s.axis==='secondary').flatMap(s=>s.visible.map(p=>p.v)),false,false),yOf=(v,s)=>top+(s.hi-(s.log?Math.log(v):v))/(s.hi-s.lo)*height,y=v=>yOf(v,primary),sy=v=>yOf(v,secondary);
 m.geom={left,right,top,bottom,width,x,w,h,insetAxes:inside};
 if(m.id==='valuation'){c.save();c.fillStyle='#a0c0e0';c.fillRect(0,0,w,h);c.fillStyle='#f5f7fa';c.fillRect(left,top,width,height);c.strokeStyle='#7298ba';c.lineWidth=1;c.strokeRect(left-.5,top-.5,width+1,height+1);c.restore();}
 AWW_ANNUAL_VIEW.drawObservationGaps(c,m,m.geom,x,pos,true);
 if(m.performance)m.seriesRanges=equityRanges(m,s=>all[m.series.indexOf(s)].visible,state.start,state.start+state.count-1);c.font=(small?'700 10px':'600 11px')+' Segoe UI,Arial,sans-serif';c.lineWidth=1;
 const hasSecondary=all.some(s=>s.axis==='secondary'),primaryLeft=hasSecondary&&m.id==='ad';
 const ticksFor=s=>(m.id==='position'?[-100,-50,0,50,100]:AWW_ANNUAL_VIEW.roundTicks(s.log?Math.exp(s.lo):s.lo,s.log?Math.exp(s.hi):s.hi,5,s.log,m.zero?[0]:[])).map(v=>({v,y:yOf(v,s)}));
 m.axisTicks=ticksFor(primary);
 m.axisLabelLayout=[];
 // Exposure labels sit towards the inside of the +/-100 plateaus, not on
 // the coloured stroke. Keep the grid at its exact percentage coordinates.
 function axis(s,isLeft){c.save();c.textAlign=inside?(isLeft?'left':'right'):(isLeft?'right':'left');c.globalAlpha=inside?.7:1;
  if(!m.performance)for(const tick of ticksFor(s)){const exposure=inside&&m.id==='position',yy=exposure?(tick.v===-100?bottom+8:tick.y+(tick.v===100?13:tick.v===50?8:4)):inside?Math.max(top+11,Math.min(bottom-3,tick.y+4)):tick.y+4;
   c.fillStyle=m.id==='valuation'?'#234561':'#59718a';AWW_ANNUAL_VIEW.axisText(c,m,m.geom,fmt(tick.v,0)+(m.id==='position'?' %':''),inside?(isLeft?left+4:right-4):(isLeft?left-6:right+6),yy,inside?(isLeft?'left':'right'):(isLeft?'right':'left'),{value:tick.v,lineY:tick.y});m.axisLabelLayout.push({value:tick.v,y:yy,lineY:tick.y});
  }c.restore();}
 m.gridTicks=['ad','hl'].includes(m.id)&&hasSecondary?ticksFor(secondary):m.axisTicks;
 if(!m.performance)for(const tick of m.gridTicks){c.strokeStyle='#e7eef5';c.beginPath();c.moveTo(left,tick.y);c.lineTo(right,tick.y);c.stroke();}if(m.performance)drawEquityAxes(c,m,m.geom);else axis(primary,primaryLeft);if(hasSecondary)axis(secondary,!primaryLeft);if(m.h4Periods)AWW_ANNUAL_VIEW.equityBaseLabel(c,m,m.geom,y(100));
 // Fixed ticks show complete years in every timeframe; the cursor retains date/time.
 c.textAlign='center';const ticks=Math.max(2,Math.floor(width/(small?90:120))),seen=new Set();for(let j=0;j<=ticks;j++){const i=Math.min(state.dates.length-1,Math.floor(state.start+(state.count-1)*j/ticks)),d=at(i);const label=d.slice(0,4);if(!seen.has(label)){c.fillStyle=m.id==='valuation'?'#234561':'#59718a';c.fillText(label,Math.max(left+20,Math.min(right-23,x(i))),m.performance&&inside?bottom+26:m.id==='position'&&inside?h-4:h-8);seen.add(label);}}
 c.save();c.beginPath();c.rect(left,top,width,height);c.clip();
 if(['price-ndx','position','equity'].includes(m.id))drawEquityExposure(c,m,m.geom,x,state.exposure||[]);
 drawChartWatermark(c,m.geom);drawCalendarYears(c,m,m.geom);
 for(const z of visibleZones(m.zones,end)){const a=x(pos(z.from)),b=x(pos(z.to));if(b<left||a>right)continue;c.fillStyle=z.shade;c.fillRect(a,z.lane==='lower'?top+height/2:top,b-a,z.lane==='lower'?height/2:height);if(Number.isFinite(z.a)&&Number.isFinite(z.b)){c.strokeStyle=z.color;c.setLineDash([]);c.beginPath();c.moveTo(a,y(z.a));c.lineTo(b,y(z.b));c.stroke();}if(hasSecondary&&Number.isFinite(z.priceA)&&Number.isFinite(z.priceB)){c.strokeStyle=z.color;c.setLineDash([4,3]);c.beginPath();c.moveTo(a,sy(z.priceA));c.lineTo(b,sy(z.priceB));c.stroke();}c.setLineDash([]);}
 if(m.zero){c.strokeStyle='#7495ba';c.setLineDash([3,3]);c.beginPath();c.moveTo(left,y(0));c.lineTo(right,y(0));c.stroke();c.setLineDash([]);}
 if(m.h4Lines)paintH4Layer(c,m,m.geom,pen=>drawH4Lines(pen,m,m.geom,x,y,end));
 const capitalTraces=m.id==='equity'?[]:null;
 for(const s of all){if(m.performance&&equityView.hidden.has(s.key))continue;if(m.kind==='price'&&s.key==='close')continue;const range=m.performance?m.seriesRanges[all.indexOf(s)]:null,yy=range?(v=>bottom-(Math.log(v)-range.min)/(range.max-range.min)*height):s.axis==='secondary'?sy:y;
  c.strokeStyle=s.color;c.fillStyle=s.color;c.lineWidth=s.width||1.35;c.setLineDash(s.dash?[4,3]:[]);c.beginPath();let prev=null;
  if(capitalTraces&&!s.bar)capitalTraces.push({points:s.visible,y:yy,step:s.step,gap:s.gap,width:c.lineWidth});
  for(let j=0;j<s.visible.length;j++){const p=s.visible[j];if(!Number.isFinite(p.v)||primary.log&&s.axis!=='secondary'&&p.v<=0){prev=null;continue;}const xx=x(p.i),py=yy(p.v);
   if(s.bar){const neighbor=s.visible[j+1]||s.visible[j-1],spacing=neighbor?Math.abs(x(neighbor.i)-xx):width/state.count,bw=Math.min(24,Math.max(1.5,spacing*.78));c.fillStyle=p.v>=0?s.positiveColor||s.color:s.negativeColor||'#d64564';c.fillRect(xx-bw/2,Math.min(py,yy(0)),bw,Math.max(1,Math.abs(py-yy(0))));}
   else{if(prev&&(!s.gap||Date.parse(p.date)-Date.parse(prev.date)<=s.gap)){if(s.signed){c.stroke();c.beginPath();c.strokeStyle=p.v>=0?'#13846c':'#c14d5b';c.moveTo(x(prev.i),yy(prev.v));}if(s.step)c.lineTo(xx,yy(prev.v));c.lineTo(xx,py);}else c.moveTo(xx,py);prev=p;}
  }if(!s.bar)c.stroke();c.setLineDash([]);
 }
 if(m.kind==='price'){
  drawNqRaster(c,m,tiles,x,y);
  const bw=Math.max(.8,Math.min(15,width/state.count*.68));for(const r of candles){const xx=x(r.i),up=r.close>=r.open;c.strokeStyle=r.boost?'#198754':r.provisional?'#b57312':up?'#242a32':'#bc4657';c.fillStyle=r.boost?'#198754':up?'white':'#e78694';c.lineWidth=r.boost?1.4:1;c.setLineDash(r.provisional&&!r.boost?[2,2]:[]);c.beginPath();c.moveTo(xx,y(r.high));c.lineTo(xx,y(r.low));c.stroke();const py=Math.min(y(r.open),y(r.close)),ph=Math.max(1,Math.abs(y(r.close)-y(r.open)));c.fillRect(xx-bw/2,py,bw,ph);c.strokeRect(xx-bw/2,py,bw,ph);if(r.boost&&r.provisional){c.save();c.strokeStyle='#b57312';c.lineWidth=1;c.setLineDash([2,2]);c.strokeRect(xx-bw/2-2,py-2,bw+4,ph+4);c.restore();}}c.setLineDash([]);c.lineWidth=1;
 }
 AWW_ANNUAL_VIEW.drawYtd(c,m,m.geom,true);
 m.tpLevelLayout=[];
 if(m.id==='ad'||m.id==='hl'){drawDowKey(c,m,m.geom);drawDivergenceFrames(c,m,m.geom,x,end);}
 {
  drawADRegimeMarkers(c,m,{left,right,top,bottom},x,end);
  for(const s of m.segments){if(s.knownAt>end||s.to<at(state.start)||s.from>end)continue;const a=pos(s.from),b=pos(s.to),last=Math.min(b,state.start+state.count-.5),value=s.a+(s.b-s.a)*(last-a)/(b-a||1);c.strokeStyle=s.color;c.setLineDash(s.dash?[3,3]:[]);c.beginPath();c.moveTo(x(a),y(s.a));c.lineTo(x(last),y(value));c.stroke();}c.setLineDash([]);
  const candlePixels=candles.map(r=>({left:x(r.i)-Math.max(1,width/state.count*.4),right:x(r.i)+Math.max(1,width/state.count*.4),top:y(r.high),bottom:y(r.low)}));
  const frozen=m.sliderMarkers;if(frozen&&end>frozen.asOf)frozen.asOf=end;
  const annotationEnd=frozen?.asOf||end;
  const items=[];
  let latestFlatDate='';
  for(const mark of m.markers){
   if(m.h4Lines&&mark.shape==='bam'){
    const i=pos(mark.date);
    // The export only emits this outcome after the observed cash close, even
    // for a live H4 bar. A historical price candle represents its whole range.
    if(i>=state.start&&i<state.start+state.count)AWW_ANNUAL_VIEW.drawH4BamArrow(c,x(i),y(mark.value));
    continue;
   }
   if(mark.knownAt>annotationEnd||mark.shape==='arrow'&&m.id==='price-ndx')continue;
   const confirmation=mark.shape==='signal'&&mark.side==='neutral'&&!mark.provisional;
   if(confirmation&&mark.knownAt>end)continue;
   if(confirmation&&m.id==='price-ndx'&&mark.knownAt>latestFlatDate)latestFlatDate=mark.knownAt;
   const i=pos(mark.date),py=y(mark.value);
   if(!(i>=state.start&&i<state.start+state.count||frozen?.placements.has(mark))||!Number.isFinite(py))continue;
   items.push({mark,outcome:mark.outcome||null,i,x:x(i),y:py,confirmation});
  }
  // Keep the latest confirmed B legible at broad zoom.
  if(latestFlatDate)for(const item of items)item.emphasized=item.confirmation&&item.mark.knownAt===latestFlatDate;
  m.markerItems=items;
  // Historical TP levels are supplied by the export; never derive a target here.
  // Keep the stroke even if the collision solver suppresses a crowded caption.
  for(const p of items){if(p.mark.shape!=='tp'||!Number.isFinite(p.mark.triggerValue))continue;
   const yy=y(p.mark.triggerValue),a=Math.max(left,p.x-36),b=Math.min(right,p.x+36);if(yy<top||yy>bottom||b<=a)continue;
   c.save();c.strokeStyle=p.mark.color;c.lineWidth=1.2;c.setLineDash([3,3]);c.beginPath();c.moveTo(a,yy);c.lineTo(b,yy);c.stroke();c.restore();
   m.tpLevelLayout.push({date:p.mark.date,value:p.mark.triggerValue,executionValue:p.mark.executionValue,left:a,right:b,y:yy});
  }
  m.currentRiskLayout=null;
  if(!compact()&&m.currentRisk&&m.currentRisk.asOf<=end&&pos(m.currentRisk.asOf)>=state.start){
   const label='RI · '+m.currentRisk.label+(m.currentRisk.stale?' *':''),w=c.measureText(label).width+14,h=19;
   const obstacles=[...candlePixels,...(m.axisTextBoxes||[]),...(m.ytdLayout?[m.ytdLayout]:[])];
   for(let cy=top+28;cy<bottom-h;cy+=23){
    const box={left:right-w-8,right:right-8,top:cy,bottom:cy+h};
    if(obstacles.some(a=>box.left<a.right+4&&box.right>a.left-4&&box.top<a.bottom+4&&box.bottom>a.top-4))continue;
    c.save();c.fillStyle=riskIndexStyle(m.currentRisk.label).fill;c.fillRect(box.left,box.top,w,h);c.strokeStyle=riskIndexStyle(m.currentRisk.label).border;c.strokeRect(box.left+.5,box.top+.5,w-1,h-1);c.fillStyle=riskIndexStyle(m.currentRisk.label).ink;c.textAlign='center';c.fillText(label,(box.left+box.right)/2,box.top+13);c.restore();m.currentRiskLayout=box;break;
   }
  }
  m.markerLayout=sliderMarkerLayout(m,items,[...candlePixels,...(m.axisTextBoxes||[]),...(m.ytdLayout?[m.ytdLayout]:[]),...(m.currentRiskLayout?[m.currentRiskLayout]:[])],{left,right,top,bottom},s=>c.measureText(s).width,state.count<650);
  for(const p of m.markerLayout){const mark=p.mark,xx=p.center,tip=p.tip,sign=p.sign;
   if(!h4LabelsEnabled(m)){drawMarkerSymbol(c,mark,p.x,p.y);continue;}
   c.strokeStyle=mark.color;c.lineWidth=1;c.setLineDash([2,3]);c.globalAlpha=.55;c.beginPath();c.moveTo(p.x,Math.max(top,Math.min(bottom,p.y)));c.lineTo(xx,tip-sign*3);c.stroke();c.globalAlpha=1;c.setLineDash(mark.provisional?[2,2]:[]);
   drawMarkerSymbol(c,mark,xx,tip+sign*5);
   if(p.caption){const baseline=sign>0?tip+25:p.box.top+11,extra=(p.outcome?14:0)+(mark.risk?14:0);c.fillStyle=mark.risk?riskIndexStyle(mark.risk).fill:p.outcome?.fill||'#ffffffdf';c.fillRect(p.box.left,baseline-10,p.box.right-p.box.left,14+extra);c.fillStyle=mark.risk?riskIndexStyle(mark.risk).ink:p.outcome?.ink||mark.color;c.textAlign='center';c.fillText(mark.label,xx,baseline);
    if(mark.risk)c.fillText('RI · '+mark.risk,xx,baseline+14);
    if(p.outcome)c.fillText('Top-bottom '+fmt(p.outcome.percent,1)+' %',xx,baseline+14+(mark.risk?14:0));
   }
  }
  if(m.h4Lines)paintH4Layer(c,m,m.geom,pen=>drawH4LineLabels(pen,m,m.geom,candlePixels));
  // The 30% frame is a price-chart aid, regardless of signal/regime colour.
  // Transparent interior: preserve candles and keep capital DD/MAE unchanged.
  m.correctionLabelLayout=[];
  for(const dd of m.drawdowns||[]){
   if(dd.confirmed>end)continue;const xx=x(Math.ceil(pos(dd.date)));if(xx<left||xx>right)continue;
   const label=fmt(dd.percent,1)+' %',framed=dd.percent<-30,w=c.measureText(label).width+10;
   const cx=Math.max(left+w/2+2,Math.min(right-w/2-2,xx));let yy=null;
   const obstacles=[...candlePixels,...(m.axisTextBoxes||[]),...(m.markerLayout||[]).map(p=>p.box),...(m.correctionLabelLayout||[]).map(p=>({left:p.x,right:p.x+p.w,top:p.y,bottom:p.y+p.h})),...(m.ytdLayout?[m.ytdLayout]:[]),...(m.currentRiskLayout?[m.currentRiskLayout]:[])];
   for(const sign of [1,-1]){for(let gap=25;gap<height;gap+=19){const py=y(dd.value)+sign*gap,b={left:cx-w/2,right:cx+w/2,top:py-12,bottom:py+4};
    if(b.top<top+2||b.bottom>bottom-2)break;
    if(!obstacles.some(a=>b.left<a.right+4&&b.right>a.left-4&&b.top<a.bottom+4&&b.bottom>a.top-4)){yy=py;break;}
   }if(yy!==null)break;}if(yy===null)continue;
   c.save();c.strokeStyle='#97a7b8';c.lineWidth=.7;c.setLineDash([2,3]);c.beginPath();c.moveTo(xx,y(dd.value));c.lineTo(cx,yy>y(dd.value)?yy-13:yy+5);c.stroke();c.restore();
   c.fillStyle=dd.tone==='r'?'#c14d5b':dd.tone==='b'?'#1675c5':'#c47b21';
   if(framed){c.strokeStyle=c.fillStyle;c.lineWidth=1;c.setLineDash([]);c.strokeRect(cx-w/2,yy-12,w,16);}
   c.textAlign='center';c.fillText(label,cx,yy);m.correctionLabelLayout.push({date:dd.date,percent:dd.percent,framed,x:cx-w/2,y:yy-12,w,h:16});
  }

  if(m.kind==='price'&&!m.h4Splice)m.historyMarkers=AWW_HISTORY_MARKERS.draw(c,{index:state.view.index,timeframe:state.view.tf,dates:state.dates,start:state.start,end,left,right,top,bottom,x});
  // Public check only: no reference name, forecast or trigger explanation.
  if(m.referenceMark&&!m.h4Lines){const p=m.referenceMark,xx=x(pos(p.date)),yy=y(p.value);
   if(xx>=left&&xx<=right&&yy>=top&&yy<=bottom){c.save();c.strokeStyle='#15356b';c.lineWidth=1.6;c.setLineDash([]);c.beginPath();c.moveTo(xx-4,yy-2);c.lineTo(xx,yy+2);c.lineTo(xx+6,yy-5);c.stroke();c.restore();}
  }
 }
 c.restore();
 if(m.h4Splice)m.historyMarkers=AWW_HISTORY_MARKERS.draw(c,{index:state.view.index,timeframe:'h4',dates:state.dates,start:state.start,end,left,right,top,bottom,x,h4Splice:m.h4Splice,h4NqSplice:m.nqPrefixCutoff,h4SourceY:bottom+16,h4SourceName:'CFD'});
 if(m.h4Lines)AWW_ANNUAL_VIEW.drawActivatedLevels(c,m,m.geom,m.h4Lines.filter(l=>l.code==='AC'&&l.knownAt===state.dates.at(-1)).map(l=>({id:l.id,left:x(pos(l.ends[0][0])),right:x(pos(l.ends[1][0])),lower:[l.ends[0][2],l.ends[1][2]],upper:[l.ends[0][3],l.ends[1][3]],level:l.labelAt[1],barStep:x(1)-x(0),color:l.color,levelColor:l.levelColor})),y,{annotations:h4LabelsEnabled(m)});
 if(m.h4Lines)paintH4Layer(c,m,m.geom,pen=>{for(const paint of m.h4LabelPaints||[])paint(pen);});
 if(m.id==='valuation')AWW_ANNUAL_VIEW.drawValuationLevels(c,m,m.geom,all.map(s=>{const p=s.visible.findLast(p=>p.i>=state.start&&p.i<=state.start+state.count-1&&Number.isFinite(p.v));return p?{key:s.key,v:p.v,color:s.color,py:y(p.v)}:null;}).filter(Boolean));
 if(m.performance){for(const ref of AWW_ANNUAL_VIEW.activeReferences(m,equityView.hidden)){const r=m.seriesRanges[ref.axis];AWW_ANNUAL_VIEW.drawReference(c,{lqq:ref,lqqWindow:ref.window},m.geom,x,v=>bottom-(Math.log(v)-r.min)/(r.max-r.min)*height,state.start,state.start+state.count-1,capitalTraces);}if(m.lqq&&!equityView.hidden.has('lqq')&&!equityView.hidden.has('sys2')){const r=m.seriesRanges[2];AWW_ANNUAL_VIEW.drawReference(c,m,m.geom,x,v=>bottom-(Math.log(v)-r.min)/(r.max-r.min)*height,state.start,state.start+state.count-1,capitalTraces);}drawEquityExtremes(c,m,m.geom,x);}
 if(capitalTraces)m.placeCapitalCard=AWW_ANNUAL_VIEW.capitalCardPlacement(c.canvas,m.geom,x,capitalTraces,32);
 if(m.h4Periods){const from=state.dates[Math.max(0,Math.ceil(state.start))],to=state.dates[Math.min(state.dates.length-1,Math.floor(state.start+state.count-1))];m.h4WindowPerformance=exactH4Window(m.stats,from,to)??AWW_ANNUAL_VIEW.h4WindowStats(m.series,m.h4Periods,from,to);m.h4WindowKey=from+'|'+to;}
 if(m.h4Periods)AWW_ANNUAL_VIEW.drawH4Extremes(c,m,m.geom,x,y,pos);
 if(m.id==='equity')m.endGainLayout=AWW_ANNUAL_VIEW.prepareEndGains(c,m.geom,all.flatMap((s,i)=>m.performance&&equityView.hidden.has(s.key)?[]:[{key:s.key,color:s.color,points:s.visible,base:m.performance?m.equityBases[i]?.value:undefined,y:m.performance?v=>bottom-(Math.log(v)-m.seriesRanges[i].min)/(m.seriesRanges[i].max-m.seriesRanges[i].min)*height:y}]),x,state.start,state.start+state.count-1);
 if(m.dca){
  // Inset labels stay at the left so the latest (rightmost) state remains visible.
  const railLabel=(label,yy)=>{c.save();c.textAlign=inside?'left':'right';c.fillStyle='#52677c';if(inside){c.strokeStyle='rgba(255,255,255,.7)';c.lineWidth=2;c.strokeText(label,left+4,yy);}c.fillText(label,inside?left+4:left-5,yy);c.restore();};
  const rails=[['AD cum.',m.ribbons?.ad],['NH−NL',m.ribbons?.hl]];rails.forEach(([label,zs],j)=>{const yy=bottom+9+j*12;c.fillStyle='#eaf0f5';c.fillRect(left,yy,width,7);for(const z of visibleZones(zs,end)){const a=Math.max(left,x(pos(z.from))),b=Math.min(right,x(pos(z.to)));if(b>a){c.fillStyle=z.color+'88';c.fillRect(a,yy,b-a,7);}}railLabel(label,yy+7);});
  const yy=bottom+34;let segment=null;const flush=()=>{if(!segment)return;const a=Math.max(left,segment.a),b=Math.min(right,segment.b);if(b<=a)return;c.fillStyle=segment.color;c.fillRect(a,yy,b-a,12);if(b-a>27){c.fillStyle=segment.label==='M'?'#285337':'white';c.textAlign='center';c.fillText(segment.label,(a+b)/2,yy+10);}};
  for(const [d,label,color] of m.dca){const i=pos(d);if(i<state.start-1||i>state.start+state.count)continue;const a=x(i)-width/state.count/2,b=a+width/state.count;if(segment?.label===label)segment.b=b;else{flush();segment={a,b,label,color};}}flush();
  for(const [d] of m.bams||[]){const xx=x(pos(d));if(xx>=left&&xx<=right){c.fillStyle='#f0cc25';c.fillRect(xx-2,yy,4,12);}}
  railLabel('DCA',yy+9);
 }
 if(m.riskRibbon){
  const yy=bottom+(m.dca?50:4);c.save();c.beginPath();c.rect(left,yy,width,11);c.clip();m.riskRibbonLayout=[];let segment=null;
  const flush=()=>{if(!segment)return;const a=x(segment.from)-width/state.count/2,b=x(segment.to)+width/state.count/2,tone=riskIndexStyle(segment.label);c.fillStyle=tone.fill;c.fillRect(a,yy,b-a,11);if(b-a>65){c.fillStyle=tone.ink;c.font='bold 8px Arial,sans-serif';c.textAlign='center';c.fillText(segment.label||'—',(a+b)/2,yy+9);}m.riskRibbonLayout.push({label:segment.label,x:a,y:yy,w:b-a,h:11});};
  for(const [d,label] of m.riskRibbon){const i=pos(d);if(i<state.start-1||i>state.start+state.count)continue;if(segment?.label===label)segment.to=i;else{flush();segment={label,from:i,to:i};}}flush();c.restore();
  c.save();c.fillStyle='#52677c';c.textAlign=inside?'left':'right';c.font='9px Arial,sans-serif';c.fillText('RI',inside?left+4:left-5,yy+9);c.restore();
 }
 return {x,at,hasLast,hasSecondary,primaryLeft,primary,secondary,y,left,right,top,bottom};
}
function paint(m){
 if(m.riskTitle){const latest=state.start+state.count>=state.dates.length-.01&&state.hover===null,d=state.dates[Math.max(0,Math.min(state.dates.length-1,state.hover??Math.floor(state.start+state.count-1)))],label=latest?m.currentRisk?.label:riskAt(m,d);m.riskTitle.textContent=label?'RI '+label+(latest&&m.currentRisk?.stale?' *':''):'';m.riskTitle.style.color=label?riskIndexStyle(label).ink:'';}
 if(m.ddTitle)m.ddTitle.textContent=state.start+state.count>=state.dates.length-.01&&m.currentDrawdown?.percent<0?'DD en cours '+fmt(m.currentDrawdown.percent,2)+' %':'';
 const canvas=m.canvas,w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;const ratio=Math.min(devicePixelRatio||1,3);if(canvas.width!==Math.round(w*ratio)||canvas.height!==Math.round(h*ratio)){canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);}const c=canvas.getContext('2d');c.setTransform(ratio,0,0,ratio,0,0);c.clearRect(0,0,w,h);
 // The price grid and its markers stay fixed while the cursor moves.
 // Use one bitmap per current price chart. Draw directly on platforms without
 // OffscreenCanvas, during navigation freezes and while NQ tiles are decoding.
 const reusable=m.kind==='price'&&typeof OffscreenCanvas!=='undefined'&&!m.sliderMarkers;
 const key=reusable?[w,h,ratio,compact(),state.start,state.count,m.yZoom||1,h4ShowLabels].join('|'):null;
 let layout;
 if(key&&m.priceFrame?.key===key){
  const frame=m.priceFrame;
  c.save();c.setTransform(1,0,0,1,0,0);c.drawImage(frame.bitmap,0,0);c.restore();
  layout=frame.layout;
 }else{
  layout=paintBase(m,c,w,h);
  if(key&&layout&&!m.rasterPending){
   const bitmap=m.priceFrame?.bitmap||new OffscreenCanvas(canvas.width,canvas.height);
   if(bitmap.width!==canvas.width||bitmap.height!==canvas.height){bitmap.width=canvas.width;bitmap.height=canvas.height;}
   const copy=bitmap.getContext('2d');
   copy.clearRect(0,0,bitmap.width,bitmap.height);
   copy.drawImage(canvas,0,0);
   m.priceFrame={key,bitmap,layout};
  }else if(m.priceFrame)m.priceFrame.key=null;
 }
 if(!layout)return;
 const {x,at,hasLast,hasSecondary,primaryLeft,primary,secondary,y,left,right,top,bottom}=layout;
 // Price cursor guides stay above every annotation, including the YTD card.
 AWW_ANNUAL_VIEW.drawYtd(c,m,m.geom);
 if(state.hover!==null){const xx=x(state.hover);if(xx>=left&&xx<=right){c.strokeStyle='#567ba0';c.setLineDash([3,3]);c.beginPath();c.moveTo(xx,top);c.lineTo(xx,bottom);c.stroke();c.setLineDash([]);}}
 if(m.performance){
  drawEquityHover(c,m,m.geom,x,state.hover,state.dates[state.hover]);
  AWW_ANNUAL_VIEW.drawPeriods(c,m,m.geom,x,d=>Math.ceil(pos(d)),state.dates[state.hover],equityEntries(m).length>0);
 }
 if(m.h4Periods)AWW_ANNUAL_VIEW.drawH4Periods(c,m,m.geom,x,d=>Math.ceil(pos(d)),at(state.start-.5),at(state.start+state.count-.5),state.dates[state.hover]);
 drawLevelHover(c,m,m.geom,primary,secondary,hasSecondary,primaryLeft);
 m.metrics.replaceChildren();if(m.stats&&!m.performance&&!m.h4Periods){const s=m.stats;m.metrics.append(textNode('span',Number.isFinite(s.cagr)?(m.cagrLabel||'CAGR')+' '+fmt(s.cagr)+' %':'Perf. '+fmt(s.cumulativeReturnPct)+' %'),textNode('span','○ MDD '+fmt(s.maxDrawdown??s.maxDrawdownPct)+' %'),textNode('span','Période · '+date(s.from)+' — '+date(s.to)));}
 if(m.riskRibbon&&!compact()){const d=at(state.hover??Math.floor(state.start+state.count-1)),label=riskAt(m,d);if(label!==undefined)m.metrics.append(textNode('span','RI · '+(label||'indisponible')));}
 if(hasLast&&m.kind==='price'){
  for(const r of m.readouts||[]){const span=textNode('span',r.text);span.style.color=r.color;m.metrics.append(span);}
 }
 if(m.id==='equity')AWW_ANNUAL_VIEW.equityBaseLabel(c,m,m.geom,null,true);
 if(m.performance)drawEquityCard(c,m,m.geom);
 if(m.h4Periods)AWW_ANNUAL_VIEW.drawH4Card(c,m,m.geom,state.dates[Math.max(0,Math.ceil(state.start))],state.dates[Math.min(state.dates.length-1,Math.floor(state.start+state.count-1))],{compact:compact(),publicView:true});
 if(m.referenceMark&&m.h4Lines){
  const p=m.referenceMark;
  m.h4TurnTickVisible=AWW_HISTORY_MARKERS.drawLevelTick(c,m.geom,x(pos(p.date)),y(p.value),true,m.activatedLevelLayout);
 }
 updateLatestButton(m);
 if(m.id==='equity')AWW_ANNUAL_VIEW.drawEndGains(c,m,m.geom,m.endGainLayout||[]);
 if(m.h4AnnualReturns){
  const newYear=year=>Date.UTC(year,0,1);
  AWW_ANNUAL_VIEW.drawH4AnnualReturns(c,m,m.geom,
   year=>x(N.position(state.times,newYear(year))),
   year=>x(N.lower(state.times,newYear(year))-1));
 }
}
/** Describe this reader's actual handlers, not the PC's richer gestures.
 * Public charts pan/zoom time; only price charts resize via the right axis.
 * No rectangle zoom, vertical panning or double-click reset exists here.
 */
function chartGestureHelp(m){
 const rows=['Survol : lire la date et les valeurs.','Glisser : parcourir les dates.','Molette : zoomer dans le temps.'];
 if(m.kind==='price')rows.push('Axe droit : glisser pour ajuster les prix.');
 else if(m.id==='position')rows.push('Échelle : graduations fixes.');
 else if(m.performance)rows.push('Échelles : ajustement automatique selon les courbes cochées.');
 else if(m.id==='ad'||m.id==='hl')rows.push((m.id==='ad'?'A/D':'NH−NL')+' : échelle automatique.','Dow : échelle automatique.');
 else rows.push('Échelle : ajustement automatique.');
 return rows.join('\n');
}
function bind(m){const el=m.canvas;
 el.addEventListener('aww-chart-capture',()=>{state.hover=null;state.cursor=null;paint(m);});
 el.title='';el.dataset.chartHelp=chartGestureHelp(m);
 const xy=e=>{const r=el.getBoundingClientRect();return {x:e.clientX-r.left,y:e.clientY-r.top};};
 const fraction=x=>Math.max(0,Math.min(1,(x-m.geom.left)/m.geom.width));
 el.addEventListener('wheel',e=>{if(!m.geom)return;e.preventDefault();beginViewAction('wheel');zoom(Math.exp(Math.max(-200,Math.min(200,e.deltaY))*.002),fraction(xy(e).x));clearTimeout(viewHistory.timer);viewHistory.timer=setTimeout(endViewAction,400);},{passive:false});
 el.addEventListener('pointerdown',e=>{if(!m.geom||e.button!==0)return;beginViewAction('pointer');const p=xy(e);pointers.set(e.pointerId,p);el.setPointerCapture(e.pointerId);if(pointers.size===1)gesture={panel:m.id,x:p.x,y:p.y,start:state.start,count:state.count,yZoom:m.yZoom||1,mode:m.kind==='price'&&p.x>m.geom.right?'scale':null,moved:false};else if(pointers.size===2){const [a,b]=[...pointers.values()];gesture={panel:m.id,start:state.start,count:state.count,mode:'pinch',distance:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y)),center:state.start+fraction((a.x+b.x)/2)*state.count,moved:true};}});
 el.addEventListener('pointermove',e=>{if(!m.geom)return;const p=xy(e);if(!pointers.has(e.pointerId)){if(e.pointerType==='mouse'){state.cursor={panel:m.id,...p};state.hover=Math.max(0,Math.min(state.dates.length-1,Math.round(state.start+fraction(p.x)*state.count-.5)));schedule();}return;}
  pointers.set(e.pointerId,p);if(!gesture||gesture.panel!==m.id)return;
  if(pointers.size===2){e.preventDefault();const [a,b]=[...pointers.values()],dist=Math.max(1,Math.hypot(a.x-b.x,a.y-b.y)),count=gesture.count*gesture.distance/dist,anchor=fraction((a.x+b.x)/2);Object.assign(state,N.clamp(gesture.center-count*anchor,count,state.dates.length));gesture.moved=true;sync();return;}
  if(gesture.mode==='pinch')return;const dx=p.x-gesture.x,dy=p.y-gesture.y;if(gesture.mode==='scale'){e.preventDefault();gesture.moved=true;m.yZoom=Math.max(.1,Math.min(10,gesture.yZoom*Math.exp(dy*.008)));schedule();return;}if(!gesture.mode&&Math.max(Math.abs(dx),Math.abs(dy))>7)gesture.mode=e.pointerType==='touch'&&Math.abs(dy)>Math.abs(dx)?'scroll':'pan';
  if(gesture.mode==='pan'){e.preventDefault();gesture.moved=true;state.start=N.clamp(gesture.start-dx/m.geom.width*gesture.count,state.count,state.dates.length).start;state.hover=null;sync();}
 },{passive:false});
 const end=e=>{const p=xy(e);if(gesture&&!gesture.moved&&gesture.mode!=='scroll'){state.cursor={panel:m.id,...p};state.hover=Math.max(0,Math.min(state.dates.length-1,Math.round(state.start+fraction(p.x)*state.count-.5)));schedule();}pointers.delete(e.pointerId);if(el.hasPointerCapture(e.pointerId))el.releasePointerCapture(e.pointerId);if(!pointers.size){gesture=null;endViewAction();}};
 el.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse'&&!pointers.size){state.hover=null;schedule();}});
 el.addEventListener('pointerup',end);el.addEventListener('pointercancel',e=>{pointers.delete(e.pointerId);gesture=null;if(!pointers.size)endViewAction();});el.addEventListener('lostpointercapture',e=>{pointers.delete(e.pointerId);if(!pointers.size){gesture=null;endViewAction();}});
 el.addEventListener('keydown',e=>{if(['ArrowLeft','ArrowRight','+','=','-','Home','End'].includes(e.key)){e.preventDefault();endViewAction();if(e.key==='+'||e.key==='=')zoomRight(.7);else if(e.key==='-')zoomRight(1.4);else{state.start=e.key==='Home'?0:e.key==='End'?state.dates.length-state.count:state.start+(e.key==='ArrowLeft'?-1:1)*Math.max(1,state.count*.1);sync();}}});
}
function syncViewButtons(){
 for(const [attr,id] of [['index','index'],['timeframe','unit']])document.querySelectorAll('[data-'+attr+']').forEach(b=>{const on=b.dataset[attr]===$(id).value;b.classList.toggle('active',on);b.setAttribute('aria-pressed',String(on));});
}
$('index').onchange=()=>{scenarios();return loadView(false,null,true);};
document.querySelectorAll('[data-index]').forEach(b=>b.onclick=()=>{if($('index').value===b.dataset.index)return;$('index').value=b.dataset.index;$('index').onchange();});
document.querySelectorAll('[data-timeframe]').forEach(b=>b.onclick=()=>{if($('unit').value===b.dataset.timeframe)return;$('unit').value=b.dataset.timeframe;return $('unit').onchange();});
const h4Button=document.querySelector?.('button[data-timeframe="h4"]');
h4Button?.addEventListener?.('pointerenter',warmNasdaqH4);
h4Button?.addEventListener?.('focus',warmNasdaqH4);
$('unit').onchange=async()=>{
 const previous=state.view?.tf,next=$('unit').value;
 const periodYears=AWW_ANNUAL_VIEW.entryPeriod(previous,next);
 // Apply the horizon before the first paint/history entry, inside loadView's
 // request guard; an older async selection cannot reframe a newer one.
 scenarios();await loadView(false,periodYears,next==='h4'&&previous!=='h4');
};
$('scenario').onchange=()=>loadView();
$('h4-variant').onchange=()=>loadView();
$('system-1').onclick=()=>setSystem('sys1');$('system-2').onclick=()=>setSystem('sys2');
$('since-year').onchange=()=>sinceYear($('since-year').value);$('end-year').onchange=()=>endAtYear($('end-year').value);
document.querySelectorAll('[data-years]').forEach(b=>b.onclick=()=>years(b.dataset.years));$('zoom-in').onclick=()=>zoomRight(.7);$('zoom-out').onclick=()=>zoomRight(1.4);
$('view-back').onclick=()=>moveViewHistory(-1);$('view-forward').onclick=()=>moveViewHistory(1);
$('apply').onclick=()=>{endViewAction();const from=$('from').value,to=$('to').value,range=N.windowFor(state.dates,from,to);if(!from||!to||from>to||!range){setStatus('Choisis deux dates dans l’historique disponible.');return;}Object.assign(state,range);state.hover=null;setStatus('');sync();};
// The phone toolbar stays above the collapsible market controls. On desktop,
// both year selectors stay next to Afficher.
// Same fixed-height banner contract as the private application. Measure once
// per resize using the real controls; no clone, recreated handlers or new IDs.
function placeResponsiveControls(){
 if(!document.querySelector)return;
 const header=document.querySelector('header'),main=document.querySelector('main'),controls=$('controls');
 if(!header?.getBoundingClientRect||!main?.prepend||!controls?.classList)return;
 const previousFold=header.dataset.folded,previousOpen=controls.open;
 let fold=compact();
 if(!fold){
  header.dataset.folded='false';
  header.append(controls);controls.open=true;controls.classList.add('controls-measure');
  const css=getComputedStyle(header),brand=$('brand');
  const required=controls.scrollWidth+brand.scrollWidth+$('refresh-image').offsetWidth+2*parseFloat(css.columnGap||12)+parseFloat(css.paddingLeft)+parseFloat(css.paddingRight);
  controls.classList.remove('controls-measure');fold=required>header.clientWidth;
 }
 const changed=previousFold!==String(fold);
 const navigation=$('mobile-navigation'),quick=$('quick-controls'),site=document.querySelector('.site-controls');
 if(compact()){if(quick.parentElement!==navigation)navigation.append(quick);if(controls.parentElement!==navigation)navigation.append(controls);}
 else {if(quick.parentElement!==site)site.append(quick);if(fold&&controls.parentElement!==main)main.prepend(controls);}
 if(fold){controls.open=changed?false:previousOpen;}
 else controls.open=true;
 header.dataset.folded=String(fold);header.dataset.toolbarReady='true';
}
let mobileHistoryControl;
function placeHistoryControl(){
 const phone=compact();
 if(phone!==mobileHistoryControl){(phone?$('refresh-actions'):$('quick-controls')).append($('coverage'));mobileHistoryControl=phone;}
}
// Only an explicit refresh restores this tab's display. Fetch a fresh catalog on every reload.
const refreshKey='aww-public-refresh';
let saved;
try{
 const raw=sessionStorage.getItem(refreshKey);
 sessionStorage.removeItem(refreshKey);
 if(raw)saved=JSON.parse(raw);
}catch{}
const refreshButton=$('refresh-image');
refreshButton.onclick=()=>{
 if(refreshButton.disabled)return;
 refreshButton.disabled=true;
 refreshButton.setAttribute('aria-busy','true');
 const snapshot={mode:document.documentElement.classList.contains('aww-detail')?'detail':'classic'};
 if(state.view&&state.dates.length){
  const first=Math.floor(state.start),last=Math.ceil(state.start+state.count)-1;
  const anchor=[...document.querySelectorAll('#charts article')].find(p=>p.getBoundingClientRect().bottom>100);
  Object.assign(snapshot,{viewId:state.view.id,system:state.cashSystem,h4Variant:$('h4-variant').checked,
   from:state.dates[first],to:state.dates[last],start:state.start,count:state.count,calendar:state.view.calendar,
   preset:state.periodPreset,labels:h4ShowLabels,open:$('controls').open,scroll:scrollY,
   scales:state.panels.map(m=>[m.id,m.yZoom||1]),dyn:!equityView.hidden.has('dyn'),hidden:[...equityView.hidden],singleScale:equityView.singleScale,
   anchor:anchor?.dataset.panel,top:anchor?.getBoundingClientRect().top});
 }
 try{sessionStorage.setItem(refreshKey,JSON.stringify(snapshot));}catch{}
 requestAnimationFrame(()=>requestAnimationFrame(()=>location.reload()));
};
addEventListener('pageshow',()=>{refreshButton.disabled=false;refreshButton.removeAttribute('aria-busy');});
async function openCatalog(catalog){
 if(catalog.schemaVersion!==1)throw Error('Version de données incompatible');
 state.catalog=catalog;
 const selected=catalog.views.find(v=>v.id===saved?.viewId);
 $('h4-variant').checked=saved?.h4Variant??(selected?.index==='ndx'&&selected.tf==='h4'?Boolean(selected.variant):true);
 if(!selected){
  $('index').value='ndx';$('unit').value='weekly';
  scenarios();return loadView(true);
 }
 $('index').value=selected.index;$('unit').value=selected.tf;
 state.cashSystem=saved.system;h4ShowLabels=saved.labels;
 equityView.hidden=new Set(saved.hidden);
 if(saved.dyn!==true)equityView.hidden.add('dyn');
 equityView.singleScale=saved.singleScale;
 scenarios();$('scenario').value=selected.scenario;
 if($('public-header').dataset.folded==='true')$('controls').open=saved.open;
 await loadView(false,null,false,saved);
 if(state.view?.id!==selected.id)return;
 requestAnimationFrame(()=>requestAnimationFrame(()=>{
  const anchor=[...document.querySelectorAll('#charts article')].find(p=>p.dataset.panel===saved.anchor);
  scrollTo({top:anchor?scrollY+anchor.getBoundingClientRect().top-saved.top:saved.scroll,behavior:'instant'});
 }));
}
placeHistoryControl();placeResponsiveControls();
addEventListener('resize',()=>{syncDirectionText();placeHistoryControl();placeResponsiveControls();updatePeriodControls();schedule();});addEventListener('blur',()=>{gesture=null;pointers.clear();endViewAction();});
// Public price charts always use the semi-logarithmic display.
const startup=saved?.viewId?.match(/^(ndx|spx|dow)-(daily|weekly|h4)-/);
if(startup){$('index').value=startup[1];$('unit').value=startup[2];}
if(compact())$('controls').open=Boolean(startup&&saved.open);
scenarios();syncViewButtons();updatePeriodControls();
json('catalog.json').then(catalog=>{const opened=openCatalog(catalog);
/* AWW · lecture progressive. Le moteur et les commandes détaillées restent dans leur document d’origine. */
;(() => {
 'use strict';
 if(typeof document==='undefined'||!document.body)return;
 const reveal=()=>document.documentElement.classList?.add?.('aww-started');
 if(!window.CSSStyleSheet||!CSSStyleSheet.prototype.replaceSync){reveal();return;}
 const adapter=(()=>{
const index=['ndx','spx','dow'],unit=['weekly-classic','daily-classic','h4-vr'];
const view=id=>state.catalog.views.find(x=>x.id===id);
const get=(id,i)=>chunk(view(id).panels[i]);
const prices=index.map(()=>[[],[],[]]);
const riskByDate=index.map(()=>[]);
function risk(k,i,t,list){
 const labels=riskByDate[i][t];
 return list.map(([day])=>[day,labels?.get(day)??null]);
}
let date;
async function ensure(i,t){
 if(prices[i][t].length)return;
 const p=await get(index[i]+'-'+unit[t],0);
 if(t!==2)riskByDate[i][t]=new Map(p.riskRibbon||[]);
 prices[i][t]=p.candles.filter(r=>t===2||r[0]<=date&&!r[5]).map(r=>r.slice(0,5));
 if(!prices[i][t].length)throw Error('Série indisponible');
}
async function load(){
 const daily='ndx-daily-classic',weekly='ndx-weekly-classic';
 const [equity,pos1,pos2,...indicators]=await Promise.all([get(daily,6),get('ndx-daily-sys1',5),get(daily,5),...[1,2,3,4].map(i=>get(weekly,i))]);
 date=equity.dynCapital.at(-1)[0];
 await Promise.all([ensure(0,0),ensure(1,0),ensure(2,0),ensure(0,1)]);
 const crop=rows=>rows.filter(r=>r[0]<=date);
 const models={dyn:{curve:equity.dynCapital,actions:operations(equity.operations,date),journal:[]}};
 for(const [i,p] of [pos1,pos2].entries()){
  const a=crop(p.series[0].points),values=new Map(a),actions=[];
  for(let j=1;j<a.length;j++)if(a[j][1]!==a[j-1][1])actions.push({date:a[j][0],before:a[j-1][1]/100,after:a[j][1]/100});
  models[i?'sys2':'sys1']={curve:crop(equity.series[i+1].points).map(([d,v])=>[d,v,(values.get(d)??0)/100]),actions,journal:[]};
 }
 const ind=indicators.slice(0,3).map(p=>crop(p.series[0].points).slice(-120));
 const val=indicators[3].series,pe=new Map(val[0].points);
 ind.push(crop(val.at(-1).points).slice(-120).filter(r=>pe.get(r[0])>0).map(([d,v])=>[d,v*20/pe.get(d)]));
 return {date,models,ind,hold:crop(equity.series[0].points),prices};
}
function sections(){
 return [['Graphiques et historiques',[['price','Graphique complet'],['ad','Ligne A/D'],['hl','Nouveaux hauts et bas'],['net','Participation'],['valuation','Valorisation'],['position','Position'],['equity','Capital et bilans annuels']]],['Consultation',[['h4','Graphiques 4 heures'],['top','Période, marchés et filtres']]]];
}
async function open(id,idx,tf,model){
 if(id==='top'){$('controls').open=true;return}
 if(id==='h4'||id==='h4equity')tf='h4';
 if(id==='equity'||id==='position'){idx='ndx';if(tf==='h4')tf='weekly'}
 const showDyn=model==='dyn'&&idx==='ndx'&&tf!=='h4'&&equityView.hidden.has('dyn');
 if(showDyn)equityView.hidden.delete('dyn');
 const system=model==='sys1'?'sys1':'sys2';
 if((idx==='ndx'&&tf==='h4'&&state.view?.scenario!=='aww')||showDyn||state.view?.tf!==tf||state.view?.index!==idx||state.cashSystem!==system){
  $('index').value=idx;$('unit').value=tf;state.cashSystem=system;scenarios();
  if(tf==='h4'&&idx==='ndx')$('scenario').value='aww';
  await loadView();
 }
 if(id==='h4equity')id='equity';
 return id==='h4'||id==='price'?document.querySelector('#charts .panel.price'):document.querySelector('#charts [data-panel="'+id+'"]');
}
// One row per simulated execution. Preserve same-bar and same-day order.
function operations(rows,end){
 const names={channel:'Fausse cassure',reload:'Recharge',bam:'Achat BAM',part:'Prise partielle',sl:'Sortie sur stop',
  out:'Retour en liquidités',target:'Objectif atteint',cover:'Rachat de la position',coverBam:'Rachat sur BAM',
  reverse:'Sortie avant inversion',relay:'Relais de position',regime:'Changement de régime',
  opposite:'Cassure opposée',splice:'Raccord des historiques'};
 let before=0;
 return (rows||[]).filter(r=>r[0]<=end).map(([date,code,sign,price,size],index)=>{
  const type=['in','channel','reload','bam'].includes(code)?'entry':code==='part'?'tp':'exit';
  const after=type==='exit'?0:sign;
  const what=code==='in'?(sign>0?'Entrée à la hausse':'Entrée à la baisse'):
   code==='channel'?names.channel+(sign>0?' · Hausse':' · Baisse'):names[code];
  const event={date,code,sign,price,size,before,after,what,type,order:index+1};
  before=after;
  return event;
 });
}
const h4Cache=new Map();
async function intraday(){
 const id='ndx-h4-aww'+($('h4-variant').checked&&view('ndx-h4-aww-alt')?'-alt':'');
 if(h4Cache.has(id))return h4Cache.get(id);
 const [price,position,capital,calendar]=await Promise.all([get(id,0),get(id,5),get(id,6),chunk(view(id).calendar)]);
 const bars=price.candles.filter(r=>!r[5]).map(r=>r.slice(0,5)),end=bars.at(-1)[0];
 const events=operations(capital.operations,end);
 const current=(position.series[0].points.findLast(p=>p[0]<=end)?.[1]??0)/100;
 const [base,sized]=capital.series.map(series=>series.points),curve=[];
 let i=0;
 for(let j=0;j<sized.length;j++){
  const [d,v]=sized[j];if(d>end)break;
  while(i<calendar.length&&calendar[i]<d)i++;
  if(calendar[i]!==d||base[j]?.[0]!==d)throw Error('Calendrier du capital incomplet');
  curve.push([d,v,base[j][1],i]);
 }
 const variant=id.endsWith('-alt');
 const result={bars,events,curve,variant,stats:capital.stats,position:current,caption:'Régime AWW · '+h4ModelName(variant),
  context:variant?'C2 · 120 barres ×4/×2 · frais inclus':'C2 · Cassure ATR ×5 · hors frais',risk:'Le journal montre les opérations simulées, y compris les entrées et sorties dans une même barre. Les heures indiquent le début de la barre en temps universel (UTC).'};
 h4Cache.set(id,result);return result;
}
// Lecture des seules étiquettes déjà publiées. Aucune règle de calcul privée.
const lectureDcaCache=new Map();
async function dca(k,tf){
 if(!['sys1','sys2'].includes(k)||![0,1].includes(tf))return null;
 const id='ndx-'+(tf?'daily':'weekly')+'-'+(k==='sys1'?'sys1':'classic');
 if(!view(id))return null;
 if(!lectureDcaCache.has(id)){
  const request=get(id,0).then(p=>p.dca?.length?new Map(p.dca.map(([day,label])=>[day,label])):null);
  lectureDcaCache.set(id,request);
  request.catch(()=>lectureDcaCache.delete(id));
 }
 return lectureDcaCache.get(id);
}
return {load,ensure,open,sections,intraday,dca,risk};

 })();
 (async()=>{
 const priv=false,ICONS={"ChartNoAxesCombined":"<path d=\"M12 16v5\"/><path d=\"M16 14.639V21\"/><path d=\"M20 10.656V21\"/><path d=\"m22 3-8.646 8.646a.5.5 0 0 1-.708 0L9.354 8.354a.5.5 0 0 0-.707 0L2 15\"/><path d=\"M4 18.463V21\"/><path d=\"M8 14.656V21\"/>","ChartSpline":"<path d=\"M3 3v16a2 2 0 0 0 2 2h16\"/><path d=\"M7 16c.5-2 1.5-7 4-7 2 0 2 3 4 3 2.5 0 4.5-5 5-7\"/>","BookOpenText":"<path d=\"M12 5v16\"/><path d=\"M16 13h2\"/><path d=\"M16 9h2\"/><path d=\"M20.001 19A2 2 0 0 0 22 17V5a2 2 0 0 0-1.999-2L16 3.002A5 5 0 0 0 12 5a5 5 0 0 0-4-2H4a2 2 0 0 0-2 2v12a2 2 0 0 0 1.999 2H8a5 5 0 0 1 4 2 5 5 0 0 1 4-2z\"/><path d=\"M6 13h2\"/><path d=\"M6 9h2\"/>","FlaskConical":"<path d=\"M14 2v6a2 2 0 0 0 .245.96l5.51 10.08A2 2 0 0 1 18 22H6a2 2 0 0 1-1.755-2.96l5.51-10.08A2 2 0 0 0 10 8V2\"/><path d=\"M6.453 15h11.094\"/><path d=\"M8.5 2h7\"/>","GraduationCap":"<path d=\"M21.42 10.922a1 1 0 0 0-.019-1.838L12.83 5.18a2 2 0 0 0-1.66 0L2.6 9.08a1 1 0 0 0 0 1.832l8.57 3.908a2 2 0 0 0 1.66 0z\"/><path d=\"M22 10v6\"/><path d=\"M6 12.5V16a6 3 0 0 0 12 0v-3.5\"/>","Server":"<rect width=\"20\" height=\"8\" x=\"2\" y=\"2\" rx=\"2\" ry=\"2\"/><rect width=\"20\" height=\"8\" x=\"2\" y=\"14\" rx=\"2\" ry=\"2\"/><line x1=\"6\" x2=\"6.01\" y1=\"6\" y2=\"6\"/><line x1=\"6\" x2=\"6.01\" y1=\"18\" y2=\"18\"/>","Globe":"<circle cx=\"12\" cy=\"12\" r=\"10\"/><path d=\"M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20\"/><path d=\"M2 12h20\"/>","PanelsTopLeft":"<rect width=\"18\" height=\"18\" x=\"3\" y=\"3\" rx=\"2\"/><path d=\"M3 9h18\"/><path d=\"M9 21V9\"/>","CalendarDays":"<path d=\"M8 2v3\"/><path d=\"M16 2v3\"/><rect x=\"3\" y=\"3\" width=\"18\" height=\"18\" rx=\"2\"/><path d=\"M3 9h18\"/><path d=\"M8 13h.01\"/><path d=\"M12 13h.01\"/><path d=\"M16 13h.01\"/><path d=\"M8 17h.01\"/><path d=\"M12 17h.01\"/><path d=\"M16 17h.01\"/>","SlidersHorizontal":"<path d=\"M10 5H3\"/><path d=\"M12 19H3\"/><path d=\"M14 3v4\"/><path d=\"M16 17v4\"/><path d=\"M21 12h-9\"/><path d=\"M21 19h-5\"/><path d=\"M21 5h-7\"/><path d=\"M8 10v4\"/><path d=\"M8 12H3\"/>","CircleHelp":"<circle cx=\"12\" cy=\"12\" r=\"10\"/><path d=\"M9 9.5a3 2.5 0 0 1 6 0c0 2-2 2-3 3.5\"/><path d=\"M12 17h.01\"/>","ChevronRight":"<path d=\"m9 18 6-6-6-6\"/>","ChevronDown":"<path d=\"m6 9 6 6 6-6\"/>","ArrowRight":"<path d=\"M5 12h14\"/><path d=\"m12 5 7 7-7 7\"/>","ArrowLeft":"<path d=\"m12 19-7-7 7-7\"/><path d=\"M19 12H5\"/>","Info":"<circle cx=\"12\" cy=\"12\" r=\"10\"/><path d=\"M12 16v-4\"/><path d=\"M12 8h.01\"/>","ArrowDownRight":"<path d=\"m7 7 10 10\"/><path d=\"M17 7v10H7\"/>","ArrowUpRight":"<path d=\"M7 7h10v10\"/><path d=\"M7 17 17 7\"/>","Clock3":"<circle cx=\"12\" cy=\"12\" r=\"10\"/><path d=\"M12 6v6h4\"/>","Clock4":"<circle cx=\"12\" cy=\"12\" r=\"10\"/><path d=\"M12 6v6l4 2\"/>","CandlestickChart":"<path d=\"M9 5v4\"/><rect width=\"4\" height=\"6\" x=\"7\" y=\"9\" rx=\"1\"/><path d=\"M9 15v2\"/><path d=\"M17 3v2\"/><rect width=\"4\" height=\"8\" x=\"15\" y=\"5\" rx=\"1\"/><path d=\"M17 13v3\"/><path d=\"M3 3v16a2 2 0 0 0 2 2h16\"/>","ChartCandlestick":"<path d=\"M9 5v4\"/><rect width=\"4\" height=\"6\" x=\"7\" y=\"9\" rx=\"1\"/><path d=\"M9 15v2\"/><path d=\"M17 3v2\"/><rect width=\"4\" height=\"8\" x=\"15\" y=\"5\" rx=\"1\"/><path d=\"M17 13v3\"/><path d=\"M3 3v16a2 2 0 0 0 2 2h16\"/>","Layers":"<path d=\"M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83z\"/><path d=\"M2 12a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 12\"/><path d=\"M2 17a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 17\"/>","Settings2":"<path d=\"M14 17H5\"/><path d=\"M19 7h-9\"/><circle cx=\"17\" cy=\"17\" r=\"3\"/><circle cx=\"7\" cy=\"7\" r=\"3\"/>","BookOpen":"<path d=\"M12 5v16\"/><path d=\"M20.001 19A2 2 0 0 0 22 17V5a2 2 0 0 0-1.999-2L16 3.002A5 5 0 0 0 12 5a5 5 0 0 0-4-2H4a2 2 0 0 0-2 2v12a2 2 0 0 0 1.999 2H8a5 5 0 0 1 4 2 5 5 0 0 1 4-2z\"/>","ScanSearch":"<path d=\"M3 7V5a2 2 0 0 1 2-2h2\"/><path d=\"M17 3h2a2 2 0 0 1 2 2v2\"/><path d=\"M21 17v2a2 2 0 0 1-2 2h-2\"/><path d=\"M7 21H5a2 2 0 0 1-2-2v-2\"/><circle cx=\"12\" cy=\"12\" r=\"3\"/><path d=\"m16 16-1.9-1.9\"/>","Binoculars":"<path d=\"M10 10h4\"/><path d=\"M19 7V4a1 1 0 0 0-1-1h-2a1 1 0 0 0-1 1v3\"/><path d=\"M20 21a2 2 0 0 0 2-2v-3.851c0-1.39-2-2.962-2-4.829V8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v11a2 2 0 0 0 2 2z\"/><path d=\"M22 16H2\"/><path d=\"M4 21a2 2 0 0 1-2-2v-3.851c0-1.39 2-2.962 2-4.829V8a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v11a2 2 0 0 1-2 2z\"/><path d=\"M9 7V4a1 1 0 0 0-1-1H6a1 1 0 0 0-1 1v3\"/>","Calculator":"<rect width=\"16\" height=\"20\" x=\"4\" y=\"2\" rx=\"2\"/><line x1=\"8\" x2=\"16\" y1=\"6\" y2=\"6\"/><line x1=\"16\" x2=\"16\" y1=\"14\" y2=\"18\"/><path d=\"M16 10h.01\"/><path d=\"M12 10h.01\"/><path d=\"M8 10h.01\"/><path d=\"M12 14h.01\"/><path d=\"M8 14h.01\"/><path d=\"M12 18h.01\"/><path d=\"M8 18h.01\"/>","TrendingUp":"<path d=\"M16 7h6v6\"/><path d=\"m22 7-8.5 8.5-5-5L2 17\"/>","TrendingDown":"<path d=\"M16 17h6v-6\"/><path d=\"m22 17-8.5-8.5-5 5L2 7\"/>","Pause":"<rect x=\"14\" y=\"3\" width=\"5\" height=\"18\" rx=\"1\"/><rect x=\"5\" y=\"3\" width=\"5\" height=\"18\" rx=\"1\"/>","Flag":"<path d=\"M4 22V4a1 1 0 0 1 .4-.8A6 6 0 0 1 8 2c3 0 5 2 7.333 2q2 0 3.067-.8A1 1 0 0 1 20 4v10a1 1 0 0 1-.4.8A6 6 0 0 1 16 16c-3 0-5-2-8-2a6 6 0 0 0-4 1.528\"/>","ShieldCheck":"<path d=\"M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z\"/><path d=\"m9 12 2 2 4-4\"/>","Minimize2":"<path d=\"m14 10 7-7\"/><path d=\"M20 10h-6V4\"/><path d=\"m3 21 7-7\"/><path d=\"M4 14h6v6\"/>","Maximize2":"<path d=\"M15 3h6v6\"/><path d=\"m21 3-7 7\"/><path d=\"m3 21 7-7\"/><path d=\"M9 21H3v-6\"/>","CalendarRange":"<rect x=\"3\" y=\"3\" width=\"18\" height=\"18\" rx=\"2\"/><path d=\"M16 2v3\"/><path d=\"M3 9h18\"/><path d=\"M8 2v3\"/><path d=\"M17 13h-6\"/><path d=\"M13 17H7\"/><path d=\"M7 13h.01\"/><path d=\"M17 17h.01\"/>","Wallet":"<path d=\"M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1\"/><path d=\"M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4\"/>","Search":"<path d=\"m21 21-4.34-4.34\"/><circle cx=\"11\" cy=\"11\" r=\"8\"/>","Coins":"<path d=\"M13.744 17.736a6 6 0 1 1-7.48-7.48\"/><path d=\"M15 6h1v4\"/><path d=\"m6.134 14.768.866-.5 2 3.464\"/><circle cx=\"16\" cy=\"8\" r=\"6\"/>","Compass":"<circle cx=\"12\" cy=\"12\" r=\"10\"/><path d=\"m16.24 7.76-1.804 5.411a2 2 0 0 1-1.265 1.265L7.76 16.24l1.804-5.411a2 2 0 0 1 1.265-1.265z\"/>","Activity":"<path d=\"M22 12h-2.48a2 2 0 0 0-1.93 1.46l-2.35 8.36a.25.25 0 0 1-.48 0L9.24 2.18a.25.25 0 0 0-.48 0l-2.35 8.36A2 2 0 0 1 4.49 12H2\"/>","X":"<path d=\"M18 6 6 18\"/><path d=\"m6 6 12 12\"/>","RotateCcw":"<path d=\"M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8\"/><path d=\"M3 3v5h5\"/>","Lightbulb":"<path d=\"M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5\"/><path d=\"M9 18h6\"/><path d=\"M10 22h4\"/>","Database":"<ellipse cx=\"12\" cy=\"5\" rx=\"9\" ry=\"3\"/><path d=\"M3 5v14a9 3 0 0 0 18 0V5\"/><path d=\"M3 12a9 3 0 0 0 18 0\"/>","Timer":"<line x1=\"10\" x2=\"14\" y1=\"2\" y2=\"2\"/><line x1=\"12\" x2=\"15\" y1=\"14\" y2=\"11\"/><circle cx=\"12\" cy=\"14\" r=\"8\"/>"}
;
/*
Copyright 2014 The DM Sans Project Authors (https://github.com/googlefonts/dm-fonts) DMSans-Italic[opsz,wght].ttf: Copyright 2014 The DM Sans Project Authors (https://github.com/googlefonts/dm-fonts)

This Font Software is licensed under the SIL Open Font License, Version 1.1.
This license is copied below, and is also available with a FAQ at:
http://scripts.sil.org/OFL


—————————————————————————————-
SIL OPEN FONT LICENSE Version 1.1 - 26 February 2007
—————————————————————————————-

PREAMBLE
The goals of the Open Font License (OFL) are to stimulate worldwide
development of collaborative font projects, to support the font creation
efforts of academic and linguistic communities, and to provide a free and
open framework in which fonts may be shared and improved in partnership
with others.

The OFL allows the licensed fonts to be used, studied, modified and
redistributed freely as long as they are not sold by themselves. The
fonts, including any derivative works, can be bundled, embedded,
redistributed and/or sold with any software provided that any reserved
names are not used by derivative works. The fonts and derivatives,
however, cannot be released under any other type of license. The
requirement for fonts to remain under this license does not apply
to any document created using the fonts or their derivatives.

DEFINITIONS
"Font Software" refers to the set of files released by the Copyright
Holder(s) under this license and clearly marked as such. This may
include source files, build scripts and documentation.

"Reserved Font Name" refers to any names specified as such after the
copyright statement(s).

"Original Version" refers to the collection of Font Software components as
distributed by the Copyright Holder(s).

"Modified Version" refers to any derivative made by adding to, deleting,
or substituting — in part or in whole — any of the components of the
Original Version, by changing formats or by porting the Font Software to a
new environment.

"Author" refers to any designer, engineer, programmer, technical
writer or other person who contributed to the Font Software.

PERMISSION & CONDITIONS
Permission is hereby granted, free of charge, to any person obtaining
a copy of the Font Software, to use, study, copy, merge, embed, modify,
redistribute, and sell modified and unmodified copies of the Font
Software, subject to the following conditions:

1) Neither the Font Software nor any of its individual components,
in Original or Modified Versions, may be sold by itself.

2) Original or Modified Versions of the Font Software may be bundled,
redistributed and/or sold with any software, provided that each copy
contains the above copyright notice and this license. These can be
included either as stand-alone text files, human-readable headers or
in the appropriate machine-readable metadata fields within text or
binary files as long as those fields can be easily viewed by the user.

3) No Modified Version of the Font Software may use the Reserved Font
Name(s) unless explicit written permission is granted by the corresponding
Copyright Holder. This restriction only applies to the primary font name as
presented to the users.

4) The name(s) of the Copyright Holder(s) or the Author(s) of the Font
Software shall not be used to promote, endorse or advertise any
Modified Version, except to acknowledge the contribution(s) of the
Copyright Holder(s) and the Author(s) or with their explicit written
permission.

5) The Font Software, modified or unmodified, in part or in whole,
must be distributed entirely under this license, and must not be
distributed under any other license. The requirement for fonts to
remain under this license does not apply to any document created
using the Font Software.

TERMINATION
This license becomes null and void if any of the above conditions are
not met.

DISCLAIMER
THE FONT SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND,
EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO ANY WARRANTIES OF
MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT
OF COPYRIGHT, PATENT, TRADEMARK, OR OTHER RIGHT. IN NO EVENT SHALL THE
COPYRIGHT HOLDER BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY,
INCLUDING ANY GENERAL, SPECIAL, INDIRECT, INCIDENTAL, OR CONSEQUENTIAL
DAMAGES, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING
FROM, OUT OF THE USE OR INABILITY TO USE THE FONT SOFTWARE OR FROM
OTHER DEALINGS IN THE FONT SOFTWARE.

ISC License

Copyright (c) 2026 Lucide Icons and Contributors

Permission to use, copy, modify, and/or distribute this software for any
purpose with or without fee is hereby granted, provided that the above
copyright notice and this permission notice appear in all copies.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES
WITH REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF
MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR
ANY SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES
WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN
ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF
OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.

—-

The following Lucide icons are derived from the Feather project:

airplay, alert-circle, alert-octagon, alert-triangle, aperture, arrow-down-circle, arrow-down-left, arrow-down-right, arrow-down, arrow-left-circle, arrow-left, arrow-right-circle, arrow-right, arrow-up-circle, arrow-up-left, arrow-up-right, arrow-up, at-sign, calendar, cast, check, chevron-down, chevron-left, chevron-right, chevron-up, chevrons-down, chevrons-left, chevrons-right, chevrons-up, circle, clipboard, clock, code, columns, command, compass, corner-down-left, corner-down-right, corner-left-down, corner-left-up, corner-right-down, corner-right-up, corner-up-left, corner-up-right, crosshair, database, divide-circle, divide-square, dollar-sign, download, external-link, feather, frown, hash, headphones, help-circle, info, italic, key, layout, life-buoy, link-2, link, loader, lock, log-in, log-out, maximize, meh, minimize, minimize-2, minus-circle, minus-square, minus, monitor, moon, more-horizontal, more-vertical, move, music, navigation-2, navigation, octagon, pause-circle, percent, plus-circle, plus-square, plus, power, radio, rss, search, server, share, shopping-bag, sidebar, smartphone, smile, square, table-2, tablet, target, terminal, trash-2, trash, triangle, tv, type, upload, x-circle, x-octagon, x-square, x, zoom-in, zoom-out

The MIT License (MIT) (for the icons listed above)

Copyright (c) 2013-present Cole Bemis

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

*/
const FONT_DATA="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";
const CSS_TEXT="*{box-sizing:border-box}\n:host{--ink:#122f40;--sub:#596e7c;--light:#eff3f5;--line:#dce5e9;--bg:#f4f7f9;--green:#007f70;--sea:#008d7b;--mint:#e4f6f1;--red:#b3414b;--neg:#fff0ef;--amber:#e5982d;--rad:17px}\n#shell{background:var(--bg);color:var(--ink);font:15px/1.5 AWWLecture,system-ui,sans-serif;margin:0;-webkit-font-smoothing:antialiased;font-variant-numeric:tabular-nums}\nbutton,select,input{font:inherit;color:inherit;min-width:0}\nbutton,summary,select{cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent}\nbutton{border:none;background:none;display:inline-flex;align-items:center;justify-content:center;gap:8px;line-height:1.28;font-size:14px;font-weight:630;letter-spacing:-.1px;padding:0;transition:background .16s,color .16s,border-color .16s}\nbutton:hover{color:var(--green)}button:disabled{opacity:.55;cursor:progress}\n:focus-visible{outline:3px solid #26aea9;outline-offset:3px}\nsvg{display:block;flex-shrink:0}b,strong{font-weight:700}h1,h2,h3,p{margin:0}h1{font-size:clamp(26px,2.4vw,36px);line-height:1.18;letter-spacing:-1.4px;font-weight:700}h2{font-size:21px;letter-spacing:-.65px;line-height:1.3}h3{font-size:17px;letter-spacing:-.3px}p{color:var(--sub);line-height:1.6}small,.small,.muted{color:var(--sub);font-size:13px;font-weight:480}small{display:block}button small{font-weight:530}a{color:var(--green)}\n[hidden]{display:none!important}.row,.between,.actions,.pills,.brand,.top,.nav,.head,.tools,.date,.legend,.foot,.ln,.marker,.txt,.delta,.xhead,.chartEnd,.title{display:flex;align-items:center;gap:10px}.between,.head,.top,.xhead,.chartEnd,.foot{justify-content:space-between}.wrap{max-width:1452px;width:92%;margin:auto}.row.wrapline,.wrapline{flex-wrap:wrap}\n.mast{background:#102a38;color:white}.top{height:74px}.brand{gap:10px;color:white;font-size:26px;font-weight:800;letter-spacing:-1.35px}.brand:hover{color:white}.brand svg{width:44px}\n.nav{gap:clamp(4px,1vw,21px);height:100%;margin-left:clamp(8px,2.4vw,50px);margin-right:auto}.nav button{height:100%;padding:0 10px;color:#c0cfd6;position:relative;font-size:14.5px;font-weight:550;gap:9px}.nav button:hover,.nav button.on{color:white}.nav .on svg{color:#62e3c2}.nav .on:after{content:'';position:absolute;bottom:0;left:8px;right:8px;background:#67e5c4;height:3px;border-radius:4px 4px 0 0}.env{color:#d7e3e7;font-size:13px;font-weight:550;gap:7px}.env:hover{color:white}.env svg{color:#8edaca}.classic{color:white;background:#ffffff0d;border:1px solid #ffffff36;border-radius:9px;padding:9px 13px;font-size:13px;font-weight:550}.classic:hover{background:#ffffff1a;color:white}.tools{gap:19px}\n.head{margin:30px 0 23px}.date{font-size:13.5px;color:var(--sub);font-weight:480;gap:7px;margin-top:7px}.date svg{color:#6b808d}\n.pills,.btn,.square{background:white;border:1px solid #d5e0e5;border-radius:10px;padding:4px;box-shadow:0 1px 2px #122f4005}.pills{gap:3px}.pills button,.tabs button{border-radius:7px;min-height:32px;font-size:13px;padding:0 13px;color:var(--sub);gap:6px;white-space:nowrap}.pills button.on,.tabs button.on{background:var(--mint);color:#006d60}.pills button:not(.on):hover,.tabs button:not(.on):hover,.square:hover,.btn:hover{background:#f3f7f8}.pills.model button{min-height:34px;padding:0 18px;font-size:14px}.pills.model .on,.primary,.primary:hover{color:white;background:var(--green);border-color:var(--green)}.primary:hover{filter:brightness(.93)}.btn{padding:0 16px;min-height:44px}.square{width:38px;height:38px;flex-shrink:0}.square.on{background:var(--mint);color:var(--green);border-color:#a1dbcd}.settings{gap:9px}.settings.marked:after{content:'';width:7px;height:7px;border-radius:50%;background:var(--amber)}\n.card,.quote{background:white;border:1px solid var(--line);border-radius:var(--rad);box-shadow:0 2px 4px #0e2e4103,0 6px 12px #0e2e4102;min-width:0}\n.indices{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px;margin-bottom:20px}\n.quote{display:grid;grid-template-columns:auto minmax(0,1fr);align-items:center;justify-content:normal;gap:8px 19px;text-align:left;padding:19px 22px;position:relative}\n.quote .ln{font-size:15px;letter-spacing:-.3px;font-weight:650;gap:9px}.quote:hover{border-color:#76b9ad;color:inherit}\n.quote.selected{border-color:var(--sea);box-shadow:inset 0 0 0 .5px var(--sea);background:linear-gradient(112deg,#fff,#f2fbf8)}\n.quote .value{display:flex;align-items:center;gap:12px;font-size:clamp(21px,1.9vw,29px);font-weight:700;letter-spacing:-1px;white-space:nowrap}\n.spark{width:100%;max-width:155px;height:55px;align-self:center;justify-self:end;grid-column:2;grid-row:1/3;min-width:0;overflow:visible}\n.symbol{display:grid;place-items:center;width:25px;height:25px;border-radius:7px;font-size:12px;letter-spacing:-.8px;font-weight:850;font-style:italic;line-height:1;background:#e5f3fc;color:#167ab5}.symbol.s1{background:#ffedef;color:#bd3645;font-size:10px}.symbol.s2{background:#efedff;color:#6055ae;font-style:normal;letter-spacing:-.4px;font-size:11px}\n.delta,.tag,.count{background:var(--mint);color:var(--green);border-radius:7px;font-weight:650;font-size:13px;padding:5px 8px;gap:3px;letter-spacing:-.15px;line-height:1.2;white-space:nowrap;display:inline-flex;align-items:center}.negative,.down{color:var(--red);background:var(--neg)}.flat{color:#946112;background:#fff3db}.tag{padding:6px 9px;font-size:12px}.count{background:#eff3f6;color:var(--sub)}\n.grid{display:grid;grid-template-columns:minmax(0,2.26fr) minmax(324px,1fr);gap:20px;align-items:stretch}\n.chart{padding:22px 23px 14px;display:flex;flex-direction:column;position:relative}.title{gap:10px}.title span{font-size:12px;letter-spacing:.25px;background:#f1f5f7;border-radius:5px;padding:3px 6px;color:#5e7481;font-weight:650}.chart .pills button{padding:0 10px;min-height:29px}.chart .pills{padding:3px}.chart .pills.graphic button{padding:0 8px}.chart .actions{gap:9px}\n.legend{gap:18px;margin:12px 0 7px;flex-wrap:wrap}.legend button,.legend span{font-size:13px;font-weight:520;color:var(--sub);gap:7px;display:inline-flex;align-items:center}.legend button.off{opacity:.52;text-decoration:line-through}.line{width:16px;height:3px;border-radius:4px}.dot{width:8px;height:8px;border-radius:50%;display:inline-block;flex-shrink:0}\n.plot{flex:1;position:relative;min-height:290px;margin:2px 0 3px;touch-action:pan-y}.plot>svg{position:absolute;height:100%;width:100%;inset:0;overflow:visible}.chartEnd{border-top:1px solid #e8eef0;margin-top:5px;padding-top:12px;gap:4px}.tabs{display:flex;gap:4px;flex-wrap:wrap}.tabs button{padding:0 12px}.chartEnd .small,.quiet{font-size:12.5px;color:var(--sub);gap:6px}.quiet{padding:5px 3px}.chartEnd .small:hover,.quiet:hover{color:var(--green)}\n.hint{background:#102a38f5;border-radius:11px;padding:11px 15px;position:absolute;z-index:4;pointer-events:none;color:white;font-size:13px;top:3%;box-shadow:0 4px 15px #08212c1a}.hint b{color:#98efda;display:block;margin-bottom:4px}.hint div{display:flex;justify-content:space-between;gap:16px;margin-top:3px}.hint strong{color:white}\n.expanded{position:fixed;inset:14px;z-index:12;box-shadow:0 0 0 18px #0c202a99;overflow:auto}.locked{overflow:hidden}\n.insight{overflow:hidden;display:flex;flex-direction:column}.hero{background:linear-gradient(116deg,#102f3f,#143d4c);color:white;position:relative;overflow:hidden;padding:24px 25px 22px;isolation:isolate}.hero>svg{position:absolute;width:69%;height:100%;top:0;right:-5%;z-index:-1}\n.hero .eyebrow,.eyebrow{font-weight:710;font-size:11.5px;letter-spacing:1.45px;text-transform:uppercase;display:flex;align-items:center;gap:8px;color:#548078}.hero .eyebrow{color:#b4d7d9}.hero h2{font-size:clamp(24px,2.2vw,33px);letter-spacing:-1.1px;display:flex;align-items:center;gap:12px;margin:14px 0 10px}.hero p{color:#e2eef2;max-width:340px;font-weight:420;font-size:14.5px;line-height:1.56;text-wrap:pretty}.stateIcon{width:37px;height:37px;display:grid;place-items:center;border-radius:50%;background:#ffda8b;color:#413115}.stateIcon.up{background:#75e1c0;color:#0f453f}.stateIcon.down{background:#ffb1ab;color:#5e2332}.stamp{font-size:12.5px;color:#c7e0e5;display:flex;align-items:center;gap:7px;margin-top:14px}\n.reads{padding:5px 22px;display:grid;flex:1}.read{padding:15px 0;gap:13px;text-align:left;width:100%;justify-content:flex-start}.read+.read{border-top:1px solid #e6edef}.read span:not(.tile){flex:1;min-width:0}.read b{font-size:15px;font-weight:660;letter-spacing:-.2px}.read small{margin-top:4px;line-height:1.35;font-size:13px}.read>svg{color:#79909d}.tile{height:37px;width:37px;border-radius:11px;display:inline-grid;place-items:center;flex-shrink:0;color:var(--green);background:#e8f7f3}.blue{color:#4372b3;background:#ebf3ff}.violet{background:#f1eefd;color:#7252ad}.gold{color:#9a6514;background:#fff4e0}\n.section{margin:26px 0 14px}.section h2{font-size:20px}.link{color:var(--green);font-size:14px;gap:6px}.link:hover{color:#104c46}.metrics{display:grid;grid-template-columns:repeat(4,1fr);padding:19px 0}\n.metric{display:block;text-align:left;position:relative;padding:0 22px}.metric+.metric{border-left:1px solid var(--line)}.metric .ln{font-size:13.5px;font-weight:550;color:var(--sub);gap:7px}.metric .ln svg{color:#8296a2}.big{font-size:25px;line-height:1.3;letter-spacing:-.9px;display:block;font-weight:700;margin:7px 0 4px;overflow-wrap:anywhere}.metric small{font-size:13px}.positive{color:var(--green)}.loss{color:var(--red)}\n.foot{border-top:1px solid var(--line);font-size:12px;color:#58707e;margin-top:32px;padding:20px 0 28px}.foot .row{gap:7px}.foot button{font-size:12px;color:var(--sub)}\n.table{overflow:hidden}.table .tr{display:grid;grid-template-columns:1fr 1.65fr 1fr 1fr 18px;gap:12px;align-items:center;text-align:left;width:100%;font-size:14px;font-weight:550;padding:15px 23px}.table .tr+.tr,.cap{border-top:1px solid #e7eef1}.tr.th,.cap{background:#f9fbfc;color:#526b7a;font-size:13px;font-weight:550;padding:12px 23px}.tr:hover:not(.th),.tr.sel{background:#f1faf7}.stats .tr{grid-template-columns:1fr 1.25fr 1fr 1fr 1fr 18px}.tr>span:nth-last-child(2){text-align:right}.tr>svg{color:#738997}.padded{padding:24px}.padded p{margin:8px 0}.learnGrid{display:grid;grid-template-columns:1.55fr 1fr;gap:22px;align-items:start}.learnGrid .find{margin-bottom:16px}.find{background:white;border:1px solid #d5e0e5;display:flex;align-items:center;gap:10px;padding:0 15px;border-radius:11px;color:var(--sub);flex:1}\n.find input{background:none;border:0;width:100%;padding:13px 0;color:var(--ink)}.filters{display:flex;gap:14px;margin-top:18px}\ndialog{position:fixed;inset:0 0 0 auto;margin:0;width:min(510px,100%);height:100%;max-width:100%;max-height:100%;border:0;padding:0;color:inherit;box-shadow:-12px 0 48px #0e273324;overscroll-behavior:contain}\ndialog::backdrop{background:#102e4080;backdrop-filter:blur(2px)}.dhead{position:sticky;top:0;padding:25px 27px 19px;background:white;border-bottom:1px solid var(--line);z-index:5}.dhead h2{margin-top:5px;font-size:24px}.dbody{padding:20px 27px 30px}.dbody>p,.dbody>.row{margin-bottom:18px}.dbody>.btn{margin-top:18px}.dbody .intro{font-size:16px;color:#294858}.dbody .read{padding:17px 0}\n.note{display:flex;gap:12px;border-radius:12px;background:#e8f6f3;padding:16px;color:#08776b;margin:18px 0}.note p{color:#245b57;font-size:14px}.note svg{margin-top:2px}.fact{display:flex;justify-content:space-between;align-items:baseline;gap:14px;color:var(--sub);padding:11px 0;font-size:14px;border-bottom:1px solid #e8eef1}.fact b{text-align:right;color:var(--ink);max-width:58%}\ndetails{border:1px solid var(--line);border-radius:12px;margin:12px 0;overflow:hidden}summary{display:flex;list-style:none;padding:15px 16px;justify-content:space-between;align-items:center;gap:10px;font-weight:660;font-size:15px}summary::-webkit-details-marker{display:none}details[open] summary{color:var(--green);background:#f1f8f6}details[open] summary svg{transform:rotate(180deg)}.detail{padding:14px 16px;font-size:14px}.detail p+p{margin-top:10px}.detail .fact:last-child{border:0}\nform input:not([type=checkbox]),select{border:1px solid #bbcdd4;background:white;border-radius:8px;padding:9px 10px;width:100%;height:43px;display:block;margin:6px 0}form label{display:block;font-weight:600;font-size:14px;margin:9px 0}form input[type=checkbox]{accent-color:var(--green);width:18px;height:18px;flex-shrink:0}form label small{font-weight:450;margin-top:5px}form label span{display:flex;align-items:center;gap:7px}.fields{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:15px}.fields label{min-width:0}.error,#msg{color:var(--red);margin:14px 0;font-size:14px}.stick{position:sticky;bottom:0;padding:16px 0;background:white;align-items:center;justify-content:space-between;display:flex;gap:10px;border-top:1px solid var(--line)}\n.oldbar{padding:0 18px;background:#102a38;height:58px;color:white;font-size:13px}\n#toast{position:fixed;bottom:84px;left:50%;transform:translateX(-50%);background:var(--ink);color:white;box-shadow:0 4px 20px #0001;padding:13px 21px;border-radius:12px;z-index:31;max-width:92%;width:max-content}\n@media(min-width:1510px){.plot{min-height:345px}.hero p{max-width:360px}.top{height:80px}}\n@media(max-width:1190px){.wrap{width:94%}.nav{gap:4px;margin-left:10px}.nav button{font-size:14px;padding:0 8px;gap:6px}.env{font-size:0;gap:0}.env svg{width:20px;height:20px}.tools{gap:12px}.quote{padding:17px;gap:8px 10px}.quote .value{gap:7px}.delta{font-size:12px}.grid{gap:15px}.chart{padding:19px 17px 13px}.title span{display:none}.chart .actions{gap:5px}.tabs button{padding:0 9px}.hero{padding:21px}.hero h2{font-size:26px}.reads{padding:4px 18px}.metric{padding:0 16px}}\n@media(max-width:1000px){.nav button svg{display:none}.nav button{font-size:13.5px}.quote .spark{height:36px}.quote .value{flex-wrap:wrap;font-size:21px}.indices{gap:11px}.quote .delta{font-size:11.5px;padding:4px}.quote .delta svg{display:none}.chart .xhead{align-items:flex-start;flex-direction:column}.chart .xhead .actions>.square{position:absolute;top:14px;right:17px}.grid{grid-template-columns:minmax(0,1.9fr) minmax(285px,1fr)}.metric .ln{font-size:12.5px}.tabs{gap:1px}.tabs button{font-size:12px;padding:0 8px}.chartEnd .small{font-size:0;gap:0;width:32px;height:32px}.hero p{font-size:14px}.hero h2{font-size:23px}.hero .eyebrow{letter-spacing:1px}.read b{font-size:14px}.read small{font-size:12px}.classic{font-size:12px;padding:8px}.brand{font-size:23px}.brand svg{width:37px}}\n@media(max-width:855px){.nav{position:fixed;z-index:10;bottom:0;left:0;right:0;margin:0;background:white;box-shadow:0 -4px 14px #14334209;border-top:1px solid var(--line);height:calc(66px + env(safe-area-inset-bottom));padding:0 2px env(safe-area-inset-bottom);gap:0}.nav button,.nav button:hover,.nav button.on{flex:1;flex-direction:column;font-size:11.5px;color:var(--sub);gap:5px;font-weight:600;padding:0 2px}.nav button svg{display:block;width:21px;height:21px}.nav button.on,.nav button.on svg{color:var(--green)}.nav .on:after{top:0;left:26%;right:26%;background:var(--sea)}.top{height:61px}.env{font-size:12px;gap:5px}.env svg{width:16px}.grid{grid-template-columns:1fr}.foot{padding-bottom:calc(86px + env(safe-area-inset-bottom))}.grid .insight{display:grid;grid-template-columns:1fr 1fr}.head{margin:21px 0 17px}.pills.model button{padding:0 11px}.chart .xhead{flex-direction:row;align-items:center}.chart .xhead .actions>.square{position:static}.quote .spark{display:none}.quote{display:flex;flex-direction:column;align-items:flex-start}.metrics{grid-template-columns:1fr 1fr;gap:22px 0}.metric:nth-child(3){border:0}.quote .value{justify-content:space-between;width:100%}.filters{flex-direction:column}.filters .pills{align-self:flex-start}.chartEnd .small{font-size:12px;gap:5px;width:auto}.tabs button{padding:0 11px}.hero{display:flex;flex-direction:column;justify-content:center}.learnGrid{grid-template-columns:1fr}.learnGrid aside{grid-row:1}}\n@media(max-width:679px){:host{--rad:14px}.wrap{width:calc(100% - 30px)}.brand{font-size:22px;gap:6px}.brand svg{width:34px}.tools{gap:11px}.top{height:57px}.env{font-size:11.5px}.classic{font-size:11px;gap:6px;padding:8px}.head{align-items:flex-start;flex-direction:column;gap:14px;margin-top:19px;margin-bottom:15px}h1{font-size:27px;letter-spacing:-.9px}.date{font-size:12.5px;margin-top:5px}.actions{width:100%;justify-content:space-between}.pills.model{flex:1}.pills.model button{flex:1;min-height:32px;font-size:13px}.settings{min-height:42px;font-size:13px;padding:0 12px}.indices{gap:6px;margin-bottom:13px}.quote{padding:10px 8px;gap:5px;border-radius:11px}.quote .symbol{display:none}.quote .ln{font-size:clamp(11px,3.3vw,14px);white-space:nowrap;letter-spacing:-.15px}.quote .value{flex-direction:column;align-items:flex-start;gap:4px;font-size:clamp(14px,4.2vw,21px);letter-spacing:-.5px}.quote .delta{font-size:11px;gap:2px;padding:3px 4px}.quote .delta svg{display:block;width:12px;height:12px}.chart{padding:14px 13px 10px}.chart .xhead{flex-direction:column;align-items:flex-start;gap:13px}.chart .xhead .actions>.square{position:absolute;top:10px;right:12px;width:31px;height:31px;border:none}.chart .actions{justify-content:space-between}.chart .pills button{padding:0 10px;font-size:12.5px;min-height:29px}.chart .pills.graphic button{padding:0 9px}.title span{display:inline}.title h2,h2{font-size:19px}.legend{gap:7px 12px;margin:9px 0 2px}.legend button,.legend span{font-size:11.5px;gap:4px}.legend .line{width:11px}.legend .quiet{padding:0}.legend .quiet svg{width:15px}.plot{min-height:216px}.chartEnd{padding-top:7px;margin:0}.tabs{flex:1;justify-content:space-between}.tabs button{font-size:11.5px;padding:0 6px;min-height:31px}.chartEnd .small{width:29px;height:30px;font-size:0;gap:0}.grid{gap:13px}.grid .insight{display:flex}.hero{padding:18px 19px}.hero h2{margin:9px 0 6px;font-size:25px}.hero p{font-size:14px;max-width:95%}.hero .eyebrow{font-size:11px}.stateIcon{width:32px;height:32px}.stamp{margin-top:10px}.read{padding:13px 0}.section{margin:22px 0 11px}.section h2{font-size:17px}.section .link{font-size:12px;gap:4px}.section .link svg{width:14px}.metric{padding:0 12px}.metric .ln,.metric small{font-size:11.5px}.metric .big{font-size:21px}.table .tr{grid-template-columns:.9fr 1fr 57px 14px;gap:6px;font-size:12px;padding:13px 10px}.tr:not(.th) span:first-child{font-size:11.5px}.table .tr>span:nth-child(4),.stats .tr>span:nth-child(2){display:none}.tr.th{font-size:11px}.tr .tag{font-size:10px;padding:5px 6px}.stats .tr{grid-template-columns:1fr 1fr 1fr 15px}.tr .ln{gap:5px}.foot{align-items:flex-start;flex-direction:column;font-size:11px}.cap{padding:11px;font-size:11px}.padded,.dhead,.dbody{padding:17px}.dhead h2{font-size:21px}.fields{gap:9px}.pills button{font-size:12px;padding:0 10px}.oldbar span{display:none}.expanded{inset:4px}.expanded .plot{min-height:165px}.expander{gap:5px}.stick{flex-wrap:wrap}.stick .btn{font-size:13px;padding:0 10px}}\n@media(max-width:370px){.env{font-size:0;gap:0}.wrap{width:calc(100% - 18px)}.chart{padding:12px 9px}.tabs button{padding:0 4px;font-size:11px}.chart .pills button{padding:0 7px}.indices{gap:4px}.legend{gap:7px}.quote{padding:8px 6px}.title span{display:none}.section h2{font-size:15px}.section .link{font-size:11px}.pills button{padding:0 7px}.pills.model button{padding:0 6px}.hero{padding:16px}}\n@media(max-width:679px){\n.marketgrid>.insight{display:contents}\n.marketgrid>.insight .hero{grid-row:1;border-radius:var(--rad);padding:15px 17px}\n.marketgrid>.insight .hero h2{margin:6px 0 4px;font-size:23px}\n.marketgrid>.insight .hero .stamp{margin-top:7px;font-size:11.5px}\n.marketgrid>.insight .hero p{font-size:13px;line-height:1.45}\n.marketgrid>.insight .reads{background:white;border:1px solid var(--line);border-radius:var(--rad)}\n.hero h2{overflow-wrap:anywhere}\n}\n@media(min-width:680px){.hero h2{overflow-wrap:anywhere}}\n\n:host{display:block;position:fixed;inset:0;pointer-events:none;z-index:2147483600;color:var(--ink);font:15px/1.5 AWWLecture,system-ui,sans-serif;font-variant-numeric:tabular-nums;-webkit-font-smoothing:antialiased;text-align:left}\n[hidden]{display:none!important}\n#shell{position:absolute;inset:0;overflow:auto;overscroll-behavior:contain;pointer-events:auto}\n#shell.locked{overflow:hidden}\ndialog,dialog::backdrop,#dock{pointer-events:auto}\n#dock{display:flex;gap:3px;position:absolute;right:12px;bottom:calc(12px + env(safe-area-inset-bottom));background:#102a38;border-radius:12px;box-shadow:0 3px 14px #0003;padding:4px}\n#dock .classic{background:#102a38;border-color:transparent;padding:8px 11px}\n#dock .classic:hover{background:#214b59}\n#dock .classic:first-child{color:#92f2d6}\n#drawer .detail>.read{padding:10px 0}\n#drawer .detail>.read .tile{height:30px;width:30px}\n#drawer .detail>.read b{font-size:14px}\n#drawer .detail>.read:last-child{border:0}\ng[data-a]{cursor:pointer}\n[data-color=\"#008d7b\"]{background:#008d7b}\n[data-color=\"#457dcc\"]{background:#457dcc}\n[data-color=\"#8660bf\"]{background:#8660bf}\n[data-color=\"#9c722f\"]{background:#9c722f}\n[data-color=\"#e59a32\"]{background:#e59a32}\n.tools .explore{color:#8ce5ce}\n.tools .explore:hover{color:white}\n@media(max-width:1180px){.env{display:none}.tools{gap:10px}.nav{gap:4px;margin-left:10px}}\n@media(max-width:940px){.tools .explore{font-size:12px;gap:4px}.classic{gap:5px}.tools .classic svg{display:none}}\n@media(max-width:540px){#dock{right:6px;bottom:calc(7px + env(safe-area-inset-bottom))}#dock .classic{padding:8px}.tools .explore{font-size:12px}.tools .classic{padding:8px 7px}.tools{gap:9px}}\n@media(max-width:355px){.tools .explore svg{display:none}.tools{gap:6px}#dock .classic{font-size:10px;padding:8px 6px}}\n@media print{#dock,.mast,.foot,.nav{display:none!important}#shell,:host{position:static;overflow:visible}}\n.legend .link{margin-left:auto;color:var(--green);font-size:12px;gap:4px}.legend{flex-wrap:wrap}\n.course{font-size:13px;font-weight:700;letter-spacing:.25px;margin:15px 0 0;padding-top:16px;border-top:1px solid var(--line);color:var(--green)}\n.clockRow{display:grid;grid-template-columns:52px minmax(0,1fr);align-items:baseline;gap:12px;padding:13px 0;font-size:15px}\n.clockRow+.clockRow{border-top:1px solid var(--line)}\n.clockRow>b{color:var(--green);font-size:14px}\n.clockRow p{margin:4px 0 0;font-size:14px;line-height:1.45}\n.times{margin:10px 0 18px}\n.historyClock{display:flex;align-items:center;gap:5px;margin:13px 0 5px;color:var(--green);font-size:14px;font-weight:650;text-align:left}\n.clockTabs{display:flex;flex-wrap:wrap;margin:8px 0 14px;gap:6px}\n.clockTabs button{border:1px solid var(--line);color:var(--ink);border-radius:8px;padding:9px 10px;font-size:13px}\n.clockTabs button[aria-pressed=true]{background:var(--green);border-color:var(--green);color:white}\n.clockExample{padding:14px 15px;border-radius:12px;background:#edf5fc;font-size:14px;margin:15px 0 12px}\n.clockExample p{color:#224c67;line-height:1.5;margin:6px 0}\n.clockExample .fact{border-color:#dbe5ed}\n#drawer .detail ol{padding-left:19px;margin:4px 0}\n#drawer .detail li+li{margin-top:8px}\n\n/* Each page keeps exactly the same header width, with or without a vertical scrollbar. */\n#shell{overflow-y:scroll}\n@supports(scrollbar-gutter:stable){#shell{overflow-y:auto;scrollbar-gutter:stable}}\n#shell.locked{overflow:hidden}\n#dock{max-width:calc(100% - 14px);flex-wrap:wrap;justify-content:flex-end}\n.mast .nav button,.mast .nav button.on{font-weight:600;white-space:nowrap}\n.mast .top,.mast .brand,.mast .tools{flex-shrink:0}\n@media(min-width:856px) and (max-width:1110px){.top .nav{margin-left:4px;gap:0}.top .nav button{padding:0 6px;font-size:13px}.top .nav button svg{display:none}.top .tools{gap:9px}.top .classic{padding:8px}.top .brand{font-size:23px}}\n@media(max-width:855px){.mast .nav button,.mast .nav button.on{font-weight:600;letter-spacing:-.3px}}\n@media(max-width:365px){.mast .nav button,.mast .nav button.on{font-size:10px}.top .tools .classic{font-size:10px}}\n.teachBar,.studyHead,.schoolNav,.lectureKey,.studyHead>div,.lessonBadge,.programTitle{display:flex;align-items:center;gap:10px}\n.teachBar{margin:0 0 15px;justify-content:space-between;font-size:14px;flex-wrap:wrap}\n.teachBar p{font-size:14px;line-height:1.45}\n.teachBar b{color:var(--ink)}\n.teachBar button,.miniLink{color:#006e62;min-height:32px;font-size:14px;font-weight:650;text-align:left}\n.studyHead{justify-content:space-between;align-items:start;gap:12px;margin-bottom:14px}\n.studyHead p,.reading p{font-size:14px;margin-top:4px}\n.studyHead .find{max-width:400px;flex:1}\n.programs{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px;margin:12px 0 24px}\n.program{display:flex;flex-direction:column;align-items:stretch;text-align:left;justify-content:flex-start;padding:20px;gap:10px;overflow:hidden;border-top:3px solid var(--variant)}\n.program .programTitle{font-size:19px;color:var(--variant);justify-content:space-between;font-weight:750}\n.program .programTitle small{font-size:12px;letter-spacing:.15px;background:var(--wash);padding:5px 10px;border-radius:20px;color:var(--variant);font-weight:650}\n.program b{font-size:18px;letter-spacing:-.45px}\n.program .reason{font-size:14px;font-weight:450;color:#486270;line-height:1.47;display:block}\n.program .miniLink{display:flex;align-items:center;gap:6px;margin-top:auto;color:var(--variant);min-height:27px}\n.program:hover{border-color:var(--variant);background:#fcfdfd}\n.sys1{--variant:#285eab;--wash:#edf4ff}.sys2{--variant:#7150ab;--wash:#f3eefc}.dyn{--variant:#006d60;--wash:#e4f6f1}\n.courseStart{display:grid;grid-template-columns:minmax(0,1.08fr) minmax(0,1fr);align-items:center;gap:25px;border-radius:var(--rad);background:#103344;color:white;padding:22px 26px;margin:0 0 25px}\n.courseStart p{color:#d1e5eb;font-size:15px;max-width:560px;margin:7px 0 14px}\n.courseStart h2{font-size:clamp(23px,2vw,30px);letter-spacing:-.8px}\n.courseStart .eyebrow{color:#93e5d5;margin-bottom:9px}\n.courseStart button{border-radius:8px;background:#a2f3da;color:#103344;padding:10px 15px;font-size:14px}\n.courseStart button:hover{background:#cef8ed}\n.studyRow{display:grid;grid-template-columns:minmax(0,1.6fr) minmax(285px,1fr);align-items:start;gap:17px}\n.reading{padding:20px 22px;min-width:0}\n.reading .rest{margin-top:8px}\n.reading .read{padding:13px 0}\n.eduFigure{display:block;width:100%;margin:12px 0 18px;border:1px solid #dfeaec;background:#f6fafb;border-radius:13px;padding:12px}\n.eduFigure figcaption,.caption{display:block;color:#4f6979;font-size:13px;line-height:1.45;font-weight:450;margin-top:9px}\n.diagram{width:100%;height:auto;max-height:230px;font:13px AWWLecture,system-ui,sans-serif}\n.diagram text{font-weight:600;letter-spacing:0}\n.schoolNav{gap:6px;flex-wrap:wrap;margin:15px 0}\n.schoolNav button{color:#244657;font-size:13px;min-height:36px;border:1px solid #cedce3;border-radius:8px;padding:6px 11px;background:white}\n.schoolNav button[aria-pressed=true]{color:white;border-color:#0a7166;background:#0a7166}\n.lectureKey{flex-wrap:wrap;font-size:13px;margin:8px 0;gap:13px}\n.lectureKey i{display:inline-block;margin-right:5px;width:9px;height:9px;border-radius:50%}\n.episodeRows,.returnList{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}\n.episodeRows>div,.returnList>div{border-radius:10px;background:var(--wash);padding:11px 12px;color:var(--variant);font-size:14px;font-weight:650}\n.episodeRows b,.returnList b{display:block;font-size:18px;color:var(--ink);margin:4px 0}\n.episodeRows span,.returnList span{display:block;color:#3d5a69;font-size:13px;font-weight:480}\n#lessonlist{margin-bottom:20px}\n.academy .course{font-size:15px;color:#527182}\n.academy .read b{font-size:15px}\n.academy .find{display:flex;min-width:0;gap:9px}\n.academy .find input{width:100%;min-width:0}\n.pathBar{display:flex;align-items:center;flex-wrap:wrap;gap:8px;margin:18px 0}\n.pathBar button{padding:10px 12px;border-radius:8px;color:#006c61;background:#e4f6f1;font-size:14px;text-align:left;justify-content:flex-start}\n.groupTitle{padding-top:7px;margin:6px 0 10px}\n#drawer .eduFigure+.intro{margin-top:8px}\n@media(max-width:970px){.programs{gap:10px}.program{padding:14px}.program b{font-size:16px}.program .programTitle{font-size:17px}.program .programTitle small{font-size:11px;padding:4px 6px}.studyRow{grid-template-columns:minmax(0,1.32fr) minmax(245px,1fr)}}\n@media(max-width:785px){.studyRow,.courseStart{grid-template-columns:minmax(0,1fr)}.courseStart{gap:13px;padding:18px}.courseStart .diagram{max-height:141px}.programs{grid-template-columns:1fr}.program{gap:6px;padding:15px 17px}.program .reason{font-size:14px}.program b{font-size:17px}.program .programTitle{font-size:18px}.program .programTitle small{font-size:12px}.program .diagram{max-height:78px}.program .miniLink{min-height:25px}.reading{padding:17px}.studyHead{display:block}.academy .find{max-width:100%;margin-top:12px}.teachBar{gap:4px}.teachBar p{font-size:13px}.teachBar button{font-size:13px;min-height:30px}}\n@media(max-width:560px){.episodeRows>div,.returnList>div{padding:8px}.episodeRows b,.returnList b{font-size:15px}.episodeRows span,.returnList span{font-size:12px}.diagram{max-height:200px}.eduFigure{padding:8px}.schoolNav{gap:4px}.schoolNav button{padding:5px 9px}.reading{padding:14px}.studyHead h2{font-size:18px}.courseStart p{font-size:14px}.courseStart .eyebrow{font-size:10px}.courseStart button{width:100%}.courseStart{margin-bottom:18px}.teachBar p{display:none}.teachBar{margin:0 0 8px}.programs{margin-bottom:15px}.episodeRows{gap:5px}}\n\n.studyHead.moreStudy{margin-top:24px}\n\n#dates .fields{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px;margin:6px 0 15px}\n#dates .fields label{display:block;min-width:0;max-width:100%}\n#dates input[type=date]{box-sizing:border-box;min-width:0;width:100%;max-width:100%;height:46px;font-size:16px;padding:8px 11px;margin:6px 0 0;line-height:1.35}\n#dates input[type=date]::-webkit-date-and-time-value{text-align:left;min-width:0;margin:0}\n#dates .btn[aria-pressed=true],.chartEnd .small.rangeOn{color:#00685b;background:#e4f6f1;border-color:#028474}\n#dates .btn{min-height:44px}\n#dates #msg:not(:empty){font-size:14px;color:#a52c3b}\n.rangeCaption{display:flex;align-items:center;justify-content:center;gap:7px;color:#07695e;font-size:13px;font-weight:600;margin:10px 0 6px}\n@media(max-width:540px){#dates .fields{grid-template-columns:minmax(0,1fr);gap:12px}#dates button[type=submit]{width:100%}#dates .wrapline{gap:7px}#dates .wrapline button{flex:1;padding-inline:9px}}\n";
const STUDY_CSS="html.aww-lecture,html.aww-lecture body{overflow:hidden!important;overscroll-behavior:none}\nhtml.aww-detail body{background:#f4f7f9;padding-bottom:calc(70px + env(safe-area-inset-bottom))}\nhtml.aww-detail header,html.aww-detail .site-controls{background:#102a38}\nhtml.aww-detail main{--accent:#007f70}\nhtml.aww-detail main details>summary{color:#173e4c;font-family:AWWLecture,system-ui,sans-serif}\nhtml.aww-detail main details[open]>summary{color:#007667}\nhtml.aww-detail main .panel,html.aww-detail main>section{border-color:#dbe5e8;border-radius:13px;box-shadow:0 2px 6px #19374608}\nhtml.aww-detail button{border-radius:8px}\nhtml.aww-detail button.active,html.aww-detail button[aria-pressed=true]{background:#006c61;color:white;border-color:#006c61}\nhtml.aww-detail main h2,html.aww-detail main h3{font-family:AWWLecture,system-ui,sans-serif;letter-spacing:-.3px}\n@media print{html.aww-lecture body>*:not(aww-lecture){display:none!important}html.aww-lecture,html.aww-lecture body{overflow:visible!important}}\nhtml.aww-with-dock #chart-shortcuts{bottom:calc(var(--aww-dock,55px) + 26px + env(safe-area-inset-bottom))!important;right:max(12px,env(safe-area-inset-right))}\n@media(max-width:540px){html.aww-with-dock #chart-shortcuts{right:max(8px,env(safe-area-inset-right));bottom:calc(var(--aww-dock,55px) + 18px + env(safe-area-inset-bottom))!important}}\n";
const host=document.createElement('aww-lecture');
const root=host.attachShadow({mode:'open'});
const makeSheet=css=>{const sheet=new CSSStyleSheet();sheet.replaceSync(css);return sheet};
root.adoptedStyleSheets=[makeSheet(CSS_TEXT),makeSheet(AWW_HISTORY_MARKERS.riskCss(riskIndexStyle)),makeSheet(".moneySummary{margin:0 16px 16px;border-radius:10px;padding:12px 14px;background:#eff6f6;font-size:14px;line-height:1.5;color:var(--ink)}\n.moneySummary b{display:flex;align-items:center;gap:7px;color:var(--green)}\n.moneySummary p{margin:5px 0 0;font-size:inherit;line-height:inherit}\n.dbody .moneySummary{margin:14px 0}\n.programs{grid-template-columns:repeat(4,minmax(0,1fr))}\n.program.h4{--main:#9f4838;--light:#fff1eb}\n.pills.model button{white-space:nowrap}\n@media(max-width:1050px){.programs{grid-template-columns:repeat(2,minmax(0,1fr))}}\n@media(max-width:680px){.head .actions{gap:6px;max-width:100%;flex-wrap:wrap}.head .pills.model{min-width:0}.head .pills.model button{padding:0 6px;font-size:12px}.head .settings{padding:0 9px;font-size:12px}}\n@media(max-width:560px){.programs{grid-template-columns:1fr}}\n@media(max-width:365px){.head .settings{font-size:0;gap:0;min-width:36px}}\n.dcaBlock{container-type:inline-size;margin:1px 0 7px;color:#425c6c;font-size:12px;font-variant-numeric:tabular-nums}\n.dcaHead,.dcaKeys,.dcaKeys span{display:flex;align-items:center;gap:6px;flex-wrap:wrap}\n.dcaHead{justify-content:space-between;margin-bottom:5px}\n.dcaHead b{color:#193c50;font-weight:700}\n.dcaKeys{gap:4px 13px}\n.dcaKeys i{display:inline-block;width:11px;height:11px;border-radius:3px}\n.dcaTrack{height:18px;margin:0 80px 0 9px;border-radius:4px;overflow:hidden;cursor:crosshair;touch-action:pan-y;position:relative;background:#e4e9ee}\n.dcaTrack>svg{display:block;width:100%;height:100%}\n.dcaTrack:focus-visible{outline:2px solid #18568f;outline-offset:2px}\n.dcaTrack::after{position:absolute;content:\"\";inset:0 auto 0 var(--dca-x);width:2px;background:#193c50;box-shadow:0 0 0 1px white;display:none}\n.dcaTrack[data-reading]::after{display:block}\n.dcaDetail{margin:4px 0 0;line-height:1.35;min-height:1.35em}\n.dcaKeys .dcaWeekly{background:#198754}.dcaKeys .dcaMonthly{background:#b8d9ba}.dcaKeys .dcaPaused{background:linear-gradient(90deg,#1675c5 50%,#c14d5b 50%)}\n@container (width < 535px){.dcaTrack{margin:0 62px 0 6px}.dcaHead{font-size:11.5px;gap:4px 8px}.dcaKeys{gap:3px 9px}.dcaDetail{font-size:11.5px}}\n")];
root.innerHTML='<section id="shell" hidden><div id="app"></div></section><div id="dock" hidden></div><div role="status" id="toast" hidden></div><dialog id="drawer" aria-labelledby="dtitle"></dialog>';
const shell=root.querySelector('#shell');
const study=makeSheet(STUDY_CSS);
const protectedElements=new Set();
let mode='classic';
// The dock may wrap on a narrow phone. Reserve its measured height for the chart switch.
const dockSize=()=>{
 if(mode!=='home')document.documentElement.style.setProperty('--aww-dock',Math.ceil($('#dock').getBoundingClientRect().height)+'px');
};
if(window.ResizeObserver)new ResizeObserver(dockSize).observe(root.querySelector('#dock'));
else window.addEventListener('resize',dockSize);
function guard(cover){
 if(cover){
  for(const elem of document.body.children){
   if(elem!==host&&!elem.inert&&!/^(SCRIPT|STYLE|LINK|NOSCRIPT)$/.test(elem.tagName)){
    protectedElements.add(elem);elem.inert=true;
   }
  }
 }else{
  for(const elem of protectedElements)elem.inert=false;
  protectedElements.clear();
 }
}
function activate(next){
 closePanel();
 const home=next==='home',detailed=next==='detail';
 mode=next;
 guard(home);
 document.documentElement.classList.toggle('aww-lecture',home);
 document.documentElement.classList.toggle('aww-detail',detailed);
 document.documentElement.classList.toggle('aww-with-dock',!home);
 shell.hidden=!home;
 const dock=$('#dock');
 dock.hidden=home;
 if(!home)dock.innerHTML=btn('back',ico('ArrowLeft',16)+(detailed?'Synthèse':'Nouvelles vues'),'classic','Retour aux nouvelles vues')+(detailed?btn('all',ico('Layers',15)+'Explorer','classic')+btn('old','Version classique','classic'):'');
 if(!home)dockSize();else if(chart)draw();
}
async function navigate(id){
 activate(id?'detail':'classic');
 if(!id){window.scrollTo(0,0);return}
 try{
 const el=await adapter.open(id,['ndx','spx','dow'][s.index],['weekly','daily','h4'][s.tf],s.model);
 if(!el){window.scrollTo(0,0);return}
 for(let e=el;e;e=e.parentElement)if(e.tagName==='DETAILS')e.open=true;
 requestAnimationFrame(()=>requestAnimationFrame(()=>{
  if(mode==='detail'){
   el.scrollIntoView({block:'start',behavior:'instant'});
   const offset=Math.max(...Array.from(document.querySelectorAll('body>header,.site-controls,#mobile-navigation'),e=>Math.max(0,Math.min(e.getBoundingClientRect().bottom,innerHeight*.35))),0);
   window.scrollBy(0,-offset-12);
  }
 }));
 }catch(e){toast('Vue indisponible. Les autres rubriques restent accessibles.');console.error(e)}
}
function home(){
 if(!data){activate('home');return}
 if(priv){
  const models=adapter.refresh();
  if(models){data.models=models;syncSettings();render()}
 }
 activate('home');
 if(h4Active())followH4(++request);
}
function explorer(){
 const list=adapter.sections();
 panel('Explorer AWW',intro('Accédez directement aux graphiques interactifs et aux tableaux détaillés. Le bouton « Synthèse » vous ramène à votre lecture.')+list.map(([name,items],i)=>details(name,items.map(([id,text])=>row('old:'+id,['ChartNoAxesCombined','Layers','BookOpen','Server'][i],text)).join(''),i===0)).join(''),'Toutes les rubriques');
}
async function start(){
 try{
  if(typeof FontFace==='function'){
   const f=new FontFace('AWWLecture',Uint8Array.from(atob(FONT_DATA),c=>c.charCodeAt(0)),{weight:'100 1000'});
   document.fonts.add(f);f.load().catch(()=>{});
  }
  document.adoptedStyleSheets=[...document.adoptedStyleSheets,study];
  document.body.append(host);
  // Diego has already restored the chart. Do not cover it with the overview or navigate away.
  const resumeMode=saved?.mode==='detail'?'detail':'classic';
  activate(saved?.mode||saved?.viewId?resumeMode:'home');
  $('#app').innerHTML='<header class="mast"><div class="top wrap"><span class="brand">'+logo+'AWW</span><div class="tools">'+btn('old','Version classique','classic')+'</div></div></header><main class="wrap"><div class="head"><h1>Vue d’ensemble</h1></div><div class="card padded" role="status">Chargement des cours et des courbes de capital…</div></main>';
  reveal();
  data=await adapter.load();
  setInterval(checkBulletin,60000);
  document.addEventListener('visibilitychange',checkBulletin);
  if(priv){initPrivate();syncSettings()}
  render();
  if(priv&&/^#guide-[a-z0-9-]+$/.test(location.hash)&&document.getElementById(location.hash.slice(1)))navigate(location.hash.slice(1));
 }catch(e){
  reveal();guard(false);document.documentElement.classList.remove('aww-lecture','aww-detail','aww-with-dock');host.remove();console.error('AWW · Vue détaillée conservée',e);
 }
}

const $=s=>root.querySelector(s), $$=s=>Array.from(root.querySelectorAll(s));
const models={sys1:'LVR1',sys2:'LVR2',dyn:'DYN'},indexes=['Nasdaq 100','S&P 500','Dow Jones'], code=['NDX','SPX','DJI'];
const col=['#008d7b','#497cca','#7460b8'],colors={sys1:'#457dcc',sys2:'#8660bf',dyn:col[0],hold:'#9c722f'},names={...models,hold:'Nasdaq'};
const nav={markets:['ChartNoAxesCombined','Marchés'],capital:['ChartSpline','Capital'],history:['BookOpenText','Journal'],...(priv?{lab:['FlaskConical','Atelier']}:{}),learn:['GraduationCap','Apprendre']};
const titles={markets:'Vue d’ensemble',capital:'Évolution du capital',history:'Journal des décisions',lab:'Atelier de simulation',learn:'Comprendre AWW'};
let data,s={page:'markets',model:priv?'dyn':'sys2',index:0,tf:0,period:'3',h4:'3m',ma:true,candles:false,events:true,compare:['sys1','sys2','dyn','hold'],dd:false,large:false,guide:0},chart,rows=[],initial={},custom={},lastFocus;
const mobile=()=>window.innerWidth<680;
const ico=(k,n=18)=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" width="'+n+'" height="'+n+'" aria-hidden="true">'+ICONS[k]+'</svg>';
const esc=t=>String(t??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const btn=(a,t,c='',l='',on=null)=>`<button type="button" class="${c}" data-a="${a}" ${l?'title="'+esc(l)+'" aria-label="'+esc(l)+'"':''} ${on!==null?'aria-pressed="'+on+'"':''}>${t}</button>`;
const iconBtn=(a,k,l,c='square')=>btn(a,ico(k),c,l);
const formats=new Map();
const fr=(t,d=2)=>{
 if(t==null||!isFinite(t))return '—';
 if(!formats.has(d))formats.set(d,new Intl.NumberFormat('fr-FR',{minimumFractionDigits:d,maximumFractionDigits:d}));
 return formats.get(d).format(t);
};
const sci=(t,d=2)=>{
 const [a,e]=t.toExponential(d).split('e');
 return Number(a).toLocaleString('fr-FR')+' × 10'+String(Number(e)).split('').map(v=>v==='-'?'⁻':'⁰¹²³⁴⁵⁶⁷⁸⁹'[+v]).join('');
};
const num=(t,d=2)=>Math.abs(t)>=1e9?sci(t,3):fr(t,d);
const pct=(t,d=2,sign=true)=>t==null?'—':(t>0&&sign?'+':'')+(t!==0&&Math.abs(t)<.005&&d===2?fr(t,3):fr(t,d))+' %';
const dt=(d,fmt='short')=>d?new Date(d.slice(0,10)+'T12:00Z').toLocaleDateString('fr-FR',{day:'numeric',month:fmt,year:'numeric',timeZone:'UTC'}):'—';
const ddmm=d=>d?d.slice(0,10).split('-').reverse().join('/'):'—';
const when=d=>dt(d)+(d?.length>10?' · '+d.slice(11,16)+' UTC':'');
const tone=v=>v<0?'loss':v>0?'positive':'';
const kind=v=>v>0?'Hausse':v<0?'Baisse':'Neutre';
const direction=v=>v>0?'up':v<0?'down':'flat';
const label=v=>v>0?'À la hausse':v<0?'À la baisse':'En liquidités';
const dot=c=>`<i class="dot" data-color="${c}"></i>`;
const pills=(key,list,sel,c='')=>`<div class="pills ${c}">${Object.entries(list).map(([k,t])=>btn(key+':'+k,t,String(sel)===k?'on':'','',String(sel)===k)).join('')}</div>`;
const row=(a,i,title,sub,cl='')=>btn(a,`<span class="tile ${cl}">${ico(i,19)}</span><span><b>${title}</b>${sub?'<small>'+sub+'</small>':''}</span>${ico('ChevronRight',17)}`,'read');
const section=(t,a='',link='')=>`<div class="section between"><h2>${t}</h2>${a?btn(a,link+ico('ArrowRight',16),'link'):''}</div>`;
const fact=(k,v)=>`<div class="fact"><span>${k}</span><b>${v}</b></div>`;
const details=(t,x,open=false)=>`<details ${open?'open':''}><summary>${t}${ico('ChevronDown',17)}</summary><div class="detail">${x}</div></details>`;
const metric=(a,title,val,text,cl='')=>btn(a,`<span class="ln">${title}${ico('Info',15)}</span><span class="big ${cl}">${val}</span><small>${text}</small>`,'metric');
const intro=t=>`<p class="intro">${t}</p>`;
const note=t=>`<div class="note">${ico('Lightbulb',19)}<p>${t}</p></div>`;
const jump=(a,t)=>btn(a,t+ico('ArrowRight',17),'btn primary');
const logo='<svg viewBox="0 0 51 35" aria-hidden="true"><path fill="#65e5c4" d="M1 31 16 4h7L8 31z"/><path fill="#fff" d="m13 31 15-27h7L20 31z"/><path fill="#65e5c4" d="m25 31 12-22 13 22h-8l-5-9-5 9z"/></svg>';
// H4 has its own calendar, journal and capital. It must not be added to
// the daily comparison matrix or to the cash settings of the other models.
const profiles={...models,h4:'4 h'};
const h4Active=()=>s.tf===2&&s.index===0&&!!data?.intraday;
const management={
 sys1:'LVR1 conserve la position à la hausse au signal neutre (FLAT). Un SHORT inverse le sens. Le signal neutre ne change pas la règle des achats. Le ruban indique un achat par mois (M) ou par semaine (H), de même montant. Les achats sont suspendus en SHORT.',
 sys2:'À la hausse, LVR2 vise deux fois la variation quotidienne du Nasdaq. Sans stop de prix, il reste investi jusqu’au signal de sortie. Au FLAT, il vend. En SHORT, il vise l’inverse de la variation du jour.',
 dyn:'DYN recalcule la réserve à chaque entrée. En LONG, les frais de portage peuvent l’entamer. Le graphique garde la réserve comme plancher de calcul. Le stop est simulé au prix prévu, même en cas de saut de cours. Une recharge peut renforcer la position après un repli. Le signal neutre (FLAT) ferme la position. Un SHORT l’oriente à la baisse.',
 h4:'Le levier multiplie le montant engagé sur le CFD. Un stop limite le risque, mais un saut du cours au-delà du stop peut augmenter la perte.'
};
function moneySummary(k){
 return '<div class="moneySummary"><b>'+ico('Coins',16)+'Gestion du capital</b><p>'+management[k]+'</p></div>';
}
function h4Profile(){
 const demo=figure(picture(110,
  trace([[12,21],[70,32],[130,42],[190,53],[240,61]],ink,2)+
  trace([[12,80],[70,32],[98,77],[130,42],[162,85],[190,53],[212,72],[249,34],[295,15]],jade,2.4)+
  segment(230,85,325,85,rose,2,'4 3')+word(72,20,'1')+word(133,31,'2')+word(191,42,'3')+
  word(250,20,'Cassure',jade)+word(324,103,'Stop',rose,'end'),
  'Trois sommets forment une droite descendante. Le cours la franchit à la hausse. Le stop est sous l’entrée.'),
  'Exemple fictif de cassure à la hausse. À la baisse, le modèle suit trois creux et place le stop au-dessus de l’entrée. Une fausse cassure suit une autre logique.');
 panel('Système 4 heures',navChoices('profile',profiles,'h4','Choisir un modèle')+
  intro('Un CFD est un contrat qui suit la variation du Nasdaq. Le suivi 4 h repère les cassures sur les cours du CFD. Il simule une position à la hausse ou à la baisse.')+
  demo+moneySummary('h4')+
  '<p>Le modèle 120 barres utilise ×4 sur cassure et ×2 sur fausse cassure. Le stop tient compte de l’amplitude récente des cours. Avec 100 € engagés, un mouvement défavorable de 2 % représente une perte de 8 € à ×4 ou de 4 € à ×2, avant frais. Dans la vue détaillée, décochez « 120 barres » pour comparer avec Cassure ATR ×5.</p>'+ 
  note('Le suivi H4 est le plus exigeant de ce classement indicatif. Le risque effectif dépend de la taille de la position. Cette simulation ne transmet aucun ordre.')+
  jump('track','Suivre le Nasdaq en 4 h'),'Quatre stratégies · 4 sur 4');
}
function h4Moves(){
 return data.intraday.events.slice().reverse().map((e,id)=>({...e,id}));
}
function operationDetail(e,h4){
 if(!e)return intro('Aucune opération disponible.');
 const side=e.sign>0?'à la hausse':'à la baisse';
 const why={part:'Le modèle prend une partie des gains et conserve le reste de la position.',
  sl:'Le seuil de protection a été atteint. La position est fermée au prix simulé par le modèle.',
  bam:'Un signal de hausse appelé BAM déclenche un achat ou renforce la position existante.',
  reload:'Après un recul, le modèle engage du capital à la hausse.',
  relay:'Le modèle ferme cette position pour passer à la suivante dans la même barre.',
  channel:'Le marché revient dans sa zone précédente après l’avoir franchie. Le modèle prend position '+side+'.',
  reverse:'Le modèle clôture la position à la hausse avant le passage à la baisse.',
  cover:'Le modèle rachète sa position à la baisse.',coverBam:'Le signal BAM entraîne le rachat de la position à la baisse.',
  regime:'La tendance suivie a changé. La position est fermée.',
  splice:'La simulation ferme la position lors du changement de série historique.',
  opposite:'Une cassure dans le sens opposé met fin à cette position.',target:'Le cours a atteint l’objectif. La position est soldée.'};
 return intro(why[e.code]||(e.type==='entry'?'Le modèle ouvre une position '+side+'.':'Le modèle ferme sa position '+side+'.'))+
  fact('Opération simulée','N° '+e.order)+fact(h4?'Barre de 4 h · UTC':'Séance',h4?when(e.date):dt(e.date,'long'))+
  fact('Sens de la position',e.sign>0?'Hausse':'Baisse')+
  fact('Prix simulé',e.price==null?'Non diffusé sur cet historique':fr(e.price,e.price<100?4:2)+' points')+
  (e.size!=null?fact('Levier après opération','× '+fr(e.size)):'')+
  fact('Juste après cette opération',e.after===0?'En liquidités':kind(e.after))+
  (h4?note('L’heure repère la barre, sans préciser la minute d’exécution.'):note('Plusieurs opérations peuvent se suivre dans la même séance. Le numéro indique leur ordre.'))+
  row('profile:'+(h4?'h4':'dyn'),'GraduationCap','Comprendre le modèle');
}
function h4Reason(e){return operationDetail(e,true)}
function h4Insight(){
 const h=data.intraday,v=h.position,e=h4Moves()[0];
 const d=v>0?'La simulation est exposée à la hausse. Une baisse du Nasdaq lui est défavorable.':v<0?'La simulation est exposée à la baisse. Une hausse du Nasdaq lui est défavorable.':'Aucune position ouverte à la dernière clôture. Le modèle attend un signal d’entrée.';
 return '<aside class="card insight">'+hero(label(v),d,'Nasdaq · 4 h · '+h.caption,when(h.bars.at(-1)[0]),v===0?'Pause':v>0?'TrendingUp':'TrendingDown',direction(v))+
  '<div class="reads">'+(e?row('h4event:0','ScanSearch','Pourquoi cette position ?',e.what+' · '+when(e.date)):'')+
  row('h4rules','Clock4','Que surveiller ensuite ?',h.stop!=null?'Stop du modèle à '+fr(h.stop):'Cassure et régime AWW','blue')+
  row('go:capital','Wallet','Capital 4 h',h.context,'violet')+'</div>'+moneySummary('h4')+'</aside>';
}
function h4Rules(){
 const h=data.intraday;
 panel('Suivi du Nasdaq en 4 h',intro(h.variant?'Le modèle 120 barres utilise ×4 ou ×2 selon la position. Les leviers ne se cumulent pas.':'Cassure ATR simule les positions avec un levier de ×5.')+
  '<p>En régime AWW, la tendance hebdomadaire confirmée limite les entrées. LONG autorise la hausse, SHORT la baisse et FLAT les deux sens. Le suivi affiche la position à chaque clôture.</p>'+
  fact('Dernière barre clôturée',when(h.bars.at(-1)[0]))+fact('Position simulée',kind(h.position))+
  (h.stop!=null?fact('Stop pour la barre suivante',fr(h.stop)):'')+
  '<p>'+h.risk+'</p>'+note('Le rejeu historique peut inclure des cours de futures NQ puis des CFD reconstitués. Le suivi fictif sur contrat à échéance est distinct de cette courbe.')+
  row('profile:h4','GraduationCap','Voir un exemple')+jump('old:h4','Ouvrir l’étude détaillée'),h.caption);
}
function h4Table(list){
 if(!list.length)return '<p class="card padded">Aucun mouvement pour cette sélection.</p>';
 return '<div class="card table"><div class="tr th"><span>Barre · UTC</span><span>Décision</span><span>Sens après</span><span>Prix simulé</span><span></span></div>'+
  list.map(z=>btn('h4event:'+z.id,'<span>'+ddmm(z.date)+'<small> '+z.date.slice(11,16)+'</small></span><span>'+z.what+'</span><span><b class="tag '+direction(z.after)+'">'+kind(z.after)+'</b></span><span>'+fr(z.price)+'</span>'+ico('ChevronRight',16),'tr')).join('')+'</div>';
}
function h4History(){
 return '<div class="card padded"><h2>Nasdaq · 4 h · '+data.intraday.caption+'</h2><p>'+'Opérations simulées, de la plus récente à la plus ancienne. Ouvrez une ligne pour voir son prix. L’heure UTC repère la barre. Un tiret indique un cours historique non diffusé.'+'</p>'+
 '<div class="filters"><label class="find">'+ico('Search')+'<input id="query" type="search" aria-label="Recherche dans le journal H4" placeholder="Année ou décision" value="'+esc(search)+'"></label>'+pills('filter',{all:'Tout',LONG:'Hausse',FLAT:'Neutre',SHORT:'Baisse'},filter)+'</div></div><div class="section between"><h2 id="hits"></h2>'+btn('reset','Effacer les filtres','link')+'</div><div id="results"></div>';
}
function h4Capital(){
 const h=data.intraday,list=windowed(h.curve,true);
 if(list.length<2||list[0][1]<=0)return '<div class="card padded">Période ou capital initial insuffisant. '+btn('period:max','Voir tout','link')+'</div>';
 const r=stats(list),base=stats(list.map(([d,,value])=>[d,value]));
 const exact=exactH4Window(h.stats,list[0][0],list.at(-1)[0]);
 if(exact){
  base.max=exact.performance[0].maxDrawdown;
  r.max=exact.performance[1].maxDrawdown;
  r.cagr=exact.performance[1].cagr;
 }
 chart={list,capital:true,intraday:true,lines:[{label:'C1',color:blue,a:s.dd?base.dd:base.prices},{label:'C2',color:gold,a:s.dd?r.dd:r.prices}],log:!s.dd&&r.years>6};
 const lg='<span>'+dot(blue)+' C1 · Sans levier</span><span>'+dot(gold)+' C2 · Avec levier</span>';
 const summary=hero('C2 · '+num(r.value),'Capital pour 100 au début de la période, gains et pertes latents inclus.','4 h · '+h.caption,ddmm(list[0][0])+' – '+ddmm(list.at(-1)[0]),'Wallet');
 return '<div class="grid">'+chartBox(s.dd?'Recul du capital H4':'Capital H4',s.dd?'%':'BASE 100',pills('dd',{0:'Capital',1:'Baisses'},+s.dd),lg)+
  '<aside class="card insight">'+summary+'<div class="padded">'+fact('Recul maximal · C2',pct(r.max))+fact('Recul maximal · C1',pct(base.max))+
  (r.years>=1?fact('Rendement annualisé · C2',pct(r.cagr)):fact('Variation · C2',pct(r.value-100)))+'</div>'+
  row('go:history','BookOpenText','Journal 4 h',h.context)+row('profile:h4','Layers','Comprendre le levier')+'</aside></div>'+
  note('Les deux courbes partent de 100. '+(h.variant?'Frais de 0,01 % à l’entrée et à la sortie, hors financement.':'Hors frais et financement.')+(exact?' Les indicateurs utilisent les clôtures H4 avant arrondi.':' Les indicateurs utilisent les points affichés. Les plus anciens sont arrondis et moins fréquents.'));
}
async function followH4(ticket,fromGuide=false){
 closePanel();
 if(!data.intraday)toast('Chargement du suivi 4 h…');
 try{
  await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
  if(ticket!==request)return;
  const h=await adapter.intraday();
  if(ticket!==request)return;
  if(!h?.bars.length||!h.curve.length)throw Error('Série indisponible');
  data.intraday=h;data.prices[0][2]=h.bars;
  s.index=0;s.tf=2;search='';filter='all';$('#toast').hidden=true;
  if(fromGuide){s.page='markets';shell.scrollTo(0,0)}
  render();
 }catch(e){if(ticket===request)toast('Suivi 4 h indisponible. Réessayez dans quelques instants.');console.error(e)}
}
function render(){
 const navBar=Object.entries(nav).map(([k,[i,t]])=>btn('go:'+k,ico(i,19)+t,s.page===k?'on':'','',s.page===k)).join('');
 const mast=$('#app .mast .nav')?.closest('.mast');
 const titleBar=mast?'':`<header class="mast"><div class="top wrap">${btn('go:markets',logo+'AWW','brand','Accueil AWW')}<nav class="nav" aria-label="Navigation principale">${navBar}</nav><div class="tools">${btn('source',ico(priv?'Server':'Globe',16)+('Vue publique'),'env')}${btn('all',ico('Layers',17)+'Explorer','explore')}${btn('old',ico('PanelsTopLeft',16)+'Version classique','classic')}</div></div></header>`;
const tracking=h4Active()&&['markets','capital','history'].includes(s.page);
 const h4Date=s.page==='markets'&&s.tf===2?data.prices[s.index][2].at(-1)?.[0]:tracking?data.intraday.bars.at(-1)[0]:null;
 const dateLabel=h4Date?'Barre confirmée · '+when(h4Date):'Données confirmées au '+dt(data.date,'long');
 const controls=pills('model',profiles,tracking?'h4':s.model,'model')+(priv?btn(tracking?'old:h4':'settings',ico('SlidersHorizontal')+'Réglages','btn settings '+(!tracking&&custom[s.model]?'marked':''),'Réglages du modèle'):iconBtn(tracking?'profile:h4':'about','CircleHelp','Comprendre les modèles'));
 const head='<div class="head"><div><h1>'+titles[s.page]+'</h1>'+btn('source',ico('CalendarDays',16)+dateLabel,'date')+'</div>'+(!['learn','lab'].includes(s.page)?'<div class="actions">'+controls+'</div>':'')+'</div>';
 chart=null;
 const body=s.page==='markets'?market():s.page==='capital'?capital():s.page==='learn'?learn():s.page==='history'?historyPage():lab();
 if(mast){
  for(const item of mast.querySelectorAll('.nav button')){
   const on=item.dataset.a==='go:'+s.page;
   item.classList.toggle('on',on);item.setAttribute('aria-pressed',String(on));
  }
  $('#app main').remove();
 }else $('#app').innerHTML=titleBar;
 $('#app').insertAdjacentHTML('beforeend','<main class="wrap">'+head+body+`<footer class="foot"><span class="row">${ico('ShieldCheck',16)}Simulation historique · Les performances passées ne préjugent pas des résultats futurs.</span>${btn('source','Données et hypothèses '+ico('Info',15))}</footer></main>`);
 if(chart)draw();if(s.page==='history')fillHistory();if(s.page==='learn')filterGuide();
}
function spark(arr,clr,num){
 let lo=Math.min(...arr),span=Math.max(...arr)-lo||1,st=arr.map((v,i)=>[i/(arr.length-1)*126,46-(v-lo)/span*41].map(x=>x.toFixed(2)).join(',')).join(' ');
 return `<svg viewBox="0 0 128 53" preserveAspectRatio="none" aria-hidden="true" class="spark"><defs><linearGradient id="sp${num}" x2="0" y2="1"><stop stop-color="${clr}" stop-opacity=".18"/><stop offset="1" stop-color="${clr}" stop-opacity="0"/></linearGradient></defs><polygon points="0,53 ${st} 126,53" fill="url(#sp${num})"/><polyline points="${st}" fill="none" stroke="${clr}" stroke-linejoin="round" stroke-width="1.9" vector-effect="non-scaling-stroke"/><circle fill="${clr}" r="2.8" cx="126" cy="${st.split(',').at(-1)}"/></svg>`;
}
function quotes(){return '<div class="indices">'+indexes.map((t,i)=>{
 const bars=h4Active()&&data.prices[i][2]?.length>=2?data.prices[i][2]:data.prices[i][0],p=bars.at(-1)[4],r=(p/bars.at(-2)[4]-1)*100;
 return btn('idx:'+i,`<span class="ln"><i class="symbol s${i}">${['N','S&P','DJ'][i]}</i>${t}</span><span class="value">${fr(p)}<span class="delta ${r<0?'negative':''}">${ico(r<0?'ArrowDownRight':'ArrowUpRight',14)}${pct(r)}</span></span>${spark(bars.slice(-39).map(v=>v[4]),col[i],i)}`,'quote '+(i===s.index?'selected':''),t+(h4Active()&&data.prices[i][2]?.length>=2?' · Variation sur la dernière barre 4 h confirmée':' · Variation sur la dernière semaine confirmée'),i===s.index);
}).join('')+'</div>'}
function wave(){return `<svg viewBox="0 0 250 220" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="wave"><stop stop-color="#77edce" stop-opacity="0"/><stop offset="1" stop-color="#77edce" stop-opacity=".43"/></linearGradient></defs>${Array.from({length:28},(_,i)=>`<path d="M0 ${100+i*4} C 120 ${25+i*4},114 ${232+i*1.6},188 ${71+i*4} S 254 ${50+i*3},300 ${27+i*3}" stroke="url(#wave)" stroke-width=".85" fill="none"/>`).join('')}</svg>`}
const hero=(title,desc,eyebrow,stamp,icon='Pause',cls='')=>`<div class="hero">${wave()}<div class="eyebrow">${eyebrow}</div><h2><span class="stateIcon ${cls}">${ico(icon,22)}</span><span>${title}</span></h2><p>${desc}</p><div class="stamp">${ico('Clock3',15)}${stamp}</div></div>`;
const model=()=>data.models[s.model],modelName=()=>models[s.model],pos=()=>s.model==='dyn'?lastAction()?.after:model().curve.at(-1)[2],lastAction=()=>model().actions.at(-1);
function insight(){
 if(h4Active())return h4Insight();
 const m=modelName(),v=pos(),a=lastAction();
 if(s.tf===2)return '<aside class="card insight">'+hero('Quatre heures','Chaque barre résume quatre heures de cotation. Les signaux de cette étude suivent leur propre calendrier.','Lecture intrajournalière',when(data.prices[s.index][2].at(-1)[0]),'Clock4','up')+'<div class="reads">'+row('topic:bar','CandlestickChart','Comment lire une barre ?','Ouverture, extrêmes et clôture')+row('topic:time','Layers','Changer d’horizon','Du mouvement court à la tendance','blue')+(row('go:learn','BookOpen','Explorer le guide','Revenir aux notions de base','violet'))+'</div></aside>';
 if(v==null)return '<aside class="card insight">'+hero('Capital simulé','Aucune opération simulée disponible pour cette période.','Lecture du modèle · DYN',dt(data.date),'ChartSpline','up')+'<div class="reads">'+row('go:capital','ChartSpline','Voir le capital','Comparer les modèles sur la même période')+row('about','Layers','Comprendre les modèles','Trois façons de suivre le Nasdaq','blue')+row('source','Info','À propos des données','Périmètre de la vue publique','violet')+'</div>'+moneySummary(s.model)+'</aside>';
 let desc=v===0?'Le capital est en liquidités. Il ne suit plus les mouvements du Nasdaq pendant cette pause.':v>0?'Le modèle est exposé à la hausse du Nasdaq. Son capital progresse si l’indice monte, et recule si l’indice baisse.':'Le modèle est exposé à la baisse. Une hausse du Nasdaq lui fait perdre de la valeur.';
 if(m==='LVR1'&&v>0)desc='LVR1 reste investi sur le Nasdaq. Un signal de neutralité ne suffit pas à lui faire quitter le marché.';
 return '<aside class="card insight">'+hero(label(v),desc,(s.period==='custom'&&s.to<data.date?'Situation actuelle · ':'Lecture du modèle · ')+m+(s.index?' · NDX':''),a?'Dernière décision le '+dt(a.date):'Situation au '+dt(data.date),v===0?'Pause':v>0?'TrendingUp':'TrendingDown',direction(v))+'<div class="reads">'+row('why','ScanSearch','Pourquoi cette position ?',v===0?'Comprendre la sortie du marché':'Lire la dernière décision')+row('next','Binoculars','Que surveiller ensuite ?','Les conditions du prochain signal','blue')+row('numbers','Calculator','Voir les chiffres','Cours, exposition et risque','violet')+'</div>'+moneySummary(s.model)+'</aside>';
}
// The plotted rows reference the original bars. Warm up on up to 29 earlier
// closes, and stop at the right edge even if the series continues for years.
function chartMean30(bars,list){
 if(!list.length)return [];
 const first=bars.indexOf(list[0]);
 const result=new Array(list.length);
 let total=0;
 for(let i=Math.max(0,first-29);i<first;i++)total+=bars[i][4];
 for(let j=0;j<list.length;j++){
  const i=first+j;
  total+=bars[i][4];
  result[j]=i>=29?total/30:null;
  if(i>=29)total-=bars[i-29][4];
 }
 return result;
}
root.adoptedStyleSheets=[...root.adoptedStyleSheets,makeSheet('.flashBox{margin:12px 0 16px;padding:16px;line-height:1.55}.flashBox h2{margin:0 0 12px;font-size:17px}.flashCells{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}.flashCells>div{display:flex;flex-direction:column;align-items:flex-start;gap:3px;padding:12px;border-radius:12px;background:#eff7f5;overflow-wrap:anywhere}.flashCells b{color:#006d65;font-size:13px}.flashCells strong{font-size:16px}.flashCells span,.flashBox p,.flashBox label,.flashHint{font-size:14px}.flashCells small{font-size:12px;color:#475f6d}.flashBox p:last-child{margin-bottom:0}.flashBox .briefOrange{color:#945000}.flashBox summary{cursor:pointer;font-weight:650}.flashBox input{font-size:16px;max-width:100%;margin:6px;border:1px solid #9db8bf;padding:6px;border-radius:6px}@media(max-width:720px){.flashCells{grid-template-columns:repeat(2,minmax(0,1fr));gap:6px}.flashCells>div{padding:9px}.flashBox{padding:12px}}')];
let digest=catalog.signals;
const briefLabels={cash:'En liquidités',up:'À la hausse',down:'À la baisse',half:'Demi-position',openCash:'Sortie à l’ouverture',openDown:'Baisse à l’ouverture',nextCash:'Sortie prévue à la prochaine ouverture',nextDown:'Baisse prévue à la prochaine ouverture',hold:'Position conservée',reload:'Recharge',add:'Apport',trim:'Prise partielle',bam:'Achat',stop:'Sortie de protection'};
function signalBoard(){
 const b=digest;
 if(!b||b.systems?.length!==4)return '';
 const halfDate=t=>when(t);
 const names=['LVR1','LVR2','DYN','4 h'];
 const pending=b.early&&b.early.length===5&&b.early[2]*1000<=Date.now()&&Date.now()<b.early[3]*1000?b.early:null;
 const stamp=pending?new Date(pending[2]*1000).toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'}):'';
 const cards=b.systems.map(([side,watch,draft,moves],i)=>{
  const e=moves.at(-1),d=i===3?b.h:b.d;
  const live=draft&&Date.now()>=Date.parse(draft[0])&&Date.now()-Date.parse(draft[0])<(i===3?14400000:86400000);
  const ready=live&&i<3&&pending?.[4]&&pending[1]<0&&pending[0]===draft[0]&&['down','cash'].includes(draft[1])&&side!==draft[1];
  const marker=ready?'Préalerte · conditions réunies à '+stamp+' · '+briefLabels[draft[1]]:live?'Préalerte · '+briefLabels[draft[1]]:watch?(i===1?'Ouverture attendue':'Seuil à surveiller'):'Position confirmée';
  return '<div><b>'+names[i]+'</b><strong>'+esc(briefLabels[side]||'—')+'</strong><span class="'+(live?'briefOrange':'')+'">'+esc(marker)+'</span><small>'+esc(i===3?'Bougie · '+halfDate(d):dt(d,'long'))+'</small>'+(e?'<small>Dernier événement · '+esc(briefLabels[e[1]]||'—')+' · '+esc(i===3?halfDate(e[0]):dt(e[0],'long'))+'</small>':'')+'</div>';
 }).join('');
 const tone=n=>n<0?'négative':n>0?'positive':'nulle';
 return '<section class="card flashBox"><h2>Signaux publiés</h2><div class="flashCells">'+cards+'</div><p>Participation '+tone(b.breadth)+' au '+esc(dt(b.d,'long'))+'. '+(pending?'Préalerte du '+esc(dt(pending[0],'long'))+' à '+esc(stamp)+' · participation '+tone(pending[1])+'. Ce relevé seul ne valide aucune sortie. ':'')+'Une préalerte peut disparaître. Les positions changent après confirmation. Chaque modèle porte la date de ses dernières données publiées.</p></section>';
}
function expireReading(){
 const box=$('#flashBoard'),e=digest?.early;
 if(!box||!e||e.length!==5||Date.now()<e[3]*1000||box.dataset.expired===String(e[3]))return;
 const published=box.querySelector('.flashHint')?.outerHTML||'';
 box.innerHTML=signalBoard()+published;
 box.dataset.expired=String(e[3]);
}
async function checkBulletin(){
 if(document.hidden||s.page!=='markets'||!$('#flashBoard'))return;
 expireReading();
 try{
  const c=await json('catalog.json',true);
  if(!c.signals||JSON.stringify(c.signals)===JSON.stringify(digest))return;
  if(digest&&(c.signals.d<digest.d||c.signals.h<digest.h))return;
  digest=c.signals;
  const box=$('#flashBoard');
  if(box)box.innerHTML=signalBoard()+'<p class="flashHint">Nouvelle publication. Rechargez les graphiques avec le bouton du bandeau.</p>';
 }catch{}
}

function market(){
 const bars=data.prices[s.index][s.tf],list=windowed(bars,s.tf===2);
 const ma=s.ma?chartMean30(bars,list):null;
 const unit=['Moyenne · 30 semaines','Moyenne · 30 jours','Moyenne · 30 barres'][s.tf];
 chart={list,lines:[{label:'Cours',color:col[0],a:list.map(r=>r[4])},...(s.ma?[{label:unit,color:'#e59a32',a:ma}]:[])],marks:h4Active()?(s.events?h4Moves():[]):s.index===0&&s.tf!==2&&s.events?decisions():[],candle:s.candles};
 const actions=pills('tf',{0:'Hebdo',1:'Jour',2:'4 h'},s.tf)+'<div class="pills graphic">'+btn('line',ico('ChartNoAxesCombined'),' '+(!s.candles?'on':''),'Courbe',!s.candles)+btn('candle',ico('ChartCandlestick'),s.candles?'on':'','Bougies japonaises',s.candles)+'</div>';
 const lg='<span><i class="line" data-color="'+col[0]+'"></i>Cours</span>'+legend('ma',unit,'#e59a32',s.ma)+(s.index===0&&(h4Active()||model().actions.length)?btn('marks',ico('Flag',14)+'Signaux',s.events?'':'off','Afficher les décisions',s.events):'')+iconBtn('topic:trend','CircleHelp','Lire le graphique','quiet');
 if(s.tf===2){
  const graph=quotes()+'<div id="flashBoard">'+signalBoard()+'</div>'+beginnerBar('markets')+'<div class="grid marketgrid">'+chartBox(indexes[s.index],code[s.index],actions,lg)+insight()+'</div>';
  return graph+(h4Active()?section('Journal · Nasdaq 4 h','go:history','Tout le journal')+h4Table(h4Moves().slice(0,4)):row('track','Clock4','Suivre la stratégie sur le Nasdaq','Position, capital et journal 4 h'));
 }
 return quotes()+'<div id="flashBoard">'+signalBoard()+'</div>'+beginnerBar('markets')+'<div class="grid marketgrid">'+chartBox(indexes[s.index],code[s.index],actions,lg)+insight()+'</div>'+section('Que disent les indicateurs ?','indicators','Tout comprendre')+indicators()+section('Journal · Nasdaq','go:history','Tout le journal')+eventTable(decisions().slice(0,4));
}
function meanReading(){
 const tf=s.tf===1&&data.prices[s.index][1].length?1:0,unit=tf?'30 jours':'30 semaines';
 const bars=data.prices[s.index][tf];
 const last=s.period==='custom'?bars.findLast(r=>r[0]<=s.to&&r[0]>=s.from):bars.at(-1);
 const v=last?.[4],avg=last?chartMean30(bars,[last])[0]:null;
 return {v,avg,d:avg>0?100*(v/avg-1):null,unit,day:last?.[0]};
}
function indicators(){
 const [ad,hl,net,pe]=data.ind.map(t=>t.at(-1));
 const {avg,d,unit,day}=meanReading();
 return '<div class="card metrics">'+metric('ind:0','Écart à la moyenne',pct(d),unit+' · '+fr(avg)+(s.period==='custom'&&day?' au '+ddmm(day):''),tone(d))+metric('ind:1','Participation · A/D',fr(ad[1],0),'Hausses et baisses cumulées · '+ddmm(ad[0]))+metric('ind:2','Nouveaux hauts − bas',fr(hl[1],0),'Semaine du '+dt(hl[0]),tone(hl[1]))+metric('ind:3','P/E du S&P 500',fr(pe[1],1)+' ×','Prix rapporté aux bénéfices · '+ddmm(pe[0]))+'</div>';
}

function windowed(all,h4=false){
 const key=h4?s.h4:s.period,last=all.at(-1)[0],d=new Date(last);let from;
 if(key==='max')return all;
 if(key==='ndx')from='1971-02-05';
 else if(key==='custom')return all.filter(v=>v[0]>=s.from&&v[0].slice(0,10)<=s.to);
 else{if(key.endsWith('m'))d.setUTCMonth(d.getUTCMonth()-parseInt(key));else d.setUTCFullYear(d.getUTCFullYear()-Number(key));from=d.toISOString().slice(0,10)}
 return all.filter(v=>v[0]>=from);
}
function legend(a,t,c,on){return btn(a,'<i class="line" data-color="'+c+'"></i>'+t,on?'':'off','Afficher ou masquer '+t,on)}
const dcaTypes=new Map([
 ['M',['M','Mensuel','#b8d9ba','#174521']],
 ['H',['H','Hebdomadaire','#198754','#ffffff']],
 ['×0',['Ⅱ','Pause','#1675c5','#ffffff']],
 ['×−1',['Ⅱ','Pause en phase inverse','#c14d5b','#ffffff']],
 ['—',['—','Rythme indisponible','#e4e9ee','#435463']]
]);
let dcaObserver;
function dcaHint(i){
 const item=chart?.dcaItems?.[i];
 return item?'<div>DCA<strong>'+item[1]+'</strong></div>':'';
}
function dcaStrip(list){
 dcaObserver?.disconnect();
 if(s.page!=='markets'||s.index!==0||s.tf===2||!['sys1','sys2'].includes(s.model)||!list?.length)return '';
 const target=chart,system=s.model,tf=s.tf;
 queueMicrotask(async()=>{
  if(target!==chart)return;
  const block=$('.dcaBlock');
  if(!block)return;
  try{
   const labels=await adapter.dca(system,tf);
   if(target!==chart||!block.isConnected)return;
   if(!labels?.size)throw Error('DCA indisponible');
   const n=list.length,items=list.map(([d])=>dcaTypes.get(labels.get(d))||dcaTypes.get('—'));
   target.dcaItems=items;
   const periods=[],at=[];
   for(let i=0;i<n;i++){
    const prev=periods.at(-1);
    if(prev?.item===items[i])prev.end=i;
    else periods.push({start:i,end:i,item:items[i]});
    at.push(periods.at(-1));
   }
   const track=block.querySelector('.dcaTrack'),line=block.querySelector('.dcaDetail');
   const dateAt=i=>ddmm(list[i][0]);
   const clamp=i=>Math.max(0,Math.min(n-1,i));
   const x=i=>n===1?.5:Math.max(0,Math.min(1,i/(n-1)));
   const paint=()=>{
    const width=track.clientWidth;
    if(!width)return;
    let bars='',text='';
    for(const {start,end,item} of periods){
     const left=n===1?0:x(start-.5)*width,right=n===1?width:x(end+.5)*width;
     bars+='<rect x="'+left+'" width="'+(right-left)+'" height="18" fill="'+item[2]+'"/>';
     if(right-left>19)text+='<text x="'+((left+right)/2)+'" y="13" text-anchor="middle" fill="'+item[3]+'" font-size="12" font-weight="700">'+item[0]+'</text>';
    }
    track.innerHTML='<svg aria-hidden="true">'+bars+text+'</svg>';
   };
   let index=n-1;
   const show=(i,reading=true)=>{
    index=clamp(i);
    const {start,end,item}=at[index];
    const range=dateAt(start)+(start===end?'':' – '+dateAt(end));
    line.textContent=(reading?'':'Au '+dateAt(index)+' · ')+item[1]+(reading?' · '+range:'');
    track.toggleAttribute('data-reading',reading);
    track.style.setProperty('--dca-x','calc('+100*x(index)+'% - 1px)');
    track.setAttribute('aria-valuenow',String(index+1));
    track.setAttribute('aria-valuetext',dateAt(index)+' · '+item[1]);
   };
   track.onpointerdown=track.onpointermove=e=>{
    const rect=track.getBoundingClientRect();
    if(rect.width)show(Math.round((n-1)*(e.clientX-rect.left)/rect.width));
   };
   track.onpointerleave=e=>{if(e.pointerType==='mouse')show(n-1,false)};
   track.onblur=()=>show(n-1,false);
   track.onkeydown=e=>{
    const period=at[index],jump={ArrowLeft:period.start-1,ArrowRight:period.end+1,Home:0,End:n-1,Escape:n-1};
    if(Object.hasOwn(jump,e.key)){e.preventDefault();show(jump[e.key],e.key!=='Escape')}
   };
   show(n-1,false);paint();
   if(window.ResizeObserver){dcaObserver=new ResizeObserver(paint);dcaObserver.observe(track)}
  }catch{
   if(target===chart&&block.isConnected)block.textContent='Rythme des apports indisponible pour cette vue.';
  }
 });
 return '<section class="dcaBlock" aria-label="Rythme des apports réguliers"><div class="dcaHead"><b>Apports DCA · '+models[system]+'</b><div class="dcaKeys"><span><i class="dcaWeekly"></i>H · Hebdo</span><span><i class="dcaMonthly"></i>M · Mensuel</span><span><i class="dcaPaused"></i>Ⅱ · Pause</span></div></div><div class="dcaTrack" tabindex="0" role="slider" aria-label="Périodes DCA, flèches pour passer d’une période à l’autre" aria-valuemin="1" aria-valuemax="'+list.length+'" aria-valuenow="'+list.length+'"></div><div class="dcaDetail" aria-live="polite">Lecture des périodes…</div></section>';
}
function riskStrip(){
 if(s.page!=='markets'||s.tf===2||!chart.list.length)return '';
 const items=adapter.risk(s.model,s.index,s.tf,chart.list);
 chart.risk=AWW_HISTORY_MARKERS.riskView({items,style:riskIndexStyle,format:ddmm,info:ico('CircleHelp',15)});
 return chart.risk.markup;
}
function chartBox(t,sub,actions,lg){
 const h=chart.intraday||(s.tf===2&&s.page==='markets');
 const ranges=h?[['1m','1 mois'],['3m','3 mois'],['6m','6 mois'],['1','1 an'],['max','Max']]:[['1','1 an'],['3','3 ans'],['5','5 ans'],['10','10 ans'],['ndx','NDX'],['max','Max']];
 const k=h?s.h4:s.period,log=chart.log||(!chart.capital&&['ndx','max'].includes(k));
 chart.log=log;
 const custom=k==='custom'&&chart.list.length>0;
 const caption=custom?'<div class="rangeCaption">'+ico('CalendarRange',15)+'Du '+ddmm(chart.list[0][0])+' au '+ddmm(chart.list.at(-1)[0])+'</div>':'';
 return `<section class="card chart ${s.large?'expanded':''}"><div class="xhead"><div class="title"><h2>${t}</h2>${sub?'<span>'+sub+'</span>':''}</div><div class="actions">${actions}${iconBtn('expand',s.large?'Minimize2':'Maximize2',s.large?'Réduire':'Plein écran')}</div></div><div class="legend">${lg}${btn('old:'+(chart.intraday?'h4equity':chart.capital?'equity':priv?'chart-stack':'price'),'Détail '+ico('ArrowRight',14),'link','Graphiques détaillés')}</div><div class="plot" role="img" tabindex="0" aria-label="Graphique de ${t}. Utilisez les flèches gauche et droite pour lire les valeurs."></div>${riskStrip()}${dcaStrip(chart.list)}${caption}<div class="chartEnd"><div class="tabs">${ranges.map(([a,l])=>btn('period:'+a,l,k===a?'on':'',a==='ndx'?'Historique Nasdaq depuis le 5 février 1971':l,k===a)).join('')}</div>${btn(h?'topic:time':'dates',ico('CalendarRange',16)+(log?'Échelle log':k==='custom'?'Mes dates':h?'UTC':'Période'),custom?'small rangeOn':'small',h?'Période et conventions':'Choisir les dates')}</div></section>`
}
function draw(){
 const el=$('.plot');if(!el||!chart||shell.hidden)return;
 const {list,lines,marks=[],candle,capital,log}=chart,n=list.length,W=el.clientWidth,H=el.clientHeight;
 if(n<2){el.innerHTML='<p>Élargissez la période pour tracer au moins deux points.</p>';return}
 let short=W<535,top=20,B=H-35,L=short?6:9,R=W-(short?62:80),lo=Infinity,hi=-Infinity;
 const f=v=>log?Math.log10(Math.max(1e-32,v)):v,g=v=>log?10**v:v;
 function bound(v){if(v!=null&&isFinite(v)){lo=Math.min(lo,f(v));hi=Math.max(hi,f(v))}}
 lines.forEach(t=>t.a.forEach(bound));if(candle)list.forEach(v=>{bound(v[2]);bound(v[3])});
 let span=hi-lo||1;lo-=span*.065;hi+=span*.065;
 // Public H4 has sparse capital samples before the splice. The final field
 // is their absolute bar number in the same calendar as the classic reader.
 const mapped=chart.intraday&&Number.isInteger(list[0][3]);
 const first=mapped?list[0][3]:0,last=mapped?list[n-1][3]:n-1;
 const x=i=>L+(R-L)*((mapped?list[i][3]:i)-first)/(last-first),y=v=>B-(B-top)*(f(v)-lo)/(hi-lo),r=v=>Math.round(v*10)/10;
 const diff=(hi-lo)/(short?4.7:5.7),d=10**Math.floor(Math.log10(diff)),step=([1,1.5,2,2.5,3,4,5,6,8,10].find(v=>v*d>=diff)||10)*d;
 const txt=(a,b,t,anc='start',c='#657a88',size=short?10.5:12,w=480)=>`<text x="${a}" y="${b}" font-weight="${w}" text-anchor="${anc}" font-size="${size}" fill="${c}">${t}</text>`;
 const grid=(a,b,c,d,co='#dce5e9')=>`<path d="M${a} ${b}L${c} ${d}" stroke="${co}" stroke-dasharray="3 4"/>`;
 let svg='',end=y(lines[0].a.at(-1));
 for(let j=Math.ceil(lo/step);j*step<=hi;j++){
  const v=g(j*step),b=y(v);svg+=grid(L,b,R,b);
  if(capital||Math.abs(b-end)>19)svg+=txt(W-4,b+4,Math.abs(v)>1e6?sci(v,1):fr(v,Math.abs(v)<10?2:0)+(s.dd&&capital?' %':''),'end');
 }
 const year=i=>Number(list[i][0].slice(0,4));
 if(year(n-1)-year(0)>=3){
  // Annual marks stay on actual January bars. Thin the labels on phones.
  const spanYears=year(n-1)-year(0),limit=Math.max(2,Math.floor((R-L)/(short?47:44)));
  const stride=[1,2,3,4,5,10,20,25,50,100].find(v=>v*limit>=spanYears)||100;
  let previous=-Infinity;
  for(let i=0;i<n;i++){
   const yr=year(i);
   if(i&&yr===year(i-1))continue;
   const a=x(i);
   if(i&&a>L+4&&a<R-4)svg+=grid(a,top,a,B,'#e5edef');
   if(i&&(yr===year(n-1)||yr%stride||a-previous<40||R-a<37))continue;
   svg+=txt(a,H-11,yr,i?'middle':'start');previous=a;
  }
  svg+=txt(R,H-11,year(n-1),'middle');
 }else{
 const labels=Math.min(n,short?4:W<700?6:8);
 for(let j=0;j<labels;j++){
 const i=Math.round((n-1)*j/(labels-1)),date=list[i][0],dateobj=new Date(date);
 const t=n<100&&(s.tf!==0||capital)?date.slice(5,10).split('-').reverse().join('/'):dateobj.toLocaleDateString('fr-FR',{month:'short',year:'2-digit',timeZone:'UTC'}).replace('.','');
 svg+=txt(x(i),H-11,t,j===0?'start':j===labels-1?'middle':'middle');
 }
 }
 const pick=a=>{
 if(mapped){
  const out=[0];
  for(let i=1;i<n-1;){
   const pixel=Math.floor(x(i));let low=i,high=i;
   while(i<n-1&&Math.floor(x(i))===pixel){
    if(a[i]<a[low])low=i;if(a[i]>a[high])high=i;i++;
   }
   out.push(Math.min(low,high));if(low!==high)out.push(Math.max(low,high));
  }
  out.push(n-1);return out;
 }
 const out=[],step=Math.max(1,Math.floor(n/((R-L)*.95)));
 for(let j=0;j<n;j+=step){let l=j,h=j;
 for(let k=j+1;k<Math.min(n,j+step);k++){if(a[k]<a[l])l=k;if(a[k]>a[h])h=k}
 out.push(Math.min(l,h));if(l!==h)out.push(Math.max(l,h))}
 if(out.at(-1)!==n-1)out.push(n-1);return out.filter(i=>a[i]!=null)};
 lines.forEach(({color,a},j)=>{
 if(candle&&j===0){
 const stride=Math.max(1,Math.ceil(n*3.2/(R-L))),width=Math.max(1,Math.min(14,(R-L)*stride/n*.64));
 for(let i=0;i<n;i+=stride){
 const subset=list.slice(i,i+stride),xc=x(i),o=y(subset[0][1]),c=y(subset.at(-1)[4]),h=y(Math.max(...subset.map(t=>t[2]))),l=y(Math.min(...subset.map(t=>t[3]))),ink=o>=c?'#008672':'#d1585a';
 svg+=`<path stroke="${ink}" d="M${xc} ${h} V${l}"/><rect fill="${ink}" x="${xc-width/2}" y="${Math.min(o,c)}" width="${width}" height="${Math.max(1,Math.abs(o-c))}"/>`
 }chart.stride=stride;return}
 const idx=pick(a);if(!idx.length)return;
 const path='M'+idx.map(i=>r(x(i))+' '+r(y(a[i]))).join('L');
 if(j===0&&(!capital||lines.length===1))svg+=`<defs><linearGradient id="tint" x2="0" y2="1"><stop stop-color="${color}" stop-opacity=".21"/><stop offset="1" stop-color="${color}" stop-opacity=".015"/></linearGradient></defs><path fill="url(#tint)" d="${path} L${R} ${B} L${L} ${B} Z"/>`;
 svg+=`<path d="${path}" fill="none" stroke="${color}" stroke-width="${capital?1.95:j?2.15:2.55}" ${capital&&lines[j].label===names.hold?'stroke-dasharray="6 4"':''} stroke-linejoin="round" stroke-linecap="round"/>`;
 });
 if(!capital){
 const w=short?60:76;
 svg+=grid(L,end,R,end,'#53b7a9')+`<circle cx="${R}" cy="${end}" r="5" fill="#008876" stroke="white" stroke-width="2"/><rect fill="#007f70" x="${W-w+2}" y="${end-12}" width="${w}" height="24" rx="5"/>`+txt(W-w/2+2,end+4,fr(list.at(-1)[4],short?0:2),'middle','white',short?11:12,680);
 }
 let prev=Infinity;
 for(const z of marks){
 if(z.date<list[0][0]&&(s.tf===2||s.tf===1))continue;
 let i=0,hi=n;
 while(i<hi){const mid=(i+hi)>>1;if(list[mid][0]<z.date)i=mid+1;else hi=mid}
 if(i===n)continue;
 const a=x(i),b=y(list[i][4]);if(prev-a<(short?65:92))continue;prev=a;
 const tc=z.after===0?'#976212':z.after<0?'#ae354d':'#006b5c';
 const bg=z.after===0?'#fff3d6':z.after<0?'#ffebef':'#e0f6ee';
 const str=z.code&&z.after===0?'Sortie':z.type==='tp'?'TP':z.code==='reload'?'Recharge':z.code==='bam'?'BAM':kind(z.after);
 const w=str.length*6.3+18,xc=Math.max(L+w/2,Math.min(R-w/2,a)),v=b>B-53?b-42:b+42;
 svg+=`<path d="M${a} ${b}V${v}" stroke="${tc}" stroke-dasharray="3 2"/><circle cx="${a}" cy="${b}" r="4.5" stroke="white" stroke-width="2" fill="${tc}"/><g data-a="${h4Active()?'h4event':'event'}:${z.id}" ><rect x="${xc-w/2}" y="${v-11}" width="${w}" height="22" rx="6" fill="${bg}" stroke="${tc}" stroke-opacity=".3"/>${txt(xc,v+4,str,'middle',tc,11,700)}</g>`;
 }
 el.innerHTML=`<svg aria-hidden="true">${svg}<g id="cross"></g></svg><div class="hint" hidden></div>`;
 const showRisk=chart.risk?.mount($('.ri'),L,R,W);
 const cursor=$('#cross'),hint=$('.hint');let current=n-1;
 function read(i){
 const next=Math.max(0,Math.min(n-1,i));if(current===next&&!hint.hidden)return;current=next;const a=x(current),p=list[current];
 cursor.innerHTML=grid(a,top,a,B,'#657a88')+lines.map(l=>l.a[current]==null?'':`<circle fill="${l.color}" r="4" cx="${a}" cy="${y(l.a[current])}" stroke="#fff" stroke-width="2"/>`).join('');
 const vrow=(l,v)=>'<div>'+l+'<strong>'+num(v)+(capital&&s.dd?' %':'')+'</strong></div>';
 hint.innerHTML='<b>'+when(p[0])+'</b>'+lines.map(l=>vrow(l.label,l.a[current])).join('')+(candle?vrow('Ouverture',p[1])+vrow('Haut',p[2])+vrow('Bas',p[3]):'')+(showRisk?.(current)||'')+dcaHint(current);hint.hidden=false;
 hint.style.left=Math.max(0,Math.min(W-hint.offsetWidth,a>W/2?a-hint.offsetWidth-12:a+12))+'px';
 }
 const reset=()=>{hint.hidden=true;cursor.innerHTML='';current=n-1;showRisk?.(current)};
 el.onpointermove=el.onpointerdown=e=>{
  if(e.target.closest('[data-a]'))return;
  const px=e.clientX-el.getBoundingClientRect().left;
  if(!mapped)return read(Math.round((px-L)/(R-L)*(n-1)));
  let a=0,b=n-1;
  while(b-a>1){const mid=(a+b)>>1;if(x(mid)<px)a=mid;else b=mid}
  read(px-x(a)<=x(b)-px?a:b);
 };
 el.onpointerleave=e=>{if(e.pointerType==='mouse')reset()};el.onblur=reset;el.onkeydown=e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();read(current+(e.key==='ArrowRight'?1:-1))}if(e.key==='Escape')reset()};
}
function stats(arr){
 let peak=0,max=0,trough,high,highDate,lowDate;const prices=[],dd=[],ret=[];
 arr.forEach(([date,v],i)=>{if(v>peak){peak=v;highDate=date}let loss=(v/peak-1)*100;if(loss<max){max=loss;trough=date;high=highDate}
 prices.push(v/arr[0][1]*100);dd.push(loss);if(i>0)ret.push(v/arr[i-1][1]-1)});
 const years=(Date.parse(arr.at(-1)[0])-Date.parse(arr[0][0]))/31556952000;
 const mean=ret.reduce((p,v)=>p+v,0)/ret.length,vol=100*Math.sqrt(252*ret.reduce((p,v)=>p+(v-mean)**2,0)/(ret.length-1));
 return {prices,dd,max,high,trough,vol,value:prices.at(-1),cagr:years>0?(Math.pow(prices.at(-1)/100,1/years)-1)*100:null,years};
}
let report;
function compute(){
 const raw={...Object.fromEntries(Object.keys(models).map(k=>[k,data.models[k].curve])),hold:data.hold};
 const low=Object.values(raw).map(a=>a[0][0]).sort().at(-1),high=Object.values(raw).map(a=>a.at(-1)[0]).sort()[0];
 const list=windowed(data.hold.filter(v=>v[0]>=low&&v[0]<=high));
 if(list.length<3)return null;
 const range=Object.fromEntries(Object.entries(raw).map(([k,a])=>[k,a.filter(v=>v[0]>=list[0][0]&&v[0]<=list.at(-1)[0])]));
 const res=Object.fromEntries(Object.entries(range).map(([k,a])=>[k,stats(a)]));
 return {list,res};
}
function capital(){
 if(h4Active())return h4Capital();
 const key=[s.period,s.from,s.to,...Object.values(data.models).map(m=>m.curve)];if(!report||key.some((v,i)=>v!==report.cacheKey[i])){report=compute();if(report)report.cacheKey=key;}if(!report)return '<div class="card padded">Période trop courte. '+btn('period:3','Revenir à trois ans','link')+'</div>';
 const {list,res}=report,r=res[s.model],ms=modelName(),keys=Object.keys(names);
 chart={list,capital:true,lines:keys.filter(k=>s.compare.includes(k)).map(k=>({label:names[k],color:colors[k],a:s.dd?res[k].dd:res[k].prices})),log:!s.dd&&r.years>6};
 let legendes=keys.map(k=>legend('toggle:'+k,names[k],colors[k],s.compare.includes(k))).join('');
 const chartCard=chartBox(s.dd?'Recul depuis le sommet':'Capital simulé',s.dd?'%':'BASE 100',pills('dd',{0:'Capital',1:'Baisses'},+s.dd),legendes);
 const side='<aside class="card insight">'+hero(ms+' · '+num(r.value),r.value>=1e9?'Montant simulé pour 100 au départ. Les gains sont réinvestis sans limite de taille. Les grands chiffres se lisent en puissances de dix.':'Pour 100 au départ, voici la valeur finale simulée sur cette période. La courbe peut subir de fortes baisses en cours de route.','Capital en fin de période',ddmm(list[0][0])+' – '+ddmm(list.at(-1)[0]),'Wallet','up')+'<div class="reads">'+row('topic:annual','TrendingUp','Rendement annualisé',pct(r.cagr)+' par an')+row('topic:drawdown','TrendingDown','Baisse maximale',pct(r.max)+' · '+dt(r.trough),'gold')+row('stats:'+s.model,'Calculator','Détail des calculs','Risque, volatilité et capital final','violet')+'</div></aside>';
 return beginnerBar('capital')+'<div class="grid">'+chartCard+side+'</div>'+section('Comparaison sur la même période','topic:annual','Méthode')+'<div class="card table stats"><div class="tr th"><span>Stratégie</span><span>Capital final</span><span>Rendement annualisé</span><span>Volatilité</span><span>Recul max.</span><span></span></div>'+keys.map(k=>btn('stats:'+k,'<span class="ln">'+dot(colors[k])+names[k]+'</span><span>'+num(res[k].value)+'</span><span class="'+tone(res[k].cagr)+'">'+pct(res[k].cagr)+'</span><span>'+pct(res[k].vol,2,false)+'</span><span class="loss">'+pct(res[k].max)+'</span>'+ico('ChevronRight',16),'tr '+(k===s.model?'sel':''))).join('')+'</div>'+note('Les courbes partent de 100 au premier jour commun de la période. Le modèle conserve les décisions prises avant cette date. '+('')+'Ces simulations ne constituent pas une prévision.');
}

// Figures use either explicitly labelled examples, or the dates common to all displayed series.
const ink='#193c50',jade='#007c6b',rose='#b34451',blue='#3267b5',gold='#976000';
const picture=(h,body,alt,w=340)=>'<svg class="diagram" viewBox="0 0 '+w+' '+h+'" role="img" aria-label="'+esc(alt)+'">'+body+'</svg>';
const word=(x,y,t,c=ink,anchor='middle',sz=13)=>'<text x="'+x+'" y="'+y+'" text-anchor="'+anchor+'" font-size="'+sz+'" fill="'+c+'">'+esc(t)+'</text>';
const segment=(x,y,X,Y,c='#c9dbe1',width=1,dash='')=>'<path d="M'+x+' '+y+' L'+X+' '+Y+'" stroke="'+c+'" stroke-width="'+width+'" stroke-dasharray="'+dash+'"/>';
const slab=(x,y,w,h,c,r=5)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+c+'"/>';
const spot=(x,y,c,r=4)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+c+'"/>';
const trace=(a,c,width=2.7,dash='')=>'<polyline points="'+a.map(r=>r.join(',')).join(' ')+'" stroke="'+c+'" stroke-width="'+width+'" stroke-dasharray="'+dash+'" stroke-linejoin="round" stroke-linecap="round" fill="none"/>';
const figure=(svg,title)=>'<figure class="eduFigure">'+svg+'<figcaption>'+title+'</figcaption></figure>';
const navChoices=(a,items,sel,label)=>'<div class="schoolNav" role="group" aria-label="'+esc(label)+'">'+Object.entries(items).map(([k,t])=>btn(a+':'+k,t,'','',sel===k)).join('')+'</div>';
function stepsFigure(values,labels,captions,alt,dark=false){
 const text=dark?'#f1ffff':ink,muted=dark?'#b8d5e0':'#526d7a';
 const lo=Math.min(...values),hi=Math.max(...values),points=values.map((v,i)=>[42+i*128,90-45*(v-lo)/(hi-lo||1)]);
 let svg='';
 points.forEach(([x,y],i)=>{
  if(i)svg+=segment(...points[i-1],x,y,values[i]<values[i-1]?(dark?'#ffa99b':rose):(dark?'#74e6c6':jade),3);
  svg+=word(x,15,captions[i],muted)+segment(x,y,x,104,dark?'#66808d':'#bed0d4',1,'3 4')+spot(x,y,text,4.5)+word(x,126,labels[i],text,'middle',15);
 });
 return picture(135,svg,alt);
}
function profileBadge(k){
if(k==='h4'){
  const xs=[[12,27],[72,37],[105,56],[139,46],[180,69],[205,55],[242,68],[293,19]];
  return picture(84,trace(xs,jade,2.4)+segment(12,27,246,61,ink,1.7,'4 3')+spot(253,57,rose,4)+word(160,18,'Cassure à la hausse',ink),'Franchissement d’une droite descendante',328);
 }

 let g=word(12,17,'100 € investis',ink,'start')+word(316,17,'Exposition à la hausse',ink,'end');
 if(k==='dyn'){
  g+=slab(12,30,304,16,'#dfefec')+slab(12,30,173,16,jade)+segment(185,26,185,51,ink,2)+segment(103,58,265,58,jade,2)+trace([[110,53],[103,58],[110,63]],jade,2)+trace([[258,53],[265,58],[258,63]],jade,2)+word(184,78,'Taille variable',jade);
  return picture(84,g,'Le montant exposé peut augmenter ou diminuer.',328);
 }
 const twice=k==='sys2',w=twice?304:152,c=twice?'#7853ac':blue;
 g+=slab(12,30,304,16,'#eaf0f6')+slab(12,30,w,16,c)+segment(164,27,164,50,'white',2)+word(12,67,'0 €',ink,'start',12)+word(164,67,'100 €',twice?ink:c,'middle',twice?12:15)+word(316,67,'200 €',twice?c:ink,'end',twice?15:12);
 return picture(84,g,twice?'Une allocation de 100 euros vise 200 euros d’exposition quotidienne.':'Une allocation de 100 euros vise 100 euros d’exposition.',328);
}
const philosophies={
 sys1:['Suivi léger','Rester investi plus longtemps','Sans levier à la hausse, le modèle reste investi au signal neutre. Il alterne entre hausse et baisse. Un signal neutre ne suspend pas les achats mensuels ou hebdomadaires.'],
 sys2:['Levier quotidien','Amplifier les mouvements','À la hausse, le levier quotidien ×2 amplifie gains et pertes. Au signal neutre, LVR2 sort du marché. À la baisse, il vise l’inverse simple.'],
 dyn:['Suivi actif','Adapter la taille de la position','Réserve, recharges après repli, sortie au FLAT et position à la baisse en SHORT.'],
 h4:['CFD','Système 4 heures','Le modèle suit les cassures et les fausses cassures. Il peut prendre une position à la hausse ou à la baisse, avec un stop de protection.']
};
function compareStopsLink(){
 return row('protect:gap','ShieldCheck','Comparer les stops','LVR1, LVR2 et DYN face à la même baisse','blue');
}
function reserveExample(){
 const rows=[
  ['Au départ',100,10.5,'10,50 €','89,50 €'],
  ['Après le stop',20,10.5,'10,50 €','9,50 €'],
  ['À la reprise',20,2.1,'2,10 €','17,90 €']
 ];
 const chart=picture(161,
  word(9,15,'Capital',ink,'start')+word(221,15,'Réserve',blue,'end')+word(330,15,'Hors réserve',jade,'end')+
  rows.map(([title,total,reserve,held,free],i)=>{
   const y=38+45*i,x=9,w=3.2;
   return word(x,y,title+' · '+total+' €',ink,'start')+word(221,y,held,blue,'end')+word(330,y,free,jade,'end')+
    slab(x,y+7,100*w,9,'#e6edf1',2)+slab(x,y+7,reserve*w,9,blue,1)+slab(x+reserve*w,y+7,(total-reserve)*w,9,jade,1);
  }).join(''),
  'Sur 100 €, DYN met 10,50 € en réserve. Après la perte de 80 €, le compte vaut 20 €, réserve comprise. Au signal suivant, la nouvelle réserve est de 2,10 € et la poche active de 17,90 €.');
 return '<h3>Que reste-t-il après un stop DYN ?</h3>'+
  '<p>Autre exemple fictif, indépendant des cours ci-dessus. Sur 100 €, on met 10,5 % de côté. Supposons que la perte au stop atteigne 80 €, frais compris.</p>'+
  figure(chart,'Le bleu représente la réserve. Le vert montre le reste du capital. La partie grise représente la perte.')+
  '<p>Après le stop, les 20 € disponibles comprennent déjà les 10,50 € de réserve.</p>'+
  '<p><b>Le stop garantit un prix dans la simulation.</b> Le portage, c’est le coût de garder une position LONG ouverte. AWW le déduit au fil des jours. Même si le stop reste intact, ces frais peuvent entamer la réserve. Dans cet exemple, la courbe ne descendrait pas sous 10,50 € car le modèle applique ce plancher.</p>'+
  '<p><b>Au prochain signal accepté</b>, la réserve est recalculée sur les 20 € restants. DYN isole 2,10 € et dimensionne la nouvelle position avec 17,90 €.</p>'+
  '<p><b>LVR1 et LVR2</b> ne mettent aucun pourcentage fixe de côté. Sortir du placement signifie vendre les parts. Les liquidités restent sur le compte en attendant le prochain investissement. Suspendre les versements ne vend aucune part.</p>';
}
function compareStops(mode){
 const flat=mode==='flat',gap=mode!=='continuous';
 const chart=picture(152,
  segment(105,82,flat?182:329,82,rose,1.8,'5 4')+
  trace([[12,28],[55,76],[105,28],[130,38],[153,32],[182,58]],ink)+
  spot(55,76,blue)+word(55,102,'Creux 92',blue)+
  spot(105,28,jade)+word(105,16,'Achat 100',jade)+
  (gap?segment(182,58,254,106,'#8097a4',1.8,'2 5')+spot(182,58,flat?blue:ink)+(flat?word(228,47,'FLAT à 95',blue):word(228,47,'Clôture 95',ink)):trace([[182,58],[218,82],[254,106]],ink))+
  trace([[254,106],[275,118],[300,101],[327,109]],ink)+spot(254,106,gap?rose:ink)+
  word(256,141,gap?'Ouverture 87':'Cours 87',gap?rose:ink)+
  (flat?word(145,102,'Stop annulé',rose):(gap?spot(218,82,rose,5)+spot(218,82,'#fff',3):spot(218,82,rose))+word(324,73,'Stop DYN 91',rose,'end',14)),
  'Achat à 100, stop DYN à 91. '+(flat?'FLAT à la clôture à 95. LVR1 conserve, DYN sort à 95 et LVR2 à l’ouverture suivante à 87.':gap?'Le marché clôture à 95 et rouvre à 87.':'Le cours passe par 91 avant de descendre à 87.'));
 const scenario=navChoices('protect',{continuous:'Baisse continue',gap:'Ouverture à 87',flat:'Avec FLAT'},flat?'flat':gap?'gap':'continuous','Comparer les scénarios');
 const result=fact('LVR1','Reste investi')+
  fact('LVR2',flat?'Sort à 87':'Reste investi')+
  fact('DYN',flat?'Sort à 95':'Sort à 91');
 const body=intro('Exemple fictif. Les trois modèles achètent à 100. Seul DYN a un stop, ici à 91. '+(flat?'Cette fois, un signal FLAT est confirmé à la clôture à 95.':'Aucun signal de vente n’intervient.'))+
  scenario+figure(chart,flat?'DYN sort au FLAT à 95. Son stop ne peut plus être touché. LVR2 vend à l’ouverture suivante, à 87.':gap?'De la clôture à 95 à l’ouverture à 87, le marché a franchi le stop DYN sans coter à 91.':'Le cours atteint le stop DYN à 91, puis poursuit sa baisse jusqu’à 87.')+
  '<div aria-live="polite">'+result+'</div>'+
  note(flat?'LVR1 conserve sa position. LVR2 subit la baisse entre les deux séances avant sa vente. DYN est déjà en liquidités.':'Sans signal, LVR1 et LVR2 restent exposés à la baisse. '+(gap?'DYN simule une sortie à 91 grâce au stop garanti, même si le marché rouvre à 87.':'Seul DYN sort sur le stop.'))+
  '<p><b>Comment lire cet exemple ?</b> LVR1 et LVR2 suivent les signaux sans stop de prix. Au signal neutre, LVR1 conserve sa position et LVR2 vend.</p>'+
  '<p><b>Comment lire les stops DYN ?</b> Certaines distances s’inspirent des mouvements défavorables les plus marqués du passé. Cette lecture après coup introduit un biais rétrospectif. Des épisodes plus récents ont pu servir à choisir une distance appliquée à une opération ancienne.</p>'+
  '<p>Le marché peut dépasser ces repères. Dans cet exemple fictif, le prix de sortie est garanti par hypothèse. Rien ne garantit que le stop restera hors d’atteinte.</p>'+
  '<p>Une prise de bénéfices réduit une position gagnante. Elle joue un rôle différent de celui d’un stop.</p>'+
  reserveExample()+row('profile:dyn','GraduationCap','Comprendre DYN','Levier, réserve et recharges');
 panel('Une baisse, trois réponses',body,'Comparer les stops');
}
function profileCards(){
 return '<div class="programs">'+Object.keys(profiles).map(k=>{
  const [stamp,title,desc]=philosophies[k];
  return btn('profile:'+k,'<span class="programTitle">'+profiles[k]+'<small>'+stamp+'</small></span><b>'+title+'</b>'+profileBadge(k)+'<span class="reason">'+desc+'</span><span class="miniLink">Découvrir '+profiles[k]+ico('ArrowRight',16)+'</span>','program card '+k);
 }).join('')+'</div>';
}
function beginnerBar(where){
 if(h4Active())return '<div class="teachBar"><p><b>Nasdaq · 4 h</b> · '+data.intraday.caption+'</p>'+btn('profile:h4',ico('GraduationCap',17)+'Comprendre le 4 h'+ico('ChevronRight',15))+'</div>';
 const capitalPage=where==='capital';
 return '<div class="teachBar"><p>'+(capitalPage?'<b>Départ à 100.</b> Comparez le capital final et la plus forte baisse en chemin.':'<b>Première visite ?</b> Un indice mesure le marché. Le modèle indique comment le suivre.')+'</p>'+
 btn(capitalPage?'profile:'+s.model:'go:learn',ico(capitalPage?'Layers':'GraduationCap',17)+(capitalPage?'Comment fonctionne '+modelName()+' ?':'Comprendre les quatre stratégies')+ico('ChevronRight',15))+'</div>';
}
function commonLesson(){
 const first=stepsFigure([100,110,99],['100 €','110 €','99 €'],['Départ','+10 %','−10 %'],'Après une hausse de dix pour cent et une baisse de dix pour cent, il reste 99 euros.');
 panel('Ce que les modèles ont en commun',intro('Le Nasdaq 100 résume le prix d’un ensemble d’actions. AWW simule différentes façons de suivre ses mouvements.')+
 figure(first,'La baisse s’applique à 110 €. Elle coûte 11 €, alors que la première hausse a rapporté 10 €.')+
 '<h3>Dans quel sens va mon placement ?</h3>'+explainFigure('signal')+
 '<h3>Comment lire AWW ?</h3>'+row('topic:trend','ChartSpline','1 · Marchés','Lire le cours et la tendance')+row('topic:signal','Flag','2 · Journal','Passer du signal à la position')+row('topic:drawdown','TrendingDown','3 · Capital','Regarder les baisses en cours de route')+
 (priv?commonDeep():'')+row('profile:sys1','Layers','Comparer les modèles','Partir du plus simple, LVR1')+jump('go:learn','Revoir le parcours'),'Les bases · 100 € fictifs');
}
function explainFigure(k){
 if(k==='start')return figure(stepsFigure([100,110,99],['100 €','110 €','99 €'],['Départ','+10 %','−10 %'],'Cent euros deviennent 110 euros puis 99 euros.'),'Deux variations opposées de 10 % ne se compensent pas.');
 if(k==='drawdown')return figure(stepsFigure([100,70,100],['100 €','70 €','100 €'],['Sommet','−30 %','+42,86 %'],'Il faut regagner 42,86 % sur 70 pour revenir à 100.'),'La baisse se mesure à partir du dernier sommet.');
 if(k==='annual')return figure(stepsFigure([100,105,110.25],['100 €','105 €','110,25 €'],['Départ','An 1','An 2'],'Cinq pour cent par an correspondent à 110,25 euros après deux ans.'),'Exemple fictif à 5 % par an. Le gain de la première année produit aussi un gain.');
 if(k==='signal'||k==='leverage'){
  const magnify=k==='leverage',rows=magnify?[['Sans levier',102],['Levier ×2',104],['Inverse ×1',98]]:[['À la hausse',102],['En liquidités',100],['À la baisse',98]];
  let g=word(8,16,'Position',ink,'start')+word(331,16,'Après une hausse de 2 %',ink,'end')+segment(192,24,192,132,'#a8bfc7',1.5);
  rows.forEach(([name,v],i)=>{const y=44+35*i,c=v>100?jade:v<100?rose:ink;
   g+=word(8,y,name,ink,'start')+slab(Math.min(192,192+(v-100)*20),y-11,Math.max(3,Math.abs(v-100)*20),12,c,3)+word(331,y,v+' €',c,'end',14);
  });
  return figure(picture(137,g,rows.map(([t,v])=>t+' '+v+' €').join(', ')),'Sur une séance, avec 100 € au départ et une position complète, hors frais et change.');
 }
 if(k==='bar'){
  const candle=(x,a,b,h,l,c)=>segment(x,h,x,l,c,2)+slab(x-15,Math.min(a,b),30,Math.abs(b-a),c,3);
  return figure(picture(145,candle(87,96,55,26,114,jade)+candle(264,55,96,26,114,rose)+word(171,16,'Plus haut')+word(171,129,'Plus bas')+word(63,57,'103',jade,'end')+word(63,101,'100',jade,'end')+word(290,57,'103',rose,'start')+word(290,101,'100',rose,'start')+word(87,140,'Hausse',jade)+word(264,140,'Baisse',rose)+word(170,58,'Clôture / début')+word(170,101,'Début / clôture'),'La première séance ouvre à 100 et finit à 103. La seconde fait le trajet inverse.'),'Exemple de deux séances. La mèche indique les extrêmes.');
 }
 if(k==='trend'){
  const a=[108,91,96,74,89,59,48,69,55,42,45,29,53,60,78,86],b=a.map((v,i)=>a.slice(Math.max(0,i-4),i+1).reduce((u,t)=>u+t,0)/Math.min(i+1,5));
  const line=v=>v.map((y,i)=>[13+21*i,y+8]);
  return figure(picture(137,trace(line(a),jade)+trace(line(b),'#d88710',3)+word(12,17,'Cours',jade,'start')+word(91,17,'Moyenne',gold,'start')+spot(266,61,ink,3)+word(328,125,'Cours sous la moyenne',ink,'end'),'Une courbe de prix et sa moyenne plus lisse se croisent.'),'Schéma simplifié. Une moyenne réagit avec retard. Un croisement isolé ne suffit pas à décider.');
 }
 if(k==='time')return figure(stepsFigure([100,97,102],['100','97','102'],['Lundi','Mercredi','Vendredi'],'La semaine clôture à 102 malgré la baisse du mercredi.'),'Exemple fictif. Le graphique hebdomadaire résume plusieurs séances.');
 return priv?extraFigure(k):'';
}
function indicatorFigure(i){
 if(i===0)return explainFigure('trend');
 if(i===3)return figure(picture(92,slab(5,6,104,75,'#dfedfe')+slab(122,6,96,75,'#eee8f8')+slab(231,6,104,75,'#d7f0e9')+word(57,30,'Cours')+word(57,59,'100 €',blue,'middle',18)+word(170,30,'Bénéfice')+word(170,59,'5 €','#7750b0','middle',18)+word(283,30,'P/E')+word(283,59,'20 fois',jade,'middle',18),'Cent euros divisés par cinq euros de bénéfice par action donnent vingt.'),'Exemple pour une action. Le prix vaut 20 fois le bénéfice annuel par action.');
 const hi=i===2;
 return figure(picture(105,slab(10,36,205,20,jade)+slab(218,36,112,20,rose)+word(10,22,hi?'65 sommets':'65 hausses',jade,'start')+word(330,22,hi?'35 creux':'35 baisses',rose,'end')+word(170,85,'65 − 35 = +30',ink,'middle',18),'Sur cent titres, 65 contre 35 donnent un solde de 30.'),hi?'Exemple parmi les titres atteignant un extrême sur un an.':'Exemple fictif. Le solde du jour s’ajoute à la ligne A/D.');
}
const lessonOrder=['start','trend','bar','time','signal','leverage','drawdown','annual'];
function nextLesson(k){
 const i=lessonOrder.indexOf(k),next=topics.find(t=>t[0]===lessonOrder[i+1]);
 return i<0?'':row(next?'topic:'+next[0]:'profile:sys1','ArrowRight',next?next[1]:'Découvrir les quatre stratégies','Étape suivante','blue');
}
function profile(k){
 if(k==='h4')return h4Profile();
 if(!models[k])k=s.model;
 const one=k==='sys1',two=k==='sys2';
 const introText=one?'Avec un horizon long et peu de temps pour intervenir, commencez par étudier LVR1. Il cherche à rester investi pendant les corrections. Les baisses peuvent être importantes.':two?'Ce modèle vise deux fois la variation quotidienne du Nasdaq pendant les phases de hausse. L’effet du levier se renouvelle chaque jour.':'La part du capital exposée au marché varie. Elle peut représenter plusieurs fois le capital disponible. Un petit mouvement défavorable peut alors provoquer une grande perte.';
 const fig=one?stepsFigure([100,93,99],['100 €','93 €','99 €'],['Départ','Recul','Reprise'],'Une correction de 7 % réduit le capital exposé à 93 euros.'):two?stepsFigure([100,120,98.18],['100 €','120 €','98,18 €'],['Départ','+20 %','−18,18 %'],'Avec un levier de deux, 100 euros deviennent 120 puis 98,18.'):stepsFigure([100,96,88],['100 €','96 €','88 €'],['Départ','×2','×6'],'Pour une même baisse de 2 %, une exposition double laisse 96 euros et une exposition sextuple 88 euros.');
 let body=navChoices('profile',profiles,k,'Choisir un modèle')+intro(introText)+moneySummary(k)+compareStopsLink();
 if(k==='dyn')body+=figure(picture(132,word(10,18,'Pour une baisse du marché de 2 %',ink,'start')+['×1','×2','×6'].map((m,i)=>word(10,49+i*33,m,ink,'start')+slab(50,37+i*33,[32,64,192][i],13,rose)+word(330,49+i*33,[98,96,88][i]+' €',ink,'end',15)).join(''),'À la hausse, un recul de 2 % coûte 2, 4 ou 12 euros sur cent selon la taille de la position.'),'Trois hypothèses indépendantes pour 100 € placés à la hausse, hors frais. Ces leviers sont fictifs.');
 else body+=figure(fig,one?'Exemple fictif avec un placement sans levier. Pendant le recul, le capital reste exposé.':'Exemple fictif sur deux jours. L’indice monte de 10 %, puis baisse de 9,09 % et revient à son départ. Le fonds ×2 finit sous 100 €.');
 body+=(priv?profileDetails(k):details('Lire la simulation publiée','<p>Les courbes traduisent l’évolution du capital après les changements de position simulés. Le prix d’un produit et les coûts réellement supportés par son détenteur peuvent différer.</p>'))+
 row('common','Compass','Revenir aux bases','Sens de la position et lecture du marché')+exitLink()+row('go:learn','GraduationCap','Comparer sur un exemple historique')+jump('showCapital:'+k,'Voir le capital de '+models[k]);
 panel(models[k]+' · '+philosophies[k][1],body,'Quatre stratégies · risque indicatif');
}
const cases={
 '1987':['1987-10-12','1987-10-30','1987-10-16','Krach d’octobre 1987'],
 '2000':['2000-10-02','2000-10-31','2000-10-13','Octobre 2000'],
 '2008':['2008-01-02','2008-01-31','2008-01-11','Janvier 2008'],
 '2022':['2022-02-14','2022-03-04','2022-02-22','Février 2022'],
 '2026':['2026-11-16','2026-11-27','2026-11-20','Novembre 2026']
};
let episode='1987';
function historicalExample(){
 const [a,b,event,title]=cases[episode],keys=['sys1','sys2','dyn','hold'];
 const dataRows=keys.map(key=>{
  const series=key==='hold'?data.hold:data.models[key].curve;
  return new Map(series.filter(v=>v[0]>=a&&v[0]<=b&&Number.isFinite(v[1])).map(v=>[v[0],v[1]]));
 });
 const dates=Array.from(dataRows[0].keys()).filter(d=>dataRows.every(row=>row.has(d)));
 const menu=navChoices('episode',Object.fromEntries(Object.keys(cases).map(d=>[d,d])),episode,'Périodes de comparaison');
 if(dates.length<2||dataRows.some(m=>m.get(dates[0])<=0))return menu+note('Les quatre séries ne couvrent pas encore cette période. Essayez une autre année.');
 const lines=dataRows.map(row=>dates.map(d=>100*row.get(d)/row.get(dates[0])));
 const flat=lines.flat(),lo=Math.floor(Math.min(...flat)),hi=Math.max(lo+1,Math.ceil(Math.max(...flat)));
 const compact=mobile(),width=compact?342:590,margin=compact?36:49;
 const x=i=>margin+i*(width-14-margin)/(dates.length-1),y=v=>31+129*(hi-v)/(hi-lo);
 let svg='';
 for(const value of [hi,lo,100].filter((v,i,all)=>all.indexOf(v)===i)){
  if(value!==100&&Math.abs(y(value)-y(100))<14)continue;
  svg+=word(margin-7,y(value)+4,fr(value,0),ink,'end',12)+segment(margin,y(value),width-12,y(value),value===100?'#90aeb7':'#d7e4e6',1,value===100?'5 3':'');
 }
 const i=dates.indexOf(event);
 if(i>=0)svg+=segment(x(i),24,x(i),165,'#9b6824',1.3,'4 3')+word(x(i),15,dt(event),gold);
 svg+=word(margin,182,ddmm(dates[0]),ink,'start',12)+word(width-12,182,ddmm(dates.at(-1)),ink,'end',12);
 lines.forEach((v,j)=>{
  const c=colors[keys[j]],p=v.map((t,i)=>[+x(i).toFixed(2),+y(t).toFixed(2)]);
  svg+=trace(p,c,j===3?1.9:2.6,j===3?'4 4':j===1?'8 3':'')+spot(...p.at(-1),c,3.2);
 });
 const compare=keys.map((k,j)=>names[k]+' '+fr(lines[j].at(-1))).join(', ');
 const badges=keys.slice(0,3).map((k,j)=>'<div class="'+k+'">'+models[k]+'<b>'+fr(lines[j].at(-1))+'</b><span>Plus bas<br>'+fr(Math.min(...lines[j]))+'</span></div>').join('');
 const customView=priv&&Object.values(custom).some(Boolean);
 return menu+'<h3>'+title+'</h3><div class="lectureKey">'+keys.map(k=>'<span><i data-color="'+colors[k]+'"></i>'+names[k]+'</span>').join('')+'</div>'+
 picture(190,svg,'Capital pour 100 au départ. En fin de période, '+compare,width)+
 '<div class="episodeRows">'+badges+'</div><p class="caption">Capital en fin de période et minimum à la clôture pour 100 au départ. Le Nasdaq termine à '+fr(lines[3].at(-1))+'. Les courbes peuvent se superposer.</p>'+
 (customView?note('Les courbes tiennent compte de vos essais. Les exemples de la notice utilisent les réglages d’origine.'):priv?explainEpisode(episode):'<p class="caption">La ligne verticale repère la séance du '+dt(event,'long')+'. La courbe orange en pointillés sert de comparaison.</p>');
}
function changeEpisode(k){
 if(!Object.hasOwn(cases,k))return;
 episode=k;
 const box=$('#episode');box.innerHTML=historicalExample();
 box.querySelector('[aria-pressed=true]')?.focus({preventScroll:true});
}
function learn(){
 const first=stepsFigure([100,110,99],['100 €','110 €','99 €'],['Départ','+10 %','−10 %'],'Cent euros deviennent 110 puis 99 euros.',true);
 return '<div class="academy"><section class="courseStart"><div><div class="eyebrow">'+ico('GraduationCap')+' Les bases communes</div><h2>Pourquoi reste-t-il 99 € ?</h2><p>Une hausse de 10 % suivie d’une baisse de 10 %. Suivez 100 € pour comprendre le rendement, le risque et les décisions du modèle.</p>'+btn('common','Commencer par les bases'+ico('ArrowRight',17))+'</div>'+first+'</section>'+
 '<div class="studyHead"><section><h2>Quatre façons de suivre le Nasdaq</h2><p>Risque indicatif croissant, de LVR1 à LVR2, puis DYN et 4 h sur CFD. Le levier et les réglages peuvent modifier cet ordre.</p></section>'+
 btn('library',ico('Search',16)+'Chercher une notion','miniLink')+'</div>'+profileCards()+
 '<div class="studyRow"><section class="card reading"><h2>Les trois stratégies sur données quotidiennes</h2><p>Comparez LVR1, LVR2 et DYN au Nasdaq sur les mêmes dates. La stratégie 4 h a son propre historique.</p><div id="episode">'+historicalExample()+'</div></section>'+
 '<aside class="card reading"><h2>Suivre une décision</h2><div class="rest">'+compareStopsLink()+row('topic:trend','ChartSpline','Lire le graphique','Cours, tendance et moyenne')+exitLink()+
 (priv?courseRoutes():'')+
 row('go:capital','Wallet','Examiner le capital','Comparer les gains et les baisses','violet')+'</div></aside></div>'+
 '<div class="studyHead moreStudy"><section><h2>Toutes les explications</h2><p>Ouvrez une fiche pour découvrir un exemple.</p></section><label class="find">'+ico('Search')+'<input id="guidesearch" type="search" placeholder="Rechercher un mot, une date…" aria-label="Rechercher une explication"></label></div><div id="lessonlist" class="card reads"></div></div>';
}
function openLibrary(){$('#guidesearch').scrollIntoView({block:'center'});$('#guidesearch').focus({preventScroll:true})}
function filterGuide(){
 const q=normalize($('#guidesearch').value),list=$('#lessonlist');
 const results=Object.keys(profiles).filter(k=>normalize([profiles[k],management[k],...philosophies[k],k==='h4'?'h4 atr cash intraday':''].join(' ')).includes(q));
 const found=q&&results.length?results.map(k=>row('profile:'+k,'Layers',profiles[k],philosophies[k][1])).join(''):'';
 const rest=lessons();
 list.innerHTML=found+(found&&rest.startsWith('<p class="padded">')?'':rest);
}

function decisions(){return model().actions.slice().reverse().map((r,id)=>({...r,id}))}
function eventName(z){return z.what??(z.after===0?'Retour en liquidités':z.after<0?z.before<0?'Allègement':'Passage à la baisse':z.before>0?'Renforcement':'Passage à la hausse')}
function eventTable(list){
 if(!list.length)return '<div class="card padded"><p>Aucune opération pour cette recherche.</p></div>';
 return '<div class="card table"><div class="tr th"><span>Date</span><span>Décision</span><span>Position¹</span><span>'+(s.model==='dyn'?'Prix simulé':'Clôture')+'</span><span></span></div>'+list.map(z=>{
 let q=z.price??data.prices[0][1].find(v=>v[0]===z.date)?.[4];
 return btn('event:'+z.id,'<span>'+dt(z.date)+'</span><span>'+eventName(z)+'</span><span><b class="tag '+direction(z.after)+'">'+kind(z.after)+'</b></span><span>'+fr(q)+'</span>'+ico('ChevronRight',16),'tr')}).join('')+'<small class="cap">¹ Sens du signal ou de l’opération. Le levier dépend du modèle.</small></div>';
}
let search='',filter='all';
function historyPage(){if(h4Active())return h4History();return `<div class="card padded"><h2>${modelName()} · Nasdaq</h2><p>${s.model==='dyn'?'Entrées, recharges, prises de bénéfices et sorties simulées. Une inversion peut compter deux opérations le même jour. Ouvrez une ligne pour voir le détail.':'Ouvrez une ligne pour suivre la décision.'} Les plus récentes figurent en premier.</p>${btn('exit',ico('Clock3',16)+'Quand la sortie a-t-elle lieu ?','historyClock')}<div class="filters"><label class="find">${ico('Search')}<input id="query" type="search" aria-label="Recherche dans le journal" placeholder="Année ou opération, par exemple 2000" value="${esc(search)}"></label>${pills('filter',{all:'Tout',Hausse:'Hausse',Neutre:'Neutre',Baisse:'Baisse'},filter)}</div></div><div class="section between"><h2 id="hits"></h2>${btn('reset','Effacer les filtres','link')}</div><div id="results"></div>`}
const normalize=t=>t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim();
function fillHistory(){
 if(h4Active()){
  const list=h4Moves().filter(z=>(filter==='all'||(z.after>0?'LONG':z.after<0?'SHORT':'FLAT')===filter)&&normalize([z.date,z.date.slice(11,16),when(z.date),ddmm(z.date),z.what,kind(z.after)].join(' ')).includes(normalize(search)));
  $('#hits').textContent=list.length+' mouvement'+(list.length===1?'':'s');$('#results').innerHTML=h4Table(list);return;
 }
 let list=decisions().filter(z=>(filter==='all'||kind(z.after)===filter)&&normalize([z.date,dt(z.date),z.rule,z.inputs,eventName(z),kind(z.after),z.closed?.date].join(' ')).includes(normalize(search)));
 $('#hits').textContent=list.length+' événement'+(list.length!==1?'s':'');$('#results').innerHTML=eventTable(list);
}
function eventDetail(z){
 if(!z)return intro('Aucune décision disponible.');
 if(z.code)return operationDetail(z,false);
 const v=z.after,ds=data.prices[0][1].find(r=>r[0]===z.date);
 let desc=v===0?'Le modèle quitte sa position. Il reste en liquidités, sans miser sur une baisse.':v<0?'Cette position peut profiter d’un recul du Nasdaq. Une remontée de l’indice lui est défavorable.':'Le modèle choisit une exposition à la hausse. Si le Nasdaq baisse, le capital exposé recule.';
 let t='<div class="row"><b class="tag '+direction(v)+'">'+kind(v)+'</b>'+dt(z.date,'long')+' · '+modelName()+'</div>'+intro(desc);
 
 t+=details('Les chiffres de la séance',fact('Clôture Nasdaq',fr(ds?.[4]))+fact('Exposition à la clôture',pct(v*100)),true);
 return t+exitLink('')+row('topic:signal','BookOpen','Du signal à la position','Les trois directions possibles')+jump('go:history','Explorer le journal');
}
const topics=[
 ['start','Comprendre son premier investissement','Coins','Un indice résume en un seul nombre l’évolution des cours d’un groupe d’entreprises. Quand il monte, leur valeur d’ensemble progresse. AWW étudie ici ce qui se serait passé en suivant des règles sur le Nasdaq.','100 € placés sans levier deviennent 110 € après une hausse de 10 %. Une baisse de 10 % ensuite laisse 99 €, car elle s’applique à 110 €.','La courbe de capital est une simulation. Un indice ne peut pas être acheté directement. Les instruments, les frais et les conditions réelles d’exécution changent le résultat.'],
 ['signal','Que signifie la position du modèle ?','Compass','La position indique si le modèle suit la hausse, reste en liquidités ou suit la baisse.','Un marché en hausse profite à une position positive.','Les lignes DYN et 4 h détaillent les opérations simulées. LVR1 et LVR2 montrent les changements de position publiés.'],
 ['trend','Lire la courbe et sa moyenne','ChartSpline','La courbe verte suit le cours. La ligne orange lisse ses variations pour aider à lire la tendance.','Sur le graphique hebdomadaire, chaque point orange fait la moyenne des 30 dernières clôtures de semaine. Un cours sous la ligne indique un niveau inférieur à cette moyenne.','Écart en pourcentage = 100 × (cours ÷ moyenne − 1). Cet écart ne suffit pas à lui seul à déclencher un ordre. Les périodes longues se lisent sur une échelle logarithmique, où deux hausses de même proportion occupent la même hauteur.'],
 ['bar','Lire une bougie','ChartCandlestick','Une bougie décrit un intervalle. Son corps relie le premier cours au dernier. Les mèches indiquent le plus haut et le plus bas.','Une ouverture à 100 et une clôture à 103 donnent une bougie verte. Une clôture à 97 donnerait une bougie rouge.','Sur un écran étroit ou une longue période, plusieurs barres peuvent être regroupées. Le curseur donne la barre de date sélectionnée. Raccourcissez la période pour voir les barres séparées.'],
 ['time','Choisir entre semaine, jour et 4 h','Clock4','Une séance est une journée de cotation. La semaine regroupe ces séances pour montrer la tendance de fond. Le jour précise le mouvement. Les barres de quatre heures servent à une autre étude, plus courte.','Les trois cartes de marché restent sur la dernière semaine confirmée. L’heure des barres de quatre heures est en UTC.','La courbe de capital reprend la simulation sur le Nasdaq, quelle que soit la carte de marché consultée. Les prix avant le Nasdaq sont des séries reconstituées.'],
 ['leverage','Comprendre le levier','Layers','Le levier indique de combien votre capital peut varier pour un mouvement de 1 % de l’indice. Un levier de deux amplifie les hausses comme les baisses.','Avec 100 € et un levier de deux, une baisse de 5 % sur une journée fait perdre environ 10 €. Il reste 90 € avant frais.','Le levier quotidien se recalcule chaque jour. La performance cumulée ne correspond donc généralement pas au double de celle de l’indice.'],
 ['drawdown','Mesurer une baisse maximale','TrendingDown','La baisse maximale mesure la plus grande perte depuis un sommet de la courbe de capital sur la période choisie.','Une baisse de 100 à 70 vaut 30 %. Il faut ensuite gagner 42,86 % sur 70 pour revenir à 100.','À chaque clôture, on divise le capital par le plus haut capital atteint depuis le début de la sélection, puis on retire 1. Le minimum de cette série donne le recul maximal. Une perte intrajournalière peut être plus forte.'],
 ['annual','Comparer rendement et risque','Calculator','Le rendement annualisé ou CAGR est le taux constant qui aurait donné le même capital final. La volatilité mesure à quel point les variations quotidiennes s’écartent de leur moyenne. Une valeur élevée traduit des mouvements plus amples, dans les deux sens.','100 qui deviennent 121 en deux ans donnent un rendement annualisé de 10 %. Ce chiffre ne dit rien des baisses subies entre les deux dates.','CAGR = (capital final ÷ capital initial) puissance (1 ÷ durée en années) − 1. La durée retient 365,2425 jours par an. Volatilité = écart-type des rendements quotidiens sur n − 1, multiplié par √252. Une courte période est peu représentative.']
];
function topic(k){
 const [id,title,i,idea,ex,more]=topics.find(a=>a[0]===k);
 return intro(idea)+explainFigure(k)+note(ex)+details('Aller plus loin','<p>'+more+'</p>')+nextLesson(k)+(k==='signal'?exitLink():'')+(priv?expertLink(k):'')+jump(['drawdown','leverage','annual'].includes(k)?'go:capital':'go:markets','Voir sur les courbes');
}
function indicator(i){
 const {v,avg,d,unit,day}=meanReading();
 const [ad,hl,net,pe]=data.ind.map(t=>t.at(-1));
 return [intro('La moyenne aide à distinguer une tendance durable des mouvements de court terme.')+fact(indexes[s.index]+(day?' au '+ddmm(day):''),fr(v))+fact('Moyenne · '+unit,fr(avg))+fact('Écart',pct(d))+(avg==null?note('Il faut 30 clôtures disponibles pour calculer la moyenne.'):note('Chaque point utilise la clôture de la barre et les 29 précédentes, y compris avant le début du graphique.'))+row('topic:trend','BookOpen','Lire la moyenne'),intro('La ligne A/D suit la participation des actions à la tendance. Si les indices montent pendant que la ligne recule, la hausse peut dépendre de moins de titres.')+fact('Ligne A/D au '+dt(ad[0]),fr(ad[1]))+fact('Indicateur A−D à 200 jours',fr(net[1]))+details('Comprendre A/D','<p>On compare les titres en hausse aux titres en baisse. L’évolution de la ligne est plus informative que son niveau absolu.</p>'),intro('Ce solde compare les nouveaux plus hauts aux nouveaux plus bas. Un résultat négatif indique davantage de nouveaux plus bas.')+fact('Date disponible',dt(hl[0]))+fact('Solde',fr(hl[1],0)),intro('Le P/E rapporte le niveau de l’indice aux bénéfices de ses entreprises. Il renseigne sur la valorisation et ne prédit pas la date d’un retournement.')+fact('S&P 500 au '+dt(pe[0]),fr(pe[1],2)+' ×')+note('À '+fr(pe[1],1)+' fois les bénéfices, le marché valorise chaque unité de bénéfice à environ '+fr(pe[1],1)+' unités de prix.')][i];
}

// The public reader describes published outcomes only. Technical explanations live in the private bundle.
function exitLink(which=''){
 return row('exit'+(which?':'+which:''),'Clock3','Quand la sortie a-t-elle lieu ?',priv?'Comparer LVR1, LVR2 et DYN selon le signal':'Distinguer la décision et la date de sortie','blue')
}
function lessonSearch(q,words){return !q||normalize(words).includes(q)}
function lessons(){
 const q=normalize($('#guidesearch').value),find=(terms)=>lessonSearch(q,terms);
 const collection=[
  ['Premiers pas',['start','signal','leverage','bar','time','trend']],
  ['Comprendre le risque',['drawdown','annual']]
 ];
 const links=collection.map(([group,ids])=>{
  const rows=ids.map(k=>topics.find(t=>t[0]===k)).filter(t=>t&&find(t.join(' '))).map(([k,t,i])=>row('topic:'+k,i,t)).join('');
  return rows?'<h3 class="course">'+group+'</h3>'+rows:''
 }).join('');
 const special=(find('sortie exécution vente horaire clôture ouverture séance signal LVR1 LVR2 DYN Nasdaq position levier quand vendredi lundi 2026 20 novembre ')?exitLink():'')+
 (find('levier trois modèles LVR1 LVR2 DYN')?row('about','Layers','Comparer les trois modèles','Exposition et risque en un exemple'):'')+
 (find('indicateurs participation A/D moyenne P/E')?row('indicators','Activity','Les indicateurs du marché','Comprendre les quatre valeurs affichées'):'');
 const reference=priv?guideLinks(q):'';
 return special+links+(reference?'<h3 class="course">Notice détaillée</h3>'+reference:'')||'<p class="padded">Aucune notion trouvée. Essayez « sortie » ou « risque ».</p>';
}
function exitPage(which){
 
 const body=intro('La décision indique ce que le modèle prévoit de faire. L’exécution est le moment où son exposition change vraiment.')+
 note('Une exposition de 100 % signifie que le modèle a engagé toute la part prévue. À 0 %, il est en liquidités. Le levier détermine la sensibilité du capital au marché.')+
 '<h3>Du vendredi 20 au lundi 23 novembre 2026</h3>'+
 '<div class="times">'+clockRow('LVR1','Position conservée','L’exposition affichée reste à 100 % les deux jours.')+
 clockRow('LVR2','Sortie le lundi','Le vendredi, l’exposition atteint encore 100 %. Elle passe à 0 % le lundi. Le journal public affiche donc le 23 novembre.')+
 clockRow('DYN','Capital stable entre les deux clôtures','Le graphique public montre la valeur du capital. La courbe seule ne permet pas de retrouver l’heure d’exécution d’un ordre.')+'</div>'+
 details('Pourquoi cette différence compte-t-elle ?','<p>Imaginez un indice qui termine le vendredi à 100 et rouvre à 95. Une position vendue le vendredi évite ce recul. Si elle reste ouverte pendant le week-end, elle subit la baisse de 5 % avant même la première transaction du lundi.</p>')+
 row('go:history','BookOpenText','Lire le journal publié','LVR1, LVR2, DYN et 4 h')+jump('go:capital','Comparer les courbes');
 return panel('Quand la sortie a-t-elle lieu ?',body,'Comprendre le journal');
}
function clockRow(name,action,detail){
 return '<div class="clockRow"><b>'+name+'</b><div><strong>'+action+'</strong><p>'+detail+'</p></div></div>';
}

const dlg=$('#drawer');
function panel(t,body,kicker='Comprendre AWW'){
 if(!dlg.open)lastFocus=root.activeElement;
 dlg.innerHTML=`<div class="dhead between"><div><div class="eyebrow">${kicker}</div><h2 id="dtitle">${t}</h2></div>${iconBtn('close','X','Fermer')}</div><div class="dbody">${body}</div>`;
 if(!dlg.open)dlg.showModal();dlg.scrollTop=0;shell.classList.add('locked');dlg.querySelector('button').focus({preventScroll:true});
}
function closePanel(){if(dlg.open)dlg.close();if(!s.large)shell.classList.remove('locked')}
dlg.onclose=()=>{if(!s.large)shell.classList.remove('locked');if(lastFocus?.isConnected)lastFocus.focus({preventScroll:true})};
dlg.onclick=e=>{if(e.target===dlg&&e.clientX<dlg.getBoundingClientRect().left)closePanel()};
function toast(t){const el=$('#toast');el.hidden=false;el.textContent=t;clearTimeout(el.timer);el.timer=setTimeout(()=>el.hidden=true,4200)}
function source(){
 panel('D’où viennent les chiffres ?',intro('Les courbes proviennent de la consultation publique GitHub. Les réglages sont fixes.')+fact('Clôtures confirmées',dt(data.date,'long'))+(data.prices[s.index][2].length?fact('Dernière barre 4 h · '+code[s.index],when(data.prices[s.index][2].at(-1)[0])):'')+fact('Première séance Nasdaq','5 février 1971')+fact('Début du Nasdaq 100','31 janvier 1985')+note('Les cartes et la synthèse du capital écartent les valeurs provisoires. Les graphiques détaillés peuvent montrer une semaine en formation.')+details('Périodes et origines','<p>Le raccourci NDX commence avec le Nasdaq Composite en 1971. Les données plus anciennes du Nasdaq sont reconstituées. Le capital démarre à la première séance commune aux quatre séries. Chaque vignette couvre 39 semaines et affiche la variation de la dernière semaine confirmée.</p>')+details('Comparer les éditions','<p>Les conventions du calcul public et du moteur privé peuvent différer. Comparez les modèles au sein d’une même édition.</p>')+row('all','Layers','Toutes les rubriques'),'AWW · '+('GitHub'));
}
function dates(){
 const {list,capital}=chart;
 // Keep the user's calendar limits when switching from weekly to daily.
 const from=s.period==='custom'?s.from:list[0][0],to=s.period==='custom'?s.to:list.at(-1)[0];
 const lastYear=+data.date.slice(0,4);
 const years=[1992,2000,2008,2020,lastYear].map(y=>btn('year:'+y,y,'btn','Sélectionner '+y,false)).join('');
 const field=(title,key,value)=>'<label>'+title+'<input type="date" name="'+key+'" min="1926-01-01" max="'+data.date+'" value="'+value+'" required></label>';
 panel('Période de lecture',intro('Choisissez deux dates ou une année, puis appuyez sur « Appliquer ». Le graphique affiche les cotations comprises dans cet intervalle.')+
  '<form id="dates"><div class="fields">'+field('Début','from',from)+field('Fin','to',to)+'</div><div class="row wrapline" role="group" aria-label="Année entière">'+years+'</div><p id="msg" role="alert"></p><button type="submit" class="btn primary">Appliquer</button></form>'+
  note('NDX commence le 5 février 1971 avec le Nasdaq Composite. Le Nasdaq 100 prend le relais en 1985. Max ajoute la période reconstituée.'));
 const form=$('#dates'),msg=$('#msg'),a=form.elements.namedItem('from'),b=form.elements.namedItem('to');
 function update(){
  msg.textContent='';
  for(const button of form.querySelectorAll('[data-a^="year:"]')){
   const y=button.dataset.a.slice(5);
   button.setAttribute('aria-pressed',String(a.value===y+'-01-01'&&b.value===(+y===lastYear?data.date:y+'-12-31')));
  }
 }
 form.oninput=update;
 update();
 form.onsubmit=e=>{
  e.preventDefault();
  const from=a.value,to=b.value;
  if(from>to){msg.textContent='La date de début doit précéder la date de fin.';return}
  const rows=capital?data.hold:data.prices[s.index][s.tf];
  const start=capital?[from,...Object.values(data.models).map(m=>m.curve[0][0])].sort().at(-1):from;
  const first=rows.findIndex(r=>r[0]>=start);
  if(first<0||!rows[first+2]||rows[first+2][0]>to){
   msg.textContent='Choisissez une période couvrant au moins trois '+(!capital&&s.tf===0?'semaines cotées.':'séances cotées.');return
  }
  s.from=from;s.to=to;s.period='custom';closePanel();render();
 };
}
function reportCard(k){
 const r=report.res[k];
 panel(names[k]+' · résultats',intro('Le capital est ramené à 100 au début de la sélection pour comparer les trajectoires.')+fact('Début',dt(report.list[0][0]))+fact('Fin',dt(report.list.at(-1)[0]))+fact('Capital final',fr(r.value))+fact('Rendement annualisé',pct(r.cagr))+fact('Volatilité annualisée',pct(r.vol,2,false))+fact('Recul maximal',pct(r.max))+fact('Sommet avant le recul',dt(r.high))+fact('Point bas',dt(r.trough))+row('topic:annual','Calculator','Retrouver les formules')+row('topic:drawdown','TrendingDown','Interpréter le recul')+'','Capital · clôtures quotidiennes')
}
let request=0;
function command(a,k){
 const ticket=++request;
if(a==='track'||(a==='model'&&k==='h4')||(a==='tf'&&k==='2'&&s.index===0)||(a==='idx'&&k==='0'&&s.tf===2)){
  return followH4(ticket,a==='track');
 }
 if(a==='risk')return panel('Risk Index',AWW_HISTORY_MARKERS.riskGuide(),'Contexte de marché');
 if(a==='h4rules')return h4Rules();
 if(a==='h4event'){
  const item=h4Moves()[+k];if(item)panel(item.what,h4Reason(item),'Nasdaq · 4 h');
  return;
 }

 if(!priv&&(a==='idx'||a==='tf')){
  const index=a==='idx'?+k:s.index,unit=a==='tf'?+k:s.tf;
  if(!data.prices[index][unit].length){
   toast('Chargement des cotations…');
   adapter.ensure(index,unit).then(()=>{if(request===ticket){$('#toast').hidden=true;command(a,k)}}).catch(()=>toast('Série indisponible. Réessayez dans quelques instants.'));
   return;
  }
 }
 switch(a){
 case 'go':closePanel();s.page=k;s.large=false;shell.classList.remove('locked');render();shell.scrollTo(0,0);return;
 case 'all':return explorer();
 case 'old':return navigate(k);
 case 'back':return home();
 case 'source':return source();
 case 'close':return closePanel();
 case 'model':if(s.tf===2)s.tf=0;search='';filter='all';s.model=k;if(!s.compare.includes(k))s.compare.push(k);break;
 case 'idx':s.index=+k;break;
 case 'tf':s.tf=+k;break;
 case 'period':if(h4Active()||s.tf===2&&s.page==='markets')s.h4=k;else s.period=k;break;
 case 'dates':return dates();
 case 'year':$('#dates [name=from]').value=k+'-01-01';$('#dates [name=to]').value=k===data.date.slice(0,4)?data.date:k+'-12-31';$('#dates').dispatchEvent(new Event('input'));return;
 case 'line':case 'candle':s.candles=a==='candle';break;
 case 'expand':s.large=!s.large;shell.classList.toggle('locked',s.large);break;
 case 'ma':s.ma=!s.ma;break;
 case 'marks':s.events=!s.events;break;
 case 'dd':s.dd=k==='1';break;
 case 'toggle':if(!s.compare.includes(k))s.compare.push(k);else if(s.compare.length>1)s.compare=s.compare.filter(x=>x!==k);else return toast('Conservez au moins une série visible.');break;
 case 'stats':return reportCard(k);
 case 'event':{const z=decisions()[+k];return panel(eventName(z),eventDetail(z),'Journal · Nasdaq')}
 case 'why':return pos()==null?command('about'):panel('Pourquoi cette position ?',eventDetail(decisions()[0]),'Nasdaq · '+modelName());
 case 'numbers':return panel('La position en chiffres',intro('Les modèles se lisent sur le Nasdaq. La position indique le sens de l’exposition. Le levier en indique la taille.')+fact('Clôture Nasdaq 100',fr(data.prices[0][0].at(-1)[4]))+fact('Orientation',kind(pos()))+(s.model==='dyn'?'':fact('Position du modèle',pct(pos()*100)))+fact('Dernière décision',dt(lastAction()?.date))+row('why','ScanSearch','Comprendre la décision')+jump('go:capital','Examiner le capital'),modelName()+' · '+dt(data.date));
 case 'next':return panel('Que surveiller ensuite ?',intro('Un changement de position demande une confirmation. Une seule hausse de cours ne suffit pas pour conclure à une reprise.')+(priv?nextPrivate():details('Les indices et la participation','<p>Observez ensemble le Nasdaq, le Dow Jones et le nombre d’actions qui participent au mouvement. Les résultats publics restent limités aux décisions publiées.</p>'))+note('Ces conditions décrivent la méthode. La lecture du graphique ne transmet aucun ordre.')+row('indicators','Activity','Lire les indicateurs'));
 case 'about':case 'profile':return profile(k);
 case 'protect':return compareStops(k);
 case 'common':return commonLesson();
 case 'episode':return changeEpisode(k);
 case 'library':return openLibrary();
 case 'showCapital':if(s.tf===2)s.tf=0;s.model=k;if(!s.compare.includes(k))s.compare.push(k);return command('go','capital');
 case 'exit':return exitPage(k);
 case 'indicators':return panel('Les indicateurs clés',intro('Les indicateurs éclairent des aspects différents du marché. Ouvrez-les un par un pour lire les valeurs disponibles.')+['Moyenne à 30 semaines','Participation et ligne A/D','Nouveaux hauts et bas','P/E du S&P 500'].map((t,i)=>details(t,indicator(i),i===0)).join(''));
 case 'ind':return panel(['Écart à la moyenne','Ligne A/D','Nouveaux hauts et bas','P/E du S&P 500'][+k],indicatorFigure(+k)+indicator(+k)+row('indicators','Layers','Revoir les quatre indicateurs'));
 case 'topic':return panel(topics.find(a=>a[0]===k)[1],topic(k));
 case 'filter':filter=k;break;
 case 'reset':filter='all';search='';break;
 default:if(priv)return privateAction(a,k);return;
 }
 render();
}
root.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(!b)return;const [a,k]=b.dataset.a.split(':');const keyboard=e.detail===0;command(a,k);if(keyboard&&!dlg.open&&!b.isConnected)root.querySelector('[data-a="'+b.dataset.a+'"]')?.focus({preventScroll:true})});
root.addEventListener('input',e=>{if(e.target.id==='query'){search=e.target.value;fillHistory()}if(e.target.id==='guidesearch')filterGuide()});
root.addEventListener('keydown',e=>{if(e.key==='Escape'&&!dlg.open){if(s.large)command('expand')}});
let raf;window.addEventListener('resize',()=>{cancelAnimationFrame(raf);raf=requestAnimationFrame(draw)});

 await start();
 })().catch(e=>{reveal();console.error('AWW · Lecture indisponible',e)});
})();

 return opened}).catch(e=>{document.documentElement.classList.add('aww-started');setStatus(e.message)});
if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).catch(()=>{});
})();

/** Explicit user gesture only: export the CURRENT canvas, not the desktop or
 * page. No account/token, upload endpoint or automatic publication. Web Share
 * hands ONLY a PNG to the OS (X when available). Otherwise copy image/png
 * to the clipboard, or download the PNG. A separate X link requires the user
 * to paste/attach that image; URL intents cannot attach an image automatically.
 * Appended unchanged to the public reader; contains no private engine logic.
 */
(function(){
 'use strict';
 if(typeof document==='undefined'||typeof MutationObserver==='undefined')return;
 const charts=document.getElementById('chart-stack')||document.getElementById('charts');if(!charts)return;
 // Styling lives in the application/public CSS: public CSP rejects inline style elements.
 function tell(text,offerX=false,file=null){document.querySelector('.chart-share-note')?.remove();const p=document.createElement('p');p.className='chart-share-note';p.setAttribute('role','status');p.textContent=text;if(file){const a=document.createElement('a'),url=URL.createObjectURL(file);a.href=url;a.download=file.name;a.textContent=' Télécharger le PNG';p.append(a);setTimeout(()=>URL.revokeObjectURL(url),60000);}if(offerX){const a=document.createElement('a');a.href='https://x.com/compose/post';a.target='_blank';a.rel='noopener noreferrer';a.textContent=' Ouvrir X';p.append(a);}document.body.append(p);setTimeout(()=>p.remove(),20000);}
 // Copy the laid-out heading, not h2.textContent: that would concatenate the
 // orange DD with the title and lose its font, colour, spacing and wrapping.
 // DOM Range supplies each visible glyph's real location. No screenshot library,
 // network round-trip or async image decode (which would lose iOS activation).
 function copyHeading(c,header,left,top){
  if(!header)return;
  const walker=document.createTreeWalker(header,NodeFilter.SHOW_TEXT),range=document.createRange();let node;
  while((node=walker.nextNode())){
   const style=getComputedStyle(node.parentElement);
   if(style.visibility==='hidden'||style.display==='none'||node.parentElement.closest('button,[hidden]'))continue;
   c.font=[style.fontStyle,style.fontWeight,style.fontSize,style.fontFamily].join(' ');c.fillStyle=style.color;c.textAlign='left';c.textBaseline='alphabetic';
   const metrics=c.measureText('Mg'),ascent=metrics.fontBoundingBoxAscent||parseFloat(style.fontSize)*.8,descent=metrics.fontBoundingBoxDescent||parseFloat(style.fontSize)*.2;
   for(let i=0;i<node.length;i++){
    range.setStart(node,i);range.setEnd(node,i+1);
    const r=range.getBoundingClientRect();if(!r.width||!r.height)continue;
    c.fillText(node.data[i],r.left-left,r.top-top+(r.height-ascent-descent)/2+ascent);
   }
  }
  // Mobile uses CSS-generated "EU" in place of the long scale caption.
  // It has no text node: copy its visible box as well, without expanding it.
  for(const label of header.querySelectorAll('.equity-controls span')){
   const style=getComputedStyle(label,'::after'),content=style.content;
   if(!content||content==='none'||content==='normal'||style.display==='none')continue;
   const text=content.replace(/^["']|["']$/g,''),r=label.getBoundingClientRect();
   if(!text||!r.width||!r.height)continue;
   c.font=style.font;c.fillStyle=style.color;c.textAlign='left';c.textBaseline='alphabetic';
   const m=c.measureText('Mg'),a=m.fontBoundingBoxAscent||parseFloat(style.fontSize)*.8,d=m.fontBoundingBoxDescent||parseFloat(style.fontSize)*.2;
   c.fillText(text,r.left-left,r.top-top+(r.height-a-d)/2+a);
  }
  // The legend checkboxes are UI controls, not part of the canvas. Keep their
  // visible checked state and accent colour beside their original labels.
  for(const input of header.querySelectorAll('input[type=checkbox]')){
   const r=input.getBoundingClientRect();if(!r.width||!r.height)continue;
   const style=getComputedStyle(input),x=r.left-left,y=r.top-top,w=r.width,h=r.height;
   c.fillStyle=input.checked?(style.accentColor==='auto'?'#245da8':style.accentColor):'#fff';c.fillRect(x,y,w,h);c.strokeStyle=input.checked?c.fillStyle:'#8794a2';c.lineWidth=1;c.strokeRect(x,y,w,h);
   if(input.checked){c.strokeStyle='#fff';c.lineWidth=1.7;c.beginPath();c.moveTo(x+w*.2,y+h*.52);c.lineTo(x+w*.43,y+h*.75);c.lineTo(x+w*.82,y+h*.23);c.stroke();}
  }
 }
 function share(panel,canvas){
  if(!canvas.width||!canvas.height)return;
  // Clear only transient crosshairs (including their +0.00% readout) and flush
  // the displayed frame synchronously. YTD, labels, zoom and curves stay intact.
  canvas.dispatchEvent(new Event('aww-chart-capture'));
  const out=document.createElement('canvas'),r=canvas.getBoundingClientRect(),scale=canvas.width/r.width;
  const header=panel.querySelector('.panel-head,.equity-head')||panel.querySelector('h2'),top=header?.getBoundingClientRect().top??r.top,head=Math.max(0,Math.round((r.top-top)*scale));
  out.width=canvas.width;out.height=canvas.height+head;
  const c=out.getContext('2d');c.fillStyle='#fff';c.fillRect(0,0,out.width,out.height);
  c.save();c.scale(scale,scale);copyHeading(c,header,r.left,top);c.restore();
  // One bitmap copy at native resolution: no replot, crop or rescaling.
  c.drawImage(canvas,0,head);
  // Synchronous conversion retains iOS's transient user activation for Share.
  const data=atob(out.toDataURL('image/png').split(',')[1]),bytes=Uint8Array.from(data,ch=>ch.charCodeAt(0));
  const name='AWW-'+(panel.classList.contains('price')?'indice':'capital')+'-'+new Date().toISOString().slice(0,10)+'.png';
  const file=new File([bytes],name,{type:'image/png'});
  if(navigator.maxTouchPoints>0&&navigator.canShare?.({files:[file]})&&navigator.share){navigator.share({files:[file]}).catch(e=>{if(e.name!=='AbortError')copyOrDownload();});return;}
  function download(){const url=URL.createObjectURL(file),a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);tell('Image PNG téléchargée. Ajoutez cette image à votre post.',true);}
  // ClipboardItem uses image/png, never writeText: no text-only substitute.
  // Open X only on a second explicit click, after copying has finished. Opening
  // a new tab first can remove focus and make clipboard.write fail in Chrome.
  function copyOrDownload(){if(navigator.clipboard?.write&&typeof ClipboardItem!=='undefined'){
   navigator.clipboard.write([new ClipboardItem({'image/png':file})]).then(()=>tell('Image PNG copiée. Ouvrez X, puis collez-la dans le post (Ctrl+V sur PC).',true,file)).catch(download);
  }else download();}
  copyOrDownload();
 }
 function install(){for(const panel of charts.querySelectorAll('.panel')){
  const canvas=panel.querySelector('canvas'),isCapital=canvas?.id==='canvas-equity'||canvas?.dataset.panel==='equity';
  if(!canvas||(!panel.classList.contains('price')&&!isCapital)||panel.querySelector('.chart-share'))continue;
  const plot=canvas.parentElement,button=document.createElement('button');button.type='button';button.className='chart-share';button.title=navigator.maxTouchPoints>0?'Partager le graphique en image':'Copier le graphique en image';button.setAttribute('aria-label',button.title);button.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="6" width="18" height="15" rx="3"/><path d="m8 6 2-3h4l2 3"/><circle cx="12" cy="13.5" r="3.5"/></svg>';button.onclick=()=>share(panel,canvas);plot.append(button);
 }}
 new MutationObserver(install).observe(charts,{childList:true});install();
})();
