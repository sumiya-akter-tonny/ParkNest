










const $ = selector => document.querySelector(selector);
const $$ = selector => [...document.querySelectorAll(selector)];

let savedUser = null;

try {
    savedUser = JSON.parse(localStorage.getItem("parknest_user") || "null");
} catch (error) {
    localStorage.removeItem("parknest_user");
}

const state = {
    token: localStorage.getItem("parknest_token") || "",
    user: savedUser,
    page: "overview",
    dashboard: null,
    slots: [],
    vehicles: [],
    sessions: [],
    payments: [],
    violations: [],
    guardRequests: [],
    filter: "",
    ownerBookingData: {
        vehicles: [],
        slots: [],
        sessions: []
    }
};

let toastTimer;

const money = n =>
    "৳" + Number(n || 0).toLocaleString("en-BD", {
        maximumFractionDigits: 2
    });

const dateTime = value =>
    value
        ? new Date(value).toLocaleString("en-GB", {
            day: "2-digit",
            month: "short",
            hour: "2-digit",
            minute: "2-digit"
        })
        : "—";

const esc = value => String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
}[char]));

const isAdmin = () =>
    String(state.user?.role || "").trim().toLowerCase() === "admin";

const isGuard = () =>
    String(state.user?.role || "").trim().toLowerCase() === "guard";

const isOwner = () =>
    String(state.user?.role || "").trim().toLowerCase() === "owner";

const canOperateParking = () => isAdmin() || isGuard();

const canManageVehicles = () => isAdmin() || isGuard();


/* =========================================
   PASSWORD VALIDATION
========================================= */

function validatePassword(password) {
    return {
        length: password.length >= 8,
        lowercase: /[a-z]/.test(password),
        uppercase: /[A-Z]/.test(password),
        number: /[0-9]/.test(password),
        special: /[^A-Za-z0-9]/.test(password)
    };
}

function updatePasswordRules() {
    const password = $("#setupPassword");
    if (!password) return;

    const rules = validatePassword(password.value);

    const elements = {
        length: "ruleLength",
        lowercase: "ruleLower",
        uppercase: "ruleUpper",
        number: "ruleNumber",
        special: "ruleSpecial"
    };

    const labels = {
        length: "At least 8 characters",
        lowercase: "One lowercase letter (a-z)",
        uppercase: "One uppercase letter (A-Z)",
        number: "One number (0-9)",
        special: "One special character (@#$!)"
    };

    Object.entries(elements).forEach(([key, id]) => {
        const element = document.getElementById(id);
        if (!element) return;

        element.textContent =
            (rules[key] ? "✓ " : "○ ") + labels[key];

        element.classList.toggle("valid", rules[key]);
    });
}


/* =========================================
   TOAST NOTIFICATION
========================================= */

function toast(message, type = "success") {
    const element = $("#toast");

    if (!element) {
        console.log(message);
        return;
    }

    element.textContent = message;
    element.className = "toast show " + type;

    clearTimeout(toastTimer);

    toastTimer = setTimeout(() => {
        element.className = "toast";
    }, 3400);
}


/* =========================================
   ACCOUNT CREATION WELCOME ANIMATION
========================================= */

function showAccountWelcomeAnimation(userName = "there") {
    return new Promise(resolve => {
        const existing = document.getElementById("accountWelcomeOverlay");
        if (existing) existing.remove();

        if (!document.getElementById("accountWelcomeAnimationStyles")) {
            const style = document.createElement("style");
            style.id = "accountWelcomeAnimationStyles";
            style.textContent = `
                #accountWelcomeOverlay {
                    position: fixed;
                    inset: 0;
                    z-index: 99999;
                    display: grid;
                    place-items: center;
                    padding: 20px;
                    background: rgba(8, 22, 46, .68);
                    backdrop-filter: blur(10px);
                    animation: pnBackdropIn .35s ease both;
                }

                #accountWelcomeOverlay .pn-welcome-card {
                    position: relative;
                    isolation: isolate;
                    width: min(470px, 100%);
                    overflow: hidden;
                    padding: 34px 28px 30px;
                    border: 1px solid rgba(255,255,255,.85);
                    border-radius: 28px;
                    background: linear-gradient(160deg, #fff 0%, #f8fbff 100%);
                    box-shadow: 0 28px 90px rgba(0, 15, 45, .35);
                    text-align: center;
                    animation: pnCardEnter .65s cubic-bezier(.18,.85,.25,1.15) both;
                }

                #accountWelcomeOverlay .pn-card-glow {
                    position: absolute;
                    z-index: -1;
                    width: 290px;
                    height: 210px;
                    top: -125px;
                    left: calc(50% - 145px);
                    border-radius: 50%;
                    background: rgba(42, 123, 255, .16);
                    filter: blur(8px);
                }

                #accountWelcomeOverlay .pn-scene {
                    position: relative;
                    width: 100%;
                    height: 174px;
                    margin: 0 auto 20px;
                    overflow: hidden;
                    border: 1px solid #e5edfb;
                    border-radius: 22px;
                    background:
                        radial-gradient(circle at 50% 0%, #e8f2ff 0, #f6faff 58%, #fff 100%);
                }

                #accountWelcomeOverlay .pn-scene-label {
                    position: absolute;
                    top: 13px;
                    left: 0;
                    right: 0;
                    color: #7890b4;
                    font-size: 9px;
                    font-weight: 800;
                    letter-spacing: 2.2px;
                }

                #accountWelcomeOverlay .pn-parking-slot {
                    position: absolute;
                    width: 94px;
                    height: 105px;
                    left: calc(50% - 47px);
                    bottom: 9px;
                    border: 3px solid #9bb9e9;
                    border-bottom: 0;
                    border-radius: 9px 9px 0 0;
                    background: rgba(55, 125, 240, .07);
                    animation: pnSlotGlow 1.8s ease-in-out infinite;
                }

                #accountWelcomeOverlay .pn-slot-p {
                    position: absolute;
                    top: 8px;
                    left: 0;
                    right: 0;
                    color: #a8c2eb;
                    font-size: 25px;
                    font-weight: 900;
                }

                #accountWelcomeOverlay .pn-car {
                    position: absolute;
                    z-index: 2;
                    width: 76px;
                    height: 46px;
                    left: calc(50% - 38px);
                    bottom: 18px;
                    filter: drop-shadow(0 8px 7px rgba(23, 78, 160, .2));
                    animation: pnCarPark 1.35s cubic-bezier(.2,.75,.25,1) .25s both;
                }

                #accountWelcomeOverlay .pn-car svg {
                    display: block;
                    width: 100%;
                    height: 100%;
                    overflow: visible;
                }

                #accountWelcomeOverlay .pn-success-ring {
                    position: absolute;
                    z-index: 3;
                    top: 44px;
                    right: calc(50% - 79px);
                    display: grid;
                    place-items: center;
                    width: 35px;
                    height: 35px;
                    border: 3px solid #fff;
                    border-radius: 50%;
                    background: #13a66b;
                    color: #fff;
                    font-size: 19px;
                    font-weight: 900;
                    box-shadow: 0 5px 16px rgba(19,166,107,.28);
                    opacity: 0;
                    transform: scale(.2);
                    animation: pnSuccessPop .45s cubic-bezier(.2,.8,.2,1.3) 1.45s forwards;
                }

                #accountWelcomeOverlay .pn-confetti {
                    position: absolute;
                    inset: 0;
                    overflow: hidden;
                    pointer-events: none;
                }

                #accountWelcomeOverlay .pn-confetti i {
                    position: absolute;
                    top: 42%;
                    left: 50%;
                    width: 7px;
                    height: 11px;
                    border-radius: 2px;
                    background: var(--confetti-color);
                    opacity: 0;
                    animation: pnConfettiBurst 1.15s ease-out var(--delay) forwards;
                }

                #accountWelcomeOverlay .pn-confetti i:nth-child(1) { --confetti-color:#2878ff; --x:-145px; --y:-57px; --delay:1.4s; }
                #accountWelcomeOverlay .pn-confetti i:nth-child(2) { --confetti-color:#16b98a; --x:132px; --y:-68px; --delay:1.48s; }
                #accountWelcomeOverlay .pn-confetti i:nth-child(3) { --confetti-color:#ffbd4a; --x:-112px; --y:22px; --delay:1.52s; }
                #accountWelcomeOverlay .pn-confetti i:nth-child(4) { --confetti-color:#8b72ef; --x:118px; --y:30px; --delay:1.58s; }
                #accountWelcomeOverlay .pn-confetti i:nth-child(5) { --confetti-color:#ff7e9d; --x:-72px; --y:-83px; --delay:1.62s; }
                #accountWelcomeOverlay .pn-confetti i:nth-child(6) { --confetti-color:#2878ff; --x:76px; --y:-91px; --delay:1.68s; }
                #accountWelcomeOverlay .pn-confetti i:nth-child(7) { --confetti-color:#16b98a; --x:-155px; --y:-8px; --delay:1.72s; }
                #accountWelcomeOverlay .pn-confetti i:nth-child(8) { --confetti-color:#ffbd4a; --x:154px; --y:-12px; --delay:1.78s; }

                #accountWelcomeOverlay .pn-welcome-kicker {
                    margin: 0 0 9px;
                    color: #2878ff;
                    font-size: 10px;
                    font-weight: 900;
                    letter-spacing: 2.3px;
                    text-transform: uppercase;
                    opacity: 0;
                    animation: pnTextUp .45s ease 1.25s forwards;
                }

                #accountWelcomeOverlay .pn-welcome-title {
                    margin: 0;
                    color: #142746;
                    font-size: clamp(25px, 6vw, 33px);
                    font-weight: 850;
                    line-height: 1.18;
                    letter-spacing: -.7px;
                    opacity: 0;
                    animation: pnTextUp .5s ease 1.38s forwards;
                }

                #accountWelcomeOverlay .pn-welcome-name {
                    display: block;
                    margin-top: 7px;
                    color: #2878ff;
                }

                #accountWelcomeOverlay .pn-welcome-message {
                    max-width: 330px;
                    margin: 13px auto 0;
                    color: #71809a;
                    font-size: 13px;
                    line-height: 1.65;
                    opacity: 0;
                    animation: pnTextUp .5s ease 1.52s forwards;
                }

                #accountWelcomeOverlay .pn-welcome-progress {
                    height: 4px;
                    max-width: 190px;
                    margin: 23px auto 0;
                    overflow: hidden;
                    border-radius: 20px;
                    background: #e8effa;
                }

                #accountWelcomeOverlay .pn-welcome-progress span {
                    display: block;
                    width: 100%;
                    height: 100%;
                    border-radius: inherit;
                    background: linear-gradient(90deg, #2878ff, #16b98a);
                    transform: scaleX(0);
                    transform-origin: left;
                    animation: pnProgress 3.15s linear both;
                }

                @keyframes pnBackdropIn { from {opacity:0} to {opacity:1} }
                @keyframes pnCardEnter {
                    from {opacity:0; transform:translateY(25px) scale(.94)}
                    to {opacity:1; transform:translateY(0) scale(1)}
                }
                @keyframes pnSlotGlow {
                    0%,100% { box-shadow:0 0 0 rgba(40,120,255,0) }
                    50% { box-shadow:0 0 22px rgba(40,120,255,.2) }
                }
                @keyframes pnCarPark {
                    0% { opacity:0; transform:translate(-115px,-20px) rotate(-9deg) scale(.82) }
                    58% { opacity:1; transform:translate(8px,0) rotate(2deg) scale(1.02) }
                    78% { transform:translate(-3px,0) rotate(0) scale(1) }
                    100% { opacity:1; transform:translate(0,0) rotate(0) scale(1) }
                }
                @keyframes pnSuccessPop {
                    0% { opacity:0; transform:scale(.2) rotate(-25deg) }
                    75% { opacity:1; transform:scale(1.18) rotate(7deg) }
                    100% { opacity:1; transform:scale(1) rotate(0) }
                }
                @keyframes pnConfettiBurst {
                    0% { opacity:0; transform:translate(0,0) rotate(0) scale(.4) }
                    15% { opacity:1 }
                    100% { opacity:0; transform:translate(var(--x),var(--y)) rotate(250deg) scale(1) }
                }
                @keyframes pnTextUp {
                    from { opacity:0; transform:translateY(12px) }
                    to { opacity:1; transform:translateY(0) }
                }
                @keyframes pnProgress { to { transform:scaleX(1) } }

                @media (prefers-reduced-motion: reduce) {
                    #accountWelcomeOverlay *,
                    #accountWelcomeOverlay *::before,
                    #accountWelcomeOverlay *::after {
                        animation-duration: .01ms !important;
                        animation-delay: 0ms !important;
                        animation-iteration-count: 1 !important;
                    }
                }
            `;
            document.head.appendChild(style);
        }

        const overlay = document.createElement("div");
        overlay.id = "accountWelcomeOverlay";
        overlay.setAttribute("role", "dialog");
        overlay.setAttribute("aria-modal", "true");
        overlay.setAttribute("aria-label", "ParkNest account created successfully");

        const safeName = esc(userName || "there");

        overlay.innerHTML = `
            <div class="pn-welcome-card">
                <div class="pn-card-glow"></div>
                <div class="pn-scene" aria-hidden="true">
                    <div class="pn-scene-label">YOUR PARKING JOURNEY STARTS HERE</div>
                    <div class="pn-parking-slot"><span class="pn-slot-p">P</span></div>
                    <div class="pn-car">
                        <svg viewBox="0 0 120 72" role="img" aria-label="Car parking">
                            <path d="M18 45 L23 29 Q25 23 34 21 L43 10 Q46 6 53 6 H78 Q85 6 89 13 L98 27 Q105 29 108 37 L110 49 Q110 55 103 55 H17 Q10 55 11 48 L12 42 Q13 38 18 45Z" fill="#2878ff"/>
                            <path d="M39 24 L48 12 Q50 10 55 10 H76 Q81 10 84 15 L91 26Z" fill="#dff0ff"/>
                            <path d="M51 12 L44 24 H64 V11 H55 Q52 11 51 12Z" fill="#b9dcff"/>
                            <path d="M68 11 V24 H88 L81 15 Q79 11 75 11Z" fill="#b9dcff"/>
                            <path d="M14 39 H108" stroke="#1762d2" stroke-width="3" opacity=".55"/>
                            <rect x="13" y="40" width="8" height="7" rx="3" fill="#ffe28a"/>
                            <rect x="101" y="40" width="8" height="7" rx="3" fill="#ff8293"/>
                            <circle cx="32" cy="54" r="10" fill="#1b2b45"/>
                            <circle cx="32" cy="54" r="4" fill="#dce7f7"/>
                            <circle cx="88" cy="54" r="10" fill="#1b2b45"/>
                            <circle cx="88" cy="54" r="4" fill="#dce7f7"/>
                        </svg>
                    </div>
                    <div class="pn-success-ring">✓</div>
                    <div class="pn-confetti">
                        <i></i><i></i><i></i><i></i>
                        <i></i><i></i><i></i><i></i>
                    </div>
                </div>

                <p class="pn-welcome-kicker">ACCOUNT CREATED SUCCESSFULLY</p>
                <h2 class="pn-welcome-title">
                    Welcome to ParkNest!
                    <span class="pn-welcome-name">${safeName}</span>
                </h2>
                <p class="pn-welcome-message">
                    Your account is ready. Sign in and make campus parking simple.
                </p>
                <div class="pn-welcome-progress" aria-hidden="true">
                    <span></span>
                </div>
            </div>
        `;

        document.body.appendChild(overlay);

        window.setTimeout(() => {
            overlay.style.animation = "pnBackdropIn .3s ease reverse both";
            window.setTimeout(() => {
                overlay.remove();
                resolve();
            }, 300);
        }, 3150);
    });
}

