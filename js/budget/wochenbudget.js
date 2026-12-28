Kostentracker.module({
  "id": "js/budget/wochenbudget.js",
  "dependencies": [
    "addDays",
    "alltagCategoryIcon",
    "berechneSparBudgetStatus",
    "compareEntriesNewest",
    "einnahmenZahlungenImZeitraum",
    "escapeHtml",
    "formatBetrag",
    "formatBetragText",
    "formatDatum",
    "formatInputBetrag",
    "formatKurzDatum",
    "freizeitImZeitraum",
    "geplanteReservierungenImZeitraum",
    "getGehaltszeitraum",
    "getNextSalaryPlan",
    "getStartgehalt",
    "haushaltImZeitraum",
    "isoAusDate",
    "istEintragAusgeblendet",
    "laufendeKostenImZeitraum",
    "parseBetrag",
    "parseISODate",
    "renderEntryTime",
    "startOfToday",
    "versicherungsZahlungenImZeitraum",
    "rundeCent",
    "summeBetraege"
  ],
  "session": [
    "state"
  ],
  "read": [],
  "write": [],
  "replace": false
}, (context, dependencies) => {
"use strict";
// Kostentracker Hauptversion: js/budget/wochenbudget.js
// Privater Modulbereich; Zugriffe ausschließlich über die deklarierten Dienstschnittstellen.

        function verteileWochenBetraege(betrag, segmente) {
            const tage = segmente.map(seg => Math.max(1, Math.round((seg.ende - seg.start) / 86400000) + 1));
            const gesamtTage = tage.reduce((sum, wert) => sum + wert, 0);
            if (!gesamtTage) return [];
            const gesamtCent = Math.round(betrag * 100);
            let bisherTage = 0;
            let bisherCent = 0;
            return tage.map(wert => {
                bisherTage += wert;
                const bisHierCent = Math.round(gesamtCent * bisherTage / gesamtTage);
                const anteil = (bisHierCent - bisherCent) / 100;
                bisherCent = bisHierCent;
                return anteil;
            });
        }

        // The original reserved amount stays outside the ordinary weekly allowance.
        // Later amount changes affect that week's allowance only by the difference.
        function geplanterWochenAnteil(entry) {
            const value = entry.geplantReserviertBetrag;
            return entry.ausGeplant === true && typeof value === "number" && Number.isFinite(value) && value > 0 ? value : 0;
        }

        function wochenAlltagSumme(von, bis) {
            return dependencies.rundeCent(alltagImZeitraum(von, bis).reduce((sum, entry) => sum + entry.betrag - geplanterWochenAnteil(entry), 0));
        }

        function openWeekPreview() {
            const sheet = document.getElementById("weekPreviewSheet");
            const list = document.getElementById("weekPreviewList");
            const totalEl = document.getElementById("weekPreviewTotal");
            const totalRow = document.getElementById("weekPreviewTotalRow");
            if (!sheet || !list || !totalEl || !totalRow) return;
            // Die Vorschau gilt nur für die aktuelle Woche, nicht beim Zurückblättern.
            if (wochenVersatz < 0 && document.documentElement.dataset.startseite === "wochentage") return;

            const zeitraum = dependencies.getGehaltszeitraum();
            const sparStatus = dependencies.berechneSparBudgetStatus(zeitraum);
            const freiJetzt = sparStatus.frei;

            const heute = dependencies.startOfToday();
            const kalenderMontag = montagDerWoche(heute);
            const kalenderSonntag = dependencies.addDays(kalenderMontag, 6);
            const wochenStart = kalenderMontag < zeitraum.start ? new Date(zeitraum.start) : kalenderMontag;
            const wochenEnde = kalenderSonntag > zeitraum.ende ? new Date(zeitraum.ende) : kalenderSonntag;

            const bisHeute = heute < wochenEnde ? heute : wochenEnde;
            const alltagDieseWoche = wochenAlltagSumme(wochenStart, bisHeute);

            totalRow.classList.toggle("hidden", freiJetzt < 0);
            if (freiJetzt < 0) {
                list.innerHTML = `
                    <div class="week-preview-deficit">
                        <div class="week-preview-label">Fehlbetrag bis zum nächsten Gehalt</div>
                        <div class="week-preview-deficit-value">${dependencies.formatBetrag(Math.abs(freiJetzt))}</div>
                    </div>
                    <div class="week-preview-row week-preview-activity">
                        <div class="week-preview-left">
                            <div class="week-preview-label">Diese Woche</div>
                            <div class="week-preview-dates">${dependencies.formatKurzDatum(wochenStart)} – ${dependencies.formatKurzDatum(wochenEnde)}</div>
                        </div>
                        <div class="week-preview-activity-value">
                            <div class="week-preview-value">${dependencies.formatBetrag(alltagDieseWoche)}</div>
                            <div class="week-preview-dates">Bis heute aufs Wochenbudget angerechnet</div>
                        </div>
                    </div>
                    <p class="week-preview-deficit-note">Bis zum Gehalt ist aktuell kein Budget mehr frei.</p>`;
                sheet.classList.remove("hidden");
                return;
            }

            const start = dependencies.getStartgehalt(zeitraum);
            const laufendSum = dependencies.summeBetraege(dependencies.laufendeKostenImZeitraum(zeitraum.start, zeitraum.ende));
            const versSum = dependencies.summeBetraege(dependencies.versicherungsZahlungenImZeitraum(zeitraum.start, zeitraum.ende));
            const einnahmenSum = dependencies.summeBetraege(dependencies.einnahmenZahlungenImZeitraum(zeitraum.start, zeitraum.ende));
            const geplantSum = dependencies.summeBetraege(dependencies.geplanteReservierungenImZeitraum(zeitraum.start, zeitraum.ende));
            const gebuchtReserviert = dependencies.summeBetraege(alltagImZeitraum(zeitraum.start, zeitraum.ende), geplanterWochenAnteil);
            const sparenInvestierenGesamt = dependencies.rundeCent(sparStatus.investieren + sparStatus.sparenPlan);
            const alltagVorWoche = wochenAlltagSumme(zeitraum.start, dependencies.addDays(wochenStart, -1));
            const verfuegbarZuWochenbeginn = dependencies.rundeCent(start + einnahmenSum - laufendSum - versSum - alltagVorWoche - geplantSum - gebuchtReserviert - sparenInvestierenGesamt);
            const tageInAktuellerWoche = Math.max(1, Math.round((wochenEnde - wochenStart) / 86400000) + 1);
            const verbleibendeTageAbWochenstart = Math.max(1, Math.round((zeitraum.ende - wochenStart) / 86400000) + 1);
            const wochenBudgetStart = verfuegbarZuWochenbeginn * (tageInAktuellerWoche / verbleibendeTageAbWochenstart);
            const dieseWocheUebrig = Math.round((wochenBudgetStart - alltagDieseWoche) * 100) / 100;

            const rows = [{
                label: dieseWocheUebrig < 0 ? "Diese Woche · überschritten" : "Diese Woche · fest",
                start: wochenStart,
                ende: wochenEnde,
                betrag: dieseWocheUebrig,
                hinweis: dieseWocheUebrig < 0 ? "Bereits im Gesamtbetrag verrechnet" : "",
                current: true
            }];

            // Ein positiver Wochenrest ist reserviert. Eine Überschreitung bleibt
            // als Information sichtbar, ist aber bereits im frei verfügbaren Rest
            // enthalten. Deshalb wird sie nicht ein zweites Mal verrechnet.
            let futureStart = dependencies.addDays(kalenderSonntag, 1);
            if (futureStart < zeitraum.start) futureStart = new Date(zeitraum.start);
            if (futureStart <= zeitraum.ende) {
                const futureSegments = wochenSegmente(futureStart, zeitraum.ende);
                const fuerFolgewochenAktuell = Math.round(freiJetzt * 100) / 100 - Math.max(0, dieseWocheUebrig);
                const folgeBetraege = verteileWochenBetraege(fuerFolgewochenAktuell, futureSegments);

                futureSegments.forEach((seg, idx) => {
                    rows.push({
                        label: idx === 0 ? "Nächste Woche · Vorschau" : `Woche ${idx + 2} · Vorschau`,
                        start: seg.start,
                        ende: seg.ende,
                        betrag: folgeBetraege[idx],
                        current: false
                    });
                });
            }

            list.innerHTML = rows.map(r => `
                <div class="week-preview-row${r.current ? ' current' : ''}">
                    <div class="week-preview-left">
                        <div class="week-preview-label">${r.label}</div>
                        <div class="week-preview-dates">${dependencies.formatKurzDatum(r.start)} – ${dependencies.formatKurzDatum(r.ende)}</div>
                        ${r.hinweis ? `<div class="week-preview-dates">${r.hinweis}</div>` : ""}
                    </div>
                    <div class="week-preview-value">${dependencies.formatBetrag(r.betrag)}</div>
                </div>`).join("");

            totalEl.innerHTML = dependencies.formatBetrag(freiJetzt);
            sheet.classList.remove("hidden");
        }

        function closeWeekPreview() {
            document.getElementById("weekPreviewSheet")?.classList.add("hidden");
        }

        function alltagImZeitraum(von, bis) {
            return [...dependencies.haushaltImZeitraum(von, bis), ...dependencies.freizeitImZeitraum(von, bis)];
        }

        function montagDerWoche(datum) {
            const d = new Date(datum.getFullYear(), datum.getMonth(), datum.getDate());
            const tag = d.getDay();
            d.setDate(d.getDate() - (tag === 0 ? 6 : tag - 1));
            return d;
        }

        function wochenSegmente(von, bis) {
            const result = [];
            let start = new Date(von);
            while (start <= bis) {
                const kalenderMontag = montagDerWoche(start);
                let ende = dependencies.addDays(kalenderMontag, 6);
                if (ende > bis) ende = new Date(bis);
                result.push({ start: new Date(start), ende });
                start = dependencies.addDays(ende, 1);
            }
            return result;
        }

        // Startseite "Wochentage": ein Balken pro Tag. 0 = diese Woche, -1 = letzte Woche usw.
        let wochenVersatz = 0;

        function renderWochentage() {
            const host = document.getElementById("homeWeekDays");
            if (!host) return;
            const heute = dependencies.startOfToday();
            const montag = dependencies.addDays(montagDerWoche(heute), wochenVersatz * 7);
            const sonntag = dependencies.addDays(montag, 6);
            const frueher = wochenVersatz < 0;
            const periodenStart = dependencies.getGehaltszeitraum().start;
            const tage = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"].map((name, i) => {
                const tag = dependencies.addDays(montag, i);
                return {
                    name,
                    datum: dependencies.isoAusDate(tag),
                    antippbar: tag <= heute && alltagImZeitraum(tag, tag).length > 0,
                    summe: tag <= heute ? wochenAlltagSumme(tag, tag) : 0,
                    heute: tag.getTime() === heute.getTime(),
                    // Kommt das Gehalt mitten in der Woche, zählen die Tage davor nicht zum neuen Wochenbudget.
                    vorGehalt: !frueher && tag < periodenStart
                };
            });
            const hoechster = Math.max(1, ...tage.map(tag => tag.summe));
            const euro = summe => Math.round(summe).toLocaleString("de-DE") + " €";
            // Tage mit Buchungen sind Knöpfe und öffnen die Liste des Tages.
            host.innerHTML = tage.map(tag => `<${tag.antippbar ? `button type="button" onclick="openTagesBuchungen('${tag.datum}')" data-tag="${tag.datum}" aria-label="${tag.name}, ${euro(tag.summe)}, Buchungen anzeigen"` : "div"} class="week-day${tag.summe > 0 ? " hat-ausgaben" : ""}${tag.heute ? " ist-heute" : ""}${tag.vorGehalt ? " vor-gehalt" : ""}">
                <span>${tag.summe > 0 ? euro(tag.summe) : ""}</span><i style="height:${tag.summe > 0 ? Math.max(6, Math.round(tag.summe / hoechster * 60)) : 4}px"></i><b>${tag.name}</b></${tag.antippbar ? "button" : "div"}>`).join("");
            host.setAttribute("aria-label", "Ausgaben pro Tag: " + tage.map(tag => `${tag.name} ${euro(tag.summe)}`).join(", "));

            host.closest(".week-summary-card")?.classList.toggle("fruehere-woche", frueher);
            const text = (id, wert) => { const el = document.getElementById(id); if (el) el.textContent = wert; };
            text("homeWeekPastTitle", wochenVersatz === -1 ? "Letzte Woche" : `Vor ${-wochenVersatz} Wochen`);
            text("homeWeekPastSum", dependencies.formatBetragText(dependencies.rundeCent(tage.reduce((summe, tag) => summe + tag.summe, 0))));
            text("homeWeekNavDates", `${dependencies.formatKurzDatum(montag)} – ${dependencies.formatKurzDatum(sonntag)}`);
            const vor = document.getElementById("homeWeekForward");
            const zurueck = document.getElementById("homeWeekBack");
            if (vor) vor.disabled = !frueher;
            if (offenerTag) renderTagesBuchungen();
            // Vor der ersten Buchung gibt es nichts mehr zu sehen.
            if (zurueck) zurueck.disabled = !alltagImZeitraum(new Date(2000, 0, 1), dependencies.addDays(montag, -1)).length;
        }

        // Alle Buchungen eines Tages, mit genauen Beträgen. Reisekosten zählen nicht zum Wochenbudget und fehlen hier.
        let offenerTag = "";

        function renderTagesBuchungen() {
            const tag = dependencies.parseISODate(offenerTag);
            const liste = document.getElementById("dayBookingsList");
            if (!tag || !liste) return;
            const alle = [
                ...dependencies.haushaltImZeitraum(tag, tag).map(entry => ({ entry, type: "haushalt" })),
                ...dependencies.freizeitImZeitraum(tag, tag).map(entry => ({ entry, type: "freizeit" }))
            ].sort((a, b) => dependencies.compareEntriesNewest(a.entry, b.entry));
            const summe = eintraege => dependencies.rundeCent(eintraege.reduce((wert, { entry }) => wert + entry.betrag, 0));
            const sichtbar = alle.filter(({ entry, type }) => !dependencies.istEintragAusgeblendet(type, entry.id));
            const versteckt = alle.filter(eintrag => !sichtbar.includes(eintrag));
            const zeile = (icon, titel, unterzeile, betrag) => `<div class="day-booking-row"><span class="day-booking-icon">${icon}</span><div class="day-booking-main"><strong>${titel}</strong><span>${unterzeile}</span></div><strong class="day-booking-amount">${dependencies.formatBetrag(betrag)}</strong></div>`;
            liste.innerHTML = sichtbar.map(({ entry }) => {
                const kategorie = entry.kategorie || "Sonstiges";
                return zeile(dependencies.alltagCategoryIcon(kategorie), dependencies.escapeHtml(entry.text || entry.name || kategorie),
                    dependencies.escapeHtml(kategorie) + dependencies.renderEntryTime(entry, true), entry.betrag);
            }).join("")
                + (versteckt.length ? zeile(dependencies.alltagCategoryIcon(""), "Ausgeblendet", `${versteckt.length} ${versteckt.length === 1 ? "Eintrag" : "Einträge"}`, summe(versteckt)) : "")
                + (alle.length ? "" : '<div class="week-preview-empty">Keine Buchungen an diesem Tag.</div>');

            document.getElementById("dayBookingsTitle").textContent = tag.toLocaleDateString("de-DE", { weekday: "long", day: "numeric", month: "long" });
            document.getElementById("dayBookingsTotal").innerHTML = dependencies.formatBetrag(summe(alle));
            // Eingeplantes Geld wurde schon vorher abgezogen und steckt deshalb nicht im Balken.
            const eingeplant = dependencies.rundeCent(alle.reduce((wert, { entry }) => wert + geplanterWochenAnteil(entry), 0));
            document.getElementById("dayBookingsPlannedRow").classList.toggle("hidden", eingeplant === 0);
            document.getElementById("dayBookingsPlanned").innerHTML = dependencies.formatBetrag(eingeplant);
        }

        function openTagesBuchungen(datum) {
            offenerTag = datum;
            renderTagesBuchungen();
            document.getElementById("dayBookingsSheet")?.classList.remove("hidden");
            document.getElementById("dayBookingsList")?.scrollTo(0, 0);
            document.getElementById("dayBookingsClose")?.focus({ preventScroll: true });
        }

        function closeTagesBuchungen() {
            document.getElementById("dayBookingsSheet")?.classList.add("hidden");
            document.querySelector(`#homeWeekDays [data-tag="${offenerTag}"]`)?.focus({ preventScroll: true });
            offenerTag = "";
        }

        function blaettereWoche(schritt) {
            wochenVersatz = Math.min(0, wochenVersatz + schritt);
            renderWochentage();
        }

        // Beim nächsten Öffnen der App steht wieder die aktuelle Woche da.
        document.addEventListener("visibilitychange", () => {
            if (!document.hidden || wochenVersatz === 0) return;
            wochenVersatz = 0;
            renderWochentage();
        });

        function renderBudgetUndWochen(zeitraum) {
            const start = dependencies.getStartgehalt(zeitraum);
            const haushalt = dependencies.haushaltImZeitraum(zeitraum.start, zeitraum.ende);
            const freizeit = dependencies.freizeitImZeitraum(zeitraum.start, zeitraum.ende);
            const haushaltSum = dependencies.summeBetraege(haushalt);
            const freizeitSum = dependencies.summeBetraege(freizeit);
            const laufende = dependencies.laufendeKostenImZeitraum(zeitraum.start, zeitraum.ende);
            const vers = dependencies.versicherungsZahlungenImZeitraum(zeitraum.start, zeitraum.ende);
            const laufendSum = dependencies.summeBetraege(laufende);
            const versSum = dependencies.summeBetraege(vers);
            const einnahmenSum = dependencies.summeBetraege(dependencies.einnahmenZahlungenImZeitraum(zeitraum.start, zeitraum.ende));
            const geplantSum = dependencies.summeBetraege(dependencies.geplanteReservierungenImZeitraum(zeitraum.start, zeitraum.ende));
            const gebuchtReserviert = dependencies.summeBetraege(alltagImZeitraum(zeitraum.start, zeitraum.ende), geplanterWochenAnteil);
            const sparStatus = dependencies.berechneSparBudgetStatus(zeitraum);
            const investierenSum = sparStatus.investieren;
            const sparenPlanSum = sparStatus.sparenPlan;
            const gespartAktuell = sparStatus.gespart;
            const sparenInvestierenGesamt = dependencies.rundeCent(investierenSum + sparenPlanSum);
            const verfuegbar = sparStatus.frei;

            const set = (id, val) => { const el=document.getElementById(id); if(el) el.innerHTML=dependencies.formatBetrag(val); };
            set("homeBudgetStart", start);
            set("homeBudgetEinnahmen", einnahmenSum);
            const einnahmenDetail = document.getElementById("homeBudgetEinnahmen");
            if (einnahmenDetail) einnahmenDetail.innerHTML = "+" + dependencies.formatBetrag(einnahmenSum);
            set("homeBudgetHaushalt", haushaltSum);
            set("homeBudgetFreizeit", freizeitSum);
            set("homeBudgetLaufend", laufendSum);
            set("homeBudgetVers", versSum);
            set("homeBudgetGeplant", geplantSum);
            set("homeBudgetInvestieren", investierenSum);
            set("homeBudgetSparenPlan", sparenPlanSum);
            set("homeBudgetGespart", gespartAktuell);
            set("homeGespart", gespartAktuell);
            set("homeGespartKarte", gespartAktuell);
            set("homeBudgetVerfuegbar", verfuegbar);
            set("homeBudgetVerfuegbarDetail", verfuegbar);

            const heute = dependencies.startOfToday();

            // Wochenbudget-Logik:
            // - Montag bis Sonntag bleibt das Startbudget der aktuellen Woche unveraendert.
            // - Ausgaben der aktuellen Woche werden vom Wochenbudget abgezogen.
            // - Sobald die aktuelle Woche ins Minus rutscht, wird dieses Minus in der Vorschau
            //   sofort auf die kommenden Wochen verteilt. Positive Reste werden erst Montag neu verteilt.
            // - Angebrochene Wochen bis zum Gehalt werden nach ihren tatsaechlichen Tagen gewichtet.
            const kalenderMontag = montagDerWoche(heute);
            const kalenderSonntag = dependencies.addDays(kalenderMontag, 6);

            const wochenStart = kalenderMontag < zeitraum.start ? new Date(zeitraum.start) : kalenderMontag;
            const wochenEnde = kalenderSonntag > zeitraum.ende ? new Date(zeitraum.ende) : kalenderSonntag;

            const alltagVorWoche = wochenAlltagSumme(zeitraum.start, dependencies.addDays(wochenStart, -1));

            // Das Geld, das zu Beginn dieser Woche noch fuer Alltag zur Verfuegung stand.
            const verfuegbarZuWochenbeginn = dependencies.rundeCent(start + einnahmenSum - laufendSum - versSum - alltagVorWoche - geplantSum - gebuchtReserviert - sparenInvestierenGesamt);

            const tageInAktuellerWoche = Math.max(1, Math.round((wochenEnde - wochenStart) / 86400000) + 1);
            const verbleibendeTageAbWochenstart = Math.max(1, Math.round((zeitraum.ende - wochenStart) / 86400000) + 1);

            // Anteil fuer diese Woche. Dadurch werden Teilwochen vor dem Gehalt fair gewichtet.
            const wochenBudgetStart = verfuegbarZuWochenbeginn * (tageInAktuellerWoche / verbleibendeTageAbWochenstart);

            const bisHeute = heute < wochenEnde ? heute : wochenEnde;
            const alltagDieseWoche = wochenAlltagSumme(wochenStart, bisHeute);

            // Reservierte Planbuchungen verbrauchen das Wochenbudget nicht erneut.
            const wochenBudgetUebrig = Math.round((wochenBudgetStart - alltagDieseWoche) * 100) / 100;
            const gesamtImMinus = verfuegbar < 0;
            set("homeWeekAmount", gesamtImMinus ? verfuegbar : wochenBudgetUebrig);
            document.getElementById("homeWeekAllowance")?.classList.toggle("hidden", gesamtImMinus);
            document.getElementById("homeWeekDeficitPeriod")?.classList.toggle("hidden", !gesamtImMinus);
            document.getElementById("homeWeekProgressRow")?.classList.toggle("hidden", gesamtImMinus);
            // Reine Darstellung der bereits berechneten Wochenwerte.
            set("homeWeekBudgetStart", wochenBudgetStart);
            const progress = document.getElementById("homeWeekProgress");
            const fill = document.getElementById("homeWeekProgressFill");
            const label = document.getElementById("homeWeekProgressLabel");
            const prefix = document.getElementById("homeWeekPrefix");
            const spentPercent = wochenBudgetStart > 0 ? Math.max(0, Math.round(alltagDieseWoche / wochenBudgetStart * 100)) : 0;
            const progressLabel = wochenBudgetStart > 0 ? spentPercent + " % ausgegeben" : "Kein positives Wochenbudget";
            if (prefix) {
                prefix.classList.toggle("hidden", gesamtImMinus);
                prefix.textContent = wochenBudgetUebrig >= 0 ? "Noch" : "Rest:";
            }
            if (fill) fill.style.width = Math.min(100, spentPercent) + "%";
            if (progress) {
                progress.setAttribute("aria-valuenow", String(Math.min(100, spentPercent)));
                progress.setAttribute("aria-valuetext", progressLabel);
                progress.classList.toggle("over-budget", wochenBudgetUebrig < 0);
            }
            if (label) label.textContent = progressLabel;
            // Startseite "Wochenring": gleiche Werte, der Ring zeigt den Rest statt der Ausgaben.
            const ring = document.getElementById("homeWeekRing");
            const ringLabel = document.getElementById("homeWeekRingLabel");
            const restAnteil = !gesamtImMinus && wochenBudgetStart > 0
                ? Math.min(100, Math.max(0, wochenBudgetUebrig / wochenBudgetStart * 100)) : 0;
            if (ring) {
                ring.style.strokeDasharray = `${restAnteil} 100`;
                ring.style.opacity = restAnteil > 0 ? "1" : "0";
                ring.parentElement.classList.toggle("im-minus", gesamtImMinus || wochenBudgetUebrig < 0);
            }
            if (ringLabel) ringLabel.textContent = gesamtImMinus ? "Im Minus" : wochenBudgetUebrig < 0 ? "Diese Woche drüber" : "Diese Woche noch";
            renderWochentage();
            const tageHost = document.getElementById("homeTageBisGehalt");
            const tageBisGehalt = Math.round((zeitraum.ende - heute) / 86400000) + 1;
            if (tageHost) tageHost.textContent = tageBisGehalt > 0 ? `noch ${tageBisGehalt} ${tageBisGehalt === 1 ? "Tag" : "Tage"} bis zum Gehalt` : "";
            const weekPreview = document.getElementById("weekPreviewSheet");
            if (weekPreview && !weekPreview.classList.contains("hidden")) openWeekPreview();

            const weekDates = document.getElementById("homeWeekDates");
            if (weekDates) weekDates.innerText = `${dependencies.formatKurzDatum(wochenStart)} – ${dependencies.formatKurzDatum(wochenEnde)}`;

            const nextSalary = document.getElementById("homeNextSalary");
            if (nextSalary) {
                const plan = dependencies.getNextSalaryPlan();
                const planDatum = dependencies.parseISODate(plan.datum);
                const planBetrag = dependencies.parseBetrag(plan.betrag);
                const anzeigeDatum = planDatum || zeitraum.geplantesGehalt || zeitraum.naechstesGehalt;
                nextSalary.innerText = `${dependencies.formatDatum(dependencies.isoAusDate(anzeigeDatum))}${planDatum && Number.isFinite(planBetrag) ? ` · ${dependencies.formatBetragText(planBetrag)}` : ""}`;
                const nextSalaryDetail = document.getElementById("homeNextSalaryDetail");
                if (nextSalaryDetail) nextSalaryDetail.innerText = nextSalary.innerText;
            }

            const periodDates = document.getElementById("homePeriodDates");
            if (periodDates) periodDates.innerText = `${dependencies.formatKurzDatum(zeitraum.start)} – ${dependencies.formatKurzDatum(zeitraum.ende)}`;

            const details = document.getElementById("freiDetails");
            const toggle = document.getElementById("freiDetailsToggle");
            if (details) details.classList.toggle("hidden", !context.session.state.freiDetailsOffen);
            if (toggle) toggle.innerText = context.session.state.freiDetailsOffen ? "Details ausblenden ⌃" : "Details anzeigen ›";

            const input=document.getElementById("startgehaltInput");
            if(input && document.activeElement!==input) input.value = start === "" ? "" : dependencies.formatInputBetrag(start);
        }

return { blaettereWoche, openTagesBuchungen, closeTagesBuchungen, verteileWochenBetraege, openWeekPreview, closeWeekPreview, alltagImZeitraum, montagDerWoche, wochenSegmente, renderBudgetUndWochen };
});
