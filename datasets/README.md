# Official Competition Dataset Directory

Place the AccioJob India AI Open 2026 official competition dataset files here:
- Restaurants / menus JSON and CSV files (120 restaurants, ~3,000 dishes across 6 cities)
- Sample user intents file (40 sample user intents)

Then run:

```bash
npm run dataset:import
```

## Notes
- `datasets/fixtures/` contains **synthetic test fixtures** used solely for automated unit/integration/security tests.
- Official competition records are **never** fabricated or hardcoded into `datasets/`.
- Unknown dietary or allergen fields in imported files are stored conservatively (`null` / `allergenVerified: false`) and rejected by safety checks until verified.
