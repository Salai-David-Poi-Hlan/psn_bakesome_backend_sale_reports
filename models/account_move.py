from odoo import models,fields,api


CHANNEL_SELECTION = [
    ('backend','Backend Sale'),
    ('website','Website'),
    ('pos','POS'),
    ('line_oa','Line OA'),
    ('shopee','Shopee'),
]




class AccountMove(models.Model):
    _inherit="account.move"

    channel_type=fields.Selection(CHANNEL_SELECTION,
       compute='_compute_channel_type',
       store=True,index=True
    )


    @api.depends(
        'move_type',
        'pos_order_ids',
        'reversed_entry_id.channel_type',
        'invoice_line_ids.sale_line_ids.order_id.is_shopee_order',
        'invoice_line_ids.sale_line_ids.order_id.is_line_oa_order',
        'invoice_line_ids.sale_line_ids.order_id.website_id'
    )
    def _compute_channel_type(self):
        for move in self:

            move.channel_type= move._get_channel_type()

    
    def _get_channel_type(self):
        self.ensure_one()
        if self.move_type not in ('out_invoice','out_refund'):
            return False
        if self.pos_order_ids:
            return 'pos'

        order = self.invoice_line_ids.sale_line_ids.order_id[:1]
        if order:
            if order.is_line_oa_order:
                return 'line_oa'
            if order.is_shopee_order:
                return 'shopee'
            if order.website_id:
                return 'website'
            return 'backend'
        if self.reversed_entry_id:
                return self.reversed_entry_id.channel_type or 'backend'

        return 'backend'
