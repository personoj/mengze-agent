import type {Book} from './types.ts'

export type Goal='supply'|'opening'|'skills'
export const goals={
  supply:{label:'提升本地配套率',short:'本地配套',question:'企业的订单，哪些能在本地做？',watch:'看交付能否达标，再查本地采购和复购。'},
  opening:{label:'加快项目投产',short:'项目投产',question:'项目已经在谈，园区还缺什么？',watch:'先找阻碍开工的要素，再看实际投产。'},
  skills:{label:'补齐关键工艺',short:'技术协作',question:'本地缺哪项技术，谁能一起做？',watch:'先核检验和工艺能力，再看协作能否持续。'},
} as const
export type Target={id:string,at:string,actor:string,goal:Goal}
export function focusGoal(b:Book):Goal{return b.targets?.at(-1)?.goal??'supply'}
export type Topic='stock'|'shared'|'corridor'|'history'|'industrial'|'enterprise'
export interface Paper{
  id:string,topic:Topic,title:string,short:string,issuer:string,date:string,index:string,section:string,url:string,extent:string,
  quote:string,mark:string,lesson:string,limit:string,
}
export interface Annotated extends Paper{at:string,by:string,body:string}
export interface ReadingLog{id:string,doc:string,at:string,actor:string,used:boolean,note:string}
export const published:Paper[]=[
 {
  id:'xg-25',topic:'stock',short:'国土空间',title:'湖北省人民政府关于《孝感市国土空间总体规划（2021—2035年）》的批复',
  issuer:'湖北省人民政府',date:'2025-03-26',index:'鄂政函〔2025〕25 号',section:'第四项　提升城乡空间品质 · 省政府公报 2025 年第 9 期，第 7 页',extent:'孝感市域 · 2021—2035 年',
  url:'https://www.hubei.gov.cn/xxgk/gb/202505/W020250506385809535342.pdf#page=7',
  quote:'加大城乡存量用地挖潜力度，提高土地节约集约利用水平',mark:'存量用地挖潜',
  lesson:'先核对现有厂房和设备能承担多少，再估新增空间需求。',limit:'区域规划给出用地方向。单个地块的用途、边界和准入条件仍需另查。'
 },
 {
  id:'hb-23',topic:'shared',short:'产业发展',title:'湖北省新型工业化“十五五”规划',
  issuer:'湖北省人民政府',date:'2026-09-07',index:'鄂政发〔2026〕23 号',section:'第八部分　引导支持和服务保障企业开展“三类创新” · 第二项',extent:'湖北省 · 2026—2030 年',
  url:'https://jxt.hubei.gov.cn/bmdt/rdjj/202610/t20261003_6026908.shtml',
  quote:'发展按需生产、小单快反等新模式新业态。',mark:'小单快反',
  lesson:'把小批量订单放在一起，比较共用设备、企业技改和引进新线。',limit:'这是可调查的方向。能否试单，取决于企业的交付目标、空闲机时和资质。'
 },
 {
  id:'wh-26',topic:'corridor',short:'都市圈协作',title:'武汉都市圈“十五五”发展规划',
  issuer:'湖北省人民政府',date:'2026-09-16',index:'鄂政发〔2026〕26 号',section:'前言　主体圈范围 · 孝感部分',extent:'武汉都市圈 · 2026—2030 年',
  url:'https://www.ezhou.gov.cn/zt/zxzt/wetc/sthj2/202609/t20260930_785700.html',
  quote:'孝感市孝南区、孝昌县、云梦县、汉川市',mark:'云梦县',
  lesson:'云梦位于武汉都市圈主体圈。可从武汉和周边城市查找技术与产业伙伴。',limit:'圈内联系帮助选择走访方向。是否合作需向企业逐家确认。'
 },
 {
  id:'hb-2',topic:'industrial',short:'集约用地',title:'湖北省国土空间规划（2021—2035年）',
  issuer:'湖北省人民政府',date:'2025-01-20',index:'鄂政发〔2025〕2 号',section:'第六章 第四节　促进城镇建设用地节约集约 · 政府公报第 30 页',extent:'湖北省 · 2021—2035 年',
  url:'https://www.hubei.gov.cn/xxgk/gb/202503/W020250316334026803821.pdf#page=30',
  quote:'以严控总量、盘活存量为导向',mark:'盘活存量',
  lesson:'把现有厂房、闲置设备和项目需求放在一起核对。',limit:'优先查存量的工作顺序由本地设定。原文没有为具体项目设定准入比例。'
 },
 {
  id:'ym-base',topic:'history',short:'地方产业沿革',title:'云梦县从七大方面着力做强骨干产业促进集群发展',
  issuer:'财政部网站 · 湖北财政新闻联播',date:'2017-05-09',index:'湖北财政信息',section:'第五项　着力提升市场竞争力',extent:'云梦县 · 2017 年历史材料',
  url:'https://www.mof.gov.cn/zhengwuxinxi/xinwenlianbo/hubeicaizhengxinxilianbo/201705/t20170509_2596400.htm',
  quote:'塑料包装、机电、食品加工',mark:'塑料包装',
  lesson:'地方历史材料同时提及包装与食品加工，可追查两者之间的供需。',limit:'历史线索。不能证明当前企业结构、市场规模或供货关系。'
 },
 {
  id:'hs-public',topic:'enterprise',short:'企业披露',title:'江苏华盛锂电材料股份有限公司招股说明书（注册稿）',
  issuer:'江苏华盛锂电材料股份有限公司',date:'2022-06-09',index:'上交所披露文件',section:'祥和新能源 · 注册地及主营业务表，PDF 第 60 页',extent:'湖北华盛祥和新能源材料有限公司 · 披露时点',
  url:'https://static.sse.com.cn/stock/disclosure/announcement/c/202206/001014_20220609_G2VR.pdf#page=60',
  quote:'电子专用材料制造；电子专用材料销售；新材料技术研发',mark:'电子专用材料制造',
  lesson:'这家被投企业在云梦有历史披露。其材料业务不能直接证明食品包装供给。',limit:'仅交叉核对企业名称与历史业务。地图金额来自课题组资料，与招股书的持股和资本口径分开。'
 }
]
export const filesFor=(b:Book):Paper[]=>[...(/云梦/.test(b.area)?published:[]),...(b.papers??[])]
export const lastReview=(b:Book,id:string)=>b.readings?.findLast(x=>x.doc===id)
export const references=(b:Book)=>filesFor(b).filter(p=>{
 const review=lastReview(b,p.id)
 if(review)return review.used
 return p.topic!=='enterprise'&&p.topic!=='history'&&!b.papers?.some(k=>k.id===p.id)
})
const order:Record<Goal,Topic[]>={
 supply:['shared','stock','corridor','industrial','history','enterprise'],
 opening:['stock','industrial','corridor','shared','history','enterprise'],
 skills:['corridor','shared','stock','industrial','history','enterprise']
}
export const inOrder=(docs:Paper[],goal:Goal)=>[...docs].sort((x,y)=>order[goal].indexOf(x.topic)-order[goal].indexOf(y.topic))

