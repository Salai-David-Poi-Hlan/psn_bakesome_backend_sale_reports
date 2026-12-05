from odoo.addons.psn_bakesome_backend_sale_reports.hooks import backfill_reward_lines


def migrate(cr, version):
    backfill_reward_lines(cr)