/* =========================================
   API CONNECTION
========================================= */

async function api(url, options = {}) {
    const headers = { ...(options.headers || {}) };

    if (options.body && !headers["Content-Type"]) {
        headers["Content-Type"] = "application/json";
    }

    if (state.token) {
        headers.Authorization = "Bearer " + state.token;
    }

    let response;

    try {
        response = await fetch(url, {
            ...options,
            headers
        });
    } catch (error) {
        throw new Error(
            "Cannot connect to ParkNest server. Please run npm start."
        );
    }

    let data = {};

    try {
        data = await response.json();
    } catch (error) {
        data = {};
    }

    if (!response.ok) {
        throw new Error(
            data.error ||
            data.message ||
            "Something went wrong."
        );
    }

    return data;
}


/* =========================================
   AUTHENTICATION
========================================= */

function showAuth() {
    $("#authScreen")?.classList.remove("hidden");
    $("#app")?.classList.add("hidden");
}

function showApp() {
    $("#authScreen")?.classList.add("hidden");
    $("#app")?.classList.remove("hidden");

    const name =
        state.user?.name ||
        state.user?.full_name ||
        "ParkNest User";

    const role = state.user?.role || "owner";

    const initial =
        name.trim().charAt(0).toUpperCase() || "P";

    if ($("#userName")) $("#userName").textContent = name;
    if ($("#userRole")) $("#userRole").textContent = role;
    if ($("#userAvatar")) $("#userAvatar").textContent = initial;
    if ($("#topAvatar")) $("#topAvatar").textContent = initial;

    $$(".admin-only").forEach(element => {
        element.classList.toggle("hidden", !isAdmin());
    });

    $$(".operator-only").forEach(element => {
        element.classList.toggle("hidden", !canOperateParking());
    });

    if ($("#todayDate")) {
        $("#todayDate").textContent =
            new Date().toLocaleDateString("en-GB", {
                day: "2-digit",
                month: "short",
                year: "numeric"
            });
    }

    navigate("overview");
}

function signOut() {
    state.token = "";
    state.user = null;
    state.page = "overview";

    localStorage.removeItem("parknest_token");
    localStorage.removeItem("parknest_user");

    showAuth();
    toast("You have signed out.");
}

function authSwitch() {
    const setup = $("#setupForm");
    const login = $("#loginForm");

    if (!setup || !login) return;

    const registrationWasHidden =
        setup.classList.contains("hidden");

    setup.classList.toggle("hidden", !registrationWasHidden);
    login.classList.toggle("hidden", registrationWasHidden);

    if ($("#authTitle")) {
        $("#authTitle").textContent =
            registrationWasHidden
                ? "Create your account."
                : "Good to see you.";
    }

    if ($("#authSubtitle")) {
        $("#authSubtitle").textContent =
            registrationWasHidden
                ? "Join ParkNest and manage your parking."
                : "Sign in to your campus parking workspace.";
    }

    if ($("#switchText")) {
        $("#switchText").textContent =
            registrationWasHidden
                ? "Already have an account?"
                : "New to ParkNest?";
    }

    if ($("#switchAuth")) {
        $("#switchAuth").textContent =
            registrationWasHidden
                ? "Sign in"
                : "Create account";
    }

    if (registrationWasHidden) updatePasswordRules();
}

$("#switchAuth")?.addEventListener("click", authSwitch);


function updateGuardFields() {
    const guardSelected = $("#setupRole")?.value === "guard";

    $("#guardFields")?.classList.toggle(
        "hidden",
        !guardSelected
    );

    if ($("#guardPhone")) {
        $("#guardPhone").required = guardSelected;
    }

    if ($("#guardGate")) {
        $("#guardGate").required = guardSelected;
    }
}

$("#setupRole")?.addEventListener("change", updateGuardFields);

document.addEventListener("input", event => {
    if (event.target.id === "setupPassword") {
        updatePasswordRules();
    }
});


/* =========================================
   LOGIN
========================================= */

