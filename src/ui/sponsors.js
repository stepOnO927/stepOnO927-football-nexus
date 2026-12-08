// NEXUS OS commercial market. Its UI is original to the game.
(function (NX) {
  'use strict';
  const { h, toast }=NX.UI, { list,byId,rights,benefits }=NX.SponsorCatalog, B=NX.Boss;
  const money=n=>new Intl.NumberFormat('zh-CN',{style:'currency',currency:'EUR',maximumFractionDigits:0}).format(n);
  const stars=p=>p.country?'国家战略级':'★'.repeat(p.stars);
  const source=p=>p.image?'https://commons.wikimedia.org/wiki/File:'+encodeURIComponent(p.image.replaceAll(' ','_')):'';
  const title=(w,p)=>p.image&&(!p.imageSince||w.year>=p.imageSince);
  function photo(file,caption,author,license) {
    const href='https://commons.wikimedia.org/wiki/File:'+encodeURIComponent(file.replaceAll(' ','_'));
    const img=h('img',{loading:'lazy',alt:caption,src:'https://commons.wikimedia.org/wiki/Special:FilePath/'+encodeURIComponent(file)+'?width=640',
      onerror:event=>event.target.remove()});
    return h('figure',{class:'boss-photo'},img,h('figcaption',null,caption+' · '+author+' · ',
      h('a',{href,target:'_blank',rel:'noopener noreferrer'},'照片来源'), ' · ',
      h('a',{href:'https://creativecommons.org/licenses/'+license+'/',target:'_blank',rel:'noopener noreferrer'},'CC '+license.toUpperCase())));
  }
  function emblem(w,p) {
    const mark=h('span',{class:'boss-mark'+(p.country?' country':''),title:p.name});
    const fallback=h('span',{class:'boss-glyph'},p.country?[...p.country].map(ch=>String.fromCodePoint(127397+ch.charCodeAt(0))).join(''):p.group.slice(0,2));
    mark.append(fallback);
    if(title(w,p)){
      const img=h('img',{alt:'',loading:'lazy',referrerpolicy:'no-referrer',
        src:'https://commons.wikimedia.org/wiki/Special:FilePath/'+encodeURIComponent(p.image)+'?width=112',
        onload:()=>{fallback.hidden=true;},onerror:event=>event.target.remove()});
      mark.append(img);
    }
    return mark;
  }
  function provisions(w,cid,locations) {
    const rows=B.getActive(w,cid).filter(x=>locations.includes(x.right));
    return rows.length?h('div',{class:'boss-placements','aria-label':'生效商业权益'},rows.map(x=>
      h('span',{class:'boss-placement',title:rights[x.right]},emblem(w,byId[x.sponsor]),byId[x.sponsor].group))):null;
  }
  function kit(w,c) {
    const rows=B.getActive(w,c.id).filter(x=>['chest','back','sleeve','shorts'].includes(x.right));
    if(!rows.length)return null;
    return h('div',{class:'boss-kits','aria-label':'俱乐部广告球衣预览'},rows.map(x=>
      h('div',{class:'boss-kit-demo'},h('div',{class:'boss-kit-shape '+x.right,style:{backgroundColor:c.colors[0]}},emblem(w,byId[x.sponsor])),
        h('small',null,rights[x.right]+' · '+byId[x.sponsor].group))));
  }
  function open(w,mount,home,selected) {
    const c=w.clubs[w.userClub],s=B.state(w);
    let tab=selected?'消息':'推荐',picked=selected||null,profileId=null;
    let query='',filter='',count=12,edit=false;
    const tabs=['推荐','发现','消息','合同','任务','我的'];
    const shell=h('section',{class:'boss-app','aria-label':'BOSS直聘'});
    mount.append(shell);
    const stats=B.profile(w,c);
    const time=n=>n<=B.day(w)?'本周结算':`${n-B.day(w)} 个游戏日`;
    const save=()=>NX.TheychatUI.persist(w);
    const button=(text,onclick,disabled=false,extra='')=>h('button',{class:'boss-button '+extra,type:'button',onclick,disabled},text);
    const card=(...children)=>h('article',{class:'boss-card'},children);
    const dim=text=>h('p',{class:'boss-help'},text);
    const select=(name,choices,value)=>h('select',{'aria-label':name},choices.map(([k,l])=>h('option',{value:k,selected:String(k)===String(value)},l)));
    const deals=()=>Object.values(s.deals).filter(d=>d.club===c.id).sort((a,b)=>(b.messages.at(-1)?.id||0)-(a.messages.at(-1)?.id||0));
    const contracts=()=>Object.values(s.contracts).filter(x=>x.club===c.id).sort((a,b)=>b.starts-a.starts);
    const done=(result,text)=>{
      if(result?.why){toast(result.why,'bad');return false;}
      save();if(text)toast(text,'good');return true;
    };
    function render() {
      shell.replaceChildren();
      const body=h('main',{class:'boss-scroll'});
      const content=h('div',{class:'boss-content'});
      const head=h('header',{class:'boss-head'},button('‹',()=>{
        if(profileId||picked){profileId=null;picked=null;edit=false;render();}
        else home();
      },false,'boss-back'),h('div',null,h('h2',null,'BOSS直聘'),h('p',null,'FOOTBALL NEXUS 商业市场')));
      head.firstChild.setAttribute('aria-label',profileId||picked?'返回列表':'返回手机主屏幕');
      shell.append(head,body,h('nav',{class:'boss-nav','aria-label':'赞助导航'},tabs.map(k=>
        h('button',{type:'button','aria-pressed':String(tab===k),onclick:()=>{tab=k;profileId=null;picked=null;edit=false;render();}},
          k,k==='消息'&&B.unread(w)?h('b',null,B.unread(w)):null))));
      body.append(content);
      if(profileId){detail(content,byId[profileId]);return;}
      if(tab==='消息'&&picked){conversation(content,s.deals[picked]);return;}
      if(tab==='推荐'||tab==='发现'){
        const search=h('input',{type:'search',value:query,placeholder:'搜索品牌、行业、国家','aria-label':'搜索赞助商'});
        const tier=select('筛选赞助级别',[['','所有等级'],...[1,2,3,4,5,6].map(n=>[n,n===6?'国家战略':n+' 星'])],filter);
        body.prepend(h('div',{class:'boss-search'},search,tier));
        const fill=()=>{
          content.replaceChildren();
          const data=list.filter(p=>p.since<=w.year&&(!filter||p.stars===+filter)&&
            (p.name+' '+p.region+' '+p.industry).toLowerCase().includes(query.trim().toLowerCase()));
          if(tab==='推荐')data.sort((a,b)=>Number(B.openProject(w,b)&&B.eligible(w,b,c,stats))-Number(B.openProject(w,a)&&B.eligible(w,a,c,stats))||B.score(w,b,c,stats)-B.score(w,a,c,stats));
          const invites=deals().filter(d=>d.origin==='invitation'&&['offer','review'].includes(d.status));
          if(tab==='推荐'&&!query&&!filter){
            const ad=provisions(w,c.id,['app']);
            if(ad)content.append(ad);
            if(invites.length)content.append(card(h('h3',null,'合作邀请'),
              ...invites.slice(0,3).map(d=>button(byId[d.sponsor].name,()=>{picked=d.id;tab='消息';render();}))));
          }
          if(!data.length)content.append(dim('没有符合条件的项目。'));
          for(const p of data.slice(0,count))content.append(listing(p));
          if(data.length>count)content.append(button('显示更多项目',()=>{count+=12;fill();}));
        };
        search.addEventListener('input',()=>{query=search.value;count=12;fill();});
        tier.addEventListener('change',()=>{filter=tier.value;count=12;fill();});
        fill();
      } else if(tab==='消息') {
        if(!deals().length)content.append(dim('选择赞助项目即可查看正式报价；主动邀请和续约也会在这里出现。'));
        if(B.unread(w))content.append(button('全部消息已读',()=>{
          for(const d of deals())B.read(w,d);
          save();render();
        }));
        for(const d of deals()){
          const p=byId[d.sponsor];
          const unread=B.unreadDeal(w,d);
          content.append(card(h('div',{class:'boss-row'},emblem(w,p),h('div',null,h('h3',null,p.name),
            dim(B.market[d.status]+' · '+(d.messages.at(-1)?.text.slice(0,62)||'等待商务团队审核')+(unread?' · '+unread+' 未读':'')))),
            button('查看报价',()=>{picked=d.id;render();})));
        }
      } else if(tab==='合同') {
        const offers=deals().filter(d=>d.status==='offer');
        content.append(card(h('h3',null,'年度商业额度'),table([['每季合同总上限',money(B.annualCap(w,c))],['剩余可用商约额度',money(B.clubRoom(w,c,null,B.day(w)))]])));
        if(offers.length)content.append(card(h('h3',null,'待签署报价'),offers.map(d=>button(byId[d.sponsor].name,()=>{tab='消息';picked=d.id;render();}))));
        if(!contracts().length)content.append(dim('签约后，这里会显示实际到账、合同期限和广告权益。'));
        for(const x of contracts()){
          const p=byId[x.sponsor], remaining=Math.max(0,x.ends-B.day(w));
          content.append(card(h('div',{class:'boss-row'},emblem(w,p),h('div',null,h('h3',null,p.name),
            dim(x.status==='expired'?'已到期':x.status==='terminated'?'已提前终止':remaining<=28?'即将到期':'执行中'))),
            h('strong',null,money(x.annual)+' / 季'),
            dim(`${rights[x.right]} · 尚余 ${remaining} 天 · 已结算 ${money(x.paid)}`),
            p.country?dim('可用建设专项 '+money(x.restricted-x.spent)+' · '+p.facilities.map(k=>NX.Club.FAC[k].cn).join(' / ')):null));
        }
      } else if(tab==='任务') {
        const active=contracts().filter(x=>x.status==='active').concat(contracts().filter(x=>x.status!=='active').slice(0,2));
        if(!active.length)content.append(dim('签约后自动开启任务，进度跟随比赛、设施和活动结算。'));
        for(const x of active)for(const m of x.missions){
          const p=byId[x.sponsor];
          if(m.category==='隐藏'&&x.missions.filter(t=>t.status==='complete').length<2)continue;
          content.append(card(h('h3',null,m.name),dim(p.name+' · '+m.category),
            (m.objectives||[m]).map(o=>{
              const value=Math.max(0,B.metric(c,o.key,p)-o.baseline);
              return h('div',null,dim(`${B.metrics[o.key]} ${Math.min(value,o.target)}/${o.target}`),
                h('progress',{max:Math.max(1,o.target),value:o.target===0?1:Math.min(o.target,value),'aria-label':B.metrics[o.key]}));
            }),
            dim(m.status==='complete'?'已发奖励':m.status==='failed'?'任务失败':time(m.deadline)+'截止'),
            dim(`${money(m.reward)} · ${m.special} · 失败降低品牌好感和商业信誉`)));
        }
        content.append(card(h('h3',null,'筹备商业活动'),
          ...Object.entries(B.activities).map(([id,[name,cost]])=>button(name+' · '+money(Math.round(cost*(1-B.benefit(c,id==='tour'?'air':'events')))),()=>{
            if(done(B.project(w,id),'已安排，推进游戏后结算'))render();
          },!!c.bossBusiness?.projects?.some(x=>x.id===id)))));
      } else {
        content.append(card(h('h3',null,c.name),dim('招商资料 · 俱乐部老板'),
          h('dl',{class:'boss-facts'},h('dt',null,'商业信誉'),h('dd',null,Math.round(stats.trust)+'/100'),h('dt',null,'市场覆盖'),h('dd',null,Math.round(stats.reach)+'/100'),
            h('dt',null,'球迷规模'),h('dd',null,c.fans.toLocaleString()),h('dt',null,'商业估值'),h('dd',null,money(NX.Empire.valuation(w,c))),
            h('dt',null,'活动筹备'),h('dd',null,c.bossBusiness?.projects?.length||0))));
        const reserved=new Map(B.getActive(w,c.id).map(x=>[x.right,byId[x.sponsor]]));
        content.append(kit(w,c));
        content.append(card(h('h3',null,'广告权益'),
          ...Object.entries(rights).map(([key,title])=>h('div',{class:'boss-row boss-right'},h('strong',null,title),
            reserved.has(key)?h('span',{class:'boss-row'},emblem(w,reserved.get(key)),reserved.get(key).name):'可出售'))));
        if(c.bossBusiness?.unlocks)content.append(card(h('h3',null,'已解锁项目'),Object.values(c.bossBusiness.unlocks).map(x=>dim(x))));
        content.append(dim('企业、国家与俱乐部之间的合作均为虚构游戏内容。'));
      }
    }
    function listing(p) {
      const [a,b]=B.annualRange(w,p,c,stats),opened=B.openProject(w,p),pool=B.capacity(w,p);
      return card(h('div',{class:'boss-row'},emblem(w,p),h('div',null,h('h3',null,p.name),
        h('span',{class:p.country?'boss-national':'boss-level'},stars(p)+' · '+p.industry))),
        h('strong',{class:'boss-value'},money(a)+'–'+money(b)+' / 季'),
        dim(p.focus+' · '+benefits[p.benefit]),
        dim(`${p.representative} · ${!opened?'本周期暂停招商':pool.places?'开放申请':'席位已满'} · ${p.stars===6?'11–25':p.stars===5?'3–10':'1–3'} 游戏日`),
        profileId?null:button('查看合同报价',()=>{const existing=deals().find(d=>d.sponsor===p.id&&['review','offer','counter'].includes(d.status));if(existing){tab='消息';picked=existing.id;render();}else if(opened&&pool.places&&B.eligible(w,p,c,stats)){const result=B.quote(w,p.id);if(done(result)){tab='消息';picked=result.deal.id;render();}}else{profileId=p.id;render();}}));
    }
    function detail(content,p) {
      content.append(listing(p));
      const fit=B.score(w,p,c,stats),rel=B.relationship(w,p,c.id),pool=B.capacity(w,p);
      const eligible=B.eligible(w,p,c,stats);
      content.append(card(h('h3',null,'审核与合作要求'),
        dim(`适配 ${fit<0?'暂未达到准入条件':Math.round(fit)+'/100'} · 品牌好感 ${rel}/100 · 剩余预算 ${money(pool.available)} · 席位 ${pool.places}`),dim('本俱乐部每季商业合同总上限 '+money(B.annualCap(w,c))+'；可用额度 '+money(B.clubRoom(w,c,null,B.day(w)))),
        dim('任务方向：'+p.metrics.map(k=>B.metrics[k]).join('、')),
        p.country?dim('35% 发放至专项账户，仅用于 '+p.facilities.map(k=>NX.Club.FAC[k].cn).join(' / ')):null,
        title(w,p)?h('a',{href:source(p),target:'_blank',rel:'noopener noreferrer'},'图像来源与许可'):null));
      if(p.group==='Apple'&&w.year>=2018)content.append(photo('Aerial view of Apple Park.jpg','Apple Park 办公园区','Daniel L. Lu','by-sa/4.0'));
      if(['led','screen','stadium'].includes(p.right)&&w.year>=2019)content.append(photo('Barcelona Olympic Stadium (48189741667).jpg',
        '体育场广告场景参考','Ronnie Macdonald','by/2.0'));
      const existing=deals().find(d=>d.sponsor===p.id&&['review','offer','counter'].includes(d.status));
      if(existing)content.append(button('查看当前合同报价',()=>{tab='消息';profileId=null;picked=existing.id;render();}));
      else if(!eligible||!B.openProject(w,p)||!pool.places)content.append(dim('当前无法提交申请。项目会随游戏推进重新开放。'));
      else content.append(button('查看正式报价',()=>{
        const result=B.quote(w,p.id);
        if(done(result,'赞助商报价已返回')){picked=result.deal.id;profileId=null;tab='消息';render();}
      },false,'primary'));
    }
    function table(rows) {
      const style={width:'100%',tableLayout:'fixed',borderCollapse:'collapse',fontSize:'inherit'};
      const cell={padding:'10px 6px',verticalAlign:'top',borderBottom:'1px solid rgba(130,165,185,.22)',overflowWrap:'anywhere',whiteSpace:'normal'};
      return h('table',{style,'aria-label':'赞助合同条款'},h('tbody',null,rows.map(([key,value])=>
        h('tr',null,h('th',{scope:'row',style:{...cell,width:'36%',textAlign:'left',fontWeight:'600'}},key),h('td',{style:cell},value)))));
    }
    const exposureNames={local:'本地活动',national:'全国宣传',global:'全球宣传'};
    const targetNames={balanced:'常规指标',ambitious:'挑战指标'};
    function contractRows(p,t) {
      return [['每季赞助费',money(t.annual)],['合同年限',t.years+' 年'],['合同总金额',money(t.paymentPlan?t.paymentPlan.basePaid+t.paymentPlan.remainingTotal:t.annual*t.years)],
        ['付款方式',(t.paymentPlan?'已付金额不变，剩余按新费率分期':'每周分期到账')+(p.country?'（35% 为设施专项）':'')],['广告权益',rights[t.right]],
        ['同业排他',t.exclusive?'是':'否'],['商业曝光',exposureNames[t.exposure]],['任务难度',targetNames[t.target]],
        ['设施建设',t.build?NX.Club.FAC[t.build]?.cn||t.build:'无'],['特殊资源',benefits[p.benefit]],
        ['任务方向',p.metrics.map(k=>B.metrics[k]).join('、')],
        ...(t.extra?[['历史备注（非额外承诺）',t.extra]]:[]),
        ...(p.country?[['专项用途',p.facilities.map(k=>NX.Club.FAC[k].cn).join('、')]]:[])];
    }
    function form(p,t,onSubmit) {
      const f=h('form',{class:'boss-card boss-form'});
      const annual=h('input',{type:'number',min:1000,max:Math.floor(B.annualRange(w,p,c)[1]*1.3),step:1,required:true,value:t.annual,'aria-label':'每季报价'});
      const years=select('合同年限',[[1,'1 年'],[2,'2 年'],[3,'3 年']],t.years);
      const right=select('广告位置',Object.entries(rights),t.right);
      const exposure=select('商业曝光',Object.entries(exposureNames),t.exposure);
      const target=select('任务目标',Object.entries(targetNames),t.target);
      const build=select('建设计划',[['','无'],...Object.entries(NX.Club.FAC).map(([k,f])=>[k,f.cn])],t.build);
      const exclusive=h('input',{type:'checkbox',checked:t.exclusive,'aria-label':'同业排他'});
      const controls=[annual,years,right,exposure,target,build,exclusive];
      for(const control of controls){control.style.maxWidth='100%';control.style.minWidth='0';}
      f.append(h('h3',null,'修改合同'),
        table([['每季报价 (€)',annual],['合同年限',years],['广告位置',right],['商业曝光',exposure],['任务目标',target],['设施建设',build],['同业排他',exclusive]]),
        h('button',{class:'boss-button primary',type:'submit'},'提交修改'));
      f.addEventListener('submit',event=>{
        event.preventDefault();
        onSubmit({annual:+annual.value,years:+years.value,right:right.value,exposure:exposure.value,target:target.value,exclusive:exclusive.checked,build:build.value,extra:t.extra||''});
      });
      return f;
    }
    function conversation(content,d) {
      if(!d||d.club!==c.id){content.append(dim('这笔谈判目前不可见。'));return;}
      if(B.read(w,d))save();
      const p=byId[d.sponsor],pending=['review','counter'].includes(d.status);
      content.append(card(h('div',{class:'boss-row'},emblem(w,p),h('div',null,h('h3',null,p.name),dim(B.market[d.status])))));
      if(d.status==='offer'&&d.offer){
        const o=d.offer;
        content.append(card(h('h3',null,'正式合同报价'),h('strong',{class:'boss-value'},money(o.annual)+' / 季'),
          dim('第 '+(d.round+1)+' 轮 · '+time(o.expires)+'后失效'),table(contractRows(p,o)),
          d.revision?.returned?(()=>{const before=contractRows(p,d.revision.requested),after=new Map(contractRows(p,d.revision.returned));const rows=before.filter(([k,v])=>after.get(k)!==v).map(([k,v])=>[k,v+' → '+(after.get(k)||'无')]);return rows.length?h('div',null,h('h4',null,'赞助商要求修改'),table(rows)):dim('已同意提交的修改条件。');})():null,
          h('details',null,h('summary',null,'查看任务目标与奖励（签约生效）'),
            table(B.missions(w,c,p,o,B.day(w)).filter(m=>m.category!=='隐藏').map(m=>[m.name,m.objectives.map(x=>B.metrics[x.key]+' +'+x.target).join('、')+' · '+money(m.reward)]))),
          dim(d.messages.filter(m=>!m.mine&&!m.question).at(-1)?.text||'请确认合同条款。'),
          h('div',{style:{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(85px,1fr))',gap:'8px'}},
            button('拒绝',()=>{if(B.withdraw(w,d.id)){edit=false;save();render();}}),
            button('同意',()=>{if(done(B.accept(w,d.id),'合同已签署')){edit=false;render();}},false,'primary'),
            button(edit?'取消修改':'修改合同',()=>{edit=!edit;render();},d.round>=3)),
          d.round>=3?dim('已达最终报价，请同意或拒绝。'):null));
        if(edit&&d.round<3)content.append(form(p,o,terms=>{
          const result=B.revise(w,d.id,terms);
          if(done(result,'赞助商已重新评估合同')){edit=false;render();}
        }));
      } else if(pending){
        content.append(card(h('h3',null,'等待正式报价'),dim('预计回复：'+time(d.due)+'。旧版申请、主动邀请或续约将随游戏结算返回合同。'),
          button('拒绝',()=>{if(B.withdraw(w,d.id)){save();render();}})));
      } else {
        const x=d.contract&&s.contracts[d.contract];
        content.append(card(h('h3',null,B.market[d.status]),x?table(contractRows(p,x)):null,
          dim(d.messages.filter(m=>!m.mine&&!m.question).at(-1)?.text||'本轮谈判已结束。')));
      }
    }
    render();
  }
  NX.BossUI={open,emblem,provisions,kit};
})(globalThis.NX = globalThis.NX || {});
