from odoo.tools.sql import SQL
from ..models.account_move import CHANNEL_SELECTION
from odoo import models,fields,api

class AccoutnInvoiceReport(models.Model):
    _inherit="account.invoice.report"

    channel_type=fields.Selection(CHANNEL_SELECTION,string="Sales Channel",readonly=True)
    branch_id=fields.Many2one("res.branch",string="Branch")

    def _select(self):
        return SQL(
            "%s, move.channel_type AS channel_type,move.branch_id AS branch_id",
            super()._select()
        )