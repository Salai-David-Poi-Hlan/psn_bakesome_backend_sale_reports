import {useRef, onMounted, onWillUnmount } from "@odoo/owl";
import {CHANNEL_LABELS} from '../sale_dashboard_filters'
import {CHANNEL_COLORS,CHANNEL_KEYS,RECON_BASES,RECON_METRICS} from './sale_dashboard_constants'
import {chartOptions,formatRecon,hiddenLegend,metricLabel,paginate} from './sale_dashboard_utils'




export function useDashboardCharts (state){
    const canvas={
        trend:useRef("trendCanvas"),
        pie:useRef("pieCanvas"),
        recon:useRef("reconCanvas"),
        branch: useRef("branchCanvas"),
        customerTrend:useRef("customerTrendCanvas"),
        gauge:useRef("gaugeCanvas"),
        category:useRef("categoryCanvas")
    }

    const charts={}
    let reconLogApplied=false


    function upsert(name,config,recreate=false){
        const el=canvas[name].el
        if (!el) return

        if(charts[name] && recreate){
            charts[name].destroy()
            charts[name]=null
        }
        if(charts[name]){
            charts[name].data.labels=config.data.labels
            charts[name].data.datasets = config.data.datasets
            charts[name].update()
        }
        else{
            charts[name] =new Chart(el,config)
        }
    }


    function renderTrend(){
        const datasets = Object.entries(state.trendSeries).map(([key, data]) => ({
                    label: CHANNEL_LABELS[key],
                    data,
                    borderColor: CHANNEL_COLORS[key],
                    backgroundColor: CHANNEL_COLORS[key],
                    tension: 0.3,
                    fill: false,
                }));
        upsert("trend",{
            type:"line",
            data:{labels:state.trendLabels,datasets},
            options:chartOptions({plugins:{legend:{position:'bottom'}}})
        })
    }


    function renderPie(){
        const colors=state.pieKeys.map((k)=>CHANNEL_COLORS[k] || "#999")
        upsert("pie",{
            type:"pie",
            data:{labels:state.pieLabels,datasets:[{data:state.pieData,backgroundColor:colors}]},
            options:chartOptions({plugins:{legend:{position:"right"}}})
        })
    }

    function renderBranch(){
        upsert("branch",{
            type:"bar",
            data:{
                labels:state.branchLabels,
                datasets:[{label:metricLabel(state.branchMetric),data:state.branchData,backgroundColor:"#00A09D"}],
            },
            options:chartOptions({plugins:hiddenLegend,scales:{y:{beginAtZero:true}}})
        })
    }


    function renderCustomerTrend(){
        upsert("customerTrend",{
            type:"line",
            data:{
                labels:state.customerTrendLabels,
                datasets:[
                    {
                        label:"Active Customers",
                        data:state.customerTrendData,
                        borderColor:"#714B67",
                        backgroundColor:"#714B67",
                        tension:0.3,
                        fill:false
                    }
                ]
            },
            options:chartOptions({plugins:hiddenLegend,scales: { y: { beginAtZero: true } }})
        })
    }

    function renderGauge(){
        const pct=state.customerActivePct
        upsert("gauge",{
            type:"doughnut",
            data:{
                labels:["Active","Remaining"],
                datasets: [{ data: [pct, 100 - pct],backgroundColor: ["#06C755", "#e9ecef"], borderWidth: 0 }]
            },
            options: chartOptions({
                circumference: 180,
                rotation: 270,
                cutout: "70%",
                plugins: { legend: { display: false }, tooltip: { enabled: false } },
            }),
        })
    }


    function renderCategory(){
    const page = paginate(state.categoryRows,state.categoryPage)
    upsert("category",{
        type:"bar",
        data: {
        labels: page.map((c) => c.name),
        datasets: [{ label:metricLabel(state.categoryMetric), data: page.map((c) => c.value), backgroundColor: "#F0AD4E" }] },
        options:chartOptions({indexAxis:"y",plugins:hiddenLegend,scales:{x:{beginAtZero:true}}})
    })
    }

    function renderRecon(){
        const {reconMetric:metric,reconLog:log}=state
        const bases= RECON_BASES.filter((b)=>!b.vatOnly || RECON_METRICS[metric].vat)
        const rawValue=(b,k)=>state.recon?.[b.key]?.[k]?.[metric] || 0
        const datasets = bases.map((b)=>({
            label: b.label,
            backgroundColor:b.color,
            minBarLength:4,
            data: CHANNEL_KEYS.map((k)=>{
                const v= rawValue(b,k)
                if (!log) return v
                const abs=Math.abs(v)

                return abs>0 ? abs: null
            }),
        }))
        const recreate=reconLogApplied!==log
        reconLogApplied=log
        upsert(
            "recon",
            {
                type:"bar",
                data:{labels:CHANNEL_KEYS.map((k)=>CHANNEL_LABELS[k]),datasets},
                options:chartOptions({
                    plugins:{
                    legend:{position:"bottom"},
                    tooltip:{
                        callbacks:{
                            label: (ctx) => {
                                const b= bases[ctx.datasetIndex]
                                const k= CHANNEL_KEYS[ctx.dataIndex]
                                const v= rawValue(b,k)
                               return `${ctx.dataset.label} : ${formatRecon(v, state.reconMetric)}`}
                        }
                    }
                    },
                scales:{
                    y:log ? {type:"logarithmic"} : {type:'linear',beginAtZero:true}
                
                }
                })
            },recreate
        )
    }

    // function renderAll(){
    //       renderTrend();
    //       renderPie();
    //       renderBranch();
    //       renderCustomerTrend();
    //       renderGauge();
    //       renderCategory();
    //       renderRecon()
    // }

    function renderAll() {
    for (const fn of [renderTrend, 
        renderPie, 
        renderBranch, 
        renderCustomerTrend,
         renderGauge, 
         renderCategory,
          renderRecon]) {
        try { fn() }
         catch (e) { console.error(fn.name, e) }
    }
}


    onMounted(renderAll)
    onWillUnmount(()=>Object.values(charts).forEach((c)=>c?.destroy()))

    return{
        renderAll,
        renderTrend,
        renderPie,
        renderBranch,
        renderCustomerTrend,
        renderGauge,
        renderCategory,
        renderRecon
    }
}