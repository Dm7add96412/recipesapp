# Fineli open-data package format

Checked against **Fineli Release 20.0** (`data/Fineli_Rel20.zip`) on 2026-12-07.

## Files and encoding

- The CSVs are `;`-separated, use a decimal comma and are encoded in ISO-8859-1, with CRLF line endings.
- A missing value is an empty field, or the row is absent entirely.
- The version comes from `descript.txt`: the line `Versio. Version. Release. 20.0`.
- Licence: CC BY 4.0, © THL (Terveyden ja hyvinvoinnin laitos). This is stated in `descript.txt`.

## Files used

| File | Columns | Use |
|---|---|---|
| `food.csv` | `FOODID;FOODNAME;FOODTYPE;PROCESS;EDPORT;IGCLASS;IGCLASSP;FUCLASS;FUCLASSP` | Only `FOODTYPE=FOOD` rows (1,527) are imported. `DISH` (2,711) is skipped, and so is `SUPPLE` if present. |
| `foodname_FI.csv`, `foodname_EN.csv` | `FOODID;FOODNAME;LANG` | Upper-case names, converted with `sentenceCase()`. Every FOOD row has an English name. |
| `component_value.csv` | `FOODID;EUFDNAME;BESTLOC;ACQTYPE;METHTYPE;METHIND` | Values per 100 g of edible part. |
| `foodaddunit.csv` | `FOODID;FOODUNIT;MASS` | Grams per unit. |
| `foodunit_FI.csv`, `foodunit_EN.csv` | `THSCODE;DESCRIPT;LANG` | Unit labels. |
| `igclass_FI.csv`, `igclass_EN.csv` | `THSCODE;DESCRIPT;LANG` | Ingredient class names, which become our ingredient groups. |

## Nutrients

| Code | Unit | Our field |
|---|---|---|
| `ENERC` | kJ | `kcal` = kJ ÷ 4.184, rounded to 0.1 |
| `PROT` | g | `protein` |
| `CHOAVL` | g | `carbs` |
| `SUGAR` | g | `sugar` |
| `FAT` | g | `fat` |
| `FASAT` | g | `satFat` (51 FOOD rows have no value, which gives `null`) |
| `FIBC` | g | `fibre` |
| `NACL` | mg | `salt` = round(mg) ÷ 1000 g |

## Units

- `DL` gives `gramsPerDl`. If there is no `DL`, it is derived from `RKL` (×100/15) or `TL` (×100/5).
- `KPL_S`, `KPL_M`, `KPL_L` and `KPL_VALM` become portions with the keys `small`, `medium`, `large` and `manufacturer`.
- `PORTS`, `PORTM`, `PORTL`, `PORTTBL` and `PORT1000KJ` are serving sizes, not kitchen measures. They are ignored.

## Worked examples

**858 KANANMUNA, KUORETON / EGG WITHOUT SHELL**
- Energy: ENERC 561,35 kJ → 134.2 kcal.
- Salt: NACL 281,35 mg → 0.281 g.
- Protein: PROT 12,61.
- Units: `KPL_M` 55 g, which becomes portion `medium` = 55 g. There is no DL, RKL or TL, so `gramsPerDl` is `null`.

**442 MUSTIKKA, METSÄMUSTIKKA**
- Fat: FAT 1,059.
- Volume: DL 60 g, so `gramsPerDl` = 60.
