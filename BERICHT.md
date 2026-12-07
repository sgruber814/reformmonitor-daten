# Reformmonitor v7: Bericht (07.12.2026)

## Lieferung
- Dateien: `out/reformmonitor-embed-v7.html`, `.css`, `.js`, dazu `out/test.html`.
- Quellen und Bauskript: `src/`, `build.py` (erzeugt `out/` neu, prüft mit `node --check`).
- Lokales Git-Repository `C:\Code\rfm-redesign\v7`, Zweig `design-2026-12`. Nichts gepusht, nichts an Onepage hochgeladen, Live-Seite, Webhook, `daten.json` und der 06:40-Lauf sind unberührt.

## Prüfliste (§11), Ergebnis im Browser über `test.html`
| Prüfpunkt | Ergebnis |
|---|---|
| `daten.json` genau einmal geladen | ja, ein Abruf (GitHub) |
| Sperre GitHub | Webhook übernimmt, App läuft |
| Sperre beider Quellen | eingebauter Schnappschuss, 176 Maßnahmen |
| Zahlen | 68 / 15 / 92 / 135, Stand 03.12.2026, Geprüft 07.12.2026 aus den Daten |
| Struktur | 176 Hauptmaßnahmen, 23 Achsen, 4 Gruppen, jede Maßnahme genau einmal |
| Filter | vollständig 68, teilweise 15, ausstehend 92, mit Rechtsnorm 135, geändert 19, Alle 176 |
| Suche | „Devisen“ = 17 Treffer, leere Suche zeigt Leerzustand |
| `#ax-14` | öffnet Achse, wechselt in die Achsenansicht, Fokus auf Kopfzeile |
| Chronik → Register | Sprung auf Maßnahme 72 funktioniert |
| Platzhalter außerhalb der App | `data-rfm` und `data-rfm-ax` gefüllt |
| Keine 🟣, Mittelpunkte, Pfeile, „&“ | in Ordnung (2 Gedankenstriche stammen aus Fremdtexten) |
| Kein globales CSS, keine eigenen Schriften | alle Regeln unter `#rfm-app`, Schrift erbt |
| 390 px und 292 px | kein Überlauf, Tabs einzeilig, 44 px hoch |
| Tastatur | Pfeiltasten wechseln Tabs, Filter als `aria-pressed` |
| Zweiter Start | keine Dubletten |
| Konsole | keine Fehler |

## Abweichungen vom Paket
1. Die 9 festen Chronik-Einträge der alten App bleiben erhalten, kuratierte Einträge aus `daten.json` kommen dazu.
2. Schrift über Variablen (`--rfm-font-display`, `--rfm-font-body`, `--rfm-display-weight`), Standard ist „erbt“ und 700, weil die Website laut `design.md` Vend Sans nutzt. Das Paket nimmt Newsreader/Inter an; mit `?theme=draft` im Test sichtbar.
3. „&“ in Achsen- und Gruppennamen wird zu „und“.
4. „geändert“ zählt 19 (Definition v6, inkl. Teilschritte) statt 18 wie in `monitor.js`.
5. Ist die erste Quelle unplausibel (unter 150 Maßnahmen), wird die nächste versucht.
6. Feldübersicht ohne Tooltip, wie im Entwurf.
7. Die Kennung „ES“ ist mehrdeutig (Edición Especial / Extraordinaria Especial), wie im Entwurf belassen.

## Offene Punkte
- Der n8n-Webhook (Rückfallquelle) liefert noch Stand 15.10.2026; deshalb zeigt er bei gesperrtem GitHub andere Zahlen (z. B. 83 statt 135 mit Rechtsnorm). Er sollte auf den aktuellen Stand gebracht werden.
- Upload nach Onepage und Umschalten auf der Website macht die Website-Sitzung; hier kein Zugang.

## Frage zum 06:40-Lauf
Er ist nicht betroffen: Die App liest nur `daten.json`, Schnittstelle und Format sind unverändert. Branch B schreibt weiter dieselbe Datei.
