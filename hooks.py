import logging


_logger=logging.getLogger(__name__)

def backfill_reward_lines(cr):
    cr.execute("""
        UPDATE account_move_line aml
           SET psn_is_reward_line = TRUE
         WHERE NOT COALESCE(aml.psn_is_reward_line, FALSE)
           AND EXISTS (
                SELECT 1
                  FROM sale_order_line_invoice_rel rel
                  JOIN sale_order_line sol ON sol.id = rel.order_line_id
                 WHERE rel.invoice_line_id = aml.id
                   AND sol.reward_id IS NOT NULL)
    """)

    _logger.info("Updated %s invoice lines", cr.rowcount)
    cr.execute("""
        UPDATE account_move_line r
           SET psn_is_reward_line = TRUE
          FROM account_move rm
          JOIN account_move_line o ON o.move_id = rm.reversed_entry_id
         WHERE r.move_id = rm.id
           AND NOT COALESCE(r.psn_is_reward_line, FALSE)
           AND o.psn_is_reward_line
           AND o.product_id = r.product_id
           AND ABS(o.balance) = ABS(r.balance)
    """)
    _logger.info("Updated %s refund lines", cr.rowcount)


def post_init_hook(env):
    backfill_reward_lines(env.cr)