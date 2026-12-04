# Darstellung und Bedienung

## Layout
- Hochformat, Smartphone und Tablet zuerst. Die Welt (Canvas) füllt immer den ganzen Bildschirm; die Bedienung liegt in einer zentrierten Spalte (max. 480 px). Auf dem PC füllt die Welt die volle Breite.
- Kopfleiste: Titel, Zoomstufe, Position, Menü (Export/Import).

## Bewegen und Zoomen
- Verschieben per Wischen (Zeigerereignisse, `touch-action: none`), wie bei Kartenanwendungen.
- Zoom **nur über zwei Knöpfe** (+ / −), drei Stufen (`ZOOM_LEVELS` in `camera.mjs`):

| Stufe | Darstellung | Maßstab | Live |
|---|---|---|---|
| Normal | Kacheln und Sprites | 32 CSS-px je Kachel (16-px-Grafik doppelt) | ja |
| Chunkübersicht | jede Kachel als Pixel in ihrer Durchschnittsfarbe; NPCs als Punkte (geplant) | 4 CSS-px je Kachel | ja |
| Global | jeder Chunk als Pixel in Biomfarbe | 4 CSS-px je Chunk | nein |

## NPCs beobachten (geplant)
- **Antippen** eines NPC öffnet eine Detailansicht: Porträt, Name, Persönlichkeit, Bedürfnisse, Fähigkeiten, Beziehungen, aktuelles Ziel und das **Log** (Gedankengänge: Wahrnehmungen, Bewertungen der Möglichkeiten, Entscheidung, Erinnern, Lernen, Gesagtes und Gehörtes). Die Ansicht folgt dem NPC.
- **Denken**: Sprechblase „…“ über dem NPC, solange er entscheidet oder sich erinnert.
- **Sprechen**: Dialogleiste am unteren Rand mit Porträt (Kopf des Sprites, doppelt groß), Name und Text. Nur für NPCs, die auf dem Bildschirm sichtbar sind; es steht immer nur der **neueste** Dialog dort. Am Sprecher erscheint gleichzeitig eine kleine Sprechblase mit Lautsprechersymbol.
- Die gesamte Historie steht im Log des jeweiligen NPC.
