from odoo import fields, models, api


class ResConfigSettings(models.TransientModel):
    _inherit = 'res.config.settings'

    api_chatter = fields.Char(
        string="Chat API Endpoint",
        config_parameter='website_chatter.api_chatter',
    )
    call_url = fields.Char(
        string="Call Script",
        config_parameter='website_chatter.call_url',
        default='https://infrastructure-brooklyn-roof-gold.trycloudflare.com/sara-call.js',
        help='Full URL to sara-call.js (voice agent). Example: https://your-host/sara-call.js',
    )
