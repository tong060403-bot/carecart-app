# CareCart Mobile App Prototype

This is a mobile-first, fully interactive CareCart app prototype for the
ELEC6098 Group 17 course project. The interface is written in Hong Kong
Traditional Chinese with Cantonese copy and voice-first interactions.

## Open locally

From this folder, run:

```bash
python3 -m http.server 4173
```

Then open `http://localhost:4173`.

When opened on a phone-sized browser, the app fills the screen. On desktop, it
appears inside a realistic phone frame.

## App experience

- Cantonese-first elder home with read-aloud and voice request
- Curated shopping catalogue, categories, and search
- Product detail sheet with quantity control
- Live order status and delivery timeline
- Cantonese human support and messaging entry points
- Linked family account with request approval and payment
- Family spend overview, order tracking, and account settings
- Persistent demo state and deep links for each app view

The app stores its small demo state in the browser, so the elder and family
views stay connected while moving between accounts and tabs.

## Product photo assets

The bundled WebP product photography uses Unsplash images and is stored locally
so the prototype works offline:

- Rice: `photo-1586201375761-83865001e31c`
- Cooking oil: `photo-1474979266404-7eaacbcd87c5`
- Care supplies: `photo-1585435557343-3b092031a831`
- Household cleaning: `photo-1583947581924-860bda6a26df`
- Tissue: `photo-1584556812952-905ffd0c611a`
- Soup: `photo-1547592180-85f173990554`