$("#loginForm")?.addEventListener("submit", async event => {
    event.preventDefault();

    const button =
        event.submitter ||
        $("#loginForm button[type='submit']");

    if (button) button.disabled = true;

    try {
        const email = $("#loginEmail")?.value.trim();
        const password = $("#loginPassword")?.value;

        if (!email || !password) {
            throw new Error("Please enter email and password.");
        }

        const result = await api("/api/auth/login", {
            method: "POST",
            body: JSON.stringify({ email, password })
        });

        if (!result.token || !result.user) {
            throw new Error(
                "Invalid login response from server."
            );
        }

        state.token = result.token;
        state.user = result.user;

        localStorage.setItem("parknest_token", result.token);

        localStorage.setItem(
            "parknest_user",
            JSON.stringify(result.user)
        );

        showApp();

        toast(
            "Welcome back, " +
            (result.user.name ||
                result.user.full_name ||
                "User").split(" ")[0] +
            "."
        );

    } catch (error) {
        toast(error.message, "error");
    } finally {
        if (button) button.disabled = false;
    }
});


/* =========================================
   REGISTRATION
========================================= */

$("#setupForm")?.addEventListener("submit", async event => {
    event.preventDefault();

    const button =
        event.submitter ||
        $("#setupForm button[type='submit']");

    if (button) button.disabled = true;

    try {
        const role = $("#setupRole")?.value || "owner";

        const name = $("#setupName")?.value.trim();
        const email = $("#setupEmail")?.value.trim();
        const password = $("#setupPassword")?.value;

        if (!name || !email || !password) {
            throw new Error(
                "Please fill in all required fields."
            );
        }

        if (!Object.values(validatePassword(password)).every(Boolean)) {
            updatePasswordRules();

            throw new Error(
                "Please meet all password requirements."
            );
        }

        let endpoint = "/api/auth/register";

        let payload = {
            name,
            email,
            password
        };

        if (role === "guard") {
            const phone = $("#guardPhone")?.value.trim();
            const assigned_gate = $("#guardGate")?.value;

            if (!phone || !assigned_gate) {
                throw new Error(
                    "Phone number and assigned gate are required."
                );
            }

            endpoint = "/api/auth/register-guard";

            payload = {
                name,
                email,
                phone,
                assigned_gate,
                password
            };
        }

        const result = await api(endpoint, {
            method: "POST",
            body: JSON.stringify(payload)
        });

        if (role === "owner") {
            await showAccountWelcomeAnimation(name);
        } else {
            toast(
                result.message ||
                "Guard application submitted. Wait for Admin approval."
            );
        }

        $("#setupForm").reset();

        updateGuardFields();
        updatePasswordRules();
        authSwitch();

        if ($("#loginEmail")) {
            $("#loginEmail").value = email;
        }

        if ($("#loginPassword")) {
            $("#loginPassword").value = "";
            $("#loginPassword").focus();
        }

        if (role === "owner") {
            toast("Your ParkNest account has been created. Please sign in.");
        }

    } catch (error) {
        toast(error.message, "error");
    } finally {
        if (button) button.disabled = false;
    }
});


/* =========================================
   LOGOUT BUTTON
========================================= */

const logoutButton = $("#logoutBtn");

if (logoutButton) {
    logoutButton.type = "button";
    logoutButton.classList.add("logout-btn");

    logoutButton.innerHTML = `
        <span class="logout-icon" aria-hidden="true">↪</span>
        <span class="logout-text">Logout</span>
    `;

    logoutButton.addEventListener("click", signOut);
}


/* =========================================
   NAVIGATION AND SIDEBAR
========================================= */

$("#menuBtn")?.addEventListener("click", () => {
    $("#sidebar")?.classList.toggle("open");
});

$("#helpBtn")?.addEventListener("click", openHelp);
$("#closeModal")?.addEventListener("click", closeModal);

$("#modal")?.addEventListener("click", event => {
    if (event.target === $("#modal")) {
        closeModal();
    }
});

$$(".nav-item[data-page]").forEach(button => {
    button.addEventListener("click", () => {
        navigate(button.dataset.page);
    });
});


async function navigate(page) {
    if (page === "reports" && !isAdmin()) {
        toast(
            "Reports are available to administrators only.",
            "error"
        );
        return;
    }

    if (page === "guards" && !isAdmin()) {
        toast(
            "Only Admin can manage Guard applications.",
            "error"
        );
        return;
    }

    const allowedPages = [
        "overview",
        "parking",
        "vehicles",
        "sessions",
        "payments",
        "violations",
        "reports",
        "guards"
    ];

    if (!allowedPages.includes(page)) {
        page = "overview";
    }

    state.page = page;
    state.filter = "";

    $("#sidebar")?.classList.remove("open");

    $$(".nav-item").forEach(button => {
        button.classList.toggle(
            "active",
            button.dataset.page === page
        );
    });

    const labels = {
        overview: "Overview",
        parking: "Live parking",
        vehicles: "Vehicles",
        sessions: "Parking history",
        payments: "Payments",
        violations: "Violations",
        reports: "Reports",
        guards: "Guard Applications"
    };

    if ($("#breadcrumbPage")) {
        $("#breadcrumbPage").textContent = labels[page];
    }

    if ($("#pageTitle")) {
        $("#pageTitle").innerHTML =
            page === "overview"
                ? 'Good morning <span class="wave">✦</span>'
                : labels[page];
    }

    if ($("#pageContent")) {
        $("#pageContent").innerHTML = `
            <div class="loading">
                <span class="spinner"></span>
                Preparing your workspace…
            </div>
        `;
    }

    try {
        if (page === "overview") {
            if (isOwner()) {
                await loadOwnerBookingData();
                renderOwnerOverview();
            } else {
                state.dashboard = await api("/api/dashboard");
                state.slots = await api("/api/slots");
                renderOverview();
            }

        } else if (page === "parking") {
            state.slots = await api("/api/slots");

            if (isOwner()) {
                await loadOwnerBookingData();
            }

            renderParking();

        } else if (page === "vehicles") {
            state.vehicles = await api("/api/vehicles");
            renderVehicles();

        } else if (page === "sessions") {
            state.sessions = await api("/api/sessions");
            renderSessions();

        } else if (page === "payments") {
            state.payments = await api("/api/payments");
            renderPayments();

        } else if (page === "violations") {
            state.violations = await api("/api/violations");
            renderViolations();

        } else if (page === "reports") {
            renderReports(await api("/api/reports"));

        } else if (page === "guards") {
            state.guardRequests =
                await api("/api/admin/guard-requests");

            renderGuardRequests(state.guardRequests);
        }

    } catch (error) {
        $("#pageContent").innerHTML = `
            <div class="panel empty-state">
                <strong>We couldn't load this page.</strong>
                <p>${esc(error.message)}</p>

                <button class="btn"
                    style="margin-top:14px"
                    onclick="navigate('${page}')">
                    Try again
                </button>
            </div>
        `;
    }
}


/* =========================================
   COMMON UI FUNCTIONS
========================================= */

function stat(label, value, icon, subtitle, colour = "") {
    return `
        <article class="stat-card">
            <div class="stat-top">
                <span>${label}</span>
                <span class="stat-icon ${colour}">${icon}</span>
            </div>

            <div class="stat-number">${value}</div>
            <div class="stat-foot">${subtitle}</div>
        </article>
    `;
}

function panelHead(title, subtitle, action = "", onclick = "") {
    return `
        <div class="panel-head">
            <div>
                <h4 class="panel-title">${title}</h4>
                <div class="panel-subtitle">${subtitle}</div>
            </div>

            ${
                action
                    ? `<button class="text-link"
                        onclick="${onclick}">
                        ${action} ↗
                    </button>`
                    : ""
            }
        </div>
    `;
}


/* =========================================
   OWNER BOOKING
========================================= */

async function loadOwnerBookingData() {
    if (!isOwner()) return true;

    try {
        const [vehicles, slots, sessions] = await Promise.all([
            api("/api/vehicles"),
            api("/api/slots"),
            api("/api/sessions")
        ]);

        state.ownerBookingData.vehicles =
            Array.isArray(vehicles) ? vehicles : [];

        state.ownerBookingData.slots =
            Array.isArray(slots) ? slots : [];

        state.ownerBookingData.sessions =
            Array.isArray(sessions) ? sessions : [];

        state.vehicles = state.ownerBookingData.vehicles;
        state.slots = state.ownerBookingData.slots;
        state.sessions = state.ownerBookingData.sessions;

        return true;

    } catch (error) {
        toast(
            error.message || "Booking information load failed.",
            "error"
        );

        return false;
    }
}

function getOwnerActiveBooking() {
    return state.ownerBookingData.sessions.find(session =>
        session.status === "active"
    ) || null;
}

function getAvailableOwnerSlots() {
    return state.ownerBookingData.slots.filter(slot => {
        const active = Number(slot.is_active) === 1;
        const occupied = Boolean(slot.session_id);

        return active && !occupied;
    });
}

async function bookOwnerSlot(vehicleId, slotId) {
    if (!isOwner()) {
        toast(
            "Only Owners can book parking slots.",
            "error"
        );
        return;
    }

    if (!vehicleId || !slotId) {
        toast(
            "Please select a vehicle and parking slot.",
            "error"
        );
        return;
    }

    if (getOwnerActiveBooking()) {
        toast(
            "You already have an active booking.",
            "error"
        );
        return;
    }

    try {
        const result = await api("/api/owner/bookings", {
            method: "POST",
            body: JSON.stringify({
                vehicle_id: Number(vehicleId),
                slot_id: Number(slotId)
            })
        });

        toast(
            result.message ||
            "Parking slot successfully booked."
        );

        await loadOwnerBookingData();
        await navigate("parking");

    } catch (error) {
        toast(error.message, "error");
    }
}

async function releaseOwnerBooking(bookingId) {
    if (!isOwner()) {
        toast(
            "Only Owners can release their booking.",
            "error"
        );
        return;
    }

    if (!bookingId) {
        toast("Booking ID not found.", "error");
        return;
    }

    if (!confirm(
        "Are you sure you want to release this parking slot?"
    )) {
        return;
    }

    try {
        const result = await api(
            `/api/owner/bookings/${Number(bookingId)}/release`,
            { method: "POST" }
        );

        toast(
            result.message ||
            "Parking slot successfully released."
        );

        await loadOwnerBookingData();
        await navigate("parking");

    } catch (error) {
        toast(error.message, "error");
    }
}

