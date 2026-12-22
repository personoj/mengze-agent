import type { Industry, Rules } from './types.ts'
export const defaultRules:Rules={occupancy:75,operating:65,localShare:50,common:2,samples:3}
export const presets:Industry[]=[
  {id:'pack',name:'食品包装',aliases:['软包装','印刷','复合膜','彩印','包装','打样','制袋','包装袋','薄膜'],line:'软包装线',unit:'吨',process:'打样',service:'共享打样',solution:'短版数码印刷',mode:'upper',about:'食品厂的包装订单能否留在本地，取决于打样速度、材料认证和批量交付。'},
  {id:'cold',name:'冷链物流',aliases:['仓储','生鲜','冷库','预冷','冷链','冻库','仓配','蔬菜'],line:'冷链分拨中心',unit:'吨',process:'入库',service:'错峰入库',solution:'预冷工位改造',mode:'upper',about:'从产地预冷到低温仓配，核对旺季周转、电力和分级入库能力。'},
  {id:'tool',name:'精密加工',aliases:['模具','机加工','精密','数控','汽配','零部件','机床','五轴','检测'],line:'五轴加工中心',unit:'件',process:'首检',service:'联合首检',solution:'测量工位改造',mode:'confirmed',about:'用首件检验、精度和设备负荷判断零部件订单能否转到本地。'},
]