/** Local, verbatim extraction. Never turn a paraphrase into an original quote. */
const topics:Record<Topic,RegExp>={
 stock:/存量用地|盘活存量|集约|闲置厂房|挖潜|闲置土地|节约用地|低效用地/,
 shared:/小单快反|中试平台|共享工厂|共享制造|共享服务|公共服务平台|检验检测|质量检测|技改|共性技术|协同创新/,
 corridor:/跨区域|都市圈|产学研|联合招商|产业协作|区域合作|跨市|科技协作|技能供给/,
 industrial:/开发边界|工业用地|空间管控|国土空间|用途管制|生态保护|永久基本农田|禁止建设|禁止新增|空间布局|限制开发|用地指标/,
 enterprise:/主营业务|经营范围|采购|产能|设备|企业/ ,
 history:/产业链|产业集群|重点产业|特色产业|发展目标|规划/,
}
const teaching:Record<Topic,string>={
 stock:'调查存量空间、闲置机时与新增需求。',shared:'核实工艺、设备与共同服务需求。',corridor:'从跨地协作关系查找伙伴。',industrial:'核对项目适用的空间、用途与准入约束。',enterprise:'核对主体、供给能力和目前的经营情况。',history:'作为背景，另查本地最新材料。'
}
export function clips(body:string){
 const pieces=body.trim().match(/[^。！\n？]+[。！？]?/gu)??[]
 return pieces.map(line=>{
   const quote=line.trim()
   const topic=(Object.keys(topics) as Topic[]).find(k=>topics[k].test(quote))??'history'
   const matched=quote.match(topics[topic])
   const center=matched?.index??0
   const first=Math.max(0,center-74)
   return {quote:quote.slice(first,first+185),topic,mark:matched?.[0]??'',lesson:teaching[topic]}
 }).filter(x=>x.quote.length>2).sort((a,b)=>Number(!!b.mark)-Number(!!a.mark)).slice(0,12)
}
