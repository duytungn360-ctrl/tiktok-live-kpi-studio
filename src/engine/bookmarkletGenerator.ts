/**
 * Generates a self-contained 1-Click Chrome Bookmarklet for https://live-backstage.tiktok.com/portal/revenue/task
 *
 * Dual-delivery strategy:
 *  1. Direct POST to `<targetOrigin>/api/backstage/sync` (works directly on VPS Chrome via http://127.0.0.1:5178
 *     because Chrome exempts localhost/127.0.0.1 from Mixed Content when Access-Control-Allow-Private-Network is set).
 *  2. Automatic Mixed-Content fallback: if user clicks Bookmarklet on personal PC targeting a remote HTTP VPS IP
 *     (e.g. http://103.90.226.99:5178), Chrome blocks HTTPS->HTTP fetch; the bookmarklet catches that cleanly
 *     and opens `<targetOrigin>/?backstage_import=1#bsync=<base64>` in a new tab so KPI Studio imports it in 1s!
 */
export function generateBackstageBookmarklet(targetOrigin: string): string {
  const cleanOrigin = (targetOrigin || 'http://127.0.0.1:5178').trim().replace(/\/+$/, '');

  // Keep script clean, readable, ES2020 compatible, and minified safely for javascript: URL
  const rawFn = `(async function(){
if(!location.hostname.includes('live-backstage.tiktok.com')){
  alert('Vui lòng mở trang TikTok LIVE Backstage (Thưởng khích lệ) trước khi bấm nút đồng bộ!');
  return;
}
const TARGET=${JSON.stringify(cleanOrigin)};
const toast=document.createElement('div');
toast.style.cssText='position:fixed;top:18px;right:18px;z-index:2147483647;background:#0f172a;color:#f8fafc;border:1px solid #f43f5e;border-radius:14px;padding:14px 18px;font:600 13px/1.45 system-ui,sans-serif;box-shadow:0 16px 40px rgba(0,0,0,.55);max-width:360px;';
toast.textContent='⏳ KPI Studio: Đang trích xuất dữ liệu TikTok Backstage...';
document.body.appendChild(toast);
const setMsg=(m,ok)=>{toast.textContent=m;if(ok===true)toast.style.borderColor='#10b981';if(ok===false)toast.style.borderColor='#ef4444';};
const pNum=(v)=>{
  if(typeof v==='number')return isFinite(v)?v:0;
  let s=String(v||'').trim().replace(/[$\\s%]/g,'');
  if(!s)return 0;
  let mult=1;
  if(/[Kk]$/.test(s)){mult=1e3;s=s.slice(0,-1);}else if(/[Mm]$/.test(s)){mult=1e6;s=s.slice(0,-1);}
  if(mult>1){
    if(s.includes('.')&&s.includes(','))s=s.lastIndexOf(',')>s.lastIndexOf('.')?s.replace(/\\./g,'').replace(',','.'):s.replace(/,/g,'');
    else s=s.replace(',','.');
    return Math.round((parseFloat(s)||0)*mult);
  }
  if(s.includes('.')&&s.includes(','))return s.lastIndexOf(',')>s.lastIndexOf('.')?parseFloat(s.replace(/\\./g,'').replace(',','.'))||0:parseFloat(s.replace(/,/g,''))||0;
  if(/^\\d{1,3}(,\\d{3})+$/.test(s))return parseInt(s.replace(/,/g,''),10)||0;
  if(/^\\d{1,3}(\\.\\d{3})+$/.test(s))return parseInt(s.replace(/\\./g,''),10)||0;
  return parseFloat(s.replace(',','.'))||0;
};
const pHrs=(v)=>{
  if(typeof v==='number')return isFinite(v)?Math.round(v*1e4)/1e4:0;
  const s=String(v||'').trim();
  const m=s.match(/(\\d+)\\s*(?:h|giờ)\\s*(?:(\\d+)\\s*(?:m|phút|p))?/i);
  if(m)return Math.round((Number(m[1])+(Number(m[2]||0)/60))*1e4)/1e4;
  const mo=s.match(/^(\\d+)\\s*(?:m|phút|p)\\b/i);
  if(mo)return Math.round((Number(mo[1])/60)*1e4)/1e4;
  return parseFloat(s.replace(',','.'))||0;
};
try{
  const q=new URLSearchParams(location.search);
  const rawMonth=q.get('Month')||'';
  const now=new Date();
  const month=/^\\d{6}$/.test(rawMonth)?rawMonth.slice(0,4)+'-'+rawMonth.slice(4,6):now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0');
  const subJobId=q.get('SettleSubJobID')||'';
  const settleJobId=q.get('SettleJobID')||'';
  const previewJobId=q.get('PreviewJobID')||'';

  const bodyText=document.body.innerText||'';
  const diamondText=document.querySelector('#diamond,[data-id="diamond"]')?.innerText||'';
  const rateText=document.querySelector('#valid-go-live-rate,[data-id="valid-go-live-rate"]')?.innerText||'';
  const activeText=document.querySelector('#active-creators,[data-id="active-creators"]')?.innerText||'';
  const totalDiamondsReported=pNum((diamondText.match(/[\\d.,]+\\s*[KkMm]?/)||['0'])[0]);
  const validLiveRatePct=pNum((rateText.match(/[\\d.,]+\\s*%/)||['0'])[0]);
  const activeCreatorsCount=Math.round(pNum((activeText.match(/\\b\\d+\\b/)||['0'])[0]));
  const card3Text=document.querySelector('#task-card-13')?.innerText||'';
  const card3ActualBonusUsd=card3Text?pNum((card3Text.match(/\\$\\s*([\\d.,]+)/)||['','0'])[1]):undefined;
  const card3GapToNextDiamonds=card3Text?Math.round(pNum((card3Text.match(/Nhận\\s*([\\d.,]+\\s*[KkMm]?)\\s*Kim cương/i)||['','0'])[1])):undefined;
  const bench100=bodyText.match(/100%\\s*[(\\s]*([\\d.,]+\\s*[KkMm]?)/i);
  const benchMatch=bodyText.match(/quy chuẩn Kim cương[^\\d]*([\\d.,]+\\s*[KkMm]?)/i);
  let diamondBenchmark=bench100?pNum(bench100[1]):(benchMatch?pNum(benchMatch[1]):0);
  const eligMatch=bodyText.match(/Đủ điều kiện\\s*\\((\\d+)\\)/i);
  let totalEligibleCount=eligMatch?parseInt(eligMatch[1],10):0;

  const creatorMap=new Map();
  const upsert=(rec)=>{
    if(!rec||!rec.id)return;
    const id=String(rec.id).trim().replace(/^@/,'');
    if(!id)return;
    const prev=creatorMap.get(id)||{id,diamonds:0};
    creatorMap.set(id,{...prev,...Object.fromEntries(Object.entries(rec).filter(([,v])=>v!==undefined&&v!==null&&v!==''))});
  };

  // 1. Try authenticated same-origin Backstage APIs (fastest, full fields including hours/days/star/benchmark)
  if(settleJobId){
    try{
      const rTask=await fetch('/creators/live/union_platform_api/agency/task/get_task_settle_detail_list/?AgencyID=&SettleJobID='+encodeURIComponent(settleJobId)+'&PreviewJobID='+encodeURIComponent(previewJobId),{credentials:'include'});
      if(rTask.ok){
        const tj=await rTask.json();
        const s=JSON.stringify(tj);
        const bm=s.match(/"(?:BaselineRevenueTargetInDiamond|BenchmarkDiamond|BaseLineDiamond|BaselineDiamond)"\\s*:\\s*"?(\\d{4,})"?/i);
        if(bm&&!diamondBenchmark)diamondBenchmark=parseInt(bm[1],10);
      }
    }catch(e){}
  }

  if(subJobId){
    try{
      for(let page=1;page<=10;page++){
        const offset=(page-1)*50;
        const rAnc=await fetch('/creators/live/union_platform_api/agency/task/get_anchor_settle_detail_v2/?offset='+offset+'&limit=50&page='+page+'&Offset='+offset+'&Limit=50&Page='+page+'&SettleSubJobID='+encodeURIComponent(subJobId),{credentials:'include'});
        if(!rAnc.ok)break;
        const aj=await rAnc.json();
        const list=aj?.DetailList||aj?.data?.DetailList||[];
        if(!Array.isArray(list)||list.length===0)break;
        if(aj?.TotalCount&&!totalEligibleCount)totalEligibleCount=Number(aj.TotalCount)||0;
        for(const d of list){
          const uid=d.AnchorUniqueID||d.DisplayID||d.UniqueID||d.AnchorName||d.AnchorID;
          if(!uid)continue;
          const extra=d.ExtraDisplayFieldValue||{};
          const dm=Number(d.TotalDiamonds||d.InAgencyRevenueDiamond||d.DiamondCount||d.CurrentMonthDiamond||d.IncomeDiamond||d.RevenueInDiamond||0);
          const prevDm=Number(d.LastMonthTotalDiamonds||0);
          const pk=Number(d.PkIncomeDiamondMtd||d.BattleDiamond||d.MatchDiamond||0);
          const days=Number(d.BroadcastDays||0);
          const hrs=Number(d.BroadcastDuration||0);
          const prevTier=Number(d.LastMonthRevenueTierForFullRevenue||0);
          const starDays=Number(extra.PGCDaysAtAgencyMtd||0);
          const actInt=Number(extra.ContentPerformanceQualifiedDaysMtd||0);
          const consDays=Number(extra.LiveActivityQualifiedDaysMtd||0);
          const eligDays=Number(d.SettleDaysInTheSettlePeriod||d.EligibleDays||0);
          upsert({
            id:String(uid),
            manager:d.AgentName||undefined,
            diamonds:dm,
            prevMonthDiamonds:prevDm>0?prevDm:undefined,
            battleDiamonds:pk>0?pk:undefined,
            validLiveDays:d.BroadcastDays!==undefined?days:undefined,
            liveHours:d.BroadcastDuration!==undefined?Math.round(hrs*1e4)/1e4:undefined,
            prevMonthTier:prevTier>=1?prevTier:undefined,
            eligibleDays:eligDays>0&&eligDays<=31?eligDays:undefined,
            starDays:starDays>0?starDays:undefined,
            activeInteractionDays:actInt>0?actInt:undefined,
            consistentPresenceDays:consDays>0?consDays:undefined,
          });
        }
        if(list.length<50)break;
      }
    }catch(e){}
  }

  // 2. Always merge visible DOM table rows (guaranteed clean TikTok @IDs & exact visible diamonds)
  const rows=document.querySelectorAll('table[role="grid"].semi-table tbody tr.semi-table-row');
  rows.forEach((tr)=>{
    const cells=Array.from(tr.querySelectorAll('td')).map(td=>(td.innerText||'').trim());
    if(cells.length<4)return;
    const rawName=(cells[1]||'').split(/\\r?\\n/)[0].trim();
    if(!rawName||rawName==='Tổng')return;
    // Detect columns by value pattern
    let diamonds=0,validDays=undefined,hours=undefined,eligDays=undefined,starDays=undefined,prevTier=undefined;
    for(let i=2;i<cells.length;i++){
      const c=cells[i];
      if(/Bậc\\s*(\\d+)/i.test(c)&&i>=cells.length-2){prevTier=parseInt(c.match(/Bậc\\s*(\\d+)/i)[1],10);}
      else if(/^\\d+d\\s*\\/\\s*\\d+d/i.test(c)){validDays=parseInt(c.match(/^(\\d+)d/i)[1],10);}
      else if(/\\d+h\\d*m?/i.test(c)){hours=pHrs(c);}
      else if(/^\\d+d$/i.test(c)){
        const dVal=parseInt(c,10);
        if(i===cells.length-1)eligDays=dVal;else starDays=dVal;
      }else if(!c.includes('$')&&!c.includes('%')&&/^[\\d.,]+(?:[KkMm])?/.test(c)){
        const val=pNum(c.split(/\\r?\\n/)[0]);
        if(val>diamonds)diamonds=val;
      }
    }
    upsert({id:rawName,diamonds,validLiveDays:validDays,liveHours:hours,eligibleDays:eligDays,starDays,prevMonthTier:prevTier});
  });

  const creators=Array.from(creatorMap.values());
  if(creators.length===0){
    setMsg('⚠️ Không tìm thấy danh sách Idol trên trang. Hãy chuyển sang tab "Theo nhà sáng tạo" rồi bấm lại!',false);
    setTimeout(()=>toast.remove(),7000);
    return;
  }

  const payload={
    source:'bookmarklet',
    capturedAt:new Date().toISOString(),
    month,
    totalDiamondsReported:totalDiamondsReported||undefined,
    diamondBenchmark:diamondBenchmark||undefined,
    card3ActualBonusUsd:card3ActualBonusUsd||undefined,
    card3GapToNextDiamonds:card3GapToNextDiamonds||undefined,
    validLiveRatePct:validLiveRatePct||undefined,
    activeCreatorsCount:activeCreatorsCount||undefined,
    totalEligibleCount:totalEligibleCount||undefined,
    creators
  };

  setMsg('📡 Đang gửi '+creators.length+' Idol về KPI Studio ('+TARGET+')...');
  try{
    const resp=await fetch(TARGET+'/api/backstage/sync',{
      method:'POST',
      headers:{'Content-Type':'application/json'},
      body:JSON.stringify(payload)
    });
    const res=await resp.json();
    if(resp.ok&&res.ok){
      setMsg('✅ Đã đồng bộ '+res.creatorsSynced+' Idol ('+month+')! Tăng: '+(res.deltaDiamonds>=0?'+':'')+res.deltaDiamonds.toLocaleString('vi-VN')+' KC | Thưởng: $'+Number(res.totalBonus).toFixed(2),true);
      setTimeout(()=>toast.remove(),6000);
      return;
    }
    throw new Error(res.msg||'HTTP '+resp.status);
  }catch(netErr){
    // Fallback for HTTPS -> remote HTTP VPS Mixed Content block: transfer via hash to KPI Studio tab!
    const b64=btoa(unescape(encodeURIComponent(JSON.stringify(payload))));
    window.open(TARGET+'/?backstage_import=1#bsync='+encodeURIComponent(b64),'_blank');
    setMsg('↗️ Đã mở tab KPI Studio để hoàn tất đồng bộ '+creators.length+' Idol (vượt chặn HTTPS→HTTP)!',true);
    setTimeout(()=>toast.remove(),6000);
  }
}catch(err){
  setMsg('❌ Lỗi trích xuất: '+(err&&err.message||err),false);
  setTimeout(()=>toast.remove(),7000);
}
})();`;

  const minified = rawFn
    .split(/\r?\n/)
    .map((line) => line.replace(/^\s*\/\/.*$/, '').trim())
    .filter(Boolean)
    .join(' ');

  return `javascript:${encodeURIComponent(minified)}`;
}
