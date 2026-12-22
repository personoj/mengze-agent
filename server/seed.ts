import type { Book, Fact, Id, Industry, Inquiry, Metric, Organization, Origin, Trust } from '../shared/types.ts'
import { demoStudies } from '../shared/study.ts'
import { assess, snapshot } from '../shared/analysis.ts'
import { id, now, plus, today } from '../shared/format.ts'

import { presets } from '../shared/catalog.ts'
export {presets}
export function blank(area:string, name:string, owner:string, sector: Industry, at=now()):Book {
  const book: Book={id:id(),rev:1,name,area,owner,demo:false,model:'local',createdAt:at,updatedAt:at,asOf:today(at),
    sectors:[sector],orgs:[],facts:[],inquiries:[],actions:[],diary:[],interviews:[]}
  book.orgs.push({id:id(),sid:sector.id,name:area+'园区',kind:'园区',person:'',place:area,about:'园区承载与空间记录'})
  return book
}
export function seed(at = now(), name = '云梦县演练'):Book{
  const day=today(at)
  const when=(ago:number,hour=10,minute=0)=>new Date(plus(day,-ago)+'T'+String(hour).padStart(2,'0')+':'+String(minute).padStart(2,'0')+':00+08:00').toISOString()
  const b:Book={id:id(),rev:1,area:'云梦县',name,demo:true,owner:'林知衡',model:'deepseek-flash',createdAt:at,updatedAt:at,asOf:day,sectors:structuredClone(presets),orgs:[],facts:[],inquiries:[],actions:[],diary:[],interviews:[]}
  b.studies=[{...demoStudies[0].data,id:id(),at:when(20),actor:'统计联络员'}]
  let sid='pack'
  const org=(id:string,name:string,kind:Organization['kind'],person:string,about:string,place='云梦县')=>b.orgs.push({id,sid,name,kind,person,place,about})
  const fact=(org:string,metric:Metric,value:Fact['value'],quote:string,source:string,ago=12,origin:Origin='走访',trust:Trust='verified',scope='未来 12 个月 · 本地可承接份额',days=90)=>{
    const f:Fact={id:id(),sid,org,metric,value,quote,source,date:plus(day,-ago),origin,trust,scope,days,actor:origin==='园区台账'?'园区运营组':'林知衡',replaces:[],createdAt:when(ago)}
    b.facts.push(f);return f.id
  }
  const orgFact=(org:string,metric:Metric,value:Fact['value'],quote:string,age=8,trust:Trust='verified',scope='未来 12 个月 · 本地可承接份额')=>
    fact(org,metric,value,quote,b.orgs.find(o=>o.id===org)!.name+' · 采购访谈与排产表',age,'走访',trust,scope)
  const stat=(name:string,power:number,space:number,occ:number,measures:number[])=>{
    org('park-'+sid,name,'园区','陈工 · 园区运营','已扣除签约项目预留指标。厂房按可连片交付面积计算。')
    org('stat-'+sid,'产业运行专班','产业部门','统计联络员','园区企业抽样台账与项目投产季报')
    const p=(metric:Metric,v:number,q:string,ago:number)=>fact('park-'+sid,metric,v,q,name+' · 要素余量表',ago,'园区台账','verified','本园区 · 30 日内可交付',30)
    p('power',power,`扣除已批复增容和项目预留，剩余配电容量 ${power} kVA。`,4)
    p('space',space,`可连片交付的标准厂房为 ${space} 平方米，净高 9 米。`,4)
    p('occupancy',occ,`已使用厂房面积占全部可租用厂房的 ${occ}%。`,4)
    const keys:Metric[]=['outputBefore','output','shareBefore','share','operating']
    const quotes=['上个完整年度的样本产值为 '+measures[0]+' 亿元。','本期滚动 12 个月样本产值为 '+measures[1]+' 亿元。','上期样本企业采购额中，本县配套占 '+measures[2]+'%。','本期样本企业采购额中，本县配套占 '+measures[3]+'%。','到期应投产项目中，已有 '+measures[4]+'% 实现投产。']
    keys.forEach((k,i)=>fact('stat-'+sid,k,measures[i],quotes[i],'县域产业运行简报 · '+b.sectors.find(s=>s.id===sid)?.name+'分册',18,'资料摘录','verified','同口径样本 · 相邻两个滚动年度',180))
  }
  const lead=(key:string,name:string,who:string,place:string,about:string,cap:number,rate:number,power:number,space:number,days:number)=>{
    org(key,name,'招商线索',who,about,place)
    const f=(m:Metric,v:Fact['value'],q:string,scope='拟建项目 · 一期')=>fact(key,m,v,q,name+' · 项目建议书与访谈',6,'项目记录','reported',scope,60)
    f('capacity',cap,`满产年设计能力为 ${cap} ${b.sectors.find(s=>s.id===sid)!.unit}，按一期口径。`)
    f('gate',rate,`本地可转订单至少要覆盖设计产能的 ${rate}%，才值得启动正式选址洽谈。`,'项目方约谈条件 · 非行业标准')
    f('needPower',power,'一期配电需求 '+power+' kVA。')
    f('needSpace',space,'设备、公辅和仓储共需 '+space+' 平方米。')
    f('newDays',days,'从确定场地到试产预计 '+days+' 天，尚未计入审批和认证的不确定性。')
    f('supply',about,about)
  }
  const vendor=(key:string,name:string,who:string,about:string,hours:number,retrofit:number,trial:number,cost:number)=>{
    org(key,name,'本地企业',who,about)
    const f=(m:Metric,v:Fact['value'],q:string)=>fact(key,m,v,q,name+' · 设备排班与试点报价',7,'走访','reported','现有设备 · 下一月排期',45)
    f('supply',about,about)
    f('slots',hours,`两班生产之间还可以协调出 ${hours} 小时机时，需提前三天排期。`)
    const perBatch=sid==='pack'?12:sid==='tool'?6:4
    f('batchHours',perBatch,'含换版、校准与首检，每批试单预计占用 '+perBatch+' 小时机时。')
    f('retrofitDays',retrofit,'工位改造加上调试预计 '+retrofit+' 天。')
    f('trialDays',trial,'共用设备需签保密协议并安排试产，约 '+trial+' 天可启动。')
    f('trialCost',cost,'第一轮试单的材料、开机与检验总预算为 '+cost+' 万元，按实结算。')
  }
  const wait=(org:string,n:number,t:number,q:string,ago:number)=>{
    const scope='近三批 · 自收到完整文件至交付'
    const a=orgFact(org,'lead',n,q,ago,'reported',scope)
    orgFact(org,'goal',t,q,ago,'reported',scope)
    return a
  }
  org('hechuan','禾川食品','本地企业','周经理 · 采购','休闲食品与谷物脆片，常换季节性包装。采购须区分品牌指定订单和自有订单。')
  org('rice','泽丰米业','本地企业','余主管 · 生产','袋装米与杂粮，采购真空复合袋。新品通常先做短版样袋。')
  org('lotus','汀兰食品','本地企业','姚总 · 运营','即食藕带与莲子，短保新品上架频繁。')
  const gross=orgFact('hechuan','gross',2400,'去年软包装外协约两千四百吨。供方分品牌指定和自主采购，没分开统计。',23,'reported','上一年度 · 全部外协包装')
  orgFact('hechuan','demand','食品接触级复合膜，旺季每月换版。','品牌订单有固定供应名录，自有品牌可以另找厂。',23,'reported','软包装 · 企业需求')
  orgFact('rice','open',1500,'新一年有一千五百吨真空包装可转本地。已逐项剔除原厂锁定合同。',15)
  orgFact('lotus','open',900,'核对下一年度采购计划，可在本地比价的有九百吨。',10)
  const rice=wait('rice',17,7,'三批新品从交稿到拿样平均十七天。上架只留了一周，等不起。',15)
  const lotus=wait('lotus',16,7,'改一个小版就要等十六天。我们想压到七天，早点给商超看样。',10)
  vendor('huicai','汇彩包装','龚厂长 · 生产','有数码印刷和复合设备，可做小批量样袋。食品接触材料需按订单复核。',96,90,7,2.4)
  stat('云梦经开区',2200,12500,82,[25,29.5,57,49,84])
  lead('jiang','江城彩印','徐总 · 投资拓展','武汉经开区','擅长长版复合膜与规模制袋，正寻找食品企业集中的第二生产基地。',6000,70,1800,9000,270)
  org('chufilm','楚东新材','招商线索','吴工 · 技术总监','短版试制工艺与水性油墨，可先谈联合打样和工艺授权。','鄂州')
  fact('chufilm','supply','可提供小单数码印刷技术，先验证复合工艺。','有短版制样工位，能派工艺人员驻场，暂无建厂计划。','包装产业供需交流会 · 企业名录',25,'资料摘录','reported','技术合作 · 非建厂邀约')
  const prior=fact('huicai','progress','上次联合排单减少了换版等待，但没有固定机时。','联合排单试过两批，平均从二十一天降到十四天。忙季又开始插不上单。','包装协作试排 · 复盘纪要',37,'项目记录','verified','两批试排 · 未锁定机时',180)
  sid='cold'
  org('qing','青禾鲜蔬','本地企业','钟经理 · 供应链','蔬菜分拣与预冷，需要在采收季稳定运转。')
  org('lake','湖田农产','本地企业','谢主管 · 物流','生鲜蔬菜产地集配，旺季入仓压力大。')
  orgFact('qing','open',5600,'按已签线路扣减后，还有五千六百吨可在本县周转。',8)
  orgFact('lake','open',3500,'未来十二个月可转到本地三千五百吨。',9)
  wait('qing',3,1,'采收高峰到了库门口还要等三天，希望一天内能入库。',8)
  vendor('huan','环泽仓储','罗经理 · 调度','有分选线与预冷间，可在夜班开放低温月台。',40,45,4,1.3)
  stat('城南物流园',850,10600,86,[18,20.7,59,62,56])
  lead('frost','长澜冷链','陆经理 · 选址','孝感临空区','多温区仓配一体化，意向开设区域分拨中心。',12000,65,1400,8000,210)
  const cold=fact('frost','progress','待补变压器增容时间表','供电接入有缺口。项目方愿意讨论分期投产。','长澜冷链 · 对接纪要',3,'项目记录','reported','拟建一期')
  fact('lake','progress','旧库备用期至本季收获前','下季可能续租，尚无书面确认。','淡季仓库走访',109,'走访','reported','备用库租约',90)
  sid='tool'
  org('heng','恒弦机电','本地企业','倪经理 · 质量','泵阀壳体精加工，首件精度与换线速度要求高。')
  org('chi','驰远汽配','本地企业','冉主管 · 采购','电机支架和小型转向件，计划本地化采购。')
  const machining=orgFact('heng','open',17000,'年度排产确认，约一万七千件可外发给本地加工企业。',10)
  orgFact('chi','open',11000,'其中一万一千件已完成本地化采购审批。',6)
  wait('heng',6,3,'首件检验要六天，希望三天完成。',10)
  vendor('xun','迅达量测','鲁工 · 质量','可提供三坐标测量，需要先核对检具。',34,30,5,1)
  stat('东城智造园',1300,7600,87,[12,13.2,52,57,93])
  lead('yun','云岑精工','杨总 · 战略发展','襄阳高新区','五轴加工与零件检测，想靠近泵阀和汽车客户。',40000,60,900,5000,180)

  const makeCase=(key:string,sid:string,question:string,ago:number)=>{
    const a=assess(b,sid,{},day)
    const q:Inquiry={id:key,sid,question,plan:{sid,intent:'fit',tools:['查本地记录','算订单覆盖率','核对园区余量','找对接对象']},createdAt:when(ago),turns:[],versions:[snapshot(a,'根据走访和项目条件初判',when(ago))]}
    b.inquiries.push(q)
  }
  makeCase('pack-case','pack','要不要再引一条软包装线？',2)
  makeCase('cold-case','cold','长澜冷链的分拨中心，园区能接住吗？',2)
  makeCase('tool-case','tool','五轴加工项目值得往下谈吗？',1)
  b.actions=[
    {id:'meeting',sid:'pack',inquiry:'pack-case',org:'jiang',owner:b.owner,title:'与江城彩印商谈新产线',note:'赴武汉前先核实禾川可转单量。对接徐总，暂不承诺用地。',due:plus(day,1),createdAt:when(2,14),kind:'meet',refs:[gross],status:'open',version:b.inquiries[0].versions[0].id},
    {id:'grid',sid:'cold',inquiry:'cold-case',org:'park-cold',owner:b.owner,title:'核对冷链项目的用电缺口',note:'和园区陈工逐项核实已留容量，再问项目方能否分期投产。',due:day,createdAt:when(2,16),kind:'verify',refs:[cold],status:'open'},
    {id:'visit',sid:'tool',inquiry:'tool-case',org:'yun',owner:b.owner,title:'约云岑精工看厂房',note:'与杨总核对设备荷载和首检要求，带上恒弦的零部件清单。',due:plus(day,3),createdAt:when(1,10),kind:'meet',refs:[machining],status:'open',version:b.inquiries[2].versions[0].id},
    {id:'past',sid:'pack',org:'huicai',owner:'顾清',title:'两家食品厂联合排单',note:'在汇彩试排，验证换版等待是否缩短。',due:plus(day,-37),createdAt:when(55),kind:'custom',refs:[prior],status:'done',outcome:{at:when(37),summary:'两批从 21 天降至 14 天。旺季插单仍难，下一步要锁定机时。',count:2,days:14}},
  ]
  b.diary=[
    {id:id(),at:when(37),sid:'pack',actor:'顾清',title:'复盘了联合排单',detail:b.actions[3].outcome!.summary,org:'huicai',refs:[prior],action:'past'},
    {id:id(),at:when(23),sid:'pack',actor:b.owner,title:'走访禾川食品',detail:'记录年外协量，尚未区分客户指定和自主采购。',org:'hechuan',refs:[gross]},
    {id:id(),at:when(10),sid:'pack',actor:b.owner,title:'两家企业都提到打样慢',detail:'泽丰米业、汀兰食品都希望一周内拿到样袋。',refs:[rice,lotus]},
    {id:id(),at:when(3),sid:'cold',actor:b.owner,title:'收到分期投产意向',detail:'长澜冷链愿意就电力缺口讨论分期。',refs:[cold],org:'frost'},
    ...b.inquiries.map(q=>({id:id(),sid:q.sid,at:q.createdAt,actor:'梦泽',title:q.versions[0].title,detail:q.versions[0].line,refs:q.versions[0].refs,inquiry:q.id})),
  ].sort((a,b)=>a.at.localeCompare(b.at))
  return b
}
