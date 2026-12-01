from odoo import api,fields,models
from odoo.exceptions import AccessError
import logging


_logger=logging.getLogger(__name__)


class VatReport(models.AbstractModel):
    _inherit="report.psn_vat_report_rd.report_vat"



    def _vat_extra_select(self):
        return super()._vat_extra_select() + "MAX(accm.channel_type) AS channel_type,"

    def _vat_pos_extra_select(self):
        return super()._vat_pos_extra_select()+"'pos' AS channel_type,"


    def _vat_extra_line_vals(self,row):
        vals=super()._vat_extra_line_vals(row)
        vals['channel_type']=row.get("channel_type") or ""
        return vals

    @api.model
    def get_dashboard_vat(self,date_from,date_to,branch_id=False,tax_ids=None,channel_type=False):
        if not self.env.user.has_group('sales_team.group_sale_manager'):
            raise AccessError('You are not allowed to read vat figures')
        

        date_from=fields.Date.to_date(date_from)
        date_to=fields.Date.to_date(date_to)
        company_id= self.env.company.id
        data= self._get_vat_data('sale',date_from,date_to,company_id,branch_id or False,tax_ids or None,)
        lines = data['lines']
        if channel_type:
            lines =[l for l in lines if (l['channel_type'] or 'unmatched') == channel_type] 
        by_channel={}

        for line in lines:

            channel = line['channel_type'] or 'unmatched'
            t= by_channel.setdefault(channel, {'base':0.0,'tax':0.0,'total':0.0,'count':0})
            t['base']+=line['tax_base_amount']
            t['tax']+=line['tax_amount']
            t['total']+=line['total_amount']
            t['count']+=1

        for t in by_channel.values():
            for k in ('base','tax','total'):
                t[k]=round(t[k],2)

        return {
            'by_channel':by_channel,
            'total_base':round(sum(t['base'] for t in by_channel.values()),2),
            'total_tax':round(sum(t['tax'] for t in by_channel.values()),2),
            'total_amount':round(sum(t['total'] for t in by_channel.values()),2),
            'total_count': sum(t['count'] for t in by_channel.values()),
        }