function renderOwnerBookingPanel() {
    if (!isOwner()) return "";

    const vehicles = state.ownerBookingData.vehicles;

    const approvedVehicles = vehicles.filter(
        vehicle => vehicle.approval_status === "approved"
    );

    const pendingVehicles = vehicles.filter(
        vehicle => vehicle.approval_status === "pending"
    );

    const rejectedVehicles = vehicles.filter(
        vehicle => vehicle.approval_status === "rejected"
    );

    const activeBooking = getOwnerActiveBooking();
    const availableSlots = getAvailableOwnerSlots();

    if (activeBooking) {
        return `
            <section class="panel" style="margin-bottom:18px">
                <h3>My Active Booking</h3>
                <p>Your parking slot is currently reserved.</p>

                <div class="booking-information">
                    <p>
                        <strong>Vehicle:</strong>
                        ${esc(activeBooking.plate_number || "N/A")}
                    </p>

                    <p>
                        <strong>Slot:</strong>
                        ${esc(activeBooking.slot_code || "N/A")}
                    </p>

                    <p>
                        <strong>Zone:</strong>
                        ${esc(activeBooking.zone || "N/A")}
                    </p>

                    <p><strong>Status:</strong> Active</p>
                </div>

                <button class="btn" type="button"
                    onclick="releaseOwnerBooking(${Number(activeBooking.id)})">
                    Release My Slot
                </button>
            </section>
        `;
    }

    if (!vehicles.length) {
        return `
            <section class="panel" style="margin-bottom:18px">
                <h3>Register Your Vehicle First</h3>

                <p>
                    You have not registered any vehicle yet.
                    Register your vehicle before booking a parking slot.
                </p>

                <button class="btn btn-dark" type="button"
                    onclick="openVehicleModal()">
                    + Register My Vehicle
                </button>
            </section>
        `;
    }

    if (!approvedVehicles.length) {
        return `
            <section class="panel" style="margin-bottom:18px">
                <h3>Vehicle Approval Required</h3>

                ${
                    pendingVehicles.length
                        ? `<p>
                            ${pendingVehicles.length} vehicle(s)
                            are waiting for Admin approval.
                            You can book a parking slot after approval.
                           </p>`
                        : `<p>
                            Your registered vehicle has not been approved.
                            Please contact Admin or register another vehicle.
                           </p>`
                }

                ${
                    rejectedVehicles.length
                        ? `<p>
                            Rejected vehicles:
                            ${rejectedVehicles.map(vehicle =>
                                esc(vehicle.plate_number)
                            ).join(", ")}
                           </p>`
                        : ""
                }
            </section>
        `;
    }

    if (!availableSlots.length) {
        return `
            <section class="panel" style="margin-bottom:18px">
                <h3>Book a Parking Slot</h3>
                <p>Currently no parking slot is available.</p>
            </section>
        `;
    }

    return `
        <section class="panel" style="margin-bottom:18px">
            <h3>Book a Parking Slot</h3>
            <p>Select your vehicle and an available parking slot.</p>

            <div class="form-group">
                <label for="ownerBookingVehicle">
                    Select Your Vehicle
                </label>

                <select id="ownerBookingVehicle"
                    class="field-select">

                    <option value="">Choose Vehicle</option>

                    ${approvedVehicles.map(vehicle => `
                        <option value="${Number(vehicle.id)}">
                            ${esc(vehicle.plate_number)}
                            (${esc(vehicle.vehicle_type)})
                        </option>
                    `).join("")}
                </select>
            </div>

            <div class="form-group">
                <label for="ownerBookingSlot">
                    Select Available Slot
                </label>

                <select id="ownerBookingSlot"
                    class="field-select">

                    <option value="">Choose Parking Slot</option>

                    ${availableSlots.map(slot => `
                        <option value="${Number(slot.id)}">
                            ${esc(slot.slot_code)} -
                            ${esc(slot.zone || "General Zone")}
                            (${esc(slot.slot_type)})
                        </option>
                    `).join("")}
                </select>
            </div>

            <button class="btn btn-dark" type="button"
                onclick="submitOwnerBooking()">
                Confirm Booking
            </button>
        </section>
    `;
}

async function submitOwnerBooking() {
    const vehicleSelect = $("#ownerBookingVehicle");
    const slotSelect = $("#ownerBookingSlot");

    if (!vehicleSelect || !slotSelect) return;

    if (!vehicleSelect.value || !slotSelect.value) {
        toast(
            "Please select both vehicle and parking slot.",
            "error"
        );
        return;
    }

    await bookOwnerSlot(
        vehicleSelect.value,
        slotSelect.value
    );
}

function renderOwnerOverview() {
    const vehicles = state.ownerBookingData.vehicles;
    const slots = state.ownerBookingData.slots;
    const sessions = state.ownerBookingData.sessions;

    const activeBooking = getOwnerActiveBooking();
    const available = getAvailableOwnerSlots().length;

    $("#pageContent").innerHTML = `
        <div class="welcome-row">
            <div>
                <div class="section-kicker">OWNER DASHBOARD</div>
                <h3>Welcome to ParkNest.</h3>
                <p>Manage your vehicle and campus parking booking.</p>
            </div>

            <div class="actions">
                <button class="btn btn-dark"
                    onclick="navigate('parking')">
                    Book Parking
                </button>
            </div>
        </div>

        <div class="stats-grid">
            ${stat(
                "My Vehicles",
                vehicles.length,
                "⌑",
                "Registered vehicles",
                "blue"
            )}

            ${stat(
                "Available Slots",
                available,
                "▤",
                "Currently available"
            )}

            ${stat(
                "My Active Booking",
                activeBooking ? 1 : 0,
                "◉",
                activeBooking
                    ? "You have a booking"
                    : "No active booking",
                "orange"
            )}

            ${stat(
                "My Parking Records",
                sessions.length,
                "▤",
                "Parking history",
                "purple"
            )}
        </div>

        <section class="panel" style="margin-top:18px">
            <h3>Quick Actions</h3>

            <div class="actions">
                <button class="btn btn-dark"
                    onclick="openVehicleModal()">
                    + Register My Vehicle
                </button>

                <button class="btn"
                    onclick="navigate('vehicles')">
                    My Vehicles
                </button>

                <button class="btn"
                    onclick="navigate('parking')">
                    Parking & Booking
                </button>

                <button class="btn"
                    onclick="navigate('sessions')">
                    My Parking History
                </button>
            </div>
        </section>

        ${renderOwnerBookingPanel()}
    `;
}


/* =========================================
   ADMIN / GUARD OVERVIEW
========================================= */

function renderOverview() {
    const dashboard = state.dashboard || {};
    const stats = dashboard.stats || {};

    if ($("#navOccupied")) {
        $("#navOccupied").textContent = stats.occupied || 0;
    }

    const zones = (dashboard.zones || []).map(zone => {
        const total = Number(zone.total_slots || 0);
        const occupied = Number(zone.occupied || 0);

        const percent = total
            ? Math.round(occupied / total * 100)
            : 0;

        return `
            <div class="zone-row">
                <div>
                    <div class="zone-name">${esc(zone.name)}</div>

                    <div class="zone-meta">
                        ${occupied} occupied ·
                        ${Math.max(0, total - occupied)} available
                    </div>
                </div>

                <div class="zone-count">${percent}%</div>

                <div class="progress">
                    <span
                        class="${percent >= 85 ? "high" : ""}"
                        style="width:${percent}%">
                    </span>
                </div>
            </div>
        `;
    }).join("");

    const slots = state.slots.slice(0, 12).map(slot => `
        <button class="slot ${
            slot.session_id ? "occupied" : "available"
        }"
            title="${esc(slot.zone)}"
            onclick="navigate('parking')">

            ${esc(slot.slot_code)}

            <small>
                ${slot.session_id ? "Busy" : "Free"}
            </small>
        </button>
    `).join("");

    const recent = (dashboard.recent || []).map(record => `
        <tr>
            <td>
                <span class="plate">
                    ${esc(record.plate_number)}
                </span>
            </td>

            <td>${esc(record.slot_code)}</td>
            <td>${dateTime(record.entry_time)}</td>

            <td>
                <span class="status status-${esc(record.status)}">
                    ${record.status === "active"
                        ? "Parked"
                        : "Completed"}
                </span>
            </td>
        </tr>
    `).join("");

    const actions = canOperateParking() ? `
        <div class="actions">
            <button class="btn"
                onclick="openVehicleModal()">
                + Add vehicle
            </button>

            <button class="btn btn-dark"
                onclick="openEntryModal()">
                + Record entry
            </button>
        </div>
    ` : "";

    $("#pageContent").innerHTML = `
        <div class="welcome-row">
            <div>
                <div class="section-kicker">
                    YOUR CAMPUS AT A GLANCE
                </div>

                <h3>Everything in its place.</h3>

                <p>
                    Here's what's happening across your parking zones today.
                </p>
            </div>

            ${actions}
        </div>

        <div class="stats-grid">
            ${stat(
                "Registered vehicles",
                stats.vehicles || 0,
                "⌑",
                "Vehicle records",
                "blue"
            )}

            ${stat(
                "Total parking slots",
                stats.slots || 0,
                "▤",
                "Across all active zones"
            )}

            ${stat(
                "Currently parked",
                stats.occupied || 0,
                "◉",
                `${stats.available || 0} spaces available`,
                "orange"
            )}

            ${stat(
                "Today's revenue",
                money(stats.revenue),
                "৳",
                "Payments received today",
                "purple"
            )}
        </div>

        <div class="dashboard-grid">
            <section class="panel">
                ${panelHead(
                    "Zone occupancy",
                    "Parking area usage",
                    "View map",
                    "navigate('parking')"
                )}

                <div class="zone-list">
                    ${
                        zones ||
                        '<div class="empty-state">No zones configured yet.</div>'
                    }
                </div>

                <div style="
                    height:1px;
                    background:var(--line);
                    margin:22px 0 17px">
                </div>

                <div class="slot-legend">
                    <span>
                        <i class="legend-dot green-dot"></i>
                        Available
                    </span>

                    <span>
                        <i class="legend-dot red-dot"></i>
                        Occupied
                    </span>

                    <span>
                        <i class="legend-dot gray-dot"></i>
                        Inactive
                    </span>
                </div>

                <div class="mini-slots">
                    ${
                        slots ||
                        '<div class="empty-state">No parking slots yet.</div>'
                    }
                </div>
            </section>

            <section class="panel">
                ${panelHead(
                    "Recent activity",
                    "Latest vehicle movements",
                    "Full history",
                    "navigate('sessions')"
                )}

                <div class="table-wrap">
                    <table>
                        <thead>
                            <tr>
                                <th>VEHICLE</th>
                                <th>SLOT</th>
                                <th>ENTRY</th>
                                <th>STATUS</th>
                            </tr>
                        </thead>

                        <tbody>
                            ${
                                recent ||
                                '<tr><td colspan="4" class="empty-state">No parking activity yet.</td></tr>'
                            }
                        </tbody>
                    </table>
                </div>
            </section>
        </div>
    `;
}


