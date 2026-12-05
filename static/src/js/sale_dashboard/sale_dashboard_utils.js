import { formatFloat } from "@web/core/utils/numbers";

import {CATEGORY_PAGE_SIZE,RECON_COUNT_METRICS} from './sale_dashboard_constants'


export const sum= (rows,field) =>rows.reduce((acc,r)=>acc+(r[field] || 0),0)

const monthTimestamp =(label)=>{
     const t=Date.parse(`1 ${label}`)
     return Number.isNaN(t)?0:t
}


export const byMonth=(a,b)=>monthTimestamp(a)-monthTimestamp(b)

export const metricLabel = (metric) => (metric === "product_uom_qty"? "Quantity" : "Revenue")

export const pageCount =(total)=>Math.ceil(total/CATEGORY_PAGE_SIZE) || 1

export const paginate=(rows,page) =>{
     const start =page * CATEGORY_PAGE_SIZE
     return rows.slice(start,start+CATEGORY_PAGE_SIZE)
}


export const formatMoney=(value)=>formatFloat(value,{digits:[16,2]})

export const formatRecon=(value,metric)=>
    formatFloat(value,{digits:[16,RECON_COUNT_METRICS.includes(metric)? 0 : 2]})


export const chartOptions =(extra={}) =>({
      responsive:true,
      maintainAspectRatio:false,
      ...extra,
})

export const hiddenLegend={legend:{display:false}}

export function logRpcError(prefix,e){
       console.error(`${prefix} failed`,e.data?.message);
       if (e.data){
            console.error("Server exception:",e.data.name,"\n",e.data.debug);
            
       }
       
}





