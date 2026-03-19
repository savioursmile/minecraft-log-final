'use strict';

function esc(s) {
 return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

function buildDashboard(sessUser, mcHost, mcPort, mcUser) {
 return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>MC Bot Dashboard</title>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&display=swap" rel="stylesheet">
<style>
*,*::before,*::after{box-sizing:border-box;margin:0;padding:0}
:root{
 --bg:#f5f5f4;--surface:#ffffff;--border:#e5e5e4;--border2:#d4d4d3;
 --text:#1a1a18;--muted:#6b6b68;--dim:#9b9b98;
 --green:#16a34a;--green-bg:#f0fdf4;--green-border:#bbf7d0;
 --red:#dc2626;--red-bg:#fef2f2;--red-border:#fecaca;
 --amber:#d97706;--amber-bg:#fffbeb;--amber-border:#fde68a;
 --blue:#2563eb;--blue-bg:#eff6ff;--blue-border:#bfdbfe;
 --purple:#7c3aed;--purple-bg:#f5f3ff;--purple-border:#ddd6fe;
 --font:'Inter',system-ui,sans-serif;
 --radius:8px;--radius-lg:12px;
}
html,body{height:100%;background:var(--bg);color:var(--text);font-family:var(--font);font-size:13px}
.layout{display:grid;grid-template-columns:220px 1fr;grid-template-rows:52px 1fr;height:100vh;overflow:hidden}

/* Topbar */
.topbar{grid-column:1/-1;background:var(--surface);border-bottom:1px solid var(--border);display:flex;align-items:center;justify-content:space-between;padding:0 20px;gap:12px}
.topbar-brand{display:flex;align-items:center;gap:10px}
.brand-icon{width:28px;height:28px;background:var(--blue);border-radius:8px;display:flex;align-items:center;justify-content:center;flex-shrink:0}
.brand-icon svg{width:16px;height:16px;fill:white}
.brand-name{font-weight:600;font-size:14px}
.topbar-right{display:flex;align-items:center;gap:14px;font-size:12px;color:var(--muted)}
.online-dot{width:8px;height:8px;border-radius:50%;background:var(--green);display:inline-block;margin-right:4px}
.user-chip{display:flex;align-items:center;gap:6px;background:var(--bg);border:1px solid var(--border);border-radius:20px;padding:4px 10px 4px 6px;font-size:12px}
.avatar-sm{width:20px;height:20px;border-radius:50%;background:var(--blue-bg);color:var(--blue);font-size:9px;font-weight:600;display:flex;align-items:center;justify-content:center}
.logout-link{color:var(--muted);text-decoration:none;font-size:12px;padding:4px 8px;border-radius:6px;border:1px solid var(--border)}
.logout-link:hover{background:var(--red-bg);border-color:var(--red-border);color:var(--red)}
#clock{font-size:12px;color:var(--muted)}

/* Sidebar */
.sidebar{background:var(--surface);border-right:1px solid var(--border);display:flex;flex-direction:column;padding:12px 10px;overflow-y:auto;gap:2px}
.nav-section{font-size:10px;font-weight:600;color:var(--dim);padding:10px 8px 4px;letter-spacing:.07em;text-transform:uppercase}
.nav-item{display:flex;align-items:center;gap:9px;padding:7px 10px;border-radius:var(--radius);cursor:pointer;font-size:12.5px;color:var(--muted);transition:all .12s;user-select:none}
.nav-item:hover{background:var(--bg);color:var(--text)}
.nav-item.active{background:var(--blue-bg);color:var(--blue);font-weight:500}
.nav-icon{width:16px;height:16px;flex-shrink:0;opacity:.7}
.nav-item.active .nav-icon{opacity:1}
.nav-badge{margin-left:auto;background:var(--red-bg);color:var(--red);font-size:10px;padding:1px 6px;border-radius:10px;font-weight:600}

/* Main */
.main{overflow-y:auto;padding:20px}
.page{display:none;flex-direction:column;gap:16px}
.page.active{display:flex}
.page-title{font-size:18px;font-weight:600;margin-bottom:4px}
.page-sub{font-size:13px;color:var(--muted)}

/* Stat grid */
.stat-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:12px}
.stat-card{background:var(--surface);border:1px solid var(--border);border-radius:var(--radius-lg);padding:14px 16px}
.stat-label{font-size:11px;color:var(--muted);font-weight:500;margin-bottom:6px}
.stat-val{font-size:26px;font-weight:600;line-height:1}
.stat-val.green{color:var(--green)}
.stat-val.red{color:var(--red)}
.stat-val.amber{color:var(--amber)}
.stat-val.blue{color:var(--blue)}

/* Card */
.card{background:var(--surface);border:1px solid var(--border);border-radius:var(--radius-lg);padding:16px 18px}
.card-header{display:flex;align-items:center;justify-content:space-between;margin-bottom:14px}
.card-title{font-size:13px;font-weight:600}
.card-sub{font-size:12px;color:var(--muted);margin-left:6px;font-weight:400}
.two-col{display:grid;grid-template-columns:1fr 1fr;gap:16px}

/* Table */
.mod-table{width:100%;border-collapse:collapse}
.mod-table th{font-size:11px;color:var(--dim);font-weight:500;text-align:left;padding:0 10px 10px;border-bottom:1px solid var(--border)}
.mod-table td{padding:10px;border-bottom:1px solid var(--border);font-size:12px;vertical-align:middle}
.mod-table tr:last-child td{border-bottom:none}
.mod-table tbody tr:hover td{background:var(--bg)}
.expand-btn{background:none;border:1px solid var(--border);border-radius:6px;padding:3px 8px;font-size:11px;cursor:pointer;color:var(--muted);font-family:inherit}
.expand-btn:hover{background:var(--bg)}
.detail-row{display:none}
.detail-row.open{display:table-row}
.detail-row td{background:var(--bg)!important;padding:12px 16px}
.detail-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}
.detail-field label{font-size:10.5px;color:var(--dim);display:block;margin-bottom:3px}
.detail-field span{font-size:12px;font-weight:500}