/* =========================================
   LIVE PARKING
========================================= */

function renderParking() {
    const zones = [
        ...new Set(
            state.slots.map(slot => slot.zone).filter(Boolean)
        )
    ];

    if ($("#navOccupied")) {
        $("#navOccupied").textContent =
            state.slots.filter(slot => slot.session_id).length;
    }

    const entryButton = canOperateParking()
        ? '<button class="btn btn-dark" onclick="openEntryModal()">+ Record entry</button>'
        : "";

    $("#pageContent").innerHTML = `
        ${renderOwnerBookingPanel()}

        <div class="welcome-row">
            <div>
                <div class="section-kicker">
                    LIVE SLOT AVAILABILITY
                </div>

                <h3>Find your next open space.</h3>

                <p>
                    ${
                        canOperateParking()
                            ? "Select a free slot to record entry or an occupied slot to record exit."
                            : "Check which parking spaces are currently available."
                    }
                </p>
            </div>

            <div class="actions">${entryButton}</div>
        </div>

        <div class="panel" style="margin-bottom:18px">
            <div class="slot-legend">
                <span>
                    <i class="legend-dot green-dot"></i>
                    Available
                </span>

                <span>
                    <i class="legend-dot red-dot"></i>
                    Occupied
                </span>

                <span>Live slot status</span>
            </div>
        </div>

        ${
            zones.map(zone => {
                const list = state.slots.filter(
                    slot => slot.zone === zone
                );

                return `
                    <section class="panel" style="margin-bottom:16px">
                        ${panelHead(
                            esc(zone),
                            `${list.filter(slot => !slot.session_id).length} available of ${list.length} slots`
                        )}

                        <div class="mini-slots"
                            style="grid-template-columns:repeat(auto-fill,minmax(76px,1fr))">

                            ${list.map(slot => `
                                <button class="slot ${
                                    slot.session_id
                                        ? "occupied"
                                        : "available"
                                }"
                                    onclick="slotAction(${Number(slot.id)})"
                                    title="${
                                        slot.session_id
                                            ? "Occupied"
                                            : "Available"
                                    }">

                                    ${esc(slot.slot_code)}

                                    <small>
                                        ${
                                            slot.session_id
                                                ? esc(slot.plate_number || "Busy")
                                                : "Available"
                                        }
                                    </small>
                                </button>
                            `).join("")}
                        </div>
                    </section>
                `;
            }).join("") ||
            '<div class="panel empty-state">No parking zones or slots found.</div>'
        }
    `;
}


/* =========================================
   VEHICLE MANAGEMENT
========================================= */

function renderVehicles() {
    const container = $("#pageContent");
    if (!container) return;

    const vehicles = Array.isArray(state.vehicles)
        ? state.vehicles
        : [];

    const filteredVehicles = vehicles.filter(vehicle => {
        const searchText = (
            (vehicle.plate_number || "") + " " +
            (vehicle.vehicle_type || "") + " " +
            (vehicle.owner_name || "") + " " +
            (vehicle.approval_status || "")
        ).toLowerCase();

        return searchText.includes(
            String(state.filter || "").toLowerCase()
        );
    });

    const vehicleCards = filteredVehicles.map(vehicle => {
        const status = String(
            vehicle.approval_status || "pending"
        ).trim().toLowerCase();

        let action = "";

        if (isAdmin() && status === "pending") {
            action = `
                <div class="actions">
                    <button class="btn btn-dark"
                        onclick="updateVehicleApproval(${Number(vehicle.id)}, 'approved')">
                        Approve
                    </button>

                    <button class="btn"
                        onclick="updateVehicleApproval(${Number(vehicle.id)}, 'rejected')">
                        Reject
                    </button>
                </div>
            `;
        } else {
            action = `
                <span class="status-badge">
                    ${esc(status)}
                </span>
            `;
        }

        return `
            <div class="vehicle-card">
                <h3>${esc(vehicle.plate_number || "N/A")}</h3>

                <p>
                    Vehicle Type:
                    ${esc(vehicle.vehicle_type || "N/A")}
                </p>

                <p>
                    Owner:
                    ${esc(vehicle.owner_name || "N/A")}
                </p>

                <p>Status: ${esc(status)}</p>

                ${action}
            </div>
        `;
    }).join("");

    container.innerHTML = `
        <div class="welcome-row">
            <div>
                <div class="section-kicker">
                    VEHICLE DIRECTORY
                </div>

                <h3>Vehicle Management</h3>

                <p>
                    View and manage registered campus vehicles.
                </p>
            </div>

            <div class="actions">
                <button class="btn btn-dark"
                    onclick="openVehicleModal()">
                    + Register Vehicle
                </button>
            </div>
        </div>

        <section class="panel">
            <div class="panel-head">
                <div>
                    <h4 class="panel-title">
                        Registered Vehicles
                    </h4>

                    <div class="panel-subtitle">
                        ${vehicles.length} total vehicles
                    </div>
                </div>
            </div>

            <div class="search-row">
                <div class="search-box">
                    <span>⌕</span>

                    <input
                        id="tableSearch"
                        placeholder="Search vehicle..."
                        value="${esc(state.filter)}"
                        oninput="setFilter(this.value, 'vehicles')">
                </div>
            </div>

            <div class="vehicle-list">
                ${
                    vehicleCards ||
                    '<div class="empty-state">No vehicles found.</div>'
                }
            </div>
        </section>
    `;
}

async function updateVehicleApproval(vehicleId, status) {
    if (!isAdmin()) {
        toast(
            "Only Admin can approve or reject vehicles.",
            "error"
        );
        return;
    }

    if (!["approved", "rejected"].includes(status)) return;

    const actionText =
        status === "approved" ? "approve" : "reject";

    if (!confirm(
        `Are you sure you want to ${actionText} this vehicle?`
    )) {
        return;
    }

    try {
        const result = await api(
            `/api/admin/vehicles/${Number(vehicleId)}/approval`,
            {
                method: "PATCH",
                body: JSON.stringify({ status })
            }
        );

        toast(
            result.message ||
            `Vehicle ${status} successfully.`
        );

        state.vehicles = await api("/api/vehicles");
        renderVehicles();

    } catch (error) {
        toast(error.message, "error");
    }
}


/* =========================================
   TABLE SEARCH FILTER
========================================= */

function setFilter(value, kind) {
    state.filter = value;

    const position = $("#tableSearch")?.selectionStart;

    if (kind === "vehicles") renderVehicles();
    if (kind === "sessions") renderSessions();
    if (kind === "payments") renderPayments();
    if (kind === "violations") renderViolations();

    const input = $("#tableSearch");

    if (input) {
        input.focus();

        input.setSelectionRange(
            position ?? value.length,
            position ?? value.length
        );
    }
}


/* =========================================
   PARKING SESSIONS
========================================= */

function renderSessions() {
    const rows = state.sessions.filter(record =>
        (
            (record.plate_number || "") + " " +
            (record.slot_code || "") + " " +
            (record.zone || "") + " " +
            (record.status || "")
        ).toLowerCase().includes(state.filter.toLowerCase())
    ).map(record => `
        <tr>
            <td>
                <span class="plate">
                    ${esc(record.plate_number)}
                </span>
            </td>

            <td>${esc(record.slot_code)}</td>
            <td>${esc(record.zone)}</td>
            <td>${dateTime(record.entry_time)}</td>

            <td>
                ${record.exit_time
                    ? dateTime(record.exit_time)
                    : "—"}
            </td>

            <td>
                ${
                    record.status === "active"
                        ? '<span class="status status-active">Parked</span>'
                        : '<span class="status status-completed">Completed</span>'
                }
            </td>

            <td>
                ${money(record.fee)}

                ${
                    record.status === "active" && canOperateParking()
                        ? `<button class="btn"
                            style="margin-left:8px"
                            onclick="exitSession(${Number(record.id)},'${esc(record.plate_number)}')">
                            Exit
                           </button>`
                        : ""
                }
            </td>
        </tr>
    `).join("");

    const entryButton = canOperateParking()
        ? '<button class="btn btn-dark" onclick="openEntryModal()">+ Record entry</button>'
        : "";

    $("#pageContent").innerHTML = `
        <div class="welcome-row">
            <div>
                <div class="section-kicker">
                    VEHICLE MOVEMENT LOG
                </div>

                <h3>A clear record of every visit.</h3>

                <p>
                    Track arrival, departure, duration and parking fees.
                </p>
            </div>

            <div class="actions">${entryButton}</div>
        </div>

        <section class="panel">
            ${panelHead(
                "Parking sessions",
                `${state.sessions.length} recent records`
            )}

            <div class="search-row">
                <div class="search-box">
                    <span>⌕</span>

                    <input id="tableSearch"
                        placeholder="Search plate, slot or zone…"
                        value="${esc(state.filter)}"
                        oninput="setFilter(this.value,'sessions')">
                </div>

                <button class="btn"
                    onclick="downloadCsv('sessions')">
                    ↓ Export CSV
                </button>
            </div>

            <div class="table-wrap">
                <table>
                    <thead>
                        <tr>
                            <th>VEHICLE</th>
                            <th>SLOT</th>
                            <th>ZONE</th>
                            <th>ENTRY</th>
                            <th>EXIT</th>
                            <th>STATUS</th>
                            <th>FEE / ACTION</th>
                        </tr>
                    </thead>

                    <tbody>
                        ${
                            rows ||
                            '<tr><td colspan="7"><div class="empty-state">No parking sessions yet.</div></td></tr>'
                        }
                    </tbody>
                </table>
            </div>
        </section>
    `;
}


