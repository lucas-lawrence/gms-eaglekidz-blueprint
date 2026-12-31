# Countries

The app is for churches in any country. Each copy sets its own, and lists for one country, such as Singapore's schools, stay out of the way everywhere else.

## Set your church's country

Both are in `src/config/church.js`, which each church makes from `church.example.js`:

1. Set `country` to `'singapore'`, `'indonesia'` or `'other'`.
2. Set `timeZone`, such as `'Asia/Jakarta'`. The app uses it to know what day it is.

| | `'singapore'` | `'indonesia'` | `'other'` |
|---|---|---|---|
| New addresses start with | Singapore | Indonesia | Other |
| Area | A list of Singapore's areas, such as Toa Payoh | Typed, with the areas typed before as suggestions | Typed, with the areas typed before as suggestions |
| Region (North, East...) | Shown, and filled in from the area | Hidden | Hidden |
| School year starts in | January, and August for most international schools | July | January |
| Phone numbers without a country code, in an import | Singapore, then Malaysia | Indonesia | Have to include it |
| School suggestions | Preschools to junior colleges, and international schools | Schools already in the app | Schools already in the app |

An address can still be in another country. Its area is then typed. A region is shown wherever an address in Singapore has one.

**Suggestions are never saved by themselves.** They are in the code, not in the Sheet. A school is added to the Sheet only when someone chooses or types it for a kid, and any other name can be typed.

## When grades move up

**To clean up saved names,** open **People → Schools**. Names that are clearly an official school, such as "St. Hilda" for a kid in Secondary 1, are listed at the top, and one button gives them the official name. Other schools are listed there when only their capital letters are off, such as "Green Hill international school". Names of people work the same way, under **People → Names to clean up**.

A kid's grade moves up by itself in the month their school's year starts. The app starts with what is usual in your country. To change it for one school, open **People → Schools**, edit the school and choose the month.

In Singapore, international schools start in August, except St. Joseph's Institution International and the Australian International School, which follow the calendar year. Check this for the schools your kids go to.

## Update Singapore's schools

Run this about once a year. It downloads the official names from data.gov.sg:

```bash
node scripts/update-singapore-schools.js
```

International schools are not in the official lists. Edit those in `src/config/countries/singapore_international_schools.js`. Short names, such as SJI, are `schoolShortNames` in `src/config/countries.js`.

## Add a country

For example, Malaysia:

1. Add it to `src/config/countries.js`: `malaysia: { postalCodeDigits: 5 },`
2. Add its name under `choices.country` in every file in `src/config/locales/`.
3. Run `node scripts/check-text.js` and `node scripts/generate-erd.js`.

`yearStarts` and `phoneCodes` are optional too, and are explained in `countries.js`. Lists of schools and areas are optional. Put each one in its own file in `src/config/countries/`, and point to it from `countries.js` as Singapore does. An area needs `middle`, its latitude and longitude, but no `region`, because the regions in the app are Singapore's.

Only use a list you may keep and share. Official open data is usually fine. Google Maps doesn't allow its names and addresses to be saved.
