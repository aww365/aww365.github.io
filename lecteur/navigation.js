'use strict';
// Public geometry/navigation helpers only. No indicators or trading rules.
(function(root){
 const lower=(a,x,after=false)=>{let l=0,h=a.length;while(l<h){const m=(l+h)>>>1;if(a[m]<x||after&&a[m]===x)l=m+1;else h=m;}return l;};
 function position(a,t){const i=lower(a,t);if(!a.length)return 0;if(i===0)return 0;if(i>=a.length)return a.length-1;return i-1+(t-a[i-1])/(a[i]-a[i-1]);}
 function clamp(start,count,n,minimum=5){count=Math.max(Math.min(minimum,n),Math.min(n,count));return {start:Math.max(0,Math.min(n-count,start)),count};}
 function zoom(start,count,n,factor,anchor=.5){const center=start+count*anchor,c=clamp(start,count*factor,n);return clamp(center-c.count*anchor,c.count,n);}
 // Buttons keep the last visible candle. At the oldest boundary, stop expanding
 // instead of moving the right endpoint to a newer date.
 function zoomRight(start,count,n,factor){const end=Math.min(n,Math.max(1,Math.ceil(start+count))),size=Math.min(end,Math.max(Math.min(5,end),Math.round(count*factor)));return {start:end-size,count:size};}
 function windowFor(dates,from,to){const a=lower(dates,from),b=lower(dates,to+'\uffff');return b>a?{start:a,count:b-a}:null;}
 // Calendar bounds include whole years, but only existing observations.
 function calendarYears(dates,from,to){if(!/^\d{4}$/.test(String(from))||!/^\d{4}$/.test(String(to))||from>to)return null;return windowFor(dates,from+'-01-01',to+'-12-31');}
 function sinceYear(dates,year){if(!dates.length||!dates.some(d=>d.startsWith(String(year))))return null;return calendarYears(dates,year,dates.at(-1).slice(0,4));}
 const api={lower,position,clamp,zoom,zoomRight,windowFor,sinceYear,calendarYears};if(typeof module!=='undefined')module.exports=api;else root.AWW_VIEW_NAV=Object.freeze(api);
})(typeof window==='undefined'?{}:window);

/* Persistent view-history controls are DOM overlays, never canvas content. */
(()=>{if(typeof document==='undefined'||!document.body||typeof MutationObserver==='undefined')return;
 const mount=()=>{const charts=document.getElementById('chart-stack')||document.getElementById('charts'),back=document.getElementById('view-back'),forward=document.getElementById('view-forward');if(!charts||!back||!forward)return;
 function sync(){for(const plot of charts.querySelectorAll('.chart-plot,.chart')){let nav=plot.querySelector('.chart-history-overlay');if(!nav){nav=document.createElement('div');nav.className='chart-history-overlay';nav.dataset.captureExclude='true';nav.setAttribute('role','group');nav.setAttribute('aria-label','Historique des vues');for(const [source,label]of [[back,'Vue précédente'],[forward,'Vue suivante']]){const b=document.createElement('button');b.type='button';b.textContent=source===back?'←':'→';b.setAttribute('aria-label',label);b.title=label;b.dataset.historySource=source.id;b.onclick=e=>{e.stopPropagation();source.click();};b.onpointerdown=e=>e.stopPropagation();nav.append(b);}plot.append(nav);}for(const b of nav.querySelectorAll('button'))b.disabled=document.getElementById(b.dataset.historySource).disabled;}}
 new MutationObserver(sync).observe(charts,{childList:true,subtree:true});for(const b of [back,forward])new MutationObserver(sync).observe(b,{attributes:true,attributeFilter:['disabled']});sync();
 };if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});else mount();})();