/* =========================================
   PAYMENTS
========================================= */

function renderPayments() {
    const filtered = state.payments.filter(record =>
        (
            (record.plate_number || "") + " " +
            (record.method || "") + " " +
            (record.status || "")
        ).toLowerCase().includes(state.filter.toLowerCase())
    );

    const rows = filtered.map(record => `
        <tr>
            <td>#${record.id}</td>

            <td>
                <span class="plate">
                    ${esc(record.plate_number)}
                </span>
            </td>

            <td>${money(record.amount)}</td>

            <td>
                ${esc((record.method || "").replace("_", " "))}
            </td>

            <td>
                <span class="status status-${esc(record.status)}">
                    ${esc(record.status)}
                </span>
            </td>

            <td>${dateTime(record.paid_at)}</td>
        </tr>
    `).join("");

    const total = state.payments
        .filter(payment => payment.status === "paid")
        .reduce(
            (sum, payment) => sum + Number(payment.amount),
            0
        );

    $("#pageContent").innerHTML = `
        <div class="welcome-row">
            <div>
                <div class="section-kicker">
                    PAYMENT REGISTER
                </div>

                <h3>Every payment, easy to trace.</h3>

                <p>
                    Parking fees are calculated and recorded when a vehicle exits.
                </p>
            </div>

            <div class="actions">
                <button class="btn"
                    onclick="downloadCsv('payments')">
                    ↓ Export CSV
                </button>
            </div>
        </div>

        <div class="stats-grid">
            ${stat(
                "Payment records",
                state.payments.length,
                "▤",
                "Loaded transactions"
            )}

            ${stat(
                "Recorded paid total",
                money(total),
                "৳",
                "Across loaded records",
                "purple"
            )}

            ${stat(
                "Cash payments",
                state.payments.filter(
                    p => p.method === "cash"
                ).length,
                "＄",
                "Paid in cash",
                "orange"
            )}

            ${stat(
                "Mobile banking",
                state.payments.filter(
                    p => p.method === "mobile_banking"
                ).length,
                "⌁",
                "Mobile payment records",
                "blue"
            )}
        </div>

        <section class="panel">
            ${panelHead(
                "Transactions",
                `${state.payments.length} recent payment records`
            )}

            <div class="search-row">
                <div class="search-box">
                    <span>⌕</span>

                    <input id="tableSearch"
                        placeholder="Search plate or method…"
                        value="${esc(state.filter)}"
                        oninput="setFilter(this.value,'payments')">
                </div>
            </div>

            <div class="table-wrap">
                <table>
                    <thead>
                        <tr>
                            <th>PAYMENT ID</th>
                            <th>VEHICLE</th>
                            <th>AMOUNT</th>
                            <th>METHOD</th>
                            <th>STATUS</th>
                            <th>PAID AT</th>
                        </tr>
                    </thead>

                    <tbody>
                        ${
                            rows ||
                            '<tr><td colspan="6"><div class="empty-state">No payments recorded.</div></td></tr>'
                        }
                    </tbody>
                </table>
            </div>
        </section>
    `;
}


/* =========================================
   VIOLATION MANAGEMENT
   ADMIN: Resolve / Close
   GUARD: Create only
   OWNER: View only
========================================= */

function renderViolations() {
    const admin = isAdmin();

    const violations = Array.isArray(state.violations)
        ? state.violations
        : [];

    const filtered = violations.filter(record => {
        const searchText = (
            (record.plate_number || "") + " " +
            (record.description || "") + " " +
            (record.status || "")
        ).toLowerCase();

        return searchText.includes(
            String(state.filter || "").toLowerCase()
        );
    });

    const rows = filtered.map(record => {
        const status = String(
            record.status || "open"
        ).trim().toLowerCase();

        let action = "";

        if (admin && status === "open") {
            action = `
                <div class="actions">
                    <button class="btn btn-dark"
                        onclick="updateViolationStatus(${Number(record.id)}, 'resolved')">
                        Resolve
                    </button>

                    <button class="btn"
                        onclick="updateViolationStatus(${Number(record.id)}, 'closed')">
                        Close
                    </button>
                </div>
            `;

        } else if (admin && status === "resolved") {
            action = `
                <button class="btn"
                    onclick="updateViolationStatus(${Number(record.id)}, 'closed')">
                    Close
                </button>
            `;

        } else if (status === "closed") {
            action = `
                <span class="status status-completed">
                    Closed
                </span>
            `;

        } else {
            action = `
                <span class="status status-${esc(status)}">
                    ${esc(status)}
                </span>
            `;
        }

        return `
            <tr>
                <td>
                    <span class="plate">
                        ${esc(record.plate_number || "N/A")}
                    </span>
                </td>

                <td>${esc(record.description || "—")}</td>

                <td>${esc(record.slot_code || "—")}</td>

                <td>${money(record.fine_amount)}</td>

                <td>
                    <span class="status status-${esc(status)}">
                        ${esc(status.toUpperCase())}
                    </span>
                </td>

                <td>${dateTime(record.recorded_at)}</td>

                ${
                    admin
                        ? `<td>${action}</td>`
                        : ""
                }
            </tr>
        `;
    }).join("");

    const addButton = canOperateParking()
        ? `
            <button class="btn btn-dark"
                onclick="openViolationModal()">
                + Record violation
            </button>
        `
        : "";

    $("#pageContent").innerHTML = `
        <div class="welcome-row">
            <div>
                <div class="section-kicker">
                    CAMPUS PARKING RULES
                </div>

                <h3>Keep things fair and safe.</h3>

                <p>
                    Review parking violations and their current status.
                </p>
            </div>

            <div class="actions">
                ${addButton}
            </div>
        </div>

        <section class="panel">
            ${panelHead(
                "Violation register",
                `${filtered.length} records`
            )}

            <div class="search-row">
                <div class="search-box">
                    <span>⌕</span>

                    <input id="tableSearch"
                        placeholder="Search plate or violation…"
                        value="${esc(state.filter)}"
                        oninput="setFilter(this.value,'violations')">
                </div>

                <button class="btn"
                    onclick="downloadCsv('violations')">
                    ↓ Export CSV
                </button>
            </div>

            <div class="table-wrap">
                <table>
                    <thead>
                        <tr>
                            <th>VEHICLE</th>
                            <th>DESCRIPTION</th>
                            <th>SLOT</th>
                            <th>FINE</th>
                            <th>STATUS</th>
                            <th>RECORDED</th>
                            ${admin ? "<th>ACTION</th>" : ""}
                        </tr>
                    </thead>

                    <tbody>
                        ${
                            rows ||
                            `<tr>
                                <td colspan="${admin ? 7 : 6}">
                                    <div class="empty-state">
                                        No violations recorded.
                                    </div>
                                </td>
                            </tr>`
                        }
                    </tbody>
                </table>
            </div>
        </section>
    `;
}


/* =========================================
   UPDATE VIOLATION STATUS
   ADMIN ONLY
========================================= */

async function updateViolationStatus(id, status) {
    if (!isAdmin()) {
        toast(
            "Only Admin can update violation status.",
            "error"
        );
        return;
    }

    if (!["resolved", "closed"].includes(status)) {
        toast("Invalid violation status.", "error");
        return;
    }

    const record = state.violations.find(
        item => Number(item.id) === Number(id)
    );

    if (!record) {
        toast("Violation record not found.", "error");
        return;
    }

    const currentStatus = String(
        record.status || "open"
    ).toLowerCase();

    if (currentStatus === "closed") {
        toast(
            "This violation is already closed.",
            "error"
        );
        return;
    }

    if (
        currentStatus === "resolved" &&
        status === "resolved"
    ) {
        toast(
            "This violation is already resolved.",
            "error"
        );
        return;
    }

    if (
        currentStatus !== "open" &&
        currentStatus !== "resolved"
    ) {
        toast("Invalid current violation status.", "error");
        return;
    }

    const action = status === "resolved"
        ? "resolve"
        : "close";

    if (!confirm(
        `Are you sure you want to ${action} this violation?`
    )) {
        return;
    }

    try {
        const result = await api(
            `/api/violations/${Number(id)}/status`,
            {
                method: "PATCH",
                body: JSON.stringify({ status })
            }
        );

        toast(
            result.message ||
            `Violation ${status} successfully.`
        );

        state.violations = await api("/api/violations");

        renderViolations();

    } catch (error) {
        toast(error.message, "error");
    }
}


/* =========================================
   REPORTS
========================================= */

