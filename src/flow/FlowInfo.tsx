import {FileText,MapPinned} from 'lucide-react'
import {series, areaLabel, routeLine, reading, type Link} from '../../shared/flows.ts'
import {useDesk} from '../store.tsx'
import {Sheet,Button} from '../ui.tsx'
import {Type} from '../Type.tsx'
import './source.css'
export function FlowInfo({link:r}:{link?:Link}){
  const {b,show}=useDesk()
  return <Sheet width="normal" title={r?routeLine(r):'流空间资料'} sub={r?series[r.kind].period+'　·　'+series[r.kind].basis:'2025 年　·　课题组业务资料'} className="flow-info">
    {r&&<section className="od-source">
      <span><Type>{areaLabel[r.scope]}{r.scope==='network'?' · 全国选取':r.scope==='xiaogan'?' · 市级参照':' · 县级记录'}</Type></span>
      <h2><Type>{reading(r)}</Type></h2>
      {r.note&&<p><Type>{r.note.replace(' → ','　投资于　')}</Type></p>}
      <p><Type>{series[r.kind].intro}</Type></p>
      {/云梦/.test(b.area)&&r.note.includes('华盛祥和')&&<Button size="sm" kind="border" onClick={()=>show({type:'literature',id:'hs-public'})}>核对被投企业披露</Button>}
      <div className="od-id"><Type>{r.scope==='network'?'flows-national.geojson':'flows-local.geojson'}　原第 {Number(r.id.slice(1))+1} 条　·　原序位 {r.rank}</Type></div>
    </section>}
    <h3><Type>三类联系，各有范围</Type></h3>
    <p><Type>课题组提供的选取记录，未作独立审计。各表单看，缺项表示没有收录。连线越亮、越粗，表示同层联系越强。移动的光点指向终点。</Type></p>
    <table className="od-provenance"><thead><tr>{['记录范围','人口流','资本流','技术流'].map(x=><th key={x}><Type>{x}</Type></th>)}</tr></thead>
      <tbody>{[['云梦县','无县级观测','10','5'],['孝感市','533','44','23'],['全国选取','1,249','672','924']].map(row=><tr key={row[0]}>{row.map(x=><td key={x}><Type>{x}</Type></td>)}</tr>)}</tbody>
    </table>
    {Object.entries(series).filter(([k])=>r?.kind!==k).map(([k,s])=><div className="od-source-row" key={k}><h4><Type>{s.period} · {s.basis}</Type></h4><p><Type>{s.intro}</Type></p></div>)}
    <div className="od-source-row"><h4><Type>与县域共生研究分开计算</Type></h4><p><Type>共生分型用相应统计期的企业数、地区生产总值或人口净流均值。这里的城市迁徙指数和选取的联系不参与分型。</Type></p></div>
    <div className="od-source-row"><h4><MapPinned size={18}/><Type>地形与位置</Type></h4>
      <p><Type>起终点沿用资料坐标，弧线表示联系。城市灯点为示意符号。参考底图用于会商，不能作勘界或用地凭证。</Type></p>
      <p>Mapzen Terrain Tiles · USGS · NOAA · Natural Earth · DataV</p>
      <p>© ESA WorldCover project 2021 / Contains modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium.</p>
      <a href="/flow/地理资料.txt" target="_blank" rel="noreferrer"><FileText size={16}/><Type>地理数据来源与署名</Type></a>
    </div>
  </Sheet>
}
