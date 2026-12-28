Kostentracker.module({
  "id": "js/core/speicherung-backup.js",
  "dependencies": [
    "clearUndoDelete",
    "renderHomeUebersicht",
    "scheduleTestServerSync"
  ],
  "session": [
    "STANDARD_DATEN"
  ],
  "read": [
    "*"
  ],
  "write": [
    "*"
  ],
  "replace": true
}, (context, dependencies) => {
"use strict";
// Kostentracker Hauptversion: js/core/speicherung-backup.js
// Privater Modulbereich; Zugriffe ausschließlich über die deklarierten Dienstschnittstellen.

        function ladeDaten() {
            try {
                return JSON.parse(context.storage.getItem(context.storage.key)) || context.clone(context.session.STANDARD_DATEN);
            } catch (error) {
                console.error("Gespeicherte Daten konnten nicht gelesen werden:", error);
                return context.clone(context.session.STANDARD_DATEN);
            }
        }

        function speichernOhneHomeRender(showError = true) {
            try {
                const serialized = JSON.stringify(context.repository.view);
                context.storage.setItem(context.storage.key, serialized);
                context.storage.lastSaved = serialized;
                if (typeof dependencies.scheduleTestServerSync === "function") dependencies.scheduleTestServerSync();
                return true;
            } catch (error) {
                context.repository.view = JSON.parse(context.storage.lastSaved);
                console.error("Speichern fehlgeschlagen:", error);
                if (showError) alert("Speichern im Browser ist fehlgeschlagen. Deine Eingabe bleibt stehen. Bitte versuche es erneut. Falls es weiterhin nicht funktioniert, sichere deine Daten als Backup und prüfe den verfügbaren Browserspeicher.");
                return false;
            }
        }

        function speichern() {
            if (!speichernOhneHomeRender()) return false;
            dependencies.renderHomeUebersicht();
            return true;
        }

        async function deleteAllAppEntries() {
            if (!confirm("Alle Einträge in der gesamten App löschen?\n\nAuch Einnahmen, Fixkosten, Versicherungen, geplante Ausgaben, Spar-/Investitionseinträge und Reiseeinträge werden aus allen Zeiträumen entfernt. Länder, Kategorien, Budgets und Einstellungen bleiben erhalten.\n\nDies kann nur mit einem zuvor gespeicherten Backup rückgängig gemacht werden.")) return;
            const status = document.getElementById("deleteAllEntriesStatus");
            try {
                const cleared = context.clone(context.repository.view);
                // Keep category/country structure and settings; clear entries only.
                for (const area of ["Haushalt", "Freizeit"]) {
                    for (const key of Object.keys(cleared[area] || {})) {
                        if (Array.isArray(cleared[area][key])) cleared[area][key] = [];
                    }
                }
                for (const country of Object.values(cleared.Reisen || {})) {
                    for (const category of Object.keys(country || {})) {
                        if (Array.isArray(country[category])) country[category] = [];
                    }
                }
                for (const area of ["Versicherungen", "Einnahmen", "Geplante Ausgaben", "Sparen & Investieren"]) cleared[area] = [];
                for (const key of Object.keys(cleared["Laufende Kosten"] || {})) {
                    if (Array.isArray(cleared["Laufende Kosten"][key])) cleared["Laufende Kosten"][key] = [];
                }
                // Commit before replacing the in-memory data, so storage failure loses nothing.
                await context.storage.database.replace(cleared);
                context.repository.view = cleared;
                context.storage.lastSaved = JSON.stringify(cleared);
                dependencies.scheduleTestServerSync();
                dependencies.clearUndoDelete();
            } catch (error) {
                if (status) status.textContent = "Die Einträge konnten nicht gelöscht werden. Deine Daten bleiben erhalten.";
                return;
            }
            if (status) status.textContent = "Alle Einträge wurden gelöscht. Länder, Kategorien, Budgets und Einstellungen bleiben erhalten.";
        }

        // Auswählbare Bereiche: Name im Backup → Anzeigename + Schlüssel in den Daten.
        // Der erste Schlüssel ist Pflicht, die anderen gehören dazu (z. B. Reise-Budgets).
        const BACKUP_BEREICHE = {
            haushalt:       { label: "Haushalt",               schluessel: ["Haushalt"] },
            freizeit:       { label: "Freizeit",               schluessel: ["Freizeit"] },
            einnahmen:      { label: "Einnahmen",              schluessel: ["Einnahmen"] },
            fixkosten:      { label: "Fixkosten",              schluessel: ["Laufende Kosten"] },
            versicherungen: { label: "Versicherungen",         schluessel: ["Versicherungen"] },
            sparen:         { label: "Sparen & Investieren",   schluessel: ["Sparen & Investieren"] },
            geplant:        { label: "Geplante Ausgaben",      schluessel: ["Geplante Ausgaben"] },
            reisen:         { label: "Reisen",                 schluessel: ["Reisen", "ReisenMeta", "geloeschteKategorien"] },
            einstellungen:  { label: "Einstellungen & Gehalt", schluessel: ["Einstellungen"] }
        };

        // Nur bekannte Bereichsnamen behalten; leer oder ungültig = null (heißt: alles).
        function gueltigeBereiche(liste) {
            if (!Array.isArray(liste)) return null;
            const bekannte = [...new Set(liste)].filter(name => Object.prototype.hasOwnProperty.call(BACKUP_BEREICHE, name));
            return bekannte.length ? bekannte : null;
        }

        function backupDateiname(bereiche = null) {
            const d = new Date();
            const pad = n => String(n).padStart(2, "0");
            const zusatz = bereiche ? `${bereiche.join("-")}-` : "";
            return `kostentracker-backup-${zusatz}${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}.json`;
        }

        // Liefert nur die Daten der gewählten Bereiche (bereiche = null → alles).
        function datenFuerBereiche(alleDaten, bereiche) {
            if (!bereiche) return alleDaten;
            const ergebnis = {};
            for (const name of bereiche) {
                for (const schluessel of BACKUP_BEREICHE[name].schluessel) {
                    if (schluessel in alleDaten) ergebnis[schluessel] = alleDaten[schluessel];
                }
            }
            return ergebnis;
        }

        // Liest die Häkchen im Auswahlfenster.
        function angehakteBereiche() {
            const boxen = document.querySelectorAll('#backupAuswahlDialog input[name="backupBereich"]:checked');
            return [...boxen].map(box => box.value);
        }

        function setBackupStatus(text) {
            // Steht auf "Backup-Datei" und auf "Alle Einträge löschen" (dort gibt es "Vorher Backup erstellen").
            document.querySelectorAll(".backup-status").forEach(el => { el.textContent = text || ""; });
        }

        async function exportBackup(modus) {
            // Ohne Modus (Button "Datei exportieren"): erst fragen, was gesichert werden soll.
            if (!modus) {
                const dialog = document.getElementById("backupAuswahlDialog");
                if (dialog?.showModal) { dialog.showModal(); return; }
                modus = "alles";
            }

            // "auswahl" = die angehakten Bereiche; alle angehakt zählt wie "alles".
            let bereiche = null;
            if (modus === "auswahl") {
                bereiche = gueltigeBereiche(angehakteBereiche());
                if (!bereiche) {
                    setBackupStatus("Bitte mindestens einen Bereich auswählen.");
                    return;
                }
                if (bereiche.length === Object.keys(BACKUP_BEREICHE).length) bereiche = null;
            }

            const payload = {
                app: "Kostentracker",
                version: 1,
                erstelltAm: new Date().toISOString(),
                daten: datenFuerBereiche(context.repository.view, bereiche)
            };
            if (bereiche) payload.bereiche = bereiche;

            const json = JSON.stringify(payload, null, 2);
            const file = new File([json], backupDateiname(bereiche), { type: "application/json" });

            try {
                if (navigator.canShare && navigator.share && navigator.canShare({ files: [file] })) {
                    await navigator.share({
                        title: "Kostentracker Backup",
                        text: "Backup meiner Kostentracker-Daten",
                        files: [file]
                    });
                    setBackupStatus("Backup wurde zum Sichern bereitgestellt.");
                    return;
                }
            } catch (error) {
                if (error?.name === "AbortError") return;
                console.warn("Teilen des Backups fehlgeschlagen:", error);
            }

            const url = URL.createObjectURL(file);
            const a = document.createElement("a");
            a.href = url;
            a.download = file.name;
            document.body.appendChild(a);
            a.click();
            a.remove();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
            setBackupStatus("Backup wurde heruntergeladen.");
        }

        function istGueltigesBackup(obj) {
            const kandidat = obj?.daten ?? obj;
            const bereiche = gueltigeBereiche(obj?.bereiche);
            const istObjekt = x => x && typeof x === "object" && !Array.isArray(x);
            if (!istObjekt(kandidat)) return false;
            if (bereiche) {
                // Teil-Backup: jeder gewählte Bereich muss in der Datei stecken.
                return bereiche.every(name => kandidat[BACKUP_BEREICHE[name].schluessel[0]] !== undefined);
            }
            return kandidat.Reisen && typeof kandidat.Reisen === "object" &&
                Array.isArray(kandidat.Versicherungen) &&
                kandidat.Haushalt && typeof kandidat.Haushalt === "object" &&
                kandidat["Laufende Kosten"] && typeof kandidat["Laufende Kosten"] === "object";
        }

        async function importBackup(event) {
            const input = event?.target;
            const file = input?.files?.[0];
            if (!file) return;

            try {
                const text = await file.text();
                const parsed = JSON.parse(text);

                if (!istGueltigesBackup(parsed)) {
                    throw new Error("Ungültige Backup-Datei");
                }

                const bereiche = gueltigeBereiche(parsed?.bereiche);
                const frage = bereiche
                    ? "Teil-Backup wiederherstellen? Ersetzt wird: " +
                      bereiche.map(name => BACKUP_BEREICHE[name].label).join(", ") +
                      ". Alles andere bleibt erhalten."
                    : "Backup wiederherstellen? Deine aktuell gespeicherten Daten werden dadurch ersetzt.";
                if (!confirm(frage)) {
                    input.value = "";
                    return;
                }

                const dateiDaten = parsed.daten ?? parsed;
                let neueDaten = dateiDaten;
                if (bereiche) {
                    // Aktuellen Stand behalten und nur die Bereiche aus der Datei darüberlegen.
                    const behalten = context.repository.view;
                    neueDaten = { ...behalten, ...datenFuerBereiche(dateiDaten, bereiche) };
                }
                await context.storage.database.replace(neueDaten);
                context.repository.view = neueDaten;
                context.storage.lastSaved = JSON.stringify(neueDaten);
                dependencies.scheduleTestServerSync();
                dependencies.clearUndoDelete();
                setBackupStatus("Backup wurde wiederhergestellt. Die App wird neu geladen …");
                setTimeout(() => location.reload(), 400);
            } catch (error) {
                console.error("Backup-Import fehlgeschlagen:", error);
                alert("Die Backup-Datei konnte nicht gelesen werden. Bitte wähle ein gültiges Kostentracker-Backup aus.");
                setBackupStatus("Backup konnte nicht wiederhergestellt werden.");
            } finally {
                if (input) input.value = "";
            }
        }

        function addItem(liste, item) {

            if (!Array.isArray(liste)) {
                console.error("❌ KEIN ARRAY:", liste);
                return;
            }

            liste.push(item);
            return speichern();
        }


return { ladeDaten, speichernOhneHomeRender, speichern, deleteAllAppEntries, backupDateiname, setBackupStatus, exportBackup, istGueltigesBackup, importBackup, addItem };
});