function renderReports(data) {
    const daily = data.daily || [];

    const max = Math.max(
        1,
        ...daily.map(item => Number(item.revenue))
    );

    const bars = daily.map(item => `
        <div class="bar-col">
            <span class="bar-value">
                ${
                    Number(item.revenue) > 0
                        ? money(item.revenue)
                        : "—"
                }
            </span>

            <div class="bar"
                style="height:${Math.max(
                    3,
                    Number(item.revenue) / max * 100
                )}%"
                title="${money(item.revenue)}">
            </div>

            <span class="bar-label">
                ${new Date(item.day).toLocaleDateString(
                    "en",
                    { weekday: "short" }
                )}
            </span>
        </div>
    `).join("");

    const zones = (data.zones || []).map(zone => `
        <tr>
            <td><strong>${esc(zone.name)}</strong></td>
            <td>${zone.sessions}</td>
            <td>${money(zone.revenue)}</td>
        </tr>
    `).join("");

    $("#pageContent").innerHTML = `
        <div class="welcome-row">
            <div>
                <div class="section-kicker">
                    CAMPUS OPERATIONS INSIGHTS
                </div>

                <h3>Make the next decision smarter.</h3>

                <p>
                    Recent payment trends and zone-level activity from your database.
                </p>
            </div>

            <div class="actions">
                <button class="btn"
                    onclick="downloadCsv('payments')">
                    ↓ Export payments
                </button>
            </div>
        </div>

        <div class="report-grid">
            <section class="panel">
                ${panelHead(
                    "Revenue trend",
                    "Paid parking fees · last 7 days"
                )}

                <div class="bar-chart">
                    ${
                        bars ||
                        '<div class="empty-state">No revenue data yet.</div>'
                    }
                </div>
            </section>

            <section class="panel">
                ${panelHead(
                    "Zone performance",
                    "Completed parking sessions by zone"
                )}

                <div class="table-wrap">
                    <table>
                        <thead>
                            <tr>
                                <th>ZONE</th>
                                <th>SESSIONS</th>
                                <th>REVENUE</th>
                            </tr>
                        </thead>

                        <tbody>
                            ${
                                zones ||
                                '<tr><td colspan="3">No zone data yet.</td></tr>'
                            }
                        </tbody>
                    </table>
                </div>
            </section>
        </div>
    `;
}


/* =========================================
   GUARD APPLICATION MANAGEMENT
========================================= */

function renderGuardRequests(requests) {
    const rows = (requests || []).map(guard => `
        <tr>
            <td>
                <strong>
                    ${esc(guard.name || guard.full_name || "Unknown")}
                </strong>
            </td>

            <td>${esc(guard.email)}</td>
            <td>${esc(guard.phone || "—")}</td>
            <td>${esc(guard.assigned_gate || "—")}</td>

            <td>
                <span class="status status-pending">
                    Pending
                </span>
            </td>

            <td>
                <div class="actions">
                    <button class="btn btn-dark"
                        data-guard-id="${Number(guard.id)}"
                        data-guard-status="approved">
                        Approve
                    </button>

                    <button class="btn"
                        data-guard-id="${Number(guard.id)}"
                        data-guard-status="rejected">
                        Reject
                    </button>
                </div>
            </td>
        </tr>
    `).join("");

    $("#pageContent").innerHTML = `
        <div class="welcome-row">
            <div>
                <div class="section-kicker">
                    ADMINISTRATION
                </div>

                <h3>Guard Applications</h3>

                <p>
                    Review and approve new Guard registrations.
                </p>
            </div>
        </div>

        <section class="panel">
            ${panelHead(
                "Pending applications",
                `${(requests || []).length} applications waiting for approval`
            )}

            <div class="table-wrap">
                <table>
                    <thead>
                        <tr>
                            <th>NAME</th>
                            <th>EMAIL</th>
                            <th>PHONE</th>
                            <th>ASSIGNED GATE</th>
                            <th>STATUS</th>
                            <th>ACTION</th>
                        </tr>
                    </thead>

                    <tbody>
                        ${
                            rows ||
                            '<tr><td colspan="6"><div class="empty-state">No pending Guard applications.</div></td></tr>'
                        }
                    </tbody>
                </table>
            </div>
        </section>
    `;

    $$("#pageContent [data-guard-id]").forEach(button => {
        button.addEventListener("click", async () => {
            const guardId = button.dataset.guardId;
            const status = button.dataset.guardStatus;

            const action =
                status === "approved" ? "approve" : "reject";

            if (!confirm(
                `Are you sure you want to ${action} this Guard application?`
            )) {
                return;
            }

            button.disabled = true;

            try {
                const result = await api(
                    `/api/admin/guard-requests/${guardId}`,
                    {
                        method: "PATCH",
                        body: JSON.stringify({ status })
                    }
                );

                toast(
                    result.message ||
                    `Guard application ${status}.`
                );

                state.guardRequests =
                    await api("/api/admin/guard-requests");

                renderGuardRequests(state.guardRequests);

            } catch (error) {
                toast(error.message, "error");
                button.disabled = false;
            }
        });
    });
}


/* =========================================
   MODAL FUNCTIONS
========================================= */

function openModal(title, subtitle, body) {
    if ($("#modalEyebrow")) {
        $("#modalEyebrow").textContent =
            subtitle || "PARKNEST WORKSPACE";
    }

    if ($("#modalTitle")) {
        $("#modalTitle").textContent = title;
    }

    if ($("#modalBody")) {
        $("#modalBody").innerHTML = body;
    }

    const modal = $("#modal");

    if (modal && typeof modal.showModal === "function") {
        modal.showModal();
    }
}

function closeModal() {
    const modal = $("#modal");

    if (modal?.open) {
        modal.close();
    }
}


/* =========================================
   VEHICLE REGISTRATION MODAL
========================================= */

function openVehicleModal() {
    if (!canManageVehicles() && !isOwner()) {
        toast(
            "You do not have permission to register vehicles.",
            "error"
        );
        return;
    }

    const ownerMode = isOwner();

    openModal(
        ownerMode
            ? "Register My Vehicle"
            : "Register a Vehicle",

        "VEHICLE DIRECTORY",

        `
            <form id="vehicleForm" class="modal-form">
                <div class="form-grid">
                    <label class="field-label">
                        Plate Number *

                        <input class="field-input"
                            name="plate_number"
                            placeholder="e.g. DHAKA-METRO-1234"
                            required>
                    </label>

                    <label class="field-label">
                        Vehicle Type *

                        <select class="field-select"
                            name="vehicle_type"
                            required>

                            <option value="Car">Car</option>
                            <option value="Motorcycle">Motorcycle</option>
                            <option value="Bicycle">Bicycle</option>
                            <option value="Other">Other</option>
                        </select>
                    </label>

                    <label class="field-label">
                        Make / Model

                        <input class="field-input"
                            name="make_model"
                            placeholder="e.g. Toyota Axio">
                    </label>

                    <label class="field-label">
                        Colour

                        <input class="field-input"
                            name="color"
                            placeholder="e.g. Silver">
                    </label>

                    ${
                        ownerMode
                            ? `
                                <div class="role-note">
                                    Your vehicle will automatically
                                    be linked to your logged-in Owner account.
                                </div>
                            `
                            : `
                                <label class="field-label">
                                    Owner Full Name *

                                    <input class="field-input"
                                        name="owner_name"
                                        placeholder="Student or staff name"
                                        required>
                                </label>

                                <label class="field-label">
                                    Owner Email *

                                    <input class="field-input"
                                        name="owner_email"
                                        type="email"
                                        placeholder="owner@university.edu"
                                        required>
                                </label>
                            `
                    }
                </div>

                <div class="modal-actions">
                    <button type="button" class="btn"
                        onclick="closeModal()">
                        Cancel
                    </button>

                    <button class="btn btn-dark" type="submit">
                        Register Vehicle
                    </button>
                </div>
            </form>
        `
    );

    $("#vehicleForm")?.addEventListener(
        "submit",
        async event => {
            event.preventDefault();

            const button = event.submitter;

            if (button) button.disabled = true;

            try {
                const payload = Object.fromEntries(
                    new FormData(event.target)
                );

                payload.plate_number =
                    payload.plate_number.trim().toUpperCase();

                if (ownerMode) {
                    delete payload.owner_name;
                    delete payload.owner_email;
                }

                const registrationResult = await api(
                    "/api/vehicles",
                    {
                        method: "POST",
                        body: JSON.stringify(payload)
                    }
                );

                closeModal();

                toast(
                    registrationResult.message ||
                    "Vehicle registered successfully."
                );

                state.filter = "";

                if (ownerMode) {
                    await loadOwnerBookingData();

                    state.vehicles =
                        state.ownerBookingData.vehicles;

                    await navigate("vehicles");

                } else {
                    state.vehicles = await api("/api/vehicles");
                    await navigate("vehicles");
                }

            } catch (error) {
                toast(error.message, "error");

            } finally {
                if (button) button.disabled = false;
            }
        }
    );
}


/* =========================================
   VEHICLE ENTRY MODAL
========================================= */

function openEntryModal(slotId = "") {
    if (!canOperateParking()) {
        toast(
            "Only Admin and Guard can record vehicle entry.",
            "error"
        );
        return;
    }

    const freeSlots = state.slots.filter(
        slot => !slot.session_id
    );

    const options = freeSlots.map(slot => `
        <option value="${Number(slot.id)}"
            ${
                String(slot.id) === String(slotId)
                    ? "selected"
                    : ""
            }>

            ${esc(slot.slot_code)} ·
            ${esc(slot.zone)}
            (${esc(slot.slot_type)})
        </option>
    `).join("");

    openModal(
        "Record Vehicle Entry",
        "PARKING OPERATIONS",

        `
            <form id="entryForm" class="modal-form">
                <div class="role-note">
                    Choose a registered vehicle and a free slot.
                </div>

                <label class="field-label">
                    Vehicle Plate Number *

                    <input class="field-input"
                        name="plate_number"
                        placeholder="Enter registered plate number"
                        required
                        style="text-transform:uppercase">
                </label>

                <label class="field-label">
                    Available Parking Slot *

                    <select class="field-select"
                        name="slot_id"
                        required
                        style="width:100%">

                        <option value="">
                            Choose a free slot
                        </option>

                        ${options}
                    </select>
                </label>

                <div class="modal-actions">
                    <button type="button" class="btn"
                        onclick="closeModal()">
                        Cancel
                    </button>

                    <button class="btn btn-dark"
                        type="submit"
                        ${freeSlots.length ? "" : "disabled"}>
                        Confirm Entry
                    </button>
                </div>
            </form>
        `
    );

    $("#entryForm")?.addEventListener(
        "submit",
        async event => {
            event.preventDefault();

            const button = event.submitter;

            if (button) button.disabled = true;

            try {
                const payload = Object.fromEntries(
                    new FormData(event.target)
                );

                payload.slot_id = Number(payload.slot_id);

                await api("/api/sessions/entry", {
                    method: "POST",
                    body: JSON.stringify(payload)
                });

                closeModal();

                toast("Vehicle entry recorded.");

                await navigate(
                    state.page === "parking"
                        ? "parking"
                        : "overview"
                );

            } catch (error) {
                toast(error.message, "error");

            } finally {
                if (button) button.disabled = false;
            }
        }
    );
}


