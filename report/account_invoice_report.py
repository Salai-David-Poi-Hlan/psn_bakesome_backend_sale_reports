from odoo.tools.sql import SQL
from ..models.account_move import CHANNEL_SELECTION
from odoo import models,fields

class AccoutnInvoiceReport(models.Model):
    _inherit="account.invoice.report"

    channel_type=fields.Selection(CHANNEL_SELECTION,string="Sales Channel",readonly=True)
    psn_discount_amount=fields.Float(string="Discount (Untaxed)",readonly=True)




    def _psn_discount_amount(self):
        return SQL("""
    CASE WHEN line.product_id IS NOT NULL THEN (
        CASE WHEN line.discount > 0 AND line.discount < 100
             THEN (-line.balance) * line.discount / (100.0 - line.discount)
             ELSE 0 END
      - CASE WHEN (
            (line.psn_is_reward_line AND template.type = 'service')
            OR line.product_id IN (
                SELECT sale_discount_product_id FROM res_company
                WHERE sale_discount_product_id IS NOT NULL)
        ) THEN (-line.balance) ELSE 0 END
    ) * CASE COALESCE(account_currency_table.rate, 0)
          WHEN 0 THEN 1.0 ELSE account_currency_table.rate END
    ELSE 0 END
    """)


    def _select(self):
        return SQL(
            "%s, move.channel_type AS channel_type,%s AS psn_discount_amount",
            super()._select(),
            self._psn_discount_amount(),
        )

