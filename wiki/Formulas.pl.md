# Formuły — `{{ }}`

[← Strona główna](README.md)

Zamiast przeliczać wartości po awansie, wpisz formułę — karta pokaże wynik.

```yaml
features:
  - name: Bardic Inspiration
    uses: "{{max(1, mod.cha)}}"
    desc: An ally adds a d6 to a roll. DC {{spell_dc}}.
attacks:
  - name: Pact Weapon
    damage: 1d8{{+mod.cha}}
```

## Przykłady

| Zapis | Wynik |
|---|---|
| `DC {{spell_dc}}` | `DC 13` |
| `1d8{{+mod.wis}}` | `1d8+3` (`+` na początku wypisuje znak, więc ujemny modyfikator da `1d8-1`) |
| `{{scale(level, 1:1, 5:2, 11:3, 17:4)}}d10` | `1d10`, `2d10` od 5. poziomu… |
| `{{5 * prof}} feet` | `10 feet` |
| `{{passive @Mira}}` | wartość innej postaci — działa w każdej notatce, np. w notatce z sesji |
| `\{{text}}` | dosłownie `{{text}}` |

## Zmienne

| Zmienna | Znaczenie |
|---|---|
| `level` | poziom postaci |
| `prof` | premia z biegłości |
| `str` … `cha` | wartości atrybutów |
| `mod.str` … `mod.cha` | modyfikatory atrybutów |
| `save.str` … `save.cha` | premie do rzutów obronnych |
| `skill.<umiejętność>` | premia do umiejętności, np. `skill.stealth` |
| `passive` | pasywna Percepcja |
| `ac` | KP |
| `hp_max` | maks. PW (z tymczasową zmianą) |
| `hit_dice` | liczba kości wytrzymałości |
| `mod.spell` | modyfikator cechy czarowania |
| `spell_dc` | ST czarów |
| `spell_attack` | premia do ataku czarem |
| `custom.<id>` | wartość liczbowego własnego pola |

## Funkcje i działania

- `max(a, b, …)`, `min(a, b, …)`
- `scale(wartość, próg:wynik, …)` — np. `scale(level, 1:1, 5:2, 11:3, 17:4)`
- `+ - * /` i nawiasy; dzielenie zaokrągla w dół, jak w 5e.

Wpisz `{{` w edytorze, a podpowie zmienne i funkcje.

## Gdzie działają formuły

- W bloku ` ```character ` — pola tekstowe (`desc`, `damage`, `notes`…) i pola liczbowe, np. `uses`.
- W zwykłych notatkach (widok czytania i podglądy po najechaniu):
  - `{{… @Imię}}` — dla wskazanej postaci, wszędzie (`Imię` to nazwa notatki postaci);
  - w notatce postaci — dla tej postaci;
  - w notatce podglądanej po najechaniu na link z karty (np. czar) — dla postaci z tej karty;
  - w pozostałych miejscach formuła zostaje tak, jak ją zapisano.

## Pułapki

- Wartość, która **zaczyna się** formułą, musi być w cudzysłowie: `uses: "{{prof}}"` — inaczej YAML odczyta `{` jako mapę.
- Błędna formuła świeci na czerwono; reszta karty działa dalej.