/* =========================================
   PARKING SLOT ACTION
========================================= */

function slotAction(id) {
    const slot = state.slots.find(
        item => String(item.id) === String(id)
    );

    if (!slot) {
        toast(
            "Parking slot not found. Please refresh the page.",
            "error"
        );
        return;
    }

    if (!canOperateParking()) {
        toast(
            "You can view slot availability. Ask the parking operator to record entry or exit.",
            "error"
        );
        return;
    }

    if (!slot.session_id) {
        openEntryModal(slot.id);
        return;
    }

    openExitForm(
        slot.session_id,
        slot.plate_number,
        slot.slot_code,
        slot.zone
    );
}


/* =========================================
   VEHICLE EXIT
========================================= */

function openExitForm(
    sessionId,
    plate,
    slotCode = "",
    zone = ""
) {
    openModal(
        "Record Vehicle Exit",
        "PARKING OPERATIONS",

        `
            <div class="role-note">
                <strong>${esc(plate)}</strong>

                ${
                    slotCode
                        ? `is parked in
                           <strong>${esc(slotCode)}</strong>,
                           ${esc(zone)}.`
                        : ""
                }
            </div>

            <form id="exitForm" class="modal-form">
                <label class="field-label">
                    Payment Method

                    <select class="field-select"
                        name="method"
                        style="width:100%">

                        <option value="cash">Cash</option>
                        <option value="card">Card</option>
                        <option value="mobile_banking">
                            Mobile Banking
                        </option>
                        <option value="waived">Waived</option>
                    </select>
                </label>

                <div class="modal-actions">
                    <button type="button" class="btn"
                        onclick="closeModal()">
                        Cancel
                    </button>

                    <button class="btn btn-dark"
                        type="submit">
                        Record Exit
                    </button>
                </div>
            </form>
        `
    );

    $("#exitForm")?.addEventListener(
        "submit",
        async event => {
            event.preventDefault();

            const button = event.submitter;

            if (button) button.disabled = true;

            try {
                const payload = Object.fromEntries(
                    new FormData(event.target)
                );

                const result = await api(
                    `/api/sessions/${Number(sessionId)}/exit`,
                    {
                        method: "POST",
                        body: JSON.stringify(payload)
                    }
                );

                closeModal();

                toast(
                    `Exit recorded · fee ${money(result.fee)}`
                );

                await navigate("parking");

            } catch (error) {
                toast(error.message, "error");

            } finally {
                if (button) button.disabled = false;
            }
        }
    );
}

async function exitSession(id, plate) {
    if (!canOperateParking()) {
        toast(
            "Only Admin and Guard can record vehicle exit.",
            "error"
        );
        return;
    }

    openExitForm(id, plate);
}


/* =========================================
   CREATE PARKING VIOLATION
========================================= */

function openViolationModal() {
    if (!canOperateParking()) {
        toast(
            "Only Admin and Guard can record violations.",
            "error"
        );
        return;
    }

    openModal(
        "Record a Violation",
        "CAMPUS PARKING RULES",

        `
            <form id="violationForm" class="modal-form">
                <label class="field-label">
                    Vehicle Plate Number *

                    <input class="field-input"
                        name="plate_number"
                        placeholder="Registered plate number"
                        required>
                </label>

                <label class="field-label">
                    Parking Slot (Optional)

                    <select class="field-select"
                        name="slot_id"
                        style="width:100%">

                        <option value="">
                            Not applicable
                        </option>

                        ${state.slots.map(slot => `
                            <option value="${Number(slot.id)}">
                                ${esc(slot.slot_code)} ·
                                ${esc(slot.zone)}
                            </option>
                        `).join("")}
                    </select>
                </label>

                <label class="field-label">
                    Violation Details *

                    <textarea class="field-textarea"
                        name="description"
                        rows="3"
                        placeholder="Describe the parking rule violation"
                        required></textarea>
                </label>

                <label class="field-label">
                    Fine Amount (৳)

                    <input class="field-input"
                        name="fine_amount"
                        type="number"
                        min="0"
                        step="1"
                        value="0"
                        required>
                </label>

                <div class="modal-actions">
                    <button type="button" class="btn"
                        onclick="closeModal()">
                        Cancel
                    </button>

                    <button class="btn btn-dark"
                        type="submit">
                        Save Violation
                    </button>
                </div>
            </form>
        `
    );

    $("#violationForm")?.addEventListener(
        "submit",
        async event => {
            event.preventDefault();

            const button = event.submitter;

            if (button) button.disabled = true;

            try {
                const payload = Object.fromEntries(
                    new FormData(event.target)
                );

                payload.fine_amount =
                    Number(payload.fine_amount);

                payload.slot_id = payload.slot_id
                    ? Number(payload.slot_id)
                    : null;

                await api("/api/violations", {
                    method: "POST",
                    body: JSON.stringify(payload)
                });

                closeModal();

                toast("Violation saved.");

                await navigate("violations");

            } catch (error) {
                toast(error.message, "error");

            } finally {
                if (button) button.disabled = false;
            }
        }
    );
}


/* =========================================
   DELETE VEHICLE
========================================= */

async function deleteVehicle(id, plate) {
    if (!isAdmin()) {
        toast(
            "Only administrators can remove vehicles.",
            "error"
        );
        return;
    }

    if (!confirm(
        `Remove vehicle ${plate}? This action cannot be undone.`
    )) {
        return;
    }

    try {
        await api(`/api/vehicles/${Number(id)}`, {
            method: "DELETE"
        });

        toast("Vehicle removed.");

        state.vehicles = await api("/api/vehicles");

        renderVehicles();

    } catch (error) {
        toast(error.message, "error");
    }
}


/* =========================================
   HELP GUIDE
========================================= */

function openHelp() {
    openModal(
        "A Quick Guide",
        "GETTING STARTED",

        `
            <div class="help-content">
                <p>
                    Welcome to ParkNest.
                    Here is the easiest way to get started:
                </p>

                <ol>
                    <li>
                        <strong>Owner:</strong>
                        Register your account and add your own vehicle.
                    </li>

                    <li>
                        <strong>Book Parking:</strong>
                        Select your vehicle and an available slot.
                    </li>

                    <li>
                        <strong>Release Booking:</strong>
                        Release your active parking booking when needed.
                    </li>

                    <li>
                        <strong>Admin/Guard:</strong>
                        Register vehicles and manage vehicle entry and exit.
                    </li>

                    <li>
                        <strong>Guard Approval:</strong>
                        Admin must approve new Guard applications.
                    </li>

                    <li>
                        <strong>Reports:</strong>
                        Administrators can view revenue and zone performance.
                    </li>

                    <li>
                        <strong>Violations:</strong>
                        Guard can report violations.
                        Admin can resolve or close them.
                        Owner can view their violations.
                    </li>
                </ol>

                <div class="modal-actions">
                    <button class="btn btn-dark"
                        onclick="closeModal()">
                        Got it
                    </button>
                </div>
            </div>
        `
    );
}


/* =========================================
   CSV EXPORT
========================================= */

function downloadCsv(kind) {
    const data = {
        sessions: state.sessions,
        payments: state.payments,
        violations: state.violations
    };

    const rows = data[kind] || [];

    if (!rows.length) {
        toast(
            "There are no records to export yet.",
            "error"
        );
        return;
    }

    const columns = Object.keys(rows[0]);

    const csv = [
        columns.join(","),

        ...rows.map(row =>
            columns.map(column =>
                '"' +
                String(row[column] ?? "").replace(/"/g, '""') +
                '"'
            ).join(",")
        )
    ].join("\r\n");

    const blob = new Blob(
        ["\ufeff" + csv],
        { type: "text/csv;charset=utf-8;" }
    );

    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");

    link.href = url;

    link.download =
        `parknest-${kind}-${new Date().toISOString().slice(0, 10)}.csv`;

    link.click();

    URL.revokeObjectURL(url);

    toast("CSV export prepared.");
}


/* =========================================
   GLOBAL FUNCTIONS
========================================= */

window.navigate = navigate;

window.openVehicleModal = openVehicleModal;
window.openEntryModal = openEntryModal;
window.slotAction = slotAction;
window.exitSession = exitSession;

window.openViolationModal = openViolationModal;
window.updateViolationStatus = updateViolationStatus;

window.deleteVehicle = deleteVehicle;
window.closeModal = closeModal;
window.setFilter = setFilter;
window.downloadCsv = downloadCsv;

window.submitOwnerBooking = submitOwnerBooking;
window.bookOwnerSlot = bookOwnerSlot;
window.releaseOwnerBooking = releaseOwnerBooking;


/* =========================================
   INITIALIZE PARKNEST
========================================= */

(async function initializeParkNest() {
    try {
        const response = await fetch("/api/health");

        if (!response.ok) {
            toast(
                "Backend health check failed. Check the server.",
                "error"
            );
        }

    } catch (error) {
        toast(
            "Cannot connect to ParkNest server. Start the backend first.",
            "error"
        );
    }

    updateGuardFields();

    if (state.token && state.user) {
        try {
            const current = await api("/api/me");

            state.user = current.user || current;

            localStorage.setItem(
                "parknest_user",
                JSON.stringify(state.user)
            );

            showApp();

        } catch (error) {
            state.token = "";
            state.user = null;

            localStorage.removeItem("parknest_token");
            localStorage.removeItem("parknest_user");

            showAuth();
        }

    } else {
        showAuth();
    }
})();




