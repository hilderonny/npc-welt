# NPCs

Übernommen werden die **Grundideen** von npc-ki (`konzept/` dort), nicht dessen Formate (Binärformat, Wort-Hashes, Textkonfiguration). Umsetzung als reine JavaScript-Logik in `app/js/sim/`.

## Grundsätze aus npc-ki
- **Kein Sprachmodell.** Sprache aus Vorlagen mit Platzhaltern, mehrere Varianten, abhängig von Stimmung, Beziehung und Anlass. Jede Vorlage gehört zu einem Sprechakt (Gruß, Frage, Antwort, Bitte, Danken, Warnen, Smalltalk, Erzählen, Lehren, zur Ruhe mahnen …).
- **Keine direkte NPC-Kommunikation.** Alles läuft als Ereignis durch die Welt (Art, Urheber, Ziel, Stärke, Ort). Die Welt regelt Reichweite, Sichtlinie und Lautstärke.
- **Entscheidung:** Utility-Bewertung mit gewichtetem Zufall (eigener `Rng` je NPC) plus Regeln. **Ziele mit Mindestdauer** gegen Flackern.
- **Persönlichkeit** (zunächst vier Merkmale, erweiterbar, z. B. Geselligkeit, Neugier, Geduld, Mut) beeinflusst Bewertungen und Wirkungen.
- **Ablauf je Schritt:** wahrnehmen → filtern (Stärke × Wachheit) → Kurzzeitgedächtnis → Bedürfnisse/Stimmung → Bewerten und Entscheiden → Handeln → (im Schlaf) Konsolidieren.

## Bedürfnisse
Hunger, Durst, Müdigkeit/Wachheit, Geselligkeit, Ruhe (Lärmempfindlichkeit), weitere nach Bedarf. Kein Tagesplan: gegessen, getrunken und geschlafen wird, wenn das Bedürfnis es verlangt.

## Gedächtnis
- **Kurzzeit:** Ringpuffer mit Bedeutung. **Langzeit:** Einträge zu Dingen (Personen, Orte, Gebäude, Gegenstände) mit Sympathie, Vertrauen, Gefahr, Bedeutung, zuletzt gesehen.
- Kapazitätsgrenzen, Vergessen; Bedeutendes bleibt länger.
- **Konsolidierung im Schlaf:** verwerfen, verdichten, abklingen, festigen; hier werden Lerngewichte verrechnet. Zu wenig Schlaf → Kurzzeitgedächtnis läuft voll, Schwaches geht verloren.
- Wiedererkennen über Merkmale (Aussehen), Verwechslungen sind erlaubt.

## Lernen
1. **Über wen/was:** Beziehungswerte im Gedächtnis.
2. **Gewicht je Regel/Handlung:** Belohnung = Verbesserung der Bedürfnisse + Stimmung seit Zielbeginn; verrechnet in der Konsolidierung, begrenzt.
3. **Fähigkeiten** aus einem festen Katalog (Feldarbeit, Handel, Kochen …): lernen durch Erklärt-bekommen, Zuschauen, Üben; Können steigt mit Übung, verblasst ohne.

## Lärm (gewünschtes Beobachtungsbeispiel)
- Sprechen erzeugt Ereignisse mit Lautstärke; die Welt summiert Lärm je Ort.
- Lärm senkt das Bedürfnis „Ruhe“ und stört Gespräche (Gehörtes wird unsicher oder geht verloren).
- Handlungen: weggehen, zur Ruhe mahnen, lauter reden, abwarten. Welche hilft, lernen NPCs über die Gewichte – ob sie sich koordinieren, soll sich zeigen, nicht vorgegeben sein.

## Log
Jeder NPC führt ein Log in Klartext (deutsch) mit Simulationsschritt: Wahrnehmung, Kandidaten mit Bewertung, gewählte Handlung, Gesagtes/Gehörtes, Erinnern, Gelerntes, Konsolidierung. Begrenzte Länge je NPC, älteste Einträge fallen weg; der Export enthält das Log.
