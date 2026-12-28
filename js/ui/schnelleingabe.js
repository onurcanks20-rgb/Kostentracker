Kostentracker.module({
  "id": "js/ui/schnelleingabe.js",
  "dependencies": [
    "addKategorie",
    "renderAlltagKategorieGrid",
    "openAccessibleDialog",
    "closeAccessibleDialog",
    "openEditorLayer",
    "closeEditorLayer",
    "lockEditorBackground",
    "unlockEditorBackground",
    "cancelCategoryAdd",
    "getReiseInputCurrency",
    "prepareReiseExpenseRate",
    "updateReiseAmountPreview",
    "formatInputBetrag",
    "generateId",
    "getAktuellerMonat",
    "heuteISO",
    "openReisen",
    "parseBetrag",
    "renderHomeUebersicht",
    "renderListe",
    "resetAddReminderForPanel",
    "resetRecurringOptions",
    "setupQuickAddEnterFlow",
    "setupUniversalAddEnterFlow",
    "speichern",
    "updateDropdown",
    "prepareEntryTime"
  ],
  "session": [
    "QUICK_ADD_DEFAULT",
    "QUICK_ADD_OPTIONEN",
    "aktuellesLand",
    "quickKategorie",
    "startQuickAddContext",
    "state"
  ],
  "read": [
    "Einstellungen",
    "Reisen",
    "ReisenMeta"
  ],
  "write": [
    "Einstellungen",
    "Reisen",
    "ReisenMeta"
  ],
  "replace": false
}, (context, dependencies) => {
"use strict";
// Kostentracker Hauptversion: js/ui/schnelleingabe.js
// Privater Modulbereich; Zugriffe ausschließlich über die deklarierten Dienstschnittstellen.

        function getQuickAddFavoriten() {
            context.repository.view.Einstellungen ??= {};
            if (!Array.isArray(context.repository.view.Einstellungen.quickAddFavoriten)) context.repository.view.Einstellungen.quickAddFavoriten = [...context.session.QUICK_ADD_DEFAULT];
            return context.repository.view.Einstellungen.quickAddFavoriten;
        }

        function fillQuickChoice(button, label, symbol) {
            button.type = "button";
            button.setAttribute("aria-label", label);
            const icon = document.createElement("span");
            icon.className = "quick-choice-icon";
            icon.innerHTML = '<svg class="alltag-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><use href="#alltag-' + symbol + '"></use></svg>';
            const text = document.createElement("span");
            text.className = "quick-choice-label";
            text.textContent = label;
            const arrow = document.createElement("span");
            arrow.className = "quick-choice-chevron";
            arrow.innerHTML = '<svg class="alltag-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><use href="#alltag-chevron"></use></svg>';
            button.append(icon, text, arrow);
        }

        function renderQuickAddMenu() {
            const host = document.getElementById("quickAddChoices");
            if (!host) return;
            host.innerHTML = "";
            const favoriten = getQuickAddFavoriten().filter(key => context.session.QUICK_ADD_OPTIONEN[key]);
            if (!favoriten.length) {
                host.innerHTML = '<div class="quick-add-empty">Keine Favoriten ausgewählt.<br>Du kannst sie unter Einstellungen → Schnelleingabe festlegen.</div>';
                return;
            }
            favoriten.forEach(key => {
                const option = context.session.QUICK_ADD_OPTIONEN[key];
                const btn = document.createElement("button");
                btn.className = "add-choice";
                const choices = {
                    haushalt: ["Haushalt", "cart"], freizeit: ["Freizeit", "activity"],
                    einnahmen: ["Einnahme", "income"], fixkosten: ["Fixkosten", "receipt"],
                    versicherungen: ["Versicherung", "shield"], geplant: ["Geplante Ausgabe", "calendar"],
                    sparen: ["Sparen & Investieren", "wallet"], reisen: ["Reise", "plane"]
                };
                const [label, symbol] = choices[key] || [option.label, "spark"];
                fillQuickChoice(btn, label, symbol);
                btn.addEventListener("click", option.action);
                host.appendChild(btn);
            });
        }

        function toggleQuickAddSettingsPanel(forceOpen) {
            const panel = document.getElementById("quickAddSettingsPanel");
            const btn = document.getElementById("quickAddSettingsToggle");
            if (!panel || !btn) return;
            const sollOeffnen = typeof forceOpen === "boolean" ? forceOpen : panel.classList.contains("hidden");
            panel.classList.toggle("hidden", !sollOeffnen);
            btn.setAttribute("aria-expanded", sollOeffnen ? "true" : "false");
            if (sollOeffnen) renderQuickAddSettings();
        }

        function getQuickAmounts() {
            const fallback = [5, 10, 20, 50];
            const values = context.repository.view.Einstellungen?.schnellbetraege;
            if (!Array.isArray(values) || values.length !== 4) return fallback;
            return values.map((wert, index) => {
                const n = dependencies.parseBetrag(wert);
                return Number.isFinite(n) && n > 0 ? n : fallback[index];
            });
        }

        function renderQuickAmountSettings() {
            getQuickAmounts().forEach((wert, index) => {
                const input = document.getElementById(`quickAmount${index + 1}`);
                if (input) input.value = dependencies.formatInputBetrag(wert);
            });
        }

        function saveQuickAmounts() {
            const values = [1,2,3,4].map(index => dependencies.parseBetrag(document.getElementById(`quickAmount${index}`)?.value));
            if (values.some(v => !Number.isFinite(v) || v <= 0)) {
                alert("Bitte vier gültige Schnellbeträge größer als 0 eingeben.");
                return;
            }
            context.repository.view.Einstellungen.schnellbetraege = values;
            if (dependencies.speichern() === false) return;
            renderQuickAmountSettings();
        }

        function renderQuickAddSettings() {
            renderHomeQuickFavoriteSettings();
            const host = document.getElementById("quickAddSettingsList");
            if (!host) return;
            const aktiv = getQuickAddFavoriten();
            const reihenfolge = [...aktiv, ...context.session.QUICK_ADD_DEFAULT.filter(key => !aktiv.includes(key))];
            host.innerHTML = "";
            reihenfolge.forEach((key, index) => {
                const option = context.session.QUICK_ADD_OPTIONEN[key];
                if (!option) return;
                const row = document.createElement("div");
                row.className = "quick-fav-row";

                const label = document.createElement("label");
                label.className = "quick-fav-toggle";
                const cb = document.createElement("input");
                cb.type = "checkbox";
                cb.checked = aktiv.includes(key);
                cb.addEventListener("change", () => toggleQuickAddFavorit(key, cb.checked));
                const text = document.createElement("span");
                text.className = "quick-fav-label";
                text.textContent = option.label;
                label.append(cb, text);

                const actions = document.createElement("div");
                actions.className = "quick-fav-actions";
                const activeIndex = aktiv.indexOf(key);
                const up = document.createElement("button");
                up.type = "button"; up.textContent = "↑"; up.setAttribute("aria-label", "Nach oben");
                up.disabled = activeIndex <= 0;
                up.addEventListener("click", () => moveQuickAddOption(key, -1));
                const down = document.createElement("button");
                down.type = "button"; down.textContent = "↓"; down.setAttribute("aria-label", "Nach unten");
                down.disabled = activeIndex < 0 || activeIndex >= aktiv.length - 1;
                down.addEventListener("click", () => moveQuickAddOption(key, 1));
                actions.append(up, down);
                row.append(label, actions);
                host.appendChild(row);
            });
        }

        function toggleQuickAddFavorit(key, aktivieren) {
            const aktuell = getQuickAddFavoriten();
            if (aktivieren) {
                if (!aktuell.includes(key)) aktuell.push(key);
            } else {
                context.repository.view.Einstellungen.quickAddFavoriten = aktuell.filter(x => x !== key);
            }
            if (dependencies.speichern() === false) return;
            renderQuickAddSettings();
        }

        function moveQuickAddOption(key, richtung) {
            const aktiv = [...getQuickAddFavoriten()];
            const index = aktiv.indexOf(key);
            const neu = index + richtung;
            if (index < 0 || neu < 0 || neu >= aktiv.length) return;
            [aktiv[index], aktiv[neu]] = [aktiv[neu], aktiv[index]];
            context.repository.view.Einstellungen.quickAddFavoriten = aktiv;
            if (dependencies.speichern() === false) return;
            renderQuickAddSettings();
        }

        function homeQuickFavoriteOptions() {
            const options = new Map();
            const areas = [
                {grid:"haus", group:"haushalt", label:"Haushalt", panel:"hausAddPanel", focus:"hausBetrag"},
                {grid:"freizeit", group:"freizeit", label:"Freizeit", panel:"freizeitAddPanel", focus:"freizeitBetrag"},
                {grid:"reise", group:"reisen", label:"Reise"}
            ];
            for (const [key, label, icon] of [
                ["haushalt","Haushalt","cart"], ["freizeit","Freizeit","activity"],
                ["einnahmen","Einnahme","income"], ["fixkosten","Fixkosten","receipt"],
                ["versicherungen","Versicherung","shield"], ["geplant","Geplante Ausgabe","calendar"],
                ["sparen","Sparen & Investieren","wallet"], ["reisen","Reiseausgabe","plane"]
            ]) {
                const option = context.session.QUICK_ADD_OPTIONEN?.[key];
                if (option) options.set(key,{label,icon,action:option.action});
            }
            for (const {grid, group, label, panel, focus} of areas) {
                if (grid !== "reise") dependencies.renderAlltagKategorieGrid(grid);   // eigene Kategorien mit anbieten
                for (const button of document.querySelectorAll(`#${grid}KategorieGrid [data-category]`)) {
                    const category = button.dataset.category;
                    const pickerLabel = grid === "freizeit" && category === "Essen / Trinken" ? "Essen" : category;
                    const tileLabel = grid === "reise" || category === "Sonstiges" ? `${pickerLabel} · ${label}` : pickerLabel;
                    const icon = button.querySelector("use")?.getAttribute("href")?.replace("#alltag-", "") || "plus";
                    options.set(`${grid}:${category}`, {
                        label: tileLabel, pickerLabel, icon, group,
                        action: grid === "reise"
                            ? () => openReiseAuswahlFromHome(category)
                            : () => openStartQuickAdd(panel, focus, {area:grid, category})
                    });
                }
            }
            return options;
        }

        function selectedHomeQuickFavorites(options) {
            const saved = context.repository.view.Einstellungen?.startseitenFavoriten;
            return Array.isArray(saved) ? [...new Set(saved.filter(key => options.has(key)))] : [];
        }

        function renderHomeQuickFavorites() {
            const host = document.getElementById("homeQuickFavoriteTiles");
            if (!host) return;
            const options = homeQuickFavoriteOptions();
            const favorites = selectedHomeQuickFavorites(options);
            const signature = JSON.stringify(favorites);
            if (host.dataset.favorites === signature) return;
            host.dataset.favorites = signature;
            host.replaceChildren();
            for (const key of favorites) {
                const {label, icon, action} = options.get(key);
                const button = document.createElement("button");
                button.className = "home-quick-favorite";
                fillQuickChoice(button, label, icon);
                button.querySelector(".quick-choice-chevron").remove();
                button.addEventListener("click", action);
                host.appendChild(button);
            }
        }

        function saveHomeQuickFavorites(favorites) {
            context.repository.view.Einstellungen.startseitenFavoriten = favorites;
            if (dependencies.speichern() === false) return false;
            renderHomeQuickFavoriteSettings();
            return true;
        }

        function homeQuickFavoriteChoice(key, label, icon) {
            const button = document.createElement("button");
            button.className = "add-choice";
            fillQuickChoice(button, label, icon);
            const indicator = button.querySelector(".quick-choice-chevron");
            indicator.classList.add("home-quick-choice-plus");
            indicator.querySelector("use").setAttribute("href", "#alltag-plus");
            button.addEventListener("click", () => {
                const current = selectedHomeQuickFavorites(homeQuickFavoriteOptions());
                if (current.includes(key) || saveHomeQuickFavorites([...current,key])) {
                    dependencies.closeAccessibleDialog("homeQuickFavoritePicker");
                }
            });
            return button;
        }

        function openHomeQuickFavoritePicker() {
            const dialog = document.getElementById("homeQuickFavoritePicker");
            const host = document.getElementById("homeQuickFavoriteChoices");
            if (!host || dialog?.open) return;

            const options = homeQuickFavoriteOptions();
            const favorites = new Set(selectedHomeQuickFavorites(options));
            host.replaceChildren();
            for (const [key, option] of options) {
                if (option.group) continue;
                const subcategories = [...options].filter(([, child]) => child.group === key);
                if (!subcategories.length) {
                    if (!favorites.has(key)) host.appendChild(homeQuickFavoriteChoice(key, option.label, option.icon));
                    continue;
                }

                const details = document.createElement("details");
                details.setAttribute("name", "home-quick-favorite-category");
                const summary = document.createElement("summary");
                fillQuickChoice(summary, key === "reisen" ? "Reisen" : option.label, option.icon);
                const choices = document.createElement("div");
                choices.className = "home-quick-favorite-subcategories";
                for (const [childKey, child] of subcategories) {
                    if (!favorites.has(childKey)) {
                        choices.appendChild(homeQuickFavoriteChoice(childKey, child.pickerLabel, child.icon));
                    }
                }
                if (!favorites.has(key)) {
                    choices.appendChild(homeQuickFavoriteChoice(key, `${option.label} allgemein`, option.icon));
                }
                if (choices.children.length) {
                    details.append(summary, choices);
                    host.appendChild(details);
                }
            }
            if (!host.children.length) {
                const message = document.createElement("p");
                message.textContent = "Alle Schnellzugriffe sind bereits hinzugefügt.";
                host.appendChild(message);
            }
            host.scrollTop = 0;
            dependencies.openAccessibleDialog("homeQuickFavoritePicker", "homeQuickFavoritePickerTitle");
        }

        function renderHomeQuickFavoriteSettings() {
            const host = document.getElementById("homeQuickFavoriteSettings");
            if (!host) return;
            const options = homeQuickFavoriteOptions();
            const favorites = selectedHomeQuickFavorites(options);
            host.replaceChildren();
            favorites.forEach((key,index) => {
                const {label} = options.get(key);
                const row = document.createElement("div");
                row.className = "quick-fav-row";
                const name = document.createElement("span");
                name.textContent = label;
                const actions = document.createElement("div");
                actions.className = "quick-fav-actions";
                for (const [symbol, description, direction] of [["↑","Nach oben",-1],["↓","Nach unten",1],["×","Entfernen",0]]) {
                    const button = document.createElement("button");
                    button.type = "button";
                    button.textContent = symbol;
                    button.setAttribute("aria-label", `${label} · ${description}`);
                    button.disabled = direction !== 0 && (index + direction < 0 || index + direction >= favorites.length);
                    button.addEventListener("click", () => {
                        const current = selectedHomeQuickFavorites(homeQuickFavoriteOptions());
                        const from = current.indexOf(key), to = from + direction;
                        if (from < 0 || to < 0 || to >= current.length) return;
                        if (direction) [current[from],current[to]] = [current[to],current[from]];
                        else current.splice(from,1);
                        saveHomeQuickFavorites(current);
                    });
                    actions.appendChild(button);
                }
                row.append(name,actions);
                host.appendChild(row);
            });
        }

        const addActionsByView = new Map([
            ["haushaltView", ["hausAddPanel", "Haushaltsausgabe hinzufügen"]],
            ["freizeitView", ["freizeitAddPanel", "Freizeitausgabe hinzufügen"]],
            ["einnahmenView", ["einnahmenAddPanel", "Einnahme hinzufügen"]],
            ["kostenView", ["kostenAddPanel", "Fixkosten hinzufügen"]],
            ["versicherungenView", ["versAddPanel", "Versicherung hinzufügen"]],
            ["geplanteAusgabenView", ["geplantAddPanel", "Geplante Ausgabe hinzufügen"]],
            ["sparenInvestierenView", ["sparenInvestierenAddPanel", "Sparbetrag hinzufügen"]],
            ["reisen", ["reisenAddPanel", "Land hinzufügen"]],
            ["travelOverviewView", ["reisenAddPanel", "Land hinzufügen"]],
            ["land", ["reiseAddPanel", "Reiseausgabe hinzufügen"]]
        ]);
        let mainNavAddAction;

        function updateMainNavAdd(viewId) {
            mainNavAddAction = addActionsByView.get(viewId);
            document.querySelector("#categoryBottomNav .main-nav-add")
                ?.setAttribute("aria-label", mainNavAddAction?.[1] || "Buchung hinzufügen");
        }

        function openAddSheet() {
            if (mainNavAddAction) {
                toggleCategoryAdd(mainNavAddAction[0]);
                return;
            }
            renderQuickAddMenu();
            document.getElementById("addSheet")?.classList.remove("hidden");
        }

        function closeAddSheet() {
            document.getElementById("addSheet")?.classList.add("hidden");
        }

        function prepareStartQuickAdd(panelId, focusCategoryAmount = true) {
            dependencies.prepareEntryTime(panelId);
            const today = dependencies.heuteISO();
            const dateIds = {
                geplantAddPanel: "geplantDatum",
                sparenInvestierenAddPanel: "sparenInvestierenDatum",
                hausAddPanel: "hausDatum",
                freizeitAddPanel: "freizeitDatum",
                einnahmenAddPanel: "einnahmenDatum",
                kostenAddPanel: "costDatum",
                versAddPanel: "versDatum",
                reiseAddPanel: "datum"
            };
            const dateEl = document.getElementById(dateIds[panelId]);
            if (dateEl && !dateEl.value) dateEl.value = today;
            if (panelId === "versAddPanel") {
                const monat = document.getElementById("versMonat");
                if (monat) monat.value = String(dependencies.getAktuellerMonat());
            }
            if (panelId === "hausAddPanel") applyLetzteAlltagsKategorie("haushalt", focusCategoryAmount);
            if (panelId === "freizeitAddPanel") applyLetzteAlltagsKategorie("freizeit", focusCategoryAmount);
            if (panelId === "reiseAddPanel") { applyLetzteReiseKategorie(false); dependencies.prepareReiseExpenseRate(true); }
        }

        function setQuickAmount(inputId, amount) {
            const input = document.getElementById(inputId);
            if (!input) return;
            input.value = String(amount).replace(".", ",");
            if (inputId === "betrag") dependencies.updateReiseAmountPreview();
            input.focus();
        }

        function prepareQuickEntryLayout(panelId) {
            const panel = document.getElementById(panelId);
            if (!panel) return;

            const config = {
                hausAddPanel: { amountId:"hausBetrag", textId:"hausText" },
                freizeitAddPanel: { amountId:"freizeitBetrag", textId:"freizeitText" },
                reiseAddPanel: { amountId:"betrag", textId:"text" }
            }[panelId];

            panel.classList.toggle("quick-entry-mode", !!config);
            panel.querySelectorAll(".quick-amount-row").forEach(el => el.remove());
            if (!config) return;

            const textInput = document.getElementById(config.textId);
            if (textInput) textInput.value = "";

            renderQuickAmounts(panelId, config.amountId);
        }

        function refreshReiseQuickAmounts() {
            const panel = document.getElementById("reiseAddPanel");
            if (!panel?.classList.contains("quick-entry-mode")) return;
            panel.querySelectorAll(".quick-amount-row").forEach(el => el.remove());
            renderQuickAmounts("reiseAddPanel", "betrag");
        }
        function renderQuickAmounts(panelId, amountId) {
            const amountInput = document.getElementById(amountId);
            if (!amountInput) return;
            if (panelId === "reiseAddPanel" && (dependencies.getReiseInputCurrency() || "EUR") !== "EUR") return;
            const row = document.createElement("div");
            row.className = "quick-amount-row";
            row.setAttribute("aria-label", "Schnellbeträge");
            getQuickAmounts().forEach(amount => {
                const btn = document.createElement("button");
                btn.type = "button";
                btn.className = "quick-amount-btn";
                btn.textContent = `${amount} €`;
                btn.addEventListener("click", () => setQuickAmount(amountId, amount));
                row.appendChild(btn);
            });
            const anchor = panelId === "reiseAddPanel" ? document.getElementById("reiseAmountInputRow") : amountInput;
            anchor?.insertAdjacentElement("afterend", row);
        }

        function openStartQuickAdd(panelId, focusId, favorite) {
            dismissCategoryAdd();
            closeAddSheet();
            closeStartQuickAdd();
            const panel = document.getElementById(panelId);
            const host = document.getElementById("startQuickAddHost");
            const sheet = document.getElementById("startQuickAddSheet");
            if (!panel || !host || !sheet) return;

            context.session.startQuickAddContext = {
                panel,
                parent: panel.parentNode,
                nextSibling: panel.nextSibling
            };
            host.appendChild(panel);
            panel.classList.remove("hidden");
            prepareStartQuickAdd(panelId, !favorite);
            if (favorite) {
                const chosen = Array.from(panel.querySelectorAll("[data-category]"))
                    .find(button => button.dataset.category === favorite.category);
                if (chosen && panelId === "reiseAddPanel") setReiseKategorie(favorite.category, chosen, false);
                else if (chosen) setQuickCategory(favorite.area, favorite.category, chosen, false);
            }
            prepareQuickEntryLayout(panelId);
            sheet.classList.remove("hidden");

            if (favorite) document.getElementById(focusId)?.focus();
            setTimeout(() => {
                if (context.session.startQuickAddContext?.panel !== panel) return;
                dependencies.setupUniversalAddEnterFlow(panelId);
                document.getElementById(focusId)?.focus();
            }, 80);
        }

        function closeStartQuickAdd() {
            const sheet = document.getElementById("startQuickAddSheet");
            if (context.session.startQuickAddContext?.panel) {
                const {panel, parent, nextSibling} = context.session.startQuickAddContext;
                panel.querySelectorAll(".quick-amount-row").forEach(el => el.remove());
                panel.classList.remove("quick-entry-mode");
                panel.classList.add("hidden");
                if (parent) {
                    if (nextSibling && nextSibling.parentNode === parent) parent.insertBefore(panel, nextSibling);
                    else parent.appendChild(panel);
                }
            }
            context.session.startQuickAddContext = null;
            sheet?.classList.add("hidden");
        }

        function closeReiseAuswahlSheet() {
            document.getElementById("reiseAuswahlSheet")?.classList.add("hidden");
        }

        function openReiseAuswahlFromHome(category) {
            closeAddSheet();

            const sheet = document.getElementById("reiseAuswahlSheet");
            const choices = document.getElementById("reiseAuswahlChoices");
            if (!sheet || !choices) return;

            const laender = Object.keys(context.repository.view.Reisen || {}).sort((a, b) => a.localeCompare(b, "de"));
            const heute = dependencies.heuteISO();
            const aktiveReisen = laender.filter(land => {
                const meta = context.repository.view.ReisenMeta?.[land];
                if (!meta?.von || !meta?.bis) return false;
                return heute >= meta.von && heute <= meta.bis;
            });

            function openTravelExpense(land) {
                context.session.aktuellesLand = land;
                dependencies.updateDropdown();
                openStartQuickAdd("reiseAddPanel", "betrag", category ? {category} : undefined);
                if (!category) setTimeout(() => applyLetzteReiseKategorie(true), 30);
            }

            // Eine aktive Reise wird direkt gewählt.
            if (aktiveReisen.length === 1) {
                openTravelExpense(aktiveReisen[0]);
                return;
            }

            choices.innerHTML = "";

            if (!laender.length) {
                const info = document.createElement("div");
                info.style.cssText = "padding:12px 4px 16px;opacity:.72;line-height:1.45;";
                info.textContent = "Noch keine Reise vorhanden. Lege zuerst eine Reise an.";
                choices.appendChild(info);

                const neu = document.createElement("button");
                neu.className = "add-choice";
                fillQuickChoice(neu, "Reise anlegen", "plus");
                neu.addEventListener("click", () => {
                    closeReiseAuswahlSheet();
                    dependencies.openReisen();
                    toggleCategoryAdd("reisenAddPanel", "landInput");
                });
                choices.appendChild(neu);
            } else {
                laender.forEach(land => {
                    const btn = document.createElement("button");
                    btn.className = "add-choice";
                    fillQuickChoice(btn, land, "plane");
                    btn.addEventListener("click", () => {
                        closeReiseAuswahlSheet();
                        openTravelExpense(land);
                    });
                    choices.appendChild(btn);
                });
            }

            sheet.classList.remove("hidden");
        }

        let categoryAdd = null;

        function dismissCategoryAdd(restoreScroll = true) {
            if (!categoryAdd) return;
            const {panel, location, editor} = categoryAdd;
            categoryAdd = null;
            panel.classList.add("hidden");
            location.replaceWith(panel);
            dependencies.closeEditorLayer(editor);
            dependencies.unlockEditorBackground("category-add", restoreScroll);
        }

        function cancelCategoryAdd() {
            dismissCategoryAdd();
        }

        function openCategoryAdd(panel) {
            const editor = document.getElementById("categoryAddDialog");
            const heading = document.getElementById("categoryAddTitle");
            const host = document.getElementById("categoryAddHost");
            const location = document.createComment("category form");
            heading.textContent = panel.querySelector("h3").textContent;
            const recurringPrefix = {
                kostenAddPanel: "recCost",
                versAddPanel: "recVers",
                einnahmenAddPanel: "recIncome",
                geplantAddPanel: "recPlanned",
                sparenInvestierenAddPanel: "recSavings"
            }[panel.id];
            if (recurringPrefix) dependencies.resetRecurringOptions(recurringPrefix);
            panel.before(location);
            host.appendChild(panel);
            panel.classList.remove("hidden");
            categoryAdd = {panel, location, editor};
            editor.querySelector(".fc-content").scrollTop = 0;
            dependencies.lockEditorBackground("category-add");
            dependencies.openEditorLayer(editor, heading, dependencies.cancelCategoryAdd);
        }

        function closeCategoryAddPanels() {
            dismissCategoryAdd();
            ["reisenAddPanel","reiseAddPanel","versAddPanel","hausAddPanel","freizeitAddPanel","einnahmenAddPanel","kostenAddPanel","geplantAddPanel","sparenInvestierenAddPanel"].forEach(id => {
                document.getElementById(id)?.classList.add("hidden");
            });
        }

        function toggleCategoryAdd(panelId, focusId) {
            const panel = document.getElementById(panelId);
            if (!panel) return;
            const opening = panel.classList.contains("hidden");
            closeCategoryAddPanels();
            if (!opening) return;

            dependencies.resetAddReminderForPanel(panelId);
            prepareStartQuickAdd(panelId, false);
            const firstId = dependencies.setupUniversalAddEnterFlow(panelId) || focusId;
            openCategoryAdd(panel);
            if (panelId === "reiseAddPanel" || panelId === "reisenAddPanel") {
                setTimeout(() => {
                    if (categoryAdd?.panel === panel) document.getElementById(firstId)?.focus({preventScroll:true});
                }, 30);
            }
        }

        function toggleFreiDetails() {
            context.session.state.freiDetailsOffen = !context.session.state.freiDetailsOffen;
            dependencies.renderHomeUebersicht();
        }

        function getLetzteKategorie(bereich, fallback) {
            const lk = context.repository.view.Einstellungen?.letzteKategorien || {};
            if (bereich === "reisen") return lk.reisen?.[context.session.aktuellesLand] || fallback;
            return lk[bereich] || fallback;
        }

        function merkeLetzteKategorie(bereich, kategorie) {
            context.repository.view.Einstellungen ??= {};
            context.repository.view.Einstellungen.letzteKategorien ??= { haushalt: "Einkauf", freizeit: "Essen / Trinken", reisen: {} };
            if (bereich === "reisen") {
                context.repository.view.Einstellungen.letzteKategorien.reisen ??= {};
                if (context.session.aktuellesLand) context.repository.view.Einstellungen.letzteKategorien.reisen[context.session.aktuellesLand] = kategorie;
            } else {
                context.repository.view.Einstellungen.letzteKategorien[bereich] = kategorie;
            }
        }

        function applyLetzteAlltagsKategorie(bereich, focusBetrag = true) {
            const isHaus = bereich === "haushalt";
            const prefix = isHaus ? "haus" : "freizeit";
            const fallback = isHaus ? "Einkauf" : "Essen / Trinken";
            const kat = getLetzteKategorie(bereich, fallback);
            dependencies.renderAlltagKategorieGrid(bereich);
            const btn = document.querySelector(`#${prefix}KategorieGrid [data-category="${CSS.escape(kat)}"]`)
                || document.querySelector(`#${prefix}KategorieGrid [data-category="${fallback}"]`)
                || document.querySelector(`#${prefix}KategorieGrid [data-category]`);
            setQuickCategory(prefix, btn?.dataset.category || fallback, btn, focusBetrag);
        }

        function focusBetragSchnell(id) {
            const el = document.getElementById(id);
            if (!el) return;
            setTimeout(() => {
                el.focus({ preventScroll: true });
                // Falls bereits ein Betrag steht, kann er direkt überschrieben werden.
                if (typeof el.select === "function" && el.value) el.select();
                el.scrollIntoView({ behavior: "smooth", block: "center" });
            }, 40);
        }

        function setQuickCategory(bereich, kategorie, button, focusBetrag = true) {
            const inputId = bereich === "haus" ? "hausKategorie" : "freizeitKategorie";
            const gridId = bereich === "haus" ? "hausKategorieGrid" : "freizeitKategorieGrid";
            const betragId = bereich === "haus" ? "hausBetrag" : "freizeitBetrag";
            const input = document.getElementById(inputId);
            if (input) input.value = kategorie;
            document.querySelectorAll(`#${gridId} .quick-category-btn`).forEach(btn => btn.classList.remove("selected"));
            button?.classList.add("selected");

            // Alltag schneller erfassen: Kategorie antippen -> Betragstastatur sofort bereit.
            if (button && focusBetrag) focusBetragSchnell(betragId);
        }

        function setReiseKategorie(kategorie, button, focusBetrag = true) {
            const select = document.getElementById("kategorieSelect");
            if (select) select.value = kategorie;
            document.querySelectorAll("#reiseKategorieGrid .quick-category-btn").forEach(btn => btn.classList.remove("selected"));
            button?.classList.add("selected");
            if (button && focusBetrag) focusBetragSchnell("betrag");
        }

        function applyLetzteReiseKategorie(focusBetrag = false) {
            const fallback = "Essen / Trinken";
            const kat = getLetzteKategorie("reisen", fallback);
            const btn = document.querySelector(`#reiseKategorieGrid [data-category="${CSS.escape(kat)}"]`)
                || document.querySelector(`#reiseKategorieGrid [data-category="${fallback}"]`);
            setReiseKategorie(btn?.dataset.category || fallback, btn, focusBetrag);
        }

        function renderQuickAdd() {

            let div = document.getElementById("quickAdd");
            if (!div) return;

            div.innerHTML = "";

            if (!context.session.aktuellesLand || !context.repository.view.Reisen?.[context.session.aktuellesLand]) return;

            Object.keys(context.repository.view.Reisen[context.session.aktuellesLand]).forEach(k => {

                let btn = document.createElement("button");
                btn.className = "quick-chip";
                btn.innerText = "➕ " + k;

                btn.onclick = () => quickAdd(k);

                div.appendChild(btn);
            });

            let addBtn = document.createElement("button");
            addBtn.innerText = "➕ Kategorie";
            addBtn.style.background = "#555";

            addBtn.onclick = () => {
                dependencies.addKategorie();
                renderQuickAdd(); // ok, aber optional (siehe Hinweis unten)
            };

            div.appendChild(addBtn);
        }

        function quickAdd(k) {

            context.session.quickKategorie = k;

            const titel = document.getElementById("quickTitel");
            const box = document.getElementById("quickBox");

            if (!titel || !box) return;

            titel.innerText = "➕ " + k;

            box.classList.remove("hidden");

            // Reset Felder
            const betrag = document.getElementById("quickBetrag");
            const text = document.getElementById("quickText");

            if (betrag) betrag.value = "";
            if (text) text.value = "";

            setTimeout(() => {
                box.classList.add("show");

                // optional: nur setzen, wenn nicht schon gesetzt
                dependencies.setupQuickAddEnterFlow();

                betrag?.focus();

            }, 10);
        }

        function toggleManual() {

            const box = document.getElementById("manualBox");
            if (!box) return;

            const wirdGeoeffnet = box.classList.contains("hidden");
            box.classList.toggle("hidden");
            if (wirdGeoeffnet) focusBetragSchnell("betrag");
        }

        function saveQuickAdd() {

            if (!context.session.aktuellesLand || !context.session.quickKategorie) return;

            let betrag = dependencies.parseBetrag(document.getElementById("quickBetrag")?.value);
            let text = document.getElementById("quickText")?.value || "";
            let datum = new Date().toISOString().split('T')[0];

            if (isNaN(betrag)) return;

            if (!context.repository.view.Reisen[context.session.aktuellesLand]) return;

            if (!Array.isArray(context.repository.view.Reisen[context.session.aktuellesLand][context.session.quickKategorie])) {
                context.repository.view.Reisen[context.session.aktuellesLand][context.session.quickKategorie] = [];
            }

            context.repository.view.Reisen[context.session.aktuellesLand][context.session.quickKategorie].push({
                id: dependencies.generateId(),
                betrag,
                text,
                datum
            });
            merkeLetzteKategorie("reisen", context.session.quickKategorie);

            if (dependencies.speichern() === false) return;

            const box = document.getElementById("quickBox");

            if (box) {
                box.classList.remove("show");

                setTimeout(() => {
                    box.classList.add("hidden");
                }, 200);
            }

            dependencies.renderListe();
        }

        // iPhone: Wischen in den Fenstern von unten (Schnelleingabe, "+", Reise-Auswahl) darf die Seite
        // dahinter nicht mitscrollen. Wie bei den Bearbeiten-Fenstern (kategorien-editor.js): Bewegung abfangen,
        // außer ein Bereich im Fenster kann in diese Richtung selbst scrollen.
        function kannSelbstScrollen(knoten, grenze, richtung) {
            for (let el = knoten; el && el !== grenze; el = el.parentElement) {
                if (!/(auto|scroll)/.test(getComputedStyle(el).overflowY) || el.scrollHeight <= el.clientHeight + 1) continue;
                if (richtung > 0 && el.scrollTop + el.clientHeight < el.scrollHeight - 1) return true;
                if (richtung < 0 && el.scrollTop > 0) return true;
            }
            return false;
        }
        for (const sheet of document.querySelectorAll(".sheet-backdrop")) {
            let letzte = null;
            sheet.addEventListener("touchstart", e => {
                letzte = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null;
            }, { passive: true });
            sheet.addEventListener("touchmove", e => {
                if (!letzte || e.touches.length !== 1) return;
                const finger = e.touches[0], dx = letzte.x - finger.clientX, dy = letzte.y - finger.clientY;
                letzte = { x: finger.clientX, y: finger.clientY };
                if (Math.abs(dx) > Math.abs(dy)) return;   // seitlich wischen bleibt erlaubt
                if (e.cancelable && !kannSelbstScrollen(e.target, sheet, dy)) e.preventDefault();
            }, { passive: false });
        }

return { renderHomeQuickFavorites, openHomeQuickFavoritePicker, dismissCategoryAdd, cancelCategoryAdd, refreshReiseQuickAmounts, getQuickAddFavoriten, renderQuickAddMenu, toggleQuickAddSettingsPanel, getQuickAmounts, renderQuickAmountSettings, saveQuickAmounts, renderQuickAddSettings, toggleQuickAddFavorit, moveQuickAddOption, updateMainNavAdd, openAddSheet, closeAddSheet, prepareStartQuickAdd, setQuickAmount, prepareQuickEntryLayout, openStartQuickAdd, closeStartQuickAdd, closeReiseAuswahlSheet, openReiseAuswahlFromHome, closeCategoryAddPanels, toggleCategoryAdd, toggleFreiDetails, getLetzteKategorie, merkeLetzteKategorie, applyLetzteAlltagsKategorie, focusBetragSchnell, setQuickCategory, setReiseKategorie, applyLetzteReiseKategorie, renderQuickAdd, quickAdd, toggleManual, saveQuickAdd };
});
