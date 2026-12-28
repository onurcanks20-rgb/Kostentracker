Kostentracker.module({
    id: "js/kategorien/alltag-kategorien.js",
    dependencies: ["alltagCategoryIcon", "escapeHtml", "renderMerchantRules", "setQuickCategory", "show", "speichern"],
    session: [],
    read: ["Einstellungen", "Haushalt", "Freizeit", "Geplante Ausgaben"],
    write: ["Einstellungen", "Haushalt", "Freizeit", "Geplante Ausgaben"],
    replace: false
}, (context, d) => {
    "use strict";
    // EINE Liste der Haushalt-/Freizeit-Kategorien für die ganze App (vorher an 6 Stellen fest im Code).
    // Gespeichert in Einstellungen.alltagKategorien = {haushalt:[...], freizeit:[...]}.
    // Fehlt sie, gelten die Standardkategorien. "Sonstiges" ist immer dabei und steht immer am Ende.

    const STANDARD = {
        haushalt: ["Einkauf", "Tanken", "Drogerie", "Sonstiges"],
        freizeit: ["Essen / Trinken", "Aktivität", "Geschenke", "Sonstiges"]
    };
    const SONSTIGES = "Sonstiges";
    const MAX_LAENGE = 30;
    const PREFIX = { haushalt: "haus", freizeit: "freizeit" };   // Präfix der HTML-IDs (hausKategorieGrid …)

    // "haus", "Haushalt", "haushalt" → "haushalt"; "Freizeit" → "freizeit"; sonst null
    function bereichSchluessel(bereich) {
        const wert = String(bereich || "").toLocaleLowerCase("de-DE");
        if (wert === "haus" || wert === "haushalt") return "haushalt";
        if (wert === "freizeit") return "freizeit";
        return null;
    }

    const gleich = (a, b) => a.toLocaleLowerCase("de-DE") === b.toLocaleLowerCase("de-DE");

    function alltagKategorien(bereich) {
        const schluessel = bereichSchluessel(bereich);
        if (!schluessel) return [];
        const gespeichert = context.repository.view.Einstellungen?.alltagKategorien?.[schluessel];
        const quelle = Array.isArray(gespeichert) ? gespeichert : STANDARD[schluessel];
        const liste = [];
        for (const name of quelle) {
            if (typeof name !== "string" || !name.trim() || name === SONSTIGES) continue;
            if (!liste.some(vorhanden => gleich(vorhanden, name))) liste.push(name);
        }
        return [...liste, SONSTIGES];   // immer eine neue, einfache Liste (kein Zugriff auf die gespeicherte)
    }

    function nameAufraeumen(name) {
        const sauber = String(name ?? "").normalize("NFC").replace(/\s+/g, " ").trim();
        return sauber ? sauber.charAt(0).toLocaleUpperCase("de-DE") + sauber.slice(1) : "";
    }

    // Legt eine Kategorie an. Gibt es sie schon (Groß-/Kleinschreibung egal), wird die vorhandene zurückgegeben.
    function alltagKategorieHinzufuegen(bereich, name) {
        const schluessel = bereichSchluessel(bereich);
        const neu = nameAufraeumen(name);
        if (!schluessel) throw new Error("Unbekannter Bereich.");
        if (!neu) throw new Error("Bitte einen Namen eingeben.");
        if (neu.length > MAX_LAENGE) throw new Error(`Der Name darf höchstens ${MAX_LAENGE} Zeichen lang sein.`);
        const liste = alltagKategorien(schluessel);
        const vorhanden = liste.find(k => gleich(k, neu));
        if (vorhanden) return { name: vorhanden, neu: false };

        const einstellungen = context.repository.view.Einstellungen;
        const vorher = einstellungen.alltagKategorien;
        einstellungen.alltagKategorien = {
            haushalt: alltagKategorien("haushalt"),
            freizeit: alltagKategorien("freizeit"),
            [schluessel]: [...liste.slice(0, -1), neu, SONSTIGES]
        };
        if (d.speichern() === false) {
            einstellungen.alltagKategorien = vorher;   // nichts halb Gespeichertes stehen lassen
            throw new Error("Die Kategorie konnte nicht gespeichert werden. Bitte erneut versuchen.");
        }
        return { name: neu, neu: true };
    }

    // Baut die Kategorie-Knöpfe im Formular "…ausgabe hinzufügen" aus der Liste neu auf.
    function renderAlltagKategorieGrid(bereich) {
        const schluessel = bereichSchluessel(bereich);
        if (!schluessel) return;
        const prefix = PREFIX[schluessel];
        const grid = document.getElementById(prefix + "KategorieGrid");
        if (!grid) return;
        const ausgewaehlt = document.getElementById(prefix + "Kategorie")?.value;
        const knoepfe = alltagKategorien(schluessel).map(name => {
            const knopf = document.createElement("button");
            knopf.type = "button";
            knopf.className = "quick-category-btn" + (name === ausgewaehlt ? " selected" : "");
            knopf.dataset.category = name;
            knopf.innerHTML = `${d.alltagCategoryIcon(name)}<span>${d.escapeHtml(name)}</span>`;
            knopf.addEventListener("click", () => d.setQuickCategory(prefix, name, knopf));
            return knopf;
        });
        // Bewusst OHNE data-category: so taucht "Neue Kategorie" nicht bei den Startseiten-Favoriten auf.
        const neuKnopf = document.createElement("button");
        neuKnopf.type = "button";
        neuKnopf.className = "quick-category-btn quick-category-neu";
        neuKnopf.innerHTML = `<svg class="alltag-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><use href="#alltag-plus"></use></svg><span>Neue Kategorie</span>`;
        neuKnopf.addEventListener("click", () => neueAlltagKategorie(schluessel));
        grid.replaceChildren(...knoepfe, neuKnopf);
    }

    function neueAlltagKategorie(bereich) {
        const schluessel = bereichSchluessel(bereich);
        if (!schluessel) return;
        const eingabe = prompt(schluessel === "haushalt" ? "Neue Haushalts-Kategorie" : "Neue Freizeit-Kategorie");
        if (eingabe === null) return;   // Abbrechen
        try {
            const ergebnis = alltagKategorieHinzufuegen(schluessel, eingabe);
            renderAlltagKategorieGrid(schluessel);
            const prefix = PREFIX[schluessel];
            const knopf = document.querySelector(`#${prefix}KategorieGrid [data-category="${CSS.escape(ergebnis.name)}"]`);
            d.setQuickCategory(prefix, ergebnis.name, knopf);
        } catch (fehler) {
            alert(fehler.message);
        }
    }

    // ── Etappe 2: Umbenennen und Löschen ──────────────────────────────────────────
    const DATEN_SCHLUESSEL = { haushalt: "Haushalt", freizeit: "Freizeit" };   // so heißen die Bereiche in den Daten/Regeln

    // Alle gebuchten Einträge + geplanten Ausgaben eines Bereichs mit genau dieser Kategorie
    function betroffeneEintraege(schluessel, name) {
        const treffer = [];
        for (const liste of Object.values(context.repository.view[DATEN_SCHLUESSEL[schluessel]] || {})) {
            if (!Array.isArray(liste)) continue;
            for (const eintrag of liste) if ((eintrag?.kategorie || SONSTIGES) === name) treffer.push(eintrag);
        }
        for (const eintrag of context.repository.view["Geplante Ausgaben"] || []) {
            if (eintrag?.bereich === schluessel && eintrag.kategorie === name) treffer.push(eintrag);
        }
        return treffer;
    }

    // Ändert die Kategorie überall von "alt" auf "neu" (neu = null: Kategorie verschwindet → "Sonstiges").
    // Merkt sich jede Änderung, damit bei einem Speicherfehler alles zurückgedreht werden kann.
    function kategorieErsetzen(schluessel, alt, neu) {
        const einstellungen = context.repository.view.Einstellungen;
        const ziel = neu ?? SONSTIGES;
        const rueckgaengig = [];
        const setze = (objekt, feld, wert) => {
            rueckgaengig.push([objekt, feld, context.clone(objekt[feld])]);
            objekt[feld] = wert;
        };

        const eintraege = betroffeneEintraege(schluessel, alt);
        for (const eintrag of eintraege) setze(eintrag, "kategorie", ziel);

        const liste = alltagKategorien(schluessel);
        const neueListe = neu ? liste.map(k => (k === alt ? neu : k)) : liste.filter(k => k !== alt);
        setze(einstellungen, "alltagKategorien", {
            haushalt: alltagKategorien("haushalt"), freizeit: alltagKategorien("freizeit"), [schluessel]: neueListe
        });

        if (einstellungen.letzteKategorien?.[schluessel] === alt) setze(einstellungen.letzteKategorien, schluessel, neu ?? neueListe[0]);

        const regeln = einstellungen.haendlerRegeln;
        if (Array.isArray(regeln) && regeln.some(r => r?.area === DATEN_SCHLUESSEL[schluessel] && r.category === alt)) {
            setze(einstellungen, "haendlerRegeln", regeln
                .filter(r => neu || !(r?.area === DATEN_SCHLUESSEL[schluessel] && r.category === alt))   // Löschen: Regel weg
                .map(r => ({ ...r, category: r?.area === DATEN_SCHLUESSEL[schluessel] && r.category === alt ? neu : r.category })));
        }

        const favoriten = einstellungen.startseitenFavoriten, favorit = `${PREFIX[schluessel]}:${alt}`;
        if (Array.isArray(favoriten) && favoriten.includes(favorit)) {
            setze(einstellungen, "startseitenFavoriten", neu
                ? favoriten.map(k => (k === favorit ? `${PREFIX[schluessel]}:${neu}` : k))
                : favoriten.filter(k => k !== favorit));
        }

        if (d.speichern() === false) {
            for (const [objekt, feld, wert] of rueckgaengig.reverse()) objekt[feld] = wert;
            throw new Error("Die Änderung konnte nicht gespeichert werden. Es wurde nichts geändert.");
        }
        return eintraege.length;
    }

    function pruefeVorhanden(schluessel, name) {
        if (!schluessel) throw new Error("Unbekannter Bereich.");
        if (name === SONSTIGES) throw new Error("„Sonstiges“ bleibt immer erhalten.");
        if (!alltagKategorien(schluessel).includes(name)) throw new Error(`Die Kategorie „${name}“ gibt es nicht.`);
    }

    function alltagKategorieUmbenennen(bereich, alt, neuerName) {
        const schluessel = bereichSchluessel(bereich);
        pruefeVorhanden(schluessel, alt);
        const neu = nameAufraeumen(neuerName);
        if (!neu) throw new Error("Bitte einen Namen eingeben.");
        if (neu.length > MAX_LAENGE) throw new Error(`Der Name darf höchstens ${MAX_LAENGE} Zeichen lang sein.`);
        if (neu === alt) return 0;
        // Gleicher Name in anderer Schreibweise ("kleidung" → "Kleidung") ist erlaubt, sonst kein Doppel
        if (alltagKategorien(schluessel).some(k => k !== alt && gleich(k, neu))) throw new Error(`„${neu}“ gibt es schon.`);
        return kategorieErsetzen(schluessel, alt, neu);
    }

    function alltagKategorieLoeschen(bereich, name) {
        const schluessel = bereichSchluessel(bereich);
        pruefeVorhanden(schluessel, name);
        return kategorieErsetzen(schluessel, name, null);
    }

    // ── Seite "Einstellungen → Kategorien" ──
    function status(text) {
        const feld = document.getElementById("alltagKategorienStatus");
        if (feld) feld.textContent = text;
    }

    function aktion(funktion) {
        try { funktion(); } catch (fehler) { alert(fehler.message); }
        renderAlltagKategorienSeite();
        d.renderMerchantRules();   // Händler-Regeln auf derselben Seite ziehen bei Umbenennen/Löschen mit
    }

    function renderAlltagKategorienSeite() {
        const host = document.getElementById("alltagKategorienListe");
        if (!host) return;
        host.replaceChildren();
        for (const schluessel of ["haushalt", "freizeit"]) {
            const karte = document.createElement("div");
            karte.className = "settings-page-card";
            karte.innerHTML = `<h3>${DATEN_SCHLUESSEL[schluessel]}</h3>`;
            for (const name of alltagKategorien(schluessel)) {
                const anzahl = betroffeneEintraege(schluessel, name).length;
                const zeile = document.createElement("div");
                zeile.className = "merchant-rule kategorie-zeile";
                zeile.innerHTML = `<div class="kategorie-name"><span class="kategorie-symbol">${d.alltagCategoryIcon(name)}</span>
                    <div><strong>${d.escapeHtml(name)}</strong><div class="settings-note">${anzahl} ${anzahl === 1 ? "Eintrag" : "Einträge"}</div></div></div>`;
                const knoepfe = document.createElement("div");
                knoepfe.className = "merchant-rule-actions";
                if (name === SONSTIGES) {
                    knoepfe.innerHTML = `<span class="settings-note">🔒 bleibt</span>`;
                } else {
                    const umbenennen = document.createElement("button");
                    umbenennen.type = "button"; umbenennen.textContent = "✎";
                    umbenennen.setAttribute("aria-label", `„${name}“ umbenennen`);
                    umbenennen.addEventListener("click", () => aktion(() => {
                        const eingabe = prompt(`Neuer Name für „${name}“`, name);
                        if (eingabe === null) return;
                        const geaendert = alltagKategorieUmbenennen(schluessel, name, eingabe);
                        status(`Umbenannt. ${geaendert} ${geaendert === 1 ? "Eintrag" : "Einträge"} angepasst.`);
                    }));
                    const loeschen = document.createElement("button");
                    loeschen.type = "button"; loeschen.textContent = "×";
                    loeschen.setAttribute("aria-label", `„${name}“ löschen`);
                    loeschen.addEventListener("click", () => aktion(() => {
                        const frage = anzahl
                            ? `„${name}“ löschen?\n\n${anzahl} ${anzahl === 1 ? "Eintrag wird" : "Einträge werden"} zu „Sonstiges“ verschoben. Das Geld bleibt erhalten.`
                            : `„${name}“ löschen?`;
                        if (!confirm(frage)) return;
                        const verschoben = alltagKategorieLoeschen(schluessel, name);
                        status(`„${name}“ gelöscht.${verschoben ? ` ${verschoben} nach „Sonstiges“ verschoben.` : ""}`);
                    }));
                    knoepfe.append(umbenennen, loeschen);
                }
                zeile.append(knoepfe);
                karte.append(zeile);
            }
            const hinzufuegen = document.createElement("button");
            hinzufuegen.type = "button";
            hinzufuegen.className = "kategorie-hinzufuegen";
            hinzufuegen.textContent = "+ Kategorie hinzufügen";
            hinzufuegen.addEventListener("click", () => aktion(() => {
                const eingabe = prompt(schluessel === "haushalt" ? "Neue Haushalts-Kategorie" : "Neue Freizeit-Kategorie");
                if (eingabe === null) return;
                const ergebnis = alltagKategorieHinzufuegen(schluessel, eingabe);
                status(ergebnis.neu ? `„${ergebnis.name}“ angelegt.` : `„${ergebnis.name}“ gibt es schon.`);
            }));
            karte.append(hinzufuegen);
            host.append(karte);
        }
    }

    function openAlltagKategorien() {
        d.show("settingsKategorienListeView");
        status("");
        renderAlltagKategorienSeite();
    }

    return { alltagKategorien, alltagKategorieHinzufuegen, renderAlltagKategorieGrid, neueAlltagKategorie,
        alltagKategorieUmbenennen, alltagKategorieLoeschen, renderAlltagKategorienSeite, openAlltagKategorien };
});
