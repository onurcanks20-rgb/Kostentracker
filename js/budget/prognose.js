Kostentracker.module({
    id: "js/budget/prognose.js",
    dependencies: [
        "addDays", "berechneSparBudgetStatus", "escapeHtml", "formatKurzDatum",
        "freizeitImZeitraum", "haushaltImZeitraum", "rundeCent", "statistikDaten", "summeBetraege"
    ],
    session: [],
    read: [],
    write: [],
    replace: false
}, (context, d) => {
    "use strict";
    // Prognose für den laufenden Gehaltszeitraum (nur Alltag, ohne Reisen).
    // Gleiche Rechnung wie woche06-projekt/prognose.py und kategorien.py: dort gegenprüfen!

    const MINDEST_ZEITRAEUME = 3;   // vorher wäre die Spanne nur geraten
    const MAX_ZEITRAEUME = 12;      // ungefähr ein Jahr, damit Veraltetes nicht mitzählt
    const SCHWELLE_PROZENT = 30;    // ab wie viel % über dem Schnitt eine Kategorie auffällt
    const MINDEST_EURO = 20;        // kleine Beträge ignorieren

    const alltag = (von, bis) => [...d.haushaltImZeitraum(von, bis), ...d.freizeitImZeitraum(von, bis)];
    const mittel = zahlen => zahlen.reduce((summe, zahl) => summe + zahl, 0) / zahlen.length;
    const euro = betrag => Math.round(betrag).toLocaleString("de-DE") + " €";

    function summenJeKategorie(eintraege) {
        const summen = {};
        for (const eintrag of eintraege) {
            const name = eintrag.kategorie || "Sonstiges";
            summen[name] = (summen[name] || 0) + eintrag.betrag;
        }
        return summen;
    }

    function auffaelligkeiten(aktuell, fruehere) {
        const treffer = [];
        for (const [kategorie, summe] of Object.entries(aktuell)) {
            const schnitt = mittel(fruehere.map(zeitraum => zeitraum[kategorie] || 0));
            const differenz = summe - schnitt;
            if (schnitt <= 0 || differenz < MINDEST_EURO) continue;
            const prozent = differenz / schnitt * 100;
            if (prozent >= SCHWELLE_PROZENT) treffer.push({kategorie, summe, schnitt, prozent});
        }
        return treffer.sort((a, b) => b.prozent - a.prozent);
    }

    function berechnePrognose() {
        const {periods} = d.statistikDaten();
        const laufend = periods.find(zeitraum => zeitraum.current);
        const heute = new Date();
        heute.setHours(0, 0, 0, 0);

        // Nur abgeschlossene Zeiträume, ab dem ersten mit Alltagsausgaben
        const abgeschlossen = periods.filter(zeitraum => zeitraum.start < laufend.start);
        const erster = abgeschlossen.findIndex(zeitraum => alltag(zeitraum.start, zeitraum.ende).length > 0);
        const fertige = erster < 0 ? [] : abgeschlossen.slice(erster).slice(-MAX_ZEITRAEUME);
        if (fertige.length < MINDEST_ZEITRAEUME) return {ende: laufend.ende, vorhanden: fertige.length};

        // "Frei verfügbar" enthält schon alles bis zum Ende: Fixkosten, Versicherungen, Geplantes, Sparen
        const status = d.berechneSparBudgetStatus(laufend);
        const resttage = Math.max(0, Math.round((laufend.ende - heute) / 86400000));
        // Was wurde früher in den letzten X Tagen eines Zeitraums ausgegeben?
        const frueher = fertige.map(zeitraum => resttage === 0 ? 0 :
            d.summeBetraege(alltag(d.addDays(zeitraum.ende, 1 - resttage), zeitraum.ende)));
        const erwartet = d.rundeCent(status.frei - mittel(frueher));

        return {
            ende: laufend.ende, resttage, erwartet,
            niedrig: d.rundeCent(status.frei - Math.max(...frueher)),
            hoch: d.rundeCent(status.frei - Math.min(...frueher)),
            sparenPlan: status.sparenPlan,
            gespart: d.rundeCent(status.sparenPlan - Math.max(0, -erwartet)),
            auffaellig: auffaelligkeiten(
                summenJeKategorie(alltag(laufend.start, heute)),
                fertige.map(zeitraum => summenJeKategorie(alltag(zeitraum.start, zeitraum.ende))))
        };
    }

    function spannenBalken(p) {
        const von = Math.min(p.niedrig, 0), bis = Math.max(p.hoch, 0);
        const rand = Math.max(1, (bis - von) * .08);
        const stelle = wert => (wert - von + rand) / (bis - von + 2 * rand) * 100;
        const links = stelle(p.niedrig), rechts = stelle(p.hoch), punkt = stelle(p.erwartet), nullpunkt = stelle(0);
        return `<div class="prognose-bar" aria-hidden="true">
            <i class="prognose-band" style="left:${links}%;width:${rechts - links}%"></i>
            <i class="prognose-null" style="left:${nullpunkt}%"></i>
            <i class="prognose-punkt" style="left:${punkt}%"></i></div>
            <div class="prognose-spanne">Spanne: ${euro(p.niedrig)} bis ${euro(p.hoch)} · Strich = 0 €</div>`;
    }

    function zeile(symbol, name, wert, zusatz) {
        return `<div class="prognose-zeile"><span class="home-fact-icon"><svg class="alltag-icon" aria-hidden="true"><use href="#alltag-${symbol}"></use></svg></span>
            <span>${d.escapeHtml(name)}</span><strong>${wert} <em>${zusatz}</em></strong></div>`;
    }

    function renderPrognose() {
        const karte = document.getElementById("homePrognose");
        if (!karte) return;
        try {
            const p = berechnePrognose();
            const bereit = p.erwartet !== undefined;
            karte.classList.toggle("im-minus", bereit && p.erwartet < 0);
            document.getElementById("homePrognoseBis").textContent = "bis " + d.formatKurzDatum(p.ende);
            document.getElementById("homePrognoseKurz").textContent = bereit ? euro(p.erwartet) : "–";
            const inhalt = document.getElementById("homePrognoseInhalt");
            if (!bereit) {
                inhalt.innerHTML = `<div class="prognose-text">Noch zu wenig Daten: Es braucht ${MINDEST_ZEITRAEUME} abgeschlossene Gehaltszeiträume, vorhanden: ${p.vorhanden}.</div>`;
            } else {
                const top = p.auffaellig[0];
                inhalt.innerHTML = `<div class="prognose-zahl">${euro(p.erwartet)}</div>
                    <div class="prognose-text">voraussichtlich übrig am Ende</div>${spannenBalken(p)}
                    ${p.sparenPlan > 0 ? zeile("wallet", "Dann noch gespart", euro(p.gespart), "von " + euro(p.sparenPlan)) : ""}
                    ${top ? zeile("activity", "Auffällig: " + top.kategorie, euro(top.summe), "statt Ø " + euro(top.schnitt)) : ""}
                    <div class="prognose-hinweis">Geschätzt aus deinen früheren Gehaltszeiträumen, ohne Reisen.</div>`;
            }
            karte.hidden = false;
        } catch (error) {
            // Eine fehlerhafte Prognose darf die Startseite nicht blockieren.
            karte.hidden = true;
            console.error("Prognose konnte nicht berechnet werden:", error);
        }
    }

    return {berechnePrognose, renderPrognose};
});
