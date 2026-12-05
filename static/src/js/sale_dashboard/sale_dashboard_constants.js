import {CHANNEL_LABELS} from '../sale_dashboard_filters'


export const SALE_MODEL="sale.report"
export const INVOICE_MODEL= "account.invoice.report"
export const VAT_MODEL = "report.psn_vat_report_rd.report_vat"


export const CATEGORY_PAGE_SIZE =10;

export const CHANNEL_KEYS = Object.keys(CHANNEL_LABELS)


export const CHANNEL_COLORS = {
    backend: "#714B67",
    website: "#00A09D",
    pos: "#F0AD4E",
    line_oa: "#06C755",
    shopee: "#FF5722"
};

export const RECON_METRICS ={
      net: {label: "Net (untaxed)",vat:true},
      netIncl: {label:"Net incl. VAT",vat:true},
      gross: {label: "Gross (before discount)",vat:false},
      discount: {label: "Discount",vat:false},
      qty:{label:"Quantity (goods)",vat:false},
      docs: {label:"#Documents",vat:true}
}


export const RECON_COUNT_METRICS =["qty","docs"]

export const RECON_BASES =[
   {key:"sale",label:"Sale (Order date)",color:"#4E79A7"},
   {key:"invoice",label:"Invoice (Invoice date)",color:"#F28E2B"},
    {key:"refund",label:"Refund (Invoice date)",color:"#ff0000"},
   {key:"vat",label:"VAT Report (Tax Invoice date)",color:"#59A14F"},
]
export function initialState(){
       return {
            pieMetric: "price_subtotal",
            branchMetric: "price_subtotal",
            categoryMetric: "price_subtotal",
            loading: true,
            refreshing: false,
            error: null,
            kpis: { gross: 0, discount: 0, net: 0, netIncl: 0, qty: 0, orders: 0, avgOrder: 0 },
            channelRows: [],
            trendLabels: [],
            trendSeries: {},
            pieLabels: [],
            pieKeys: [],
            pieData: [],
            branchLabels: [],
            branchData: [],
            customerTrendLabels: [],
            customerTrendData: [],
            customerActivePct: 0,
            categoryPage: 0,
            categoryRows: [],
            recon:{sale:{},invoice:{},refund:{},vat:{}},
            reconMetric:"net",
            reconLog:false,
            reconError:null,
            taxes:[],
            taxIds:[],
            taxDraftIds:[],
            taxDialogOpen:false 
       }
}



