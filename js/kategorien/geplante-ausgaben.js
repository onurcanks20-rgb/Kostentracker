Kostentracker.module({
  "id": "js/kategorien/geplante-ausgaben.js",
  "dependencies": [
    "openCategoryEditor",
    "finishCategoryEditor",
    "alltagCategoryIcon",
    "appendEmptyAction",
    "beginUndoDelete",
    "closeStartQuickAdd",
    "bookFreizeitPlannedOccurrence",
    "bookHaushaltPlannedOccurrence",
    "bookReisePlannedOccurrence",
    "escapeHtml",
    "finishUndoDelete",
    "formatBetrag",
    "formatDateGroupLabel",
    "formatDatum",
    "formatInputBetrag",
    "formatText",
    "generateId",
    "getGehaltszeitraum",
    "heuteISO",
    "parseBetrag",
    "parseISODate",
    "readReminderControl",
    "renderHomeUebersicht",
    "renderUebersicht",
    "speichern",
    "speichernOhneHomeRender",
    "recurringActive",
    "recurringAmount",
    "recurringSummary",
    "renderRecurringOptions",
    "readRecurringOptions",
    "resetRecurringOptions"
  ],
  "session": [
    "state"
  ],
  "read": [
    "Reisen",
    "Geplante Ausgaben"
  ],
  "write": [
    "Geplante Ausgaben"
  ],
  "replace": false
}, (context, dependencies) => {
"use strict";
// Kostentracker Hauptversion: js/kategorien/geplante-ausgaben.js
// Privater Modulbereich; Zugriffe ausschließlich über die deklarierten Dienstschnittstellen.

        function updateGeplantBereichUI(setzeStandardBudget = false) {
            const bereich = document.getElementById("geplantBereich")?.value || "haushalt";
            const reiseWrap = document.getElementById("geplantReiseWrap");
            const reiseSelect = document.getElementById("geplantReise");
            const budgetSelect = document.getElementById("geplantBudgetWirksam");
            const hinweis = document.getElementById("geplantBudgetHinweis");

            if (reiseWrap) reiseWrap.classList.toggle("hidden", bereich !== "reisen");
            if (bereich === "reisen" && reiseSelect) {
                const vorher = reiseSelect.value;
                const laender = Object.keys(context.repository.view.Reisen || {}).sort((a,b) => a.localeCompare(b, "de"));
                reiseSelect.innerHTML = laender.length
                    ? laender.map(land => `<option value="${dependencies.escapeHtml(land)}">${dependencies.escapeHtml(land)}</option>`).join("")
                    : `<option value="">Keine Reise vorhanden</option>`;
                if (laender.includes(vorher)) reiseSelect.value = vorher;
            }

            if (setzeStandardBudget && budgetSelect) {
                budgetSelect.value = bereich === "reisen" ? "nein" : "ja";
            }
            if (hinweis) {
                hinweis.textContent = bereich === "reisen"
                    ? "Reisen sind standardmäßig nicht Teil deines Alltagsbudgets. Du kannst die Reservierung oben trotzdem bewusst aktivieren. Ab dem Folgetag wird die Ausgabe automatisch in die gewählte Reise übernommen."
                    : "Bei „Ja“ wird der Betrag im Gehaltszeitraum des geplanten Datums reserviert. Ab dem Folgetag wird er automatisch als echte Ausgabe übernommen.";
            }
            updateGeplantKategorieSelect();
        }

        function updateGeplantKategorieSelect() {
            const bereich = document.getElementById("geplantBereich")?.value || "haushalt";
            const select = document.getElementById("geplantKategorie");
            if (!select) return;
            let kategorien;
            if (bereich === "freizeit") {
                kategorien = ["Essen / Trinken", "Aktivität", "Geschenke", "Sonstiges"];
            } else if (bereich === "reisen") {
                const land = document.getElementById("geplantReise")?.value || "";
                const reise = context.repository.view.Reisen?.[land] || {};
                kategorien = Object.keys(reise).filter(k => Array.isArray(reise[k]));
                if (!kategorien.length) kategorien = ["Essen", "Trinken", "Transport", "Unterkunft", "Aktivität", "Einkauf", "Sonstiges"];
                kategorien.sort((a,b) => a.localeCompare(b, "de"));
            } else {
                kategorien = ["Einkauf", "Tanken", "Drogerie", "Sonstiges"];
            }
            const vorher = select.value;
            select.innerHTML = kategorien.map(k => `<option value="${dependencies.escapeHtml(k)}">${dependencies.escapeHtml(k)}</option>`).join("");
            if (kategorien.includes(vorher)) select.value = vorher;
        }

        function geplantDatumZuISO(d) {
            return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
        }

        function geplantNaechstesDatum(datum, wiederholung, ankerDatum = datum) {
            const d = dependencies.parseISODate(datum);
            const anker = dependencies.parseISODate(ankerDatum) || d;
            if (!d || !anker) return "";
            const ankerTag = anker.getDate();
            if (wiederholung === "monatlich") {
                const ziel = new Date(d.getFullYear(), d.getMonth() + 1, 1);
                const letzterTag = new Date(ziel.getFullYear(), ziel.getMonth() + 1, 0).getDate();
                ziel.setDate(Math.min(ankerTag, letzterTag));
                return geplantDatumZuISO(ziel);
            }
            if (wiederholung === "jaehrlich") {
                const zielJahr = d.getFullYear() + 1;
                const zielMonat = anker.getMonth();
                const letzterTag = new Date(zielJahr, zielMonat + 1, 0).getDate();
                return geplantDatumZuISO(new Date(zielJahr, zielMonat, Math.min(ankerTag, letzterTag)));
            }
            return "";
        }

        function geplanteAusgabenImZeitraum(von, bis) {
            const out = [];
            (context.repository.view["Geplante Ausgaben"] || []).forEach(e => {
                let datum = e.datum || "";
                const wiederholung = ["monatlich", "jaehrlich"].includes(e.wiederholung) ? e.wiederholung : "einmalig";
                let guard = 0;
                while (datum && guard++ < 240) {
                    const d = dependencies.parseISODate(datum);
                    if (!d || d > bis || wiederholung!=="einmalig"&&!dependencies.recurringActive(e,datum)) break;
                    if (d >= von) out.push({ ...e, datum, betrag: wiederholung==='einmalig'?dependencies.parseBetrag(e.betrag)||0:dependencies.recurringAmount(e,datum) });
                    if (wiederholung === "einmalig") break;
                    const next = geplantNaechstesDatum(datum, wiederholung, e.wiederholungStart || e.datum);
                    if (!next || next === datum) break;
                    datum = next;
                }
            });
            return out;
        }

        function geplanteReservierungenImZeitraum(von, bis) {
            return geplanteAusgabenImZeitraum(von, bis).filter(e => e.budgetWirksam !== false);
        }

        function addGeplanteAusgabe() {
            const text = dependencies.formatText(document.getElementById("geplantText")?.value);
            const betrag = dependencies.parseBetrag(document.getElementById("geplantBetrag")?.value);
            const datum = document.getElementById("geplantDatum")?.value || "";
            const wiederholungRaw = document.getElementById("geplantWiederholung")?.value || "einmalig";
            const wiederholung = ["monatlich", "jaehrlich"].includes(wiederholungRaw) ? wiederholungRaw : "einmalig";
            const bereichRaw = document.getElementById("geplantBereich")?.value || "haushalt";
            const bereich = ["haushalt", "freizeit", "reisen"].includes(bereichRaw) ? bereichRaw : "haushalt";
            const land = bereich === "reisen" ? (document.getElementById("geplantReise")?.value || "") : "";
            const kategorie = document.getElementById("geplantKategorie")?.value || "Sonstiges";
            const budgetWirksam = document.getElementById("geplantBudgetWirksam")?.value !== "nein";
            if (!text || !datum || isNaN(betrag) || betrag <= 0) return;
            if (bereich === "reisen" && (!land || !context.repository.view.Reisen?.[land])) {
                alert("Bitte wähle zuerst eine vorhandene Reise aus.");
                return;
            }

            context.repository.view["Geplante Ausgaben"] ??= [];
            const recurring=dependencies.readRecurringOptions("recPlanned",{},wiederholung!=="einmalig",datum);if(!recurring)return;
            context.repository.view["Geplante Ausgaben"].push({ id: dependencies.generateId(), text, betrag, datum, wiederholung, wiederholungStart: datum, bereich, land, kategorie, budgetWirksam, ...recurring, ...dependencies.readReminderControl("add:geplant") });
            if (dependencies.speichern() === false) return;
            document.getElementById("geplantText").value = "";
            document.getElementById("geplantBetrag").value = "";
            document.getElementById("geplantDatum").value = dependencies.heuteISO();
            if (document.getElementById("geplantWiederholung")) document.getElementById("geplantWiederholung").value = "einmalig";
            if (document.getElementById("geplantBereich")) document.getElementById("geplantBereich").value = "haushalt";
            if (document.getElementById("geplantBudgetWirksam")) document.getElementById("geplantBudgetWirksam").value = "ja";
            dependencies.resetRecurringOptions("recPlanned");
            updateGeplantBereichUI(false);
            document.getElementById("geplantAddPanel")?.classList.add("hidden");
            if (!document.getElementById("startQuickAddSheet")?.classList.contains("hidden")) dependencies.closeStartQuickAdd();
            verarbeiteFaelligeGeplanteAusgaben();
            renderGeplanteAusgaben();
            dependencies.renderUebersicht();
        }

        function deleteGeplanteAusgabe(id) {
            const liste = context.repository.view["Geplante Ausgaben"] || [];
            const idx = liste.findIndex(e => String(e.id) === String(id));
            if (idx < 0) return;
            if (!confirm("Geplante Ausgabe wirklich löschen?")) return;
            dependencies.beginUndoDelete("Geplante Ausgabe gelöscht");
            liste.splice(idx, 1);
            if (dependencies.speichern() === false) return;
            renderGeplanteAusgaben();
            dependencies.renderUebersicht();
            dependencies.finishUndoDelete("Geplante Ausgabe gelöscht");
        }

        function deleteAlleGeplanteAusgaben() {
            const liste = context.repository.view["Geplante Ausgaben"] || [];
            if (!liste.length) return;
            if (!confirm("Alle geplanten Ausgaben wirklich löschen?")) return;
            dependencies.beginUndoDelete("Alle geplanten Ausgaben gelöscht");
            context.repository.view["Geplante Ausgaben"] = [];
            if (dependencies.speichern() === false) return;
            context.session.state.editGeplanteAusgabeId = null;
            renderGeplanteAusgaben();
            dependencies.renderUebersicht();
            dependencies.renderHomeUebersicht();
            dependencies.finishUndoDelete("Alle geplanten Ausgaben gelöscht");
        }

        function startEditGeplanteAusgabe(id) {
            return dependencies.openCategoryEditor("geplante-ausgaben",id);
        }

        function cancelEditGeplanteAusgabe() {
            context.session.state.editGeplanteAusgabeId = null;
            renderGeplanteAusgaben();
        }

        function editGeplantKategorienFuer(bereich, land = "") {
            if (bereich === "freizeit") return ["Essen / Trinken", "Aktivität", "Geschenke", "Sonstiges"];
            if (bereich === "reisen") {
                const reise = context.repository.view.Reisen?.[land] || {};
                const kategorien = Object.keys(reise).filter(k => Array.isArray(reise[k]));
                return (kategorien.length ? kategorien : ["Essen", "Trinken", "Transport", "Unterkunft", "Aktivität", "Einkauf", "Sonstiges"]).sort((a,b)=>a.localeCompare(b,"de"));
            }
            return ["Einkauf", "Tanken", "Drogerie", "Sonstiges"];
        }

        function updateEditGeplantBereichUI(id, setzeStandardBudget = false) {
            const bereich = document.getElementById(`editGeplantBereich-${id}`)?.value || "haushalt";
            const reiseWrap = document.getElementById(`editGeplantReiseWrap-${id}`);
            const reiseSelect = document.getElementById(`editGeplantReise-${id}`);
            const budgetSelect = document.getElementById(`editGeplantBudget-${id}`);
            if (reiseWrap) reiseWrap.classList.toggle("hidden", bereich !== "reisen");
            if (bereich === "reisen" && reiseSelect) {
                const vorher = reiseSelect.value;
                const laender = Object.keys(context.repository.view.Reisen || {}).sort((a,b)=>a.localeCompare(b,"de"));
                reiseSelect.innerHTML = laender.length ? laender.map(land => `<option value="${dependencies.escapeHtml(land)}">${dependencies.escapeHtml(land)}</option>`).join("") : `<option value="">Keine Reise vorhanden</option>`;
                if (laender.includes(vorher)) reiseSelect.value = vorher;
            }
            if (setzeStandardBudget && budgetSelect) budgetSelect.value = bereich === "reisen" ? "nein" : "ja";
            updateEditGeplantKategorieSelect(id);
        }

        function updateEditGeplantKategorieSelect(id) {
            const bereich = document.getElementById(`editGeplantBereich-${id}`)?.value || "haushalt";
            const land = document.getElementById(`editGeplantReise-${id}`)?.value || "";
            const select = document.getElementById(`editGeplantKategorie-${id}`);
            if (!select) return;
            const vorher = select.value;
            const kategorien = editGeplantKategorienFuer(bereich, land);
            select.innerHTML = kategorien.map(k => `<option value="${dependencies.escapeHtml(k)}">${dependencies.escapeHtml(k)}</option>`).join("");
            if (kategorien.includes(vorher)) select.value = vorher;
        }

        function saveEditGeplanteAusgabe(id) {
            const e = (context.repository.view["Geplante Ausgaben"] || []).find(x => String(x.id) === String(id));
            if (!e) return;
            const text = dependencies.formatText(document.getElementById(`editGeplantText-${id}`)?.value);
            const betrag = dependencies.parseBetrag(document.getElementById(`editGeplantBetrag-${id}`)?.value);
            const datum = document.getElementById(`editGeplantDatum-${id}`)?.value || "";
            const wiederholungRaw = document.getElementById(`editGeplantWiederholung-${id}`)?.value || "einmalig";
            const wiederholung = ["monatlich", "jaehrlich"].includes(wiederholungRaw) ? wiederholungRaw : "einmalig";
            const bereichRaw = document.getElementById(`editGeplantBereich-${id}`)?.value || "haushalt";
            const bereich = ["haushalt", "freizeit", "reisen"].includes(bereichRaw) ? bereichRaw : "haushalt";
            const land = bereich === "reisen" ? (document.getElementById(`editGeplantReise-${id}`)?.value || "") : "";
            const kategorie = document.getElementById(`editGeplantKategorie-${id}`)?.value || "Sonstiges";
            const budgetWirksam = document.getElementById(`editGeplantBudget-${id}`)?.value !== "nein";
            if (!text || isNaN(betrag) || betrag <= 0 || !dependencies.parseISODate(datum)) return;
            if (bereich === "reisen" && (!land || !context.repository.view.Reisen?.[land])) { alert("Bitte wähle eine vorhandene Reise aus."); return; }
            const anchor=e.datum===datum&&e.wiederholung===wiederholung?(e.wiederholungStart||datum):datum;
            const recurring=dependencies.readRecurringOptions("editRecPlanned-"+id,e,wiederholung!=="einmalig",anchor);if(!recurring)return;
            Object.assign(e, { text, betrag, datum, wiederholung, wiederholungStart: anchor, ...recurring, bereich, land, kategorie, budgetWirksam, ...dependencies.readReminderControl(`edit:geplant:${id}`) });
            if (dependencies.speichern() === false) return;
            dependencies.finishCategoryEditor("geplante-ausgaben",id);
            context.session.state.editGeplanteAusgabeId = null;
            verarbeiteFaelligeGeplanteAusgaben();
            renderGeplanteAusgaben();
            dependencies.renderUebersicht();
        }

        function editGeplanteAusgabe(id) { startEditGeplanteAusgabe(id); }

        function verarbeiteFaelligeGeplanteAusgaben() {
            context.repository.view["Geplante Ausgaben"] ??= [];
            const heute = dependencies.heuteISO();
            const offen = [];
            let geaendert = false;

            context.repository.view["Geplante Ausgaben"].forEach(e => {
                let datum = e?.datum || "";
                const wiederholung = ["monatlich", "jaehrlich"].includes(e?.wiederholung) ? e.wiederholung : "einmalig";
                if (!datum) { offen.push(e); return; }

                let guard = 0;
                while (datum && datum < heute && guard++ < 240) {
                    const d = dependencies.parseISODate(datum);
                    if (!d || wiederholung!=="einmalig"&&!dependencies.recurringActive(e,datum)) break;
                    const occurrence=wiederholung==='einmalig'?e:{...e,betrag:dependencies.recurringAmount(e,datum)};
                    const bereich = ["haushalt", "freizeit", "reisen"].includes(e.bereich) ? e.bereich : "haushalt";
                    const occurrenceKey = `${e.id}:${datum}`;
                    let konnteBuchen = true;

                    konnteBuchen = bereich === "reisen"
                        ? dependencies.bookReisePlannedOccurrence(occurrence, datum, occurrenceKey, wiederholung)
                        : bereich === "freizeit"
                            ? dependencies.bookFreizeitPlannedOccurrence(occurrence, datum, occurrenceKey, wiederholung)
                            : dependencies.bookHaushaltPlannedOccurrence(occurrence, datum, occurrenceKey, wiederholung);

                    if (!konnteBuchen) break;
                    geaendert = true;
                    if (wiederholung === "einmalig") { datum = ""; break; }
                    const next = geplantNaechstesDatum(datum, wiederholung, e.wiederholungStart || e.datum);
                    if (!next || next === datum) break;
                    datum = next;
                }

                if (datum) {
                    if (datum !== e.datum) { e.datum = datum; geaendert = true; }
                    offen.push(e);
                }
            });

            if (geaendert) {
                context.repository.view["Geplante Ausgaben"] = offen;
                if (!dependencies.speichernOhneHomeRender(false)) return false;
            }
            return geaendert;
        }

        function renderGeplanteAusgaben() {
            const listeEl = document.getElementById("geplantListe");
            const sumEl = document.getElementById("geplantZusammenfassung");
            if (!listeEl) return;
            const z = dependencies.getGehaltszeitraum();
            const reserviert = geplanteReservierungenImZeitraum(z.start, z.ende).reduce((sum,e)=>sum+(dependencies.parseBetrag(e.betrag)||0),0);
            if (sumEl) sumEl.innerHTML = `<div class="bereich-week-info-top"><span class="bereich-week-info-label">Reserviert <button type="button" class="category-info-button" aria-label="Informationen zur Reservierung" onclick="openPageInfo('geplantReservierung')">ⓘ</button></span><span class="bereich-week-info-amount">${dependencies.formatBetrag(reserviert)}</span></div>`;
            const items = [...(context.repository.view["Geplante Ausgaben"] || [])].sort((a,b) => String(a.datum).localeCompare(String(b.datum)));
            document.getElementById("geplantDeleteAllBtn")?.classList.toggle("hidden", !items.length);
            if (!items.length) {
                listeEl.innerHTML = `<div class="empty-state"><div class="empty-state-icon">🗓️</div><div class="empty-state-title">Keine geplanten Ausgaben</div><div class="empty-state-text">Plane größere oder kommende Ausgaben vorab. Am Folgetag werden sie automatisch in den gewählten Bereich übernommen.</div></div>`;
                dependencies.appendEmptyAction(listeEl,'geplant');
                return;
            }
            let letzteGeplantGruppe = null;
            listeEl.innerHTML = items.map(e => {
                let gruppenHeader = "";
                const gruppenKey = e.datum || "ohne-datum";
                if (gruppenKey !== letzteGeplantGruppe) {
                    gruppenHeader = `<div class="date-group-title${letzteGeplantGruppe === null ? " first" : ""}">${dependencies.formatDateGroupLabel(e.datum)}<small>${e.wiederholung!=="einmalig"&&!dependencies.recurringActive(e,e.datum)?"Keine weiteren Termine":"Geplant"}</small></div>`;
                    letzteGeplantGruppe = gruppenKey;
                }
                const isEdit = String(context.session.state.editGeplanteAusgabeId) === String(e.id);
                if (isEdit) {
                    const bereich = ["haushalt","freizeit","reisen"].includes(e.bereich) ? e.bereich : "haushalt";
                    const laender = Object.keys(context.repository.view.Reisen || {}).sort((a,b)=>a.localeCompare(b,"de"));
                    const land = bereich === "reisen" && laender.includes(e.land) ? e.land : (laender[0] || "");
                    const kategorien = editGeplantKategorienFuer(bereich, land);
                    const kategorie = kategorien.includes(e.kategorie) ? e.kategorie : (kategorien[0] || "Sonstiges");
                    return gruppenHeader + `
                        <div class="item" style="align-items:stretch;">
                            <div class="booking-edit-form">
                                <label class="booking-field-label" for="editGeplantText-${e.id}">Beschreibung</label>
<input class="booking-control" id="editGeplantText-${e.id}" value="${dependencies.escapeHtml(e.text || '')}" autocapitalize="words" placeholder="Beschreibung" enterkeyhint="next">
                                <label class="booking-field-label" for="editGeplantBetrag-${e.id}">Betrag (€)</label>
<input class="booking-control" id="editGeplantBetrag-${e.id}" type="text" inputmode="decimal" value="${dependencies.formatInputBetrag(e.betrag)}" placeholder="Betrag" enterkeyhint="next">
                                <label class="booking-field-label" for="editGeplantDatum-${e.id}">Geplantes Datum</label>
<input class="booking-control" id="editGeplantDatum-${e.id}" type="date" value="${e.datum || ''}">
                                <label class="booking-field-label" for="editGeplantWiederholung-${e.id}">Wiederholung</label>
<select class="booking-control" id="editGeplantWiederholung-${e.id}" onchange="toggleRecurringOptions('editRecPlanned-${e.id}','editGeplantWiederholung-${e.id}')">
                                    <option value="einmalig" ${(e.wiederholung || "einmalig") === "einmalig" ? "selected" : ""}>Einmalig</option>
                                    <option value="monatlich" ${e.wiederholung === "monatlich" ? "selected" : ""}>Monatlich</option>
                                    <option value="jaehrlich" ${e.wiederholung === "jaehrlich" ? "selected" : ""}>Jährlich</option>
                                </select>
                                <label class="booking-field-label" for="editGeplantBereich-${e.id}">Später buchen nach</label>
<select class="booking-control" id="editGeplantBereich-${e.id}" onchange="updateEditGeplantBereichUI('${e.id}',true)">
                                    <option value="haushalt" ${bereich === "haushalt" ? "selected" : ""}>Haushalt</option>
                                    <option value="freizeit" ${bereich === "freizeit" ? "selected" : ""}>Freizeit</option>
                                    <option value="reisen" ${bereich === "reisen" ? "selected" : ""}>Reisen</option>
                                </select>
                                <div id="editGeplantReiseWrap-${e.id}" class="${bereich === "reisen" ? "" : "hidden"}">
                                    <label class="booking-field-label" for="editGeplantReise-${e.id}">Reise</label>
<select class="booking-control" id="editGeplantReise-${e.id}" onchange="updateEditGeplantKategorieSelect('${e.id}')">
                                        ${laender.length ? laender.map(l => `<option value="${dependencies.escapeHtml(l)}" ${l === land ? "selected" : ""}>${dependencies.escapeHtml(l)}</option>`).join("") : `<option value="">Keine Reise vorhanden</option>`}
                                    </select>
                                </div>
                                <label class="booking-field-label" for="editGeplantKategorie-${e.id}">Kategorie</label>
<select class="booking-control" id="editGeplantKategorie-${e.id}">
                                    ${kategorien.map(k => `<option value="${dependencies.escapeHtml(k)}" ${k === kategorie ? "selected" : ""}>${dependencies.escapeHtml(k)}</option>`).join("")}
                                </select>
                                <label class="booking-field-label" for="editGeplantBudget-${e.id}">Vom Frei verfügbar abziehen?</label>
<select class="booking-control" id="editGeplantBudget-${e.id}">
                                    <option value="ja" ${e.budgetWirksam !== false ? "selected" : ""}>Ja, vom Frei verfügbar abziehen</option>
                                    <option value="nein" ${e.budgetWirksam === false ? "selected" : ""}>Nein, nur vormerken</option>
                                </select>
                                ${dependencies.renderRecurringOptions(`editRecPlanned-${e.id}`,e,e.wiederholung==='monatlich'||e.wiederholung==='jaehrlich')}
                                <div style="display:flex;gap:10px;">
                                    <button onclick="saveEditGeplanteAusgabe('${e.id}')">💾 Speichern</button>
                                    <button onclick="cancelEditGeplanteAusgabe()" style="background:#3a3a3c;">❌ Abbrechen</button>
                                </div>
                            </div>
                        </div>`;
                }
                const ziel = e.bereich === "reisen" ? `${dependencies.escapeHtml(e.land || "Reise")} · ${dependencies.escapeHtml(e.kategorie || "Sonstiges")}` : `${e.bereich === "freizeit" ? "Freizeit" : "Haushalt"} · ${dependencies.escapeHtml(e.kategorie || "Sonstiges")}`;
                const offen = !!context.session.state.offeneGeplantDetails?.[String(e.id)];
                return gruppenHeader + `
                    <div class="item compact-alltag-card category-record category-detail-card">
                      <div class="compact-alltag-content">
                        <span class="alltag-category-icon">${dependencies.alltagCategoryIcon('Geplant')}</span>
                        <div class="compact-alltag-main" onclick="toggleGeplantDetails('${e.id}')">
                            <span class="compact-alltag-title">${dependencies.escapeHtml(e.text || "Geplante Ausgabe")}</span>
                            <span class="compact-alltag-sub">${ziel}</span><span class="category-status">${e.budgetWirksam !== false ? 'Reserviert' : 'Nur vorgemerkt'}</span>
                        </div>
                        <strong class="compact-alltag-amount">${dependencies.formatBetrag(e.wiederholung==='monatlich'||e.wiederholung==='jaehrlich'?dependencies.recurringAmount(e,e.datum):e.betrag)}</strong>
                        <button type="button" class="alltag-row-open" aria-label="Details anzeigen" aria-expanded="${offen}" onclick="event.stopPropagation();toggleGeplantDetails('${e.id}')"><svg class="alltag-icon" viewBox="0 0 24 24" aria-hidden="true"><use href="#alltag-chevron"></use></svg></button>
                        <div class="actions" style="display:flex;gap:5px;">
                            <button class="edit" onclick="event.stopPropagation();startEditGeplanteAusgabe('${String(e.id)}')" aria-label="Bearbeiten"><svg class="alltag-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><use href="#alltag-edit"></use></svg></button>
                            <button class="delete" data-swipe-confirm="true" onclick="event.stopPropagation();deleteGeplanteAusgabe('${String(e.id)}')" aria-label="Löschen"><svg class="alltag-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><use href="#alltag-delete"></use></svg></button>
                        </div>
                      </div>
                      ${e.wiederholung==='monatlich'||e.wiederholung==='jaehrlich'?dependencies.recurringSummary(e):''}
                      ${offen ? `<div class="category-entry-details"><dl><dt>Datum</dt><dd>${dependencies.formatDatum(e.datum)}</dd><dt>Wiederholung</dt><dd>${e.wiederholung === 'monatlich' ? 'Monatlich' : e.wiederholung === 'jaehrlich' ? 'Jährlich' : 'Einmalig'}</dd><dt>Budget</dt><dd>${e.budgetWirksam !== false ? 'Vom Frei verfügbar abziehen' : 'Nur vormerken'}</dd></dl></div>` : ''}
                    </div>`;
            }).join("");
        }

function toggleGeplantDetails(id) {
    const map = context.session.state.offeneGeplantDetails ||= {};
    map[String(id)] = !map[String(id)];
    renderGeplanteAusgaben();
}

return { toggleGeplantDetails, updateGeplantBereichUI, updateGeplantKategorieSelect, geplantDatumZuISO, geplantNaechstesDatum, geplanteAusgabenImZeitraum, geplanteReservierungenImZeitraum, addGeplanteAusgabe, deleteGeplanteAusgabe, deleteAlleGeplanteAusgaben, startEditGeplanteAusgabe, cancelEditGeplanteAusgabe, editGeplantKategorienFuer, updateEditGeplantBereichUI, updateEditGeplantKategorieSelect, saveEditGeplanteAusgabe, editGeplanteAusgabe, verarbeiteFaelligeGeplanteAusgaben, renderGeplanteAusgaben };
});
