from odoo.tools.sql import SQL
from ..models.account_move import CHANNEL_SELECTION
from odoo import models,fields

class AccoutnInvoiceReport(models.Model):
    _inherit="account.invoice.report"

    channel_type=fields.Selection(CHANNEL_SELECTION,string="Sales Channel",readonly=True)
    branch_id=fields.Many2one("res.branch",string="Branch")
    psn_discount_amount=fields.Float(string="Discount (Untaxed)",readonly=True)


    def _psn_discount_amount(self):
        return SQL("""
        CASE WHEN line.product_id IS NOT NULL THEN (
          CASE WHEN line.discount > 0 AND line.discount < 100
          THEN (-line.balance) * line.discount/(100.0 - line.discount)
          ELSE 0 END
         - CASE WHEN (
              EXISTS (
                SELECT 1 
                FROM sale_order_line_invoice_rel psn_rel
                JOIN sale_order_line psn_sol ON psn_sol.id=psn_rel.order_line_id
                WHERE psn_rel.invoice_line_id = line.id
                AND psn_sol.reward_id IS NOT NULL
              ) AND psn_pt.type = 'service'
        ) OR line.product_id IN (
            SELECT sale_discount_product_id FROM res_company
            WHERE sale_discount_product_id IS NOT NULL
        ) THEN (-line.balance) ELSE 0 END
        ) * CASE COALESCE(account_currency_table.rate,0)
        WHEN 0 THEN 1.0 ELSE account_currency_table.rate END
        ELSE 0 END  
        """)


    def _select(self):
        return SQL(
            "%s, move.channel_type AS channel_type,move.branch_id AS branch_id,%s AS psn_discount_amount",
            super()._select(),
            self._psn_discount_amount(),
        )


    def _from(self):

        return SQL(
            """%s
            LEFT JOIN product_product psn_pp ON psn_pp.id = line.product_id
            LEFT JOIN product_template psn_pt ON psn_pt.id= psn_pp.product_tmpl_id
            """,super()._from()
        )