# runway-mv-queue

Queue-based runner for generating music video clips with RunwayML.

## Usage

```bash
npm install
cp .env.example .env
# add your API key

npm run start
```

## How it works

- Loads a shots manifest
- Runs N concurrent jobs
- Automatically uploads inputs
- Downloads outputs
- Logs results

## Goal

Build music videos programmatically instead of manually babysitting Runway UI.
