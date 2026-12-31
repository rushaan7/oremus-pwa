#!/bin/bash
set -e
git pull --ff-only
npx tsx scripts/tts/wave2-plan.ts
