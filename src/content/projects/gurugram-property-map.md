---
title: "Gurugram Property Map"
slug: "gurugram-property-map"
shortSlug: "gurugram"
tagline: "A game-style neighbourhood map for home buyers, with a source on every number."
type: "ai"
status: "live"
year: "2026"
role: "Product, data and build (built with Claude)"
stack: ["HTML", "CSS", "vanilla JavaScript", "SVG", "Python (data build)", "static hosting"]
metrics:
  - value: "128"
    label: "sectors and localities on the map"
  - value: "95"
    label: "tiles with their own price"
  - value: "7"
    label: "lenses"
demoUrl: "/maps/gurugram/"
repoUrl: "https://github.com/addityabbal/adityabal/tree/main/public/maps/gurugram"
order: 3
featured: true
---

## Overview

A strategy-game style hex map of Gurugram that lets home buyers compare 128 sectors on asking price, rent, price trend, metro access and waterlogging, with a source on every number.

- **Hex map of 128 sectors and localities**, drawn entirely in code, with roads, metro lines and the Aravalli ridge.
- **Seven lenses** recolour the map: Home Price, Rent, 1-yr Change, vs Circle Rate, Schools, Metro & Commute and Waterlogging, each with a legend and a top-3 list.
- **vs Circle Rate**: compares each sector's asking price with the government circle (collector) rate for flats, so a buyer can see how far the market sits above the floor rate used for stamp duty.
- **Area card** with asking price, 1-year change, rent, gross rental yield, metro and waterlogging, each figure linked to its source.
- **Compare** up to three areas side by side.
- **Find My Area**: enter a budget and flat size, tick "near metro" or "avoid waterlogging", and get the five best matches with a one-line reason each, ready to copy and send.
- **White-label**: an agent sets their name, phone and colour, and every card gets a Book a Call button.

## Problem

Buying a home in Gurugram means comparing dozens of sectors that look alike on a listing portal. Prices sit on one site, flooding reports in the news, metro lines on another map. Agents explain all this over the phone, one sector at a time. I wanted one screen a buyer can open from a WhatsApp link and actually play with.

## Approach

**Never invent a number.** This was the rule I cared about most. Every value carries a source key and a "kind": its own figure, or its corridor's average. When a sector had no price of its own, I showed the corridor average (for example Golf Course Extension) and marked the tile with a dashed ring. 95 tiles have their own price, 29 use a corridor average and 4 show "No data". I couldn't find a public sector-level school rating or commute dataset, so those lenses are deliberately grey rather than guessed. Waterlogging is shown as "named in a report", and the card says plainly that an unnamed sector is not proven dry.

**Data sources I could defend.** Asking prices, 1-year change and rents come from Square Yards (September 2026), with Housing.com listing averages filling gaps. Waterlogging comes from GMDA and MCG lists reported by The Tribune, and metro stations from the Rapid Metro and Yellow Line station lists. When two sources disagreed, I kept the more specific locality figure and showed the other as an alternate on the card. I only used a Housing.com figure if the locality appeared once and its average sat inside the listed range. Prices are asking prices, not sale prices, and the page says so.

The government circle rates come from District Gurugram's collector rate lists for 2026-27, in force from 1 April 2026: one scanned PDF per tehsil, typed in by hand with nothing estimated. I matched each sector to its group-housing flat rate (₹ per sq ft), so the asking price and the floor rate use the same unit. Where two tehsil lists give a sector different rates, the card shows both and the gap uses the higher one. Residential plot rates (₹ per sq yd) appear on the area card as context only. 98 of the 128 tiles have a flat circle rate, and 75 have both their own asking price and a circle rate.

In the same update I refreshed the market data. Square Yards' newest figures were still for the July to September 2026 quarter, but its micromarket pages added figures for 44 more sectors, so 95 tiles now have their own asking price (up from 75), 57 their own 1-year change (up from 13) and 23 their own rent (up from 6). Where Square Yards and Housing.com both have a figure, the dated Square Yards figure now wins.

## Architecture

**One HTML file, no backend.** Most buyers would open this from a link on a phone, so it had to load instantly and run anywhere. I kept it to plain HTML, CSS and JavaScript with no framework and no server. For the portfolio I split the data into its own JSON file so a monthly refresh is a data change, not a code change.

**Hex tiles instead of a real map.** Sector boundaries in Gurugram are irregular and a satellite map buries the comparison. I took each sector's approximate latitude and longitude, projected it onto a hex grid and snapped it to the nearest free hexagon, moving it at most three steps when two sectors collided. Every area gets the same visual weight, which makes colour comparisons fair, and it feels like a game board rather than a GIS tool. The trade-off is that positions are approximate, so I kept real roads and metro lines on the board as landmarks.

**Mobile first.** Under 760px the area card becomes a bottom sheet, the map supports drag and pinch, safe-area insets are respected, and Find My Area is one thumb-tap away. Book a Call opens the phone dialer.

## Demo

[Open the live map](/maps/gurugram/) · [Code](https://github.com/addityabbal/adityabal/tree/main/public/maps/gurugram)

![The Gurugram Property Map on a desktop, with the Home Price lens on](/maps/gurugram/screenshots/desktop.png)

![An area card open as a bottom sheet on a phone](/maps/gurugram/screenshots/phone-card.png)

## Results

> **TODO (Aditya):** Add results. For example how buyers or agents used it, or what you measured.

## Learnings

A circle rate is the floor for stamp duty, not a valuation, and the asking prices are listing prices, not sale prices, so the gap is a guide rather than a measurement. A few old Gurgaon sectors (1 and 13) list below their circle rate, probably because their listing averages include older stock. The collector lists also don't say whether flat rates are on carpet or super area.

What I'd do next:

- Replace asking prices with registered sale prices if a usable public source appears.
- Add commute times to Cyber City from a routing API, with the date of the query on screen.
- Measure which lenses buyers use, to decide what an agent's version should lead with.
