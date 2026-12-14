# controllers/main.py
from odoo import http
from odoo.http import request


class ChatConfig(http.Controller):

    @http.route('/web/chat/config', type='json', auth='public')
    def get_chat_config(self):
        ICP = request.env['ir.config_parameter'].sudo()
        return {
            'api_url': ICP.get_param('website_chatter.api_chatter', default=''),
            'call_url': ICP.get_param('website_chatter.call_url', default=''),
        }
