// Zanycade accounts: sign in with an admin-issued ID + password, and keep play records per person.
// The publishable key below is meant to be public; every table is locked so each player only sees their own rows.
(() => {
'use strict';
const SUPABASE_URL = 'https://mglfvwxlleevbvglijzl.supabase.co';
const SUPABASE_KEY = 'sb_publishable_0jKAyNY2GzWyIU63M_eD3g_PkVubQ6X';
const ID_DOMAIN = 'id.playcraft.kr'; // login IDs become ID@id.playcraft.kr behind the scenes (no real email needed)

const sb = window.supabase ? window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: true, storageKey: 'pc.auth' } }) : null;
let user = null, profile = null, accessToken = null;
const listeners = new Set();
const emit = () => listeners.forEach(fn => { try { fn(); } catch {} });

const Account = {
  ready: false,
  get user() { return user; },
  realtimeConfig() { return { url: SUPABASE_URL, key: SUPABASE_KEY }; },   // public values; player-made online games (overload-net.js) need them
  get profile() { return profile; },
  get signedIn() { return !!user; },
  // 게임끼리 실시간으로 만나는 채널용 (방송 채널만 사용)
  // under-13 accounts waiting for a parent's OK: no online play, nothing on leaderboards
  get limited() { return !!(profile && profile.approved === false); },
  // True when an error means the request never reached the server (Chrome: Failed to fetch, Safari: Load failed, Firefox: NetworkError).
  isNetErr(e) { const m = `${(e && e.name) || ''} ${(e && e.message) || ''}`; return !e || !String((e && e.message) || '').trim() || /fetch|network|load failed|timed? ?out|aborted|StorageUnknownError/i.test(m); },
  get realtime() { return sb && !(profile && profile.approved === false) ? { channel: (...a) => sb.channel(...a), removeChannel: c => sb.removeChannel(c) } : null; },
  onChange(fn) { listeners.add(fn); },

  async signIn(id, password) {
    if (!sb) throw new Error('offline');
    const clean = String(id || '').trim().toLowerCase();
    if (!/^[a-z0-9._-]{2,30}$/.test(clean)) throw new Error('bad-id');
    const { error } = await sb.auth.signInWithPassword({ email: `${clean}@${ID_DOMAIN}`, password });
    if (error) throw error;
  },
  // Always leaves this browser. The server sign-out can fail (bad internet, an old session) and then Supabase keeps the
  // session, so fall back to a local sign-out, and as a last step clear the saved session and reload.
  async signOut() {
    if (!sb) return;
    let r; try { r = await sb.auth.signOut(); } catch (e) { r = { error: e }; }
    if (r && r.error) { try { await sb.auth.signOut({ scope: 'local' }); } catch {} }
    let left = null; try { left = (await sb.auth.getSession()).data.session; } catch {}
    if (left) { try { localStorage.removeItem('pc.auth'); } catch {} location.reload(); return; }
    if (user) { user = null; accessToken = null; await loadProfile(); emit(); }
  },
  async idAvailable(id) {
    if (!sb) return true;
    const { data, error } = await sb.rpc('id_available', { wanted: id });
    return error ? true : !!data;
  },
  async signUp({ id, password, nickname, age, guardianOk }) {
    if (!sb) throw new Error('offline');
    const clean = String(id || '').trim().toLowerCase();
    const { data, error } = await sb.auth.signUp({ email: `${clean}@${ID_DOMAIN}`, password,
      options: { data: { nickname, age, guardian_ok: !!guardianOk } } });
    if (error) throw error;
    if (!data.session) await Account.signIn(clean, password); // in case the project asks for confirmation later
  },

  // ---- admin (allowed only for admin accounts; the database checks this too) ----
  // launch reactions: a day count and three poll totals only (no IDs or device info are stored)
  async logVisit(tz) {
    if (!sb) return;
    let { error } = await sb.rpc('log_visit', { p_tz: tz || null });
    if (error) ({ error } = await sb.rpc('log_visit')); // server without supabase/025 yet
    if (error) throw error;
  },
  async studioAI(text) { if (!sb) throw new Error('offline'); const { data, error } = await sb.rpc('studio_ai', { p_text: text }); if (error) throw error; return data; },
  async logCount(kind, slug) { if (!sb) return; const { error } = await sb.rpc('log_count', { p_kind: kind, p_slug: slug }); if (error) throw error; },
  async playCounts() { if (!sb) return {}; const { data, error } = await sb.rpc('game_play_counts'); if (error) throw error; return Object.fromEntries((data || []).map(r => [r.game_slug, Number(r.plays)])); },
  async voteName(choice) { if (!sb) throw new Error('offline'); const { error } = await sb.rpc('vote_name', { p_choice: choice }); if (error) throw error; },
  async adminReactions() { const { data, error } = await sb.rpc('admin_reactions'); if (error) throw error; return data || {}; },
  async adminData() {
    // totals are added up inside the database, so they stay right no matter how many plays there are
    const [p, us, gs, tot] = await Promise.all([
      // age_note comes with supabase/043; before that runs, read the profiles without it
      // play_viewer (admin level 1) comes with supabase/051
      sb.from('profiles').select('id, username, nickname, age, guardian_ok, is_admin, blocked, created_at, learn_mode, approved, age_note, is_owner, play_viewer').order('created_at', { ascending: false }).range(0, 4999)
        .then(r => r.error ? sb.from('profiles').select('id, username, nickname, age, guardian_ok, is_admin, blocked, created_at, learn_mode, approved, age_note').order('created_at', { ascending: false }).range(0, 4999) : r)
        .then(r => r.error ? sb.from('profiles').select('id, username, nickname, age, guardian_ok, is_admin, blocked, created_at, learn_mode, approved').order('created_at', { ascending: false }).range(0, 4999) : r),
      sb.rpc('admin_user_stats'), sb.rpc('admin_game_stats'), sb.rpc('admin_totals'),
    ]);
    for (const r of [p, us, gs, tot]) if (r.error) throw r.error;
    return { profiles: p.data || [], userStats: us.data || [], gameStats: gs.data || [], totals: tot.data || {} };
  },
  // Admin folders for the Players list (supabase/046). Returns null when 046 hasn't been run yet.
  async adminFolders() {
    const [f, m] = await Promise.all([sb.from('admin_folders').select('id, name, sort, created_at').order('sort').order('created_at'), sb.from('admin_player_folder').select('user_id, folder_id').range(0, 9999)]);
    if (f.error || m.error) return null;
    return { folders: f.data || [], map: Object.fromEntries((m.data || []).map(r => [r.user_id, r.folder_id])) };
  },
  async adminAddFolder(name, sort) { const { data, error } = await sb.from('admin_folders').insert({ name, sort }).select('id').single(); if (error) throw error; return data.id; },
  async adminRenameFolder(id, name) { const { error } = await sb.from('admin_folders').update({ name }).eq('id', id); if (error) throw error; },
  async adminDeleteFolder(id) { const { error } = await sb.from('admin_folders').delete().eq('id', id); if (error) throw error; },
  async adminFilePlayer(userId, folderId) {
    const r = folderId ? await sb.from('admin_player_folder').upsert({ user_id: userId, folder_id: folderId, updated_at: new Date().toISOString() }) : await sb.from('admin_player_folder').delete().eq('user_id', userId);
    if (r.error) throw r.error;
  },
  async adminSetBlocked(id, value) { const { error } = await sb.rpc('admin_set_blocked', { target: id, value }); if (error) throw error; },
  async publicNicknames(names) { const { data, error } = await sb.rpc('public_nicknames', { p_usernames: names }); if (error) throw error; return Object.fromEntries((data || []).map(r => [r.username, r.nickname])); },
  // ---- ideas & hearts under each game (SQL 018) ----
  async comments(slug) { const { data, error } = await sb.rpc('game_comments_list', { p_slug: slug }); if (error) throw error; return data || []; },
  async addComment(slug, body) { const { data, error } = await sb.rpc('add_comment', { p_slug: slug, p_body: body }); if (error) throw error; return data; },
  async deleteComment(id) { const { error } = await sb.rpc('delete_my_comment', { p_id: id }); if (error) throw error; },
  async toggleHeart(id) { const { data, error } = await sb.rpc('toggle_heart', { p_id: id }); if (error) throw error; return data; },
  async adminCommentStatus(id, status) { const { error } = await sb.rpc('admin_comment_status', { p_id: id, p_status: status }); if (error) throw error; },
  async adminPickComment(id, version) { const { error } = await sb.rpc('admin_pick_comment', { p_id: id, p_version: version }); if (error) throw error; },
  async adminPendingComments() { const { data, error } = await sb.rpc('admin_pending_comments'); if (error) throw error; return data || []; },
  // ---- password recovery (SQL 017) ----
  async requestPasswordReset(id) { const { error } = await sb.rpc('request_password_reset', { p_username: String(id || '').trim().toLowerCase() }); if (error) throw error; },
  async sendUsernames(email) { const { error } = await sb.rpc('send_usernames', { p_email: email }); if (error) throw error; },
  async myRecoveryEmail() { const { data, error } = await sb.rpc('my_recovery_email'); if (error) throw error; return (data && data[0]) || null; },
  async setRecoveryEmail(pw, email) { const { data, error } = await sb.rpc('set_recovery_email', { p_password: pw, p_email: email }); if (error) throw error; return data; },
  async confirmRecoveryEmail(code) { const { data, error } = await sb.rpc('confirm_recovery_email', { p_code: code }); if (error) throw error; return data; },
  async removeRecoveryEmail(pw) { const { data, error } = await sb.rpc('remove_recovery_email', { p_password: pw }); if (error) throw error; return data; },
  async adminSendReset(id) { const { data, error } = await sb.rpc('admin_send_reset', { target: id }); if (error) throw error; return data; },
  async adminDeleteUser(id, nickname) { const { data, error } = await sb.rpc('admin_delete_user', { target: id, confirm_nickname: nickname }); if (error) throw error; return data; },
  async adminResetPassword(id, pw) { const { error } = await sb.rpc('admin_reset_password', { target: id, new_password: pw }); if (error) throw error; },
  // one player's play sessions, newest first (admin only; checked in the database)
  async adminUserPlays(id) { const { data, error } = await sb.rpc('admin_user_plays', { target: id, max_rows: 500 }); if (error) throw error; return data || []; },
  // minutes played per game per day, grouped in the admin's own time zone (admin only; checked in the database)
  async adminDailyMinutes(days) {
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
    const { data, error } = await sb.rpc('admin_daily_minutes', { n_days: days, zone }); if (error) throw error; return data || [];
  },
  // games the admin already approved or sent back, newest decision first
  async adminReviewedGames() {
    const { data, error } = await sb.from('community_games').select('slug, title, category, creator_username, status, review_note, created_at, reviewed_at, file_path').in('status', ['approved', 'rejected', 'removed']).order('reviewed_at', { ascending: false }).limit(200);
    if (error) throw error; return data || [];
  },
  // games the owners hid (supabase/060). Before 060 runs this is just empty.
  async hiddenGames() { if (!sb) return []; const { data, error } = await sb.from('hidden_games').select('slug'); return error ? [] : (data || []).map(r => r.slug); },
  async ownerHideGame(slug, hidden) { const { data, error } = await sb.rpc('owner_hide_game', { p_slug: slug, p_hidden: !!hidden }); if (error) throw error; return data; },
  // ---- game requests: one inbox per game (admin only; checked in the database) ----
  async adminRequests() {
    const cols = 'id, slug, author_name, body, status, reply, handled_by, created_at, updated_at', q = c => sb.from('game_requests').select(c).order('created_at', { ascending: false }).limit(500);
    let r = await q(cols + ', checked_at'); if (r.error) r = await q(cols); // checked_at comes with supabase/046
    if (r.error) throw r.error; return r.data || [];
  },
  async adminAddRequest(slug, body) { const { error } = await sb.from('game_requests').insert({ slug, body }); if (error) throw error; },
  async adminUpdateRequest(id, fields) { const { error } = await sb.from('game_requests').update(fields).eq('id', id); if (error) throw error; },
  async adminDeleteRequest(id) { const { error } = await sb.from('game_requests').delete().eq('id', id); if (error) throw error; },
  async adminOwners() { const { data, error } = await sb.from('game_owners').select('slug, owner'); if (error) throw error; return data || []; },
  async adminSetOwner(slug, owner) {
    const r = owner ? await sb.from('game_owners').upsert({ slug, owner, updated_at: new Date().toISOString() }) : await sb.from('game_owners').delete().eq('slug', slug);
    if (r.error) throw r.error;
  },
  // what changed in a game lately, from the public GitHub history of its folder
  async gameCommits(slug) {
    const r = await fetch(`https://api.github.com/repos/playcraft-kr/playcraft-kr.github.io/commits?path=games/${encodeURIComponent(slug)}&per_page=12`);
    if (!r.ok) throw new Error('history ' + r.status);
    return (await r.json()).map(c => ({ sha: c.sha, url: c.html_url, date: c.commit.author.date, msg: c.commit.message.split('\n')[0] }));
  },

  // ---- learning mode: other games cost coins earned in the learning games (the database guards the switch) ----
  async requestPinReset() { const { data, error } = await sb.rpc('request_pin_reset'); if (error) throw error; return data; },
  async checkParentPin(pin) { const { data, error } = await sb.rpc('check_parent_pin', { p_pin: pin }); if (error) throw error; return data; },
  async learnStatus() { const { data, error } = await sb.rpc('learn_status'); if (error) throw error; return (data && data[0]) || { learn_mode: false, has_pin: false }; },
  async setupLearnMode(on, pin) { const { error } = await sb.rpc('setup_learn_mode', { p_on: !!on, p_pin: pin }); if (error) throw error; await loadProfile(); emit(); },
  async setLearnMode(pin, on) { const { data, error } = await sb.rpc('set_learn_mode', { p_pin: pin, p_on: !!on }); if (error) throw error; if (data === 'ok') { await loadProfile(); emit(); } return data; },
  // ---- friends and chat (supabase/054). friendsStatus() is null until 054 is run, and the site then hides Friends. ----
  async friendsStatus() {
    if (!sb || !user) return null;
    const { data, error } = await sb.rpc('friends_status');
    if (error) { if (error.code === 'PGRST202' || /could not find the function|does not exist/i.test(error.message || '')) return null; throw error; }
    return data || null;
  },
  async friendsSearch(q) { const { data, error } = await sb.rpc('friends_search', { p_q: q }); if (error) throw error; return data || []; },
  async friendRequest(id) { const { data, error } = await sb.rpc('friend_request', { p_to: id }); if (error) throw error; return data; },
  async friendAnswer(id, accept) { const { data, error } = await sb.rpc('friend_answer', { p_from: id, p_accept: !!accept }); if (error) throw error; return data; },
  async friendRemove(id) { const { data, error } = await sb.rpc('friend_remove', { p_other: id }); if (error) throw error; return data; },
  async friendsList() { const { data, error } = await sb.rpc('friends_list'); if (error) throw error; return data || []; },
  async userBlock(id, on) { const { data, error } = await sb.rpc('user_block', { p_other: id, p_on: on !== false }); if (error) throw error; return data; },
  async blocksList() { const { data, error } = await sb.rpc('blocks_list'); if (error) throw error; return data || []; },
  async chatSend(to, body) { const { data, error } = await sb.rpc('chat_send', { p_to: to, p_body: body }); if (error) throw error; return data || { ok: false }; },
  async chatHistory(other, before) { const { data, error } = await sb.rpc('chat_history', { p_other: other, p_before: before || null }); if (error) throw error; return data || []; },
  async userReport(target, reason, messageId) { const { data, error } = await sb.rpc('user_report', { p_target: target, p_reason: reason, p_message_id: messageId || null }); if (error) throw error; return data; },
  async setFriendsAllowed(pin, on) { const { data, error } = await sb.rpc('set_friends_allowed', { p_pin: pin, p_on: !!on }); if (error) throw error; return data; },
  async adminReports(all) { const { data, error } = await sb.rpc('admin_reports', { p_all: !!all }); if (error) throw error; return data || []; },
  async adminReportDone(id) { const { error } = await sb.rpc('admin_report_done', { p_id: id }); if (error) throw error; },
  async adminRemoveFriendship(x, y) { const { error } = await sb.rpc('admin_remove_friendship', { p_x: x, p_y: y }); if (error) throw error; },
  async adminSetChatPaused(id, paused) { const { error } = await sb.rpc('admin_set_chat_paused', { p_user: id, p_paused: !!paused }); if (error) throw error; },
  // ---- Zany Coins and owned games (supabase/058). coinState() is null until 058 is run (or when signed out): then nothing is locked. ----
  async coinState() {
    if (!sb || !user) return null;
    const { data, error } = await sb.rpc('coin_state');
    if (error) { if (error.code === 'PGRST202' || /could not find the function|does not exist/i.test(error.message || '')) return null; throw error; }
    return data || null;
  },
  async coinMinute(slug) { const { data, error } = await sb.rpc('coin_minute', { p_slug: String(slug || '') }); if (error) throw error; return data || {}; },
  async coinBuy(slug, price) { const { data, error } = await sb.rpc('coin_buy', { p_slug: slug, p_price: price | 0 }); if (error) throw error; return data || {}; },
  async coinGiftSeen() { const { error } = await sb.rpc('coin_gift_seen'); if (error) throw error; },
  async coinGameSpend(slug, n, reason) { const { data, error } = await sb.rpc('coin_game_spend', { p_slug: slug, p_n: n | 0, p_reason: String(reason || '').slice(0, 40) }); if (error) throw error; return data || {}; },
  async coinGameEarn(slug, n, reason, refund) { const { data, error } = await sb.rpc('coin_game_earn', { p_slug: slug, p_n: n | 0, p_reason: String(reason || '').slice(0, 40), p_refund: !!refund }); if (error) throw error; return data || {}; },
  // ---- chat on every game page (supabase/057). gameChatList() is null until 057 is run, and the game page then hides the chat. ----
  async gameChatList(room) {
    if (!sb) return null;
    const { data, error } = await sb.rpc('game_chat_list', { p_room: room });
    if (error) { if (error.code === 'PGRST202' || /could not find the function|does not exist/i.test(error.message || '')) return null; throw error; }
    return data || null;
  },
  async gameChatSend(room, body, preset) { const { data, error } = await sb.rpc('game_chat_send', { p_room: room, p_body: body == null ? null : body, p_preset: preset == null ? null : preset }); if (error) throw error; return data || { ok: false }; },
  async gameChatReport(id, reason) { const { data, error } = await sb.rpc('game_chat_report', { p_msg: id, p_reason: reason }); if (error) throw error; return data; },
  async adminGameChatHide(id, hidden) { const { error } = await sb.rpc('admin_game_chat_hide', { p_id: id, p_hidden: !!hidden }); if (error) throw error; },
  async adminGameChatMute(id, minutes) { const { error } = await sb.rpc('admin_game_chat_mute', { p_user: id, p_minutes: minutes | 0 }); if (error) throw error; },
  // ---- level 3 switches for friends and chat (supabase/055). These throw until 055 is run, and the Admin page then hides them. ----
  async adminFriendsSite() { const { data, error } = await sb.rpc('admin_friends_site'); if (error) throw error; return data || null; },
  async adminSetFriendsSite(friends, chat) { const { error } = await sb.rpc('admin_set_friends_site', { p_friends: friends == null ? null : !!friends, p_chat: chat == null ? null : !!chat }); if (error) throw error; },
  async adminFriendsPlayers(q) { const { data, error } = await sb.rpc('admin_friends_players', { p_q: q || '' }); if (error) throw error; return data || []; },
  async adminSetFriendsPlayer(id, mode) { const { error } = await sb.rpc('admin_set_friends_player', { p_user: id, p_mode: mode }); if (error) throw error; },
  // ---- parent e-mail consent (under 13) ----
  async requestParentConsent(email) { const { data, error } = await sb.rpc('request_parent_consent', { p_email: email }); if (error) throw error; return data || {}; },
  // Levels, badges and the Today's challenge streak (supabase/035). Before 035 is run these fail and the page uses this device only.
  async myProgress() { if (!user) return null; const { data, error } = await sb.rpc('my_progress'); if (error) throw error; return data || null; },
  async streakMark(day) { if (!user) return null; const { data, error } = await sb.rpc('streak_mark', { p_day: day }); if (error) throw error; return data || null; },
  async myParentConsent() { const { data, error } = await sb.rpc('my_parent_consent'); if (error) throw error; return (data && data[0]) || null; },
  async adminParentConsents() { const { data, error } = await sb.rpc('admin_parent_consents'); if (error) throw error; return data || []; },
  async reloadProfile() { await loadProfile(); emit(); },
  async adminAgeFlags() { const { data, error } = await sb.rpc('admin_age_flags'); if (error) throw error; return data || []; },
  async adminSetChildAge(id, age) { const { error } = await sb.rpc('admin_set_child_age', { target: id, new_age: age }); if (error) throw error; },
  async flagMyAge(note) { if (!sb) return; const { error } = await sb.rpc('flag_my_age', { note }); if (error) throw error; },
  async adminSetApproved(id, value) { const { error } = await sb.rpc('admin_set_approved', { target: id, value }); if (error) throw error; },
  async adminSetLearnMode(id, value) { const { error } = await sb.rpc('admin_set_learn_mode', { target: id, value }); if (error) throw error; },
  async adminClearPin(id) { const { error } = await sb.rpc('admin_clear_parent_pin', { target: id }); if (error) throw error; },
  // ---- learning mode, round 2: game minutes from Math Space War, daily limit, 10 Word League coins per minute ----
  get WL_PER_MIN() { return 10; },
  async learnWallet() { const { data, error } = await sb.rpc('learn_wallet', { p_tz: TZ() }); if (error) throw error; return (data && data[0]) || null; },
  async learnRound(game, n, levels) { const { data, error } = await sb.rpc('learn_round', { p_game: game, p_n: n, p_levels: levels, p_tz: TZ() }); if (error) throw error; return data || {}; },
  async mathRound(n, levels) { const { data, error } = await sb.rpc('math_round', { p_n: n, p_levels: levels, p_tz: TZ() }); if (error) throw error; return data || {}; },
  async playMinute(wlOk) { const { data, error } = await sb.rpc('play_minute', { p_wl_ok: !!wlOk, p_tz: TZ() }); if (error) throw error; return data; },
  async setLearnLimits(pin, playCap, mathGrade, earnCap) { const { data, error } = await sb.rpc('set_learn_limits', { p_pin: pin, p_play_cap: playCap, p_math_grade: mathGrade, p_earn_cap: earnCap == null ? null : earnCap }); if (error) throw error; return data; },
  // The coin wallet is Word League's: its saved state keeps xp, spent and (written by the game) pcCoins.
  async walletCoins() {
    const st = walletState(await this.loadSave(WALLET_SLUG));
    return st ? coinsOf(st.doc) : 0;
  },
  async walletSpend(n, keep = 0) {
    const sv = await this.loadSave(WALLET_SLUG), st = walletState(sv);
    if (!st || coinsOf(st.doc) < n + keep) return false;
    const d = st.doc, before = coinsOf(d); d.spent = (+d.spent || 0) + n; d.pcCoins = Math.max(0, before - n);
    st.data.docs[st.key] = d; st.data.ts = (+st.data.ts || 0) + 1;
    await this.writeSave(WALLET_SLUG, st.data); return true;
  },
  async walletNote(name, cost) {
    const sv = await this.loadSave(WALLET_SLUG), st = walletState(sv); if (!st || !cost) return;
    st.doc.claims = [...(st.doc.claims || []), { name, cost, at: new Date().toISOString(), pc: 1 }];
    st.data.docs[st.key] = st.doc; st.data.ts = (+st.data.ts || 0) + 1; await this.writeSave(WALLET_SLUG, st.data);
  },
  async adminSetLevel(id, level) {
    const { error } = await sb.rpc('admin_set_level', { target: id, p_level: level });
    if (error && error.code === 'PGRST202' && (level === 0 || level === 2)) return this.adminSetAdmin(id, level === 2); // before supabase/051
    if (error) throw error;
  },
  async adminPlayTimes() { const zone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'; const { data, error } = await sb.rpc('admin_play_times', { zone }); if (error) throw error; return data || []; },
  async adminSetAdmin(id, value) { const { error } = await sb.rpc('admin_set_admin', { target: id, value }); if (error) throw error; },

  // ---- player-made games ----
  publicUrl(path) { return path ? sb.storage.from('community').getPublicUrl(path).data.publicUrl : null; },
  async approvedGames() {
    if (!sb) return [];
    const { data } = await sb.from('community_games').select('slug, title, description, category, multiplayer, creator_username, file_path, cover_path, created_at, reviewed_at').eq('status', 'approved').order('reviewed_at', { ascending: false });
    return data || [];
  },
  async myGames() {
    if (!user) return [];
    const { data } = await sb.from('community_games').select('slug, title, status, review_note, created_at, file_path, cover_path').eq('creator_id', user.id).order('created_at', { ascending: false });
    return data || [];
  },
  async submitGame({ title, description, category, multiplayer, file, cover }) {
    if (!user) throw new Error('Please sign in first.');
    const base = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 30) || 'game';
    const slug = (/^[a-z0-9]/.test(base) ? base : 'g-' + base) + '-' + Math.random().toString(36).slice(2, 6);
    const dir = `${user.id}/${slug}`;
    // One retry after a network hiccup (Chrome "Failed to fetch", Safari "Load failed") or an expired sign-in.
    // If the first try actually got through, the retry says "already exists": that counts as sent.
    const send = async (path, body, type) => {
      const go = () => sb.storage.from('submissions').upload(path, body, { contentType: type, upsert: false });
      let r = await go();
      const net = r.error && Account.isNetErr(r.error);
      if (r.error && (net || /jwt|token|expired|unauthori/i.test(r.error.message || ''))) {
        if (!net) { try { await sb.auth.refreshSession(); } catch {} }
        await new Promise(ok => setTimeout(ok, 1200));
        r = await go();
        if (r.error && /exist|duplicate/i.test(r.error.message || '')) r = { error: null };
      }
      if (r.error) throw r.error;
    };
    await send(`${dir}/game.html`, file, 'text/html');
    let coverPath = null;
    if (cover) {
      const ext = (cover.type.split('/')[1] || 'png').replace('jpeg', 'jpg');
      await send(`${dir}/cover.${ext}`, cover, cover.type); coverPath = `${dir}/cover.${ext}`;
    }
    const { error } = await sb.from('community_games').insert({ slug, title, description, category, multiplayer, file_path: `${dir}/game.html`, cover_path: coverPath });
    if (error) { await sb.storage.from('submissions').remove([`${dir}/game.html`].concat(coverPath ? [coverPath] : [])); throw error; }
    return slug;
  },
  async withdrawGame(g) {
    const { error } = await sb.from('community_games').delete().eq('slug', g.slug); if (error) throw error;
    await sb.storage.from('submissions').remove([g.file_path].concat(g.cover_path ? [g.cover_path] : []));
  },
  async adminPendingGames() {
    const { data, error } = await sb.from('community_games').select('*').eq('status', 'pending').order('created_at');
    if (error) throw error; return data || [];
  },
  async submissionText(path) {
    const { data, error } = await sb.storage.from('submissions').download(path); if (error) throw error; return await data.text();
  },
  // ---- new versions of a published player game (supabase/050). They wait for an owner; the current version stays live. ----
  async myVersions() { if (!user) return []; const { data } = await sb.from('community_game_versions').select('*').eq('creator_id', user.id).order('id', { ascending: false }); return data || []; },
  async adminVersions() { const { data, error } = await sb.from('community_game_versions').select('*').order('id', { ascending: false }).limit(500); if (error) throw error; return data || []; },
  async submitVersion(slug, file, note) {
    if (!user) throw new Error('Please sign in first.');
    const path = `${user.id}/${slug}/update-${Date.now()}.html`;
    const up = await sb.storage.from('submissions').upload(path, file, { contentType: 'text/html', upsert: false }); if (up.error) throw up.error;
    const { data, error } = await sb.rpc('submit_game_version', { p_slug: slug, p_file: path, p_note: note || '' });
    if (error) { await sb.storage.from('submissions').remove([path]); throw error; }
    return data;
  },
  async cancelVersion(v) { const { error } = await sb.rpc('cancel_game_version', { p_id: v.id }); if (error) throw error; await sb.storage.from('submissions').remove([v.file_path]); },
  // html = exactly what the owner tried, so a file swapped after the try-out can't slip through
  async ownerApproveVersion(v, html) {
    const up = await sb.storage.from('community').upload(`${v.slug}/v${v.version}.html`, new Blob([html], { type: 'text/html' }), { contentType: 'text/html', upsert: true }); if (up.error) throw up.error;
    const { error } = await sb.rpc('owner_review_version', { p_id: v.id, p_approve: true, p_note: '' }); if (error) throw error;
  },
  async ownerRejectVersion(v, note) { const { error } = await sb.rpc('owner_review_version', { p_id: v.id, p_approve: false, p_note: note || '' }); if (error) throw error; },
  async ownerUseVersion(slug, n) { const { error } = await sb.rpc('owner_use_version', { p_slug: slug, p_version: n }); if (error) throw error; },
  async ownerSetLive(slug, live) { const { error } = await sb.rpc('owner_set_live', { p_slug: slug, p_live: live }); if (error) throw error; },
  async adminApprove(g, tried) {
    const html = tried != null ? { data: new Blob([tried]) } : await sb.storage.from('submissions').download(g.file_path); if (html.error) throw html.error;
    const pubFile = `${g.slug}/game.html`;
    const htmlBlob = new Blob([await html.data.arrayBuffer()], { type: 'text/html' }); // storage hands HTML back labeled as plain text
    const u1 = await sb.storage.from('community').upload(pubFile, htmlBlob, { contentType: 'text/html', upsert: true }); if (u1.error) throw u1.error;
    let pubCover = null;
    if (g.cover_path) {
      const cv = await sb.storage.from('submissions').download(g.cover_path);
      if (!cv.error) { const ext = g.cover_path.split('.').pop(), type = ext === 'jpg' ? 'image/jpeg' : 'image/' + ext; pubCover = `${g.slug}/cover.${ext}`; const u2 = await sb.storage.from('community').upload(pubCover, new Blob([await cv.data.arrayBuffer()], { type }), { contentType: type, upsert: true }); if (u2.error) pubCover = null; }
    }
    const { error } = await sb.rpc('admin_review_game', { game: g.slug, approve: true, note: '', public_file: pubFile, public_cover: pubCover });
    if (error) throw error;
  },
  async adminReject(g, note) {
    const { error } = await sb.rpc('admin_review_game', { game: g.slug, approve: false, note: note || '', public_file: null, public_cover: null });
    if (error) throw error;
  },

  // ---- saved games ----
  async savedList() {
    if (!user) return null;
    const { data } = await sb.from('saved_games').select('game_slug, created_at').eq('user_id', user.id).order('created_at', { ascending: false });
    return (data || []).map(r => r.game_slug);
  },
  async setSaved(slug, on) {
    if (!user) return;
    if (on) await sb.from('saved_games').upsert({ game_slug: slug }, { onConflict: 'user_id,game_slug' });
    else await sb.from('saved_games').delete().eq('user_id', user.id).eq('game_slug', slug);
  },

  // ---- game progress (one row per player per game; table game_saves, RLS: own rows only) ----
  async loadSave(slug) {
    if (!user) return null;
    const { data, error } = await sb.from('game_saves').select('data, updated_at').eq('user_id', user.id).eq('game_slug', slug).maybeSingle();
    if (error) throw error;
    return data ? { data: data.data, updatedAt: data.updated_at } : null;
  },
  async writeSave(slug, payload) {
    if (!user) return false;
    const { error } = await sb.from('game_saves').upsert({ user_id: user.id, game_slug: slug, data: payload, updated_at: new Date().toISOString() }, { onConflict: 'user_id,game_slug' });
    if (error) throw error;
    return true;
  },

  // ---- shared game data: leaderboards and shared decks (table game_kv; read through kv_list/kv_get, players write their own rows) ----
  async kvGet(game, coll, id) {
    if (!sb) return null;
    // Read through the server (supabase/027): other players' leaderboard rows never show their sign-in ID.
    const r = await sb.rpc('kv_get', { p_game: game, p_coll: coll, p_id: id });
    if (!r.error) return r.data == null ? null : r.data;
    const { data, error } = await sb.from('game_kv').select('data').eq('game', game).eq('coll', coll).eq('doc_id', id).maybeSingle(); // server without 027 yet
    if (error) throw error;
    return data ? data.data : null;
  },
  async kvList(game, coll, limit = 500) {
    if (!sb) return [];
    const r = await sb.rpc('kv_list', { p_game: game, p_coll: coll, p_limit: limit });
    if (!r.error) return r.data || [];
    const { data, error } = await sb.from('game_kv').select('doc_id, data').eq('game', game).eq('coll', coll).order('updated_at', { ascending: false }).limit(limit); // server without 027 yet
    if (error) throw error;
    return data || [];
  },
  async kvSet(game, coll, id, value) {
    if (!user) throw new Error('Please sign in first.');
    if (profile && profile.approved === false) return false;
    const { error } = await sb.from('game_kv').upsert({ game, coll, doc_id: id, data: value }, { onConflict: 'game,coll,doc_id' });
    if (error) throw error;
    return true;
  },

  // ---- play sessions ----
  async startPlay(slug) {
    if (!user) return null;
    const { data } = await sb.from('plays').insert({ game_slug: slug }).select('id').single();
    return data ? data.id : null;
  },
  async updatePlay(id, seconds) {
    if (!user || !id) return;
    await sb.from('plays').update({ seconds: Math.min(86400, Math.round(seconds)) }).eq('id', id).eq('user_id', user.id);
  },
  // last save when the tab is closing: a normal request gets cancelled, so use keepalive
  updatePlayOnExit(id, seconds) {
    if (!user || !id || !accessToken) return;
    try {
      fetch(`${SUPABASE_URL}/rest/v1/plays?id=eq.${encodeURIComponent(id)}&user_id=eq.${user.id}`, {
        method: 'PATCH', keepalive: true,
        headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
        body: JSON.stringify({ seconds: Math.min(86400, Math.round(seconds)) }),
      });
    } catch {}
  },
  async deleteMyAccount() {
    const { error } = await sb.rpc('delete_my_account'); if (error) throw error;
    await sb.auth.signOut();
  },
  async stats() {
    if (!user) return null;
    const { data, error } = await sb.rpc('my_game_stats');
    if (error) throw error;
    const games = (data || []).map(r => ({ slug: r.game_slug, plays: Number(r.plays), seconds: Number(r.seconds), last: r.last_played }));
    return { totalPlays: games.reduce((s, g) => s + g.plays, 0), totalSeconds: games.reduce((s, g) => s + g.seconds, 0), games };
  },
};
window.Account = Account;


