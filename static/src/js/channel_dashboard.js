 /** @odoo-module **/

import { Component, useState, onWillStart } from "@odoo/owl";
import { registry } from "@web/core/registry";
import { loadJS } from "@web/core/assets";
import { useSaleDashboardFilters, CHANNEL_LABELS } from "./sale_dashboard_filters";
import {useSaleDashboardData} from './sale_dashboard/sale_dashboard_data'
import {useDashboardCharts} from './sale_dashboard/sale_dashboard_charts'
import {CHANNEL_KEYS,RECON_METRICS,initialState} from './sale_dashboard/sale_dashboard_constants'
import {formatRecon,formatMoney,pageCount,sum} from './sale_dashboard/sale_dashboard_utils'

export class SaleChannelDashboard extends Component {
        static template = "psn_bakesome_backend_sale_reports.Dashboard";
        setup(){
            const filterApi = useSaleDashboardFilters()
            this.filters=filterApi.state
            this.onDateFieldChange = filterApi.onDateFieldChange

            this.state = useState(initialState())
            this.data=useSaleDashboardData(this.state,filterApi)
            this.charts=useDashboardCharts(this.state)
            this._loadToken =0

            onWillStart(async ()=>{
                try{
                    await loadJS("/web/static/lib/Chart/Chart.js")
                    await filterApi.ready
                    await Promise.all(
                        [this.data.loadTaxes(),
                        this.data.loadAll()]
                    )
                }catch(e){
                      console.error(e);
                      this.state.error="Failed to load the dashboard. Please try again"  
                }finally{
                    this.state.loading=false
                }
            })
        }

    formatMoney(value) {
        return formatMoney(value);
    }
   
    formatRecon(value) {
        return formatRecon(value, this.state.reconMetric);
    }

    get channelLabels() {
        return CHANNEL_LABELS;
    }


    get totalCategoryPages() {
        return pageCount(this.state.categoryRows.length);
    }

    get categoryPageLabel() {
        return `${this.state.categoryPage + 1}/${this.totalCategoryPages}`;
    }


    get reconMetricList() {
        return Object.entries(RECON_METRICS).map(([key, m]) => ({ key, label: m.label }));
    }

   get reconMetricLabel() {
        return RECON_METRICS[this.state.reconMetric].label;
    }

     get reconHasVat() {
        return RECON_METRICS[this.state.reconMetric].vat;
    }

     get reconDiffLabel() {
        return this.reconHasVat ? "Sale - VAT" : "Sale - Invoice";
    }
    
    //  get reconRows() {
    //     const m = this.state.reconMetric;
    //     const { sale, invoice,refund, vat } = this.state.recon;
    //     const hasVat = this.reconHasVat;
    //     return CHANNEL_KEYS.map((key) => {
    //         const s = sale[key]?.[m] || 0;
    //         const i = invoice[key]?.[m] || 0;
    //         const r=refund[key]?.[m] || 0;
    //         const v = hasVat ? vat[key]?.[m] || 0 : 0;

    //         return { key, label: CHANNEL_LABELS[key], sale: s, invoice: i, vat: v,refund:r, diff: s - (hasVat ? v : i) };
    //     });
    // }

    get reconRows() {
    const m = this.state.reconMetric;
    const { sale, invoice, refund, vat } = this.state.recon;
    const hasVat = this.reconHasVat;
    return CHANNEL_KEYS.map((key) => {
        const s = sale[key]?.[m] || 0;
        const i = invoice[key]?.[m] || 0;
        const r = refund[key]?.[m] || 0;
        const v = hasVat ? vat[key]?.[m] || 0 : 0;
        const real = m === "docs" ? i - r : i + r;   // refunds are negative, except doc counts
        return {
            key,
            label: CHANNEL_LABELS[key],
            sale: s,
            invoice: i,
            refund: r,
            real,
            vat: v,
            diffInvoice: s - i,
            diffReal: s - real,
            diffVat: hasVat ? s - v : 0,
        };
    });
}


