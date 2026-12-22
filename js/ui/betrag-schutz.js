Kostentracker.module({
    id: "js/ui/betrag-schutz.js",
    dependencies: ["formatBetragText", "formatDatum", "heuteISO", "isoAusDate", "parseISODate", "addDays", "recurringAmount", "recurringDateValid"],
    session: [],
    read: [],
    write: [],
    replace: false
}, (context, d) => {
    "use strict";
    // Schutz für wiederkehrende Beträge: Wird der Grundbetrag überschrieben, würden sich auch
    // alle vergangenen Zeiträume ändern. Deshalb fragt die App nach, was gemeint ist.

    function amountChangeNeedsScope(entry, neuerBetrag, heute = d.heuteISO()) {
        const geaendert = Number.isFinite(neuerBetrag) && neuerBetrag > 0 && Math.abs(neuerBetrag - entry.betrag) >= .005;
        return geaendert && !!entry.datum && entry.datum < heute;
    }

    // weiter({date}) = neuer Betrag ab Datum, weiter({all:true}) = überall korrigieren
    function askAmountScope(entry, neuerBetrag, vorschlag, weiter) {
        const dialog = document.createElement("dialog");
        dialog.className = "betrag-schutz";
        dialog.setAttribute("aria-labelledby", "betragSchutzTitel");
        dialog.innerHTML = `<h3 id="betragSchutzTitel">Ab wann gilt der neue Betrag?</h3>
            <p class="betrag-schutz-werte"><span></span> → <strong></strong></p>
            <label for="betragSchutzDatum">Gültig ab</label><input id="betragSchutzDatum" type="date">
            <p class="betrag-schutz-fehler" role="alert"></p>
            <button type="button" data-wahl="ab">Ab diesem Datum ändern</button>
            <p>Frühere Zeiträume behalten den alten Betrag.</p>
            <button type="button" class="zweite-wahl" data-wahl="alle">War falsch eingetragen: überall korrigieren</button>
            <p>Ändert auch die Vergangenheit.</p>
            <button type="button" class="abbruch" data-wahl="nein">Abbrechen</button>`;
        dialog.querySelector("span").textContent = d.formatBetragText(d.recurringAmount(entry, vorschlag));
        dialog.querySelector("strong").textContent = d.formatBetragText(neuerBetrag);
        const feld = dialog.querySelector("input"), fehler = dialog.querySelector(".betrag-schutz-fehler");
        feld.value = vorschlag;
        const schliessen = () => { dialog.close(); dialog.remove(); };
        dialog.addEventListener("cancel", event => { event.preventDefault(); schliessen(); });
        dialog.addEventListener("click", event => {
            const wahl = event.target.closest("button")?.dataset.wahl;
            if (!wahl) return;
            if (wahl === "ab") {
                const ersterTag = d.isoAusDate(d.addDays(d.parseISODate(entry.datum), 1));
                if (!d.recurringDateValid(feld.value) || feld.value < ersterTag) {
                    fehler.textContent = `Bitte ein Datum ab ${d.formatDatum(ersterTag)} wählen.`;
                    return;
                }
                if (entry.wiederholungEnde && feld.value > entry.wiederholungEnde) {
                    fehler.textContent = `Das Datum liegt nach dem Enddatum ${d.formatDatum(entry.wiederholungEnde)}.`;
                    return;
                }
            }
            const datum = feld.value;
            schliessen();
            if (wahl === "ab") weiter({date: datum});
            else if (wahl === "alle") weiter({all: true});
        });
        document.body.appendChild(dialog);
        dialog.showModal();
    }

    return {amountChangeNeedsScope, askAmountScope};
});
