import type { Book, StudyInputs } from './types.ts'
import { num } from './format.ts'

export type Archetype='共生型'|'依附型'|'过流型'|'衰退型'|'待定'
export const initialFocus:Record<Archetype,string>={
  '共生型':'先查升级需求和园区容量',
  '依附型':'先查本地配套与技能供给',
  '过流型':'先查投产与企业流失',
  '衰退型':'先查存量企业和闲置空间',
  '待定':'先补县域分型所需数据',
}
export const studyNotes:Record<Archetype,{question:string,alternative:string,watch:string,change:string,actor:string}> = {
  '共生型':{question:'新增产能先卡在哪一项？扩产企业附近有闲置厂房或可共用的检测设备吗？',alternative:'单位产出上升也可能来自少数大企业。要看更多企业能否从配套中受益。',watch:'扩产投产率、存续率、闲置面积、专业服务使用量',change:'若连续触及容量上限或企业留存走低，回查配套和项目流失。',actor:'园区运营与要素保障部门'},
  '依附型':{question:'订单为什么交给外地？是客户指定、技术不匹配，还是小单排不上？',alternative:'新厂尚在爬坡也会拉低单位产出。应另查新老企业的投产阶段和本地采购。',watch:'本地采购占比、技能留用、单位企业产出与配套企业存续',change:'采购占比与单位产出连续改善，再巩固做法。若企业数和人口净流都转负，重查存量收缩。',actor:'工信部门与园区运营方'},
  '过流型':{question:'已签项目在哪一步停了？流入的人和资金有没有变成投产、扩产和稳定岗位？',alternative:'人口流入可能来自通勤与居住，老企业退出也可能抵消新项目。先拆开核对。',watch:'开工、投产、达产、节点逾期与企业退出外迁',change:'转化持续偏低或退出加速，转查存量风险。企业净增转正后再核实产出。',actor:'园区管理机构与项目专班'},
  '衰退型':{question:'老企业里还有谁手上有订单？哪些闲置厂房能低成本重新投入生产？',alternative:'统计口径变化或企业跨区迁移也会减少本地计数。先核企业名录和资产现状。',watch:'存量企业存续、厂房再利用面积、服务成本与补贴占比',change:'盘活无改善且补贴依赖上升就收缩整合。流入恢复时复核能否留下。',actor:'县级统筹部门与园区资产负责人'},
  '待定':{question:'能否补齐可比的县域统计和原始出处？',alternative:'缺数不代表产业衰退，有效的企业走访仍可用于具体问题。',watch:'补齐同口径年度数据',change:'拿到必要数据后重新分型。',actor:'统计联络员'},
}
export const missingStudy:StudyInputs={firstYear:2015,lastYear:2021,firmStart:null,firmEnd:null,gdpStart:null,gdpEnd:null,flowStart:2020,flowEnd:2025,flowMean:null,source:''}
// Fictional teaching examples. No measured county values are reproduced here.
export const demoStudies: Array<{area:string,data:StudyInputs}> = [
  {area:'云梦县',data:{...missingStudy,firmStart:80,firmEnd:100,gdpStart:160,gdpEnd:180,flowMean:32,source:'云梦县演练档案 · 虚构县域样本'}},
  {area:'青汀县',data:{...missingStudy,firmStart:90,firmEnd:108,gdpStart:135,gdpEnd:194.4,flowMean:56,source:'虚构对照样本 · 青汀县'}},
  {area:'澄浦县',data:{...missingStudy,firmStart:112,firmEnd:100,gdpStart:180,gdpEnd:195,flowMean:68,source:'虚构对照样本 · 澄浦县'}},
  {area:'石溪县',data:{...missingStudy,firmStart:94,firmEnd:83,gdpStart:180,gdpEnd:154,flowMean:-72,source:'虚构对照样本 · 石溪县'}}
]
export const metricSign=(n:number|null,pt=2)=>n==null?'缺数据':n!==0&&Math.abs(n)<.5*10**(-pt)?(n>0?'略高于 0%':'略低于 0%'):(n>0?'+':'')+num(n,pt)+'%'
// Research report §7.1 equation (7-3). The county is the unit of analysis.
// Operational thresholds and sectoral surveys never enter this function.
export function classify(s:StudyInputs|undefined){
  const d=s??missingStudy
  const {firmStart:k0,firmEnd:k1,gdpStart:y0,gdpEnd:y1,flowMean:f}=d
  const years=d.lastYear-d.firstYear
  let kind:Archetype='待定'
  let growth:number|null=null,capacity:number|null=null
  let factor:'stock'|'ability'|'flow'='stock'
  let short='缺可比的规上企业数'
  if(years>0&&k0!=null&&k1!=null&&k0>0&&k1>0){
    growth=100*Math.log(k1/k0)/years
    if(k1>k0){
      factor='ability'
      if(y0!=null&&y1!=null&&y0>0&&y1>0){
        const now=y1*k0,then=y0*k1
        // A draggable boundary may be a repeating decimal. Treat only the
        // roundoff of the two multiplications as equality. Never round a rate
        // for classification, even when it displays as a very small change.
        const tied=Math.abs(now-then)<=Number.EPSILON*3*Math.max(now,then)
        capacity=tied?0:100*Math.log(now/then)/years
        kind=!tied&&now>then?'共生型':'依附型'
        short=kind==='共生型'?'企业数和单位企业产出同步增长':capacity===0?'企业数增长，单位企业产出持平':'企业数增长，单位企业产出下降'
      }else short='企业数增长，缺同口径地区生产总值'
    }else{
      factor='flow'
      if(f!=null&&Number.isFinite(f)&&d.flowEnd>=d.flowStart){
        kind=f>0?'过流型':'衰退型'
        short='企业数未增长，人口净流'+(f>0?'为正':f===0?'持平':'为负')
      }else short='企业数未增长，缺人口净流均值'
    }
  }
  return {data:d,kind,short,factor,growth,capacity,focus:initialFocus[kind],notes:studyNotes[kind]}
}
export const county=(b:Book)=>classify(b.studies?.at(-1))
