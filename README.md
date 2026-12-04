# SKYLINE ATC – Airport Runway Game

A browser-based airport runway management game built with HTML5, CSS3 and vanilla JavaScript. Act as an air traffic controller: manage incoming aircraft, assign safe runways, and clear departures while watching fuel and runway occupancy.

## Features

- Animated airport and runway scene rendered with HTML Canvas
- Aircraft types: Cessna Prop, Regional Jet, Sky Airliner and Jumbo 747
- Two runways:
  - **09L (Short):** light aircraft only
  - **09R (Heavy):** light and heavy aircraft
- Land approaching aircraft, clear waiting departures for takeoff, or place an aircraft in a holding pattern
- Runway occupancy checks to prevent unsafe assignments
- Fuel management, score, handled traffic, waves and three safety lives
- Pause/resume, sound effects, high score saved in browser local storage, and How to Play instructions

## Project Structure

```text
skyline-atc-game/
├── index.html
├── css/
│   └── style.css
├── js/
│   ├── audio.js
│   └── game.js
├── README.md
└── .gitignore
```

## Run Locally

1. Download or clone this repository:
   ```bash
   git clone https://github.com/rutvijkotwal07/skyline-atc-game.git
   cd skyline-atc-game
   ```
2. Open the folder in VS Code.
3. Run `index.html` using the VS Code Live Server extension, or open the HTML file directly in a modern browser.

No build step or package installation is required. The page loads Fredoka and Nunito fonts from Google Fonts; a network connection is needed for those external fonts, while the game logic and sound effects are implemented locally.

## Controls

- Select an aircraft by clicking it in the airport view.
- Choose **LAND 09L** for light aircraft, or **LAND 09R** for any aircraft.
- Use **CLEAR TAKEOFF** for aircraft waiting on the taxiway.
- Use **HOLD / DELAY** to put an approaching aircraft into a holding pattern and replenish some fuel.
- Use **Pause**, **Home**, and the sound buttons as needed.

## Built With

- HTML5
- CSS3
- JavaScript (Canvas API and Web Audio API)
