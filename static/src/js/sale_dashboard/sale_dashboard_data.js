import {useService} from '@web/core/utils/hooks'
import {CHANNEL_LABELS} from '../sale_dashboard_filters'
import {CHANNEL_KEYS,INVOICE_MODEL,SALE_MODEL,VAT_MODEL} from './sale_dashboard_constants'
import {byMonth,logRpcError,pageCount,sum} from './sale_dashboard_utils'



export function useSaleDashboardData(state,filtersApi){
    const orm= useService("orm")
    const {state:filters,buildDomain,buildGoodsDomain,buildInvoiceDomain}=filtersApi

    const group = (model,domain,aggregates,groupby) =>
        orm.readGroup(model,domain,aggregates,groupby,{lazy:false})


    const metricDomain =(metric) =>(metric === "product_uom_qty"?buildGoodsDomain() : buildDomain())

    async function readMetricGroup(metric,groupby){
        const rows=await group(SALE_MODEL,metricDomain(metric),[`${metric}:sum`],[groupby]);
        return rows.filter((r)=>r[groupby]).map((r)=>({group:r[groupby],value:r[metric] || 0}))
    }



    async function loadChannelData(){
         const domain=buildDomain()
         const [money,goods,orders] = await Promise.all([
            group(SALE_MODEL,domain,["price_subtotal:sum","price_total:sum","psn_discount_amount:sum"],["channel_type"]),
            group(SALE_MODEL,buildGoodsDomain(),["product_uom_qty:sum"],["channel_type"]),
         // POS refund bills only carry negative quantities, so they drop out here.
            group(SALE_MODEL,[...domain,["product_uom_qty",">",0]],["order_reference:count_distinct"],["channel_type"]),
         ])
         const indexBy=(rows,field)=>Object.fromEntries(rows.map((r)=>[r.channel_type,r[field] || 0]))
         const qtyByChannel=indexBy(goods,"product_uom_qty")
         const ordersByChannel = indexBy(orders,"order_reference")

         const rows=money
         .filter((r)=>r.channel_type)
         .map((r)=>{
            const net=r.price_subtotal || 0;
            const discount=r.psn_discount_amount || 0;
              return{
                 key:r.channel_type,
                 label:CHANNEL_LABELS[r.channel_type] || r.channel_type,
                 gross:net+discount,
                 discount,
                 net,
                 netIncl:r.price_total || 0,
                 qty:qtyByChannel[r.channel_type] || 0,
                 orders:ordersByChannel[r.channel_type] || 0
              }
         })
         state.channelRows=rows
         const totals={
            gross:sum(rows,"gross"),
            discount:sum(rows,"discount"),
            net:sum(rows,"net"),
            netIncl:sum(rows,"netIncl"),
            qty:sum(rows,"qty"),
            orders:sum(rows,"orders")
         }

         state.kpis={...totals,avgOrder:totals.orders ? totals.net/totals.orders:0}
    }

    async function loadTrend(){
         const result=await group(SALE_MODEL,buildDomain(),["price_subtotal:sum"],["channel_type","date:month"])

         const values=Object.fromEntries(CHANNEL_KEYS.map((r)=>[r,{}]))
         const months=new Set()
         for(const row of result){
            const month=row["date:month"]

            const channel = row.channel_type
            if(!month || !values[channel]) continue
            months.add(month)
            values[channel][month]=(values[channel][month] || 0) + (row.price_subtotal || 0)
         }

         const labels =[...months].sort(byMonth)
         state.trendLabels=labels
         state.trendSeries=Object.fromEntries(CHANNEL_KEYS.map((ch)=>[ch,labels.map((m)=>values[ch][m] || 0)]))
    }


    async function loadPie(){

         const rows=await readMetricGroup(state.pieMetric,"channel_type")
         state.pieKeys= rows.map((r)=>r.group)
         state.pieLabels=rows.map((r)=>CHANNEL_LABELS[r.group] || r.group)
         state.pieData=rows.map((r)=>r.value)
    }

    async function loadBranchChart(){
         const rows=await readMetricGroup(state.branchMetric,"branch_id")
         state.branchLabels=rows.map((r)=>r.group[1])
         state.branchData=rows.map((r)=>r.value)
    }

     async function loadCategoryChart(){
         const rows=await readMetricGroup(state.categoryMetric,"categ_id")
         state.categoryRows=rows.map((r)=>({name:r.group[1],value:r.value})).sort((a,b)=>b.value - a.value)
         if (state.categoryPage >= pageCount(state.categoryRows.length)){
            state.categoryPage = 0
         }
     }

     async function loadCustomerTrend(){
         const result=await group(SALE_MODEL,buildDomain(),["partner_id:count_distinct"],["date:month"])
         const rows = result.filter((r)=>r["date:month"]).sort((a,b)=>byMonth(a["date:month"],b["date:month"]))
         state.customerTrendLabels= rows.map((r)=>r["date:month"])
         state.customerTrendData=rows.map((r)=>r.partner_id || 0)
    }


    async function loadCustomerGauge(){
        const [activeResult,totalCustomers] =await Promise.all([
            orm.readGroup(SALE_MODEL,buildDomain(),["partner_id:count_distinct"],[]),
            orm.searchCount("res.partner",[["customer_rank",">",0]])
        ])

        const active = activeResult[0]?.partner_id || 0

        state.customerActivePct = totalCustomers ? Math.round((active/totalCustomers)*100) :0

    }


    async function loadReconciliation(){
      const taxIds=[...state.taxIds]
     const taxDomain = taxIds.length
                       ? [["move_id.invoice_line_ids.tax_ids","in",taxIds]] : []
    const invDomain = [...buildInvoiceDomain(),...taxDomain,["move_type","=","out_invoice"]]
    const creditNoteDomain = [...buildInvoiceDomain(),...taxDomain,["move_type","=","out_refund"]]
    const goodsDomain=[...invDomain,["product_id.type","!=","service"]]
    const refundGoodsDomain=[...creditNoteDomain,["product_id.type","!=","service"]]
    const [money,qty,docs,vatRes,refundMoney,refundQty,refundDocs] = await Promise.all([
        group(INVOICE_MODEL,invDomain,["price_subtotal:sum","price_total:sum","psn_discount_amount:sum"],["channel_type"]),
        group(INVOICE_MODEL,goodsDomain,["quantity:sum"],["channel_type"]),
        group(INVOICE_MODEL,invDomain,["move_id:count_distinct"],["channel_type"]),
        orm.call(
            VAT_MODEL,
            "get_dashboard_vat",
            [filters.dateFrom,filters.dateTo,filters.branchId || false],
            {tax_ids:taxIds,channel_type:filters.channel_type || false}
        ),
        group(INVOICE_MODEL,creditNoteDomain,["price_subtotal:sum","price_total:sum","psn_discount_amount:sum"],["channel_type"]),
        group(INVOICE_MODEL,refundGoodsDomain,["quantity:sum"],["channel_type"]),
        group(INVOICE_MODEL,creditNoteDomain,["move_id:count_distinct"],["channel_type"]),
    ])
    
    const sale = Object.fromEntries(
        state.channelRows.map((r)=>[
            r.key,
            {net:r.net,netIncl:r.netIncl,gross:r.gross,
                discount:r.discount,qty:r.qty,docs:r.orders
            }
        ])
    )
    const invoice={}
        for (const r of money){
            if(!r.channel_type) continue
            const net=r.price_subtotal || 0
            const disc=r.psn_discount_amount || 0
            invoice[r.channel_type] = {net,netIncl:r.price_total || 0,gross: net + disc,discount:disc}
        }

        for (const r of qty){
            if(r.channel_type) (invoice[r.channel_type] ??={}).qty = r.quantity || 0
        }

        for (const r of docs){
            if (r.channel_type)(invoice[r.channel_type] ??={}).docs = r.move_id || 0
        }

        const refund={}
        for (const r of refundMoney){
            if(!r.channel_type) continue
            const net=r.price_subtotal || 0
            const disc=r.psn_discount_amount || 0
            refund[r.channel_type] = {net,netIncl:r.price_total || 0,gross: net + disc,discount:disc}
        }

        for (const r of refundQty){
            if(r.channel_type) (refund[r.channel_type] ??={}).qty = r.quantity || 0
        }

        for (const r of refundDocs){
            if (r.channel_type)(refund[r.channel_type] ??={}).docs = r.move_id || 0
        }

        const vat= Object.fromEntries(
            Object.entries(vatRes?.by_channel || {}).map(([ch,v]) => [ch,{net:v.base,netIncl:v.total,docs:v.count}])
        )

        state.recon={sale,invoice,refund,vat}
    }

    async function loadReconciliationSafe(){
        state.reconError= null
        try{
            await loadReconciliation()
        }catch(e){
            logRpcError("Reconciliation ",e)
            state.reconError="Failed to load the reconciliation."
        }
    }

    // async function loadChannelAndRecon(){
    //     await loadChannelData()
    //     await loadReconciliationSafe()
    // }


    async function loadTaxes(){
        try{
            state.taxes = await orm.searchRead(
        "account.tax",
        [
            ["type_tax_use", "=", "sale"],
        ],
        ["id", "name", "amount", "amount_type"],
        { order: "name" }
        );

        }catch(e){
            logRpcError("Loading taxes",e)
        }
    }

    // async function loadAll(){
    //       await Promise.all([
            
    //         loadChannelAndRecon(),
    //         loadTrend(),
    //         loadPie(),
    //         loadBranchChart(),
    //         loadCustomerTrend(),
    //         loadCustomerGauge(),
    //         loadCategoryChart() 
    //       ])
    // }

    async function loadAll() {
    const results = await Promise.allSettled([
        (async () => { await loadChannelData(); await loadReconciliationSafe() })(),
        loadTrend(),
        loadPie(),
        loadBranchChart(),
        loadCustomerTrend(),
        loadCustomerGauge(),
        loadCategoryChart(),
    ])
    for (const r of results) {
        if (r.status === "rejected") logRpcError("Dashboard load", r.reason)
    }
}


    return {
        loadAll,
        loadTaxes,
        loadPie,
        loadBranchChart,
        loadCategoryChart,
        loadReconciliationSafe
    }


}