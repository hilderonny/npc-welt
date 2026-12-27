# NPC-Welt

**Eine riesige Pixelwelt, deren Bewohner ihr eigenes Leben führen. Sie schauen zu.**

![Dorfplatz von Haselfeld: Mia verabschiedet sich am Brunnen von Johanna](docs/images/titel.png)

### ▶ [Im Browser starten](https://hilderonny.github.io/npc-welt/)

Kostenlos, ohne Anmeldung und ohne Installation. Am schönsten am PC im Querformat, läuft aber auch auf Tablet und Smartphone.

## Was passiert hier?

In den Dörfern leben Alma, Otto, Fanny und viele andere. Niemand steuert sie: Sie bekommen Hunger, suchen nach Beeren und Feldern, fragen einander nach Essen, treffen sich am Brunnen und plaudern. Jeder hat seinen eigenen Charakter und entscheidet selbst, was als Nächstes dran ist. Sie können jedem dabei in den Kopf schauen.

| Dorfleben beobachten | Gedanken lesen |
|:---:|:---:|
| <img src="docs/images/dorf.png" width="300" alt="Dorfplatz mit Bewohnern, unten die Dialogleiste: Alma spricht mit Johanna"> | <img src="docs/images/gedanken.png" width="300" alt="Detailansicht von Alma mit zwei Reitern, unter dem Zustand stehen die Gedanken"> |
| Wer spricht, trägt eine Lautsprecherblase. Der Satz steht unten in der Dialogleiste. | Bedürfnisse, Charakter, Erinnerungen und jede Entscheidung im Klartext. |

| Das Dorf von oben | Die ganze Welt |
|:---:|:---:|
| <img src="docs/images/uebersicht.png" width="300" alt="Chunkübersicht: Haselfeld im Wald, Bewohner als weiße Punkte"> | <img src="docs/images/welt.png" width="300" alt="Weltkarte mit Wäldern, Wiesen und vielen Dörfern mit Namen"> |
| Jeder weiße Punkt ist ein Bewohner. | Jede Häusergruppe ist ein Dorf zum Besuchen. |

## Das gibt es zu entdecken

- **Eine praktisch endlose Welt** mit Meeren, Stränden, Wiesen, Wäldern, Wüsten und Bergen und unzähligen Dörfern mit eigenen Namen.
- **Bewohner mit Charakter:** gesellig oder zurückgezogen, neugierig, geduldig, mutig. Das beeinflusst, was sie tun.
- **Echte Entscheidungen statt Drehbuch:** Hunger, Durst, Müdigkeit, Geselligkeit und Ruhebedarf konkurrieren miteinander. Einen Tagesplan gibt es nicht.
- **Ein Gedächtnis:** Fremde stellen sich vor und grüßen sich später mit Namen. Im Schlaf festigt sich Wichtiges, der Rest verblasst. Dann kommt es auch mal zu Verwechslungen: „Ich bin nicht Agnes, ich bin Berta.“
- **Gespräche mit Nebenwirkungen:** Reden viele durcheinander, wird es laut. Dann versteht man sich schlecht, manche gehen weg, andere rufen: „Ruhe da drüben!“

## Bedienung

| Aktion | Wirkung |
|---|---|
| Wischen oder ziehen | Welt verschieben |
| **+** und **−** | zwischen Nahansicht, Chunkübersicht und globaler Ansicht wechseln |
| Bewohner in der Nahansicht antippen | Kamera folgt, Detailansicht mit Zustand, Erinnerungen und Gedanken öffnet sich |
| Dorfschild in der Nahansicht antippen | Liste aller Einwohner, Auswählen springt zum Bewohner |
| **×** oder daneben tippen | Bewohner wieder loslassen |
| **Menü** | Spielstand als Datei exportieren oder importieren |

**Gut zu wissen**

- Als App: im Browsermenü „Zum Startbildschirm hinzufügen“ wählen. Nach dem ersten Laden läuft alles auch offline.
- Der Spielstand wird automatisch auf dem Gerät gespeichert, nicht auf einem Server. Für den Umzug auf ein anderes Gerät dienen Export und Import.
- Ist die App geschlossen, macht die Welt Pause. Es bewegt sich nur die Umgebung, die Sie gerade ansehen. In der globalen Ansicht ruht alles.

## Wie geht es weiter?

Die Welt wächst Schritt für Schritt. Als Nächstes sollen die Bewohner

1. aus Erfahrung **lernen** und Beziehungen aufbauen,
2. in Gesprächen **Wissen weitergeben** („Wo ist Alma?“ „Auf dem Feld.“),
3. **Fähigkeiten** üben und einander beibringen.

Alle Vorhaben stehen im [Status](docs/status.md) (englisch).

---

## Für Entwickler

PWA ohne Build-Schritt: Vue 3, Canvas 2D und eine Simulation als reine Logik. Es kommt kein Sprachmodell zum Einsatz. Die Ideen zum Verhalten stammen aus [npc-ki](https://github.com/hilderonny/npc-ki).

```
npm install
npm start          # http://127.0.0.1:8080
```

| Befehl | Zweck |
|---|---|
| `npm run fix` | formatieren, Kachelsatz und Service Worker neu erzeugen (nach jeder Änderung in `app/`) |
| `npm run check` | Lint, Format, Logik- und Dokumentationstests; läuft vor jedem Commit und in der CI |
| `npm run test:e2e` | Oberflächentests (Chromium über Playwright) |

Jeder Push auf `main` wird nach grüner Prüfung auf GitHub Pages veröffentlicht.

Entwickelt wird im Gespräch mit Claude nach der [KI-Projektvorlage](https://github.com/hilderonny/kiprojektvorlage). Kleine Wünsche genügen als Satz („Alma soll neugieriger sein“), größere laufen als Meilenstein: „Plane M5“, dann „Setze M5 um“.

Mehr dazu: [Spezifikation](docs/spec.md) (deutsch), [Entscheidungen](docs/decisions/README.md), [Architektur](docs/architecture/README.md) und [Pläne](plans/README.md) (englisch).

## Lizenzen

- Code: [0BSD](LICENSE)
- Welt und Figuren: eigener Kachelsatz, gezeichnet vom Code in `scripts/tiles/`, 0BSD
- Farben der Figuren: aus *Roguelike Characters* von [Kenney](https://kenney.nl), CC0. Danke, Kenney!
- Schrift: [VT323](https://fonts.google.com/specimen/VT323) von Peter Hull, [SIL Open Font License 1.1](app/assets/fonts/LICENSE-vt323.txt)