const WALLET_SLUG = 'ssat-word-league';
const TZ = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || null; } catch { return null; } };
// Word League saves { ts, docs: { '<…>study/state': state, … } }
function walletState(sv) {
  const data = sv && sv.data; if (!data || !data.docs) return null;
  const key = Object.keys(data.docs).find(k => /study\/state$/.test(k)); if (!key) return null;
  return { data, key, doc: data.docs[key] || {} };
}
const coinsOf = d => Math.max(0, d.pcCoins != null ? +d.pcCoins : (+d.xp || 0) - (+d.spent || 0));
async function loadProfile() {
  if (!user) { profile = null; return; }
  const cols = 'username, nickname, is_admin, blocked, age, learn_mode, approved', q = c => sb.from('profiles').select(c).eq('id', user.id).maybeSingle();
  let { data, error } = await q(cols + ', play_viewer'); if (error) ({ data } = await q(cols)); // play_viewer comes with supabase/051
  profile = data || { username: (user.email || '').split('@')[0], nickname: (user.email || '').split('@')[0], is_admin: false };
  // owners (hugo, luke) approve things; other admins can't (supabase/048). Before 048 runs every admin counts as an owner.
  if (profile.is_admin) { const r = await sb.rpc('is_owner'); profile.is_owner = r.error ? /PGRST202|42883/.test(r.error.code || '') : !!r.data; }
}
if (sb) {
  // Don't call the database inside this callback (Supabase docs): defer so the session is fully set first.
  sb.auth.onAuthStateChange((_evt, session) => {
    user = session ? session.user : null; accessToken = session ? session.access_token : null;
    setTimeout(async () => { await loadProfile(); Account.ready = true; emit(); }, 0);
  });
} else { Account.ready = true; }
})();
