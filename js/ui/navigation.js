Kostentracker.module({
  "id": "js/ui/navigation.js",
  "dependencies": [
    "alltagKategorien",
    "applyLetzteAlltagsKategorie",
    "formatInputBetrag",
    "getQuickAddFavoriten",
    "getQuickAmounts",
    "prepareStorageSettings",
    "setBackupStatus",
    "travelModeRoute", "isTravelMode", "openTravelOverview", "refreshTravelMode",
    "travelModeTrips", "renderTravelCountries", "beginTabSlide", "moveTabSlide", "finishTabSlide", "isTabSlideBusy",
    "closeAddSheet",
    "closeCategoryAddPanels",
    "toggleCategoryAdd",
    "updateMainNavAdd",
    "getAktuellerMonat",
    "getGehaltstag",
    "getGehaltszeitraum",
    "getStartgehalt",
    "heuteISO",
    "renderAusgabenArchiv",
    "renderDesignMenuStatus",
    "renderDesignSettings",
    "renderEinnahmen",
    "renderFreizeit",
    "renderGeplanteAusgaben",
    "renderGestureSettings",
    "renderHaushalt",
    "renderHomeUebersicht",
    "renderLaender",
    "renderLaufendeKosten",
    "renderNextSalarySettings",
    "renderQuickAddSettings",
    "renderQuickAmountSettings",
    "renderSparenInvestieren",
    "renderUebersicht",
    "renderStatistik",
    "renderVersicherungen",
    "renderWarnSettings",
    "setupFreizeitEnterFlow",
    "updateGeplantBereichUI",
    "updateGeplantKategorieSelect",
    "verarbeiteFaelligeGeplanteAusgaben"
  ],
  "session": [
    "kostentrackerRememberView",
    "backSwipePreparedView",
    "offeneVersicherung",
    "state"
  ],
  "read": [],
  "write": [],
  "replace": false
}, (context, dependencies) => {
"use strict";
// Kostentracker Hauptversion: js/ui/navigation.js
// Privater Modulbereich; Zugriffe ausschließlich über die deklarierten Dienstschnittstellen.

        function monatZuZahl(name) {
            const monate = [
                "januar", "februar", "märz", "april", "mai", "juni",
                "juli", "august", "september", "oktober", "november", "dezember"
            ];

            let index = monate.indexOf(name.toLowerCase());
            return index !== -1 ? index + 1 : 1;
        }

        function safeId(text) {
            return Array.from(String(text), char => Array.from({ length: char.length }, (_, i) => char.charCodeAt(i).toString(16).padStart(4, '0')).join('')).join('');
        }

        function show(id) {
            dependencies.refreshTravelMode?.();
            id = dependencies.travelModeRoute?.(id) || id;
            const changingView = document.getElementById(id)?.classList.contains("hidden");
            context.session.kostentrackerRememberView?.(id);

            const views = [
                "home",
                "travelOverviewView",
                "reisen",
                "land",
                "haushaltView",
                "freizeitView",
                "ausgabenArchivView",
                "globalArchivView",
                "geplanteAusgabenView",
                "sparenInvestierenView",
                "einnahmenView",
                "kostenView",
                "versicherungenView",
                "uebersichtView",
                "statistikView",
                "settingsView",
                "settingsBudgetView",
                "settingsQuickAddView",
                "settingsWarningsView",
                "settingsDesignView",
                "settingsKategorienView",
                "settingsBackupView",
                "settingsKategorienListeView",
                "settingsHaendlerView",
                "settingsQuickBereicheView",
                "settingsQuickFavoritenView",
                "settingsQuickBetraegeView",
                "settingsStartseiteView",
                "settingsFarbmodusView",
                "settingsButtonsView",
                "settingsGesturesView",
                "settingsSicherungView",
                "settingsBackupDateiView",
                "settingsLoeschenView",
                "serverSettingsView"
            ];

            // Alle Views verstecken
            views.forEach(x => {
                document.getElementById(x)?.classList.add("hidden");
            });

            // Gewünschte View anzeigen
            document.getElementById(id)?.classList.remove("hidden");

            // Kategorien behalten die Übersicht-Navigation; Einstellungen bleiben unverändert.
            const categoryViews = [
                "travelOverviewView", "reisen", "land", "haushaltView", "freizeitView",
                "ausgabenArchivView", "globalArchivView", "geplanteAusgabenView",
                "sparenInvestierenView", "einnahmenView", "kostenView",
                "versicherungenView"
            ];
            const categoryNav = document.getElementById("categoryBottomNav");
            const isCategory = categoryViews.includes(id);
            const activeTab = {
                home: "home", uebersichtView: "overview", statistikView: "statistics",
                reisen: "reisen", travelOverviewView: "reisen", land: "reisen"
            }[id] || (isCategory ? "overview" : "");
            categoryNav?.classList.toggle("hidden", !activeTab);
            dependencies.updateMainNavAdd?.(id);
            categoryNav?.querySelectorAll("[data-main-tab]").forEach(button => {
                const active = button.dataset.mainTab === activeTab;
                button.classList.toggle("active", active);
                if (active) button.setAttribute("aria-current", "page");
                else button.removeAttribute("aria-current");
            });
            document.body?.classList.toggle("category-nav-visible", isCategory);

            // Kleine Resets, aber nur wenn die Elemente existieren
            if (id !== "reisen") {
                document.getElementById("laenderListe")?.replaceChildren();
            }

            if (id !== "land") {
                document.getElementById("kategorienUebersicht")?.replaceChildren();

                const datum = document.getElementById("datum");
                if (datum) datum.value = "";
            }
            if (id === "statistikView") dependencies.renderStatistik?.();
            // Ausgangsposition vorher für die Zurückwisch-Geste sichern.
            if (changingView) {
                window.scrollTo(0, 0);
                document.dispatchEvent(new Event("kostentracker:main-view-shown"));
            }
        }

        // Einstellungen mit mehreren Themen: erst eine Auswahl, dann je Thema eine eigene Seite.
        const SETTINGS_AUSWAHL = ["settingsKategorienView", "settingsQuickAddView", "settingsDesignView", "settingsBackupView"];

        // Kleine Zeilen in der Auswahl zeigen, was gerade eingestellt ist.
        function renderSettingsAuswahl() {
            const text = (id, wert) => { const el = document.getElementById(id); if (el) el.textContent = wert; };
            dependencies.renderDesignMenuStatus();
            dependencies.renderGestureSettings();
            text("settingsKategorienMenuSub", `${dependencies.alltagKategorien("haushalt").length} Haushalt · ${dependencies.alltagKategorien("freizeit").length} Freizeit`);
            const bereiche = dependencies.getQuickAddFavoriten().length;
            text("settingsQuickBereicheMenuSub", bereiche === 1 ? "1 Bereich aktiv" : `${bereiche} Bereiche aktiv`);
            text("settingsQuickBetraegeMenuSub", dependencies.getQuickAmounts().map(wert => dependencies.formatInputBetrag(wert) + " €").join(" · "));
            const offen = document.getElementById("storageV2Conflicts")?.childElementCount || 0;
            text("settingsSicherungMenuSub", offen ? `${offen} ${offen === 1 ? "Änderung" : "Änderungen"} prüfen` : "Stände auf dem Server");
        }

        // Öffnet eine Auswahl oder Themenseite. Kategorien und Händler haben eigene Öffner in ihren Dateien.
        function openSettingsSeite(id) {
            show(id);
            if (id === "settingsBackupView" || ["settingsSicherungView", "settingsBackupDateiView", "settingsLoeschenView"].includes(id)) {
                dependencies.setBackupStatus("");
                dependencies.prepareStorageSettings();
            }
            if (id === "settingsDesignView" || ["settingsStartseiteView", "settingsFarbmodusView", "settingsButtonsView"].includes(id)) dependencies.renderDesignSettings();
            if (id === "settingsGesturesView") dependencies.renderGestureSettings();
            if (id === "settingsQuickBereicheView" || id === "settingsQuickFavoritenView") dependencies.renderQuickAddSettings();
            if (id === "settingsQuickBetraegeView") dependencies.renderQuickAmountSettings();
            if (SETTINGS_AUSWAHL.includes(id)) renderSettingsAuswahl();
        }

        function prepareSettingsBackPreview(id) {
            if (id === "home") {
                dependencies.verarbeiteFaelligeGeplanteAusgaben();
                dependencies.renderHomeUebersicht();
            } else if (id === "settingsView") {
                // Hauptseite der Einstellungen: nur feste Texte, nichts zu aktualisieren.
            } else if (SETTINGS_AUSWAHL.includes(id)) {
                renderSettingsAuswahl();
            } else return false;
            return true;
        }

        function goHome() {
            // A back gesture already prepared the live home behind its preview.
            // Ordinary navigation still processes and renders the page normally.
            const prepared = context.session.backSwipePreparedView === "home";
            if (!prepared) dependencies.verarbeiteFaelligeGeplanteAusgaben();
            show("home");
            if (!prepared) dependencies.renderHomeUebersicht();
        }

        function openUebersicht() {
            if (dependencies.isTravelMode?.()) { dependencies.openTravelOverview(); return; }
            const prepared = context.session.backSwipePreparedView === "uebersichtView";
            if (!prepared) dependencies.verarbeiteFaelligeGeplanteAusgaben();
            show("uebersichtView");
            if (!prepared) dependencies.renderUebersicht();
        }

        function openSparenInvestieren(direktHinzufuegen = false) {
            dependencies.closeAddSheet();
            show("sparenInvestierenView");
            const datum = document.getElementById("sparenInvestierenDatum");
            if (datum && !datum.value) datum.value = dependencies.heuteISO();
            dependencies.renderSparenInvestieren();
            if (direktHinzufuegen) dependencies.toggleCategoryAdd("sparenInvestierenAddPanel", "sparenInvestierenBetrag");
        }

        function openGeplanteAusgaben(direktHinzufuegen = false) {
            dependencies.closeAddSheet();
            dependencies.verarbeiteFaelligeGeplanteAusgaben();
            show("geplanteAusgabenView");
            const datum = document.getElementById("geplantDatum");
            if (datum && !datum.value) datum.value = dependencies.heuteISO();
            dependencies.updateGeplantKategorieSelect();
            dependencies.updateGeplantBereichUI(false);
            dependencies.renderGeplanteAusgaben();
            if (direktHinzufuegen) dependencies.toggleCategoryAdd("geplantAddPanel", "geplantText");
        }

        function openStatistik() {
            show("statistikView");
        }

        function openSettings() {
            show("settingsView");
        }

        function openSettingsBudget() {
            show("settingsBudgetView");
            const z = dependencies.getGehaltszeitraum();
            const startInput = document.getElementById("startgehaltInput");
            const tagInput = document.getElementById("gehaltstagInput");
            if (startInput) startInput.value = dependencies.getStartgehalt(z) || "";
            if (tagInput) tagInput.value = dependencies.getGehaltstag();
            dependencies.renderNextSalarySettings();
        }

        function openSettingsWarnings() {
            show("settingsWarningsView");
            dependencies.renderWarnSettings();
        }

        function openReisen() {
            if (dependencies.isTravelMode?.()) { dependencies.openTravelOverview(); return; }
            show("reisen");
            dependencies.closeCategoryAddPanels();

            // 🔥 WICHTIG: alte Land-Ansicht komplett resetten
            document.getElementById("land")?.classList.add("hidden");

            context.session.state.editLandName = null;
            context.session.offeneVersicherung = null;

            dependencies.renderLaender();
        }

        function openVersicherungen() {
            show("versicherungenView");
            dependencies.closeCategoryAddPanels();
            context.session.state.editVersicherungId = null;

            const datum = document.getElementById("versDatum");
            const monat = document.getElementById("versMonat");

            if (datum && !datum.value) datum.value = dependencies.heuteISO();
            if (monat) monat.value = String(dependencies.getAktuellerMonat());

            dependencies.renderVersicherungen();
        }

        function openHaushalt() {
            show("haushaltView");
            dependencies.closeCategoryAddPanels();
            context.session.state.editHaushaltId = null;

            const datum = document.getElementById("hausDatum");
            if (datum && !datum.value) datum.value = dependencies.heuteISO();
            dependencies.applyLetzteAlltagsKategorie("haushalt");

            dependencies.renderHaushalt();
        }

        function openFreizeit() {
            show("freizeitView");
            dependencies.closeCategoryAddPanels();
            context.session.state.editFreizeitId = null;

            const datum = document.getElementById("freizeitDatum");
            if (datum && !datum.value) datum.value = dependencies.heuteISO();
            dependencies.applyLetzteAlltagsKategorie("freizeit");

            dependencies.renderFreizeit();
            dependencies.setupFreizeitEnterFlow();
        }

        function openAusgabenArchiv(typ) {
            context.session.state.ausgabenArchivTyp = typ === "freizeit" ? "freizeit" : "haushalt";
            context.session.state.editAusgabenArchivId = null;
            const suche = document.getElementById("ausgabenArchivSuche");
            if (suche) suche.value = "";
            show("ausgabenArchivView");
            dependencies.renderAusgabenArchiv();
        }

        function closeAusgabenArchiv() {
            context.session.state.editAusgabenArchivId = null;
            if (context.session.state.ausgabenArchivTyp === "freizeit") openFreizeit();
            else openHaushalt();
        }

        function openEinnahmen() {
            show("einnahmenView");
            dependencies.closeCategoryAddPanels();
            context.session.state.editEinnahmeId = null;

            const datum = document.getElementById("einnahmenDatum");
            if (datum && !datum.value) datum.value = dependencies.heuteISO();

            dependencies.renderEinnahmen();
        }

        function openKosten() {
            show("kostenView");
            dependencies.closeCategoryAddPanels();

            const datum = document.getElementById("costDatum");
            if (datum && !datum.value) datum.value = dependencies.heuteISO();

            dependencies.renderLaufendeKosten();
        }

        function hideAllViews() {
            ["versicherungenView", "haushaltView", "freizeitView", "einnahmenView", "kostenView"].forEach(id => {
                document.getElementById(id)?.classList.add("hidden");
            });
        }

        function toggleKostenDetails() {
            context.session.state.homeKostenOffen = !context.session.state.homeKostenOffen;
            dependencies.renderHomeUebersicht();
        }

        function toggleFaelligDetails() {
            context.session.state.homeFaelligOffen = !context.session.state.homeFaelligOffen;
            dependencies.renderHomeUebersicht();
        }

        // Swipe only on the tab landing pages. Reuse the same actions as a
        // tap on the bottom bar so routing and unsaved-input checks still apply.
        const tabSwipePages = {
            home: "home", uebersichtView: "overview", statistikView: "statistics",
            reisen: "reisen", travelOverviewView: "reisen"
        };
        const tabSwipeBlocked = "dialog[open], .sheet-backdrop:not(.hidden), .swipe-selection-mode";
        const tabSwipeIgnore = "input, textarea, select, [contenteditable], .category-add-panel, .swipe-entry-shell, .item, .home-booking-row, [data-horizontal-scroll]";

        let swipe = null;

        function tabSwipeDestination(page, direction) {
            const nav = document.getElementById("categoryBottomNav");
            if (!nav || nav.classList.contains("hidden")) return null;
            const travelMode = dependencies.isTravelMode?.();
            const buttons = [...nav.querySelectorAll("[data-main-tab]")]
                .filter(button => !travelMode || button.dataset.mainTab !== "overview");
            const index = buttons.findIndex(button => button.dataset.mainTab === tabSwipePages[page.id]);
            const button = index < 0 ? null : buttons[index + (direction < 0 ? 1 : -1)];
            if (!button) return null;
            const ids = {home: "home", overview: "uebersichtView", statistics: "statistikView", reisen: "reisen"};
            const tab = button.dataset.mainTab;
            const travelTrips = travelMode && tab === "reisen" ? dependencies.travelModeTrips?.() : null;
            const targetId = travelTrips ? (travelTrips.length === 1 ? "land" : "travelOverviewView") : ids[tab];
            return {button, targetId, direction};
        }

        // Prepare category destinations offscreen so their preview is current.
        function prepareBackCategoryPreview(id) {
            if (id === "uebersichtView") { dependencies.verarbeiteFaelligeGeplanteAusgaben(); dependencies.renderUebersicht(); }
            else if (id === "reisen") dependencies.renderLaender();
            else if (id === "travelOverviewView") dependencies.renderTravelCountries();
            else return false;
            return true;
        }

        function prepareTabPreviewTarget(target) {
            if (target.id === "reisen") dependencies.renderLaender();
            else if (target.id === "statistikView") dependencies.renderStatistik?.();
            else if (target.id === "uebersichtView") dependencies.renderUebersicht();
            else if (target.id === "travelOverviewView") dependencies.renderTravelCountries();
        }

        function prepareTabSwipeTargets(page) {
            if (!tabSwipePages[page.id] || document.querySelector(tabSwipeBlocked)) return [];
            return [-1, 1].flatMap(direction => {
                const destination = tabSwipeDestination(page, direction);
                if (!destination || destination.targetId === "land") return [];
                const target = document.getElementById(destination.targetId);
                if (!target) return [];
                prepareTabPreviewTarget(target);
                return [target];
            });
        }

        function startTabPreview(page, destination, startTime) {
            const {targetId, direction} = destination;
            // A single active trip opens its detail view through the normal router.
            if (targetId === "land" || window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches) return false;
            const target = document.getElementById(targetId);
            if (!target) return false;
            return dependencies.beginTabSlide?.(page, target, direction, () => prepareTabPreviewTarget(target), startTime) === true;
        }

        // A swipe released while the previous slide was still finishing (about
        // 0.1 s) is not lost: decide it now, play it once that slide has ended.
        function queueTabSwipe(start, event) {
            const touch = event.changedTouches[0];
            if (event.changedTouches.length !== 1 || touch.identifier !== start.identifier) return;
            const dx = touch.clientX - start.x;
            const distance = Math.abs(dx);
            const elapsed = Math.max(1, performance.now() - start.time);
            if (distance < Math.abs(touch.clientY - start.y) * 1.5) return;
            if (!(distance >= 64 || (distance >= 20 && distance / elapsed > .45))) return;
            if (event.cancelable) event.preventDefault();
            let frames = 0;
            const run = () => {
                if (swipe) return; // a newer touch has taken over
                if (dependencies.isTabSlideBusy?.()) {
                    if (++frames < 40) requestAnimationFrame(run);
                    return;
                }
                const page = Object.keys(tabSwipePages).map(id => document.getElementById(id))
                    .find(view => view && !view.classList.contains("hidden"));
                if (!page || document.querySelector(tabSwipeBlocked)) return;
                const destination = tabSwipeDestination(page, Math.sign(dx));
                if (!destination) return;
                if (startTabPreview(page, destination, start.time)) {
                    // First move only sets the start: the page animates from 0, no jump.
                    dependencies.moveTabSlide?.(dx);
                    dependencies.finishTabSlide?.(() => destination.button.click());
                } else destination.button.click();
            };
            requestAnimationFrame(run);
        }

        document.addEventListener("touchstart", event => {
            if (swipe?.animated) dependencies.finishTabSlide?.();
            swipe = null;
            if (event.touches.length !== 1 || event.defaultPrevented ||
                event.target.closest?.(tabSwipeIgnore) || document.querySelector(tabSwipeBlocked)) return;
            const page = Object.keys(tabSwipePages).map(id => document.getElementById(id))
                .find(view => view && !view.classList.contains("hidden"));
            if (!page || page.querySelector(".category-add-panel:not(.hidden), .alltag-overflow[open]")) return;
            // Short tabs leave part of the screen to the document background.
            // Gestures that start there belong to the visible main tab too.
            if (event.target !== document.body && event.target !== document.documentElement && !page.contains(event.target)) return;
            const {clientX: x, clientY: y, identifier} = event.touches[0];
            // Leave the screen edges to the browser and the existing back gesture.
            if ((x <= 28 && !["reisen", "travelOverviewView"].includes(page.id)) || x < 0 || x >= window.innerWidth - 28) return;
            swipe = {page, x, y, identifier, time: performance.now(), horizontal: false};
            if (x <= 28 && ["reisen", "travelOverviewView"].includes(page.id) && event.cancelable) {
                event.preventDefault();
            }
        }, {passive: false});

        document.addEventListener("touchmove", event => {
            if (!swipe) return;
            const touch = event.touches[0];
            if (event.touches.length !== 1 || touch.identifier !== swipe.identifier ||
                event.defaultPrevented || !event.cancelable) {
                if (swipe.animated) dependencies.finishTabSlide?.();
                swipe = null;
                return;
            }
            const horizontalDistance = touch.clientX - swipe.x;
            const dx = Math.abs(horizontalDistance);
            const dy = Math.abs(touch.clientY - swipe.y);
            if (!swipe.horizontal) {
                if (Math.max(dx, dy) < 12) return;
                if (dx < dy * 1.5) { swipe = null; return; }
                // The previous slide is still finishing (at most ~0.1 s): keep this
                // gesture alive and recognise it as soon as the new page is shown.
                if (dependencies.isTabSlideBusy?.()) { swipe.waiting = true; event.preventDefault(); return; }
                const page = Object.keys(tabSwipePages).map(id => document.getElementById(id))
                    .find(view => view && !view.classList.contains("hidden"));
                if (!page || document.querySelector(tabSwipeBlocked)) { swipe = null; return; }
                swipe.page = page;
                const destination = tabSwipeDestination(swipe.page, Math.sign(horizontalDistance));
                if (!destination) { swipe = null; return; }
                swipe.destination = destination;
                swipe.animated = startTabPreview(swipe.page, destination, swipe.time);
                swipe.horizontal = true;
            }
            // Always the full distance since touchstart; the animation subtracts
            // the recognition slop only from the displayed offset.
            if (swipe.animated) dependencies.moveTabSlide?.(horizontalDistance);
            event.preventDefault();
        }, {passive: false});

        document.addEventListener("touchend", event => {
            const start = swipe;
            swipe = null;
            if (start?.waiting && !start.horizontal) { queueTabSwipe(start, event); return; }
            if (!start?.horizontal) return;
            const touch = event.changedTouches[0];
            const valid = event.changedTouches.length === 1 && touch.identifier === start.identifier &&
                !event.defaultPrevented && !start.page.classList.contains("hidden") &&
                !document.querySelector(tabSwipeBlocked);
            const dx = valid ? touch.clientX - start.x : 0;
            const {direction, button} = start.destination;
            const distance = dx * direction;
            const commit = valid && distance >= 64 && distance >= Math.abs(touch.clientY - start.y) * 1.5;
            if (event.cancelable) event.preventDefault();
            if (start.animated) {
                if (valid) dependencies.moveTabSlide?.(dx, false);
                // The animation decides from distance and release speed, so a
                // quick flick commits and flicking back cancels.
                const candidate = valid && distance > 0 && distance >= Math.abs(touch.clientY - start.y) * 1.5;
                dependencies.finishTabSlide?.(candidate ? () => button.click() : undefined, true);
            } else if (commit) button.click();
        }, {passive: false});

        document.addEventListener("touchcancel", () => {
            if (swipe?.animated) dependencies.finishTabSlide?.();
            swipe = null;
        }, {passive: true});

return { prepareSettingsBackPreview, prepareBackCategoryPreview, prepareTabSwipeTargets, monatZuZahl, safeId, show, goHome, openUebersicht, openSparenInvestieren, openGeplanteAusgaben, openStatistik, openSettings, openSettingsSeite, openSettingsBudget, openSettingsWarnings, openReisen, openVersicherungen, openHaushalt, openFreizeit, openAusgabenArchiv, closeAusgabenArchiv, openEinnahmen, openKosten, hideAllViews, toggleKostenDetails, toggleFaelligDetails };
});
