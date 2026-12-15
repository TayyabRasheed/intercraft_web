(function () {
    if (window._intercraftChatInit) return;
    window._intercraftChatInit = true;

    setTimeout(function () {
        var panel        = document.getElementById('chatSidePanel');
        var fab          = document.getElementById('chatFabBtn');
        if (!panel || !fab) return;

        var overlay      = document.getElementById('chatOverlay');
        var closeBtn     = document.getElementById('chatCloseBtn');
        var clearBtn     = document.getElementById('chatClearBtn');
        var resizeBtn    = document.getElementById('chatResizeBtn');
        var sendBtn      = document.getElementById('chat-send-btn');
        var input        = document.getElementById('chat-input');
        var badge        = document.getElementById('chatBadge');
        var iconExpand   = document.getElementById('resizeIconExpand');
        var iconCollapse = document.getElementById('resizeIconCollapse');
        var msgBox       = document.getElementById('chat-messages');
        var chatScroll   = document.getElementById('chatScroll');

        function scrollChat(node) {
            var el = chatScroll || msgBox;
            if (!el) return;
            // Double rAF so layout (markdown / chips) is measured before scrolling
            requestAnimationFrame(function () {
                requestAnimationFrame(function () {
                    if (node && typeof node.scrollIntoView === 'function') {
                        node.scrollIntoView({ block: 'end', behavior: 'auto' });
                    }
                    el.scrollTop = el.scrollHeight;
                });
            });
        }

        var viewFront    = document.getElementById('chatViewFront');
        var viewCall     = document.getElementById('chatViewCall');
        var viewChat     = document.getElementById('chatViewChat');
        var btnStartCall = document.getElementById('btnStartCall');
        var btnStartChat = document.getElementById('btnStartChat');
        var chatTopicGrid = document.getElementById('chatTopicGrid');
        var btnEndCall   = document.getElementById('btnEndCall');
        var btnEndAndChat = document.getElementById('btnEndAndChat');
        var btnCallMute  = document.getElementById('btnCallMute');
        var btnChatStartCall = document.getElementById('btnChatStartCall');
        var callTimerEl  = document.getElementById('callTimer');
        var callStatusEl = document.getElementById('callStatus');
        var micNoteEl    = document.getElementById('micNote');
        var callOrb      = document.getElementById('callOrb');
        var muteLabel    = document.getElementById('muteLabel');
        var frontInput   = document.getElementById('front-chat-input');
        var frontSend    = document.getElementById('front-chat-send');
        var frontComposer = document.getElementById('frontComposer');
        var frontGreeting = document.getElementById('frontGreeting');
        var chatComposer = document.getElementById('chatComposer');
        var saraBtn      = document.getElementById('saraCallBtn');

        function updateFrontGreeting() {
            if (!frontGreeting) return;
            var hour = new Date().getHours();
            var text;
            if (hour >= 5 && hour < 12) text = 'Good morning';
            else if (hour >= 12 && hour < 17) text = 'Good afternoon';
            else text = 'Good evening';
            frontGreeting.textContent = text;
        }

        var chatApiUrl   = null;
        var callUrl      = null;
        var callPopup    = null;
        var isExpanded   = false;
        var currentView  = 'front';
        var callSeconds  = 0;
        var callTimerId  = null;
        var isMuted      = false;
        var micState     = '';
        var STORAGE_KEY  = 'intercraft_chat_state';

        var BOT_AVATAR  = '<img src="/website_chatter/static/src/images/chatbot.png" alt="bot" style="width:42px;height:39px;object-fit:contain;"/>';
        var USER_AVATAR = '<svg class="ic-user-icon" xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24"><path fill="#ffffff" d="M12 12c2.7 0 4.8-2.1 4.8-4.8S14.7 2.4 12 2.4 7.2 4.5 7.2 7.2 9.3 12 12 12zm0 2.4c-3.2 0-9.6 1.6-9.6 4.8v2.4h19.2v-2.4c0-3.2-6.4-4.8-9.6-4.8z"/></svg>';

        function loadState()   { try { var r = localStorage.getItem(STORAGE_KEY); if (r) return JSON.parse(r); } catch (_) {} return { thread_id: null, messages: [], summary: null }; }
        function saveState(s)  { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(s)); } catch (_) {} }
        function clearStorage(){ try { localStorage.removeItem(STORAGE_KEY); } catch (_) {} }
        function clearState()  { return { thread_id: null, messages: [], summary: null }; }

        var chatState = loadState();

        panel.style.display = 'none';
        if (overlay) overlay.style.display = 'none';

        function isCallScriptUrl(url) {
            return !!(url && /\.js(\?|#|$)/i.test(url));
        }

        function loadSaraCallScript(url) {
            if (!url || !isCallScriptUrl(url)) return;
            if (document.querySelector('script[data-sara-call-src]')) return;
            var s = document.createElement('script');
            s.src = url;
            s.defer = true;
            s.setAttribute('data-sara-call-src', url);
            s.onerror = function () {
                console.error('[Intercraft Chat] Failed to load call script:', url);
            };
            document.body.appendChild(s);
        }

        function openCallPage(url) {
            if (!url) return;
            try {
                if (callPopup && !callPopup.closed) callPopup.focus();
                else callPopup = window.open(url, 'intercraft_voice_call', 'width=420,height=780,noopener');
            } catch (e) {
                console.error('[Intercraft Chat] Could not open call URL:', e);
            }
        }

        function closeCallPage() {
            try {
                if (callPopup && !callPopup.closed) callPopup.close();
            } catch (_) {}
            callPopup = null;
        }

        fetch('/web/chat/config', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ jsonrpc: '2.0', method: 'call', params: {} })
        }).then(r => r.json()).then(d => {
            var cfg = (d && d.result) || {};
            chatApiUrl = cfg.api_url;
            callUrl = cfg.call_url || '';
            loadSaraCallScript(callUrl);
        });

        function applySize() {
            var vw = window.innerWidth, vh = window.innerHeight, mobile = vw <= 480;
            var baseW = isExpanded ? 650 : 390;
            var baseH = isExpanded ? 720 : 610;
            var s = mobile ? { w: vw, h: vh } : {
                w: Math.min(baseW, vw - 48),
                h: Math.min(baseH, Math.round(vh * (isExpanded ? 0.90 : 0.82)))
            };
            panel.style.width = s.w + 'px';
            panel.style.height = s.h + 'px';
            panel.style.right = mobile ? '0px' : '24px';
            panel.style.bottom = mobile ? '0px' : '90px';
            panel.style.borderRadius = mobile ? '0px' : '20px';
            panel.classList.toggle('expanded', isExpanded && !mobile);
        }
        window.addEventListener('resize', function () { if (panel.style.display === 'flex') applySize(); });

        function formatTimer(sec) {
            return String(Math.floor(sec / 60)).padStart(2, '0') + ':' + String(sec % 60).padStart(2, '0');
        }

        function saraLabel() {
            return ((saraBtn && saraBtn.textContent) || '').trim();
        }

        function isSaraBusy() {
            var t = saraLabel();
            return t === 'End Call' || t === 'Ending…' || t === 'Connecting…';
        }

        function saraStatusText() {
            if (!saraBtn) return '';
            var next = saraBtn.nextElementSibling;
            if (next && next.getAttribute('role') === 'status') return (next.textContent || '').trim();
            return '';
        }

        function triggerSaraStart() {
            if (!saraBtn || isSaraBusy()) return;
            saraBtn.click();
        }

        function triggerSaraEnd() {
            if (!saraBtn) return;
            var t = saraLabel();
            if (t === 'End Call' || t === 'Connecting…' || t === 'Ending…') {
                if (!saraBtn.disabled || t === 'End Call') saraBtn.click();
            }
        }

        function updateCallUI() {
            var label = saraLabel();
            var saraMsg = saraStatusText();

            if (label === 'Connecting…') micState = 'pending';
            else if (label === 'End Call') micState = 'active';
            else if (saraMsg) micState = 'error';
            else if (currentView === 'call') micState = micState || 'pending';

            if (callOrb) callOrb.dataset.state = isMuted ? 'muted' : (micState === 'active' ? 'active' : 'pending');

            if (callStatusEl) {
                if (isMuted) callStatusEl.textContent = 'Microphone muted';
                else if (label === 'Connecting…') callStatusEl.textContent = 'Connecting to agent…';
                else if (label === 'End Call') callStatusEl.textContent = 'Connected with AI agent';
                else if (label === 'Ending…') callStatusEl.textContent = 'Ending call…';
                else if (saraMsg) callStatusEl.textContent = saraMsg;
                else callStatusEl.textContent = 'Starting voice session…';
            }

            if (micNoteEl) {
                micNoteEl.textContent = saraMsg
                    || (micState === 'active'
                        ? 'Audio is handled by the agent.'
                        : 'Microphone permission may be requested.');
            }

            if (btnCallMute) {
                btnCallMute.setAttribute('aria-pressed', String(isMuted));
                btnCallMute.classList.toggle('muted', isMuted);
                btnCallMute.setAttribute('aria-label', isMuted ? 'Unmute microphone' : 'Mute microphone');
            }
            if (muteLabel) muteLabel.textContent = isMuted ? 'Unmute' : 'Mute';
        }

        function stopCallTimer() {
            if (callTimerId) {
                clearInterval(callTimerId);
                callTimerId = null;
            }
            callSeconds = 0;
            isMuted = false;
            micState = '';
            if (callTimerEl) callTimerEl.textContent = '00:00';
            if (btnCallMute) btnCallMute.classList.remove('muted');
        }

        function startCallTimer() {
            if (callTimerId) clearInterval(callTimerId);
            callSeconds = 0;
            if (callTimerEl) callTimerEl.textContent = '00:00';
            callTimerId = setInterval(function () {
                callSeconds += 1;
                if (callTimerEl) callTimerEl.textContent = formatTimer(callSeconds);
            }, 1000);
        }

        function beginCall() {
            isMuted = false;
            micState = 'pending';
            startCallTimer();
            showView('call', true);
            updateCallUI();

            // Call Script = .js → load + click [data-sara-call]
            // Call Script = page URL (e.g. Vapi demo) → open voice agent window
            if (isCallScriptUrl(callUrl)) {
                loadSaraCallScript(callUrl);
                var tries = 0;
                (function tryStart() {
                    if (saraBtn && !isSaraBusy()) {
                        triggerSaraStart();
                        updateCallUI();
                        return;
                    }
                    if (++tries < 20) setTimeout(tryStart, 100);
                })();
            } else if (callUrl) {
                openCallPage(callUrl);
                micState = 'active';
                updateCallUI();
                if (callStatusEl) callStatusEl.textContent = 'Connected with AI agent';
            } else {
                console.error('[Intercraft Chat] No Call Script URL configured in Settings.');
                if (callStatusEl) callStatusEl.textContent = 'Call Script URL is not configured.';
            }
        }

        function endCallAnd(go) {
            triggerSaraEnd();
            closeCallPage();
            stopCallTimer();
            showView(go);
        }

        function showView(name, keepCall) {
            currentView = name;
            if (!keepCall && name !== 'call') {
                triggerSaraEnd();
                closeCallPage();
                stopCallTimer();
            }

            if (viewFront) viewFront.style.display = name === 'front' ? 'flex' : 'none';
            if (viewCall)  viewCall.style.display  = name === 'call'  ? 'flex' : 'none';
            if (viewChat)  viewChat.style.display  = name === 'chat'  ? 'flex' : 'none';

            if (name === 'chat') {
                syncSendDisabled(input, sendBtn);
                setTimeout(function () { if (input) input.focus(); }, 50);
            }
            if (name === 'front') {
                updateFrontGreeting();
                syncSendDisabled(frontInput, frontSend);
                // Do not autofocus — keep the simple gray border until the user clicks
            }
        }

        if (saraBtn) {
            var saraObs = new MutationObserver(function () {
                updateCallUI();
                // Remote hangup → leave call screen
                if (currentView === 'call' && saraLabel() === 'Talk to Agent' && !saraStatusText()) {
                    // keep user on call UI until they press End; only refresh status
                }
            });
            saraObs.observe(saraBtn, { childList: true, characterData: true, subtree: true, attributes: true });
        }

        function syncSendDisabled(field, btn) {
            if (!field || !btn) return;
            btn.disabled = !field.value.trim();
        }

        function openPanel() {
            panel.style.display = 'flex';
            if (overlay) overlay.style.display = 'block';
            if (badge) badge.style.display = 'none';
            applySize();
            updateFrontGreeting();
            showView('front');
        }

        updateFrontGreeting();

        function closePanel() {
            triggerSaraEnd();
            stopCallTimer();
            panel.style.display = 'none';
            if (overlay) overlay.style.display = 'none';
        }

        function clearChat() {
            triggerSaraEnd();
            if (msgBox) msgBox.innerHTML = '';
            clearStorage();
            chatState = clearState();
            if (frontInput) frontInput.value = '';
            if (input) input.value = '';
            syncSendDisabled(frontInput, frontSend);
            syncSendDisabled(input, sendBtn);
            showView('front');
        }

        function toggleResize() {
            isExpanded = !isExpanded;
            applySize();
            if (iconExpand) iconExpand.style.display = isExpanded ? 'none' : 'block';
            if (iconCollapse) iconCollapse.style.display = isExpanded ? 'block' : 'none';
            if (resizeBtn) resizeBtn.title = isExpanded ? 'Collapse' : 'Expand';
            scrollChat();
        }

        function getTime() {
            var d = new Date();
            return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
        }

        function renderMarkdown(text) {
            if (window.marked) { marked.setOptions({ breaks: true, gfm: true }); return marked.parse(text); }
            return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\n/g, '<br>');
        }

        function applyBotStyles(div) {
            div.querySelectorAll('p').forEach(function (p) { p.style.margin = '0 0 6px 0'; });
            div.querySelectorAll('ul,ol').forEach(function (l) { l.style.paddingLeft = '18px'; l.style.margin = '4px 0'; });
            div.querySelectorAll('code').forEach(function (c) { c.style.cssText = 'background:#e2e2e2;padding:1px 4px;border-radius:3px;font-size:0.8rem;'; });
            div.querySelectorAll('pre').forEach(function (p) { p.style.cssText = 'background:#e8e8e8;padding:8px;border-radius:6px;overflow-x:auto;font-size:0.8rem;'; });
            div.querySelectorAll('a').forEach(function (a) { a.style.color = '#d12c09'; });

            div.querySelectorAll('table').forEach(function (t) {
                t.style.cssText = 'width:100%;border-collapse:collapse;font-size:0.82rem;border:1px solid #d0d0d0;';
                if (!t.parentElement.classList.contains('table-wrap')) {
                    var wrap = document.createElement('div');
                    wrap.className = 'table-wrap';
                    wrap.style.cssText = 'border:1px solid #d0d0d0;border-radius:6px;overflow:hidden;margin:8px 0;';
                    t.parentNode.insertBefore(wrap, t);
                    wrap.appendChild(t);
                    t.style.border = 'none';
                }
            });
            div.querySelectorAll('th').forEach(function (th, i, all) {
                th.style.cssText = 'background:#fff;color:#111;padding:10px 14px;text-align:left;font-weight:700;font-size:0.82rem;border-bottom:1.5px solid #bbb;'
                    + (i < all.length - 1 ? 'border-right:1px solid #d0d0d0;' : '');
            });
            div.querySelectorAll('td').forEach(function (td) {
                td.style.cssText = 'padding:10px 14px;border-bottom:1px solid #d0d0d0;border-right:1px solid #d0d0d0;vertical-align:top;color:#444;font-weight:400;';
            });
            div.querySelectorAll('td:first-child').forEach(function (td) { td.style.fontWeight = '700'; td.style.color = '#111'; });
            div.querySelectorAll('td:last-child, th:last-child').forEach(function (el) { el.style.borderRight = 'none'; });
            div.querySelectorAll('tbody tr:last-child td').forEach(function (td) { td.style.borderBottom = 'none'; });
        }

        function makeAvatar(html, isBot) {
            var el = document.createElement('div');
            el.style.cssText = isBot
                ? 'width:42px;height:42px;display:flex;align-items:center;justify-content:center;flex-shrink:0;background:transparent;align-self:flex-start;'
                : 'width:38px;height:38px;background:#d12c09;border-radius:50%;display:flex;align-items:center;justify-content:center;flex-shrink:0;overflow:hidden;align-self:flex-start;';
            if (!isBot) el.className = 'ic-user-avatar';
            el.innerHTML = html;
            return el;
        }

        function appendMsg(text, from) {
            if (!msgBox) return null;
            var row = document.createElement('div'), col = document.createElement('div'),
                bubble = document.createElement('div'), ts = document.createElement('div');
            ts.style.cssText = 'font-size:0.7rem;color:#aaa;'; ts.textContent = getTime();
            bubble.style.cssText = 'padding:10px 14px;font-size:0.875rem;line-height:1.6;word-wrap:break-word;overflow-wrap:anywhere;';
            if (from === 'bot') {
                row.style.cssText = 'display:flex;align-items:flex-start;gap:10px;';
                col.style.cssText = 'display:flex;flex-direction:column;gap:3px;max-width:88%;';
                bubble.style.cssText += 'border-radius:3px 14px 14px 14px;background:#fff;color:#222;border:1px solid #eeeeec;box-shadow:0 3px 8px rgba(0,0,0,0.015);';
                bubble.innerHTML = renderMarkdown(text); applyBotStyles(bubble);
                ts.style.paddingLeft = '4px';
                col.append(bubble, ts); row.append(makeAvatar(BOT_AVATAR, true), col);
            } else {
                row.style.cssText = 'display:flex;align-items:flex-start;gap:10px;justify-content:flex-end;';
                col.style.cssText = 'display:flex;flex-direction:column;gap:3px;align-items:flex-end;max-width:80%;';
                bubble.style.cssText += 'border-radius:14px 3px 14px 14px;background:#fff0e9;color:#202124;';
                bubble.textContent = text; ts.style.paddingRight = '4px';
                col.append(bubble, ts); row.append(col, makeAvatar(USER_AVATAR));
            }
            msgBox.append(row); scrollChat(row);
            return bubble;
        }

        function appendFollowUps(questions) {
            if (!questions || !questions.length || !msgBox) return;
            var wrapper = document.createElement('div');
            wrapper.className = 'followup-chips';
            questions.forEach(function (q) {
                var btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'followup-chip';
                btn.textContent = q;
                btn.onclick = function () {
                    if (!input || input.disabled) return;
                    msgBox.querySelectorAll('.followup-chips').forEach(function (el) { el.remove(); });
                    input.value = q;
                    syncSendDisabled(input, sendBtn);
                    sendChat();
                };
                wrapper.appendChild(btn);
            });
            msgBox.append(wrapper); scrollChat(wrapper);
        }

        function parseChunk(line, rawText, followUps, botDiv) {
            line = line.trim();
            if (!line || line === 'data: [DONE]') return { rawText: rawText, followUps: followUps };
            if (line.startsWith('data: ')) line = line.slice(6);
            try {
                var p = JSON.parse(line);
                if (p.thread_id) chatState.thread_id = p.thread_id;
                if (p.content !== undefined) {
                    rawText += p.content;
                    botDiv.innerHTML = renderMarkdown(rawText);
                    applyBotStyles(botDiv);
                    scrollChat(botDiv);
                }
                if (Array.isArray(p.follow_up) && p.follow_up.length) followUps = p.follow_up;
                if (p.summary && p.summary !== chatState.summary) chatState.summary = p.summary;
                if (Array.isArray(p.messages)) chatState.messages = p.messages;
            } catch (_) {}
            return { rawText: rawText, followUps: followUps };
        }

        async function sendChat() {
            var msg = input.value.trim();
            if (!msg) return;
            if (!chatApiUrl) {
                appendMsg('Chat is not configured yet. Please set the API endpoint in Settings.', 'bot');
                return;
            }
            input.value = '';
            syncSendDisabled(input, sendBtn);
            sendBtn.disabled = true;
            input.disabled = true;
            appendMsg(msg, 'user');
            msgBox.querySelectorAll('.followup-chips').forEach(function (el) { el.remove(); });
            chatState.messages.push({ role: 'human', content: msg });

            var avatar = makeAvatar(BOT_AVATAR, true);
            var botDiv = document.createElement('div'), ts = document.createElement('div'),
                col = document.createElement('div'), row = document.createElement('div');
            botDiv.style.cssText = 'padding:10px 14px;border-radius:3px 14px 14px 14px;font-size:0.875rem;line-height:1.6;word-wrap:break-word;background:#fff;color:#222;border:1px solid #eeeeec;box-shadow:0 3px 8px rgba(0,0,0,0.015);';
            botDiv.innerHTML = '<span style="color:#aaa;font-style:italic;font-size:0.8rem;">Typing\u2026</span>';
            ts.style.cssText = 'font-size:0.7rem;color:#aaa;padding-left:4px;'; ts.textContent = getTime();
            col.style.cssText = 'display:flex;flex-direction:column;gap:3px;max-width:88%;';
            row.style.cssText = 'display:flex;align-items:flex-start;gap:10px;';
            col.append(botDiv, ts); row.append(avatar, col);
            msgBox.append(row); scrollChat(row);

            var rawText = '', followUps = [];
            try {
                var body = { message: msg, messages: chatState.messages, summary: chatState.summary || null, thread_id: chatState.thread_id || 'default' };
                var res = await fetch(chatApiUrl, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
                var reader = res.body.getReader(), decoder = new TextDecoder(), buffer = '';
                while (true) {
                    var chunk = await reader.read();
                    if (chunk.done) break;
                    buffer += decoder.decode(chunk.value, { stream: true });
                    var lines = buffer.split('\n'); buffer = lines.pop();
                    for (var i = 0; i < lines.length; i++) {
                        var parsed = parseChunk(lines[i], rawText, followUps, botDiv);
                        rawText = parsed.rawText; followUps = parsed.followUps;
                    }
                }
                if (buffer.trim()) {
                    var last = parseChunk(buffer, rawText, followUps, botDiv);
                    rawText = last.rawText; followUps = last.followUps;
                }
                if (rawText) chatState.messages.push({ role: 'ai', content: rawText });
            } catch (e) {
                botDiv.textContent = 'Could not reach support. Please try again.';
                chatState.messages.pop();
            }
            saveState(chatState);
            if (followUps.length) appendFollowUps(followUps);
            else scrollChat(row);
            sendBtn.disabled = false;
            input.disabled = false;
            syncSendDisabled(input, sendBtn);
            input.focus();
        }

        function startChatFromFront(e) {
            if (e) e.preventDefault();
            var msg = frontInput && frontInput.value.trim();
            showView('chat');
            if (msg && input) {
                input.value = msg;
                if (frontInput) frontInput.value = '';
                syncSendDisabled(frontInput, frontSend);
                sendChat();
            }
        }

        function startChatWithMessage(message) {
            if (!message || !input || input.disabled) return;
            // Stay on the same chat view — topics remain pinned at top
            if (currentView !== 'chat') showView('chat');
            input.value = message;
            sendChat();
        }

        if (btnStartCall) btnStartCall.addEventListener('click', beginCall);
        if (btnStartChat) btnStartChat.addEventListener('click', function () { showView('chat'); });
        if (chatTopicGrid) {
            chatTopicGrid.addEventListener('click', function (e) {
                var chip = e.target.closest('.topic-chip');
                if (!chip) return;
                startChatWithMessage(chip.getAttribute('data-chat-message') || '');
            });
        }
        if (btnEndCall) btnEndCall.addEventListener('click', function () { endCallAnd('front'); });
        if (btnEndAndChat) btnEndAndChat.addEventListener('click', function () { endCallAnd('chat'); });
        if (btnChatStartCall) btnChatStartCall.addEventListener('click', beginCall);

        if (btnCallMute) {
            btnCallMute.addEventListener('click', function () {
                isMuted = !isMuted;
                updateCallUI();
            });
        }

        if (frontComposer) frontComposer.addEventListener('submit', startChatFromFront);
        if (frontInput) {
            frontInput.addEventListener('input', function () { syncSendDisabled(frontInput, frontSend); });
        }
        if (chatComposer) {
            chatComposer.addEventListener('submit', function (e) {
                e.preventDefault();
                if (!sendBtn.disabled) sendChat();
            });
        }
        if (input) {
            input.addEventListener('input', function () { syncSendDisabled(input, sendBtn); });
        }

        fab.addEventListener('click', function () {
            panel.style.display === 'flex' ? closePanel() : openPanel();
        });
        if (closeBtn) closeBtn.addEventListener('click', closePanel);
        if (clearBtn) clearBtn.addEventListener('click', clearChat);
        if (resizeBtn) resizeBtn.addEventListener('click', toggleResize);
        if (overlay) overlay.addEventListener('click', closePanel);

        document.addEventListener('keydown', function (e) {
            if (e.key === 'Escape' && panel.style.display === 'flex') closePanel();
        });
        window.addEventListener('pagehide', function () {
            triggerSaraEnd();
            stopCallTimer();
        });

    }, 500);
})();