    //   get reconTotals() {
    //     const rows = this.reconRows;
    //     return {
    //         sale: sum(rows, "sale"),
    //         invoice: sum(rows, "invoice"),
    //         refund:sum(rows,"refund"),
    //         vat: sum(rows, "vat"),
    //         diff: sum(rows, "diff"),
    //     };
    // }


   get reconTotals() {
    const rows = this.reconRows;
    return {
        sale: sum(rows, "sale"),
        invoice: sum(rows, "invoice"),
        refund: sum(rows, "refund"),
        real: sum(rows, "real"),
        vat: sum(rows, "vat"),
        diffInvoice: sum(rows, "diffInvoice"),
        diffReal: sum(rows, "diffReal"),
        diffVat: sum(rows, "diffVat"),
    };
}


      get taxButtonLabel() {
        const n = this.state.taxIds.length;
        return n ? `Tax Type (${n})` : "Tax Type";
    }

      onDateChange() {
        this.onDateFieldChange(() => this.refresh());
    }

       async onBranchChange(ev) {
        this.filters.branchId = ev.target.value ? parseInt(ev.target.value, 10) : false;
        await this.refresh();
    }


        async refresh() {
        const token = ++this._loadToken;
        this.state.refreshing = true;
        this.state.error = null;
        try {
            await this.data.loadAll();
            if (token !== this._loadToken) return;
            this.charts.renderAll();
        } catch (e) {
            console.error(e);
            this.state.error = "Failed to refresh the dashboard. Please try again.";
        } finally {
            if (token === this._loadToken) {
                this.state.refreshing = false;
            }
        }
    }


       async _changeMetric(stateKey, load, render, ev) {
        this.state[stateKey] = ev.target.value;
        await load();
        render();
    }

    onPieMetricChange(ev) {
        return this._changeMetric("pieMetric", this.data.loadPie, this.charts.renderPie, ev);
    }

    onBranchMetricChange(ev) {
        return this._changeMetric("branchMetric", this.data.loadBranchChart, this.charts.renderBranch, ev);
    }

    onCategoryMetricChange(ev) {
        return this._changeMetric("categoryMetric", this.data.loadCategoryChart, this.charts.renderCategory, ev);
    }

    changeCategoryPage(delta) {
        const next = this.state.categoryPage + delta;
        if (next < 0 || next >= this.totalCategoryPages) return;
        this.state.categoryPage = next;
        this.charts.renderCategory();
    }

    nextCategoryPage() {
        const next = this.state.categoryPage + 1;
        this.state.categoryPage = next < this.totalCategoryPages ? next : 0;
        this.charts.renderCategory();
    }

    onReconMetricChange(ev) {
        this.state.reconMetric = ev.target.value;
        this.charts.renderRecon();
    }

    onReconLogChange(ev) {
        this.state.reconLog = ev.target.checked;
        this.charts.renderRecon();
    }

 openTaxDialog() {
        this.state.taxDraftIds = [...this.state.taxIds];
        this.state.taxDialogOpen = true;
    }

    closeTaxDialog() {
        this.state.taxDialogOpen = false;
    }

    toggleTax(id) {
        const ids = this.state.taxDraftIds;
        this.state.taxDraftIds = ids.includes(id) ? ids.filter((i) => i !== id) : [...ids, id];
    }

    clearTaxes() {
        this.state.taxDraftIds = [];
    }

    async applyTaxes() {
        this.state.taxIds = [...this.state.taxDraftIds];
        this.state.taxDialogOpen = false;
        this.state.refreshing = true;
        try {
            await this.data.loadReconciliationSafe();
            this.charts.renderRecon();
        } finally {
            this.state.refreshing = false;
        }
    }


}

registry.category("actions").add("sale_channel_dashboard", SaleChannelDashboard);
