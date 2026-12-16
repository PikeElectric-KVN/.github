# PikeElectric-KVN/.github

This repository holds the organization profile shown at [github.com/PikeElectric-KVN](https://github.com/PikeElectric-KVN).

- `profile/README.md` is the profile itself. It is generated, so don't edit it by hand.
- `profile/config.json` holds everything the cards show: name, role, about, stack, projects, links and colours. It is the file to edit.
- `profile/cards/` holds the generated animated SVG cards, one light and one dark version of each.

The **Profile cards** workflow fetches public GitHub data, redraws the cards and commits them if anything changed. It runs every day, when started by hand from the Actions tab, and on every push that changes `profile/`.

## Running it locally

Needs Node.js 20 or newer.

```sh
npm ci
npm run build     # fetch (needs GITHUB_TOKEN; without one, sample data is used), render, check
npm run preview   # http://localhost:4173/ shows the profile in light and dark
```
