from odoo import models, fields

class AccountMoveLine(models.Model):
    _inherit = "account.move.line"

    psn_is_reward_line = fields.Boolean(
        string="Reward/Promotion Line", copy=True, default=False)