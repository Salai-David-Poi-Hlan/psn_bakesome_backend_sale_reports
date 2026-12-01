from odoo import api,fields,models
from odoo.exceptions import AccessError



class VatReport(models.AbstractModel):
    _inherit="report.psn_vat_report_rd.report_vat"


    @api.model
    def get_dashboard_vat(self,date_from,date_to,branch_id=False):
        if not self.env.user.has_group('sales_team.group_sale_manager'):
            raise AccessError('You are not allowed to read vat figures')
        

        date_from=fields.Date.to_date(date_from)
        date_to=fields.Date.to_date(date_to)
        company_id= self.env.company.id
        data= self._get_vat_data('sale',date_from,date_to,company_id,branch_id or False)
        names ={l['doc_ref'] for l in data['lines'] if l['doc_ref']}
        moves = self.env['account.move'].search_read(
            [('name','in',list(names)),('company_id','=',company_id)],
            ['name','channel_type']
        )

        channel_by_name = {m['name']: m['channel_type'] for m in moves}
        by_channel={}

        for line in data['lines']:
            ref=line['doc_ref']
            if ref in channel_by_name:
                channel = channel_by_name[ref] or 'backend'
            else:
                channel= 'pos'
            t= by_channel.setdefault(channel, {'base':0.0,'tax':0.0,'total':0.0,'count':0})
            t['base']+=line['tax_base_amount']
            t['tax']+=line['tax_amount']
            t['total']+=line['total_amount']
            t['count']+=1
        

        return {
            'by_channel':by_channel,
            'total_base':data['total_base'],
            'total_tax':data['total_tax'],
            'total_amount':data['total_amount'],
            'total_count': data['total_count']
        }
