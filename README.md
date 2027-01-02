# Forever QR

**[Use it: alithm.dev/forever-qr](https://alithm.dev/forever-qr)**

A QR code with nobody in the middle, so nobody can switch it off. For a link, your Wi-Fi, a contact or any text.

<img src="docs/phone.png" width="300" alt="Forever QR on a phone: a Wi-Fi code for guests with the words Join our Wi-Fi under it">

## Why

Some “free” QR makers don’t put your link in the code. They put in a short address of their own that passes people on. That kind is called a dynamic code, and it [can stop working when the subscription ends](https://scanova.io/blog/do-qr-codes-expire/). By then it’s printed on your menu, your van or 500 flyers.

This one puts your link itself in the code. It works for as long as your own website does.

## What it does

- Link, Wi-Fi, contact card and plain text, in any language
- Saves a large picture (PNG) and a sharp one for print (SVG), with words under it if you like
- Picks more damage protection by itself when that doesn’t make the code bigger
- Refuses colors that phones could fail to read, and tells you how big to print it
- Tells you if the code you already have goes through a middleman it knows
- Works offline: save [index.html](index.html) and open it

## In the terminal

Needs Node.js 20 or newer.

```bash
npx github:alithmdev/forever-qr example.com
npx github:alithmdev/forever-qr example.com/menu --out menu.svg --label "Scan for the menu"
npx github:alithmdev/forever-qr --wifi "Guests" --password "long enough" --out wifi.png
```

## How do I know the codes are right?

Every change is read back in all 40 sizes and all 4 strengths by a small reader in the tests, and GitHub has [ZBar](https://github.com/mchehab/zbar), a reader made by other people, read a set of pictures too, with 25 words in other languages and emoji, each as a text, a Wi-Fi name and a contact. Before the first version, OpenCV read back all 167 codes I gave it: every size at every strength, plus Wi-Fi, a contact, Arabic, Japanese and an emoji.

## Good to know

- You can’t change a code after printing. If your page moves, the code still points to the old address. Use an address you control
- It can’t count scans, because that needs somebody in the middle
- Anybody who scans a Wi-Fi code can read the password
- Scan it once with your own phone before you print many

## Work on it

```bash
npm test          # no packages to install
npm run build     # puts web/ and src/ into the one file index.html
```

## Ideas and mistakes

Found something it gets wrong? [Open an issue](https://github.com/alithmdev/forever-qr/issues) with the example. Leave out names, numbers and anything private.

More free tools: [alithm.dev](https://alithm.dev). Designed by Ali Ibrahim, code written by AI coding agents, [MIT](LICENSE).
