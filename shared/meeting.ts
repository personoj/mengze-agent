/** All planner calls are read-only. Decisions, writes and simulated calls are handled separately. */
export const agents = ['知微','衡策','观澜'] as const
export type Agent = typeof agents[number]
export type Seat = Agent | '联合会商'
export const choices = ['资料检索','更新资料','项目评估','区域联系','产业研判','规划研究','联系人','园区配套','回访准备','一般问答'] as const
export type Intent = typeof choices[number]
export const tools = ['地方档案','流空间','产业园区','订单测算','承载条件','共生研判','规划依据','产业排序','共享排产'] as const
export type Tool = typeof tools[number]
export interface Route {
  agent: Agent
  intent: Intent
  tools: Tool[]
  sid: string
  org?: string
}
export const missions = {
  知微: '产业信息助手，查找原文、核实范围、区分统计期和可信度。资料不够时只问一个最有用的问题。',
  衡策: '招商决策智能体，明确给出谈不谈、先谈谁、依据和让判断翻转的条件。区分年可转意向、已分配订单、交付和产能。尊重项目方条件。',
  观澜: '产业发展研判智能体，按地方目标、规划、企业共同反馈和回执找约束。关心本地协作和持续订单。区分存量技改、试样和批量采购。'
}

