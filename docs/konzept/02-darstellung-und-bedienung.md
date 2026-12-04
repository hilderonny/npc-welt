# Darstellung und Bedienung

## Layout
- Hochformat, Smartphone und Tablet zuerst. Die Welt (Canvas) füllt immer den ganzen Bildschirm; die Bedienung liegt in einer zentrierten Spalte (max. 480 px). Auf dem PC füllt die Welt die volle Breite.
- Statusleiste (iPhone): Die Welt beginnt unterhalb von `env(safe-area-inset-top)`, dahinter liegt ein Pergament-Streifen (`.status-shade`); `apple-mobile-web-app-status-bar-style` = `default`, `theme-color` = Pergament. Grund: iOS legt in der Home-Bildschirm-PWA eine Unschärfe über Inhalte hinter der Statusleiste.
- Kopfleiste: Titel, Zoomstufe, Position, Dorfname, verfolgter NPC, Menü (Export/Import). Gestaltung: Pergament-Thema, siehe [06](06-grafik.md).

## Bewegen und Zoomen
- Verschieben per Wischen (Zeigerereignisse, `touch-action: none`), wie bei Kartenanwendungen.
- Zoom **nur über zwei Knöpfe** (+ / −), drei Stufen (`ZOOM_LEVELS` in `camera.mjs`):

| Stufe | Darstellung | Maßstab | Live |
|---|---|---|---|
| Normal | Kacheln und Sprites | 32 CSS-px je Kachel (16-px-Grafik doppelt) | ja |
| Chunkübersicht | jede Kachel als Pixel in ihrer Durchschnittsfarbe; NPCs als Punkte | 4 CSS-px je Kachel | ja |
| Global | jeder Chunk als Pixel in Biomfarbe | 4 CSS-px je Chunk | nein |

## NPC antippen und folgen
- Antippen (Bewegung unter 8 px) eines sichtbaren NPC in der Normalansicht wählt ihn: Die Kamera zentriert ihn und folgt seinen Bewegungen, ein Ring unter den Füßen markiert ihn, die Kopfleiste zeigt „Folgt: Name“. Geht er ins Haus, bleibt die Kamera an der Tür.
- Antippen woanders (oder in einer anderen Zoomstufe) gibt ihn frei; Verschieben per Wischen ebenfalls.
- Treffer: Kachel der Figur plus ¼ Kachel Spielraum (`pickFigure` in `camera.mjs`). Die Auswahl wird nicht gespeichert.

## Detailansicht (Entscheidung 04.12.2026: untere Bildschirmhälfte)
- Erscheint mit dem Antippen eines NPC in der **unteren Bildschirmhälfte**; die Welt bleibt oben sichtbar, der verfolgte NPC steht in der Mitte der oberen Hälfte. Zoomknöpfe rücken über die Ansicht.
- Inhalt (`describeNpc` in `sim/describe.mjs`, rein): Porträt (Kopf des Sprites, 4-fach), Name, Dorf, Id, aktuelle Tätigkeit („Auf dem Weg: Trinken (noch 12 Kacheln)“, „Schlafen (im Haus)“), Bedürfnisse als Balken **mit Prozentzahl** (ab 70 % zusätzlich „!“), Persönlichkeit, Fähigkeiten, **Gedanken** = Log, neueste zuerst, höchstens 99, durchnummeriert (1 = neuester; Schritt als Tooltip). Aktualisiert nach jedem Simulationsschritt.
- Schließen-Knopf „×“ oder Antippen woanders gibt den NPC frei.
- **Denkblase „…“** über dem NPC für 6 Schritte nach jeder Entscheidung (nur Anzeige, nicht im Spielstand).
- **Chunkübersicht:** NPCs als weiße Punkte mit dunklem Rand, der verfolgte größer mit Ring.

## Später (Stufe 4)
- **Sprechen**: Dialogleiste am unteren Rand mit Porträt (Kopf des Sprites, doppelt groß), Name und Text. Nur für NPCs, die auf dem Bildschirm sichtbar sind; es steht immer nur der **neueste** Dialog dort. Am Sprecher erscheint gleichzeitig eine kleine Sprechblase mit Lautsprechersymbol. Bei geöffneter Detailansicht liegt die Dialogleiste über ihr.
- Die gesamte Historie steht im Log des jeweiligen NPC.
