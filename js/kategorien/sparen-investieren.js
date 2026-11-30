Kostentracker.module({
  "id": "js/kategorien/sparen-investieren.js",
  "dependencies": [
    "openCategoryEditor",
    "finishCategoryEditor",
    "alltagCategoryIcon",
    "appendEmptyAction",
    "alltagImZeitraum",
    "beginUndoDelete",
    "closeStartQuickAdd",
    "einnahmenZahlungenImZeitraum",
    "escapeHtml",
    "finishUndoDelete",
    "formatBetrag",
    "formatDateGroupLabel",
    "formatDatum",
    "formatInputBetrag",
    "generateId",
    "geplanteReservierungenImZeitraum",
    "getGehaltszeitraum",
    "getStartgehalt",
    "heuteISO",
    "laufendeKostenImZeitraum",
    "parseBetrag",
    "parseISODate",
    "readReminderControl",
    "renderHomeUebersicht",
    "renderUebersicht",
    "speichern",
    "versicherungsZahlungenImZeitraum",
    "rundeCent",
    "summeBetraege",
    "recurringActive",
    "recurringAmount",
    "recurringSummary",
    "renderRecurringOptions",
    "readRecurringOptions",
    "resetRecurringOptions",
    "recurringSavingsReference"
  ],
  "session": [
    "state"
  ],
  "read": [
    "Sparen & Investieren"
  ],
  "write": [
    "Sparen & Investieren"
  ],
  "replace": false
}, (context, dependencies) => {
"use strict";
// Kostentracker Hauptversion: js/kategorien/sparen-investieren.js
// Privater Modulbereich; Zugriffe ausschließlich über die deklarierten Dienstschnittstellen.

        function sparenInvestierenAktivImZeitraum(von, bis) {
            return (context.repository.view["Sparen & Investieren"] || []).filter(e => {
                const d = dependencies.parseISODate(e.datum);
                return d && d <= bis && dependencies.recurringActive(e,dependencies.recurringSavingsReference(e,von));
            }).map(e => ({ ...e, betrag: dependencies.recurringAmount(e,dependencies.recurringSavingsReference(e,von)) }));
        }

        function sparenInvestierenSummen(zeitraum) {
            const aktiv = sparenInvestierenAktivImZeitraum(zeitraum.start, zeitraum.ende);
            const investieren = dependencies.summeBetraege(aktiv.filter(e => e.typ === "investieren"));
            const sparenPlan = dependencies.summeBetraege(aktiv.filter(e => e.typ === "sparen"));
            
return { aktiv, investieren, sparenPlan, gesamt: dependencies.rundeCent(investieren + sparenPlan) };
        }

        function berechneSparBudgetStatus(zeitraum) {
            const start = dependencies.getStartgehalt(zeitraum);
            const einnahmen = dependencies.summeBetraege(dependencies.einnahmenZahlungenImZeitraum(zeitraum.start, zeitraum.ende));
            const fix = dependencies.summeBetraege(dependencies.laufendeKostenImZeitraum(zeitraum.start, zeitraum.ende));
            const vers = dependencies.summeBetraege(dependencies.versicherungsZahlungenImZeitraum(zeitraum.start, zeitraum.ende));
            const geplant = dependencies.summeBetraege(dependencies.geplanteReservierungenImZeitraum(zeitraum.start, zeitraum.ende));
            const alltag = dependencies.summeBetraege(dependencies.alltagImZeitraum(zeitraum.start, zeitraum.ende));
            const si = sparenInvestierenSummen(zeitraum);
            const rohFrei = dependencies.rundeCent(start + einnahmen - fix - vers - geplant - si.investieren - si.sparenPlan - alltag);
            // Frei verfügbar zeigt die echte Über- oder Unterschreitung des Alltagsbudgets.
            // Die Rücklage läuft parallel dagegen: -100 € frei bedeutet bei 300 € Rücklage noch 200 € gespart.
            // Wird stärker überzogen als die Rücklage groß ist, darf auch "Gespart" negativ werden.
            const sparVerbrauch = Math.max(0, -rohFrei);
            const gespart = dependencies.rundeCent(si.sparenPlan - sparVerbrauch);
            const frei = rohFrei;
            return { ...si, gespart, sparVerbrauch, frei, rohFrei };
        }

        function addSparenInvestieren() {
            const typ = document.getElementById("sparenInvestierenTyp")?.value === "sparen" ? "sparen" : "investieren";
            const betrag = dependencies.parseBetrag(document.getElementById("sparenInvestierenBetrag")?.value);
            const text = (document.getElementById("sparenInvestierenText")?.value || "").trim();
            const datum = document.getElementById("sparenInvestierenDatum")?.value || dependencies.heuteISO();
            if (isNaN(betrag) || betrag <= 0 || !dependencies.parseISODate(datum)) return;
            context.repository.view["Sparen & Investieren"] ??= [];
            const recurring=dependencies.readRecurringOptions("recSavings",{},true,datum);if(!recurring)return;
            context.repository.view["Sparen & Investieren"].push({ id: dependencies.generateId(), typ, text, betrag, datum, ...recurring, ...dependencies.readReminderControl("add:sparen") });
            if (dependencies.speichern() === false) return;
            dependencies.resetRecurringOptions("recSavings");
            document.getElementById("sparenInvestierenBetrag").value = "";
            document.getElementById("sparenInvestierenText").value = "";
            document.getElementById("sparenInvestierenAddPanel")?.classList.add("hidden");
            if (!document.getElementById("startQuickAddSheet")?.classList.contains("hidden")) dependencies.closeStartQuickAdd();
            renderSparenInvestieren();
            dependencies.renderUebersicht();
        }

        function deleteSparenInvestieren(id) {
            const liste = context.repository.view["Sparen & Investieren"] || [];
            const idx = liste.findIndex(e => String(e.id) === String(id));
            if (idx < 0) return;
            if (!confirm("Spar-/Investment-Eintrag wirklich löschen?")) return;
            dependencies.beginUndoDelete("Spar-/Investment-Eintrag gelöscht");
            liste.splice(idx, 1);
            if (dependencies.speichern() === false) return;
            renderSparenInvestieren();
            dependencies.renderUebersicht();
            dependencies.finishUndoDelete("Spar-/Investment-Eintrag gelöscht");
        }

        function deleteAlleSparenInvestieren() {
            const liste = context.repository.view["Sparen & Investieren"] || [];
            if (!liste.length) return;
            if (!confirm("Alle Spar- und Investment-Einträge wirklich löschen?")) return;
            dependencies.beginUndoDelete("Alle Spar- und Investment-Einträge gelöscht");
            context.repository.view["Sparen & Investieren"] = [];
            if (dependencies.speichern() === false) return;
            context.session.state.editSparenInvestierenId = null;
            renderSparenInvestieren();
            dependencies.renderUebersicht();
            dependencies.renderHomeUebersicht();
            dependencies.finishUndoDelete("Alle Spar- und Investment-Einträge gelöscht");
        }

        function startEditSparenInvestieren(id) {
            return dependencies.openCategoryEditor("sparen-investieren",id);
        }

        function cancelEditSparenInvestieren() {
            context.session.state.editSparenInvestierenId = null;
            renderSparenInvestieren();
        }

        function saveEditSparenInvestieren(id) {
            const e = (context.repository.view["Sparen & Investieren"] || []).find(x => String(x.id) === String(id));
            if (!e) return;
            const typ = document.getElementById(`editSparenTyp-${id}`)?.value === "sparen" ? "sparen" : "investieren";
            const betrag = dependencies.parseBetrag(document.getElementById(`editSparenBetrag-${id}`)?.value);
            const text = (document.getElementById(`editSparenText-${id}`)?.value || "").trim();
            const datum = document.getElementById(`editSparenDatum-${id}`)?.value || "";
            if (isNaN(betrag) || betrag <= 0 || !dependencies.parseISODate(datum)) return;
            const recurring=dependencies.readRecurringOptions("editRecSavings-"+id,e,true,datum);if(!recurring)return;
            Object.assign(e,recurring);
            e.typ = typ;
            e.text = text;
            e.betrag = betrag;
            e.datum = datum;
            Object.assign(e, dependencies.readReminderControl(`edit:sparen:${id}`));
            if (dependencies.speichern() === false) return;
            dependencies.finishCategoryEditor("sparen-investieren",id);
            context.session.state.editSparenInvestierenId = null;
            renderSparenInvestieren();
            dependencies.renderUebersicht();
        }

        function editSparenInvestieren(id) { startEditSparenInvestieren(id); }

        function renderSparenInvestieren() {
            const listeEl = document.getElementById("sparenInvestierenListe");
            const sumEl = document.getElementById("sparenInvestierenZusammenfassung");
            if (!listeEl) return;
            const z = dependencies.getGehaltszeitraum();
            const status = berechneSparBudgetStatus(z);
            if (sumEl) sumEl.innerHTML = `
                <div class="bereich-week-info-top"><span class="bereich-week-info-label">Diese Gehaltsperiode</span><span class="bereich-week-info-amount">${dependencies.formatBetrag(status.investieren + status.gespart)}</span></div>
                <div class="category-summary-columns"><div><span>Gespart</span><strong>${dependencies.formatBetrag(status.gespart)}</strong><small>von ${dependencies.formatBetrag(status.sparenPlan)}</small></div><div><span>Investiert</span><strong>${dependencies.formatBetrag(status.investieren)}</strong></div></div>${status.sparVerbrauch > 0 ? `<div class="bereich-week-info-breakdown">${dependencies.formatBetrag(status.sparVerbrauch)} als Puffer genutzt</div>` : ''}`;

            const items = [...(context.repository.view["Sparen & Investieren"] || [])].sort((a,b) => String(b.datum || "").localeCompare(String(a.datum || "")) || Number(b.id || 0) - Number(a.id || 0));
            document.getElementById("sparenInvestierenDeleteAllBtn")?.classList.toggle("hidden", !items.length);
            if (!items.length) {
                listeEl.innerHTML = `<div class="empty-state"><div class="empty-state-icon">📈</div><div class="empty-state-title">Noch nichts festgelegt</div><div class="empty-state-text">Lege deinen festen Investitionsbetrag und deine Rücklage pro Gehaltsperiode fest.</div></div>`;
                dependencies.appendEmptyAction(listeEl,'sparen');
                return;
            }
            let letzteSparGruppe = null;
            listeEl.innerHTML = items.map(e => {
                let gruppenHeader = "";
                const gruppenKey = e.datum || "ohne-datum";
                if (gruppenKey !== letzteSparGruppe) {
                    gruppenHeader = `<div class="date-group-title${letzteSparGruppe === null ? " first" : ""}">${dependencies.formatDateGroupLabel(e.datum)}<small>Gültig ab</small></div>`;
                    letzteSparGruppe = gruppenKey;
                }
                const isEdit = String(context.session.state.editSparenInvestierenId) === String(e.id);
                if (isEdit) return gruppenHeader + `
                    <div class="item" style="align-items:stretch;">
                        <div class="booking-edit-form">
                            <label class="booking-field-label" for="editSparenTyp-${e.id}">Art</label>
<select class="booking-control" id="editSparenTyp-${e.id}">
                                <option value="investieren" ${e.typ === "investieren" ? "selected" : ""}>📈 Investieren</option>
                                <option value="sparen" ${e.typ === "sparen" ? "selected" : ""}>💰 Rücklage / Sparen</option>
                            </select>
                            <label class="booking-field-label" for="editSparenBetrag-${e.id}">Betrag pro Gehaltsperiode (€)</label>
<input class="booking-control" id="editSparenBetrag-${e.id}" type="text" inputmode="decimal" value="${dependencies.formatInputBetrag(e.betrag)}" placeholder="Betrag pro Gehaltsperiode" enterkeyhint="next">
                            <label class="booking-field-label" for="editSparenText-${e.id}">Beschreibung (optional)</label>
<input class="booking-control" id="editSparenText-${e.id}" autocapitalize="words" value="${dependencies.escapeHtml(e.text || '')}" placeholder="Beschreibung (optional)" enterkeyhint="next">
                            <label class="booking-field-label" for="editSparenDatum-${e.id}">Gültig ab</label>
<input class="booking-control" id="editSparenDatum-${e.id}" type="date" value="${e.datum || ''}">
                            ${dependencies.renderRecurringOptions(`editRecSavings-${e.id}`,e,true,true)}
                            <div style="display:flex;gap:10px;">
                                <button onclick="saveEditSparenInvestieren('${e.id}')">💾 Speichern</button>
                                <button onclick="cancelEditSparenInvestieren()" style="background:#3a3a3c;">❌ Abbrechen</button>
                            </div>
                        </div>
                    </div>`;
                const offen = !!context.session.state.offeneSparDetails?.[String(e.id)];
                return gruppenHeader + `
                    <div class="item compact-alltag-card category-record category-detail-card">
                      <div class="compact-alltag-content">
                        <span class="alltag-category-icon">${dependencies.alltagCategoryIcon(e.typ==='sparen'?'Sparen':'Investieren')}</span>
                        <div class="compact-alltag-main" onclick="toggleSparenDetails('${e.id}')">
                            <span class="compact-alltag-title">${e.typ === "sparen" ? "Sparen" : "Investieren"}</span>
                            <span class="compact-alltag-sub">Pro Gehaltsperiode</span>
                        </div>
                        <strong class="compact-alltag-amount">${dependencies.formatBetrag(dependencies.recurringAmount(e,dependencies.recurringSavingsReference(e,z.start)))}</strong>
                        <button type="button" class="alltag-row-open" aria-label="Details anzeigen" aria-expanded="${offen}" onclick="event.stopPropagation();toggleSparenDetails('${e.id}')"><svg class="alltag-icon" viewBox="0 0 24 24" aria-hidden="true"><use href="#alltag-chevron"></use></svg></button>
                        <div class="actions" style="display:flex;gap:5px;">
                            <button class="edit" onclick="event.stopPropagation();startEditSparenInvestieren('${String(e.id)}')" aria-label="Bearbeiten"><svg class="alltag-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><use href="#alltag-edit"></use></svg></button>
                            <button class="delete" data-swipe-confirm="true" onclick="event.stopPropagation();deleteSparenInvestieren('${String(e.id)}')" aria-label="Löschen"><svg class="alltag-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><use href="#alltag-delete"></use></svg></button>
                        </div>
                      </div>
                      ${dependencies.recurringSummary(e,dependencies.recurringSavingsReference(e,z.start))}
                      ${offen ? `<div class="category-entry-details"><dl><dt>Gültig ab</dt><dd>${dependencies.formatDatum(e.datum)}</dd><dt>Art</dt><dd>${e.typ === 'sparen' ? 'Rücklage · dient als Puffer' : 'Investition · bleibt geschützt'}</dd>${e.text ? `<dt>Beschreibung</dt><dd>${dependencies.escapeHtml(e.text)}</dd>` : ''}</dl></div>` : ''}
                    </div>`;
            }).join("");
        }

function toggleSparenDetails(id) {
    const map = context.session.state.offeneSparDetails ||= {};
    map[String(id)] = !map[String(id)];
    renderSparenInvestieren();
}


return { toggleSparenDetails, sparenInvestierenAktivImZeitraum, sparenInvestierenSummen, berechneSparBudgetStatus, addSparenInvestieren, deleteSparenInvestieren, deleteAlleSparenInvestieren, startEditSparenInvestieren, cancelEditSparenInvestieren, saveEditSparenInvestieren, editSparenInvestieren, renderSparenInvestieren };
});