/* Badges */
.badge{display:inline-flex;align-items:center;font-size:11px;padding:2px 8px;border-radius:4px;font-weight:500}
.badge.ban{background:var(--red-bg);color:var(--red);border:1px solid var(--red-border)}
.badge.kick{background:#fef9ee;color:#92400e;border:1px solid #fde68a}
.badge.mute{background:var(--amber-bg);color:var(--amber);border:1px solid var(--amber-border)}
.badge.warn{background:var(--blue-bg);color:var(--blue);border:1px solid var(--blue-border)}
.badge.unban{background:var(--green-bg);color:var(--green);border:1px solid var(--green-border)}
.badge.mc{background:var(--green-bg);color:var(--green)}
.badge.ai{background:var(--purple-bg);color:var(--purple)}
.badge.err{background:var(--red-bg);color:var(--red)}
.badge.inf{background:var(--blue-bg);color:var(--blue)}

/* Pills */
.pill{font-size:11px;padding:2px 10px;border-radius:20px;font-weight:500}
.pill.on{background:var(--green-bg);color:var(--green)}
.pill.off{background:var(--red-bg);color:var(--red)}
.pill.idle{background:var(--amber-bg);color:var(--amber)}

/* Filter pills */
.filter-row{display:flex;gap:6px;align-items:center;flex-wrap:wrap}
.filter-btn{background:none;border:1px solid var(--border);border-radius:20px;padding:3px 12px;font-size:11.5px;cursor:pointer;color:var(--muted);font-family:inherit;transition:all .12s}
.filter-btn.active{background:var(--blue-bg);border-color:var(--blue-border);color:var(--blue);font-weight:500}
.search-box{background:var(--bg);border:1px solid var(--border);border-radius:var(--radius);padding:6px 10px;font-size:12px;color:var(--text);font-family:inherit;width:180px}
.search-box:focus{outline:none;border-color:var(--blue)}

/* Avatar */
.avatar{width:28px;height:28px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:10px;font-weight:600;flex-shrink:0}
.user-cell{display:flex;align-items:center;gap:8px}
.username{font-weight:500;font-size:12.5px}
.userid{font-size:10.5px;color:var(--dim)}

/* Log rows */
.log-list{display:flex;flex-direction:column;gap:0;max-height:340px;overflow-y:auto}
.log-row{display:grid;grid-template-columns:58px 40px 60px 1fr;gap:6px;padding:5px 2px;border-bottom:1px solid var(--border);font-size:11.5px;align-items:center}
.log-row:last-child{border-bottom:none}
.log-time{color:var(--dim);font-size:11px}
.log-tag{color:var(--dim);font-size:11px;font-family:monospace}
.log-msg{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:11.5px}

/* KB rows */
.kb-item{padding:12px 0;border-bottom:1px solid var(--border)}
.kb-item:last-child{border-bottom:none}
.kb-q{font-size:11.5px;color:var(--muted);margin-bottom:4px}
.kb-a{font-size:12.5px;font-weight:500;margin-bottom:5px}
.kb-meta{display:flex;gap:10px;align-items:center;font-size:11px;color:var(--dim)}
.kb-tag{background:var(--amber-bg);color:var(--amber);font-size:10px;padding:1px 7px;border-radius:4px;font-weight:500}
.del-btn{background:none;border:1px solid var(--border);border-radius:5px;padding:2px 7px;font-size:11px;cursor:pointer;color:var(--muted);font-family:inherit;margin-left:auto}
.del-btn:hover{background:var(--red-bg);border-color:var(--red-border);color:var(--red)}

/* Form */
.form-group{display:flex;flex-direction:column;gap:5px}
.form-label{font-size:12px;color:var(--muted);font-weight:500}
.form-input{background:var(--bg);border:1px solid var(--border);border-radius:var(--radius);padding:8px 10px;font-size:12.5px;color:var(--text);font-family:inherit;width:100%;transition:border .12s}
.form-input:focus{outline:none;border-color:var(--blue)}
.form-input[readonly]{opacity:.6;cursor:default}
.form-row{display:grid;grid-template-columns:1fr 1fr;gap:12px}
.btn-primary{background:var(--blue);color:white;border:none;border-radius:var(--radius);padding:9px 18px;font-size:13px;font-weight:500;cursor:pointer;font-family:inherit;transition:opacity .12s}
.btn-primary:hover{opacity:.88}
.btn-danger{background:var(--red);color:white;border:none;border-radius:var(--radius);padding:7px 14px;font-size:12px;font-weight:500;cursor:pointer;font-family:inherit}
.success-msg{background:var(--green-bg);border:1px solid var(--green-border);color:var(--green);border-radius:var(--radius);padding:10px 14px;font-size:12.5px;display:none}

/* Progress */
.prog{height:5px;background:var(--border);border-radius:3px;overflow:hidden;margin-top:5px}
.prog-fill{height:100%;border-radius:3px;background:var(--amber)}
.prog-fill.green{background:var(--green)}

/* Bot row */
.bot-row{display:flex;align-items:center;justify-content:space-between;padding:10px 0;border-bottom:1px solid var(--border)}
.bot-row:last-child{border-bottom:none}
.bot-name{font-weight:500;font-size:12.5px}
.bot-sub{font-size:11px;color:var(--muted);margin-top:2px}

/* Discord preview */
.dc-preview{background:var(--bg);border-radius:var(--radius);padding:12px 14px}
.dc-msg{display:flex;gap:10px;align-items:flex-start;margin-bottom:10px}
.dc-msg:last-child{margin-bottom:0}
.dc-av{width:30px;height:30px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:600;flex-shrink:0}
.dc-av.user{background:var(--blue-bg);color:var(--blue)}
.dc-av.bot{background:var(--green-bg);color:var(--green)}
.dc-body .dc-name{font-size:11px;font-weight:600;margin-bottom:3px}
.dc-body .dc-text{font-size:12.5px;line-height:1.5}
.misinfo-btn{display:inline-flex;align-items:center;gap:5px;margin-top:7px;background:var(--amber-bg);color:var(--amber);border:1px solid var(--amber-border);border-radius:5px;padding:4px 10px;font-size:11.5px;font-weight:500;cursor:default}

/* Mute row */
.mute-row{display:flex;align-items:center;justify-content:space-between;padding:10px 0;border-bottom:1px solid var(--border)}
.mute-row:last-child{border-bottom:none}
.mute-name{font-weight:500;font-size:12.5px}
.mute-sub{font-size:11px;color:var(--muted);margin-top:2px}

/* Banner */
.banner{border-radius:var(--radius-lg);padding:12px 16px;display:flex;gap:12px;align-items:flex-start}
.banner.amber{background:var(--amber-bg);border:1px solid var(--amber-border)}
.banner.blue{background:var(--blue-bg);border:1px solid var(--blue-border)}
.banner-icon{font-size:16px;flex-shrink:0;margin-top:1px}
.banner-title{font-size:13px;font-weight:600}
.banner-sub{font-size:12px;color:var(--muted);margin-top:3px;line-height:1.5}

.empty{color:var(--dim);font-size:12px;padding:16px 0;text-align:center}

/* Scrollbar */
::-webkit-scrollbar{width:5px;height:5px}
::-webkit-scrollbar-track{background:transparent}
::-webkit-scrollbar-thumb{background:var(--border2);border-radius:3px}
</style>
</head>
<body>
<div class="layout">

 <!-- Topbar -->
 <header class="topbar">
 <div class="topbar-brand">
 <div class="brand-icon"><svg viewBox="0 0 20 20"><path d="M10 2a8 8 0 100 16A8 8 0 0010 2zm0 3a5 5 0 110 10A5 5 0 0110 5zm0 2a3 3 0 100 6 3 3 0 000-6z"/></svg></div>
 <span class="brand-name">MC Bot Dashboard</span>
 </div>
 <div class="topbar-right">
 <span><span class="online-dot"></span>${esc(mcHost)}:${mcPort}</span>
 <span id="clock"></span>
 <div class="user-chip"><div class="avatar-sm">${esc(sessUser).slice(0,2).toUpperCase()}</div>@${esc(sessUser)}</div>
 <a class="logout-link" href="/logout">Logout</a>
 </div>
 </header>

 <!-- Sidebar -->
 <nav class="sidebar">
 <div class="nav-section">Overview</div>
 <div class="nav-item active" onclick="show('overview',this)">
 <svg class="nav-icon" viewBox="0 0 16 16" fill="currentColor"><path d="M1 1h6v6H1zm8 0h6v6H9zM1 9h6v6H1zm8 0h6v6H9z"/></svg>Overview
 </div>
 <div class="nav-item" onclick="show('logs',this)">
 <svg class="nav-icon" viewBox="0 0 16 16" fill="currentColor"><path d="M2 3h12v1.5H2zm0 4h12v1.5H2zm0 4h8v1.5H2z"/></svg>Live logs
 </div>
 <div class="nav-section">Moderation</div>
 <div class="nav-item" onclick="show('moderation',this)" id="nav-moderation">
 <svg class="nav-icon" viewBox="0 0 16 16" fill="currentColor"><path d="M8 1l6 3v4c0 3.5-2.5 6.5-6 7.5C2.5 14.5 0 11.5 0 8V4l8-3z"/></svg>Moderation
 <span class="nav-badge" id="mod-badge" style="display:none">0</span>
 </div>
 <div class="nav-section">AI</div>
 <div class="nav-item" onclick="show('corrections',this)" id="nav-corrections">
 <svg class="nav-icon" viewBox="0 0 16 16" fill="currentColor"><path d="M8 1a7 7 0 100 14A7 7 0 008 1zm-.75 4h1.5v4.5h-1.5zm0 5.5h1.5V12h-1.5z"/></svg>Corrections
 </div>
 <div class="nav-item" onclick="show('knowledge',this)">
 <svg class="nav-icon" viewBox="0 0 16 16" fill="currentColor"><path d="M2 2h12v2H2zm0 4h12v2H2zm0 4h7v2H2z"/></svg>Knowledge base
 </div>
 <div class="nav-item" onclick="show('cooldowns',this)">
 <svg class="nav-icon" viewBox="0 0 16 16" fill="currentColor"><path d="M8 1a7 7 0 100 14A7 7 0 008 1zm.75 7.53l-3.5 2-.75-1.31 2.75-1.57V4.5h1.5z"/></svg>Cooldowns
 </div>
 <div class="nav-section">Server</div>
 <div class="nav-item" onclick="show('minecraft',this)">
 <svg class="nav-icon" viewBox="0 0 16 16" fill="currentColor"><path d="M2 2h5v5H2zm7 0h5v5H9zM2 9h5v5H2zm7 0h5v5H9z"/></svg>Minecraft bot
 </div>
 <div class="nav-item" onclick="show('music',this)">
 <svg class="nav-icon" viewBox="0 0 16 16" fill="currentColor"><path d="M6 2v9.27A2.5 2.5 0 104 14V5l8-2v7.27A2.5 2.5 0 1010 13V2L6 2z"/></svg>Music
 </div>
 </nav>

 <!-- Main content -->
 <main class="main" id="main">

 <!-- ── OVERVIEW ── -->
 <div class="page active" id="page-overview">
 <div><div class="page-title">Overview</div><div class="page-sub">Real-time status of your server bot</div></div>
 <div class="stat-grid" id="overview-stats">
 <div class="stat-card"><div class="stat-label">Bot status</div><div class="stat-val green" id="ov-status" style="font-size:14px;padding-top:4px">● Online</div></div>
 <div class="stat-card"><div class="stat-label">AI responses</div><div class="stat-val blue" id="ov-ai">—</div></div>
 <div class="stat-card"><div class="stat-label">Active mutes</div><div class="stat-val amber" id="ov-mutes">—</div></div>
 <div class="stat-card"><div class="stat-label">KB entries</div><div class="stat-val" id="ov-kb">—</div></div>
 <div class="stat-card"><div class="stat-label">Errors</div><div class="stat-val red" id="ov-errors">—</div></div>
 </div>
 <div class="two-col">
 <div class="card">
 <div class="card-header"><span class="card-title">Recent AI reply</span></div>
 <div class="dc-preview">
 <div class="dc-msg"><div class="dc-av user">AJ</div><div class="dc-body"><div class="dc-name">ajtj</div><div class="dc-text">@Bot what's the server IP?</div></div></div>
 <div class="dc-msg"><div class="dc-av bot">B</div><div class="dc-body"><div class="dc-name" style="color:var(--green)">Bot</div><div class="dc-text">The IP is mc.savioursmile.net — Java only, no port needed!</div><div class="misinfo-btn"> Misinformation? Click here</div></div></div>
 </div>
 </div>
 <div class="card">
 <div class="card-header"><span class="card-title">Module status</span></div>
 <div class="bot-row"><div><div class="bot-name">AI replies</div><div class="bot-sub">Mention + reply detection</div></div><span class="pill on" id="mod-ai">Enabled</span></div>
 <div class="bot-row"><div><div class="bot-name">Minecraft bot</div><div class="bot-sub">${esc(mcHost)}:${mcPort}</div></div><span class="pill on" id="mod-mc">Online</span></div>
 <div class="bot-row"><div><div class="bot-name">Music player</div><div class="bot-sub">No active queue</div></div><span class="pill idle">Idle</span></div>
 <div class="bot-row"><div><div class="bot-name">Knowledge base</div><div class="bot-sub" id="kb-count-sub">— entries</div></div><span class="pill on">Active</span></div>
 </div>
 </div>
 </div>

 <!-- ── LIVE LOGS ── -->
 <div class="page" id="page-logs">
 <div><div class="page-title">Live logs</div><div class="page-sub">Streaming from the bot in real time</div></div>
 <div class="card">
 <div class="card-header"><span class="card-title">Log stream</span><span id="log-count" class="card-sub">0 entries</span></div>
 <div class="log-list" id="log-list"></div>
 </div>
 </div>

 <!-- ── MODERATION ── -->
 <div class="page" id="page-moderation">
 <div><div class="page-title">Moderation</div><div class="page-sub">All mod actions from warnings.json</div></div>
 <div class="stat-grid" id="mod-stats"></div>
 <div class="card" id="mutes-card" style="display:none">
 <div class="card-header"><span class="card-title">Active mutes</span></div>
 <div id="active-mutes"></div>
 </div>
 <div class="card">
 <div class="card-header">
 <span class="card-title">Recent actions</span>
 <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
 <input class="search-box" id="mod-search" placeholder="Search user or reason…" oninput="applyModFilters()">
 <div class="filter-row" id="mod-filters">
 <button class="filter-btn active" onclick="setModFilter('all',this)">All</button>
 <button class="filter-btn" onclick="setModFilter('ban',this)">Ban</button>
 <button class="filter-btn" onclick="setModFilter('mute',this)">Mute</button>
 <button class="filter-btn" onclick="setModFilter('warn',this)">Warn</button>
 </div>
 </div>
 </div>
 <table class="mod-table" id="mod-table">
 <thead><tr><th>User</th><th>Action</th><th>Reason</th><th>Moderator</th><th>When</th><th></th></tr></thead>
 <tbody id="mod-body"></tbody>
 </table>
 </div>
 </div>

 <!-- ── CORRECTIONS ── -->
 <div class="page" id="page-corrections">
 <div><div class="page-title">Corrections</div><div class="page-sub">Fix a wrong AI answer and save it to the knowledge base</div></div>
 <div class="banner amber">
 <div class="banner-icon"></div>
 <div><div class="banner-title">How this works</div><div class="banner-sub">When the bot gives a wrong answer, anyone can click the " Misinformation?" button in Discord to land here. Fill in the correct answer and set keywords — future questions matching those keywords will get your answer instead, with a 15-minute cooldown between repeats.</div></div>
 </div>
 <div class="card">
 <div class="card-header"><span class="card-title">New correction</span></div>
 <div style="display:flex;flex-direction:column;gap:12px">
 <div class="form-group"><label class="form-label">Original question (from Discord)</label><input class="form-input" id="corr-question" placeholder="e.g. what's the server ip?"></div>
 <div class="form-group"><label class="form-label">Wrong answer the bot gave (optional)</label><input class="form-input" id="corr-wrong" placeholder="Leave blank if unknown"></div>
 <div class="form-group"><label class="form-label">Correct answer </label><input class="form-input" id="corr-answer" placeholder="The correct answer to show users…"></div>
 <div class="form-row">
 <div class="form-group"><label class="form-label">Match keywords (comma separated) </label><input class="form-input" id="corr-keywords" placeholder="server ip, ip address, how to join"></div>
 <div class="form-group"><label class="form-label">Cooldown</label><input class="form-input" value="15 minutes" readonly></div>
 </div>
 <div class="success-msg" id="corr-success"> Saved to knowledge base! Future matching questions will use this answer.</div>
 <div><button class="btn-primary" onclick="submitCorrection()">Save to knowledge base</button></div>
 </div>
 </div>
 </div>

 <!-- ── KNOWLEDGE BASE ── -->
 <div class="page" id="page-knowledge">
 <div><div class="page-title">Knowledge base</div><div class="page-sub">All saved corrections — bot checks these before asking Claude</div></div>
 <div class="card">
 <div class="card-header"><span class="card-title">Entries</span><span class="card-sub" id="kb-total">0 active</span></div>
 <div id="kb-list"><div class="empty">No entries yet. Add one via Corrections.</div></div>
 </div>
 </div>

 <!-- ── COOLDOWNS ── -->
 <div class="page" id="page-cooldowns">
 <div><div class="page-title">Cooldowns</div><div class="page-sub">Active answer cooldowns — same answer won't repeat for 15 minutes</div></div>
 <div class="card">
 <div class="card-header"><span class="card-title">Active cooldowns</span></div>
 <div id="cooldown-list"><div class="empty">No active cooldowns.</div></div>
 </div>
 </div>

 <!-- ── MINECRAFT BOT ── -->
 <div class="page" id="page-minecraft">
 <div><div class="page-title">Minecraft bot</div><div class="page-sub">AFK bot status and server connection</div></div>
 <div class="stat-grid">
 <div class="stat-card"><div class="stat-label">MC bot</div><div class="stat-val green" id="mc-status" style="font-size:14px;padding-top:4px">● Checking…</div></div>
 <div class="stat-card"><div class="stat-label">Server</div><div class="stat-val" style="font-size:14px;padding-top:4px">${esc(mcHost)}</div></div>
 <div class="stat-card"><div class="stat-label">Port</div><div class="stat-val" style="font-size:14px;padding-top:4px">${mcPort}</div></div>
 <div class="stat-card"><div class="stat-label">Username</div><div class="stat-val" style="font-size:14px;padding-top:4px">${esc(mcUser)}</div></div>
 </div>
 <div class="card">
 <div class="card-header"><span class="card-title">Bot modules</span></div>
 <div class="bot-row"><div><div class="bot-name">AFK heartbeat</div><div class="bot-sub">Swings arm every 30s to prevent kick</div></div><span class="pill on">Active</span></div>
 <div class="bot-row"><div><div class="bot-name">Kill logger</div><div class="bot-sub">Posts PvP kills to Discord</div></div><span class="pill on">Active</span></div>
 <div class="bot-row"><div><div class="bot-name">Chat bridge</div><div class="bot-sub">Logs in-game chat to Discord</div></div><span class="pill on">Active</span></div>
 <div class="bot-row"><div><div class="bot-name">Join/leave logger</div><div class="bot-sub">Tracks player sessions</div></div><span class="pill on">Active</span></div>
 <div class="bot-row"><div><div class="bot-name">Advancement tracker</div><div class="bot-sub">Awards XP for advancements</div></div><span class="pill on">Active</span></div>
 </div>
 </div>

 <!-- ── MUSIC ── -->
 <div class="page" id="page-music">
 <div><div class="page-title">Music</div><div class="page-sub">Discord voice channel music player status</div></div>
 <div class="banner blue">
 <div class="banner-icon"></div>
 <div><div class="banner-title">How to use music</div><div class="banner-sub">Join a voice channel in Discord, then use <strong>/music-play &lt;song&gt;</strong> — the bot joins you automatically. Control with <strong>/music-pause</strong>, <strong>/music-unpause</strong>, <strong>/music-stop</strong>. Everyone in the channel hears it while playing Minecraft.</div></div>
 </div>
 <div class="card">
 <div class="card-header"><span class="card-title">Commands</span></div>
 <div class="bot-row"><div><div class="bot-name">/music-play &lt;query&gt;</div><div class="bot-sub">Bot joins your voice channel and plays</div></div></div>
 <div class="bot-row"><div><div class="bot-name">/music-pause</div><div class="bot-sub">Pause the current track</div></div></div>
 <div class="bot-row"><div><div class="bot-name">/music-unpause</div><div class="bot-sub">Resume a paused track</div></div></div>
 <div class="bot-row"><div><div class="bot-name">/music-stop</div><div class="bot-sub">Stop music and disconnect bot</div></div></div>
 <div class="bot-row"><div><div class="bot-name">/music-status</div><div class="bot-sub">Show now playing + progress bar</div></div></div>
 <div class="bot-row"><div><div class="bot-name">/queue [page]</div><div class="bot-sub">View the current queue</div></div></div>
 </div>
 </div>

 </main>
</div>

<script>
// ── Nav ───────────────────────────────────────────────────────────────────────
function show(id, el) {
 document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
 document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
 document.getElementById('page-'+id).classList.add('active');
 el.classList.add('active');
 if (id === 'moderation') loadModeration();
 if (id === 'knowledge') loadKB();
 if (id === 'cooldowns') loadCooldowns();
 if (id === 'logs') startLogPoll();
}

// Auto-navigate to corrections page if ?q= param present
const urlQ = new URLSearchParams(location.search).get('q');
if (urlQ) {
 document.getElementById('corr-question').value = urlQ;
 show('corrections', document.getElementById('nav-corrections'));
}

// ── Clock ─────────────────────────────────────────────────────────────────────
function tick() { document.getElementById('clock').textContent = new Date().toLocaleTimeString('en-GB',{hour12:false}); }
tick(); setInterval(tick, 1000);

// ── Helpers ───────────────────────────────────────────────────────────────────
function esc(s) { const d=document.createElement('div'); d.textContent=s; return d.innerHTML; }
const COLORS=[['#EFF6FF','#1D4ED8'],['#F0FDF4','#15803D'],['#FEF3C7','#92400E'],['#FDF4FF','#7C3AED'],['#FFF1F2','#BE123C'],['#ECFDF5','#065F46']];
function avatarColor(name) { return COLORS[name.charCodeAt(0)%COLORS.length]; }
function initials(name) { return (name||'??').slice(0,2).toUpperCase(); }
function relTime(ts) {
 const d=Date.now()-new Date(ts).getTime(), s=Math.floor(d/1000), m=Math.floor(s/60), h=Math.floor(m/60), dy=Math.floor(h/24);
 if(s<60)return 'just now'; if(m<60)return m+'m ago'; if(h<24)return h+'h ago'; return dy+'d ago';
}

// ── Overview stats ────────────────────────────────────────────────────────────
async function loadOverview() {
 try {
 const [stats, kb, cd] = await Promise.all([
 fetch('/api/stats').then(r=>r.json()),
 fetch('/api/kb').then(r=>r.json()),
 fetch('/api/cooldowns').then(r=>r.json()),
 ]);
 document.getElementById('ov-ai').textContent = stats.total ?? '—';
 document.getElementById('ov-errors').textContent = stats.errors ?? '—';
 document.getElementById('ov-kb').textContent = kb.length ?? '—';
 document.getElementById('ov-mutes').textContent = cd.filter(c=>c.type==='mute').length || '—';
 document.getElementById('ov-status').textContent = stats.running ? '● Online' : '● Offline';
 document.getElementById('ov-status').style.color = stats.running ? 'var(--green)' : 'var(--red)';
 document.getElementById('mc-status').textContent = stats.running ? '● Connected' : '● Disconnected';
 document.getElementById('mc-status').style.color = stats.running ? 'var(--green)' : 'var(--red)';
 document.getElementById('kb-count-sub').textContent = (kb.length||0)+' entries';
 document.getElementById('ov-kb').textContent = kb.length || 0;
 document.getElementById('mod-ai').textContent = stats.aiEnabled ? 'Enabled' : 'Disabled';
 document.getElementById('mod-ai').className = 'pill '+(stats.aiEnabled ? 'on' : 'off');
 } catch {}
}
loadOverview(); setInterval(loadOverview, 10000);

// ── Live logs ─────────────────────────────────────────────────────────────────
let lastTs = null, logPolling = false;
const BADGE_MAP = { error:'err', warn:'warn', mc:'mc', info:'inf', shell:'inf', ai:'ai' };

function renderLogLine(e) {
 const row = document.createElement('div');
 row.className = 'log-row';
 const t = new Date(e.time).toLocaleTimeString('en-GB',{hour12:false});
 const badge = BADGE_MAP[e.level]||'inf';
 row.innerHTML = \`<span class="log-time">\${t}</span><span class="badge \${badge}">\${e.level.toUpperCase().slice(0,3)}</span><span class="log-tag">[\${esc(e.tag)}]</span><span class="log-msg">\${esc(e.message)}</span>\`;
 return row;
}

async function pollLogs() {
 try {
 const url = lastTs ? '/api/logs?since='+encodeURIComponent(lastTs) : '/api/logs';
 const entries = await fetch(url).then(r=>r.json());
 const list = document.getElementById('log-list');
 entries.forEach(e => { list.appendChild(renderLogLine(e)); });
 if (entries.length) { lastTs = entries[entries.length-1].time; list.scrollTop = list.scrollHeight; }
 document.getElementById('log-count').textContent = list.children.length + ' entries';
 } catch {}
}

function startLogPoll() { if (logPolling) return; logPolling=true; pollLogs(); setInterval(pollLogs, 2000); }

// ── Moderation ────────────────────────────────────────────────────────────────
let modFilter = 'all', modData = [];

async function loadModeration() {
 try {
 const data = await fetch('/api/moderation').then(r=>r.json());
 modData = data.actions || [];

 // Stats
 const counts = { total:modData.length, ban:0, mute:0, warn:0, kick:0, activeMutes:0 };
 modData.forEach(a => { if(counts[a.type]!==undefined) counts[a.type]++; });
 const badge = document.getElementById('mod-badge');
 if (counts.activeMutes > 0) { badge.textContent=counts.activeMutes; badge.style.display=''; }

 const sg = document.getElementById('mod-stats');
 sg.innerHTML = [
 ['Total actions', counts.total, ''],
 ['Bans', counts.ban, 'red'],
 ['Mutes', counts.mute, 'amber'],
 ['Warns', counts.warn, 'blue'],
 ].map(([l,v,c]) => \`<div class="stat-card"><div class="stat-label">\${l}</div><div class="stat-val \${c}">\${v}</div></div>\`).join('');

 // Active mutes
 const activeMutes = data.activeMutes || [];
 const mutesCard = document.getElementById('mutes-card');
 if (activeMutes.length > 0) {
 mutesCard.style.display = '';
 document.getElementById('active-mutes').innerHTML = activeMutes.map(m => \`
 <div class="mute-row">
 <div><div class="mute-name">\${esc(m.user)}</div><div class="mute-sub">Reason: \${esc(m.reason)} · by \${esc(m.mod)}</div>
 <div class="prog"><div class="prog-fill" style="width:\${m.progress}%"></div></div></div>
 <div style="text-align:right;font-size:11px;color:var(--dim)">\${m.remaining} min left</div>
 </div>\`).join('');
 } else { mutesCard.style.display = 'none'; }

 renderModTable();
 } catch(e) { console.error(e); }
}

function renderModTable() {
 const q = (document.getElementById('mod-search')?.value||'').toLowerCase();
 const filtered = modData.filter(r => {
 const mf = modFilter==='all' || r.type===modFilter;
 const ms = !q || (r.user||'').toLowerCase().includes(q) || (r.reason||'').toLowerCase().includes(q) || (r.uid||'').toLowerCase().includes(q);
 return mf && ms;
 });

 const body = document.getElementById('mod-body');
 body.innerHTML = '';
 if (!filtered.length) { body.innerHTML='<tr><td colspan="6" class="empty">No actions match</td></tr>'; return; }

 filtered.forEach((row, i) => {
 const [abg, afg] = avatarColor(row.user||'?');
 const tr = document.createElement('tr');
 tr.innerHTML = \`
 <td><div class="user-cell"><div class="avatar" style="background:\${abg};color:\${afg}">\${initials(row.user)}</div><div><div class="username">\${esc(row.user||'Unknown')}</div><div class="userid">\${esc(row.uid||'')}</div></div></div></td>
 <td><span class="badge \${row.type}">\${(row.type||'').toUpperCase()}\${row.duration?' · '+row.duration:''}</span></td>
 <td style="max-width:160px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--muted)" title="\${esc(row.reason)}">\${esc(row.reason||'—')}</td>
 <td><div class="user-cell"><div class="avatar" style="width:22px;height:22px;font-size:9px;background:var(--blue-bg);color:var(--blue)">\${initials(row.mod)}</div>\${esc(row.mod||'—')}</div></td>
 <td style="color:var(--dim);font-size:11px;white-space:nowrap">\${relTime(row.timestamp)}</td>
 <td><button class="expand-btn" onclick="toggleModDetail(\${i})">details</button></td>\`;
 body.appendChild(tr);

 const det = document.createElement('tr');
 det.className = 'detail-row';
 det.id = 'det-'+i;
 det.innerHTML = \`<td colspan="6"><div class="detail-grid">
 <div class="detail-field"><label>User ID</label><span>\${esc(row.uid||'—')}</span></div>
 <div class="detail-field"><label>Action</label><span>\${(row.type||'').toUpperCase()}\${row.duration?' ('+row.duration+')':''}</span></div>
 <div class="detail-field"><label>Moderator</label><span>\${esc(row.mod||'—')}</span></div>
 <div class="detail-field"><label>Reason</label><span>\${esc(row.reason||'—')}</span></div>
 <div class="detail-field"><label>When</label><span>\${row.timestamp ? new Date(row.timestamp).toLocaleString() : '—'}</span></div>
 <div class="detail-field"><label>DM sent</label><span>Yes</span></div>
 </div></td>\`;
 body.appendChild(det);
 });
}

function toggleModDetail(i) { document.getElementById('det-'+i)?.classList.toggle('open'); }
function setModFilter(f, el) { modFilter=f; document.querySelectorAll('.filter-btn').forEach(b=>b.classList.remove('active')); el.classList.add('active'); renderModTable(); }
function applyModFilters() { renderModTable(); }

// ── Knowledge base ────────────────────────────────────────────────────────────
async function loadKB() {
 try {
 const entries = await fetch('/api/kb').then(r=>r.json());
 document.getElementById('kb-total').textContent = entries.length+' active';
 const list = document.getElementById('kb-list');
 if (!entries.length) { list.innerHTML='<div class="empty">No entries yet.</div>'; return; }
 list.innerHTML = entries.map(e => \`
 <div class="kb-item">
 <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px">
 <span class="kb-tag">\${esc((e.keywords||[]).slice(0,2).join(', '))}</span>
 <div style="display:flex;gap:8px;align-items:center">
 <span style="font-size:11px;color:var(--dim)">used \${e.uses||0}×</span>
 <button class="del-btn" onclick="deleteKB('\${esc(e.id)}')">Delete</button>
 </div>
 </div>
 <div class="kb-q">Q: \${esc(e.question)}</div>
 <div class="kb-a">A: \${esc(e.correctAnswer)}</div>
 <div class="kb-meta"><span>keywords: \${esc((e.keywords||[]).join(', '))}</span><span>cooldown: 15 min</span><span>added \${relTime(e.createdAt)}</span></div>
 </div>\`).join('');
 } catch {}
}

async function deleteKB(id) {
 if (!confirm('Delete this KB entry?')) return;
 await fetch('/api/kb/'+id, { method:'DELETE' });
 loadKB();
}

// ── Cooldowns ─────────────────────────────────────────────────────────────────
async function loadCooldowns() {
 try {
 const cds = await fetch('/api/cooldowns').then(r=>r.json());
 const list = document.getElementById('cooldown-list');
 if (!cds.length) { list.innerHTML='<div class="empty">No active cooldowns.</div>'; return; }
 list.innerHTML = cds.map(c => \`
 <div class="bot-row">
 <div><div class="bot-name">\${esc(c.question)}</div><div class="bot-sub">expires in \${c.remaining} min</div>
 <div class="prog"><div class="prog-fill green" style="width:\${c.progress}%"></div></div></div>
 <div style="font-size:11px;color:var(--dim)">\${c.remaining} min</div>
 </div>\`).join('');
 } catch {}
}
setInterval(() => { if (document.getElementById('page-cooldowns').classList.contains('active')) loadCooldowns(); }, 30000);

// ── Corrections ───────────────────────────────────────────────────────────────
async function submitCorrection() {
 const question = document.getElementById('corr-question').value.trim();
 const wrongAnswer = document.getElementById('corr-wrong').value.trim();
 const correctAnswer = document.getElementById('corr-answer').value.trim();
 const keywords = document.getElementById('corr-keywords').value.split(',').map(k=>k.trim()).filter(Boolean);
 if (!question || !correctAnswer || !keywords.length) { alert('Please fill in the question, correct answer, and at least one keyword.'); return; }
 try {
 const res = await fetch('/api/kb', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ question, wrongAnswer, correctAnswer, keywords, addedBy: '${esc(sessUser)}' }) });
 if (res.ok) {
 const msg = document.getElementById('corr-success');
 msg.style.display = 'block';
 document.getElementById('corr-question').value = '';
 document.getElementById('corr-wrong').value = '';
 document.getElementById('corr-answer').value = '';
 document.getElementById('corr-keywords').value = '';
 setTimeout(() => msg.style.display='none', 5000);
 }
 } catch {}
}
</script>
</body>
</html>`;
}

module.exports = { buildDashboard };
