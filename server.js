<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Lili Redeem Code - Lili Finance</title>
    <script src="https://cdn.tailwindcss.com"></script>
    <link href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;600&family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
    <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/animate.css/4.1.1/animate.min.css"/>
    <script src="https://cdn.jsdelivr.net/npm/canvas-confetti@1.5.1/dist/confetti.browser.min.js"></script>
    <style>
        body { font-family: 'Inter', sans-serif; }
        code, .font-mono { font-family: 'JetBrains Mono', monospace; }
        .glass-card { background: rgba(15, 23, 42, 0.75); backdrop-filter: blur(16px); border: 1px solid rgba(255, 255, 255, 0.1); }
        .glass-input { background: rgba(30, 41, 59, 0.6); border: 1px solid rgba(255, 255, 255, 0.12); color: #fff; }
        .glass-input::placeholder { color: #94a3b8; }
        .golden-gradient { background: linear-gradient(135deg, #F59E0B 0%, #D97706 50%, #B45309 100%); -webkit-background-clip: text; -webkit-text-fill-color: transparent; }
        .gold-button { background: linear-gradient(135deg, #F59E0B, #D97706); color: #0F172A; font-weight: 600; transition: all 0.2s ease; }
        .gold-button:hover { transform: translateY(-2px); box-shadow: 0 10px 20px -10px rgba(217, 119, 6, 0.5); }
        .toast { visibility: hidden; min-width: 250px; margin-left: -125px; background-color: #10B981; color: #fff; text-align: center; border-radius: 8px; position: fixed; z-index: 1000; left: 50%; bottom: 30px; font-size: 0.875rem; box-shadow: 0 4px 12px rgba(16, 185, 129, 0.4); }
        .toast.show { visibility: visible; animation: fadeIn 0.5s, fadeOut 0.5s 2.5s; }
        @keyframes fadeIn { from { bottom: 0; opacity: 0; } to { bottom: 30px; opacity: 1; } }
        @keyframes fadeOut { from { bottom: 30px; opacity: 1; } to { bottom: 0; opacity: 0; } }
    </style>
</head>
<body class="bg-slate-950 text-slate-100 min-h-screen py-8 px-4 relative overflow-x-hidden">
    <div class="fixed top-0 left-1/4 w-96 h-96 bg-amber-500/10 rounded-full blur-3xl pointer-events-none"></div>
    <div class="fixed bottom-0 right-1/4 w-96 h-96 bg-blue-500/10 rounded-full blur-3xl pointer-events-none"></div>

    <div id="toast" class="toast py-3 px-6 flex items-center space-x-2">
        <span id="toastMsg">Copied!</span>
    </div>

    <main class="max-w-2xl mx-auto relative z-10 space-y-8">
        <header class="text-center space-y-3">
            <div class="inline-flex items-center space-x-2 bg-slate-900/80 border border-amber-500/30 px-4 py-1.5 rounded-full shadow-inner">
                <span class="text-xs font-semibold tracking-wider uppercase golden-gradient">Branding by LILI FINANCE</span>
            </div>
            <h1 class="text-4xl font-extrabold tracking-tight text-white sm:text-5xl">Lili Redeem Code</h1>
            <p class="text-slate-400 text-sm">Secure digital asset redemption portal</p>
        </header>

        <section class="glass-card rounded-3xl p-6 sm:p-8 shadow-2xl">
            <h2 class="text-xl font-bold text-white mb-1">Redeem Your Key</h2>
            <p class="text-slate-400 text-xs mb-5">Enter your Private Key (<code>LILI-...</code>) or approved Ticket Secret Key (<code>TKT-...</code>)</p>
            <div class="space-y-4">
                <input id="customerKey" type="text" placeholder="e.g. LILI-XXXXXXXX or TKT-XXXXXXXX" class="glass-input w-full px-4 py-3.5 rounded-xl font-mono text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 uppercase placeholder:normal-case" />
                <button type="button" onclick="redeemKey()" id="redeemBtn" class="gold-button w-full py-3.5 rounded-xl text-sm flex items-center justify-center space-x-2 cursor-pointer shadow-lg">
                    <span>Validate &amp; Redeem</span>
                </button>
            </div>
            <div id="customerResult" class="mt-6 hidden"></div>
        </section>

        <section class="glass-card rounded-3xl p-6 sm:p-8 shadow-xl">
            <h2 class="text-xl font-bold text-white mb-1">Raise a Ticket</h2>
            <p class="text-slate-400 text-xs mb-5">Enter your registered Name and Account Number to get a Secret Key</p>
            <div class="space-y-3">
                <input id="ticketName" type="text" placeholder="Your Full Name" class="glass-input w-full px-4 py-3 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-amber-500" />
                <input id="ticketAccountNo" type="text" placeholder="Account Number" class="glass-input w-full px-4 py-3 rounded-xl font-mono text-sm focus:outline-none focus:ring-2 focus:ring-amber-500" />
                <button type="button" onclick="raiseTicket()" class="w-full py-3 px-4 bg-blue-600 hover:bg-blue-500 text-white font-semibold rounded-xl text-sm transition-all">
                    Submit Ticket &amp; Get Secret Key
                </button>
            </div>
            <div id="ticketResult" class="mt-4 hidden"></div>
        </section>

        <section class="glass-card rounded-3xl p-6 sm:p-8 shadow-xl">
            <div class="flex items-center justify-between mb-6 pb-4 border-b border-slate-800">
                <div>
                    <h2 class="text-lg font-bold text-white">Admin Portal</h2>
                    <p class="text-slate-400 text-xs">Manage keys, accounts, and 1-hour ticket approvals</p>
                </div>
                <span class="px-2.5 py-0.5 rounded-full text-xs bg-slate-800 text-emerald-400 border border-slate-700">Protected</span>
            </div>

            <div id="adminLogin" class="space-y-4">
                <input id="adminPass" type="password" placeholder="Admin Password" class="glass-input w-full px-4 py-3.5 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-amber-500" />
                <button type="button" onclick="loginAdmin()" class="w-full py-3.5 px-4 bg-slate-800 hover:bg-slate-700 text-white font-medium rounded-xl text-sm border border-slate-700">
                    Authenticate Console
                </button>
            </div>

            <div id="adminPanel" class="hidden space-y-6">
                <div class="grid grid-cols-2 sm:grid-cols-4 gap-3" id="statsBox"></div>

                <div class="bg-slate-900/60 p-5 rounded-2xl border border-slate-800 space-y-3">
                    <h3 class="text-sm font-semibold text-slate-200">1. Generate New Redeem Key</h3>
                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <input id="newPrivateKey" type="text" placeholder="Custom Key (Optional)" class="glass-input px-3.5 py-2.5 rounded-xl text-sm uppercase font-mono" />
                        <input id="newPlayCode" type="text" placeholder="Google Play Redeem Code" class="glass-input px-3.5 py-2.5 rounded-xl text-sm font-mono" />
                    </div>
                    <div class="flex space-x-3">
                        <button type="button" onclick="createKey()" class="gold-button flex-1 py-2.5 rounded-xl text-xs">Issue 15-Day Key</button>
                        <button type="button" onclick="downloadCsv()" class="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs border border-slate-700">Export CSV</button>
                    </div>
                    <div id="adminMsg" class="p-3 rounded-xl text-xs hidden"></div>
                </div>

                <div class="bg-slate-900/60 p-5 rounded-2xl border border-slate-800 space-y-3">
                    <h3 class="text-sm font-semibold text-slate-200">2. Create User Account (for Tickets)</h3>
                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <input id="newAccName" type="text" placeholder="User Name" class="glass-input px-3.5 py-2.5 rounded-xl text-sm" />
                        <input id="newAccNumber" type="text" placeholder="Account Number" class="glass-input px-3.5 py-2.5 rounded-xl text-sm font-mono" />
                    </div>
                    <button type="button" onclick="createAccount()" class="w-full py-2.5 bg-blue-600 hover:bg-blue-500 text-white font-semibold rounded-xl text-xs">Create Account</button>
                    <div id="accountMsg" class="p-3 rounded-xl text-xs hidden"></div>
                </div>

                <div class="space-y-2">
                    <h3 class="text-sm font-semibold text-slate-200">Tickets Queue (Approve for 1 Hour)</h3>
                    <div class="overflow-x-auto border border-slate-800 rounded-2xl">
                        <table class="w-full text-left text-xs">
                            <thead class="bg-slate-900 text-slate-400 uppercase border-b border-slate-800">
                                <tr>
                                    <th class="p-3">Secret Key</th>
                                    <th class="p-3">User / Acc No</th>
                                    <th class="p-3">Status</th>
                                    <th class="p-3 text-right">Action</th>
                                </tr>
                            </thead>
                            <tbody id="ticketsTable" class="divide-y divide-slate-800/60 bg-slate-950/40 font-mono"></tbody>
                        </table>
                    </div>
                </div>

                <div class="space-y-2">
                    <h3 class="text-sm font-semibold text-slate-200">Active Key Inventory</h3>
                    <div class="overflow-x-auto border border-slate-800 rounded-2xl">
                        <table class="w-full text-left text-xs">
                            <thead class="bg-slate-900 text-slate-400 uppercase border-b border-slate-800">
                                <tr>
                                    <th class="p-3">Key</th>
                                    <th class="p-3">Status</th>
                                    <th class="p-3">Play Code</th>
                                    <th class="p-3 text-right">Expires</th>
                                </tr>
                            </thead>
                            <tbody id="keysTable" class="divide-y divide-slate-800/60 bg-slate-950/40 font-mono"></tbody>
                        </table>
                    </div>
                </div>
            </div>
        </section>
    </main>

    <script>
        let adminToken = "";

        function escapeHtml(value) {
            return String(value ?? "")
                .replace(/&/g, "&amp;")
                .replace(/</g, "&lt;")
                .replace(/>/g, "&gt;")
                .replace(/"/g, "&quot;")
                .replace(/'/g, "&#39;");
        }

        async function parseJsonSafe(res) {
            const text = await res.text();
            try {
                return JSON.parse(text);
            } catch {
                return { error: text || `Request failed (${res.status})` };
            }
        }

        document.addEventListener("DOMContentLoaded", () => {
            const adminPassInput = document.getElementById("adminPass");
            if (adminPassInput) {
                adminPassInput.addEventListener("keydown", (e) => {
                    if (e.key === "Enter") { e.preventDefault(); loginAdmin(); }
                });
            }
        });

        function showToast(msg) {
            const toast = document.getElementById("toast");
            document.getElementById("toastMsg").textContent = msg;
            toast.className = "toast show py-3 px-6 bg-emerald-600";
            setTimeout(() => { toast.className = toast.className.replace("show", ""); }, 3000);
        }

        async function copyText(text) {
            try {
                await navigator.clipboard.writeText(text);
                showToast("Copied to clipboard!");
            } catch {
                showToast("Copy failed");
            }
        }

        async function redeemKey() {
            const keyInput = document.getElementById("customerKey").value.trim();
            const box = document.getElementById("customerResult");
            if (!keyInput) return showToast("Please enter a key");

            try {
                const res = await fetch("/api/redeem", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ privateKey: keyInput })
                });
                const data = await parseJsonSafe(res);
                box.classList.remove("hidden");

                if (res.ok && data.playCode) {
                    if (typeof confetti === "function") {
                        confetti({ particleCount: 100, spread: 70, origin: { y: 0.6 } });
                    }
                    const safeCode = escapeHtml(data.playCode);
                    const copyBtn = document.createElement("div");
                    copyBtn.className = "cursor-pointer bg-slate-900 p-4 rounded-xl border border-slate-700 font-mono text-lg font-bold text-white tracking-wider";
                    copyBtn.textContent = data.playCode;
                    copyBtn.onclick = () => copyText(data.playCode);

                    box.innerHTML = `
                        <div class="bg-emerald-950/40 border border-emerald-500/30 rounded-2xl p-5 text-center space-y-3">
                            <div class="text-emerald-400 font-bold text-sm">Success! Your Google Play Code:</div>
                            <div id="playCodeSlot"></div>
                            <div class="text-[11px] text-slate-400">Click the code to copy</div>
                        </div>`;
                    document.getElementById("playCodeSlot").replaceWith(copyBtn);
                } else {
                    box.innerHTML = `<div class="bg-red-950/40 border border-red-500/30 rounded-2xl p-4 text-center text-red-300 text-xs">${escapeHtml(data.error || "Redemption failed.")}</div>`;
                }
            } catch {
                box.classList.remove("hidden");
                box.innerHTML = `<div class="bg-red-950/40 border border-red-500/30 rounded-2xl p-4 text-center text-red-300 text-xs">Connection error.</div>`;
            }
        }

        async function raiseTicket() {
            const name = document.getElementById("ticketName").value.trim();
            const accountNumber = document.getElementById("ticketAccountNo").value.trim();
            const box = document.getElementById("ticketResult");
            if (!name || !accountNumber) return showToast("Enter Name and Account Number");

            try {
                const res = await fetch("/api/tickets", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ name, accountNumber })
                });
                const data = await parseJsonSafe(res);
                box.classList.remove("hidden");

                if (res.ok && data.secretKey) {
                    const keySlot = document.createElement("div");
                    keySlot.className = "cursor-pointer bg-slate-900 p-3 rounded-xl border border-slate-700 font-mono text-base font-bold text-white";
                    keySlot.textContent = data.secretKey;
                    keySlot.onclick = () => copyText(data.secretKey);

                    box.innerHTML = `
                        <div class="bg-blue-950/40 border border-blue-500/30 rounded-2xl p-4 text-center space-y-2">
                            <div class="text-blue-300 text-xs font-semibold">Ticket Created! Your Secret Key:</div>
                            <div id="secretKeySlot"></div>
                            <div class="text-[11px] text-slate-400">Ask admin to approve for 1 hour, then paste this key into Redeem Your Key above.</div>
                        </div>`;
                    document.getElementById("secretKeySlot").replaceWith(keySlot);
                    document.getElementById("ticketName").value = "";
                    document.getElementById("ticketAccountNo").value = "";
                } else {
                    box.innerHTML = `<div class="bg-red-950/40 border border-red-500/30 rounded-2xl p-3 text-center text-red-300 text-xs">${escapeHtml(data.error || "Could not create ticket.")}</div>`;
                }
            } catch {
                box.classList.remove("hidden");
                box.innerHTML = `<div class="bg-red-950/40 border border-red-500/30 rounded-2xl p-3 text-center text-red-300 text-xs">Connection error.</div>`;
            }
        }

        async function loginAdmin() {
            adminToken = document.getElementById("adminPass").value.trim();
            if (!adminToken) return showToast("Enter admin password");
            const ok = await loadDashboard();
            if (ok) {
                document.getElementById("adminLogin").classList.add("hidden");
                document.getElementById("adminPanel").classList.remove("hidden");
            } else {
                alert("Invalid admin password or server unavailable.");
            }
        }

        async function loadDashboard() {
            try {
                const res = await fetch("/api/admin/dashboard", {
                    headers: { Authorization: `Bearer ${adminToken}` }
                });
                if (!res.ok) return false;
                const data = await parseJsonSafe(res);
                const s = data.summary || { total: 0, unused: 0, used: 0, expired: 0 };

                document.getElementById("statsBox").innerHTML = `
                    <div class="bg-slate-900/60 p-3 rounded-2xl border border-slate-800 text-center"><div class="text-xl font-bold text-white">${escapeHtml(s.total)}</div><div class="text-[10px] text-slate-400 uppercase">Total Keys</div></div>
                    <div class="bg-slate-900/60 p-3 rounded-2xl border border-slate-800 text-center"><div class="text-xl font-bold text-emerald-400">${escapeHtml(s.unused)}</div><div class="text-[10px] text-slate-400 uppercase">Unused</div></div>
                    <div class="bg-slate-900/60 p-3 rounded-2xl border border-slate-800 text-center"><div class="text-xl font-bold text-amber-400">${escapeHtml(s.used)}</div><div class="text-[10px] text-slate-400 uppercase">Used</div></div>
                    <div class="bg-slate-900/60 p-3 rounded-2xl border border-slate-800 text-center"><div class="text-xl font-bold text-blue-400">${escapeHtml((data.tickets || []).length)}</div><div class="text-[10px] text-slate-400 uppercase">Tickets</div></div>
                `;

                document.getElementById("ticketsTable").innerHTML = (data.tickets || []).map((t) => `
                    <tr>
                        <td class="p-3 font-bold text-slate-200">${escapeHtml(t.secret_key)}</td>
                        <td class="p-3 text-slate-400">${escapeHtml(t.account_name)} (${escapeHtml(t.account_number)})</td>
                        <td class="p-3">${escapeHtml(t.status)}</td>
                        <td class="p-3 text-right">
                            ${t.status !== "used"
                                ? `<button type="button" onclick="approveTicket(${Number(t.id)})" class="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-[10px]">Approve (1h)</button>`
                                : '<span class="text-slate-500">Redeemed</span>'}
                        </td>
                    </tr>
                `).join("");

                document.getElementById("keysTable").innerHTML = (data.keys || []).map((k) => `
                    <tr>
                        <td class="p-3 font-bold text-slate-200">${escapeHtml(k.private_key)}</td>
                        <td class="p-3">${escapeHtml(k.status)}</td>
                        <td class="p-3 text-slate-400">${escapeHtml(k.play_code)}</td>
                        <td class="p-3 text-right text-slate-500">${escapeHtml(new Date(k.expires_at).toLocaleDateString())}</td>
                    </tr>
                `).join("");
                return true;
            } catch {
                return false;
            }
        }

        async function createKey() {
            const privateKey = document.getElementById("newPrivateKey").value.trim();
            const playCode = document.getElementById("newPlayCode").value.trim();
            const msg = document.getElementById("adminMsg");
            msg.classList.remove("hidden");

            try {
                const res = await fetch("/api/admin/keys", {
                    method: "POST",
                    headers: { "Content-Type": "application/json", Authorization: `Bearer ${adminToken}` },
                    body: JSON.stringify({ privateKey, playCode })
                });
                const data = await parseJsonSafe(res);
                msg.className = res.ok
                    ? "p-3 rounded-xl text-xs bg-emerald-950/60 text-emerald-300"
                    : "p-3 rounded-xl text-xs bg-red-950/60 text-red-300";
                msg.textContent = res.ok ? `Issued: ${data.privateKey}` : (data.error || "Failed to create key.");
                if (res.ok) {
                    document.getElementById("newPrivateKey").value = "";
                    document.getElementById("newPlayCode").value = "";
                    loadDashboard();
                }
            } catch {
                msg.className = "p-3 rounded-xl text-xs bg-red-950/60 text-red-300";
                msg.textContent = "Connection error.";
            }
        }

        async function createAccount() {
            const name = document.getElementById("newAccName").value.trim();
            const accountNumber = document.getElementById("newAccNumber").value.trim();
            const msg = document.getElementById("accountMsg");
            msg.classList.remove("hidden");

            try {
                const res = await fetch("/api/admin/accounts", {
                    method: "POST",
                    headers: { "Content-Type": "application/json", Authorization: `Bearer ${adminToken}` },
                    body: JSON.stringify({ name, accountNumber })
                });
                const data = await parseJsonSafe(res);
                msg.className = res.ok
                    ? "p-3 rounded-xl text-xs bg-emerald-950/60 text-emerald-300"
                    : "p-3 rounded-xl text-xs bg-red-950/60 text-red-300";
                msg.textContent = res.ok
                    ? `Account created: ${data.name} (${data.account_number})`
                    : (data.error || "Failed to create account.");
                if (res.ok) {
                    document.getElementById("newAccName").value = "";
                    document.getElementById("newAccNumber").value = "";
                    loadDashboard();
                }
            } catch {
                msg.className = "p-3 rounded-xl text-xs bg-red-950/60 text-red-300";
                msg.textContent = "Connection error.";
            }
        }

        async function approveTicket(id) {
            try {
                const res = await fetch(`/api/admin/tickets/${encodeURIComponent(id)}/approve`, {
                    method: "POST",
                    headers: { Authorization: `Bearer ${adminToken}` }
                });
                if (res.ok) {
                    showToast("Ticket approved for 1 hour!");
                    loadDashboard();
                } else {
                    showToast("Failed to approve ticket");
                }
            } catch {
                showToast("Connection error");
            }
        }

        async function downloadCsv() {
            try {
                const res = await fetch("/api/admin/export.csv", {
                    headers: { Authorization: `Bearer ${adminToken}` }
                });
                if (!res.ok) return showToast("Export failed");
                const blob = await res.blob();
                const url = URL.createObjectURL(blob);
                const a = document.createElement("a");
                a.href = url;
                a.download = "lili-redeem-keys.csv";
                a.click();
                URL.revokeObjectURL(url);
            } catch {
                showToast("Export failed");
            }
        }
    </script>
</body>
</html>
